// Layout fit: nothing in the saved lists, the compare panels or the phone plan rows runs past its
// edge, and a saved record's name is never cut short, at rest or while comparing.
//
// On a laptop, Option B used to run past the comparison panel and long names were cut to nothing in
// the saved lists. On a phone, plan row amounts sat past the right edge, out of reach.
// Fake Firebase only (gstatic SDK aborted); production is never contacted. Synthetic names.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 400) : '')); } };

const TYPES = ['cem', 'fh', 'ric', 'ga', 'cp', 'an', 'dt'];
const LONG = 'Maximiliana Example-Placeholder & Bartholomew Sampleton Family';
const SEED = { quotes: {} };
TYPES.forEach((t, i) => { const n = 100 * (i + 1); const r = (k, label, total, x) => ({ id: n + k, label, total, date: 'Dec 18, 2026', state: { fields: {} }, ...x });
  SEED.quotes[t] = { ['q' + (n + 1)]: r(1, LONG, 124310.4, { exportedAt: '2026-12-16T18:00:00.000Z' }), ['q' + (n + 2)]: r(2, 'Jordan Sample', 9812.15),
    ['q' + (n + 3)]: r(3, LONG + ' Trust', 248995.75), ['q' + (n + 4)]: r(4, LONG, 100, { deletedAt: '2026-12-10T00:00:00.000Z' }) }; });

const browser = await chromium.launch();
const errs = []; let writes = 0;
async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw');`);
  await page.addInitScript(`(${(s) => window.__fake.seed(s)}).call(null, ${JSON.stringify(SEED)});`);
  await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('martice@bwquote.local', 'pw'));
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}
// Everything inside `sel` that sticks out past its left or right edge.
const past = (page, sel) => page.evaluate((sel) => { const out = [];
  document.querySelectorAll(sel).forEach(root => { if (!root.getClientRects().length) return; const R = root.getBoundingClientRect();
    root.querySelectorAll('*').forEach(e => { if (/^OPT/.test(e.tagName) || !e.getClientRects().length) return; const q = e.getBoundingClientRect();
      const d = Math.max(q.right - R.right, R.left - q.left); if (d > 1) out.push((e.id || e.className || e.tagName) + ' ' + Math.round(d)); }); }); return out; }, sel);
const rows = (page) => page.evaluate(() => [...document.querySelectorAll('.section.active .saved-row')].map(r => { const n = r.querySelector('.saved-name');
  return { cut: n.scrollWidth - n.clientWidth, w: n.clientWidth, h: r.offsetHeight, money: Math.round(r.querySelector('.saved-money').getBoundingClientRect().right) }; }));
const closeUp = async ({ ctx, page }) => { writes += await page.evaluate(() => window.__fake.log().filter(l => ['set', 'update', 'remove'].includes(l.op)).length); await ctx.close(); };

for (const [w, h] of [[1280, 800], [1366, 768], [1440, 900], [1920, 1080], [1024, 768], [390, 844]]) {
  console.log('\nsaved lists at ' + w);
  const o = await open(w, h), page = o.page;
  for (const [i, t] of TYPES.entries()) {
    const n = 100 * (i + 1);
    await page.evaluate(([t, n]) => { show(t + '-saved', null); _bwShowDeleted[t] = true;
      // the widest tags a row can carry
      if (t === 'cem' || t === 'fh') _bwPriceNow[t][n + 1] = { liveTotal: 126310.4, savedTotal: 124310.4, changed: [], missing: [] };
      renderSavedQuotesList(t); }, [t, n]);
    await page.evaluate(() => { document.body.offsetWidth; return document.fonts.ready; });   // late typefaces change widths
    const rest = await rows(page), restPast = await past(page, '.section.active .saved-list');
    await page.evaluate(([t, n]) => savedCompareSelect(t, n + 2), [t, n]);
    const cmp = await rows(page), cmpPast = await past(page, '.section.active .saved-list');
    const all = rest.concat(cmp);
    ok(t + ': every name shows in full, at rest and comparing', rest.length === 4 && all.every(r => r.cut <= 1 && r.w >= 180), all);
    ok(t + ': nothing runs past the list', !restPast.length && !cmpPast.length, { restPast, cmpPast });
    if (w > 760 && w <= 1700) ok(t + ': comparing moves nothing', JSON.stringify(rest) === JSON.stringify(cmp), { rest, cmp });
  }
  ok('no sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await closeUp(o);
}

for (const [w, h] of [[1280, 800], [1366, 768], [1440, 900], [1024, 768], [390, 844], [375, 812]]) {
  console.log('\nbuilders at ' + w);
  const o = await open(w, h), page = o.page, phone = w < 760;
  await page.evaluate(() => { show('cem-quote', null); addCemDiscount(); addCemLine(); });
  ok('cemetery discount and custom rows stay inside', !(await past(page, '#cemDiscountList')).length && !(await past(page, '#cemCustomLines')).length, await past(page, '#cemDiscountList'));
  if (!phone) {
    await page.evaluate(() => { toggleCompare(); cmpAddCustomLine(); document.getElementById('cmpB_garden').value = 'fam_4|120000|18000'; calcBTotal(); });
    const p = await past(page, '#comparePanel');
    ok('cemetery Option B stays inside the comparison panel', !p.length, p);
  }
  await page.evaluate(() => { show('fh-quote', null); const s = document.getElementById('fhBurialPlan'); s.value = [...s.options].find(o => /^\d{3,}/.test(o.value)).value; fhPlanChange('burial'); fhAddPlanItem();
    const r = [...document.querySelectorAll('#fhPlanItems .plan-item-row')].pop(); r.querySelector('.pi-label').value = 'Added example item with a long name'; r.querySelector('.pi-amount').value = 124310.45; fhUpdate(); addFhLine(); addFhDiscount(); });
  const q = await past(page, '#fhPlanArea');
  ok('plan rows, amounts and x buttons stay inside', !q.length, q);
  if (phone) ok('a six-figure plan amount shows in full', await page.evaluate(() => { const a = [...document.querySelectorAll('#fhPlanItems .pi-amount')].pop(); return a.scrollWidth <= a.clientWidth; }));
  await page.evaluate(() => toggleFhCompare());
  const f = await past(page, '#fhComparePanel');
  ok('funeral home comparison stays inside its panel', !f.length, f);
  await closeUp(o);
}

console.log('\nsmall gaps');
{
  const o = await open(1440, 900), page = o.page;
  const g = await page.evaluate(() => { const top = (e) => e.getBoundingClientRect();
    show('home', null); const s = [...document.querySelectorAll('#section-home strong')].find(x => /SeaTac/.test(x.textContent)); const body = s.closest('.q-panel-body');
    const w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT); let addr; while (w.nextNode()) if (/16445/.test(w.currentNode.data)) addr = w.currentNode; const r = document.createRange(); r.selectNodeContents(addr);
    const home = r.getClientRects()[0].top - top(s).bottom;
    show('cem-quote', null); const add = (list) => { const l = document.getElementById(list), b = l.nextElementSibling, p = l.parentElement; const prev = l.previousElementSibling && [...p.children].slice(0, [...p.children].indexOf(l)).reverse().find(e => e.offsetHeight);
      return Math.round(top(b).top - (prev ? top(prev).bottom : top(p).top + parseFloat(getComputedStyle(p).paddingTop))); };
    const out = { home, discounts: add('cemDiscountList'), custom: add('cemCustomLines') };
    addCemDiscount(); const row = document.querySelector('#cemDiscountList .disc-row'); out.picker = row.querySelector('.disc-mode').offsetHeight; out.box = row.querySelector('.disc-amt').offsetHeight; return out; });
  ok('Home: each address sits right under its location', g.home < 12, g);
  ok('+ Add Discount has no empty gap above it', g.discounts <= 20, g);
  ok('+ Add Custom Line has no empty gap above it', g.custom <= 8, g);
  ok('the discount type picker is as tall as the boxes under it', g.picker === g.box, g);
  await closeUp(o);
}
ok('nothing was written', writes === 0, writes);
ok('no page errors', errs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
