// Owned space on the family quote. 12/05/2026: printed as a row with no price. SUPERSEDED 12/15
// (Martice, BINDING: "you simply dont put them on a quote if they already own it"; app-gap batch 3
// #26, 12/21): the owned text is still built for the staff builder, and no family output (quote
// print + PDF, combined, compare, copy / email / text) names it. The assertions below were turned
// around on 12/21; totals and saved records are checked exactly as before.
//
// Original 12/05 description:
//
// With "Space already owned?" ticked, the space and its ECF stay off the bill, but the family
// still has to see WHICH space the services are tied to. Until 12/05 the tool pushed no line at
// all, so an owned-space quote listed a vault, a setting and an interment under no space. Now
// every family output names it on one row with no price:
//
//     Space already owned: Garden 6 – Sunrise · Block 12, Lot 4, Space 2
//
// (garden without its price tier + the location the counselor typed). The row is NOT a quote
// line (_cemLines): the contracts (RIC, CIRGAS, GA, At-Need), the saved-quote vintage check and
// every total read those lines and none of them change. It lives in _cemOwnedSpace, rebuilt by
// cemUpdate(), and _combCemOwned at the combined pull.
//
// Covers: the label rule (tier, qty, no location, the lawn-crypt dash), the cemetery-only family
// quote model + print HTML + PDF, the combined quote, the compare sheet (A and B), the text
// outputs (copy/email text, short text quote, combined text), totals unchanged, unticked =
// priced space and no owned row, and a saved-quote reload.
//
// Fake Firebase only; production is never contacted. Nothing here saves or persists: the save /
// persist functions are replaced with throwers first. SHOT_DIR (default scratch/owned1205)
// receives the family-quote PDFs, their page PNGs and the print-page PNGs to look at.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const SHOT_DIR = path.resolve(process.env.SHOT_DIR || 'scratch/owned1205');
fs.mkdirSync(SHOT_DIR, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, x) => {
  if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 1500) : '')); }
};
const c2 = (n) => Math.round(n * 100) / 100;

const G6 = '6_good|14995|2250', G10B = '10_better|8995|1350', LCRYPT = 'lawn_crypt|14000|2100';
const LOC = 'Block 12, Lot 4, Space 2';
const WANT = 'Space already owned: Garden 6 – Sunrise · ' + LOC;
const FH = [
  { label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
  { label: 'Transfer of Deceased to Funeral Home',       amount: 715,  taxable: false },
  { label: 'Casket: Wilbert Bronze',                     amount: 3200, taxable: true  },
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('dialog', (d) => d.dismiss());
await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);
await page.evaluate(() => {
  window.bwStampExport = function () {}; window.logQuoteHistory = function () {};
  ['persistSavedQuotes', 'saveCemQuote', 'saveFhQuote', 'saveCombQuote', 'saveQuote', 'cloudSaveCemQuote'].forEach((n) => {
    if (typeof window[n] === 'function') window[n] = function () { throw new Error('test must not save: ' + n); };
  });
});

// One cemetery quote from a clean form: a garden, the Standard Burial Arrangement, optional owned
// + location + qty.
async function quote(o) {
  return page.evaluate((o) => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null);
    resetCemQuote();
    $('cemClientName').value = 'Test Family';
    $('qGarden').value = o.garden || '';
    cemUpdate();
    if (o.qty) $('qGardenQty').value = String(o.qty);
    $('qSpaceLocation').value = o.loc || '';
    $('qSpaceOwned').checked = !!o.owned;
    if (o.second) $('q2ndRight').checked = true;
    $('qBurialArrange').checked = true;
    cemUpdate(); cemUpdate();
    return {
      owned: _cemOwnedSpace,
      lines: (_cemLines || []).map((l) => [l.label, Math.round(l.amount * 100) / 100, !!l.isSpace]),
      total: Math.round((_cemTotal || 0) * 100) / 100,
      net: _fqNetOf(_cemLines), tax: _fqTaxOf(_cemLines),
    };
  }, o);
}
const flat = (r) => JSON.stringify(r.lines);

console.log('\n1. The owned-space text');
{
  let r = await quote({ garden: G6, owned: true, loc: LOC });
  ok('Garden 6 (Good) owned, location typed: "' + WANT + '"', r.owned === WANT, r.owned);
  r = await quote({ garden: G6, owned: true, loc: '' });
  ok('no location: the garden alone', r.owned === 'Space already owned: Garden 6 – Sunrise', r.owned);
  r = await quote({ garden: G6, owned: true, loc: LOC, qty: 2 });
  ok('qty 2: "×2" after the garden, before the location', r.owned === 'Space already owned: Garden 6 – Sunrise ×2 · ' + LOC, r.owned);
  r = await quote({ garden: G10B, owned: true, loc: 'Row C' });
  ok('the "(Better/ECF)" price tier is dropped', r.owned === 'Space already owned: Garden 10 – Garden of Reflection · Row C', r.owned);
  r = await quote({ garden: LCRYPT, owned: true });
  ok('lawn crypt: no dash left over from the " — $14,000" price', r.owned === 'Space already owned: Garden 21 – Lawn Crypt', r.owned);
  r = await quote({ garden: G6, owned: false, loc: LOC });
  ok('unticked: no owned text', r.owned === '', r.owned);
  ok('unticked: the space is priced as before, with its location', r.lines.some((l) => l[0] === 'Garden 6 – Sunrise (Good) — ' + LOC && l[1] === 14995 && l[2]), r.lines);
  r = await quote({ garden: '', owned: true, loc: LOC });
  ok('no garden picked: no owned text even with the box ticked', r.owned === '', r.owned);
}

console.log('\n2. Lines and totals do not change');
{
  const owned = await quote({ garden: G6, owned: true, loc: LOC });
  ok('the owned text is not a quote line (contracts, vintage check and totals read _cemLines)', !/already owned/i.test(flat(owned)), owned.lines);
  ok('no space or ECF line is billed', !owned.lines.some((l) => l[2]), owned.lines);
  ok('services are still on the quote (vault, setting, recording, O&C)', owned.lines.length === 4, owned.lines);
  ok('total = net + tax, to the cent', c2(owned.net + owned.tax) === owned.total, owned);
  const m = await page.evaluate(() => {
    const md = bwCemQuoteModel(), sf = md.surfaces[0];
    const noOwn = _fqBuildModel({ typeLabel: 'Cemetery Quote', scopeLabel: 'WMP', clientName: 'T', notes: '', showPayment: true,
      surfaces: [{ kind: 'cem', name: 'Cemetery', tagline: 'WMP', lines: _cemLines, total: _cemTotal }] });
    return { sub: sf.subtotal, tax: sf.tax, total: sf.total, grand: md.grandTotal, cemBase: md.pay.cemBase,
             sub0: noOwn.surfaces[0].subtotal, grand0: noOwn.grandTotal, base0: noOwn.pay.cemBase,
             rowSum: sf.groups.reduce((a, g) => a + g.rows.reduce((b, x) => b + x.amount, 0), 0) };
  });
  ok('family quote subtotal, grand total and financing base match the model without the owned row',
    c2(m.sub) === c2(m.sub0) && c2(m.grand) === c2(m.grand0) && c2(m.cemBase) === c2(m.base0) && c2(m.grand) === owned.total, m);
  ok('printed rows still add up to the subtotal', c2(m.rowSum) === c2(m.sub), m);
}

console.log('\n3. Cemetery-only family quote: model, print page, PDF');
await page.evaluate(() => {
  window.__pdf = async (m) => {
    const texts = [];
    const orig = PDFLib.PDFPage.prototype.drawText;
    PDFLib.PDFPage.prototype.drawText = function (t) { texts.push(String(t)); return orig.apply(this, arguments); };
    let bytes;
    try { bytes = await _fqBuildPDFBytes(m); } finally { PDFLib.PDFPage.prototype.drawText = orig; }
    let b64 = '', u8 = new Uint8Array(bytes);
    for (let i = 0; i < u8.length; i += 0x8000) b64 += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { texts, joined: texts.join(' ').replace(/\s+/g, ' '), b64: btoa(b64) };
  };
});
const raster = (pdf) => {
  const py = 'import fitz,sys\nd=fitz.open(sys.argv[1])\nout=[]\nfor i in range(d.page_count):\n  p=sys.argv[2]+"-p"+str(i+1)+".png"; d[i].get_pixmap(dpi=110).save(p); out.append(p)\nprint("\\n".join(out))';
  try { return execFileSync('python', ['-c', py, pdf, pdf.replace(/\.pdf$/, '')]).toString().trim().split(/\r?\n/); }
  catch (e) { console.log('  (rasterize skipped: ' + e.message.split('\n')[0] + ')'); return []; }
};
// The print page as the family sees it: the real _fqRenderHTML document in its own tab.
async function shootHTML(html, file) {
  const p = await ctx.newPage();
  await p.setContent(html, { waitUntil: 'load' });
  await p.waitForTimeout(400);
  await p.screenshot({ path: file, fullPage: true });
  await p.close();
  return file;
}
{
  await quote({ garden: G6, owned: true, loc: LOC });
  const r = await page.evaluate(async () => {
    const md = bwCemQuoteModel(), g0 = md.surfaces[0].groups[0];
    const html = _fqRenderHTML(md);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const row = [...doc.querySelectorAll('.row')].find((x) => /already owned/.test(x.textContent));
    const p = await window.__pdf(md);
    const noOwn = _fqBuildModel(Object.assign({}, { typeLabel: md.typeLabel, scopeLabel: 'Washington Memorial Park', clientName: 'Test Family', notes: '', showPayment: true,
      surfaces: [{ kind: 'cem', name: 'Cemetery', tagline: 'Washington Memorial Park', lines: _cemLines, total: _cemTotal }] }));
    const p0 = await window.__pdf(noOwn);
    const money = (s) => (s.match(/\$[\d,]+\.\d{2}/g) || []).sort().join('|');
    return { kicker: g0.kicker, first: g0.rows[0], nRows: g0.rows.length,
             rowName: row ? row.querySelector('.row-n').textContent : null, rowAmt: row ? row.querySelector('.row-a').textContent : null,
             html, pdfHas: p.texts.some((t) => t === 'Space already owned: Garden 6 - Sunrise · Block 12, Lot 4, Space 2'),
             moneySame: money(p.joined) === money(p0.joined), b64: p.b64 };
  });
  ok('12/15: no family-quote row names the owned space', r.first.name !== WANT && !/already owned/i.test(r.html), r.first);
  ok('12/15: no unpriced (noPrice) row is left behind', !r.first.noPrice, r.first);
  ok('12/15: print page has no owned row', r.rowName === null, r.rowName);
  ok('12/15: print page has no empty amount cell for it', r.rowAmt === null, r.rowAmt);
  ok('12/15: PDF does not draw the owned row', !r.pdfHas);
  ok('PDF draws exactly the same money figures as without the row (no $0.00 added)', r.moneySame);
  const f = path.join(SHOT_DIR, 'family-quote-owned-single.pdf');
  fs.writeFileSync(f, Buffer.from(r.b64, 'base64'));
  const pngs = raster(f);
  const hp = await shootHTML(r.html, path.join(SHOT_DIR, 'print-owned-single.png'));
  console.log('  PDF: ' + f + (pngs.length ? '\n  PNG: ' + pngs.join('\n  PNG: ') : '') + '\n  PNG: ' + hp);

  // A Second Right on the owned space still bills and sits under the owned row.
  await quote({ garden: G6, owned: true, loc: LOC, second: true });
  const s = await page.evaluate(() => { const g0 = bwCemQuoteModel().surfaces[0].groups[0]; return { k: g0.kicker, rows: g0.rows.map((x) => [x.name, x.amount, !!x.noPrice]) }; });
  ok('owned + Second Right: the priced Second Right opens Cemetery Property, no owned row (12/15)',
    s.k === 'Cemetery Property' && /^Second Right – Garden 6/.test(s.rows[0][0]) && s.rows[0][1] > 0 && !s.rows.some((x) => x[2]), s);
  // Unticked: no owned row anywhere in the model.
  await quote({ garden: G6, owned: false, loc: LOC });
  const u = await page.evaluate(() => JSON.stringify(bwCemQuoteModel()));
  ok('unticked: the model has no owned row', !/already owned|noPrice/.test(u));
}

console.log('\n4. Combined quote');
{
  await quote({ garden: G6, owned: true, loc: LOC });
  const r = await page.evaluate(async (fh) => {
    _fhLines = fh; _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', '');
    _syncCombinedCemetery();
    _combFhLines = _fhLines.slice(); _combFhTotal = _fhTotal;
    const md = bwCombQuoteModel(), cs = md.surfaces.find((s) => s.kind === 'cem'), fs_ = md.surfaces.find((s) => s.kind === 'fh');
    const html = _fqRenderHTML(md);
    const p = await window.__pdf(md);
    return { owned: _combCemOwned, first: cs.groups[0].rows[0], k: cs.groups[0].kicker,
             fhOwned: JSON.stringify(fs_.groups).indexOf('already owned') > -1,
             cemTotal: cs.total, combCem: _combCemTotal, fhTotal: fs_.total, grand: md.grandTotal,
             html, pdfHas: p.texts.some((t) => /^Space already owned: Garden 6 - Sunrise/.test(t)), b64: p.b64,
             text: buildCombExportText(), shortText: bwQuoteText('comb') };
  }, FH);
  ok('combined pull carries the owned text', r.owned === WANT, r.owned);
  ok('12/15: combined cemetery section has no owned row', r.first.name !== WANT && !r.first.noPrice && !/already owned/i.test(r.html), r.first);
  ok('not on the funeral-home section', r.fhOwned === false);
  ok('combined totals unchanged (cemetery section = the pulled cemetery total)', c2(r.cemTotal) === c2(r.combCem) && c2(r.grand) === c2(r.cemTotal + r.fhTotal), r);
  ok('12/15: combined PDF does not draw the owned row', !r.pdfHas);
  ok('12/15: combined copy text does not name it', /CEMETERY SERVICES\n/.test(r.text) && r.text.indexOf(WANT) === -1, r.text.slice(0, 600));
  ok('12/15: combined short text quote does not name it', r.shortText.indexOf(WANT) === -1, r.shortText.slice(0, 400));
  const f = path.join(SHOT_DIR, 'family-quote-owned-combined.pdf');
  fs.writeFileSync(f, Buffer.from(r.b64, 'base64'));
  const pngs = raster(f);
  const hp = await shootHTML(r.html, path.join(SHOT_DIR, 'print-owned-combined.png'));
  console.log('  PDF: ' + f + (pngs.length ? '\n  PNG: ' + pngs.join('\n  PNG: ') : '') + '\n  PNG: ' + hp);
}

console.log('\n5. Text outputs and the compare sheet');
{
  await quote({ garden: G6, owned: true, loc: LOC });
  const r = await page.evaluate(() => {
    const exp = buildExportText(_cemLines, _cemTotal, 'Test Family', 'Cemetery Pre-Need Quote', [_cemOwnedSpace]);
    const short = bwQuoteText('cem');
    let cmp = null;
    const orig = _fqPrintCompare; _fqPrintCompare = function (m) { cmp = m; };
    try {
      const $ = (id) => document.getElementById(id);
      $('cmpB_garden').value = '8|6995|1050'; $('cmpB_spaceOwned').checked = true; $('cmpB_loc').value = 'Lot 9';
      printCompare();
    } finally { _fqPrintCompare = orig; }
    const a = cmp.options[0], b = cmp.options[1];
    return { exp, short, aFirst: a.groups[0].rows[0], aK: a.groups[0].kicker, aTotal: a.total, cemTotal: _cemTotal,
             bFirst: b.groups.length ? b.groups[0].rows[0] : null, bTotal: b.total };
  });
  ok('12/15: copy / email text does not name it', r.exp.indexOf(WANT) === -1 && !/already owned/i.test(r.exp), r.exp.slice(0, 500));
  ok('12/15: short text quote does not name it', r.short.indexOf(WANT) === -1, r.short.slice(0, 400));
  ok('12/15: compare Option A has no owned row', r.aFirst.name !== WANT && !r.aFirst.noPrice, r);
  ok('compare Option A total unchanged', c2(r.aTotal) === c2(r.cemTotal), [r.aTotal, r.cemTotal]);
  ok('12/15: compare Option B (owned Garden 8, Lot 9) has no owned row either', !r.bFirst || (!/already owned/i.test(r.bFirst.name) && !r.bFirst.noPrice), r.bFirst);
  await page.evaluate(() => { const $ = (id) => document.getElementById(id); $('cmpB_garden').value = ''; $('cmpB_spaceOwned').checked = false; $('cmpB_loc').value = ''; });
}

console.log('\n6. Saved-quote reload');
{
  await quote({ garden: G6, owned: true, loc: LOC });
  const r = await page.evaluate(() => {
    const s = JSON.parse(JSON.stringify(captureCemState()));
    resetCemQuote();
    const cleared = _cemOwnedSpace;
    _bwRestoreCemState(s);
    cemUpdate();
    const v = bwCompareQuoteVintage(s.lines, s.total, _cemLines, _cemTotal);
    const g0 = bwCemQuoteModel().surfaces[0].groups[0];
    return { cleared, owned: _cemOwnedSpace, first: g0.rows[0].name, missing: v.missing.length, changed: v.changed.length,
             same: Math.round(s.total * 100) === Math.round(_cemTotal * 100),
             savedHasOwned: JSON.stringify(s.lines).indexOf('already owned') > -1 };
  });
  ok('reset clears the owned text', r.cleared === '', r.cleared);
  ok('reload brings the owned text back for the staff builder; it stays off the family quote (12/15)', r.owned === WANT && r.first !== WANT, r);
  ok('reload: no vintage difference, same total', r.missing === 0 && r.changed === 0 && r.same, r);
  ok('the saved lines carry no owned row (saved records keep their shape)', r.savedHasOwned === false);
}

ok('no page errors', errs.length === 0, errs.slice(0, 5));
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
