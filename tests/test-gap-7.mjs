// Gap #7 (app B1): a negative or non-numeric FH (WA Maxima) down payment is figured as $0 with a
// staff message, so plans are never figured on more than the total, on screen or on the printed
// family quote. Down at or over the total never produces nonsense. The cemetery financing down
// payment gets the same treatment on screen (its print already dropped a bad plan).
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const printedText = () => {
    const m = bwFhQuoteModel();
    return new DOMParser().parseFromString(_fqRenderHTML(m), 'text/html').body.innerText;
  };
  show('fh-quote', null);
  resetFHQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  out.total = _fhTotal;
  el('fhInsAge').value = '72';

  el('fhInsDown').value = '-1000'; fhInsCalc();
  out.negScreen = el('fhInsTable').innerText;
  out.negMaxima = bwFhQuoteModel().maxima;
  out.negPrinted = printedText();
  out.negDirect = _fqMaximaPlans(72, -1000, _fhTotal);

  el('fhInsDown').value = '0'; fhInsCalc();
  out.zeroMaxima = bwFhQuoteModel().maxima;
  out.zeroScreen = el('fhInsTable').innerText;

  el('fhInsDown').value = String(Math.ceil(_fhTotal) + 500); fhInsCalc();
  out.overScreen = el('fhInsTable').innerText;
  out.overMaxima = bwFhQuoteModel().maxima;
  out.overPrinted = printedText();

  // Combined panel model reads the same down payment
  el('fhInsDown').value = '-1000';
  out.combNegDown = typeof _fhMaximaDown === 'function' ? _fhMaximaDown() : (parseFloat(el('fhInsDown').value) || 0);

  // Cemetery financing
  show('cem-quote', null);
  resetCemQuote();
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ gap7 item'; row.querySelector('.cl-amt').value = '5000'; cemUpdate();
  out.cemTotal = _cemTotal;
  el('finDownAmt').value = '-100'; cemFinUpdate();
  out.cemNeg = el('finTable').innerText;
  el('finDownAmt').value = String(Math.ceil(_cemTotal) + 100); cemFinUpdate();
  out.cemOver = el('finTable').innerText;
  el('finDownAmt').value = '1000'; cemFinUpdate();
  out.cemOk = el('finTable').innerText;
  resetCemQuote(); resetFHQuote();
  return out;
});

const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const single = m => m && m.plans.find(p => p.oneTime);
ok('negative down: staff message on the Maxima card', /can't be negative/i.test(r.negScreen), r.negScreen);
ok('negative down: plans figured on the total, not total + 1,000', r.negMaxima && r.negMaxima.net === r.total && single(r.negMaxima).monthly === r.total, r.negMaxima);
ok('negative down: same plans as $0 down', JSON.stringify(r.negMaxima) === JSON.stringify(r.zeroMaxima));
ok('negative down: down shown as 0, never negative', r.negMaxima && r.negMaxima.down === 0, r.negMaxima && r.negMaxima.down);
ok('_fqMaximaPlans itself refuses a negative down', r.negDirect && r.negDirect.net === r.total, r.negDirect);
ok('printed family quote: Single Pay is the total', r.negPrinted.includes(money(r.total)) && !r.negPrinted.includes(money(r.total + 1000)), money(r.total));
// Page 2 only (page 1's band now says "Monthly from ... see Payment Options", gap #20, 12/21).
const payPart = t => { const i = t.lastIndexOf('Options for paying over time'); return i < 0 ? '' : t.slice(i); };
ok('printed family quote: payment page has no negative money', payPart(r.negPrinted) !== '' && !/-\$/.test(payPart(r.negPrinted)), payPart(r.negPrinted).slice(0, 200));
ok('printed family quote: no staff message', !/can't be negative/i.test(r.negPrinted));
ok('$0 down: no staff message', !/can't be negative/i.test(r.zeroScreen));
ok('down over the total: "covers the full plan cost", no plans', /covers the full plan cost/i.test(r.overScreen) && r.overMaxima === null, r.overScreen);
ok('down over the total: printed quote has no plan table and no negative payment money', !/Payment Plans/.test(r.overPrinted) && !/-\$/.test(payPart(r.overPrinted)));
ok('combined model reads the same refused down ($0)', r.combNegDown === 0, r.combNegDown);
ok('cemetery: negative down gets a message', /can't be negative/i.test(r.cemNeg), r.cemNeg);
ok('cemetery: down over the total says nothing to finance, no tier table', /Nothing to finance/i.test(r.cemOver) && !/months/i.test(r.cemOver) && !/-\$/.test(r.cemOver), r.cemOver);
ok('cemetery: a normal down still shows the tier table', /months/i.test(r.cemOk) && /Balance/i.test(r.cemOk), r.cemOk.slice(0, 120));
await done();
