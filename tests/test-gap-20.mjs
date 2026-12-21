// Gap #20 (Martice 12/18 "All, picked marked"; app fx95i): the FH family PDF lists ALL WA Maxima
// plans and marks the one the FSD picked (bold + "Plan we talked about", no fill); the page-1
// "Monthly from" is the picked plan (else the lowest); on a combined quote it is the picked
// cemetery + funeral home plans (else the lowest Together figure). The FH pick is made on the FH
// builder table (or the Combined card: the same pick), saved with the FH quote and restored.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(async () => {
  const out = {};
  const doc = m => new DOMParser().parseFromString(_fqRenderHTML(m), 'text/html');
  const txt = m => doc(m).body.innerText.replace(/\s+/g, ' ');
  const pdfText = async m => {
    const proto = PDFLib.PDFPage.prototype, real = proto.drawText; let t = '';
    proto.drawText = function (s) { t += String(s) + ' '; return real.apply(this, arguments); };
    try { await _fqBuildPDFBytes(m); } finally { proto.drawText = real; }
    return t;
  };
  show('fh-quote', null);
  resetFHQuote(); resetCemQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '72'; fhInsCalc();
  let m = bwFhQuoteModel();
  out.noPick = { mf: m.monthlyFrom, plans: m.maxima.plans.map(p => [p.name, p.monthly, p.oneTime]), marked: (txt(m).match(/Plan we talked about/g) || []).length };

  // Pick 5 Pay by clicking its row on the FH builder table
  el('fhInsTable').querySelector('tr[data-plan="5 Pay"]').click();
  out.pickState = _combPay.fhPlan;
  out.screenOn = !!el('fhInsTable').querySelector('tr.fh-ins-pick.on[data-plan="5 Pay"]');
  m = bwFhQuoteModel();
  const d = doc(m);
  out.pick = { mf: m.monthlyFrom, text: txt(m), marked: (txt(m).match(/Plan we talked about/g) || []).length,
               markedRow: [...d.querySelectorAll('td')].filter(td => /Plan we talked about/.test(td.textContent)).map(td => td.textContent),
               rows: d.querySelectorAll('.payopt tbody tr').length };
  out.pdf = await pdfText(m);
  // Single Pay picked: no monthly, so Monthly from keeps the lowest (app rule)
  fhMaximaPick(1, 'Single Pay'); out.singleMf = bwFhQuoteModel().monthlyFrom;
  fhMaximaPick(1, 'Single Pay'); out.cleared = _combPay.fhPlan;   // click again clears
  fhMaximaPick(1, '5 Pay');

  // Saved with the quote and restored
  const st = captureFhState(); out.saved = st.maximaPick;
  _fhSavedQuotes.push({ id: 962001, label: 'ZZ TEST gap20', total: _fhTotal, state: st, date: '12/21/2026' });
  resetFHQuote(); out.afterReset = _combPay.fhPlan;
  loadSavedFhQuote(962001); out.afterLoad = _combPay.fhPlan;
  out.afterLoadMarked = (txt(bwFhQuoteModel()).match(/Plan we talked about/g) || []).length;
  // A cemetery reset (or cemetery load) keeps the funeral home's pick
  resetCemQuote(); out.afterCemReset = _combPay.fhPlan;

  // Combined: $5,000 cemetery quote, 10% down, 60 months picked + FH 5 Pay picked
  show('cem-quote', null);
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ gap20 item'; row.querySelector('.cl-amt').value = '5000'; cemUpdate();
  pullCemetery(); pullFuneral();
  let cm = bwCombQuoteModel();
  out.combNoCem = { mf: cm.monthlyFrom, togLow: Math.min(...cm.pay.v2.m.together.rows.flatMap(x => x.cells.filter(Boolean).map(c => c.monthly))) };
  combPaySet('down', '0.1'); combPaySet('months', 60);
  cm = bwCombQuoteModel();
  const cpm = cm.pay.v2.m;
  out.comb = { mf: cm.monthlyFrom, cemMo: cpm.cem.chosen && cpm.cem.chosen.monthly, fhMo: cpm.fh.plans.find(p => p.name === '5 Pay').each,
               chosen: cpm.chosen && cpm.chosen.text, text: txt(cm) };
  out.combPdf = await pdfText(cm);
  // Pick on the Combined card = the FH builder's pick
  combPaySet('fhPlan', '3 Pay'); out.combPickShared = _combPay.fhPlan; out.fhTableOn = !!el('fhInsTable').querySelector('tr.on[data-plan="3 Pay"]');

  // Two people: each person's pick marked on their own card; Monthly from = both picks
  resetCombQuote(); resetCemQuote();
  show('fh-quote', null);
  resetFHQuote(); el('fhBurialPlan').value = '7220'; fhPlanChange('burial');
  el('fhPersonQty').value = '2'; fhUpdate();
  el('fhInsAge').value = '72'; el('fhInsAge2').value = '60'; fhInsCalc();
  el('fhInsTable').querySelector('table[data-person="1"] tr[data-plan="3 Pay"]').click();
  el('fhInsTable').querySelector('table[data-person="2"] tr[data-plan="10 Pay"]').click();
  m = bwFhQuoteModel();
  out.two = { picks: [_combPay.fhPlan, _combPay.fhPlan2], mf: m.monthlyFrom,
              p1: m.maxima.persons[0].plans.find(p => p.name === '3 Pay').monthly, p2: m.maxima.persons[1].plans.find(p => p.name === '10 Pay').monthly,
              marked: [...doc(m).querySelectorAll('.payopt')].map(card => [card.querySelector('.pay-hd-t').textContent, [...card.querySelectorAll('td')].filter(td => /Plan we talked about/.test(td.textContent)).map(td => td.textContent)]),
              saved: captureFhState().maximaPick };
  out.twoPdf = await pdfText(m);
  // At need: no payment page, no Monthly from
  resetFHQuote();
  return out;
});

const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const c = n => Math.round(n * 100);
const lowest = r.noPick.plans.filter(p => !p[2]).reduce((a, p) => Math.min(a, p[1]), Infinity);
const fivePay = r.noPick.plans.find(p => p[0] === '5 Pay')[1];
ok('no pick: Monthly from = lowest plan', c(r.noPick.mf) === c(lowest), [r.noPick.mf, lowest]);
ok('no pick: nothing marked', r.noPick.marked === 0);
ok('clicking a row on the FH builder table picks it (shown on screen)', r.pickState === '5 Pay' && r.screenOn);
ok('FH PDF: every plan still listed', r.pick.rows === r.noPick.plans.length, [r.pick.rows, r.noPick.plans.length]);
ok('FH PDF: the picked plan marked once, on its own row', r.pick.marked === 1 && /^5 Pay/.test(r.pick.markedRow[0] || ''), r.pick.markedRow);
ok('FH PDF: Monthly from = the picked plan', c(r.pick.mf) === c(fivePay) && r.pick.text.includes('Monthly from ' + money(fivePay) + ' · see Payment Options'), [r.pick.mf, fivePay]);
ok('downloaded FH PDF: mark and Monthly from match', r.pdf.includes('Plan we talked about') && r.pdf.includes('Monthly from ' + money(fivePay)));
ok('Single Pay picked: Monthly from keeps the lowest', c(r.singleMf) === c(lowest), r.singleMf);
ok('clicking the picked row again clears the pick', r.cleared === '');
ok('saved with the quote', r.saved && r.saved.p1 === '5 Pay', r.saved);
ok('FH reset clears the pick', r.afterReset === '');
ok('reopened saved quote restores the pick, PDF marked again', r.afterLoad === '5 Pay' && r.afterLoadMarked === 1, [r.afterLoad, r.afterLoadMarked]);
ok('a cemetery reset keeps the funeral home pick', r.afterCemReset === '5 Pay', r.afterCemReset);
ok('combined, cemetery not picked: Monthly from = lowest Together figure', c(r.combNoCem.mf) === c(r.combNoCem.togLow), r.combNoCem);
ok('combined, both picked: Monthly from = picked cemetery + picked FH monthly', r.comb.cemMo > 0 && c(r.comb.mf) === c(r.comb.cemMo + r.comb.fhMo), r.comb);
ok('combined family quote + downloaded PDF show it', r.comb.text.includes('Monthly from ' + money(r.comb.mf)) && r.combPdf.includes('Monthly from ' + money(r.comb.mf)));
ok('Combined card pick is the same pick as the FH builder', r.combPickShared === '3 Pay' && r.fhTableOn);
ok('two people: a pick per person', r.two.picks[0] === '3 Pay' && r.two.picks[1] === '10 Pay', r.two.picks);
ok('two people: each card marks its own pick', JSON.stringify(r.two.marked.map(x => [/Person (\d)/.exec(x[0])[1], x[1].map(t => t.split('Plan')[0].trim())])) === JSON.stringify([['1', ['3 Pay']], ['2', ['10 Pay']]]), r.two.marked);
ok('two people: Monthly from = both picks added', c(r.two.mf) === c(r.two.p1 + r.two.p2) && r.twoPdf.includes('Monthly from ' + money(r.two.mf)), [r.two.mf, r.two.p1, r.two.p2]);
ok('two people: both picks saved', r.two.saved && r.two.saved.p1 === '3 Pay' && r.two.saved.p2 === '10 Pay', r.two.saved);
await done();
