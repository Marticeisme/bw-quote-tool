// Gap #31 (guide p25/p103, app r67, r89m): (a) the combined family quote prints the quote notes
// like the single-side quotes do (cemetery and funeral home notes, once each); (b) a quote with no
// family name prints no "Your Family" and no "Prepared with care for" line (app r67), on the
// cemetery, funeral home and combined quotes, their payment pages and the comparisons; (c) a $0
// line that is a real included item prints "No charge" instead of being dropped. The website's
// one such line is the Scattering Service Fee in the scattering gardens (included with the space).
// Money is unchanged. Fake Firebase only; nothing is saved.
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
  const both = async m => ({ html: txt(_fqRenderHTML(m)), pdf: await pdfText(m) });
  // (a) Combined notes
  show('cem-quote', null);
  resetCemQuote(); resetFHQuote(); resetCombQuote();
  el('cemClientName').value = 'ZZ Test Family';
  el('qGarden').value = '6_good|14995|2250'; el('qBurialArrange').checked = true; cemUpdate(); cemUpdate();
  el('cemQuoteNotes').value = 'ZZ cemetery note: space held until Friday.';
  show('fh-quote', null);
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '70'; fhInsCalc();
  el('fhQuoteNotes').value = 'ZZ funeral note: casket to be confirmed.';
  pullCemetery(); pullFuneral();
  let c = bwCombQuoteModel();
  out.combArr = c.arrangements;
  out.comb = await both(c);
  out.cemArr = bwCemQuoteModel().arrangements;
  el('fhQuoteNotes').value = el('cemQuoteNotes').value;   // the same note typed on both sides
  out.combSame = bwCombQuoteModel().arrangements;
  el('cemQuoteNotes').value = ''; el('fhQuoteNotes').value = '';
  out.combNone = bwCombQuoteModel().arrangements;

  // (b) No family name
  el('cemClientName').value = ''; el('fhClientName').value = '';
  out.noName = { cem: await both(bwCemQuoteModel()), fh: await both(bwFhQuoteModel()), comb: await both(bwCombQuoteModel()) };
  out.noNamePage2 = { cem: bwCemQuoteModel().hasPage2, fh: bwFhQuoteModel().hasPage2, comb: bwCombQuoteModel().hasPage2 };
  const cmp = _fqCompareModel({ typeLabel: 'Cemetery Option Comparison', scopeLabel: 'Washington Memorial Park', clientName: '', kind: 'cem', showPayment: true,
    options: [{ letter: 'A', label: 'A', lines: _cemLines, total: _cemTotal }, { letter: 'B', label: 'B', lines: _cemLines, total: _cemTotal }] });
  out.noNameCmp = txt(_fqRenderCompareHTML(cmp));
  el('cemClientName').value = 'ZZ Test Family';
  out.named = await both(bwCemQuoteModel());

  // (c) Scattering garden: the $0 Scattering Service Fee prints "No charge"
  show('cem-quote', null);
  resetCemQuote();
  el('cemClientName').value = 'ZZ Test Family';
  el('qGarden').value = 'scatter_rose|545|85'; cemUpdate(); cemUpdate();
  out.scatLine = (_cemLines.find(l => /Scattering Service Fee/.test(l.label)) || null);
  out.scatTotal = _cemTotal; out.scatNet = _fqNetOf(_cemLines);
  const sm = bwCemQuoteModel();
  out.scatRows = sm.surfaces[0].groups.flatMap(g => g.rows).map(x => [x.name, x.amount, !!x.noCharge]);
  out.scatSub = sm.surfaces[0].subtotal; out.scatGrand = sm.grandTotal;
  out.scat = await both(sm);
  out.scatCopy = buildExportText(_cemLines, _cemTotal, 'ZZ', 'Cemetery Pre-Need Quote', [], null);
  out.scatSms = bwQuoteText('cem');
  pullCemetery();
  out.scatComb = await both(bwCombQuoteModel());
  return out;
});

console.log('\n1. Combined quote notes');
ok('combined "Your arrangements" carries both notes', r.combArr.includes('ZZ cemetery note: space held until Friday.') && r.combArr.includes('ZZ funeral note: casket to be confirmed.'), r.combArr);
ok('combined print and PDF show the notes', r.comb.html.includes('ZZ cemetery note') && r.comb.html.includes('ZZ funeral note') && r.comb.pdf.includes('ZZ cemetery note') && r.comb.pdf.includes('ZZ funeral note'), null);
ok('the same note on both sides prints once', (r.combSame.match(/ZZ cemetery note/g) || []).length === 1, r.combSame);
ok('no notes: the standard combined sentence', /Cemetery arrangements at Washington Memorial Park, together with complete funeral home services\./.test(r.combNone), r.combNone);
ok('cemetery-only quote still uses its note (unchanged)', r.cemArr === 'ZZ cemetery note: space held until Friday.', r.cemArr);
console.log('\n2. No family name');
for (const k of ['cem', 'fh', 'comb']) {
  ok(k + ': no "Your Family" on the print page or the PDF', !/Your Family(?! Service)/i.test(r.noName[k].html) && !/Your Family(?! Service)/i.test(r.noName[k].pdf), [r.noName[k].html.slice(0, 200)]);
  ok(k + ': no "Prepared with care for" line either', !/Prepared with care for/.test(r.noName[k].html) && !/P R E P A R E D|Prepared with care for/.test(r.noName[k].pdf), null);
}
ok('the payment pages were part of the check', r.noNamePage2.cem && r.noNamePage2.fh && r.noNamePage2.comb, r.noNamePage2);
ok('comparison: no "Your Family" and no "Prepared with care for"', !/Your Family(?! Service)|Prepared with care for/i.test(r.noNameCmp), r.noNameCmp.slice(0, 200));
ok('with a name: "Prepared with care for" + the name, as before', /Prepared with care for\s*ZZ Test Family/i.test(r.named.html) && r.named.pdf.includes('ZZ Test Family') && /For ZZ Test Family/.test(r.named.html), null);
console.log('\n3. "No charge" for the included Scattering Service Fee');
ok('the builder line is $0 (unchanged)', r.scatLine && r.scatLine.amount === 0, r.scatLine);
ok('the family quote has a "Scattering Service Fee" row marked No charge', r.scatRows.some(x => x[0] === 'Scattering Service Fee' && x[1] === 0 && x[2]), r.scatRows);
ok('print page: "Scattering Service Fee No charge"', /Scattering Service Fee\s*No charge/.test(r.scat.html), r.scat.html.slice(0, 900));
ok('PDF: "Scattering Service Fee" and "No charge"', r.scat.pdf.includes('Scattering Service Fee') && r.scat.pdf.includes('No charge'), null);
ok('subtotal and total unchanged', Math.round(r.scatSub * 100) === Math.round(r.scatNet * 100) && Math.round(r.scatGrand * 100) === Math.round(r.scatTotal * 100), [r.scatSub, r.scatNet, r.scatGrand, r.scatTotal]);
ok('copy text and text quote say "No charge"', /Scattering Service Fee\s+No charge/.test(r.scatCopy) && /Scattering Service Fee: No charge/.test(r.scatSms), [r.scatCopy, r.scatSms]);
ok('combined print + PDF too', /Scattering Service Fee\s*No charge/.test(r.scatComb.html) && r.scatComb.pdf.includes('No charge'), null);
await done();
