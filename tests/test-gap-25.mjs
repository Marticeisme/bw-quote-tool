// Gap #25 (Martice 12/14 ruling, app fxt4): a funeral-home-only family quote names the funeral
// home, not the cemetery. The venue / prepared-by line on the FH quote and the FH comparison reads
// "Bonney Watson Funeral Home · Prepared by ..."; the FH copy text says so too. Cemetery-only and
// combined quotes keep "Washington Memorial Park". Fake Firebase only; nothing is saved.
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
  // Funeral home only
  show('fh-quote', null);
  resetFHQuote(); resetCemQuote();
  el('fhClientName').value = 'ZZ Test Family';
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '70'; fhInsCalc();
  let m = bwFhQuoteModel();
  out.fhVenue = m.venueLine;
  out.fhHtml = txt(_fqRenderHTML(m));
  out.fhPdf = await pdfText(m);
  out.fhCopy = buildExportText(bwFhShowLines(_fhLines), _fhTotal, 'ZZ Test Family', 'Funeral Home Quote');
  // FH comparison (Option B = the GPL items, as the panel builds it)
  const cm = _fqCompareModel({ typeLabel: 'Funeral Home Option Comparison', scopeLabel: 'Funeral Home Services', clientName: 'ZZ', kind: 'fh', showPayment: false,
    options: [{ letter: 'A', label: 'A', lines: bwFhShowLines(_fhLines), total: _fhTotal }, { letter: 'B', label: 'B', lines: bwFhShowLines(_fhLines), total: _fhTotal }] });
  out.fhCmpVenue = cm.venueLine;
  out.fhCmpHtml = txt(_fqRenderCompareHTML(cm));
  // Cemetery-only keeps the park
  show('cem-quote', null);
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ gap25 item'; row.querySelector('.cl-amt').value = '3000'; cemUpdate();
  out.cemVenue = bwCemQuoteModel().venueLine;
  const ccm = _fqCompareModel({ typeLabel: 'Cemetery Option Comparison', scopeLabel: 'Washington Memorial Park', clientName: 'ZZ', kind: 'cem', showPayment: true,
    options: [{ letter: 'A', label: 'A', lines: _cemLines, total: _cemTotal }, { letter: 'B', label: 'B', lines: _cemLines, total: _cemTotal }] });
  out.cemCmpVenue = ccm.venueLine;
  // Combined keeps the park
  pullCemetery(); pullFuneral();
  out.combVenue = bwCombQuoteModel().venueLine;
  out.who = bwCurrentAdvisor().name;
  return out;
});

const FH = 'Bonney Watson Funeral Home · Prepared by ' + r.who + ', Family Service Director';
const WMP = 'Washington Memorial Park · Prepared by ' + r.who + ', Family Service Director';
console.log('\n1. Funeral home only');
ok('FH quote venue line = "Bonney Watson Funeral Home · Prepared by ..."', r.fhVenue === FH, r.fhVenue);
ok('FH print page never names Washington Memorial Park', !/Washington Memorial Park/.test(r.fhHtml) && r.fhHtml.includes(FH), r.fhHtml.slice(0, 300));
ok('FH PDF never names Washington Memorial Park', !/Washington Memorial Park/.test(r.fhPdf) && r.fhPdf.includes('Bonney Watson Funeral Home'), r.fhPdf.slice(0, 300));
ok('FH copy text header names the funeral home, not the park', !/Washington Memorial Park/.test(r.fhCopy) && /^BONNEY WATSON FUNERAL HOME/.test(r.fhCopy), r.fhCopy.slice(0, 80));
ok('FH comparison venue line names the funeral home', r.fhCmpVenue === FH, r.fhCmpVenue);
ok('FH comparison sheet never names Washington Memorial Park', !/Washington Memorial Park/.test(r.fhCmpHtml), r.fhCmpHtml.slice(0, 300));
console.log('\n2. Cemetery and combined keep the park');
ok('cemetery quote venue line unchanged', r.cemVenue === WMP, r.cemVenue);
ok('cemetery comparison venue line unchanged', r.cemCmpVenue === WMP, r.cemCmpVenue);
ok('combined quote venue line unchanged', r.combVenue === WMP, r.combVenue);
await done();
