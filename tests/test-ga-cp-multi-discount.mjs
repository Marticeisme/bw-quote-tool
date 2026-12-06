// GA and ClearPoint contracts carry EVERY FH discount line - 12/01/2026.
//
// Found while testing the (since reversed) courtesy rule 16939237: the GA contract read only the FIRST FH
// discount line. An FH pre-need quote with the package savings plus a promotion discount (Martice:
// "GA can sometimes carry a second discount if there is a certain promotion we are running") printed
// a GA total too high by the promotion. Infant and clergy discounts never reach GA (at-need only);
// a promotion does. ClearPoint already summed every discount into its total, but named only the
// first one on the row that carried the combined amount.
//
// The rule held here (Martice, 12/01: "the discounts would have to be combined onto one line for
// it to register correctly, that should be the rule"): the contract's grand total equals the quote
// total, and ALL the discounts share ONE left "Other (specify)" row ("A + B", one negative amount).
// One discount, or none, prints as before.
//
// Drives the real UI, generates the real GA and ClearPoint PDFs and reads the fields out of the
// bytes. Fake Firebase only: production is never contacted and nothing here saves or persists.
// Set GA_DISC_PDF_DIR to also write the generated PDFs there (for rasterizing by eye).
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const OUT = process.env.GA_DISC_PDF_DIR || '';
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

// Build the FH quote the way a counselor does (package + Discounts panel rows + custom lines).
async function buildFH(spec) {
  return page.evaluate(async (spec) => {
    const SEL = { burial: 'fhBurialPlan', crem: 'fhCremPlan', direct: 'fhDirectCremPlan' };
    show('fh-quote', null);
    resetFHQuote();
    el(SEL[spec.plan[0]]).value = spec.plan[1];
    fhPlanChange(spec.plan[0]);
    (spec.dropRows || []).forEach((lbl) => {
      const r = [...document.querySelectorAll('#fhPlanItems .plan-item-row')].find((x) => x.querySelector('.pi-label').value === lbl);
      if (r) r.remove();
    });
    (spec.custom || []).forEach((c) => {
      addFhLine();
      const row = [...document.querySelectorAll('#fhCustomLines .custom-line-row')].pop();
      row.querySelector('.cl-desc').value = c.label;
      row.querySelector('.cl-amt').value = String(c.amount);
      row.querySelector('.cl-tax').value = c.taxable === false ? 'exempt' : 'taxable';
    });
    (spec.discounts || []).forEach((d) => {
      addFhDiscount();
      const row = [...document.querySelectorAll('#fhDiscountList .disc-row')].pop();
      row.querySelector('.disc-applies').value = d.applies || 'all';
      row.querySelector('.disc-mode-fh').value = d.mode || 'flat';
      row.querySelector('.disc-amt').value = String(d.amount);
      row.querySelector('.disc-note').value = d.label;
    });
    if (spec.deathCerts) el('fhDeathCerts').value = String(spec.deathCerts);
    if (spec.county) el('fhCountyFee').value = String(spec.county);
    fhUpdate();
    await new Promise((r) => setTimeout(r, 250));
    return { quoteTotal: _fhTotal, quoteTax: _bwTaxOfLines(_fhLines),
      discs: _fhLines.filter((l) => l.isDiscount).map((l) => ({ label: l.label, amount: l.amount })) };
  }, spec);
}

async function ga(spec, name) {
  const r = await page.evaluate(async (spec) => {
    show('ga-contract', null);
    gaImportFromFH();
    el('gaInsuredName').value = 'Test Insured';
    document.querySelectorAll('#gaCustomReview .ga-cust-dest').forEach((s) => {
      const lbl = decodeURIComponent(s.parentNode.querySelector('[data-ga-cust-label]').getAttribute('data-ga-cust-label'));
      if (spec.gaDest && spec.gaDest[lbl]) s.value = spec.gaDest[lbl];
    });
    let blob = null;
    const realCreate = URL.createObjectURL;
    URL.createObjectURL = function (b) { blob = b; return realCreate.call(URL, b); };
    try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
    if (!blob) return { error: 'no PDF produced' };
    const u8 = new Uint8Array(await blob.arrayBuffer());
    const doc = await PDFLib.PDFDocument.load(u8, { ignoreEncryption: true });
    const f = doc.getForm();
    const get = (n) => { try { return f.getTextField(n).getText() || ''; } catch (e) { return null; } };
    let b64 = ''; for (let i = 0; i < u8.length; i += 0x8000) b64 += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return {
      left: [[get('1002-14 - Other (specify)'), get('1002-14 - Other - 1')], [get('1002-14 - Other (specify) - 2'), get('1002-14 - Other - 2')]],
      services: get('1002-14 - Total Services'), guaranteed: get('1002-14 - Total Guaranteed Funeral Price'),
      cash: get('Text12'), grand: get('Text13'), b64: btoa(b64),
    };
  }, spec);
  if (OUT && r.b64) fs.writeFileSync(path.join(OUT, 'GA - ' + name + '.pdf'), Buffer.from(r.b64, 'base64'));
  delete r.b64;
  return r;
}

// ClearPoint: page-2 values read from the page annotations (as test-clearpoint-fields.mjs does).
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

async function cp(spec, name) {
  await page.evaluate((spec) => {
    show('cp-contract', null);
    cpClearAll();
    cpImportFromFH();
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    set('cpFirstName', 'Test'); set('cpLastName', 'Insured'); set('cpContractDate', '2026-12-01'); set('cpContractNum', '7700001');
    document.querySelectorAll('#cpCustomReview .cp-cust-dest').forEach((s) => {
      const lbl = decodeURIComponent(s.parentNode.querySelector('[data-cp-cust-label]').getAttribute('data-cp-cust-label'));
      if (spec.cpDest && spec.cpDest[lbl]) s.value = spec.cpDest[lbl];
    });
  }, spec);
  const dl = page.waitForEvent('download', { timeout: 90000 });
  const res = await page.evaluate(async () => { try { await generateClearPointContract(); return 'ok'; } catch (e) { return 'threw: ' + e.message; } });
  if (res !== 'ok') return { error: res };
  const d = await dl;
  const chunks = []; for await (const c of await d.createReadStream()) chunks.push(c);
  const buf = Buffer.concat(chunks);
  if (OUT) fs.writeFileSync(path.join(OUT, 'CP - ' + name + '.pdf'), buf);
  const v = await page.evaluate(`(${READ_CP})(${JSON.stringify(buf.toString('base64'))})`);
  return {
    left: [[v['2:Specify 1'] || '', v['2:undefined_14'] || ''], [v['2:Specify 2'] || '', v['2:undefined_15'] || '']],
    services: v['2:fill_60'], fp: v['2:FP'], ca: v['2:CATotal'], total: v['2:FPTotal'],
  };
}

const V_AND_F = ['burial', '7220'];             // Viewing & Funeral (burial), $715 package savings
const PROMO = { label: 'Holiday Promotion', amount: 200 };

console.log('\n1. Package savings + a $200 promotion: GA and ClearPoint total = the quote total, both discounts named');
{
  const spec = { plan: V_AND_F, discounts: [PROMO], deathCerts: 3, county: 100 };
  const q = await buildFH(spec);
  ok('the quote has two discount lines (package savings + promotion)', q.discs.length === 2 && q.discs[1].label === 'Holiday Promotion', q.discs);
  const pkgLbl = q.discs[0].label, pkgAmt = Math.abs(q.discs[0].amount);
  const g = await ga(spec, '1 package + promotion');
  ok('GA grand total equals the quote total', !g.error && same(money(g.grand), q.quoteTotal), { grand: g.grand, quote: q.quoteTotal });
  ok('GA page 1: guaranteed + cash advance (tax included) = grand total', same(money(g.guaranteed) + money(g.cash), money(g.grand)), g);
  ok('GA: both discounts combined on ONE row ("<package> + Holiday Promotion", -(savings + 200)); row 2 empty',
    g.left[0][0] === pkgLbl + ' + Holiday Promotion' && money(g.left[0][1]) === -(pkgAmt + 200) && !g.left[1][0] && !g.left[1][1], g.left);
  const c = await cp(spec, '1 package + promotion');
  ok('ClearPoint plan total equals the quote total', !c.error && same(money(c.total), q.quoteTotal), { cp: c.total, quote: q.quoteTotal, err: c.error });
  ok('ClearPoint: the same one combined row (it used to show only the first label on the combined amount)',
    c.left[0][0] === pkgLbl + ' + Holiday Promotion' && money(c.left[0][1]) === -(pkgAmt + 200) && !c.left[1][0], c.left);
}

console.log('\n2. Two discounts + a left-side item: the discounts share one row, the item keeps the other');
{
  const spec = { plan: V_AND_F, discounts: [PROMO], custom: [{ label: 'Extra Staff Hour', amount: 150, taxable: false }],
    gaDest: { 'Extra Staff Hour': 'left' }, cpDest: { 'Extra Staff Hour': 'left' } };
  const q = await buildFH(spec);
  const pkgLbl = q.discs[0].label, both = Math.abs(q.discs[0].amount) + 200;
  const g = await ga(spec, '2 two discounts + left item');
  ok('GA grand total equals the quote total', !g.error && same(money(g.grand), q.quoteTotal), { grand: g.grand, quote: q.quoteTotal });
  ok('GA row 1: the custom item; row 2: "<package> + Holiday Promotion" with the combined amount',
    g.left[0][0] === 'Extra Staff Hour' && money(g.left[0][1]) === 150 &&
    g.left[1][0] === pkgLbl + ' + Holiday Promotion' && money(g.left[1][1]) === -both, g.left);
  const c = await cp(spec, '2 two discounts + left item');
  ok('ClearPoint plan total equals the quote total', !c.error && same(money(c.total), q.quoteTotal), { cp: c.total, quote: q.quoteTotal, err: c.error });
  ok('ClearPoint rows match GA', c.left[0][0] === 'Extra Staff Hour' && c.left[1][0] === pkgLbl + ' + Holiday Promotion' && money(c.left[1][1]) === -both, c.left);
}

console.log('\n3. A percent promotion on taxable items only (lowers the tax too)');
{
  const spec = { plan: V_AND_F, discounts: [{ label: 'Merchandise Promotion', amount: 10, mode: 'percent', applies: 'taxable' }] };
  const q = await buildFH(spec);
  const g = await ga(spec, '3 percent taxable promotion');
  ok('GA grand total equals the quote total', !g.error && same(money(g.grand), q.quoteTotal), { grand: g.grand, quote: q.quoteTotal });
  ok('GA: one combined row naming both', g.left[0][0] === q.discs[0].label + ' + Merchandise Promotion (10%)' &&
    same(money(g.left[0][1]), q.discs.reduce((s, d) => s + d.amount, 0)) && !g.left[1][0], g.left);
  const c = await cp(spec, '3 percent taxable promotion');
  ok('ClearPoint plan total equals the quote total', !c.error && same(money(c.total), q.quoteTotal), { cp: c.total, quote: q.quoteTotal });
}

console.log('\n4. Package savings only: as before (one discount row)');
{
  const spec = { plan: V_AND_F, deathCerts: 2 };
  const q = await buildFH(spec);
  const g = await ga(spec, '4 package only');
  ok('GA grand total equals the quote total', !g.error && same(money(g.grand), q.quoteTotal), { grand: g.grand, quote: q.quoteTotal });
  ok('GA: the package discount on row 1, row 2 empty', q.discs.length === 1 && g.left[0][0] === q.discs[0].label &&
    money(g.left[0][1]) === q.discs[0].amount && !g.left[1][0] && !g.left[1][1], g.left);
  const c = await cp(spec, '4 package only');
  ok('ClearPoint plan total equals the quote total; one discount row', same(money(c.total), q.quoteTotal) && c.left[0][0] === q.discs[0].label && !c.left[1][0], c);
  // single discount + a left item: item row 1, discount row 2 (the existing layout)
  const spec2 = { plan: V_AND_F, custom: [{ label: 'Extra Staff Hour', amount: 150, taxable: false }], gaDest: { 'Extra Staff Hour': 'left' } };
  const q2 = await buildFH(spec2);
  const g2 = await ga(spec2, '4b package + left item');
  ok('with a left item: item on row 1, the discount on row 2 (as before)',
    g2.left[0][0] === 'Extra Staff Hour' && g2.left[1][0] === q2.discs[0].label && same(money(g2.grand), q2.quoteTotal), g2.left);
}

console.log('\n5. No discount at all (package savings held off by the slot rule)');
{
  const spec = { plan: ['burial', '4900'], dropRows: ['Flower Allowance'] };
  const q = await buildFH(spec);
  const g = await ga(spec, '5 no discount');
  ok('the quote has no discount line', q.discs.length === 0, q.discs);
  ok('GA grand total equals the quote total; both left rows empty',
    same(money(g.grand), q.quoteTotal) && !g.left[0][0] && !g.left[1][0] && money(g.services) > 0, g);
  const c = await cp(spec, '5 no discount');
  ok('ClearPoint plan total equals the quote total; no discount row', same(money(c.total), q.quoteTotal) && !c.left[0][0], c);
}

console.log('\n6. Courtesy discount stacks with the package savings (Martice 12/02): both on the one row');
{
  const spec = { plan: V_AND_F, discounts: [{ label: 'Courtesy Discount', amount: 1000 }] };
  const q = await buildFH(spec);
  const g = await ga(spec, '6 courtesy');
  const pkgLbl = q.discs[0] && q.discs[0].label, both = Math.abs((q.discs[0] || {}).amount || 0) + 1000;
  ok('two discount lines on the quote: the package savings and the courtesy', q.discs.length === 2 && / Discount$/.test(pkgLbl) && q.discs[1].label === 'Courtesy Discount', q.discs);
  ok('GA grand total equals the quote total; "<package> + Courtesy Discount" -(savings + 1,000) on row 1',
    same(money(g.grand), q.quoteTotal) && g.left[0][0] === pkgLbl + ' + Courtesy Discount' && money(g.left[0][1]) === -both && !g.left[1][0], g);
  const c = await cp(spec, '6 courtesy');
  ok('ClearPoint plan total equals the quote total; the same combined row', same(money(c.total), q.quoteTotal) && c.left[0][0] === pkgLbl + ' + Courtesy Discount' && money(c.left[0][1]) === -both, c);
}

await page.evaluate(() => { show('fh-quote', null); resetFHQuote(); });
const realErrs = errs.filter((e) => !/^dialog: .*(Funeral Recipient|has changed since)/.test(e));
ok('no page errors', realErrs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
