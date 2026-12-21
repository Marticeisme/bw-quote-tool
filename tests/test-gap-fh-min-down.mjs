// FH WA Maxima down payment: $500 or more, or $0 (guide p69). Only the combined panel enforced it;
// the FH builder card and the FH family PDF figured a $300 down. Now the FH builder shows the
// combined panel's own message and figures $0 down, on screen and on the PDF.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  show('fh-quote', null);
  resetFHQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '72';
  el('fhInsDown').value = '0'; fhInsCalc();
  out.zero = { screen: el('fhInsTable').innerText, mx: bwFhQuoteModel().maxima };
  el('fhInsDown').value = '300'; fhInsCalc();
  out.under = { screen: el('fhInsTable').innerText, mx: bwFhQuoteModel().maxima };
  out.underPrinted = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;
  pullFuneral(); out.combMsg = (combPayModelFromScreen().fh || { errors: [] }).errors; resetCombQuote(); show('fh-quote', null);
  el('fhInsDown').value = '500'; fhInsCalc();
  out.ok500 = { screen: el('fhInsTable').innerText, mx: bwFhQuoteModel().maxima };
  out.total = _fhTotal;
  resetFHQuote();
  return out;
});

const MSG = 'Funeral home down payment is at least $500, or $0.';
ok('$300 down: the combined panel\'s message on the FH card', r.under.screen.includes(MSG), r.under.screen.slice(0, 200));
ok('$300 down: same message as the combined panel', r.combMsg.includes(MSG), r.combMsg);
ok('$300 down: figured with $0 down on screen (benefit = total, no Down shown)', !/Down:/.test(r.under.screen));
ok('$300 down: FH PDF plans = the $0 down plans', JSON.stringify(r.under.mx) === JSON.stringify(r.zero.mx), [r.under.mx && r.under.mx.down]);
ok('$300 down: message never on the family quote', !r.underPrinted.includes(MSG));
ok('$0 down: no message', !r.zero.screen.includes(MSG));
ok('$500 down: accepted, no message, plans on total - 500', !r.ok500.screen.includes(MSG) && r.ok500.mx.down === 500 && Math.abs(r.ok500.mx.net - (r.total - 500)) < 0.005, r.ok500.mx && [r.ok500.mx.down, r.ok500.mx.net]);
await done();
