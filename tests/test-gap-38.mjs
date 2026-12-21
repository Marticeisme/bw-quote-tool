// Gap list #38 (12/21): both receptions can be on one funeral home quote (app 1.0.0.55, "receptions
// independent": Hospitality Room & Chapel $745 AND Hospitality Room Only $335). Prices and tax as
// before (not taxed). One reception = the same line as before; both = ONE line carrying both amounts,
// so the GA / ClearPoint contract mappers (first reception line only) still see the full amount.
// Also gap #39 (Home quick reference: ECF wording) and the portrait labels (12/05 ruling: ceramic
// steel = flat granite and bronze markers; porcelain = uprights, crypt and niche fronts).
// Fake Firebase only; nothing here saves.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 0.005;
const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);

const fh = (a, b, qa, qb) => page.evaluate(([a, b, qa, qb]) => {
  show('fh-quote', null); resetFHQuote();
  document.getElementById('fhReception').value = a;
  const r2 = document.getElementById('fhReception2'); if (r2) r2.value = b;
  if (qa) document.getElementById('fhReceptionQty').value = String(qa);
  if (qb && document.getElementById('fhReception2Qty')) document.getElementById('fhReception2Qty').value = String(qb);
  fhUpdate();
  const rec = (_fhLines || []).filter((l) => /reception/i.test(l.label));
  return { rec: rec.map((l) => ({ label: l.label, amount: l.amount, taxable: !!l.taxable })), total: _fhTotal, has2: !!r2 };
}, [a, b, qa, qb]);

console.log('\n1. Receptions');
{
  const one = await fh('745', '');
  ok('one reception: same line as before', one.rec.length === 1 && one.rec[0].label === 'Reception – Hospitality Room & Chapel' && near(one.rec[0].amount, 745), one.rec);
  const both = await fh('745', '335');
  ok('second reception picker exists', both.has2);
  ok('both: ONE line, $1,080, not taxed', both.rec.length === 1 && near(both.rec[0].amount, 1080) && !both.rec[0].taxable, both.rec);
  ok('the line names both', /Hospitality Room & Chapel/.test(both.rec[0].label) && /Hospitality Room Only/.test(both.rec[0].label), both.rec[0].label);
  ok('total = the one-reception total + $335', near(both.total - one.total, 335), both.total - one.total);
  const q = await fh('745', '335', 2, 1);
  ok('quantities: 2 x $745 + $335 = $1,825', near(q.rec[0].amount, 1825) && /\(2\)/.test(q.rec[0].label), q.rec);
  const only2 = await fh('', '335');
  ok('only the second picker set: one ordinary line', only2.rec.length === 1 && only2.rec[0].label === 'Reception – Hospitality Room Only' && near(only2.rec[0].amount, 335), only2.rec);
  await fh('745', '335');
  const reset = await page.evaluate(() => { resetFHQuote(); return document.getElementById('fhReception2').value; });
  ok('reset clears the second reception', reset === '');
}

console.log('\n2. Home quick reference ECF wording (#39)');
{
  const t = await page.evaluate(() => document.body.innerHTML);
  ok('no "ECF Rate: 15% of space"', !/ECF Rate: <strong>15%<\/strong> of space/.test(t));
  ok('lawn set per garden, 10% niches and crypts', /ECF: <strong>set per garden<\/strong> \(lawn\) · <strong>10%<\/strong> niches, crypts, boulders/.test(t));
}

console.log('\n3. Portrait labels (12/05 ruling)');
{
  const g = await page.evaluate(() => [...document.querySelectorAll('#qPortraitShape optgroup')].map((o) => o.label));
  ok('ceramic steel = flat granite and bronze markers', g.includes('Ceramic Steel (flat granite and bronze markers)'), g);
  ok('porcelain = uprights, crypt and niche fronts', g.includes('Porcelain, no frame (uprights, crypt and niche fronts)'), g);
  ok('no label puts ceramic steel on niche fronts', !g.some((l) => /Ceramic/.test(l) && /niche/.test(l)), g);
}

ok('no page errors', errs.length === 0, errs);
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
