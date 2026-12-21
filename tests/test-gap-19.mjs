// Gap #19 (Martice 12/18: "WA Maxima always has to be on per person"; app fx95k): a two-person
// pre-need funeral home quote is two policies. Person 1 is figured on half the FH total (to the
// cent), person 2 on the rest, each at their own age with their own down payment. Every Maxima
// display uses that: the FH builder card, the FH family PDF (print page and pdf-lib download),
// "Monthly from", and the Combined panel / Together figures. One-person quotes are unchanged.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(async () => {
  const out = {};
  const R2 = n => Math.round(n * 100 + 1e-6) / 100;
  const plansAt = (age, base, down) => {           // independent recomputation, same rates table
    const rates = getMaximaRates(age), net = base - (down || 0), res = {};
    WA_MAXIMA_PLANS.forEach((p, i) => { if (rates[i] === null || age > p.maxAge) return;
      res[p.name] = p.months === 1 ? R2(net) : Math.round(net * rates[i] * 100) / 100; });
    return res;
  };
  const pdfText = async m => {
    const proto = PDFLib.PDFPage.prototype, real = proto.drawText; let txt = '';
    proto.drawText = function (t) { txt += String(t) + ' '; return real.apply(this, arguments); };
    try { await _fqBuildPDFBytes(m); } finally { proto.drawText = real; }
    return txt;
  };
  show('fh-quote', null);
  resetFHQuote(); resetCemQuote();

  // One person first: unchanged
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '72'; fhInsCalc();
  out.one = { total: _fhTotal, mx: bwFhQuoteModel().maxima, direct: _fqMaximaPlans(72, 0, _fhTotal),
              p2Shown: el('fhInsP2Row').style.display !== 'none', tables: el('fhInsTable').querySelectorAll('table').length };

  // Two people: 72 and 60
  el('fhPersonQty').value = '2'; fhUpdate();
  el('fhInsAge2').value = '60'; fhInsCalc();
  const T = _fhTotal, s1 = R2(T / 2), s2 = R2(T - s1);
  out.T = T; out.s1 = s1; out.s2 = s2;
  out.exp1 = plansAt(72, s1); out.exp2 = plansAt(60, s2);
  out.screen = { p2Shown: el('fhInsP2Row').style.display !== 'none', tables: el('fhInsTable').querySelectorAll('table').length,
                 text: el('fhInsTable').innerText };
  const m = bwFhQuoteModel();
  out.mx = m.maxima; out.monthlyFrom = m.monthlyFrom;
  out.printed = new DOMParser().parseFromString(_fqRenderHTML(m), 'text/html').body.innerText.replace(/\s+/g, ' ');
  out.pdf = await pdfText(m);

  // Person 2 with no age: person 1's card only, nothing for person 2, no "Monthly from"
  el('fhInsAge2').value = ''; fhInsCalc();
  const mNo2 = bwFhQuoteModel();
  out.noAge2 = { persons: mNo2.maxima && mNo2.maxima.persons.map(p => !!p.plans), monthlyFrom: mNo2.monthlyFrom,
                 printed: new DOMParser().parseFromString(_fqRenderHTML(mNo2), 'text/html').body.innerText };
  // Person 2 over every plan's age limit except Single Pay: one plain line
  el('fhInsAge2').value = '95'; fhInsCalc();
  out.old2 = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;
  el('fhInsAge2').value = '60'; fhInsCalc();

  // Combined: a $5,000 cemetery quote + this two-person FH quote
  show('cem-quote', null);
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ gap19 item'; row.querySelector('.cl-amt').value = '5000'; cemUpdate();
  pullCemetery(); pullFuneral();
  const cm = combPayModelFromScreen();
  out.comb = { two: cm.fh && cm.fh.two, p: cm.fh && cm.fh.persons.map(p => ({ total: p.total, age: p.age, plans: p.plans.map(x => [x.name, x.each]) })),
               agg: cm.fh && cm.fh.plans.map(x => [x.name, x.each]),
               tog60: cm.together && cm.together.rows.filter(x => x.months === 60).map(x => x.cells.map(c => c && [c.cem, c.fh, c.monthly]))[0],
               cem60: cm.cem && cm.cem.cols.map(c => c.rows[60] && c.rows[60].monthly) };
  combInsCalc();
  out.combScreen = { p2Row: el('combFhP2Row').style.display !== 'none', tables: el('combPayFhBody').querySelectorAll('table').length };
  const cmb = bwCombQuoteModel();
  out.combPrinted = new DOMParser().parseFromString(_fqRenderHTML(cmb), 'text/html').body.innerText.replace(/\s+/g, ' ');
  out.combMonthlyFrom = cmb.monthlyFrom;
  out.combPdf = await pdfText(cmb);
  resetCombQuote(); resetCemQuote(); resetFHQuote();
  return out;
});

const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const c = n => Math.round(n * 100);
// one person
ok('one person: no person-2 boxes, one table', !r.one.p2Shown && r.one.tables === 1, r.one);
ok('one person: PDF plans = one policy on the whole total (unchanged)', r.one.mx && !r.one.mx.persons && JSON.stringify(r.one.mx.plans) === JSON.stringify(r.one.direct.plans));
// shares
ok('two people: person 1 = half the total to the cent, person 2 = the rest', c(r.s1 + r.s2) === c(r.T) && Math.abs(r.s1 - r.s2) <= 0.011, [r.T, r.s1, r.s2]);
ok('FH card: person-2 boxes shown, two tables', r.screen.p2Shown && r.screen.tables === 2, r.screen);
ok('FH card: each person labelled with their share', r.screen.text.includes('Person 1') && r.screen.text.includes(money(r.s1)) && r.screen.text.includes('Person 2') && r.screen.text.includes(money(r.s2)), r.screen.text.slice(0, 300));
ok('FH card: person 1 5 Pay = share 1 at age 72', r.screen.text.includes(money(r.exp1['5 Pay']) + '/mo'), r.exp1);
ok('FH card: person 2 5 Pay = share 2 at age 60', r.screen.text.includes(money(r.exp2['5 Pay']) + '/mo'), r.exp2);
ok('the two ages give different money (two policies, not one)', r.exp1['5 Pay'] !== r.exp2['5 Pay']);
// PDF model
const p1 = r.mx && r.mx.persons && r.mx.persons[0], p2 = r.mx && r.mx.persons && r.mx.persons[1];
ok('FH PDF model: two persons', !!(p1 && p2), r.mx);
ok('FH PDF model: person 1 plans to the cent', p1 && p1.plans.every(x => c(x.monthly) === c(r.exp1[x.name])) && p1.plans.length === Object.keys(r.exp1).length, p1);
ok('FH PDF model: person 2 plans to the cent (10 Pay offered at 60)', p2 && p2.plans.every(x => c(x.monthly) === c(r.exp2[x.name])) && p2.plans.some(x => x.name === '10 Pay'), p2);
ok('printed FH quote: a card per person with share and age', /Person 1 · Payment Plans/.test(r.printed) && /Person 2 · Payment Plans/.test(r.printed) && r.printed.includes(money(r.s2)), r.printed.slice(-900));
ok('printed FH quote: person 2 10 Pay monthly appears', r.printed.includes(money(r.exp2['10 Pay']) + '/mo'));
ok('printed FH quote: intro says each person has their own plan', /Each person has their own plan/.test(r.printed));
ok('downloaded FH PDF: both cards, both people\'s figures', /Person 1 · Payment Plans/.test(r.pdf) && /Person 2 · Payment Plans/.test(r.pdf) && r.pdf.includes(money(r.exp1['5 Pay']) + '/mo') && r.pdf.includes(money(r.exp2['10 Pay']) + '/mo'));
// Monthly from
const low = o => Math.min(...Object.entries(o).filter(([k]) => k !== 'Single Pay').map(([, v]) => v));
const mf = Math.round((low(r.exp1) + low(r.exp2)) * 100) / 100;
ok('Monthly from = person 1 lowest + person 2 lowest (no picks) to the cent', r.monthlyFrom !== null && c(r.monthlyFrom) === c(mf), [r.monthlyFrom, mf]);
ok('Monthly from on the printed and downloaded page 1', r.printed.includes('Monthly from ' + money(mf)) && r.pdf.includes('Monthly from ' + money(mf)));
ok('person 2 with no age: person 1 card only, no Monthly from', r.noAge2.persons && r.noAge2.persons[0] && !r.noAge2.persons[1] && r.noAge2.monthlyFrom === null && !/Person 2/.test(r.noAge2.printed), r.noAge2.persons);
ok('person 2 at 95: one plain line (Single Pay only shown as a card)', /Person 2 · Payment Plans/.test(r.old2) || /Person 2: no WA Maxima payment plans at age 95/.test(r.old2));
// Combined
ok('combined model: two persons, each on its share at its age', r.comb.two && r.comb.p[0].age === 72 && r.comb.p[1].age === 60 && c(r.comb.p[0].total) === c(r.s1) && c(r.comb.p[1].total) === c(r.s2), r.comb.p);
ok('combined model: person figures = the FH PDF figures', r.comb.p[0].plans.every(([n, e]) => c(e) === c(r.exp1[n])) && r.comb.p[1].plans.every(([n, e]) => c(e) === c(r.exp2[n])));
ok('combined: Together 60 months = cemetery + person 1 5 Pay + person 2 5 Pay', r.comb.tog60 && r.comb.tog60.every((cell, i) => !cell || (c(cell[1]) === c(r.exp1['5 Pay'] + r.exp2['5 Pay']) && c(cell[2]) === c(r.comb.cem60[i] + r.exp1['5 Pay'] + r.exp2['5 Pay']))), [r.comb.tog60, r.comb.cem60]);
ok('combined panel: person-2 boxes and two FH tables', r.combScreen.p2Row && r.combScreen.tables >= 2, r.combScreen);
ok('combined family quote: one FH table per person', /Person 1 · age 72/i.test(r.combPrinted) && /Person 2 · age 60/i.test(r.combPrinted), r.combPrinted.slice(-1200));
const togLow = Math.min(...r.comb.tog60.filter(Boolean).map(x => x[2]));
ok('combined Monthly from = lowest Together figure (both people included)', r.combMonthlyFrom !== null && r.combMonthlyFrom <= togLow + 0.001 && r.combPrinted.includes('Monthly from ' + money(r.combMonthlyFrom)) && r.combPdf.includes('Monthly from ' + money(r.combMonthlyFrom)), [r.combMonthlyFrom, togLow]);
await done();
