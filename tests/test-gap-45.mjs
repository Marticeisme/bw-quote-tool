// Gap #45: Print on the saved list prints the REAL family quote (the builder's own family print),
// and that is what marks it "With family". The old sheet printed only the label and total but
// stamped it anyway. Contracts keep their short sheet, which no longer stamps "With family".
// Records are seeded in the in-memory store only; nothing is saved or persisted.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(async () => {
  const out = {};
  // Capture print windows instead of raising a dialog.
  const realOpen = window.open;
  window.__wins = [];
  window.open = function () {
    const w = realOpen.apply(window, arguments);
    if (w) { w.print = function () { w.__printed = true; }; window.__wins.push(w); }
    return w;
  };
  const seed = (type, id, rec) => { _quoteStore[type]['q' + id] = rec; _rebuildTypeArray(type); };

  show('fh-quote', null);
  resetFHQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial');
  el('fhClientName').value = 'ZZ Print Family'; fhUpdate();
  seed('fh', 964501, { id: 964501, label: 'ZZ TEST gap45 fh', total: _fhTotal, state: captureFhState(), date: '12/21/2026' });
  out.fhTotal = _fhTotal;
  resetFHQuote();

  show('cem-quote', null);
  resetCemQuote();
  el('cemClientName').value = 'ZZ Print Cem Family';
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ gap45 cemetery item'; row.querySelector('.cl-amt').value = '5000'; cemUpdate();
  seed('cem', 964502, { id: 964502, label: 'ZZ TEST gap45 cem', total: _cemTotal, state: captureCemState(), date: '12/21/2026' });
  resetCemQuote();

  seed('ga', 964503, { id: 964503, label: 'ZZ TEST gap45 ga', total: 1234, state: { fields: {} }, date: '12/21/2026' });

  out.fhStatusBefore = bwSavedStatus(_bwRecordById('fh', 964501)).text;
  printSavedQuote('fh', 964501);
  await new Promise(res => setTimeout(res, 3000));
  const w1 = window.__wins[0];
  out.fhPrinted = w1 ? w1.document.body.innerText : '';
  out.fhPrintedFired = !!(w1 && w1.__printed);
  out.fhStatusAfter = bwSavedStatus(_bwRecordById('fh', 964501)).text;

  printSavedQuote('cem', 964502);
  await new Promise(res => setTimeout(res, 3000));
  const w2 = window.__wins[1];
  out.cemPrinted = w2 ? w2.document.body.innerText : '';
  out.cemStatusAfter = bwSavedStatus(_bwRecordById('cem', 964502)).text;

  printSavedQuote('ga', 964503);
  const w3 = window.__wins[2];
  out.gaPrinted = w3 ? w3.document.body.innerText : '';
  out.gaStatusAfter = bwSavedStatus(_bwRecordById('ga', 964503)).text;

  window.__wins.forEach(w => { try { w.close(); } catch (e) {} });
  window.open = realOpen;
  ['fh:964501', 'cem:964502', 'ga:964503'].forEach(k => { const [t, id] = k.split(':'); delete _quoteStore[t]['q' + id]; _rebuildTypeArray(t); });
  resetFHQuote(); resetCemQuote();
  return out;
});

const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
ok('setup: the saved FH quote starts as Draft', r.fhStatusBefore === 'Draft', r.fhStatusBefore);
ok('FH Print prints the family quote, not just label + total', /Funeral Home Quote/.test(r.fhPrinted) && /Basic Services of Funeral Director/.test(r.fhPrinted) && /ZZ Print Family/.test(r.fhPrinted), r.fhPrinted.slice(0, 200));
ok('FH Print shows the quote total', r.fhPrinted.includes(money(r.fhTotal)), money(r.fhTotal));
ok('FH Print raises the print dialog', r.fhPrintedFired === true);
ok('FH Print marks it With family (it really went out)', /^With family/.test(r.fhStatusAfter), r.fhStatusAfter);
ok('cemetery Print prints the family quote with its lines', /Cemetery Quote/.test(r.cemPrinted) && /ZZ gap45 cemetery item/.test(r.cemPrinted), r.cemPrinted.slice(0, 200));
ok('cemetery Print marks it With family', /^With family/.test(r.cemStatusAfter), r.cemStatusAfter);
ok('contract Print still prints its reference sheet', /ZZ TEST gap45 ga/.test(r.gaPrinted) && /\$1,234\.00/.test(r.gaPrinted), r.gaPrinted);
ok('contract reference sheet no longer marks With family', r.gaStatusAfter === 'Draft', r.gaStatusAfter);
await done();
