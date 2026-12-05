// ACH sentence + $50 minimum on customer quotes (Martice 12/04, binding financing rules 11/30).
//
// 1. ACH. A discount (and 0% financing) requires ACH. The RIC remarks carry the sentence; the
//    SharePoint app (1.0.0.39) prints the SAME sentence on PRE-NEED family quotes with a CEMETERY
//    discount. The tool now puts it in "A note" of every pre-need family quote output with a
//    cemetery discount (cemetery Print/PDF, combined Print/PDF) and in the compare sheet's note
//    when a pre-need option is discounted. At-need quotes and funeral-home-only discounts: never.
// 2. $50. A plan under $50 a month is flagged "Below $50 minimum" on the screen tables, the
//    estimate hint and the Compare panel; on customer PDFs it is never offered (left out of the
//    tier cards, with one fine line saying so); a typed custom term under $50 gets the
//    min-only error and is not printed. The financing math is unchanged.
//
// Fake Firebase only. Nothing here saves or persists: the save/persist functions are replaced
// with throwers before anything runs.
//
// SHOT_DIR (default scratch/ach-min50) receives the rendered PDFs and PNGs for looking at.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const SHOT_DIR = path.resolve(process.env.SHOT_DIR || 'scratch/ach-min50');
fs.mkdirSync(SHOT_DIR, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 900) : '')); } };

const ACH = 'ACH bank withdrawals required to receive 0 percent financing and discount if applicable.';
const count = (hay, needle) => String(hay).split(needle).length - 1;
const norm = s => String(s).replace(/\s+/g, ' ');
// Independent payment math, written from the ruling, not read from the page.
const amort = (b, n, a) => a === 0 ? b / n : b * (a / 12) * Math.pow(1 + a / 12, n) / (Math.pow(1 + a / 12, n) - 1);
const Q4 = { 0.10: [[24, 0], [36, 0], [48, 0], [60, 0], [72, 0.10]], 0.20: [[24, 0], [36, 0], [48, 0], [60, 0], [72, 0.08]], 0.25: [[24, 0], [36, 0], [48, 0], [60, 0], [72, 0.06]] };
const under = m => Math.round(m * 100) / 100 < 50;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.clock.setFixedTime(new Date('2026-12-04T10:00:00'));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.evaluate(() => {
  window.bwStampExport = function () {}; window.logQuoteHistory = function () {};
  ['persistSavedQuotes', 'saveCemQuote', 'saveFhQuote', 'saveCombQuote', 'saveQuote', 'cloudSaveCemQuote'].forEach(n => {
    if (typeof window[n] === 'function') window[n] = function () { throw new Error('test must not save: ' + n); };
  });
  // Cemetery quote: Garden 18 + burial package, optional 10% exempt discount, or a single custom line.
  window.__cem = (o) => {
    show('cem-quote', null);
    resetCemQuote();
    document.getElementById(o.an ? 'cemTypeAN' : 'cemTypePN').checked = true; cemQuoteTypeChange();
    document.getElementById('cemClientName').value = 'Test Family';
    document.getElementById('cemDiscountList').innerHTML = '';
    if (o.custom) restoreCustomLines('cemCustomLines', [{ label: 'Inscription', amount: o.custom, taxable: false }]);
    else {
      const g = document.getElementById('qGarden');
      g.value = [...g.options].find(x => x.value.split('|')[0] === '18').value;
      document.getElementById('qBurialArrange').checked = true;
    }
    if (o.disc) {
      addCemDiscount();
      const row = document.querySelector('#cemDiscountList .disc-row');
      row.querySelector('.disc-mode').value = 'percent_exempt';
      cemDiscModeChange(row.querySelector('.disc-mode'));
      row.querySelector('.disc-amt').value = '10';
    }
    cemUpdate(); cemUpdate();
    return bwCemQuoteModel();
  };
  window.__fh = (o) => {
    show('fh-quote', null); resetFHQuote();
    document.getElementById(o.an ? 'fhTypeAN' : 'fhTypePN').checked = true; fhQuoteTypeChange();
    document.getElementById('fhClientName').value = 'Test Family';
    if (o.plan) { el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); }   // $715 plan savings
    else { el('fhBasicSvc').checked = true; el('fhTransfer').checked = true; }
    el('fhInsAge').value = '';
    fhUpdate();
    return bwFhQuoteModel();
  };
  window.__comb = (o) => {
    __cem({ disc: o.cemDisc, an: o.an });
    __fh({ plan: o.fhPlan, an: o.an });
    _syncCombinedCemetery(); _syncCombinedFuneral();
    return bwCombQuoteModel();
  };
  window.__pdf = async (m) => {
    const texts = [];
    const orig = PDFLib.PDFPage.prototype.drawText;
    PDFLib.PDFPage.prototype.drawText = function (t) { texts.push(String(t)); return orig.apply(this, arguments); };
    let bytes;
    try { bytes = await _fqBuildPDFBytes(m); } finally { PDFLib.PDFPage.prototype.drawText = orig; }
    let b64 = '', u8 = new Uint8Array(bytes);
    for (let i = 0; i < u8.length; i += 0x8000) b64 += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { joined: texts.join(' ').replace(/\s+/g, ' '), texts: texts, b64: btoa(b64) };
  };
  window.__cmp = () => {
    let cap = null; const keep = window._fqPrintCompare;
    window._fqPrintCompare = (m) => { cap = m; };
    try { printCompare(); } finally { window._fqPrintCompare = keep; }
    return cap ? { model: { achNote: cap.achNote, pays: cap.options.map(o => o.pay) }, html: _fqRenderCompareHTML(cap) } : null;
  };
});

async function out(fn, o) {
  return page.evaluate(async ([fn, o]) => {
    const m = window[fn](o);
    const p = await window.__pdf(m);
    return { note: _fqNoteText(m), html: _fqRenderHTML(m), pdf: p.joined, b64: p.b64, achNote: m.achNote, hasPage2: m.hasPage2 };
  }, [fn, o]);
}
function savePdf(b64, name) {
  const f = path.join(SHOT_DIR, name + '.pdf');
  fs.writeFileSync(f, Buffer.from(b64, 'base64'));
  return f;
}
function raster(pdf, pages) {
  const py = 'import fitz,sys\nd=fitz.open(sys.argv[1])\nout=[]\nfor i in range(d.page_count):\n  p=sys.argv[2]+"-p"+str(i+1)+".png"; d[i].get_pixmap(dpi=110).save(p); out.append(p)\nprint("\\n".join(out))';
  try { return execFileSync('python', ['-c', py, pdf, pdf.replace(/\.pdf$/, '')]).toString().trim().split(/\r?\n/); }
  catch (e) { console.log('  (rasterize skipped: ' + e.message.split('\n')[0] + ')'); return []; }
}

// ── 1. ACH sentence ─────────────────────────────────────────────────────────────────────────
console.log('\n1. ACH sentence: pre-need family quotes with a cemetery discount');
{
  const r = await out('__cem', { disc: true });
  ok('pre-need cemetery + discount: model flags it', r.achNote === true);
  ok('"A note" carries the exact sentence once', count(r.note, ACH) === 1, r.note);
  ok('Print page carries it once', count(norm(r.html), ACH) === 1);
  ok('PDF draws it (exact wording)', r.pdf.indexOf(ACH) >= 0);
  const f = savePdf(r.b64, 'cem-preneed-discount');
  const pngs = raster(f);
  console.log('  PDF: ' + f + (pngs.length ? '\n  PNG: ' + pngs.join('\n  PNG: ') : ''));
}
{
  const r = await out('__cem', {});
  ok('pre-need cemetery, no discount: no sentence (note, print, PDF)', !r.achNote && count(r.note, ACH) === 0 && count(norm(r.html), ACH) === 0 && r.pdf.indexOf(ACH) < 0);
}
{
  const before = await page.evaluate(() => _FQ_ATNEED_PAY_TEXT);
  const r = await out('__cem', { disc: true, an: true });
  ok('at-need cemetery + discount: no sentence; approved payment text still prints', !r.achNote && count(norm(r.html), ACH) === 0 && r.pdf.indexOf(ACH) < 0 && norm(r.html).indexOf(norm(before).replace(/&/g, '&amp;').slice(0, 80)) >= 0);
}
{
  const r = await out('__fh', { plan: true });
  ok('funeral home quote with plan savings (FH discount): no sentence', count(norm(r.html), ACH) === 0 && r.pdf.indexOf(ACH) < 0 && /discount applied/.test(r.html));
}
{
  const r = await out('__comb', { cemDisc: true, fhPlan: true });
  ok('combined pre-need, cemetery discount: sentence once in print and PDF', r.achNote && count(norm(r.html), ACH) === 1 && count(r.pdf, ACH) === 1);
  savePdf(r.b64, 'combined-preneed-discount');
  const n = await out('__comb', { cemDisc: false, fhPlan: true });
  ok('combined pre-need, funeral home discount only: no sentence', !n.achNote && count(norm(n.html), ACH) === 0 && n.pdf.indexOf(ACH) < 0);
  const a = await out('__comb', { cemDisc: true, fhPlan: true, an: true });
  ok('combined at-need, cemetery discount: no sentence', !a.achNote && count(norm(a.html), ACH) === 0 && a.pdf.indexOf(ACH) < 0);
}
{
  const r = await page.evaluate(() => { __cem({ disc: true }); return __cmp(); });
  ok('compare sheet, pre-need, discounted Option A: sentence in its note', r && r.model.achNote && count(norm(r.html), ACH) === 1, r && r.model);
  fs.writeFileSync(path.join(SHOT_DIR, 'compare-preneed-discount.html'), r.html);
  const n = await page.evaluate(() => { __cem({}); return __cmp(); });
  ok('compare sheet, no discount: no sentence', n && !n.model.achNote && count(norm(n.html), ACH) === 0);
  const a = await page.evaluate(() => { __cem({ disc: true, an: true }); return __cmp(); });
  ok('compare sheet, at-need with discount: no sentence', a && !a.model.achNote && count(norm(a.html), ACH) === 0);
}
{
  const ric = fs.readFileSync('index.html', 'utf8').match(/var _achDisc = '([^']*)'/);
  ok('the quote sentence is the RIC remark word for word', ric && ric[1] === ACH, ric && ric[1]);
}

// ── 2. $50 minimum ──────────────────────────────────────────────────────────────────────────
console.log('\n2. $50 minimum: a $2,000 cemetery quote (10% down / 60 mo = $30/mo)');
const small = await page.evaluate(() => { __cem({ custom: 2000 }); return { total: _cemTotal }; });
ok('the small quote totals $2,000', Math.abs(small.total - 2000) < 0.005, small);
const expected = {};
for (const k of [0.10, 0.20, 0.25]) {
  const down = Math.ceil(2000 * k), bal = 2000 - down;
  expected[k] = Q4[k].map(([n, a]) => ({ n, mo: amort(bal, n, a), under: under(amort(bal, n, a)) }));
}
{
  const r = await page.evaluate(() => ({ b1: finBelowMin(49.99), b2: finBelowMin(49.995), b3: finBelowMin(50), est: finEstimate(2000), txt: finEstimateText(2000) }));
  ok('finBelowMin judges to the cent: 49.99 below; 49.995 and 50 not', r.b1 === true && r.b2 === false && r.b3 === false, r);
  ok('finEstimate($2,000) unchanged math ($200 down, $30/mo) and flagged', r.est.down === 200 && Math.abs(r.est.monthly - 30) < 1e-9 && r.est.belowMin === true, r.est);
  ok('Compare panel text flags it: "... · Below $50 minimum"', /\$30\.00\/mo .* · Below \$50 minimum$/.test(r.txt), r.txt);
}
{
  const r = await page.evaluate(() => ({ hint: (document.getElementById('estPaymentHint') || {}).innerText || '' }));
  ok('summary "Est. payment" hint flags Below $50 minimum', /Below \$50 minimum/.test(r.hint) && /\$30\.00\/mo/.test(r.hint), r.hint);
}
{
  const r = await page.evaluate(() => {
    showAllFinTiers();
    const rows = [...document.querySelectorAll('#finTable tbody tr')].map(tr => ({ t: tr.innerText.replace(/\s+/g, ' '), below: !!tr.querySelector('.fin-below-min') }));
    return rows;
  });
  const exp = [0.10, 0.20, 0.25].flatMap(k => expected[k]);
  ok('Show All: 15 rows, flagged exactly where the payment is under $50', r.length === 15 && r.every((x, i) => x.below === exp[i].under), r.map(x => x.below));
  ok('Show All: flagged rows say "Below $50 minimum", the others do not', r.every(x => x.below === /Below \$50 minimum/.test(x.t)));
  ok('Show All: the payment math is unchanged (each monthly to the cent)', r.every((x, i) => x.t.indexOf('$' + exp[i].mo.toFixed(2) + '/mo') >= 0), r.map(x => x.t));
}
{
  const r = await page.evaluate(() => {
    el('finDownAmt').value = '200'; el('finTermMonths').value = ''; cemFinUpdate();
    const rows = [...document.querySelectorAll('#finTable tbody tr')].map(tr => !!tr.querySelector('.fin-below-min'));
    el('finTermMonths').value = '60'; cemFinUpdate();
    const box = document.getElementById('finCustomPlanBox');
    return { rows, err: box && box.classList.contains('fin-plan-err') ? box.innerText : null, plan: finCustomPlanFromPanel() };
  });
  ok('cemFinUpdate ($200 down): rows flagged where under $50', JSON.stringify(r.rows) === JSON.stringify(expected[0.10].map(x => x.under)), r.rows);
  ok('typed 60-month term: the min-only error, nothing else', r.err === 'Minimum monthly payment is $50 (this plan is $30.00/mo).', r.err);
  ok('...and it is not a plan the PDF can print', r.plan === null);
  await page.locator('#cemFinancingPanel').scrollIntoViewIfNeeded();
  const shot = path.join(SHOT_DIR, 'under50-payment-panel.png');
  await page.locator('#cemFinancingPanel').screenshot({ path: shot });
  console.log('  PNG: ' + shot);
  const s = await page.evaluate(() => { el('finTermMonths').value = '36'; cemFinUpdate(); const b = document.getElementById('finCustomPlanBox'); return b.className + ' | ' + b.innerText.replace(/\s+/g, ' '); });
  ok('typed 36-month term ($50.00 exactly): allowed', /fin-plan-ok/.test(s) && /\$50\.00\/mo/.test(s), s);
  await page.evaluate(() => { el('finDownAmt').value = ''; el('finTermMonths').value = ''; cemFinUpdate(); });
}
{
  const r = await page.evaluate(async () => {
    const m = bwCemQuoteModel(); const p = await __pdf(m);
    return { html: _fqRenderHTML(m), pdf: p.joined, texts: p.texts, b64: p.b64, hasPage2: m.hasPage2 };
  });
  const moHtml = [...r.html.matchAll(/class="c-mo">\$([\d,]+\.\d\d)\/mo/g)].map(x => parseFloat(x[1].replace(/,/g, '')));
  const moPdf = r.texts.filter(t => /^\$[\d,]+\.\d\d\/mo$/.test(t)).map(t => parseFloat(t.slice(1).replace(/,/g, '')));
  const offered = [0.10, 0.20, 0.25].flatMap(k => expected[k]).filter(x => !x.under).map(x => +x.mo.toFixed(2));
  ok('family Print: tier cards list only the plans of $50+ (' + offered.length + ')', moHtml.length === offered.length && moHtml.every((v, i) => Math.abs(v - offered[i]) < 0.005), moHtml);
  ok('family PDF: tier cards list only the plans of $50+', moPdf.length === offered.length && moPdf.every(v => v >= 50), moPdf);
  ok('both say the rest are not shown', /Terms with a monthly payment under the \$50 minimum are not shown\./.test(r.html) && r.pdf.indexOf('Terms with a monthly payment under the $50 minimum are not shown.') >= 0);
  ok('page 2 still prints (some plans qualify)', r.hasPage2 === true);
  const f = savePdf(r.b64, 'cem-2000-under50');
  const pngs = raster(f);
  if (pngs.length) console.log('  PNG: ' + pngs.join('\n  PNG: '));
}
{
  const r = await page.evaluate(async () => {
    __cem({ custom: 900 });   // 10%: 810 over 24 = 33.75 -> nothing qualifies
    const m = bwCemQuoteModel(); return { hasPage2: m.hasPage2, note: _fqNoteText(m), text: bwQuoteText('cem') };
  });
  ok('$900 quote: no plan qualifies, so no payment page and no "follows on the next page"', r.hasPage2 === false && r.note.indexOf('next page') < 0, r);
  ok('text-message quote leaves out the under-$50 payment option', r.text.indexOf('Payment option') < 0, r.text);
}
{
  const r = await page.evaluate(() => { __cem({ custom: 2000 }); return __cmp(); });
  ok('compare sheet: the under-$50 estimate shows only the flag, no monthly figure',
    r.model.pays[0].belowMin === true && /10% down, 60 months · Below \$50 minimum/.test(r.html) && r.html.indexOf('$30.00/mo') < 0, r.model.pays);
}
{
  // Combined (v2) payment page: flagged cells read "Below $50 minimum"; the custom-plan error stays.
  const r = await page.evaluate(async () => {
    __cem({ custom: 2000 }); __fh({});
    _syncCombinedCemetery(); _syncCombinedFuneral();
    const m = bwCombQuoteModel(); const p = await __pdf(m);
    return { pdf: p.joined, v2: !!(m.pay && m.pay.v2) };
  });
  ok('combined payment page flags under-$50 cells "Below $50 minimum"', r.v2 && r.pdf.indexOf('Below $50 minimum') >= 0 && r.pdf.indexOf('under the $50 minimum') < 0, r.v2);
}

// ── 3. Saved quotes reload with the same money ──────────────────────────────────────────────
console.log('\n3. Round trip: capture, reset, restore (read-only, nothing persisted)');
{
  const r = await page.evaluate(() => {
    __cem({ disc: true });
    const before = { total: _cemTotal, lines: JSON.stringify(_cemLines) };
    const st = JSON.parse(JSON.stringify(captureCemState()));
    resetCemQuote(); _bwRestoreCemState(st); cemUpdate();
    const m = bwCemQuoteModel();
    return { before, after: { total: _cemTotal, lines: JSON.stringify(_cemLines) }, note: _fqNoteText(m) };
  });
  ok('discounted pre-need quote reloads to the cent, same lines, sentence still prints',
    r.before.total === r.after.total && r.before.lines === r.after.lines && r.note.indexOf(ACH) >= 0, [r.before.total, r.after.total]);
}

ok('no page errors', errs.length === 0, errs);
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
