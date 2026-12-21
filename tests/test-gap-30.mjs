// Gap #30: the Pierce County $15 option's staff wording "(Prepaid in Full Before 1/1/2026)" never
// prints on a family quote: the family line reads just the fee name, "Pierce County – Burial-
// Transit Permit Only", on the FH quote (print + PDF), the combined quote, the FH comparison and
// the copy / text outputs. The builder's line (which the contracts and saved quotes read) and the
// amount are unchanged. Fake Firebase only; nothing is saved.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(async () => {
  const out = {};
  const txt = h => new DOMParser().parseFromString(h, 'text/html').body.innerText.replace(/\s+/g, ' ');
  const pdfText = async m => {
    const proto = PDFLib.PDFPage.prototype, real = proto.drawText; let t = '';
    proto.drawText = function (s) { t += String(s) + ' '; return real.apply(this, arguments); };
    try { await _fqBuildPDFBytes(m); } finally { proto.drawText = real; }
    return t.replace(/\s+/g, ' ');
  };
  show('fh-quote', null);
  resetFHQuote(); resetCemQuote();
  el('fhClientName').value = 'ZZ Test Family';
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial');
  el('fhCountyFee').value = '15'; fhUpdate();
  out.line = (_fhLines.find(l => /Pierce/.test(l.label)) || {});
  const m = bwFhQuoteModel();
  out.rows = m.surfaces[0].groups.flatMap(g => g.rows).filter(x => /Pierce/.test(x.name)).map(x => [x.name, x.note, x.amount]);
  out.html = txt(_fqRenderHTML(m)); out.pdf = await pdfText(m);
  out.copy = buildExportText(bwFhShowLines(_fhLines), _fhTotal, 'ZZ', 'Funeral Home Quote');
  out.sms = bwQuoteText('fh');
  const cm = _fqCompareModel({ typeLabel: 'Funeral Home Option Comparison', scopeLabel: 'Funeral Home Services', clientName: 'ZZ', kind: 'fh', showPayment: false,
    options: [{ letter: 'A', label: 'A', lines: bwFhShowLines(_fhLines), total: _fhTotal }, { letter: 'B', label: 'B', lines: bwFhShowLines(_fhLines), total: _fhTotal }] });
  out.cmp = txt(_fqRenderCompareHTML(cm));
  pullFuneral();
  const c = bwCombQuoteModel();
  out.comb = txt(_fqRenderHTML(c)); out.combPdf = await pdfText(c);
  out.combCopy = buildCombExportText(); out.combSms = bwQuoteText('comb');
  return out;
});

const PRE = /Prepaid in Full/i;
const NAME = 'Pierce County – Burial-Transit Permit Only';
console.log('\n1. The builder line is unchanged (contracts and saved quotes read it)');
ok('the FH line keeps its full label and $15', PRE.test(r.line.label) && r.line.amount === 15, r.line);
console.log('\n2. Family outputs show just the fee name');
ok('family quote row = "' + NAME + '", $15, no sub-note', r.rows.length === 1 && r.rows[0][0] === NAME && !r.rows[0][1] && r.rows[0][2] === 15, r.rows);
ok('FH print page: no "Prepaid in Full"', !PRE.test(r.html) && r.html.includes(NAME), null);
ok('FH PDF: no "Prepaid in Full"', !PRE.test(r.pdf) && /Pierce County [\u2013-] Burial-Transit Permit Only/.test(r.pdf), r.pdf.slice(0, 600));
ok('FH copy text and text quote: no "Prepaid in Full"', !PRE.test(r.copy) && !PRE.test(r.sms) && r.copy.includes(NAME), [r.copy, r.sms]);
ok('FH comparison: no "Prepaid in Full"', !PRE.test(r.cmp), null);
ok('combined print + PDF: no "Prepaid in Full"', !PRE.test(r.comb) && !PRE.test(r.combPdf) && r.comb.includes(NAME), null);
ok('combined copy text and text quote: no "Prepaid in Full"', !PRE.test(r.combCopy) && !PRE.test(r.combSms), [r.combCopy, r.combSms]);
await done();
