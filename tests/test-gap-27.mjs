// Gap #27 (Martice 12/12 BINDING, app r74 / fx95c F2): no beige / tan callout boxes on any family
// output. The page-2 disclaimer, the chosen-plan strip, the special-offer banner, card and table
// header strips, picked rows and the comparison column headers lose their tan fill (#F3EEE4,
// #FDF1EC); notes and disclaimers are plain small text. Checked on every family output: cemetery,
// funeral home, combined, the A/B comparisons and at-need, in both the print HTML and the PDF
// (every drawRectangle fill is recorded). Fake Firebase only; nothing is saved.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(async () => {
  const out = {};
  const TAN = [[0xF3, 0xEE, 0xE4], [0xFD, 0xF1, 0xEC]];
  const isTan = c => !!c && c.type === 'RGB' && TAN.some(t => Math.abs(c.red * 255 - t[0]) < 1.5 && Math.abs(c.green * 255 - t[1]) < 1.5 && Math.abs(c.blue * 255 - t[2]) < 1.5);
  const tanHtml = h => (h.match(/#F3EEE4|#FDF1EC|rgb\(\s*243,\s*238,\s*228\)|rgb\(\s*253,\s*241,\s*236\)/gi) || []).length;
  const pdfFills = async m => {
    const proto = PDFLib.PDFPage.prototype, real = proto.drawRectangle; let n = 0, all = 0;
    proto.drawRectangle = function (o) { all++; if (o && isTan(o.color)) n++; return real.apply(this, arguments); };
    try { await _fqBuildPDFBytes(m); } finally { proto.drawRectangle = real; }
    return { tan: n, rects: all };
  };
  const check = async (key, m) => { out[key] = { html: tanHtml(_fqRenderHTML(m)), pdf: await pdfFills(m), page2: !!m.hasPage2, v2: !!(m.pay && m.pay.v2) }; };

  // Cemetery pre-need with a typed plan (the "Your plan" card) + the tier cards + disclaimer
  show('cem-quote', null);
  resetCemQuote(); resetFHQuote();
  el('cemClientName').value = 'ZZ Test Family';
  el('qGarden').value = '6_good|14995|2250'; el('qBurialArrange').checked = true; cemUpdate(); cemUpdate();
  el('finDownAmt').value = '3000'; el('finTermMonths').value = '36';
  await check('cem', bwCemQuoteModel());
  out.cemPlan = !!bwCemQuoteModel().pay.cemPlan;
  // Funeral home pre-need with Maxima plans + disclaimer
  show('fh-quote', null);
  el('fhClientName').value = 'ZZ Test Family';
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '70'; fhInsCalc();
  fhMaximaPick(1, '5 Pay');
  await check('fh', bwFhQuoteModel());
  // Combined: chosen plans strip, special banner, picked rows, table headers, disclaimer
  pullCemetery(); pullFuneral();
  combPaySet('down', '0.1'); combPaySet('months', 60);
  const cm = bwCombQuoteModel();
  out.combHas = { chosen: !!cm.pay.v2.m.chosen, banner: !!(cm.pay.v2.m.cem && cm.pay.v2.m.cem.banner) };
  await check('comb', cm);
  // Comparisons (print only: they have no PDF builder of their own)
  const cmpC = _fqCompareModel({ typeLabel: 'Cemetery Option Comparison', scopeLabel: 'Washington Memorial Park', clientName: 'ZZ', kind: 'cem', showPayment: true,
    options: [{ letter: 'A', label: 'A', lines: _cemLines, total: _cemTotal }, { letter: 'B', label: 'B', lines: _cemLines, total: _cemTotal }] });
  const cmpF = _fqCompareModel({ typeLabel: 'Funeral Home Option Comparison', scopeLabel: 'Funeral Home Services', clientName: 'ZZ', kind: 'fh', showPayment: false,
    options: [{ letter: 'A', label: 'A', lines: bwFhShowLines(_fhLines), total: _fhTotal }, { letter: 'B', label: 'B', lines: bwFhShowLines(_fhLines), total: _fhTotal }] });
  out.cmp = { cem: tanHtml(_fqRenderCompareHTML(cmpC)), fh: tanHtml(_fqRenderCompareHTML(cmpF)) };
  // Combined legacy page (budget grid with its "closest" row), still reachable through _fqBuildModel
  const leg = _fqBuildModel({ typeLabel: 'Combined Family Quote', scopeLabel: 'Cemetery & Funeral Home', clientName: 'ZZ', notes: '', showPayment: true,
    maxima: _fhMaximaForPdf(_combFhTotal), combBudget: 600,
    surfaces: [{ kind: 'cem', name: 'Cemetery', tagline: 'Washington Memorial Park', lines: _combCemLines, total: _combCemTotal },
               { kind: 'fh', name: 'Funeral Home', tagline: 'Services & merchandise', lines: _combFhLines, total: _combFhTotal }] });
  out.legBudget = leg.pay.combBudget;
  await check('legacy', leg);
  // At need: page 1 only
  el('cemTypeAN').checked = true; cemQuoteTypeChange(); cemUpdate();
  await check('cemAN', bwCemQuoteModel());
  el('fhTypeAN').checked = true; fhQuoteTypeChange(); fhUpdate();
  await check('fhAN', bwFhQuoteModel());
  out.css = tanHtml(_fqSheetCSS());
  return out;
});

console.log('\n1. Stylesheet');
ok('the family-quote stylesheet has no tan fill', r.css === 0, r.css);
console.log('\n2. Every family output: print HTML and PDF');
for (const k of ['cem', 'fh', 'comb', 'legacy', 'cemAN', 'fhAN']) {
  ok(k + ': print page has no tan fill', r[k].html === 0, r[k]);
  ok(k + ': PDF draws no tan rectangle (' + r[k].pdf.rects + ' rectangles drawn)', r[k].pdf.tan === 0 && r[k].pdf.rects > 0, r[k]);
}
ok('the cemetery case has its typed-plan card and page 2', r.cemPlan && r.cem.page2, r);
ok('the combined case has a chosen-plans strip and the special banner on page 2', r.combHas.chosen && r.combHas.banner && r.comb.v2, r.combHas);
ok('the legacy combined case has its budget grid', r.legBudget > 0 && r.legacy.page2, r.legBudget);
ok('cemetery comparison: no tan column header', r.cmp.cem === 0, r.cmp);
ok('funeral home comparison: no tan column header', r.cmp.fh === 0, r.cmp);
await done();
