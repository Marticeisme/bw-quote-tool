// Custom cemetery payment plans: any whole term from 1 to 72 months (2026-11-30).
//
// Martice: "essentially the ric should just let the user fill in the payment terms and only spit
// an error back at them if it doesnt meet a payment plan minimum", for the RIC, SharePoint and
// the quote tool. In the quote tool the counselor types a down payment and a term into the
// cemetery Payment Options panel. The term may be any whole number of months from 1 to 72 and is
// priced "up to": the rate of the smallest listed term at or above it in its down tier, from the
// dated grid (FIN_TIERS_STANDARD + the Q4 FIN_SPECIALS rule). The only refusals are the PHX
// minimums: down under 10%, a term that is not a whole number 1 to 72, a monthly under $50.
//
// This suite checks the brackets for every term 1 to 72 at every tier on both sides of 2/1/2027 (the Q4 special was extended
// from 12/31/2026 to 1/31/2027 by Martice 2026-12-17),
// the odd terms (30, 42, 54), each minimum's error, the payment math (independent amortization),
// the panel, and the family quote print + PDF model of a custom 30-month plan.
//
// Fake Firebase only. Production is never contacted, and nothing here saves or persists.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

// Independent "up to" brackets, written out from the ruling (not read from the page).
const STD_BRACKETS = {
  0.10: [[24, 0], [36, 0.04], [48, 0.06], [60, 0.08], [72, 0.10]],
  0.20: [[36, 0], [48, 0.04], [60, 0.06], [72, 0.08]],
  0.25: [[48, 0], [60, 0.04], [72, 0.06]],
};
const Q4_BRACKETS = {   // 0% up to 60 months at 10%+ down, through 1/31/2027
  0.10: [[60, 0], [72, 0.10]],
  0.20: [[60, 0], [72, 0.08]],
  0.25: [[60, 0], [72, 0.06]],
};
const expRate = (br, tier, n) => br[tier].find(b => n <= b[0])[1];
const amort = (b, n, a) => a === 0 ? b / n : b * (a / 12) * Math.pow(1 + a / 12, n) / (Math.pow(1 + a / 12, n) - 1);
const c2 = n => Math.round(n * 100) / 100;

const LAST_Q4  = [2027, 0, 31, 23, 59, 59];
const FIRST_27 = [2027, 1, 1, 0, 0, 0];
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

// ── 1. Brackets: every term 1 to 72 at every tier, both sides of 2/1/2027 ──────────
console.log('\n1. finRateUpTo(): terms 1 to 72 at each tier, 1/31/2027 and 2/1/2027');
for (const [label, when, br] of [['1/31/2027 23:59:59', LAST_Q4, Q4_BRACKETS], ['2/1/2027 00:00:00', FIRST_27, STD_BRACKETS]]) {
  // Down percentages inside each tier, not only its floor.
  const probes = [[0.10, 0.10], [0.15, 0.10], [0.1999, 0.10], [0.20, 0.20], [0.22, 0.20], [0.25, 0.25], [0.40, 0.25]];
  const got = await page.evaluate(([w, ps]) => {
    const d = new Date(w[0], w[1], w[2], w[3], w[4], w[5]);
    return ps.map(([p]) => { const r = []; for (let n = 1; n <= 72; n++) r.push(finRateUpTo(p, n, d)); return r; });
  }, [when, probes]);
  probes.forEach(([p, tier], i) => {
    const bad = [];
    for (let n = 1; n <= 72; n++) if (got[i][n - 1] !== expRate(br, tier, n)) bad.push(n + ': ' + got[i][n - 1] + ' expected ' + expRate(br, tier, n));
    ok(label + ': ' + (p * 100).toFixed(2) + '% down (' + (tier * 100) + '% tier), all 72 terms', bad.length === 0, bad.slice(0, 6));
  });
  const outside = await page.evaluate(w => {
    const d = new Date(w[0], w[1], w[2], w[3], w[4], w[5]);
    return [finRateUpTo(0.0999, 24, d), finRateUpTo(0.10, 0, d), finRateUpTo(0.10, 73, d), finRateUpTo(0.10, 30.5, d)];
  }, when);
  ok(label + ': no rate under 10% down, at 0 or 73 months, or for 30.5 months', outside.every(x => x === null), outside);
}

// ── 2. Odd terms and the payment math ──────────────────────────────────────────
console.log('\n2. Odd terms (30, 42, 54): rate and payment, both sides of 2/1/2027');
for (const [label, when, br] of [['Q4', LAST_Q4, Q4_BRACKETS], ['2027', FIRST_27, STD_BRACKETS]]) {
  const total = 12345.67;
  for (const tier of [0.10, 0.20, 0.25]) {
    for (const n of [30, 42, 54]) {
      const down = Math.ceil(total * tier);
      const p = await page.evaluate(([t, dn, m, w]) => finCustomPlan(t, dn, m, new Date(w[0], w[1], w[2], w[3], w[4], w[5])), [total, down, n, when]);
      const rate = expRate(br, tier, n), bal = total - down, mo = amort(bal, n, rate);
      ok(label + ' ' + (tier * 100) + '% down, ' + n + ' months: ' + (rate * 100) + '%, ' + c2(mo) + '/mo',
         !p.errors && p.rate === rate && p.tierKey === tier && c2(p.monthly) === c2(mo) && c2(p.totalCost) === c2(down + mo * n) && c2(p.balance) === c2(bal), p);
    }
  }
}
{
  // The brackets the ruling spells out, one cell each.
  const r = await page.evaluate(() => {
    const d = new Date(2027, 1, 1);
    return { b20_30: finBracketUpTo(0.20, 30, d), b25_42: finBracketUpTo(0.25, 42, d), b10_25: finBracketUpTo(0.10, 25, d), b10_1: finBracketUpTo(0.10, 1, d) };
  });
  ok('2027: 20% down 30 months uses the 36-month bracket at 0%', JSON.stringify(r.b20_30) === '[36,0]', r.b20_30);
  ok('2027: 25% down 42 months uses the 48-month bracket at 0%', JSON.stringify(r.b25_42) === '[48,0]', r.b25_42);
  ok('2027: 10% down 25 months uses the 36-month bracket at 4%', JSON.stringify(r.b10_25) === '[36,0.04]', r.b10_25);
  ok('2027: 10% down 1 month uses the 24-month bracket at 0%', JSON.stringify(r.b10_1) === '[24,0]', r.b10_1);
}

// ── 3. The minimums, and nothing else ──────────────────────────────────────────
console.log('\n3. Errors only when a PHX minimum fails');
{
  const r = await page.evaluate(() => {
    const d = new Date(2027, 1, 1), P = (t, dn, m) => finCustomPlan(t, dn, m, d);
    return {
      down:    P(10000, 999, 36),
      downOk:  P(10000, 1000, 36),
      zero:    P(10000, 1000, 0),
      neg:     P(10000, 1000, -3),
      frac:    P(10000, 1000, 30.5),
      nan:     P(10000, 1000, NaN),
      over:    P(10000, 1000, 73),
      max:     P(10000, 1000, 72),
      one:     P(10000, 1000, 1),
      low:     P(3000, 300, 72),          // 2,700 over 72 at 10%: right at the line, judged below
      low2:    P(2000, 200, 60),          // 1,800 over 60 at 8% = $36.50
      edge:    P(3300, 330, 60),          // 2,970 over 60 at 8% = $60.22
      both:    P(10000, 500, 80),
    };
  });
  ok('down under 10%: "Minimum down payment is 10% ($1,000.00)."', r.down.errors && r.down.errors.length === 1 && r.down.errors[0] === 'Minimum down payment is 10% ($1,000.00).', r.down);
  ok('exactly 10% down is fine', !r.downOk.errors, r.downOk);
  ['zero', 'neg', 'frac', 'nan'].forEach(k => ok('term ' + k + ': "Term must be a whole number of months, 1 to 72."',
    r[k].errors && r[k].errors.length === 1 && r[k].errors[0] === 'Term must be a whole number of months, 1 to 72.', r[k]));
  ok('73 months: "Longest term is 72 months."', r.over.errors && r.over.errors[0] === 'Longest term is 72 months.', r.over);
  ok('72 months and 1 month are fine', !r.max.errors && !r.one.errors, [r.max, r.one]);
  const lowMo = amort(2700, 72, 0.10);
  ok('2,700 over 72 at 10%: ' + (c2(lowMo) < 50 ? 'refused' : 'allowed') + ' at ' + c2(lowMo) + '/mo', c2(lowMo) < 50 ? !!r.low.errors : !r.low.errors, r.low);
  ok('under $50/mo: "Minimum monthly payment is $50 (this plan is $36.50/mo)."',
     r.low2.errors && r.low2.errors[0] === 'Minimum monthly payment is $50 (this plan is $' + c2(amort(1800, 60, 0.08)).toFixed(2) + '/mo).', [r.low2, amort(1800, 60, 0.08)]);
  ok('$60.22/mo is fine', !r.edge.errors && c2(r.edge.monthly) === c2(amort(2970, 60, 0.08)), r.edge);
  ok('down and term both wrong: both messages', r.both.errors && r.both.errors.length === 2, r.both);
  const exact = await page.evaluate(() => finCustomPlan(3500, 500, 60, new Date(2026, 11, 1)));   // 3,000 / 60 at Q4 0% = $50.00
  ok('exactly $50.00/mo is fine', !exact.errors && exact.monthly === 50, exact);
}

// ── 4. The Payment Options panel ───────────────────────────────────────────────
console.log('\n4. Cemetery Payment Options panel (clock 11/30/2026)');
await page.evaluate(() => {
  show('cem-quote', null);
  const pn = document.getElementById('cemTypePN'); if (pn && !pn.checked) { pn.checked = true; cemQuoteTypeChange(); }
  document.getElementById('cemDiscountList').innerHTML = '';
  const g = document.getElementById('qGarden');
  g.value = [...g.options].find(o => o.value.split('|')[0] === '18').value;
  cemUpdate();
});
const panel = (down, term) => page.evaluate(([d, t]) => {
  document.getElementById('finDownAmt').value = d;
  document.getElementById('finTermMonths').value = t;
  cemFinUpdate();
  const box = document.getElementById('finCustomPlanBox');
  return { total: _cemTotal, box: box ? box.textContent.replace(/\s+/g, ' ').trim() : null, cls: box ? box.className : null,
           info: document.getElementById('finDownInfo').textContent, rows: document.querySelectorAll('#finTable tbody tr').length };
}, [String(down), String(term)]);
{
  const total = await page.evaluate(() => _cemTotal);
  const d20 = Math.ceil(total * 0.20);
  const r30 = await panel(d20, 30);
  const mo = (total - d20) / 30;
  ok('30 months at 20% down: custom plan line, 0% ACH, balance / 30', r30.cls === 'fin-plan-ok' && /Custom plan: 30 months/.test(r30.box) && /0% ✓ ACH required/.test(r30.box)
     && r30.box.indexOf('$' + c2(mo).toLocaleString('en-US', { minimumFractionDigits: 2 }) + '/mo') > -1, [r30, mo]);
  ok('it names its bracket: 20% down rate for terms up to 36 months', /20% down rate for terms up to 36 months/.test(r30.box), r30.box);
  ok('the standard 20% table still shows its 5 terms under it', r30.rows === 5, r30.rows);
  const r66 = await panel(d20, 66);
  ok('66 months at 20% down (Q4): 72-month bracket, 8%', /Custom plan: 66 months/.test(r66.box) && / 8% /.test(r66.box) && /up to 72 months/.test(r66.box), r66.box);
  const rBad = await panel(d20, 80);
  ok('80 months: the panel says "Longest term is 72 months." and nothing else', rBad.cls === 'fin-plan-err' && rBad.box === 'Longest term is 72 months.', rBad);
  const rFrac = await panel(d20, '30.5');
  ok('30.5 months: whole-number message', rFrac.cls === 'fin-plan-err' && rFrac.box === 'Term must be a whole number of months, 1 to 72.', rFrac);
  const rLow = await panel(Math.ceil(total * 0.9), 72);
  ok('a balance too small for 72 months: the $50 message', rLow.cls === 'fin-plan-err' && /^Minimum monthly payment is \$50/.test(rLow.box), rLow);
  const rDown = await panel(Math.floor(total * 0.05), 30);
  ok('5% down: no plan line, the existing "Min. down is 10%" note', rDown.box === null && /Min\. down is 10%/.test(rDown.info), rDown);
  const rNone = await panel(d20, '');
  ok('no term typed: no plan line, table as before', rNone.box === null && rNone.rows === 5, rNone);
}

// ── 5. The family quote: print (HTML) and PDF model ───────────────────────────
console.log('\n5. Family quote with a custom 30-month plan');
{
  const r = await page.evaluate(() => {
    const total = _cemTotal, d = Math.ceil(total * 0.20);
    document.getElementById('finDownAmt').value = String(d);
    document.getElementById('finTermMonths').value = '30';
    cemFinUpdate();
    const m = bwCemQuoteModel();
    const html = _fqRenderHTML(m);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const cards = [...doc.querySelectorAll('.payopt')].map(c => c.textContent.replace(/\s+/g, ' ').trim());
    document.getElementById('finTermMonths').value = '80';
    const bad = bwCemQuoteModel().pay.cemPlan;
    document.getElementById('finTermMonths').value = '';
    const none = bwCemQuoteModel().pay.cemPlan;
    document.getElementById('finTermMonths').value = '30';
    return { plan: m.pay.cemPlan, total, d, cards, intro: (doc.querySelector('.p2-head p') || {}).textContent, bad, none };
  });
  const mo = (r.total - r.d) / 30;
  ok('model carries the plan: 30 months, 0%, 20% tier', r.plan && r.plan.months === 30 && r.plan.rate === 0 && r.plan.tierKey === 0.2 && c2(r.plan.monthly) === c2(mo), r.plan);
  ok('page 2: four cards, "Your plan" first', r.cards.length === 4 && /^Your plan/.test(r.cards[0]), r.cards.map(c => c.slice(0, 40)));
  const money = n => '$' + c2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  ok('"Your plan" strip: 30 months, 0% ACH, down, monthly and total', (r.cards[0].match(/\d+ months/g) || []).length === 1 && /30 months\s*0% · ACH/.test(r.cards[0])
     && r.cards[0].indexOf('Down payment' + money(r.d)) > -1 && r.cards[0].indexOf('Monthly' + money(mo) + '/mo') > -1
     && r.cards[0].indexOf('Total cost' + money(r.total)) > -1 && !/<table/.test(r.cards[0]), r.cards[0]);
  ok('the three standard cards follow with 15 terms', r.cards.slice(1).reduce((s, c) => s + (c.match(/\d+ months/g) || []).length, 0) === 15, r.cards.slice(1).map(c => c.slice(0, 30)));
  ok('intro says the first option is the plan discussed', /first option below is the plan you discussed/.test(r.intro), r.intro);
  ok('an 80-month term never reaches the print', r.bad === null, r.bad);
  ok('no term: no plan card', r.none === null, r.none);
  const pdf = await page.evaluate(async () => {
    const pages = async () => (await PDFLib.PDFDocument.load(await _fqBuildPDFBytes(bwCemQuoteModel()))).getPageCount();
    const withPlan = await pages();
    document.getElementById('finTermMonths').value = '';
    const without = await pages();
    document.getElementById('finTermMonths').value = '30';
    return { withPlan, without };
  });
  ok('PDF: 2 pages with or without the plan card', pdf.without === 2 && pdf.withPlan === 2, pdf);
  const atNeed = await page.evaluate(() => {
    const plan = finCustomPlanFromPanel();
    const m = _fqBuildModel({ typeLabel: 'Cemetery At-Need Quote', scopeLabel: 'WMP', clientName: 'T', notes: '', showPayment: false, cemAtNeed: true, cemPlan: plan,
      surfaces: [{ kind: 'cem', name: 'Cemetery', tagline: 'WMP', lines: _cemLines, total: _cemTotal }] });
    return { plan: !!plan, card: m.pay.cemPlan };
  });
  ok('at-need: never a plan card', atNeed.plan && atNeed.card === null, atNeed);

  // The real Print path: printCemQuote() opens the print window and runs the fit pass. The custom
  // plan card makes page 2 one card longer; it must still print on one Letter sheet (no footer
  // stranded on a third), and the plain quote must not be zoomed.
  for (const term of ['30', '']) {
    await page.evaluate(t => { document.getElementById('finTermMonths').value = t; cemFinUpdate(); }, term);
    const pp = ctx.waitForEvent('page');
    await page.evaluate(() => {
      const ro = window.open;
      window.open = function () { const w = ro.apply(window, arguments); try { w.print = function () { w.__printed = true; }; } catch (e) {} window.open = ro; return w; };
      printCemQuote();
    });
    const pop = await pp;
    await pop.waitForLoadState('domcontentloaded');
    await pop.waitForFunction(() => !!window.__printed, { timeout: 15000 }).catch(() => {});
    const s = await pop.evaluate(() => {
      const p2 = document.querySelector('.sheet.page2');
      const m = ((document.getElementById('fqFitStyle') || {}).textContent || '').match(/\[data-fq2="1"\]\{zoom:([\d.]+)/);
      return { printed: !!window.__printed, cards: document.querySelectorAll('.page2 .payopt').length, h: p2.offsetHeight, zoom: m ? parseFloat(m[1]) : 1 };
    });
    await pop.emulateMedia({ media: 'print' });
    const bytes = await pop.pdf({ format: 'Letter', printBackground: true });
    const sheets = await page.evaluate(async b64 => (await PDFLib.PDFDocument.load(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))).getPageCount(), Buffer.from(bytes).toString('base64'));
    const label = term ? 'custom 30-month plan' : 'no plan';
    ok('print (' + label + '): ' + (term ? 4 : 3) + ' cards, page 2 fits one sheet (' + Math.round(s.h * s.zoom) + 'px at zoom ' + s.zoom + ')',
       s.printed && s.cards === (term ? 4 : 3) && s.h * s.zoom <= 1056.5 && (term ? true : s.zoom === 1), s);
    ok('print (' + label + '): 2 printed sheets', sheets === 2, sheets);
    await pop.close();
  }
}

ok('no page errors', errs.length === 0, errs);
await ctx.close();
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
