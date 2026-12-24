// Saved-list search: a whole name, spaces and capitals included, can be typed in every saved list.
//
// The list redraws on each key, search box included. It used to write its own trimmed, lower-case
// copy back into the box, so every space was eaten and "Avery Example" searched "averyexample".
// Fake Firebase only (gstatic SDK aborted); production is never contacted. Synthetic names.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

const TYPES = ['cem', 'fh', 'ric', 'ga', 'cp', 'an', 'dt'];
const rec = (id, label) => ({ id, label, total: 5000 + id, date: 'Oct 1, 2026' });
const SEED = { quotes: {} };
TYPES.forEach((t, i) => { const n = 100 * (i + 1); SEED.quotes[t] = {
  ['q' + (n + 1)]: rec(n + 1, 'Avery Example Family'), ['q' + (n + 2)]: rec(n + 2, 'Jordan Sample') }; });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw');`);
await page.addInitScript(`(${(s) => window.__fake.seed(s)}).call(null, ${JSON.stringify(SEED)});`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('martice@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(300);

const read = (t) => page.evaluate((t) => { const i = document.getElementById(t + 'QuoteSearch');
  return { value: i.value, focused: document.activeElement === i, caret: i.selectionStart,
    rows: [...document.querySelectorAll('#' + t + 'SavedQuotes .saved-row .saved-name')].map(x => x.textContent) }; }, t);

for (const t of TYPES) {
  console.log('\n' + t);
  await page.evaluate((t) => show(t + '-saved', null), t);
  const box = '#' + t + 'QuoteSearch';
  await page.click(box);
  await page.keyboard.type('Avery Example Family');
  let r = await read(t);
  ok(t + ': the box shows exactly what was typed', r.value === 'Avery Example Family', r);
  ok(t + ': focus and caret stay put', r.focused && r.caret === 20, r);
  ok(t + ': the full name finds that one record', r.rows.length === 1 && r.rows[0] === 'Avery Example Family', r);
  await page.keyboard.press('Home'); await page.keyboard.type('x');
  r = await read(t);
  ok(t + ': typing in the middle keeps the caret', r.value === 'xAvery Example Family' && r.caret === 1, r);
  await page.fill(box, '  jordan ');
  r = await read(t);
  ok(t + ': stray spaces and lower case still match', r.rows.length === 1 && r.rows[0] === 'Jordan Sample', r);
  await page.fill(box, '');
  r = await read(t);
  ok(t + ': clearing the box brings both back', r.rows.length === 2, r);
}
ok('searching wrote nothing', await page.evaluate(() => window.__fake.log().filter(l => ['set', 'update', 'remove'].includes(l.op)).length === 0));
ok('no page errors', errs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
