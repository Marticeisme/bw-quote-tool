// GA Statement of Goods & Services: page 1 foots (Martice 12/06).
//
// Page 1 has no Sales Tax amount of its own; its "Total Allowance for Cash Advance Items" box
// (Text12) lists Sales Tax inside it. The tool used to fill that box with the cash-advance
// subtotal only, while "Total Guaranteed and Non-Guaranteed" (Text13) included the tax, so
// Total Guaranteed Funeral Price + Text12 came up short of Text13 by exactly the tax.
// Rule held here: Text12 = sales tax + cash-advance subtotal (page 3's Text44), so page 1 adds
// up on its own, and page 3 still follows its labels. What is taxed is NOT decided here.
//
// Drives the real UI, generates the real GA PDF and reads the fields out of the bytes.
// Fake Firebase only: production is never contacted and nothing here saves.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const money = (s) => +String(s || '0').replace(/[$,\s]/g, '') || 0;
const same = (a, b) => Math.abs(a - b) < 0.005;

const CASES = {
  'burial: casket + vault + flowers + obituary + certificates + county fee': {
    type: 'preneed', plan: ['fhBurialPlan', 'burial', 7220], casket: 'Apollo Blue', deathCerts: 10, county: 100,
    flowers: [{ name: 'Casket Spray Test', price: 425.5 }],
    custom: [{ label: 'Outer Burial Container - Monticello Vault', amount: 1575 }, { label: 'Obituary', amount: 500, taxable: false }] },
  'cremation with an urn': { type: 'preneed', plan: ['fhCremPlan', 'crem', 4995], urns: [{ name: 'Grecian Blue Brass Urn', price: 260 }], deathCerts: 4, county: 115 },
  'at-need with visitation': { type: 'atneed', plan: ['fhBurialPlan', 'burial', 4075], viewing: 695, embalming: true, casket: 'Apollo Copper', deathCerts: 6, county: 100 },
  'cremation with florist flowers': { type: 'preneed', plan: ['fhCremPlan', 'crem', 4040], urns: [{ name: 'Grecian Blue Brass Urn', price: 260 }],
    flowers: [{ name: 'Urn Wreath Test', price: 275 }, { name: 'Standing Spray Test', price: 189.99 }], deathCerts: 3, county: 100 },
};

const browser = await chromium.launch();
const ctx = await browser.newContext();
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

async function run(spec) {
  return page.evaluate(async (spec) => {
    show('fh-quote', null); resetFHQuote();
    const t = document.getElementById(spec.type === 'atneed' ? 'fhTypeAN' : 'fhTypePN'); t.checked = true; t.dispatchEvent(new Event('change'));
    const sel = document.getElementById(spec.plan[0]); sel.value = String(spec.plan[2]); fhPlanChange(spec.plan[1]);
    if (spec.casket) { const c = CASKET_DATA.find((x) => x.n === spec.casket); fhCaskets.push({ name: c.n + ' (#' + c.i + ')', price: c.p, qty: 1 }); }
    (spec.urns || []).forEach((u) => fhUrns.push({ name: u.name, price: u.price, qty: 1 }));
    (spec.flowers || []).forEach((f) => fhFlowers.push({ name: f.name, price: f.price, qty: 1 }));
    if (spec.viewing) document.getElementById('fhViewing').value = String(spec.viewing);
    if (spec.embalming) document.getElementById('fhEmbalming').checked = true;
    (spec.custom || []).forEach((c) => {
      addFhLine();
      const row = [...document.querySelectorAll('#fhCustomLines .custom-line-row')].pop();
      row.querySelector('.cl-desc').value = c.label;
      row.querySelector('.cl-amt').value = String(c.amount);
      row.querySelector('.cl-tax').value = c.taxable === false ? 'exempt' : 'taxable';
    });
    if (spec.deathCerts) document.getElementById('fhDeathCerts').value = String(spec.deathCerts);
    if (spec.county) document.getElementById('fhCountyFee').value = String(spec.county);
    fhUpdate();
    await new Promise((r) => setTimeout(r, 250));
    const quoteTotal = _fhTotal, quoteTax = _bwTaxOfLines(_fhLines);
    show('ga-contract', null);
    gaImportFromFH();
    document.getElementById('gaInsuredName').value = 'Test Insured';
    let bytes = null;
    const realCreate = URL.createObjectURL;
    URL.createObjectURL = function (blob) { bytes = blob; return realCreate.call(URL, blob); };
    try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
    if (!bytes) return { error: 'no PDF produced' };
    const f = (await PDFLib.PDFDocument.load(new Uint8Array(await bytes.arrayBuffer()), { ignoreEncryption: true })).getForm();
    const get = (n) => { try { return f.getTextField(n).getText() || ''; } catch (e) { return null; } };
    const names = ['1002-14 - Total Guaranteed Funeral Price', 'Text12', 'Text13', 'CAW - Guar Sub Tot', 'CAW tax', 'GUARANTEED TOTAL', 'Text44', 'Text46',
                   '1002-14 - Casket', '1002-14 - Urn', '1002-14 - Total Visitation', 'Text29', 'Text31', 'Text33', 'Misc',
                   '1002-14 - Other - specify 1', '1002-14 - Other - specify 2', '1002-14 - Other - specify 3'];
    const v = {}; names.forEach((n) => { v[n] = get(n); });
    return { quoteTotal, quoteTax, v };
  }, spec);
}

for (const [name, spec] of Object.entries(CASES)) {
  console.log('\n' + name);
  const r = await run(spec);
  if (r.error) { ok('a GA PDF is produced', false, r.error); continue; }
  const v = r.v, m = (n) => money(v[n]);
  const tgfp = m('1002-14 - Total Guaranteed Funeral Price'), p1Cash = m('Text12'), p1Grand = m('Text13');
  const tax = m('CAW tax'), cashSub = m('Text44');
  ok('the grand total equals the quote total', same(p1Grand, r.quoteTotal), { grand: v.Text13, quote: r.quoteTotal });
  ok('the page-3 tax equals the quote\'s tax', same(tax, r.quoteTax), { tax: v['CAW tax'], quote: r.quoteTax });
  ok('page 1: cash-advance box = sales tax + cash-advance subtotal', same(p1Cash, tax + cashSub), { Text12: v.Text12, tax: v['CAW tax'], Text44: v.Text44 });
  ok('page 1 foots: Total Guaranteed + cash-advance box = grand total', same(tgfp + p1Cash, p1Grand), { tgfp, Text12: v.Text12, Text13: v.Text13 });
  ok('page 3: Guaranteed Subtotal = Total Guaranteed Funeral Price (page 1)', same(m('CAW - Guar Sub Tot'), tgfp), v['CAW - Guar Sub Tot']);
  ok('page 3: Guaranteed Total with Tax = subtotal + tax', same(m('GUARANTEED TOTAL'), tgfp + tax), v['GUARANTEED TOTAL']);
  ok('page 3: Total Guaranteed & Non-Guaranteed = guaranteed with tax + cash advance', same(m('Text46'), m('GUARANTEED TOTAL') + cashSub), v.Text46);
  ok('page 1 and page 3 grand totals agree', same(m('Text46'), p1Grand), [v.Text46, v.Text13]);
  if (/^burial/.test(name)) {
    ok('the case carries a casket, the vault line, flowers, obituary, certificates and the county fee',
      m('1002-14 - Casket') > 0 && Object.values(v).some((x) => /Monticello Vault/.test(x || '')) && m('Text33') === 425.5 && m('Text29') === 500 && m('Text31') === 250 && m('Misc') === 100, v);
    ok('with tax on the case, the page-1 box is larger than the page-3 cash-advance subtotal (red before 12/06)', tax > 0 && p1Cash > cashSub, { Text12: v.Text12, Text44: v.Text44 });
  }
  if (/visitation/.test(name)) ok('visitation is on the form', m('1002-14 - Total Visitation') === 695, v['1002-14 - Total Visitation']);
  if (/florist flowers/.test(name)) ok('florist flowers print on the page-3 Flowers row', same(m('Text33'), 464.99), v.Text33);
}

ok('no page errors', errs.filter((e) => !/^dialog: .*total/i.test(e)).length === 0, errs);
await ctx.close();
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
