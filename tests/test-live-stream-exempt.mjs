// Gather Live Streaming Package is not taxed (Martice, 12/01/2026: "if passare doesnt tax it we
// shouldnt tax it"). It adds $205 and $0 tax to the FH quote, and every downstream total reads
// the same line flag. Fake Firebase only: nothing is saved.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });

const r = await page.evaluate(() => {
  const out = {};
  const LBL = 'Gather Live Streaming Package';
  const line = () => (_fhLines || []).find(l => l.label === LBL);
  const tax = () => _bwTaxOfLines(_fhLines);
  show('fh-quote', null);
  resetFHQuote();
  el('fhCremPlan').value = '4995'; fhPlanChange('crem');            // a quote that already carries tax
  const t0 = _fhTotal, x0 = tax();
  const s = el('fhMemPkg'); const o = [...s.options].find(o => o.text.indexOf(LBL) === 0);
  out.optionText = o && o.text;
  s.value = o.value; s.selectedIndex = o.index; fhMemPkgAdd();
  out.line = line() && { amount: line().amount, taxable: line().taxable };
  out.totalDelta = +(_fhTotal - t0).toFixed(2);
  out.taxDelta = +(tax() - x0).toFixed(2);
  out.taxBefore = x0;
  // A Simply Treasured box set beside it is still taxed (only the streaming line changed)
  const b = [...s.options].find(o => o.text.indexOf('Simply Treasured Boxset') === 0);
  s.value = b.value; s.selectedIndex = b.index; fhMemPkgAdd();
  out.boxsetTaxable = ((_fhLines || []).find(l => l.label === 'Simply Treasured Boxset') || {}).taxable;
  // Saves made before the change (no exempt flag on the item) also come back untaxed
  resetFHQuote();
  fhMemPkgs = [{ name: LBL, price: 205, qty: 1 }]; fhMemPkgRender(); fhUpdate();
  out.legacy = line() && { amount: line().amount, taxable: line().taxable, tax: tax() };
  resetFHQuote();
  return out;
});

ok('option keeps its price and wording', r.optionText === 'Gather Live Streaming Package — $205', r.optionText);
ok('line is $205, not taxable', r.line && r.line.amount === 205 && r.line.taxable === false, r.line);
ok('adds exactly $205 to the FH total, $0 tax', r.totalDelta === 205 && r.taxDelta === 0 && r.taxBefore > 0, r);
ok('other memorial merchandise is still taxed', r.boxsetTaxable === true, r.boxsetTaxable);
ok('older saves (no exempt flag) restore untaxed', r.legacy && r.legacy.amount === 205 && r.legacy.taxable === false && r.legacy.tax === 0, r.legacy);
ok('no page errors', errs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
