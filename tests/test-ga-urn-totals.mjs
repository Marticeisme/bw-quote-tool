// GA contract totals with custom and multiple urns — 2026-10-28 (landed on main 2026-11-28).
//
// Two real contracts came out wrong (reported from the 10/28 daily-ops session; the families'
// names are NOT in this file because the repo is public):
//   A. a CUSTOM line for an urn the catalog doesn't carry ($1,295) was counted twice: once by the
//      urn reader, which took any label CONTAINING "urn", and again through the custom-item
//      review, whose default is Page 1 Right Other. GA total $6,659.60 against the quote's
//      $5,364.60 (guaranteed $4,830 + tax $184.60 + cash advance $350).
//   B. a contract with three urns ($260 urn, $105 and $70 keepsakes) plus 4 death certificates
//      and the Pierce County fee: the GA total must carry all three urns and equal the quote.
// The same "contains urn" reader also took caskets named Auburn / Burnished / Saturn and
// memorial merchandise like the Vanderbur Urn Vault plate, and other keyword readers took custom
// lines ("Engraving ...", "Urn Allowance") the review was already counting. The rule held here:
// every quote line lands in exactly one place, and the GA grand total equals the quote total.
//
// Drives the real UI, generates the real GA PDF and reads the money fields out of the bytes.
// Fake Firebase only: production is never contacted and nothing here saves.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const money = (s) => +String(s || '0').replace(/[$,\s]/g, '') || 0;
const same = (a, b) => Math.abs(a - b) < 0.005;

async function signedIn(browser) {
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
  return { ctx, page, errs };
}

// Build an FH quote, import it into GA, optionally set review destinations, generate the PDF and
// read its money fields, plus the quote's own figures.
async function run(page, spec) {
  return page.evaluate(async (spec) => {
    show('fh-quote', null);
    resetFHQuote();
    if (spec.plan) {
      const sel = document.getElementById(spec.plan[0]);
      sel.value = String(spec.plan[2]);
      fhPlanChange(spec.plan[1]);
    }
    (spec.urns || []).forEach((u) => fhUrns.push({ name: u.name, price: u.price, qty: u.qty || 1 }));
    (spec.caskets || []).forEach((c) => fhCaskets.push({ name: c.name, price: c.price, qty: 1 }));
    (spec.merch || []).forEach((m) => fhMemPkgs.push({ name: m.name, price: m.price, qty: 1 }));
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
    const quoteTotal = _fhTotal;
    const quoteTax = _bwTaxOfLines(_fhLines);
    show('ga-contract', null);
    gaImportFromFH();
    document.getElementById('gaInsuredName').value = 'Test Insured';
    const review = {};
    document.querySelectorAll('#gaCustomReview .ga-cust-dest').forEach((s) => {
      const lbl = decodeURIComponent(s.parentNode.querySelector('[data-ga-cust-label]').getAttribute('data-ga-cust-label'));
      if (spec.dest && spec.dest[lbl]) s.value = spec.dest[lbl];
      review[lbl] = s.value;
    });
    let bytes = null;
    const realCreate = URL.createObjectURL;
    URL.createObjectURL = function (blob) { bytes = blob; return realCreate.call(URL, blob); };
    try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
    if (!bytes) return { error: 'no PDF produced' };
    const doc = await PDFLib.PDFDocument.load(new Uint8Array(await bytes.arrayBuffer()), { ignoreEncryption: true });
    const f = doc.getForm();
    const get = (n) => { try { return f.getTextField(n).getText() || ''; } catch (e) { return null; } };
    const banner = document.getElementById('totalsMismatchBanner') || document.querySelector('[id*="ismatch"]');
    return {
      quoteTotal, quoteTax, review,
      lines: _fhLines.map((l) => l.label + ' = ' + l.amount),
      casket: get('1002-14 - Casket'), urn: get('1002-14 - Urn'), urnName: get('1002-14 - Outer Burial Model # and Name'),
      guaranteed: get('1002-14 - Total Guaranteed Funeral Price'), cash: get('Text12'), grand: get('Text13'),
    };
  }, spec);
}

const browser = await chromium.launch();
const { ctx, page, errs } = await signedIn(browser);
const CREM_MEMORIAL = ['fhCremPlan', 'crem', 4995];
const CREM_BASIC = ['fhCremPlan', 'crem', 4040];

console.log('\n1. A custom line for an urn the catalog doesn\'t carry: counted once, on the Urn row');
{
  const r = await run(page, { plan: CREM_MEMORIAL, deathCerts: 4, county: 115,
    custom: [{ label: 'Carolina Vertical Urn', amount: 1295 }] });
  ok('the review starts it on "Page 1 — Urn"', r.review['Carolina Vertical Urn'] === 'urn', r.review);
  ok('the GA grand total equals the quote total', same(money(r.grand), r.quoteTotal), { grand: r.grand, quote: r.quoteTotal });
  ok('the Urn row shows $1,295.00 with its name', money(r.urn) === 1295 && /Carolina Vertical Urn/.test(r.urnName), [r.urn, r.urnName]);
  // the reported failure, reproduced on the old code path: Right Other must not double it either
  const r2 = await run(page, { plan: CREM_MEMORIAL, deathCerts: 4, county: 115,
    custom: [{ label: 'Carolina Vertical Urn', amount: 1295 }], dest: { 'Carolina Vertical Urn': 'right' } });
  ok('moved to Right Other instead, it is still counted once', same(money(r2.grand), r2.quoteTotal), { grand: r2.grand, quote: r2.quoteTotal });
  ok('and the Urn row is then empty', money(r2.urn) === 0, r2.urn);
}

console.log('\n2. Three urns from the picker, with death certificates and the Pierce County fee');
{
  const r = await run(page, { plan: CREM_BASIC, deathCerts: 4, county: 115,
    urns: [{ name: 'Grecian Blue Brass Urn', price: 260 }, { name: 'Grecian Blue Brass Heart Keepsake', price: 105 },
           { name: 'Grecian Blue Brass Token Keepsake', price: 70 }] });
  ok('the Urn row carries all three ($435.00)', money(r.urn) === 435, r.urn);
  // page 1's cash-advance box carries the sales tax too (page 1 has no tax amount of its own; 12/06)
  ok('page-1 cash advance = 4 certificates + Pierce County fee ($215.00) + sales tax', same(money(r.cash), 215 + r.quoteTax), [r.cash, r.quoteTax]);
  ok('the GA grand total equals the quote total', same(money(r.grand), r.quoteTotal), { grand: r.grand, quote: r.quoteTotal });
  ok('page 1 foots: guaranteed + cash advance (tax included) = the grand total',
    same(money(r.guaranteed) + money(r.cash), money(r.grand)), r);
}

console.log('\n3. Three urns entered as custom lines (the other way a counselor might enter them)');
{
  const r = await run(page, { plan: CREM_BASIC, deathCerts: 4, county: 115,
    custom: [{ label: 'Grecian Blue Urn', amount: 260 }, { label: 'Heart Keepsake', amount: 105 }, { label: 'Token Keepsake', amount: 70 }] });
  ok('each starts on the Urn row', Object.values(r.review).every((d) => d === 'urn'), r.review);
  ok('the Urn row carries all three ($435.00)', money(r.urn) === 435, r.urn);
  ok('the GA grand total equals the quote total', same(money(r.grand), r.quoteTotal), { grand: r.grand, quote: r.quoteTotal });
}

console.log('\n4. Things that merely CONTAIN "urn" are not urns');
{
  const r = await run(page, { plan: CREM_MEMORIAL, caskets: [{ name: 'ON8 Auburn Sunset-28', price: 3045 }] });
  ok('a casket named Auburn: casket row only, GA total equals the quote', same(money(r.grand), r.quoteTotal) && money(r.urn) === 0,
    { grand: r.grand, quote: r.quoteTotal, urn: r.urn, casket: r.casket });
  const r2 = await run(page, { plan: CREM_MEMORIAL, merch: [{ name: 'Vanderbur Urn Vault Oval Bronze Engraving Plate (#259968)', price: 50 }] });
  ok('the Vanderbur Urn Vault plate (memorial merchandise): counted once', same(money(r2.grand), r2.quoteTotal) && money(r2.urn) === 0,
    { grand: r2.grand, quote: r2.quoteTotal, urn: r2.urn });
}

console.log('\n5. Custom lines that look like a built-in item are counted once');
{
  const r = await run(page, { plan: CREM_MEMORIAL, urns: [{ name: 'Milan Urn', price: 1075 }],
    custom: [{ label: 'Engraving — hand lettered', amount: 120 }, { label: 'Urn Allowance', amount: 300 },
             { label: 'Embalming (additional)', amount: 200, taxable: false }] });
  ok('the GA grand total equals the quote total', same(money(r.grand), r.quoteTotal), { grand: r.grand, quote: r.quoteTotal, review: r.review });
  const omit = await run(page, { plan: CREM_MEMORIAL, custom: [{ label: 'Something else', amount: 99 }], dest: { 'Something else': 'omit' } });
  ok('"Omit from contract" still leaves it off (the total then differs on purpose)', same(money(omit.grand) + 99 + 99 * 0.104, omit.quoteTotal) ||
    same(money(omit.grand) + 99, omit.quoteTotal) || money(omit.grand) < omit.quoteTotal, { grand: omit.grand, quote: omit.quoteTotal });
}

console.log('\n6. The next family\'s GA never goes out on the previous family\'s pricing');
// The third real case (10/20): the morning's GA was imported for family A; family B's quote was
// then built, B's name went onto the GA tab (typed or from the linked contact) and Generate ran
// without a fresh Import. The contract came out with B's name and A's items and totals, and the
// totals check stayed quiet because it compared A's snapshot with itself.
{
  const dialogs = [];
  const onDialog = (d) => dialogs.push(d.message());
  page.on('dialog', onDialog);
  const famB = async (answer) => page.evaluate(async (answer) => {
    // family A: imported and generated
    show('fh-quote', null); resetFHQuote();
    document.getElementById('fhClientName').value = 'Family A Person';
    document.getElementById('fhCremPlan').value = '4040'; fhPlanChange('crem');
    fhUrns.push({ name: 'Meadow Green Synthetic Marble Urn (#184606)', price: 395, qty: 1 });
    fhUpdate(); await new Promise((r) => setTimeout(r, 250));
    show('ga-contract', null); gaImportFromFH();
    const realCreate = URL.createObjectURL; let bytes = null;
    URL.createObjectURL = function (b) { bytes = b; return realCreate.call(URL, b); };
    try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
    // family B: a new quote, B's name typed on the GA tab, no Import
    show('fh-quote', null); resetFHQuote();
    document.getElementById('fhClientName').value = 'Family B Person';
    document.getElementById('fhCremPlan').value = '4995'; fhPlanChange('crem');
    fhUrns.push({ name: 'Grecian Blue Brass Urn', price: 260, qty: 1 });
    fhUpdate(); await new Promise((r) => setTimeout(r, 250));
    const quoteB = _fhTotal;
    show('ga-contract', null);
    document.getElementById('gaInsuredName').value = 'Family B Person';
    window.confirm = function (msg) { window.__lastConfirm = msg; return answer; };
    bytes = null;
    URL.createObjectURL = function (b) { bytes = b; return realCreate.call(URL, b); };
    try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
    let grand = null, urnName = null;
    if (bytes) {
      const doc = await PDFLib.PDFDocument.load(new Uint8Array(await bytes.arrayBuffer()), { ignoreEncryption: true });
      const f = doc.getForm(); const get = (n) => { try { return f.getTextField(n).getText() || ''; } catch (e) { return null; } };
      grand = get('Text13'); urnName = get('1002-14 - Outer Burial Model # and Name');
    }
    return { quoteB, grand, urnName, asked: window.__lastConfirm || '', name: document.getElementById('gaInsuredName').value, made: !!bytes };
  }, answer);
  const yes = await famB(true);
  ok('it asks before using pricing imported for someone else', /Family A Person/.test(yes.asked) && /Family B Person/.test(yes.asked), yes.asked);
  ok('answering OK builds it from family B\'s quote', same(money(yes.grand), yes.quoteB) && /Grecian Blue/.test(yes.urnName || ''), yes);
  ok('and keeps the name typed on the GA tab', yes.name === 'Family B Person', yes.name);
  const no = await famB(false);
  ok('answering Cancel makes no contract at all', no.made === false, no);
  page.off('dialog', onDialog);
}

// Main changed between the 10/28 fix and landing it (11/28): 11/26 added bwIsUrnLine so urns a
// package names by product ("Grecian Blue", "... Heart", "... Token") reach the Urn row. Those
// must still count, and "urn" inside another word counts only when the urn catalog names it.
// Snapshot set directly (same way as test-ga-custom-autoplaced); nothing is saved.
async function snap(page, lines, recipient, extra) {
  return page.evaluate(async ({ lines, recipient, extra }) => {
    show('ga-contract', null);
    gaClearAll();
    const t = Math.round((lines.reduce((s, l) => s + l.amount, 0) + _bwTaxOfLines(lines)) * 100) / 100;
    window._gaPricing = Object.assign({ lines: JSON.parse(JSON.stringify(lines)), total: t }, extra || {});
    document.getElementById('gaInsuredName').value = recipient;
    document.querySelector('input[name="gaDisposition"][value="Cremation"]').checked = true;
    gaRenderCustomReview();
    const review = {};
    document.querySelectorAll('#gaCustomReview .ga-cust-dest').forEach((s) => {
      review[decodeURIComponent(s.parentNode.querySelector('[data-ga-cust-label]').getAttribute('data-ga-cust-label'))] = s.value;
    });
    window.__lastConfirm = '';
    const realConfirm = window.confirm;
    window.confirm = function (msg) { window.__lastConfirm = msg; return true; };
    let bytes = null;
    const realCreate = URL.createObjectURL;
    URL.createObjectURL = function (b) { bytes = b; return realCreate.call(URL, b); };
    try { await printGAContract(); } finally { URL.createObjectURL = realCreate; window.confirm = realConfirm; }
    if (!bytes) return { error: 'no PDF produced', review };
    const f = (await PDFLib.PDFDocument.load(new Uint8Array(await bytes.arrayBuffer()), { ignoreEncryption: true })).getForm();
    const get = (n) => { try { return f.getTextField(n).getText() || ''; } catch (e) { return null; } };
    return { total: t, review, asked: window.__lastConfirm, urn: get('1002-14 - Urn'), urnName: get('1002-14 - Outer Burial Model # and Name'), grand: get('Text13') };
  }, { lines, recipient, extra });
}

console.log('\n7. Urns a package names by product still reach the Urn row (11/26 rule kept)');
{
  const base = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false, planItem: true },
                { label: 'Cremation & Processing', amount: 385, taxable: false, planItem: true }];
  const r = await snap(page, base.concat([
    { label: 'Grecian Blue', amount: 260, taxable: true, planItem: true },
    { label: 'Grecian Blue Heart', amount: 105, taxable: true, planItem: true },
    { label: 'Grecian Blue Token', amount: 70, taxable: true, planItem: true }]), 'Test Insured');
  ok('three product-named package urns: Urn row $435.00, GA total equals the quote', money(r.urn) === 435 && same(money(r.grand), r.total), r);
  const r2 = await snap(page, base.concat([{ label: 'Cooper Burnished Gold (#282866)', amount: 350, taxable: true, planItem: true }]), 'Test Insured');
  ok('"Burnished" in a catalog urn\'s name is still an urn', money(r2.urn) === 350 && same(money(r2.grand), r2.total), r2);
  const r3 = await snap(page, base.concat([{ label: 'Urn Allowance', amount: 300, taxable: true, custom: true },
    { label: 'Engraving — two lines', amount: 95, taxable: true, custom: true }]), 'Test Insured');
  ok('a custom urn allowance or engraving line does not start on the Urn row',
    r3.review['Urn Allowance'] === 'right' && r3.review['Engraving — two lines'] === 'right' && money(r3.urn) === 0 && same(money(r3.grand), r3.total), r3);
}

console.log('\n8. A loaded or imported snapshot for another surname asks first');
{
  const lines = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
                 { label: 'Urn: Milan Urn', amount: 1075, taxable: true }];
  const r = await snap(page, lines, 'Pat Second', { source: 'saved', client: 'Lee First' });
  ok('recipient surname differs from the snapshot\'s client: it asks, naming both', /Lee First/.test(r.asked) && /Pat Second/.test(r.asked), r.asked);
  const r2 = await snap(page, lines, 'Lee First', { source: 'saved', client: 'Lee First' });
  ok('same family: no question', r2.asked === '' && same(money(r2.grand), r2.total), r2);
}

ok('no page errors', errs.filter((e) => !/^dialog: .*total/i.test(e)).length === 0, errs);
await ctx.close();
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
