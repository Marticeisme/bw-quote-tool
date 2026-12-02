// Receiving of Remains matches Passare (Martice, ruling 12/02/2026): Basic Services $2,425 + Use of
// Hearse $705 + Use of Utility Vehicle $205, less a $170 package savings = $3,165. It was $3,130
// (basic services + hearse, no savings), and its option values carry the price, so saves made
// before 12/02 hold '3130': they must reopen on the new plan with their saved rows, not drop the
// package. GA and ClearPoint read the FH lines, so both contracts are generated and read back.
// Fake Firebase only: production is never contacted and nothing here saves or persists.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const money = (s) => +String(s || '0').replace(/[$,\s]/g, '') || 0;
const same = (a, b) => Math.abs(a - b) < 0.005;

const browser = await chromium.launch();
const ctx = await browser.newContext({ acceptDownloads: true });
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('dialog', (d) => { errs.push('dialog: ' + d.message().slice(0, 160)); d.accept(); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw-test');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.fill('#bwUser', 'martice');
await page.fill('#bwPass', 'pw-test');
await page.click('#bwGateBtn');
await page.waitForTimeout(600);

const NAME = 'Receiving of Remains from Another Funeral Home';

const r = await page.evaluate((NAME) => {
  const out = {};
  show('fh-quote', null);
  const lines = () => (_fhLines || []).map((l) => ({ label: l.label, amount: l.amount, taxable: !!l.taxable, isDiscount: !!l.isDiscount }));
  const note = () => { const n = el('fhPlanSavingsNote'); return n && n.style.display !== 'none' ? n.textContent : ''; };
  const optText = (id, v) => { const o = [...el(id).options].find((o) => o.value === v); return o ? o.text : null; };

  // ── The plan itself ──
  out.plan = FH_PLANS.ship['3165'] ? { name: FH_PLANS.ship['3165'].name, price: FH_PLANS.ship['3165'].price } : null;
  out.oldKeyGone = !FH_PLANS.ship['3130'];
  out.shipOpt = optText('fhShipPlan', '3165');
  out.shipOldOpt = optText('fhShipPlan', '3130');
  out.cmpOpt = optText('fhCmpB_plan', 'ship|3165|Receiving of Remains');

  resetFHQuote();
  el('fhShipPlan').value = '3165'; fhPlanChange('ship');
  out.fresh = { lines: lines(), total: _fhTotal, net: el('fhPlanNet').textContent, sub: el('fhPlanSubtotal').textContent,
    disc: el('fhPlanDiscount').textContent, tax: _bwTaxOfLines(_fhLines), note: note(),
    slots: [...document.querySelectorAll('#fhPlanItems .plan-item-row')].map((x) => x.getAttribute('data-slot')) };

  // Slot rule: utility vehicle taken out -> all savings off; hearse swapped for the catalog hearse keeps them
  const drop = (lbl) => { const x = [...document.querySelectorAll('#fhPlanItems .plan-item-row')].find((x) => x.querySelector('.pi-label').value === lbl); x.remove(); fhUpdate(); };
  drop('Use of Utility Vehicle');
  out.dropUtility = { total: _fhTotal, note: note() };
  el('fhUtilityVeh').checked = true; fhUpdate();
  out.utilityFromCatalog = _fhTotal;

  // ── A save from before 12/02 (key '3130', two rows, no savings) ──
  resetFHQuote();
  const oldSave = { fields: { fhShipPlan: '3130', fhCmpB_plan: 'ship|3130|Receiving of Remains' },
    activePlanKey: '3130', activePlanType: 'ship', lockedPlanDiscount: 0,
    planItems: [
      { label: 'Basic Services of Funeral Director & Staff', amount: '2425', taxable: false, tax: 'exempt', slot: 'BASIC' },
      { label: 'Use of Hearse', amount: '705', taxable: false, tax: 'exempt', slot: 'VEHICLE' } ] };
  _bwRestoreFhState(oldSave); fhUpdate();
  out.old = { sel: el('fhShipPlan').value, retired: el('fhShipPlan').querySelectorAll('option.bw-retired-option').length,
    key: _activePlanKey, type: _activePlanType, total: _fhTotal, lines: lines(), note: note(),
    cmp: el('fhCmpB_plan').value, cmpRetired: el('fhCmpB_plan').querySelectorAll('option.bw-retired-option').length };
  el('fhUtilityVeh').checked = true; fhUpdate();
  out.oldPlusUtility = { total: _fhTotal, disc: (_fhLines || []).filter((l) => l.isDiscount).map((l) => l.amount) };
  resetFHQuote();

  // Save -> restore round trip of the new plan
  el('fhShipPlan').value = '3165'; fhPlanChange('ship');
  const st = captureFhState();
  resetFHQuote(); _bwRestoreFhState(st); fhUpdate();
  out.roundTrip = { key: st.activePlanKey, total: _fhTotal };
  return out;
}, NAME);

ok('FH_PLANS.ship has the $3,165 plan under key 3165, and no 3130 key', r.plan && r.plan.name === NAME && r.plan.price === 3165 && r.oldKeyGone, r.plan);
ok('dropdowns read $3,165 (FH builder and Option B compare); the $3,130 option is gone',
  r.shipOpt === NAME + ' — $3,165' && r.cmpOpt === 'Receiving of Remains — $3,165' && r.shipOldOpt === null, [r.shipOpt, r.cmpOpt, r.shipOldOpt]);
const f = r.fresh;
const want = [['Basic Services of Funeral Director & Staff', 2425], ['Use of Hearse', 705], ['Use of Utility Vehicle', 205], [NAME + ' Discount', -170]];
ok('package lines: basic services 2,425 + hearse 705 + utility vehicle 205, savings line -170 named "' + NAME + ' Discount"',
  f.lines.length === 4 && want.every((w, i) => f.lines[i].label === w[0] && f.lines[i].amount === w[1]) && f.lines[3].isDiscount, f.lines);
ok('quote total $3,165: subtotal $3,335, savings -$170, net $3,165', same(f.total, 3165) && f.sub === '$3,335.00' && f.disc === '-$170.00' && f.net === '$3,165.00', f);
ok('all services, no tax (same taxability as the existing items)', f.lines.every((l) => !l.taxable) && f.tax === 0, f);
ok('slots: BASIC, VEHICLE, VEHICLE; no savings note on the untouched package', JSON.stringify(f.slots) === '["BASIC","VEHICLE","VEHICLE"]' && !f.note, f);
ok('utility vehicle taken out -> all savings off ($3,130), note names the vehicle slot',
  same(r.dropUtility.total, 3130) && /Hearse \/ vehicle/.test(r.dropUtility.note), r.dropUtility);
ok('utility vehicle from the catalog fills the slot again -> $3,165', same(r.utilityFromCatalog, 3165), r.utilityFromCatalog);

const o = r.old;
ok('old save (key 3130) reopens on the new plan: select 3165, no retired option, active key 3165',
  o.sel === '3165' && o.retired === 0 && o.key === '3165' && o.type === 'ship', o);
ok('old save keeps its saved rows and its saved $3,130 (savings held off by the slot rule, note says why)',
  same(o.total, 3130) && o.lines.length === 2 && !o.lines.some((l) => l.isDiscount) && /Hearse \/ vehicle/.test(o.note), o);
ok('old Option B value maps to the new option', o.cmp === 'ship|3165|Receiving of Remains' && o.cmpRetired === 0, o);
ok('old save + utility vehicle = the new package ($3,165, -170 savings)', same(r.oldPlusUtility.total, 3165) && JSON.stringify(r.oldPlusUtility.disc) === '[-170]', r.oldPlusUtility);
ok('save/restore round trip of the new plan: key 3165, $3,165', r.roundTrip.key === '3165' && same(r.roundTrip.total, 3165), r.roundTrip);

// ── GA and ClearPoint read the FH lines ──
await page.evaluate(() => { show('fh-quote', null); resetFHQuote(); el('fhShipPlan').value = '3165'; fhPlanChange('ship'); fhUpdate(); });
const q = await page.evaluate(() => ({ total: _fhTotal, tax: _bwTaxOfLines(_fhLines) }));

const g = await page.evaluate(async () => {
  show('ga-contract', null);
  gaImportFromFH();
  el('gaInsuredName').value = 'Test Insured';
  let blob = null;
  const realCreate = URL.createObjectURL;
  URL.createObjectURL = function (b) { blob = b; return realCreate.call(URL, b); };
  try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
  if (!blob) return { error: 'no PDF produced' };
  const doc = await PDFLib.PDFDocument.load(new Uint8Array(await blob.arrayBuffer()), { ignoreEncryption: true });
  const fm = doc.getForm();
  const get = (n) => { try { return fm.getTextField(n).getText() || ''; } catch (e) { return null; } };
  return { hearse: get('1002-14 - Hearse'), other: get('1002-14 - Other Services'), fwdRecv: get('1002-14 - Forwarding/Receiving Remains'),
    left: [get('1002-14 - Other (specify)'), get('1002-14 - Other - 1')], services: get('1002-14 - Total Services'),
    guaranteed: get('1002-14 - Total Guaranteed Funeral Price'), cash: get('Text12'), grand: get('Text13') };
});
ok('GA: hearse 705.00, utility vehicle on Other Services 205.00, Forwarding/Receiving empty (itemized)',
  !g.error && money(g.hearse) === 705 && money(g.other) === 205 && !g.fwdRecv, g);
ok('GA: package savings on the Other (specify) row, -170.00', g.left[0] === NAME + ' Discount' && money(g.left[1]) === -170, g.left);
ok('GA grand total equals the quote total ($3,165)', same(money(g.grand), q.total) && same(q.total, 3165), { grand: g.grand, quote: q.total });

const READ_CP = `(async function(b64){
  var raw = atob(b64), arr = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  var doc = await PDFLib.PDFDocument.load(arr, { ignoreEncryption: true });
  var PN = PDFLib.PDFName, vals = {};
  doc.getPages().forEach(function(pg, pi){
    var an = pg.node.Annots(); if (!an) return;
    for (var j = 0; j < an.size(); j++) {
      var a = an.lookup(j, PDFLib.PDFDict); if (!a) continue;
      var t = a.get(PN.of('T')), par = a.lookup(PN.of('Parent'));
      if (!t && par) t = par.get(PN.of('T'));
      if (!t) continue;
      var nm = t.decodeText ? t.decodeText() : String(t);
      var v = a.get(PN.of('V')) || (par && par.get(PN.of('V')));
      var val = v instanceof PDFLib.PDFName ? '' : v ? (v.decodeText ? v.decodeText() : String(v)) : '';
      if (val) vals[pi + ':' + nm] = val;
    }
  });
  return vals;
})`;
await page.evaluate(() => {
  show('cp-contract', null);
  cpClearAll();
  cpImportFromFH();
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
  set('cpFirstName', 'Test'); set('cpLastName', 'Insured'); set('cpContractDate', '2026-12-02'); set('cpContractNum', '7700002');
});
const dl = page.waitForEvent('download', { timeout: 90000 });
const res = await page.evaluate(async () => { try { await generateClearPointContract(); return 'ok'; } catch (e) { return 'threw: ' + e.message; } });
let c = { error: res };
if (res === 'ok') {
  const d = await dl;
  const chunks = []; for await (const ch of await d.createReadStream()) chunks.push(ch);
  const v = await page.evaluate(`(${READ_CP})(${JSON.stringify(Buffer.concat(chunks).toString('base64'))})`);
  const any = (nm) => { const k = Object.keys(v).find((k) => k.endsWith(':' + nm)); return k ? v[k] : ''; };
  c = { hearse: any('undefined_10'), fwdRecv: any('undefined_12'), other: any('undefined_13'),
    left: [v['2:Specify 1'] || '', v['2:undefined_14'] || ''], total: v['2:FPTotal'] };
}
ok('ClearPoint: hearse 705.00, utility vehicle on Other Services/Vehicle 205.00, Forwarding/Receiving empty',
  !c.error && money(c.hearse) === 705 && money(c.other) === 205 && !c.fwdRecv, c);
ok('ClearPoint: package savings row -170.00 and plan total equals the quote total',
  c.left && c.left[0] === NAME + ' Discount' && money(c.left[1]) === -170 && same(money(c.total), q.total), c);

await page.evaluate(() => { show('fh-quote', null); resetFHQuote(); });
const realErrs = errs.filter((e) => !/^dialog: .*(Funeral Recipient|has changed since)/.test(e));
ok('no page errors', realErrs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
