// FH quote: a courtesy, infant or clergy discount is ADDED ON TOP of the package (plan) savings.
// They stack, always (Martice, FINAL ruling 12/02/2026, reversing his 12/01 "one or the other"
// rule that 16939237 built). Both discount lines apply; nothing says a courtesy discount
// "replaces the package savings" any more. The slot rule (tests/test-fh-package-slot-rule.mjs) is
// still the only thing that removes the savings. Combined quote, print text, the family quote
// model (S4 plan-savings note), ClearPoint and GA all follow; GA and ClearPoint carry both lines on
// their one combined discount row (b4eaf5fd). The GA and ClearPoint PDFs are generated and read back.
// Fake Firebase only: nothing is saved, and the save/persist functions are stubbed to throw.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const money = (s) => +String(s || '0').replace(/[$,\s]/g, '') || 0;
const same = (a, b) => Math.abs(a - b) < 0.005;
const S4 = 'Plan savings apply when the casket or cremation container is purchased from Bonney Watson and no plan items are removed. The plan price includes our full basic services fee.';

const browser = await chromium.launch();
const ctx = await browser.newContext({ acceptDownloads: true });
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('dialog', d => { errs.push('dialog: ' + d.message().slice(0, 160)); d.accept(); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw-test');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.fill('#bwUser', 'martice');
await page.fill('#bwPass', 'pw-test');
await page.click('#bwGateBtn');
await page.waitForTimeout(600);
await page.evaluate(() => {
  ['persistSavedQuotes', 'saveCemQuote', 'saveFhQuote', 'saveCombQuote', 'saveQuote'].forEach(n => {
    if (typeof window[n] === 'function') window[n] = function () { throw new Error('test must not save: ' + n); };
  });
});

const r = await page.evaluate(async () => {
  const out = {};
  const SEL = { burial:'fhBurialPlan', crem:'fhCremPlan', direct:'fhDirectCremPlan', dburial:'fhDirectBurialPlan' };
  const rows = () => [...document.querySelectorAll('#fhPlanItems .plan-item-row')];
  const row = lbl => rows().find(x => x.querySelector('.pi-label').value === lbl);
  const plan = (type, key) => { resetFHQuote(); el(SEL[type]).value = key; fhPlanChange(type); };
  const pkgName = () => FH_PLANS[_activePlanType][_activePlanKey].name;
  // The package's own savings line, as a positive number
  const pkg = () => -((_fhLines || []).filter(l => l.isDiscount && l.label.indexOf(pkgName() + ' Discount') === 0).reduce((s, l) => s + l.amount, 0));
  const discs = () => (_fhLines || []).filter(l => l.isDiscount).map(l => l.label + ' = ' + l.amount);
  const note = () => { const n = el('fhPlanSavingsNote'); return n && n.style.display !== 'none' ? n.textContent : ''; };
  const preTax = () => (_fhLines || []).reduce((s, l) => s + l.amount, 0);
  const snap = () => ({ pkg: pkg(), note: note(), discs: discs(), preTax: preTax(), total: _fhTotal,
    shown: el('fhPlanDiscount').textContent, planNet: el('fhPlanNet').textContent, planSub: el('fhPlanSubtotal').textContent });
  // Add a discount row the way a counselor fills it in
  const addDisc = (label, amount, mode, applies) => {
    addFhDiscount();
    const d = [...document.querySelectorAll('#fhDiscountList .disc-row')].pop();
    d.querySelector('.disc-applies').value = applies === undefined ? 'all' : applies;
    d.querySelector('.disc-mode-fh').value = mode || 'flat';
    d.querySelector('.disc-amt').value = String(amount);
    d.querySelector('.disc-note').value = label;
    fhUpdate();
    return d;
  };
  const removeDisc = d => { d.querySelector('.cl-remove').click(); };
  show('fh-quote', null);
  out.labelTitle = (addFhDiscount(), document.querySelector('#fhDiscountList .disc-row .disc-note').title);

  // ── Martice's example: Graveside Service Plan ($480 savings) + a $250 courtesy discount ──
  plan('burial', '4900');
  out.gsBase = snap();
  let d = addDisc('Courtesy Discount', 250);
  out.gs = snap();
  out.gs.pkgLabel = pkgName() + ' Discount';
  removeDisc(d);
  out.gsRemoved = snap();

  // ── Infant (percent) and clergy (exempt only) stack too ──
  plan('crem', '6725'); d = addDisc('Infant Discount', 10, 'percent');
  out.infant = { pkg: pkg(), note: note(), discs: discs() };
  plan('burial', '4900'); d = addDisc('Clergy Discount', 500, 'flat', 'exempt');
  out.clergy = { pkg: pkg(), note: note(), discs: discs() };
  plan('direct', '3535'); d = addDisc('Professional courtesy', 250);
  out.courtesyWording = { pkg: pkg(), note: note(), discs: discs() };

  // ── Courtesy + other discounts: every line stays ──
  plan('burial', '7220');
  addDisc('Manager Adjustment', 200); addDisc('Promo', 5, 'percent');
  d = addDisc('Courtesy Discount', 900);
  out.othersPlusCourtesy = { pkg: pkg(), note: note(), discs: discs() };

  // ── Two people: savings x2 stay with a courtesy discount ──
  plan('burial', '4900'); el('fhPersonQty').value = 2; fhUpdate();
  out.twoBefore = pkg();
  d = addDisc('Courtesy Discount', 1200); out.twoWith = { pkg: pkg(), discs: discs() };
  el('fhPersonQty').value = 1;

  // ── Slot rule still in charge: removing a plan item drops the savings, courtesy or not ──
  plan('burial', '4900'); row('Flower Allowance').remove(); fhUpdate();
  out.slotShort = { pkg: pkg(), note: note(), discs: discs() };
  d = addDisc('Courtesy Discount', 250);
  out.slotShortCourtesy = { pkg: pkg(), note: note(), discs: discs() };

  // ── Save state -> reset -> restore (in memory only) keeps both lines ──
  plan('burial', '4900'); addDisc('Courtesy Discount', 250);
  const st = captureFhState();
  const before = { total: _fhTotal, pkg: pkg() };
  resetFHQuote(); _bwRestoreFhState(st); fhUpdate();
  out.roundTrip = { before, after: { total: _fhTotal, pkg: pkg(), discs: discs(), note: note() } };

  // ── Downstream: family quote model (S4), combined quote, print/export text, ClearPoint import ──
  const m = bwFhQuoteModel();
  const sf = m.surfaces.find(s => s.kind === 'fh');
  out.model = { discount: sf && sf.discount ? { name: sf.discount.name, amount: sf.discount.amount, fine: sf.discount.fine || '' } : null };
  _syncCombinedFuneral();
  out.combined = { discs: _combFhLines.filter(l => l.isDiscount).map(l => l.label), total: _combFhTotal, fhTotal: _fhTotal };
  out.exportText = buildExportText(_fhLines, _fhTotal, 'Test', 'Funeral Home Quote');
  out.pkgLabel = pkgName() + ' Discount';
  out.quoteTotal = _fhTotal; out.quoteTax = _bwTaxOfLines(_fhLines);
  show('cp-contract', null); cpImportFromFH();
  out.cp = { discs: _cpPricing.lines.filter(l => l.isDiscount).map(l => l.label), total: _cpPricing.total, fhTotal: _fhTotal };

  // ── GA: generate the real PDF and read the totals and the discount row back ──
  show('ga-contract', null); gaImportFromFH();
  el('gaInsuredName').value = 'Test Insured';
  let bytes = null;
  const realCreate = URL.createObjectURL;
  URL.createObjectURL = function (blob) { bytes = blob; return realCreate.call(URL, blob); };
  try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
  if (bytes) {
    const doc = await PDFLib.PDFDocument.load(new Uint8Array(await bytes.arrayBuffer()), { ignoreEncryption: true });
    const f = doc.getForm();
    const get = n => { try { return f.getTextField(n).getText() || ''; } catch (e) { return null; } };
    out.ga = { grand: get('Text13'), guaranteed: get('1002-14 - Total Guaranteed Funeral Price'), cash: get('Text12'),
      left: [[get('1002-14 - Other (specify)'), get('1002-14 - Other - 1')], [get('1002-14 - Other (specify) - 2'), get('1002-14 - Other - 2')]] };
  } else out.ga = { error: 'no PDF produced' };
  return out;
});

// ClearPoint PDF for the same quote: page-2 values read from the page annotations.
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
  show('cp-contract', null); cpClearAll(); cpImportFromFH();
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
  set('cpFirstName', 'Test'); set('cpLastName', 'Insured'); set('cpContractDate', '2026-12-02'); set('cpContractNum', '7700001');
});
const dl = page.waitForEvent('download', { timeout: 90000 });
const cpRes = await page.evaluate(async () => { try { await generateClearPointContract(); return 'ok'; } catch (e) { return 'threw: ' + e.message; } });
let cpPdf = { error: cpRes };
if (cpRes === 'ok') {
  const dd = await dl;
  const chunks = []; for await (const c of await dd.createReadStream()) chunks.push(c);
  const v = await page.evaluate(`(${READ_CP})(${JSON.stringify(Buffer.concat(chunks).toString('base64'))})`);
  cpPdf = { left: [[v['2:Specify 1'] || '', v['2:undefined_14'] || ''], [v['2:Specify 2'] || '', v['2:undefined_15'] || '']], total: v['2:FPTotal'] };
}
await page.evaluate(() => { show('fh-quote', null); resetFHQuote(); });

console.log('\n1. Graveside Service Plan + $250 courtesy (Martice\'s example)');
const gb = r.gsBase, g = r.gs;
console.log('        base: pre-tax ' + gb.preTax.toFixed(2) + ', total ' + gb.total.toFixed(2) + ' | with courtesy: pre-tax ' + g.preTax.toFixed(2) + ', total ' + g.total.toFixed(2));
ok('base: $480 package savings, one discount line, no note', gb.pkg === 480 && gb.discs.length === 1 && !gb.note, gb);
ok('with the courtesy: BOTH lines (package savings -480 and Courtesy Discount -250)',
  g.pkg === 480 && g.discs.length === 2 && g.discs.indexOf(g.pkgLabel + ' = -480') >= 0 && g.discs.indexOf('Courtesy Discount = -250') >= 0, g.discs);
ok('no "replaces the package savings" note; plan panel still shows -$480.00', !g.note && g.shown === '-$480.00' && g.planNet === gb.planNet, g);
ok('quote drops by exactly the $250 courtesy (pre-tax and total)', same(gb.preTax - g.preTax, 250) && same(gb.total - g.total, 250), [gb.total, g.total]);
ok('removing the courtesy: back to the base quote', r.gsRemoved.pkg === 480 && r.gsRemoved.discs.length === 1 && same(r.gsRemoved.total, gb.total), r.gsRemoved);
ok('label box hint says the discount is added on top', /added on top of the package savings/.test(r.labelTitle) && !/replace/i.test(r.labelTitle), r.labelTitle);

console.log('\n2. Infant, clergy and other wordings stack too');
ok('infant 10% on a cremation plan: $585 savings + infant line', r.infant.pkg === 585 && r.infant.discs.length === 2 && !r.infant.note, r.infant);
ok('clergy $500 (exempt only): $480 savings + clergy line', r.clergy.pkg === 480 && r.clergy.discs.length === 2 && !r.clergy.note, r.clergy);
ok('"Professional courtesy" on a direct cremation: $470 savings + the courtesy line', r.courtesyWording.pkg === 470 && r.courtesyWording.discs.length === 2 && !r.courtesyWording.note, r.courtesyWording);
ok('courtesy + manager adjustment + promo: all four lines (package included)', r.othersPlusCourtesy.pkg === 715 && r.othersPlusCourtesy.discs.length === 4, r.othersPlusCourtesy);
ok('two people: $960 savings stay with a courtesy discount', r.twoBefore === 960 && r.twoWith.pkg === 960 && r.twoWith.discs.length === 2, [r.twoBefore, r.twoWith]);

console.log('\n3. Slot rule unchanged');
ok('Flower Allowance removed: savings 0, note names Flowers', r.slotShort.pkg === 0 && /Flowers/.test(r.slotShort.note) && r.slotShort.discs.length === 0, r.slotShort);
ok('...adding a courtesy: savings still 0 (slot rule), note still names Flowers, courtesy line shows',
  r.slotShortCourtesy.pkg === 0 && /^Package savings removed/.test(r.slotShortCourtesy.note) && r.slotShortCourtesy.discs.length === 1 && /^Courtesy Discount/.test(r.slotShortCourtesy.discs[0]), r.slotShortCourtesy);

console.log('\n4. Save state round trip and downstream outputs (Graveside + $250 courtesy)');
ok('save/restore round trip: same total, both lines', same(r.roundTrip.before.total, r.roundTrip.after.total) && r.roundTrip.after.pkg === 480 && r.roundTrip.after.discs.length === 2 && !r.roundTrip.after.note, r.roundTrip);
ok('family quote model: one "Discounts" credit of $730 with the S4 plan-savings note', r.model.discount && r.model.discount.name === 'Discounts' && same(r.model.discount.amount, 730) && r.model.discount.fine === S4, r.model);
ok('combined quote: both discount lines, same total as the FH quote', JSON.stringify(r.combined.discs) === JSON.stringify([r.pkgLabel, 'Courtesy Discount']) && same(r.combined.total, r.combined.fhTotal), r.combined);
ok('print/export text: both the package discount and the courtesy line', /Courtesy Discount/.test(r.exportText) && r.exportText.indexOf(r.pkgLabel) >= 0, r.exportText);
ok('ClearPoint import: both discount lines, total = FH total', JSON.stringify(r.cp.discs) === JSON.stringify([r.pkgLabel, 'Courtesy Discount']) && same(r.cp.total, r.cp.fhTotal), r.cp);
const comboLbl = r.pkgLabel + ' + Courtesy Discount';
ok('GA PDF: grand total equals the quote total', !r.ga.error && same(money(r.ga.grand), r.quoteTotal), { ga: r.ga, quote: r.quoteTotal });
ok('GA PDF page 1: guaranteed + cash advance (tax included) = grand total', !r.ga.error && same(money(r.ga.guaranteed) + money(r.ga.cash), money(r.ga.grand)), r.ga);
ok('GA PDF: ONE discount row "' + comboLbl + '" at -730.00; row 2 empty', !r.ga.error && r.ga.left[0][0] === comboLbl && money(r.ga.left[0][1]) === -730 && !r.ga.left[1][0], r.ga.left);
ok('ClearPoint PDF: plan total equals the quote total', !cpPdf.error && same(money(cpPdf.total), r.quoteTotal), { cp: cpPdf, quote: r.quoteTotal });
ok('ClearPoint PDF: the same one combined row at -730.00', !cpPdf.error && cpPdf.left[0][0] === comboLbl && money(cpPdf.left[0][1]) === -730 && !cpPdf.left[1][0], cpPdf.left);
const realErrs = errs.filter((e) => !/^dialog: .*(Funeral Recipient|has changed since)/.test(e));
ok('no page errors or dialogs', realErrs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
