// Gap #26 (Martice 12/15 BINDING, app fx95c): owned items stay off family quotes. With "Space
// already owned" ticked, the space is not billed (unchanged) and now no "Space already owned: ..."
// row prints anywhere the family sees it: the cemetery family quote (print + PDF), the combined
// quote, the A/B comparison, the copy / email text, the short text quote and the combined text.
// Money is unchanged. The staff screen keeps the hint (_cemOwnedSpace is still built).
// Fake Firebase only; nothing is saved.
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
  const rows = m => m.surfaces.flatMap(s => s.groups.flatMap(g => g.rows.map(x => x.name)));
  show('cem-quote', null);
  resetCemQuote(); resetFHQuote();
  el('cemClientName').value = 'ZZ Test Family';
  el('qGarden').value = '6_good|14995|2250'; cemUpdate();
  el('qSpaceLocation').value = 'Block 12, Lot 4, Space 2';
  el('qSpaceOwned').checked = true;
  el('qBurialArrange').checked = true;
  cemUpdate(); cemUpdate();
  out.ownedText = _cemOwnedSpace;
  out.total = _cemTotal; out.net = _fqNetOf(_cemLines); out.tax = _fqTaxOf(_cemLines);
  const m = bwCemQuoteModel();
  out.cemRows = rows(m);
  out.cemGrand = m.grandTotal; out.cemSub = m.surfaces[0].subtotal;
  out.cemHtml = txt(_fqRenderHTML(m));
  out.cemPdf = await pdfText(m);
  out.copy = buildExportText(_cemLines, _cemTotal, 'ZZ', 'Cemetery Pre-Need Quote', [_cemOwnedSpace], _cemCredit);
  out.sms = bwQuoteText('cem');
  // A/B comparison, both columns carrying the owned text as printCompare passes it
  const cm = _fqCompareModel({ typeLabel: 'Cemetery Option Comparison', scopeLabel: 'Washington Memorial Park', clientName: 'ZZ', kind: 'cem', showPayment: true,
    options: [{ letter: 'A', label: 'A', lines: _cemLines, total: _cemTotal, owned: [_cemOwnedSpace] },
              { letter: 'B', label: 'B', lines: _cemLines, total: _cemTotal, owned: [_cemOwnedSpace] }] });
  out.cmpRows = cm.options.flatMap(o => o.groups.flatMap(g => g.rows.map(x => x.name)));
  out.cmpHtml = txt(_fqRenderCompareHTML(cm));
  out.cmpTotals = cm.options.map(o => o.total);
  // Combined
  pullCemetery();
  out.combOwned = _combCemOwned;
  const c = bwCombQuoteModel();
  out.combRows = rows(c); out.combGrand = c.grandTotal;
  out.combHtml = txt(_fqRenderHTML(c));
  out.combPdf = await pdfText(c);
  out.combCopy = buildCombExportText();
  out.combSms = bwQuoteText('comb');
  return out;
});

const R = n => Math.round(n * 100) / 100;
const OWN = /already owned/i;
console.log('\n1. The staff-side owned text is still built (the builder hint), money unchanged');
ok('_cemOwnedSpace still names the space', OWN.test(r.ownedText), r.ownedText);
ok('total = net + tax to the cent', R(r.net + r.tax) === R(r.total), r);
console.log('\n2. Cemetery family quote');
ok('no owned row in the model', !r.cemRows.some(n => OWN.test(n)), r.cemRows);
ok('grand total and subtotal unchanged', R(r.cemGrand) === R(r.total) && R(r.cemSub) === R(r.net), [r.cemGrand, r.cemSub, r.total, r.net]);
ok('print page has no owned row', !OWN.test(r.cemHtml), r.cemHtml.slice(0, 400));
ok('PDF has no owned row', !OWN.test(r.cemPdf), r.cemPdf.slice(0, 400));
console.log('\n3. Text outputs');
ok('copy / email text has no owned line', !OWN.test(r.copy), r.copy);
ok('short text quote has no owned line', !OWN.test(r.sms), r.sms);
console.log('\n4. Comparison and combined');
ok('A/B comparison: no owned row in either column', !r.cmpRows.some(n => OWN.test(n)) && !OWN.test(r.cmpHtml), r.cmpRows);
ok('A/B totals unchanged', r.cmpTotals.every(t => R(t) === R(r.total)), r.cmpTotals);
ok('combined still carries the owned text for the staff side', OWN.test(r.combOwned), r.combOwned);
ok('combined family quote: no owned row', !r.combRows.some(n => OWN.test(n)) && !OWN.test(r.combHtml) && !OWN.test(r.combPdf), r.combRows);
ok('combined grand total unchanged', R(r.combGrand) === R(r.total), [r.combGrand, r.total]);
ok('combined copy text and text quote: no owned line', !OWN.test(r.combCopy) && !OWN.test(r.combSms), [r.combCopy, r.combSms]);
await done();
