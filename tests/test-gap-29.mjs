// Gap #29 (app PaymentTerm + FhPlan; guide p90): the Combined panel's picks come back with the
// quote. The cemetery picks (down tier or typed down, months) are saved with the cemetery quote,
// the funeral home "due at signing" choice with the funeral home quote (its plan pick already is,
// gap #20), and both are restored on reopen and on crash restore. A plan typed on the cemetery
// builder's Payment Options reaches the combined quote when the Combined panel has no cemetery
// pick of its own; the panel's own pick wins. Saved quotes are seeded into the in-memory list
// only: nothing is saved or persisted. Fake Firebase only.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(async () => {
  const out = {};
  const setCem = (amt) => {
    show('cem-quote', null);
    addCemLine();
    const row = el('cemCustomLines').lastElementChild;
    row.querySelector('.cl-desc').value = 'ZZ gap29 item'; row.querySelector('.cl-amt').value = String(amt); cemUpdate();
  };
  resetCemQuote(); resetFHQuote(); resetCombQuote();
  el('cemClientName').value = 'ZZ Test Family';
  setCem(8000);
  show('fh-quote', null);
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '70'; el('fhInsDown').value = '1000'; fhInsCalc();
  pullCemetery(); pullFuneral();

  // 1. Picks on the Combined panel: 20% down, 48 months; FH: down payment only
  combPaySet('down', '0.2'); combPaySet('months', 48); combPaySet('fhSign', 'down');
  const st = captureCemState(), fst = captureFhState();
  out.savedCem = st.combPick || null; out.savedFh = fst.fhSign || null;
  _cemSavedQuotes.push({ id: 962901, label: 'ZZ TEST gap29 cem', total: bwCemPayTotal(), state: st, date: '12/21/2026' });
  _fhSavedQuotes.push({ id: 962902, label: 'ZZ TEST gap29 fh', total: _fhTotal, state: fst, date: '12/21/2026' });
  out.before = bwCombQuoteModel().pay.v2.m.cem.chosen;
  resetCombQuote(); resetCemQuote(); resetFHQuote();
  out.afterReset = JSON.parse(JSON.stringify(_combPay));
  loadSavedCemQuote(962901); loadSavedFhQuote(962902);
  pullCemetery(); pullFuneral();
  out.afterLoad = JSON.parse(JSON.stringify(_combPay));
  out.monthsBox = el('combCemMonths').value;
  out.signRadio = (document.querySelector('input[name="combFhSign"]:checked') || {}).value;
  out.after = bwCombQuoteModel().pay.v2.m.cem.chosen;
  // A typed "Other $" down saves its amount
  el('combCemDownAmt').value = '2000'; combCemDownInput();
  out.savedOther = captureCemState().combPick;

  // Crash restore (the local autosave copy, localStorage only) brings the picks back too
  localStorage.setItem('bw_as_cem', JSON.stringify(captureCemState()));
  localStorage.setItem('bw_as_fh', JSON.stringify(captureFhState()));
  resetCombQuote(); resetCemQuote(); resetFHQuote();
  window.restoreAutosave();
  out.afterCrash = JSON.parse(JSON.stringify(_combPay));
  out.crashDownBox = el('combCemDownAmt').value;

  // 3. A plan typed on the cemetery builder, no pick on the Combined panel
  resetCombQuote(); resetCemQuote(); resetFHQuote();
  setCem(8000);
  el('finDownAmt').value = '1500'; el('finTermMonths').value = '30'; cemUpdate();
  out.cemPlan = finCustomPlanFromPanel();
  show('fh-quote', null);
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  el('fhInsAge').value = '70'; fhInsCalc();
  pullCemetery(); pullFuneral();
  let cm = bwCombQuoteModel();
  out.typed = cm.pay.v2.m.cem.chosen; out.typedMode = cm.pay.v2.m.cem.mode;
  const d = new DOMParser().parseFromString(_fqRenderHTML(cm), 'text/html');
  out.typedHl = [...d.querySelectorAll('.v-t tr.hl')].map(tr => tr.textContent);
  out.typedSect = [...d.querySelectorAll('.v-sect-t')].map(x => x.textContent);
  // With the funeral home plan picked too, the "Your chosen plans" strip carries the typed plan
  combPaySet('fhPlan', '5 Pay');
  out.typedChosen = bwCombQuoteModel().pay.v2.m.chosen;
  combPaySet('fhPlan', '5 Pay');
  // The panel's own pick wins
  combPaySet('down', '0.1'); combPaySet('months', 60);
  cm = bwCombQuoteModel();
  out.own = cm.pay.v2.m.cem.chosen;
  // Clicking the chips again clears the panel's pick: the typed plan is back
  combPaySet('down', '0.1'); combPaySet('months', 60);
  out.cleared = JSON.parse(JSON.stringify(_combPay));
  out.back = bwCombQuoteModel().pay.v2.m.cem.chosen;
  // A typed plan priced on another total than the combined quote's cemetery total is not used
  out.staleSel = _combPayEffective(bwCombCemPay() + 100);
  out.liveSel = _combPayEffective(bwCombCemPay());
  return out;
});

console.log('\n1. Saved with the quote and restored');
ok('cemetery state carries the Combined picks (20% down, 48 months)', r.savedCem && r.savedCem.down === '0.2' && r.savedCem.months === 48, r.savedCem);
ok('funeral home state carries "down payment only"', r.savedFh === 'down', r.savedFh);
ok('a reset clears the picks', r.afterReset.down === 'all' && !r.afterReset.months && r.afterReset.fhSign === 'both', r.afterReset);
ok('reopening both quotes brings the picks back', r.afterLoad.down === '0.2' && r.afterLoad.months === 48 && r.afterLoad.fhSign === 'down', r.afterLoad);
ok('the months box and the signing radio show them', r.monthsBox === '48' && r.signRadio === 'down', [r.monthsBox, r.signRadio]);
ok('the chosen cemetery plan is the same after reopening', r.before && r.after && r.after.monthly === r.before.monthly && r.after.months === 48, [r.before, r.after]);
ok('a typed "Other $" down is saved with its amount', r.savedOther && r.savedOther.down === 'other' && r.savedOther.downAmt === 2000, r.savedOther);
ok('crash restore brings the picks back ($2,000 down, 48 months, down payment only)',
  r.afterCrash.down === 'other' && r.afterCrash.downAmt === 2000 && r.afterCrash.months === 48 && r.afterCrash.fhSign === 'down' && r.crashDownBox === '2000', [r.afterCrash, r.crashDownBox]);
console.log('\n2. The cemetery builder\'s typed plan reaches the combined quote');
ok('the typed plan is valid ($1,500 down, 30 months)', r.cemPlan && r.cemPlan.downAmt === 1500 && r.cemPlan.months === 30, r.cemPlan);
ok('combined chosen cemetery plan = the typed plan', r.typed && r.typed.down === 1500 && r.typed.months === 30 && Math.abs(r.typed.monthly - r.cemPlan.monthly) < 0.006 && r.typedMode === 'one', r.typed);
ok('combined page 2: the cemetery section is "$1,500.00 down" with the 30-month row marked', r.typedSect.some(t => /\$1,500\.00 down/.test(t)) && r.typedHl.length === 1 && /^30 months/.test(r.typedHl[0]), [r.typedSect, r.typedHl]);
ok('with the funeral home plan picked, the chosen-plans strip includes it ($1,500 due today + the FH payment)', r.typedChosen && r.typedChosen.dueToday > 1500 && /30/.test(r.typedChosen.text), r.typedChosen);
ok('the Combined panel\'s own pick wins (10% down, 60 months)', r.own && r.own.months === 60 && r.own.down !== 1500, r.own);
ok('clearing the panel\'s pick brings the typed plan back', r.cleared.down === 'all' && !r.cleared.months && r.back && r.back.down === 1500 && r.back.months === 30, [r.cleared, r.back]);
ok('a typed plan priced on another total is not used', r.staleSel.down === 'all' && !r.staleSel.months && r.liveSel.down === 'other' && r.liveSel.downAmt === 1500, [r.staleSel, r.liveSel]);
ok('the panel\'s own pick is never written over by the typed plan', r.cleared.down === 'all', r.cleared);
await done();
