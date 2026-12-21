// FSD wording (Martice 12/08, limit 12/14): family outputs name the staff role "Family Service
// Director", never "funeral director". The combined payment page's funeral home note said "ask
// your funeral director": it now says "ask your Family Service Director". Funeral home SERVICE
// lines ("Basic Services of Funeral Director & Staff", "Meeting with a Funeral Director") keep their
// wording. Fake Firebase only; nothing is saved.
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
  show('cem-quote', null);
  resetCemQuote(); resetFHQuote(); resetCombQuote();
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ fsd item'; row.querySelector('.cl-amt').value = '6000'; cemUpdate();
  show('fh-quote', null);
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '70'; fhInsCalc();
  pullCemetery(); pullFuneral();
  const cm = bwCombQuoteModel();
  out.const = COMB_FH_GUARANTEE;
  out.html = txt(_fqRenderHTML(cm)); out.pdf = await pdfText(cm);
  out.fhHtml = txt(_fqRenderHTML(bwFhQuoteModel()));
  return out;
});

const staffFD = s => (s.match(/[^.]*funeral director[^.]*/gi) || []).filter(x => !/Services of Funeral Director|Meeting with a Funeral Director|Time with a funeral director|funeral director time/i.test(x));
ok('the guarantee note says "ask your Family Service Director"', /ask your Family Service Director for more details/.test(r.const) && !/funeral director/i.test(r.const), r.const);
ok('combined print page: no staff "funeral director"', staffFD(r.html).length === 0 && /ask your Family Service Director/.test(r.html), staffFD(r.html));
ok('combined PDF: no staff "funeral director"', staffFD(r.pdf).length === 0 && /ask your Family Service Director/.test(r.pdf), staffFD(r.pdf));
ok('FH quote: no staff "funeral director"', staffFD(r.fhHtml).length === 0, staffFD(r.fhHtml));
ok('service lines keep "Funeral Director" (12/14 limit)', /Basic Services of Funeral Director/i.test(r.html), null);
await done();
