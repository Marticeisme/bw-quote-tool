// Gap #28 (app bughunt94fh L4 / r95m fx95d, 12/01 Q2): on the funeral-home-only family quote,
// "Total paid" includes the down payment (as the combined page always has), and page 2 says what
// is due at signing, in the combined page's approved words: "Due at signing: the $X down payment
// and the first payment." Two people: "Due at signing: the down payment ($X and $Y) and the first
// payments." No down: "The first payment is due at signing." Monthly figures are unchanged.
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
  show('fh-quote', null);
  resetFHQuote(); resetCemQuote();
  el('fhClientName').value = 'ZZ Test Family';
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '70'; el('fhInsDown').value = '1000'; fhInsCalc();
  let m = bwFhQuoteModel();
  out.total = _fhTotal;
  out.plans = m.maxima.plans.map(p => ({ name: p.name, monthly: p.monthly, months: p.months, once: p.oneTime, totalPaid: p.totalPaid }));
  out.down = m.maxima.down;
  out.html = txt(_fqRenderHTML(m)); out.pdf = await pdfText(m);
  // The same quote on the combined page: its Total paid figures
  pullFuneral();
  const cm = bwCombQuoteModel();
  out.combPlans = cm.pay.v2.m.fh.plans.map(p => ({ name: p.name, each: p.each, totalPaid: p.totalPaid }));
  out.combText = txt(_fqRenderHTML(cm));
  // No down payment
  el('fhInsDown').value = ''; fhInsCalc();
  m = bwFhQuoteModel();
  out.noDown = { plans: m.maxima.plans.map(p => ({ monthly: p.monthly, months: p.months, once: p.oneTime, totalPaid: p.totalPaid })), html: txt(_fqRenderHTML(m)), pdf: await pdfText(m) };
  // Two people, each with a down payment
  el('fhPersonQty').value = '2'; fhUpdate();
  el('fhInsAge').value = '72'; el('fhInsAge2').value = '60'; el('fhInsDown').value = '600'; el('fhInsDown2').value = '800'; fhInsCalc();
  m = bwFhQuoteModel();
  out.two = { persons: m.maxima.persons.map(p => ({ down: p.down, plans: (p.plans || []).map(x => ({ monthly: x.monthly, months: x.months, once: x.oneTime, totalPaid: x.totalPaid })) })),
              html: txt(_fqRenderHTML(m)), pdf: await pdfText(m) };
  return out;
});

const R = n => Math.round(n * 100) / 100;
const money = n => '$' + R(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
console.log('\n1. One person, $1,000 down');
ok('the down payment is $1,000', r.down === 1000, r.down);
ok('each plan: Total paid = down + monthly x months (Single Pay = the whole total)',
  r.plans.every(p => p.once ? R(p.totalPaid) === R(r.total) : R(p.totalPaid) === R(1000 + p.monthly * p.months)), r.plans);
ok('the FH-only Total paid matches the combined page for every plan',
  r.plans.every(p => { const c = r.combPlans.find(x => x.name === p.name); return c && Math.abs(c.totalPaid - p.totalPaid) <= 0.02; }), [r.plans, r.combPlans]);
const SIGN = 'Due at signing: the $1,000.00 down payment and the first payment. Total paid includes the down payment.';
ok('print page 2 says what is due at signing', r.html.includes(SIGN), r.html.slice(r.html.indexOf('Payment Plans'), r.html.indexOf('Payment Plans') + 900));
ok('PDF page 2 says the same', r.pdf.includes(SIGN), r.pdf.slice(r.pdf.indexOf('Payment Plans'), r.pdf.indexOf('Payment Plans') + 900));
ok('the card column reads "Total paid"', /Total paid/i.test(r.html) && /T\s*O\s*T\s*A\s*L\s+P\s*A\s*I\s*D/i.test(r.pdf), null);
ok('the combined page keeps its own wording', r.combText.includes('Due at signing: the $1,000.00 down payment and the first payment. Total paid includes the down payment.'), null);
console.log('\n2. No down payment');
ok('Total paid = monthly x months (nothing added)', r.noDown.plans.every(p => p.once || R(p.totalPaid) === R(p.monthly * p.months)), r.noDown.plans);
ok('print and PDF: "The first payment is due at signing."', r.noDown.html.includes('The first payment is due at signing.') && r.noDown.pdf.includes('The first payment is due at signing.'), null);
ok('no "Due at signing: the" sentence without a down payment', !r.noDown.html.includes('Due at signing: the'), null);
console.log('\n3. Two people, $600 and $800 down');
ok('each person: Total paid includes that person\'s down',
  r.two.persons.every(p => p.plans.length && p.plans.every(x => x.once || R(x.totalPaid) === R(p.down + x.monthly * x.months))), r.two.persons);
const SIGN2 = 'Due at signing: the down payment ($600.00 and $800.00) and the first payments. Total paid includes the down payment.';
ok('print and PDF: the two-person sentence', r.two.html.includes(SIGN2) && r.two.pdf.includes(SIGN2), [r.two.html.slice(-900)]);
await done();
