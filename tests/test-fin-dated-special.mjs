// The cemetery financing grid is dated (2026-11-30).
//
// FIN_TIERS used to hard-code the Q4 2026 special for good, so on Jan 1 2027 the tool would have
// kept quoting 0%. It is now the PHX Financing Terms grid (FIN_TIERS_STANDARD) plus one dated rule
// (FIN_SPECIALS): through 1/31/2027 (extended from 12/31/2026 by Martice 2026-12-17), any down tier of 10% or more at any term of 60 months or less
// is 0% (Martice: "0% for anything over 10% down and up to 60 months"); 72-month terms keep their
// standard rates. From 2/1/2027 the standard grid applies: 10%/60 = 8%, 25%/60 = 4%.
// 2026-11-30: 20% down also offers 24 months at 0% (standard grid), like 10% and 25% down.
//
// The date judged is today's date (the same date every quote and print is stamped with), so this
// suite freezes the browser clock either side of midnight on 1/31/2027 and checks every cell,
// the payment math, and each place the grid surfaces (summary hint, financing tables, family
// quote page 2, compare print, compare panels, the Q4 banner).
//
// Fake Firebase only. Production is never contacted, and nothing here saves or persists.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

// The two grids, cell by cell. Keys as the page's object keys print them.
const Q4 = {
  '0.1':  [[24, 0], [36, 0], [48, 0], [60, 0], [72, 0.10]],
  '0.2':  [[24, 0], [36, 0], [48, 0], [60, 0], [72, 0.08]],
  '0.25': [[24, 0], [36, 0], [48, 0], [60, 0], [72, 0.06]],
};
const STD = {
  '0.1':  [[24, 0], [36, 0.04], [48, 0.06], [60, 0.08], [72, 0.10]],
  '0.2':  [[24, 0], [36, 0], [48, 0.04], [60, 0.06], [72, 0.08]],
  '0.25': [[24, 0], [36, 0], [48, 0], [60, 0.04], [72, 0.06]],
};
// Independent amortization (not the page's finMonthly).
const amort = (b, n, a) => a === 0 ? b / n : b * (a / 12) * Math.pow(1 + a / 12, n) / (Math.pow(1 + a / 12, n) - 1);
const c2 = n => Math.round(n * 100) / 100;
const cellDiffs = (got, exp) => {
  const d = [];
  Object.keys(exp).forEach(k => {
    const g = got[k] || [];
    if (g.length !== exp[k].length) d.push(k + ': ' + g.length + ' terms, expected ' + exp[k].length);
    exp[k].forEach((t, i) => { const x = g[i] || []; if (x[0] !== t[0] || x[1] !== t[1]) d.push(k + '/' + t[0] + ': got ' + JSON.stringify(x) + ' expected ' + JSON.stringify(t)); });
  });
  Object.keys(got).forEach(k => { if (!exp[k]) d.push('unexpected tier ' + k); });
  return d;
};

// Local-time instants either side of the special's end.
const LAST_Q4  = new Date(2027, 0, 31, 23, 59, 59);
const FIRST_27 = new Date(2027, 1, 1, 0, 0, 0);
const TODAY    = new Date(2026, 10, 30, 12, 0, 0);

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.clock.setFixedTime(TODAY);
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);

// A pre-need cemetery quote on Garden 18 (same builder steps as test-payment-page-gates).
await page.evaluate(() => {
  show('cem-quote', null);
  const pn = document.getElementById('cemTypePN'); if (pn && !pn.checked) { pn.checked = true; cemQuoteTypeChange(); }
  document.getElementById('cemDiscountList').innerHTML = '';
  const g = document.getElementById('qGarden');
  g.value = [...g.options].find(o => o.value.split('|')[0] === '18').value;
  cemUpdate();
});

// Everything the grid feeds, read at the current (frozen) time.
const probe = () => page.evaluate(() => {
  cemUpdate();
  const total = _cemTotal;
  const hint = document.getElementById('estPaymentHint');
  // Financing panel, 10% down entered by hand.
  document.getElementById('finDownAmt').value = String(Math.ceil(total * 0.10));
  cemFinUpdate();
  const finRows = [...document.querySelectorAll('#finTable tbody tr')].map(r => [...r.cells].map(c => c.textContent.trim()));
  showAllFinTiers();
  const allText = document.getElementById('finTable').innerText.replace(/\s+/g, ' ');
  const allPrint = finBuildAllTiersPrintBlock(total).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const cards = _fqFinCardsHTML(total).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const cmp = _fqCompareOption({ letter: 'A', lines: _cemLines, total: total }, 'cem', true);
  const cmpModel = _fqCompareModel({ typeLabel: 'Cemetery Option Comparison', scopeLabel: 'WMP', clientName: 'T', kind: 'cem', showPayment: true,
    options: [{ letter: 'A', label: 'A', lines: _cemLines, total: total }, { letter: 'B', label: 'B', lines: _cemLines, total: total }] });
  const cmpHtml = _fqRenderCompareHTML(cmpModel).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  updateCompare();
  const banner = document.getElementById('finSpecialNote');
  return {
    grid: JSON.parse(JSON.stringify(FIN_TIERS)),
    total, hint: hint ? hint.textContent.replace(/\s+/g, ' ') : null,
    finRows, allText, allPrint, cards, cmpPay: cmp.pay, cmpHtml,
    cmpA: (document.getElementById('cmpA_monthly') || {}).textContent || '',
    est: finEstimate(total), estText: finEstimateText(total),
    pageMonthly: { q: finMonthly(10000, 60, 0), e: finMonthly(10000, 60, 0.08), f: finMonthly(10000, 60, 0.04) },
    banner: banner ? banner.style.display : 'missing',
  };
});

// ── 1. The rule itself, independent of the clock ─────────────────────────────────
console.log('\n1. finTiersOn() either side of 2/1/2027');
{
  const r = await page.evaluate(() => ({
    dec31: finTiersOn(new Date(2026, 11, 31, 23, 59, 59)),
    jan1: finTiersOn(new Date(2027, 0, 1, 0, 0, 0)),
    last: finTiersOn(new Date(2027, 0, 31, 23, 59, 59)),
    first: finTiersOn(new Date(2027, 1, 1, 0, 0, 0)),
    std: FIN_TIERS_STANDARD,
    specials: FIN_SPECIALS.length,
  }));
  ok('12/31/2026 23:59:59 and 1/1/2027 00:00:00: still the Q4 grid (extended)', cellDiffs(r.dec31, Q4).length === 0 && cellDiffs(r.jan1, Q4).length === 0, [cellDiffs(r.dec31, Q4), cellDiffs(r.jan1, Q4)]);
  ok('1/31/2027 23:59:59: every cell is the Q4 grid', cellDiffs(r.last, Q4).length === 0, cellDiffs(r.last, Q4));
  ok('2/1/2027 00:00:00: every cell is the PHX standard grid', cellDiffs(r.first, STD).length === 0, cellDiffs(r.first, STD));
  ok('FIN_TIERS_STANDARD is the PHX sheet, cell for cell', cellDiffs(r.std, STD).length === 0, cellDiffs(r.std, STD));
  ok('one dated special, in one place', r.specials === 1, r.specials);
}

// ── 2. Today (11/30/2026): Q4 grid everywhere ────────────────────────────────────
console.log('\n2. Clock frozen at 11/30/2026');
let q4;
{
  q4 = await probe();
  ok('FIN_TIERS = Q4 grid, every cell', cellDiffs(q4.grid, Q4).length === 0, cellDiffs(q4.grid, Q4));
  ok('a quote total to work with', q4.total > 1000, q4.total);
  ok('Q4 banner shows', q4.banner === '', q4.banner);
  twentyFour(q4);
}

// 20% down offers 24 months at 0% like 10% and 25% do (Martice 2026-11-30), so every surface that
// lists the grid carries 15 terms (5 per tier), and the 20% tier's list opens at 24 months.
function twentyFour(r) {
  const count = (str, re) => (str.match(re) || []).length;
  ok('20% tier: 24 months at 0%', JSON.stringify(r.grid['0.2'][0]) === '[24,0]', r.grid['0.2']);
  ok('family quote cards: 15 term rows, 20% card opens at 24 months 0% ACH',
     count(r.cards, /\b\d+ months\b/g) === 15 && /20% down[\s\S]*?Term Rate Monthly Total cost 24 months 0% · ACH/.test(r.cards), r.cards.slice(0, 600));
  ok('"show all tiers" screen: 15 term rows, 20% opens at 24 mo 0%',
     count(r.allText, /\b\d+ mo\b/g) === 15 && /20% Down[\s\S]*?Total Cost 24 mo 0% ✓ ACH/i.test(r.allText), r.allText.slice(0, 600));
  ok('all-tiers print block: 15 term rows, 20% opens at 24 months 0%',
     count(r.allPrint, /\b\d+ months\b/g) === 15 && /20% Down[\s\S]*?Total Cost 24 months 0% \(ACH required\)/.test(r.allPrint), r.allPrint.slice(0, 600));
}

// ── 3. Last second of the special ────────────────────────────────────────────────
console.log('\n3. Clock frozen at 1/31/2027 23:59:59');
{
  await page.clock.setFixedTime(LAST_Q4);
  const r = await probe();
  ok('FIN_TIERS = Q4 grid, every cell', cellDiffs(r.grid, Q4).length === 0, cellDiffs(r.grid, Q4));
  ok('10%/60 = 0 and 25%/60 = 0', r.grid['0.1'][3][1] === 0 && r.grid['0.25'][3][1] === 0, [r.grid['0.1'][3], r.grid['0.25'][3]]);
  const bal = r.total - Math.ceil(r.total * 0.10);
  ok('estimate: 10% down, 60 mo at 0%, monthly = balance / 60', r.est.rate === 0 && r.est.months === 60 && c2(r.est.monthly) === c2(amort(bal, 60, 0)), r.est);
  ok('summary hint keeps its ACH wording', /60 mo · 0% · 10% down · ACH/.test(r.hint) && r.hint.indexOf('~$' + Math.ceil(bal / 60).toLocaleString('en-US')) > -1, r.hint);
  ok('financing table (10% down): 36, 48 and 60 months at 0% ✓ ACH required, 72 at 10%',
     ['36 months', '48 months', '60 months'].every(t => r.finRows.some(c => c[0] === t && c[1] === '0% ✓ ACH required')) && r.finRows.some(c => c[0] === '72 months' && c[1] === '10%'), r.finRows);
  ok('financing table monthly for 60 months = balance / 60', r.finRows.some(c => c[0] === '60 months' && c[2] === fmtMoney(amort(bal, 60, 0)) + '/mo'), r.finRows);
  ok('compare print: 60 mo at 0% ACH', r.cmpPay && r.cmpPay.rate === 0 && /60 mo at 0% ACH/.test(r.cmpHtml), r.cmpPay);
  ok('compare print note keeps the 0% ACH sentence', /over 60 months at 0% with automatic \(ACH\)/.test(r.cmpHtml));
  ok('compare print note: only terms over 60 months carry a finance charge', /terms over 60 months are available and carry a finance charge/.test(r.cmpHtml) && !/other terms are available and carry a finance charge/.test(r.cmpHtml));
  ok('compare panel: (10%, 60 mo, 0%)', /\(10%, 60 mo, 0%\)$/.test(r.cmpA), r.cmpA);
  ok('family quote page 2 cards carry no 4% or 6% APR (only 8%/10%/6% on 72 mo)', !/\b4%\s*APR/.test(r.cards), r.cards.slice(0, 300));
  ok('Q4 banner shows', r.banner === '', r.banner);
}

// ── 4. First second of 2027 ──────────────────────────────────────────────────────
console.log('\n4. Clock frozen at 2/1/2027 00:00:00');
{
  await page.clock.setFixedTime(FIRST_27);
  const r = await probe();
  ok('FIN_TIERS = PHX standard grid, every cell', cellDiffs(r.grid, STD).length === 0, cellDiffs(r.grid, STD));
  ok('10%/60 = 8% and 25%/60 = 4%', r.grid['0.1'][3][1] === 0.08 && r.grid['0.25'][3][1] === 0.04, [r.grid['0.1'][3], r.grid['0.25'][3]]);
  const bal = r.total - Math.ceil(r.total * 0.10);
  ok('estimate: 10% down, 60 mo at 8%, amortized', r.est.rate === 0.08 && c2(r.est.monthly) === c2(amort(bal, 60, 0.08)), [r.est, amort(bal, 60, 0.08)]);
  ok('summary hint: 60 mo · 8% APR, no ACH', /60 mo · 8% APR · 10% down/.test(r.hint) && !/ACH/.test(r.hint) && r.hint.indexOf('~$' + Math.ceil(amort(bal, 60, 0.08)).toLocaleString('en-US')) > -1, r.hint);
  ok('financing table (10% down): 24 mo 0% ✓ ACH required, 36 4%, 48 6%, 60 8%, 72 10%',
     [['24 months', '0% ✓ ACH required'], ['36 months', '4%'], ['48 months', '6%'], ['60 months', '8%'], ['72 months', '10%']].every(([t, x]) => r.finRows.some(c => c[0] === t && c[1] === x)), r.finRows);
  ok('financing table monthly for 60 months is the 8% amortized payment', r.finRows.some(c => c[0] === '60 months' && c[2] === fmtMoney(amort(bal, 60, 0.08)) + '/mo'), r.finRows);
  ok('"show all tiers" lists 25% down 60 months at 4%', /25%\+ Down[\s\S]*60 mo 4%/.test(r.allText), r.allText.slice(-400));
  ok('all-tiers print block shows 60 months 8% and 4%', /60 months 8%/.test(r.allPrint) && /60 months 4%/.test(r.allPrint), r.allPrint.slice(0, 200));
  ok('compare print: 60 mo at 8% APR, note says 8% APR', r.cmpPay && r.cmpPay.rate === 0.08 && /60 mo at 8% APR/.test(r.cmpHtml) && /over 60 months at 8% APR/.test(r.cmpHtml), r.cmpPay);
  ok('compare panel: (10%, 60 mo, 8%)', /\(10%, 60 mo, 8%\)$/.test(r.cmpA), r.cmpA);
  ok('Q4 banner hidden', r.banner === 'none', r.banner);
  ok('20% down: 24 and 36 months stay 0%, 48 is 4%', r.grid['0.2'][0][1] === 0 && r.grid['0.2'][1][1] === 0 && r.grid['0.2'][2][1] === 0.04, r.grid['0.2']);
  twentyFour(r);
  ok('finMonthly is unchanged (same math both sides of the date)', c2(r.pageMonthly.q) === c2(q4.pageMonthly.q) && c2(r.pageMonthly.e) === c2(amort(10000, 60, 0.08)) && c2(r.pageMonthly.f) === c2(amort(10000, 60, 0.04)), r.pageMonthly);
}

// ── 5. Back to Q4: the grid is read fresh, not cached ────────────────────────────
console.log('\n5. Clock back to 1/31/2027');
{
  await page.clock.setFixedTime(LAST_Q4);
  const r = await probe();
  ok('FIN_TIERS is the Q4 grid again (read fresh each time)', cellDiffs(r.grid, Q4).length === 0, cellDiffs(r.grid, Q4));
  ok('FIN_TIERS is a fresh copy: writing to it changes nothing', await page.evaluate(() => { FIN_TIERS[0.1][3][1] = 0.99; return FIN_TIERS[0.1][3][1] === 0; }));
}

function fmtMoney(n) { return '$' + c2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

ok('no page errors', errs.length === 0, errs);
await ctx.close();
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
