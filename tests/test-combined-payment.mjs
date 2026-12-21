// Combined quote payment options, Martice's rulings of 2026-12-01 (Q1-Q7), and the at-need fixes
// that went with them (audit T1-T3):
//   Q1  every down tier's options; a down payment the FSD picked or typed shows only that one
//   Q2  funeral home: first premium at signing; a down payment is $500 or more, then the family picks
//       down + first premium, or just the down; "due today" follows, plus the cemetery down payment
//   Q3  the dated special prints its end date (management approval after it)
//   Q4  RETIRED 2026-12-02 ("Drop mixed cases"): a combined quote is ONE need type. Either switch
//       switches both; an old pair that still disagrees once pulled opens at-need (section 7)
//   Q5  the two-year guarantee note, no other GA fine print
//   Q7  the side with the larger total goes first
//   Together only where the lengths match (24 + 2 Pay, 36 + 3 Pay, 60 + 5 Pay); one Letter page.
// Every money figure asserted below is worked by hand in the comment beside it.
//
// Fake Firebase only (tests/fake-firebase.js, real SDK blocked). Nothing here saves or persists:
// the save/persist entry points are replaced with throwing stubs before anything runs.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 600) : '')); } };
// The approved at-need text (Martice 2026-11-29, scratch/atneed-pay-note/APPROVED.md), word for word.
const TEXT = "We know this is a hard time, and we want everything to go smoothly for your family. If you decide to move forward with these arrangements, full payment is due before the first scheduled service, such as a viewing, funeral, graveside service or interment, with enough time for it to clear: at least 5 banking days before for a check, 3 business days before for a card, or 2 business days before for a cashier's check or cash. We aren't able to offer payment plans at the time of need. Items we order for you from others, like death certificates, clergy, flowers and limousines, are paid for before we order them.";
const KICK = 'Paying for these arrangements';
const norm = s => String(s).replace(/\s+/g, ' ');
const count = (hay, needle) => norm(hay).split(norm(needle)).length - 1;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.clock.setFixedTime(new Date('2026-12-01T10:00:00'));   // Q4 2026 special in force
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.evaluate(() => {
  window.bwStampExport = function () {}; window.logQuoteHistory = function () {};
  ['persistSavedQuotes', 'saveCemQuote', 'saveFhQuote', 'saveCombQuote', 'saveQuote'].forEach(n => {
    if (typeof window[n] === 'function') window[n] = function () { throw new Error('test must not save: ' + n); };
  });
  // Sample quote from the proposal: cemetery $13,115.96 (Garden 18 burial package), funeral home
  // $5,956.28 (2,425 + 715 + 945 + 1,695 + 10.4% tax on the casket 176.28).
  window.__setup = (o) => {
    o = o || {};
    show('cem-quote', null);
    // Both switches are set before either side recomputes. cemAN !== fhAN only simulates an old
    // saved pair opened mixed into one session (the switches themselves can no longer disagree).
    document.getElementById(o.cemAN ? 'cemTypeAN' : 'cemTypePN').checked = true;
    document.getElementById(o.fhAN ? 'fhTypeAN' : 'fhTypePN').checked = true;
    cemQuoteTypeChange();
    document.getElementById('cemClientName').value = 'Sample Family';
    const g = document.getElementById('qGarden');
    g.value = [...g.options].find(x => x.value.split('|')[0] === '18').value;
    document.getElementById('qBurialArrange').checked = true; cemUpdate();
    fhQuoteTypeChange();
    _fhLines = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
                { label: 'Transfer of Deceased to Funeral Home', amount: 715, taxable: false },
                { label: 'Embalming', amount: 945, taxable: false },
                { label: o.bigCasket ? 'Casket: Solid Bronze' : 'Casket: Scorpio White/Gold', amount: o.bigCasket ? 14500 : 1695, taxable: true }];
    _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', '');
    document.getElementById('fhInsAge').value = o.age == null ? '72' : String(o.age);
    document.getElementById('fhInsDown').value = o.fhDown ? String(o.fhDown) : '';
    fhInsCalc();
    _syncCombinedCemetery(); _syncCombinedFuneral();
    _combPayReset();
    ['combPdfFh', 'combPdfCem', 'combPdfTog', 'combPdfChosen'].forEach(id => { document.getElementById(id).checked = true; });
    document.getElementById('combCemDownAmt').value = ''; document.getElementById('combCemMonths').value = '';
    if (o.down) combPaySet('down', o.down);
    if (o.downAmt) { document.getElementById('combCemDownAmt').value = String(o.downAmt); combCemDownInput(); }
    if (o.months) combPaySet('months', o.months);
    if (o.fhPlan) combPaySet('fhPlan', o.fhPlan);
    if (o.fhSign) combPaySet('fhSign', o.fhSign);
    combInsCalc();
    return { cem: _combCemTotal, fh: _combFhTotal };
  };
  window.__model = (o) => combPayModel(Object.assign({ cemTotal: 13115.96, fhTotal: 5956.28, age: 72, fhDown: 0,
    sel: { down: 'all', downAmt: 0, months: 0, fhPlan: '', fhSign: 'both' } }, o || {}));
  window.__p2text = (m) => {
    const d = new DOMParser().parseFromString(_fqRenderHTML(m), 'text/html');
    const s = d.querySelectorAll('.sheet');
    // innerText-like: block boundaries become spaces, so "Cemetery" + "Pay in full" read as words.
    const txt = el => el ? [...el.querySelectorAll('*')].filter(n => !n.children.length).map(n => n.textContent).join(' ').replace(/\s+/g, ' ') : '';
    // Table heads are drawn letter by letter (tracked caps) in the PDF, so they carry no whole tokens.
    const noHead = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('thead').forEach(h => h.remove()); return txt(c); };
    return { p1: txt(s[0]), p2: txt(s[1]), p2body: noHead(s[1]), sheets: s.length };
  };
  window.__pdf = async (m) => {
    const orig = PDFLib.PDFPage.prototype.drawText, per = new Map();
    PDFLib.PDFPage.prototype.drawText = function (t, o) { per.set(this, (per.get(this) || '') + String(t) + ' '); return orig.call(this, t, o); };
    let pages = 0, bytes;
    try { bytes = await _fqBuildPDFBytes(m); const doc = await PDFLib.PDFDocument.load(bytes); pages = doc.getPageCount(); }
    finally { PDFLib.PDFPage.prototype.drawText = orig; }
    const texts = [...per.values()];
    return { pages, p1: texts[0] || '', rest: texts.slice(1).join(' ') };
  };
});
const setup = (o) => page.evaluate(o => __setup(o), o || {});
const base = await setup({});
ok('sample quote: cemetery $13,115.96, funeral home $5,956.28', Math.abs(base.cem - 13115.96) < 0.005 && Math.abs(base.fh - 5956.28) < 0.005, base);

// ── 1. Funeral home plans and Q2 (down payment, due today) ────────────────────────────────
console.log('\n1. Funeral home: Maxima plans, $500 minimum down, due today');
{
  const r = await page.evaluate(() => {
    const plain = __model().fh, d500 = __model({ fhDown: 500 }).fh, d500only = __model({ fhDown: 500, sel: { down: 'all', fhSign: 'down' } }).fh,
          d300 = __model({ fhDown: 300 }).fh, a82 = __model({ age: 82 }).fh, noAge = __model({ age: 0 }).fh;
    const pick = (fh, n) => fh.plans.filter(p => p.name === n)[0];
    return { plain: plain.plans.map(p => [p.name, p.each, p.totalPaid, p.dueToday]), off: plain.off,
             d500: pick(d500, '2 Pay'), d500only: pick(d500only, '2 Pay'), d500single: pick(d500, 'Single Pay'),
             d300err: d300.errors, d300down: d300.down, d300two: pick(d300, '2 Pay'),
             a82: a82.plans.map(p => p.name), noAge: noAge.needAge };
  });
  // age 72 rates per $1: 2 Pay .04576, 3 Pay .03324, 5 Pay .0249, 8 Pay .01976
  // 5,956.28 x .04576 = 272.559 -> 272.56, x 24 = 6,541.44; x .03324 = 197.986 -> 197.99, x 36 = 7,127.64
  // x .0249 = 148.311 -> 148.31, x 60 = 8,898.60; x .01976 = 117.696 -> 117.70, x 96 = 11,299.20
  ok('plans at age 72: Single, 2, 3, 5, 8 Pay with the hand-worked figures', JSON.stringify(r.plain) === JSON.stringify([
    ['Single Pay', 5956.28, 5956.28, 5956.28], ['2 Pay', 272.56, 6541.44, 272.56], ['3 Pay', 197.99, 7127.64, 197.99],
    ['5 Pay', 148.31, 8898.6, 148.31], ['8 Pay', 117.7, 11299.2, 117.7]]), r.plain);
  ok('10 Pay is not offered at 72 (up to 65)', r.off.length === 1 && /^10 Pay/.test(r.off[0]), r.off);
  ok('Q2: first premium is due at signing with no down payment (2 Pay due today $272.56)', r.plain[1][3] === 272.56);
  // $500 down: net 5,456.28 x .04576 = 249.679 -> 249.68; total 500 + 249.68 x 24 = 6,492.32
  ok('Q2: $500 down + first payment at signing: 2 Pay $249.68, due today $749.68, total $6,492.32',
     r.d500.each === 249.68 && r.d500.dueToday === 749.68 && r.d500.totalPaid === 6492.32, r.d500);
  ok('Q2: $500 down only at signing: due today $500.00, same total', r.d500only.dueToday === 500 && r.d500only.totalPaid === 6492.32, r.d500only);
  ok('Single Pay with $500 down: all of it at signing ($5,956.28)', r.d500single.dueToday === 5956.28 && r.d500single.each === 5456.28, r.d500single);
  ok('Q2: a $300 down payment is refused (minimum $500) and not applied', r.d300err.length === 1 && /at least \$500/.test(r.d300err[0]) && r.d300down === 0 && r.d300two.each === 272.56, r);
  ok('age 82: only Single Pay and 2 Pay', JSON.stringify(r.a82) === '["Single Pay","2 Pay"]', r.a82);
  ok('no age: no plans, asks for the age', r.noAge === true);
}

// ── 2. Cemetery: Q1 tiers vs a picked / typed down payment, Q3 banner ───────────────────────
console.log('\n2. Cemetery: all tiers, or only the down payment picked or typed');
{
  const r = await page.evaluate(() => {
    const all = __model().cem, t20 = __model({ sel: { down: '0.2', months: 30 } }).cem;
    const typed = __model({ sel: { down: 'other', downAmt: 2000 } }).cem, low = __model({ sel: { down: 'other', downAmt: 900 } }).cem;
    const full = __model({ sel: { down: 'full' } }).cem, m80 = __model({ sel: { down: '0.1', months: 80 } }).cem;
    const half = __model({ sel: { down: '0.1', months: 30.5 } }).cem;
    const small = combPayModel({ cemTotal: 2000, fhTotal: 0, sel: { down: '0.25', months: 72 } }).cem;
    const y27 = combPayModel({ cemTotal: 13115.96, fhTotal: 0, sel: { down: 'all' }, date: new Date(2027, 1, 2) }).cem;
    const c = col => col.terms.map(t => [t, col.rows[t].monthly, col.rows[t].rate]);
    return { allCols: all.cols.map(x => [x.label, x.down]), all10: c(all.cols[0]), all20_24: all.cols[1].rows[24].monthly,
             banner: all.banner, t20cols: t20.cols.length, t20: c(t20.cols[0]), t20chosen: t20.chosen,
             typedCols: typed.cols.map(x => [x.label, x.down]), typed24: typed.cols[0].rows[24].monthly, typed72: typed.cols[0].rows[72],
             lowErr: low.errors, lowCols: low.cols.length, full: [full.full, full.chosen], m80: m80.errors, half: half.errors,
             small72: small.cols[0].rows[72], smallErr: small.errors, y27banner: y27.banner, y27: c(y27.cols[0]) };
  });
  // 10% of 13,115.96 = 1,311.596 -> rounded UP to 1,312; 20% -> 2,624 (2,623.19 up); 25% -> 3,279
  ok('Q1: all three tiers, down payments $1,312 / $2,624 / $3,279', JSON.stringify(r.allCols) === '[["10% down",1312],["20% down",2624],["25% down",3279]]', r.allCols);
  // balance 11,803.96: /24 = 491.8317 -> 491.83; /36 = 327.888 -> 327.89; /48 = 245.916 -> 245.92;
  // /60 = 196.733 -> 196.73 (all 0%, Q4 special); 72 months at 10% APR = 218.68
  ok('10% down column: 491.83 / 327.89 / 245.92 / 196.73 at 0%, 72 months 218.68 at 10%', JSON.stringify(r.all10) === JSON.stringify([[24, 491.83, 0], [36, 327.89, 0], [48, 245.92, 0], [60, 196.73, 0], [72, 218.68, 0.1]]), r.all10);
  ok('20% down, 24 months: 10,491.96 / 24 = 437.165 -> $437.17 (the one-cent screen/PDF drift, C7)', r.all20_24 === 437.17, r.all20_24);
  ok('Q3: the special prints its end date and the approval rule',
     r.banner && r.banner.head === 'Q4 2026 special, through January 31, 2027:' && r.banner.body === '0% for up to 60 months with 10% or more down and automatic bank withdrawal (ACH). After that date, honoring this quote needs management approval.', r.banner);
  ok('Q1: a picked down (20%) shows only that column, plus the typed 30-month term', r.t20cols === 1 && JSON.stringify(r.t20.map(x => x[0])) === '[24,30,36,48,60,72]', r.t20);
  // 30 months at 20% down takes the 36-month bracket: 0% in Q4; 10,491.96 / 30 = 349.732 -> 349.73
  ok('typed 30 months at 20% down: $349.73 at 0% ("up to" bracket), chosen', r.t20chosen && r.t20chosen.monthly === 349.73 && r.t20chosen.rate === 0 && r.t20chosen.dueToday === 2624, r.t20chosen);
  ok('Q1: a typed $2,000 down shows only that down payment', JSON.stringify(r.typedCols) === '[["$2,000.00 down",2000]]', r.typedCols);
  // 11,115.96 / 24 = 463.165 -> 463.17; 72 months at 10% (15% down is the 10% tier)
  const P = 11115.96, i = 0.10 / 12, pay72 = Math.round(P * i / (1 - Math.pow(1 + i, -72)) * 100) / 100;
  ok('typed $2,000 down: 24 months $463.17, 72 months at 10% APR $' + pay72, r.typed24 === 463.17 && r.typed72.rate === 0.1 && r.typed72.monthly === pay72, [r.typed24, r.typed72]);
  ok('a typed $900 down (under 10%) is an error, and every tier still shows', r.lowErr.length === 1 && r.lowErr[0] === 'Minimum down payment is 10% ($1,312.00).' && r.lowCols === 3, r);
  ok('pay in full: no grid, due today is the total', r.full[0] === true && r.full[1].dueToday === 13115.96, r.full);
  ok('80 months: "Longest term is 72 months."', r.m80.length === 1 && /Longest term is 72 months/.test(r.m80[0]), r.m80);
  ok('30.5 months: whole months only', r.half.length === 1 && /whole number/.test(r.half[0]), r.half);
  // $2,000 total, 25% = 500 down, 1,500 over 72 months at 6% = 24.86: under the $50 minimum
  ok('under $50 a month is flagged and refused as a chosen plan', r.small72.under === true && r.smallErr.length === 1 && /\$50/.test(r.smallErr[0]), [r.small72, r.smallErr]);
  // From 2/1/2027 (PHX grid): 10% down 36 mo 4% = 348.50, 48 mo 6% = 277.22, 60 mo 8% = 239.34
  ok('from February 2, 2027: no banner, PHX rates (36 mo $348.50 4%, 48 mo $277.22 6%, 60 mo $239.34 8%)',
     r.y27banner === null && r.y27[1][1] === 348.5 && r.y27[2][1] === 277.22 && r.y27[3][1] === 239.34 && r.y27[3][2] === 0.08, r.y27);
}

// ── 3. Together: matching lengths only, hand-checked ──────────────────────────────────────
console.log('\n3. Together: only matching lengths, with due today and total paid');
{
  const r = await page.evaluate(() => {
    const m = __model(), d = __model({ fhDown: 500 }), a82 = __model({ age: 82 }), t20 = __model({ sel: { down: '0.2' } });
    return { rows: m.together.rows.map(x => [x.months, x.plan, x.cells.map(c => [c.monthly, c.dueToday, c.totalPaid])]),
             full: m.together.full, cols: m.together.cols.length,
             d24: d.together.rows[0].cells[0], a82: a82.together.rows.map(x => x.months), t20cols: t20.together.cols.length,
             t20row: t20.together.rows[0].cells[0] };
  });
  ok('rows only for 24 / 2 Pay, 36 / 3 Pay, 60 / 5 Pay (no 48, 72, 8 Pay or 10 Pay)', JSON.stringify(r.rows.map(x => [x[0], x[1]])) === '[[24,"2 Pay"],[36,"3 Pay"],[60,"5 Pay"]]', r.rows.map(x => [x[0], x[1]]));
  // 10% down: 491.83 + 272.56 = 764.39; due 1,312 + 272.56 = 1,584.56; total 13,115.96 + 6,541.44 = 19,657.40
  //           327.89 + 197.99 = 525.88; due 1,312 + 197.99 = 1,509.99; total 13,115.96 + 7,127.64 = 20,243.60
  //           196.73 + 148.31 = 345.04; due 1,312 + 148.31 = 1,460.31; total 13,115.96 + 8,898.60 = 22,014.56
  ok('10% down column, hand-checked', JSON.stringify(r.rows.map(x => x[2][0])) === JSON.stringify([[764.39, 1584.56, 19657.4], [525.88, 1509.99, 20243.6], [345.04, 1460.31, 22014.56]]), r.rows.map(x => x[2][0]));
  // 20% down, 24: 437.17 + 272.56 = 709.73; due 2,624 + 272.56 = 2,896.56. 25%, 60: 163.95 + 148.31 = 312.26
  ok('20% down 24 months $709.73 (due $2,896.56); 25% down 60 months $312.26', r.rows[0][2][1][0] === 709.73 && r.rows[0][2][1][1] === 2896.56 && r.rows[2][2][2][0] === 312.26, r.rows);
  ok('pay both in full: $19,072.24 today', r.full.dueToday === 19072.24 && r.full.totalPaid === 19072.24, r.full);
  // $500 FH down + first payment: 491.83 + 249.68 = 741.51; due 1,312 + 500 + 249.68 = 2,061.68;
  // total 13,115.96 + 6,492.32 = 19,608.28
  ok('Q2 in Together: $500 FH down: 24 months $741.51, due today $2,061.68, total $19,608.28', r.d24.monthly === 741.51 && r.d24.dueToday === 2061.68 && r.d24.totalPaid === 19608.28, r.d24);
  ok('age 82: only the 24-month row (no 3 Pay or 5 Pay)', JSON.stringify(r.a82) === '[24]', r.a82);
  ok('Q1 in Together: a picked 20% down gives one column', r.t20cols === 1 && r.t20row.dueToday === 2896.56, r.t20row);
}

// ── 4. Chosen plans in words; unequal lengths never blended ──────────────────────────────
console.log('\n4. Chosen plans');
{
  const r = await page.evaluate(() => ({
    uneq: __model({ sel: { down: '0.1', months: 48, fhPlan: '5 Pay' } }).chosen,
    eq: __model({ sel: { down: '0.1', months: 36, fhPlan: '3 Pay' } }).chosen,
    fullSingle: __model({ sel: { down: 'full', fhPlan: 'Single Pay' } }).chosen,
    half: __model({ sel: { down: '0.1', months: 48 } }).chosen,
  }));
  // 245.92 + 148.31 = 394.23 for months 1-48, then 148.31 for 49-60; due 1,312 + 148.31 = 1,460.31;
  // total 13,115.96 + 8,898.60 = 22,014.56
  ok('unequal lengths are said in words, never one blended figure', r.uneq.text === '$394.23 a month for months 1 to 48, then $148.31 a month for months 49 to 60.' && r.uneq.dueToday === 1460.31 && r.uneq.totalPaid === 22014.56, r.uneq);
  ok('equal lengths: one figure ($525.88 a month for 36 months)', r.eq.text === '$525.88 a month for 36 months.', r.eq);
  ok('both paid in full: "Paid in full today.", $19,072.24', r.fullSingle.text === 'Paid in full today.' && r.fullSingle.dueToday === 19072.24, r.fullSingle);
  ok('one side chosen on a two-sided quote: no chosen line yet', r.half === null, r.half);
}

// ── 5. Q7 order + the family PDF page (print and PDF) ─────────────────────────────────────
console.log('\n5. Larger total first; one Letter page; print and PDF carry the same figures');
for (const [name, o, first] of [['cemetery larger', { down: '0.1', months: 48, fhPlan: '5 Pay' }, 'Cemetery'], ['funeral home larger', { bigCasket: true, age: 60 }, 'Funeral home']]) {
  await setup(o);
  const r = await page.evaluate(async () => {
    const m = bwCombQuoteModel(), t = __p2text(m), pdf = await __pdf(m);
    const MONEY = /\$[\d,]+\.\d{2}/g;
    const hp = new Set(t.p2body.match(MONEY) || []), pp = new Set(pdf.rest.match(MONEY) || []);
    // Print fit: render the page as Print does and run the fit pass.
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:1200px;visibility:hidden;';
    document.body.appendChild(fr); const d = fr.contentDocument; d.open(); d.write(_fqRenderHTML(m)); d.close();
    if (d.fonts && d.fonts.ready) await d.fonts.ready; await new Promise(res => setTimeout(res, 300));
    const css = _fqFitForPrint(d), p2 = d.querySelector('.sheet.page2');
    const zm = (css.match(/data-fq2="1"\]\{zoom:([\d.]+)/) || [])[1];
    const printed = p2.offsetHeight * (zm ? parseFloat(zm) : 1);
    fr.remove();
    return { order: m.pay.v2.m.order, p2: t.p2, pages: pdf.pages, rest: pdf.rest, onlyHtml: [...hp].filter(x => !pp.has(x)), onlyPdf: [...pp].filter(x => !hp.has(x)),
             nMoney: hp.size, printed, note: _fqNoteText(m) };
  });
  const iC = r.p2.search(/Cemetery Pay in full/), iF = r.p2.search(/Funeral home Pre-need funeral/), iT = r.p2.search(/Together One monthly/);
  ok(name + ': ' + first + ' section first on page 2 (print)', first === 'Cemetery' ? (iC > 0 && iC < iF) : (iF > 0 && iF < iC), { iC, iF });
  ok(name + ': Together last', iT > iC && iT > iF);
  ok(name + ': the PDF is two Letter pages (quote + ONE payment page)', r.pages === 2, r.pages);
  ok(name + ': the printed payment page fits one sheet after the fit pass', r.printed <= 1056.5, r.printed);
  ok(name + ': every payment figure on the print is in the PDF and back (' + r.nMoney + ')', r.nMoney > 20 && r.onlyHtml.length === 0 && r.onlyPdf.length === 0, { html: r.onlyHtml.slice(0, 5), pdf: r.onlyPdf.slice(0, 5) });
  ok(name + ': FH named as Global Atlantic pre-need insurance, with the Q5 note', /Pre-need funeral/.test(r.p2) && /Global Atlantic/.test(r.p2) && r.p2.includes('After two years of payments the funeral home plan is guaranteed even if passing occurs before it is paid off in full; ask your Family Service Director for more details.'));   // FSD, not funeral director (gap batch 3, Martice 12/21)
  ok(name + ': the Q4 special and its end date print', r.p2.includes('Q4 2026 special, through January 31, 2027:') && r.rest.includes('Q4 2026 special, through January 31, 2027:'));
  ok(name + ': "price quote, not a contract", not a financing offer; no em dash, no "planning", no "Ways to plan"',
     /price quote, not a contract/.test(r.note) && /not a financing offer or contract/.test(r.p2) && !/—/.test(r.p2) && !/planning|Ways to plan/i.test(r.p2), r.note);
  if (first === 'Cemetery') ok(name + ': the chosen plans print in words with due today', r.p2.includes('$394.23 a month for months 1 to 48, then $148.31 a month for months 49 to 60.') && r.p2.includes('Due today $1,460.31'), r.p2.slice(0, 400));
  else ok(name + ': masthead lists the funeral home first', /For Sample Family · Funeral Home \$[\d,.]+ · Cemetery/.test(r.p2), r.p2.slice(0, 160));
}
// PDF checkboxes are live (the old "include as page 2" box did nothing)
{
  await setup({});
  const r = await page.evaluate(() => {
    document.getElementById('combPdfTog').checked = false;
    const a = __p2text(bwCombQuoteModel()).p2;
    ['combPdfFh', 'combPdfCem'].forEach(id => { document.getElementById(id).checked = false; });
    const b = bwCombQuoteModel();
    ['combPdfFh', 'combPdfCem', 'combPdfTog'].forEach(id => { document.getElementById(id).checked = true; });
    return { noTog: !/One monthly figure/.test(a) && /Pre-need funeral/.test(a), none: b.hasPage2 };
  });
  ok('unticking Together drops it from page 2', r.noTog === true);
  ok('unticking every part drops page 2', r.none === false);
}

// ── 6. Counselor screen ───────────────────────────────────────────────────────────────────
console.log('\n6. Counselor screen');
{
  await setup({});
  const r = await page.evaluate(() => {
    show('combined-quote', null);
    const q = s => document.querySelector(s);
    const heads = () => q('#combPayCemBody table').querySelectorAll('thead th').length;
    const out = { allHeads: heads(), togRows: q('#combPayTogBody tbody').querySelectorAll('tr').length,
                  oldGone: !document.getElementById('combIncludePayOpts') && !document.getElementById('combTargetBudget'),
                  rows75: document.querySelectorAll('#combInsSection tr').length };
    q('#combCemDownChips [data-down="0.2"]').click();
    out.pickHeads = heads(); out.pickOn = q('#combCemDownChips [data-down="0.2"]').classList.contains('on');
    q('#combCemDownChips [data-down="0.2"]').click();
    out.backAll = heads();
    const da = q('#combCemDownAmt'); da.value = '900'; da.dispatchEvent(new Event('input'));
    out.lowErr = (q('#combPayCemBody .cpay-err') || {}).textContent || '';
    da.value = ''; da.dispatchEvent(new Event('input'));
    const fd = q('#combFhDown'); fd.value = '300'; fd.dispatchEvent(new Event('input'));
    out.fhErr = (q('#combPayFhBody .cpay-err') || {}).textContent || ''; out.mirror = document.getElementById('fhInsDown').value;
    fd.value = '500'; fd.dispatchEvent(new Event('input'));
    out.signVisible = q('#combFhSignRow').style.display !== 'none';
    const due2 = () => [...q('#combPayFhBody tbody').querySelectorAll('tr')].find(tr => tr.dataset.plan === '2 Pay').lastElementChild.textContent;
    out.due2both = due2();
    q('input[name="combFhSign"][value="down"]').click();
    out.due2down = due2();
    q('input[name="combFhSign"][value="both"]').click();
    fd.value = ''; fd.dispatchEvent(new Event('input'));
    [...q('#combPayFhBody tbody').querySelectorAll('tr')].find(tr => tr.dataset.plan === '5 Pay').click();
    q('#combCemDownChips [data-down="0.1"]').click(); q('#combCemMonthChips [data-months="48"]').click();
    out.chosen = q('#combPayTogBody .cpay-chosen').textContent.replace(/\s+/g, ' ');
    out.sum = q('#combInsSection .q-panel-sum') ? q('#combInsSection .q-panel-sum').textContent : '(none)';
    out.cardOrder = [q('#combPayCemCard').style.order, q('#combPayFhCard').style.order];
    return out;
  });
  ok('the 75-row crossed grid and its dead checkbox / budget box are gone', r.oldGone && r.rows75 < 30, r.rows75);
  ok('screen: all tiers = Months + 3 down columns', r.allHeads === 4, r.allHeads);
  ok('screen: Together has pay-in-full + 3 matching rows', r.togRows === 4, r.togRows);
  ok('screen: clicking 20% shows only that column (+ total paid)', r.pickHeads === 3 && r.pickOn, r);
  ok('screen: clicking it again goes back to all tiers', r.backAll === 4, r.backAll);
  ok('screen: $900 down is red with the 10% minimum', /Minimum down payment is 10% \(\$1,312\.00\)/.test(r.lowErr), r.lowErr);
  ok('screen: FH $300 down is red; the FH tab input mirrors it', /at least \$500/.test(r.fhErr) && r.mirror === '300', r);
  ok('screen: with $500 down the at-signing choice appears', r.signVisible === true);
  ok('screen: 2 Pay due today $749.68 (down + first), $500.00 (down only)', r.due2both === '$749.68' && r.due2down === '$500.00', [r.due2both, r.due2down]);
  ok('screen: chosen plans line in words with due today', /\$394\.23 a month for months 1 to 48, then \$148\.31 a month for months 49 to 60\. Due today \$1,460\.31/.test(r.chosen), r.chosen);
  ok('screen: the panel header names the chosen plan, not the PDF checkboxes', /Chosen · \$1,460\.31 due today/.test(r.sum), r.sum);
  ok('screen: cemetery (larger) card first', r.cardOrder[0] === '0' && r.cardOrder[1] === '1', r.cardOrder);
}

// ── 7. One need type (Martice 2026-12-02: "Drop mixed cases") ──────────────────────────────
console.log('\n7. One need type: either switch switches both; an old mixed pair opens at-need');
{
  await setup({});
  const r = await page.evaluate(() => {
    const st = () => ({ cem: document.getElementById('cemTypeAN').checked, fh: document.getElementById('fhTypeAN').checked });
    const out = {};
    document.getElementById('fhTypeAN').click(); out.fhClick = st();          // the real switch (onchange)
    out.secAfterFh = document.getElementById('combInsSection').style.display;
    document.getElementById('cemTypePN').click(); out.cemClickPN = st();
    out.secAfterCem = document.getElementById('combInsSection').style.display;
    document.getElementById('cemTypeAN').click(); out.cemClickAN = st();
    document.getElementById('fhTypePN').click(); out.fhClickPN = st();
    return out;
  });
  ok('funeral home switch to At-Need switches the cemetery too', r.fhClick.cem === true && r.fhClick.fh === true, r.fhClick);
  ok('the at-need combined quote hides the Payment Options panel', r.secAfterFh === 'none', r.secAfterFh);
  ok('cemetery switch back to Pre-Need switches the funeral home too, panel back', r.cemClickPN.cem === false && r.cemClickPN.fh === false && r.secAfterCem !== 'none', r);
  ok('cemetery At-Need then funeral home Pre-Need: always one type', r.cemClickAN.cem && r.cemClickAN.fh && !r.fhClickPN.cem && !r.fhClickPN.fh, r);
}
// A saved pre-need cemetery quote with the Q4 incentive, paired with a saved at-need funeral home
// quote: it opens at-need, and the incentive (pre-need only) comes off, so the total is right.
{
  await setup({});
  const r = await page.evaluate(async () => {
    const wait = () => new Promise(res => setTimeout(res, 80));
    document.getElementById('cemDiscountList').innerHTML = '';
    cemUpdate(); await wait(); const noPromo = _cemTotal;
    addCemDiscount();
    const row = document.querySelector('#cemDiscountList .disc-row');
    row.querySelector('.disc-mode').value = 'promo_burial';
    cemDiscModeChange(row.querySelector('.disc-mode'));
    cemUpdate(); await wait(); cemUpdate(); await wait();
    const withPromo = _cemTotal, combWithPromo = _combCemTotal;
    // the funeral home quote arrives at-need (as restoring a saved at-need FH quote sets it)
    // (the sample FH lines are injected, as in __setup, since fhUpdate rebuilds from the empty FH form)
    const fl = _combFhLines.slice();
    document.getElementById('fhTypeAN').checked = true; fhQuoteTypeChange();
    _fhLines = fl.filter(l => !l.isTax && !l.isDiscount); _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', '');
    _syncCombinedFuneral(); await wait();
    return { noPromo, withPromo, combWithPromo, after: _cemTotal, combAfter: _combCemTotal,
             cem: document.getElementById('cemTypeAN').checked, fh: document.getElementById('fhTypeAN').checked,
             rows: document.querySelectorAll('#cemDiscountList .disc-row').length, atNeed: bwCombQuoteModel().atNeed };
  });
  ok('Q4 incentive pre-need cemetery: the incentive really lowers the total', r.withPromo < r.noPromo - 1 && Math.abs(r.combWithPromo - r.withPromo) < 0.005, r);
  ok('paired with an at-need FH quote: both open at-need, the incentive comes off, combined total = no-incentive total',
     r.cem && r.fh && r.atNeed && r.rows === 0 && Math.abs(r.after - r.noPromo) < 0.005 && Math.abs(r.combAfter - r.noPromo) < 0.005, r);
}
const allAN = await setup({ cemAN: true, fhAN: true });
for (const [name, o] of [['saved FH at-need + saved cemetery pre-need', { fhAN: true }], ['saved cemetery at-need + saved FH pre-need', { cemAN: true }]]) {
  const tot = await setup(o);
  const r = await page.evaluate(async () => {
    const m = bwCombQuoteModel(), t = __p2text(m), pdf = await __pdf(m);
    return { cem: document.getElementById('cemTypeAN').checked, fh: document.getElementById('fhTypeAN').checked,
             atNeed: m.atNeed, page2: m.hasPage2, sheets: t.sheets, p1: t.p1, pdfPages: pdf.pages, pdf: pdf.p1 + pdf.rest,
             sec: document.getElementById('combInsSection').style.display,
             grid: _computeCombinedPaymentGrid().error || 'grid',
             email: bwQuoteEmailBody('comb', 'ITEMS', 'Sample Family') };
  });
  ok(name + ': opens at-need on both sides', r.cem === true && r.fh === true && r.atNeed === true, r);
  ok(name + ': totals are the all-at-need totals', Math.abs(tot.cem - allAN.cem) < 0.005 && Math.abs(tot.fh - allAN.fh) < 0.005, [tot, allAN]);
  ok(name + ': prints like all at-need: one page, the approved text once, no payment wording', r.page2 === false && r.sheets === 1 && r.pdfPages === 1
     && count(r.p1, TEXT) === 1 && count(r.pdf, TEXT) === 1 && !/next page|decision today|Payment Options/i.test(r.p1), r.p1.slice(-700));
  ok(name + ': no one-side page-1 line', !/A summary of payment options for the/.test(r.p1) && !/A summary of payment options for the/.test(r.pdf));
  ok(name + ': panel hidden, Together grid withheld', r.sec === 'none' && /paid in full/.test(r.grid), r);
  ok(name + ': emails the approved at-need email, no cemetery line', !r.email.includes('ITEMS') && !/paid over time/.test(r.email) && r.email.startsWith('Hello Sample Family,'), r.email);
}

// ── 8. All at-need ─────────────────────────────────────────────────────────────────────────
console.log('\n8. All at-need: no payment options anywhere, the approved text once');
{
  await setup({ cemAN: true, fhAN: true });
  const r = await page.evaluate(async () => {
    const m = bwCombQuoteModel(), t = __p2text(m), pdf = await __pdf(m);
    return { sec: document.getElementById('combInsSection').style.display, page2: m.hasPage2, sheets: t.sheets, p1: t.p1, pdfPages: pdf.pages, pdf: pdf.p1 + pdf.rest };
  });
  ok('the combined Payment Options panel is hidden (T1)', r.sec === 'none', r.sec);
  ok('one page, no payment page (print and PDF)', r.page2 === false && r.sheets === 1 && r.pdfPages === 1, r);
  ok('approved text word for word, exactly once (print and PDF), under its label', count(r.p1, TEXT) === 1 && count(r.pdf, TEXT) === 1 && r.p1.includes(KICK) && r.pdf.replace(/ /g, '').includes(KICK.toUpperCase().replace(/ /g, '')), [count(r.p1, TEXT), count(r.pdf, TEXT)]);
  ok('zero payment options: no monthly, down payment, plan or Together wording',
     !/\/mo|a month|down payment|Single Pay|Pay in full|Payment Options|next page|decision today/i.test(r.p1) && !/Together/.test(r.p1) && !/\/mo|a month|Single Pay|Payment Options/.test(r.pdf), r.p1.slice(-700));
}

// ── 9. Emails (T3 + the approved short at-need email) ─────────────────────────────────────
console.log('\n9. Emails');
{
  const r = await page.evaluate(() => {
    const a = bwCurrentAdvisor(), out = { name: a.name, phone: a.phone };
    const at = (cemAN, fhAN) => __setup({ cemAN, fhAN });
    at(false, false);
    out.combPre = bwQuoteEmailBody('comb', 'ITEMS', 'Sample Family'); out.fhPre = bwQuoteEmailBody('fh', 'ITEMS', 'Sample Family'); out.cemPre = bwQuoteEmailBody('cem', 'ITEMS', 'Sample Family');
    at(true, true);
    out.combAn = bwQuoteEmailBody('comb', 'ITEMS', 'Sample Family'); out.fhAn = bwQuoteEmailBody('fh', 'ITEMS', 'Sample Family'); out.cemAn = bwQuoteEmailBody('cem', 'ITEMS', '');
    at(false, true); out.mixFh = bwQuoteEmailBody('comb', 'ITEMS', 'Sample Family');
    at(true, false); out.mixCem = bwQuoteEmailBody('comb', 'ITEMS', 'Sample Family');
    at(false, false);
    return out;
  });
  const LOCK = "Pre-need contracts lock in today's prices against future increases.";
  const APPROVED = 'Hello Sample Family,\n\nThank you for meeting with us. Your price quote is attached. If you decide to move forward, full payment is due before the first scheduled service; the details are under "Paying for These Arrangements" on the quote.\n\n'
    + 'Questions? Just reply' + (r.phone ? ' or call me at ' + r.phone : '') + '.\n\n' + r.name + '\nFamily Service Director\nBonney Watson';
  ok('pre-need emails keep the itemized text and the lock-in line', [r.combPre, r.fhPre, r.cemPre].every(b => b.startsWith('ITEMS') && b.includes(LOCK)));
  ok('at-need emails never carry the lock-in line or the itemized text', [r.combAn, r.fhAn, r.cemAn, r.mixFh, r.mixCem].every(b => !b.includes(LOCK) && !b.includes('ITEMS')));
  ok('combined and FH at-need: the approved short email, word for word', r.combAn === APPROVED && r.fhAn === APPROVED, r.combAn);
  ok('no family name: "Hello,"', r.cemAn.startsWith('Hello,\n\n'), r.cemAn.slice(0, 20));
  ok('old mixed pairs open at-need: the approved email word for word, no extra line', r.mixFh === APPROVED && r.mixCem === APPROVED, [r.mixFh, r.mixCem]);
}

// ── 10. Q4 special extended to January 31, 2027 (Martice 2026-12-17) — mocked clock ─────────
console.log('\n10. Mocked clock: 2026-12-17, 2027-01-15, 2027-02-01');
{
  const at = async (iso) => {
    await page.clock.setFixedTime(new Date(iso));
    await setup({});
    return page.evaluate(async () => {
      cemFinUpdate();   // refreshes the Payment Options panel's "Q4 Special" line
      const m = bwCombQuoteModel(), t = __p2text(m), pdf = await __pdf(m), bn = document.getElementById('combCemBanner');
      const fn = document.getElementById('finSpecialNote'), mod = __model();
      return { now: new Date().toString().slice(0, 15), screen: bn.style.display !== 'none' ? bn.textContent : '',
               finNote: fn.style.display !== 'none' ? fn.textContent : '', p2: t.p2, rest: pdf.rest,
               r60: finRateFor(0.10, 60), r60_25: finRateFor(0.25, 60), cem10: mod.cem.cols[0].terms.map(x => [x, mod.cem.cols[0].rows[x].monthly, mod.cem.cols[0].rows[x].rate]),
               modelJson: JSON.stringify({ cem: mod.cem.cols, fh: mod.fh, tog: mod.together }) };
    });
  };
  const HEAD = 'Q4 2026 special, through January 31, 2027:';
  const d1201 = await at('2026-12-01T10:00:00');
  const d1217 = await at('2026-12-17T10:00:00');
  ok('2026-12-17: banner on screen says through January 31, 2027', d1217.screen.includes(HEAD), d1217.screen);
  ok('2026-12-17: payment figures identical to 2026-12-01 (nothing else changes)', d1217.modelJson === d1201.modelJson);
  ok('2026-12-17: 10% down / 60 months is 0%', d1217.r60 === 0 && d1217.cem10[3][2] === 0 && d1217.cem10[3][1] === 196.73, d1217.cem10);
  const j15 = await at('2027-01-15T10:00:00');
  ok('2027-01-15: clock is mocked', j15.now === 'Fri Jan 15 2027', j15.now);
  ok('2027-01-15: 0% special still active (10%/60 = 0%, 25%/60 = 0%)', j15.r60 === 0 && j15.r60_25 === 0, [j15.r60, j15.r60_25]);
  ok('2027-01-15: combined panel banner on screen says through January 31, 2027', j15.screen.includes(HEAD), j15.screen);
  ok('2027-01-15: cemetery Payment Options "Q4 Special" line shows "Through January 31, 2027"', /Through January 31, 2027/.test(j15.finNote), j15.finNote);
  ok('2027-01-15: family print page 2 and the PDF carry the banner', j15.p2.includes(HEAD) && j15.rest.includes(HEAD));
  ok('2027-01-15: same payment figures as December', j15.modelJson === d1201.modelJson);
  const f01 = await at('2027-02-01T00:00:01');
  ok('2027-02-01: clock is mocked', f01.now === 'Mon Feb 01 2027', f01.now);
  ok('2027-02-01: special gone, PHX grid (10%/60 = 8%, 25%/60 = 4%)', f01.r60 === 0.08 && f01.r60_25 === 0.04, [f01.r60, f01.r60_25]);
  ok('2027-02-01: 10% down column at PHX rates (36 mo $348.50 4%, 48 mo $277.22 6%, 60 mo $239.34 8%)',
     f01.cem10[1][1] === 348.5 && f01.cem10[1][2] === 0.04 && f01.cem10[2][1] === 277.22 && f01.cem10[3][1] === 239.34 && f01.cem10[3][2] === 0.08, f01.cem10);
  ok('2027-02-01: no banner on screen, no Q4 Special line', f01.screen === '' && f01.finNote === '', [f01.screen, f01.finNote]);
  ok('2027-02-01: no special on the print or PDF', !/Q4 2026 special/.test(f01.p2) && !/Q4 2026 special/.test(f01.rest));
  await page.clock.setFixedTime(new Date('2026-12-01T10:00:00'));
}

ok('no page errors', errs.length === 0, errs.slice(0, 3));
await ctx.close();
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
