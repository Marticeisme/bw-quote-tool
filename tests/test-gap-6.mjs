// Gap #6 (app X1): the previous family's payment details never carry into the next quote.
// Every reset (cemetery, FH, combined) and every saved-quote load starts from a clean payment
// state: WA Maxima DOB / age / down, and the Combined tab's picked down, term and FH plan.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const pay = () => ({ dob: val('fhInsDOB'), age: val('fhInsAge'), down: val('fhInsDown'),
    cAge: val('combFhAge'), cDown: val('combFhDown'), cDownAmt: val('combCemDownAmt'), cMonths: val('combCemMonths'),
    pick: JSON.stringify(_combPay) });
  const CLEAN = JSON.stringify({ down: 'all', downAmt: 0, months: 0, fhPlan: '', fhSign: 'both', fhPlan2: '' });
  const dirtyPay = () => {
    el('fhInsDOB').value = '06/1954'; el('fhInsAge').value = '72'; el('fhInsDown').value = '1000';
    el('combFhAge').value = '72'; el('combFhDown').value = '1000';
    el('combCemDownAmt').value = '1500'; el('combCemMonths').value = '36';
    _combPay = { down: 'other', downAmt: 1500, months: 36, fhPlan: '5 Pay', fhSign: 'down' };
  };
  show('fh-quote', null);
  resetFHQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  dirtyPay(); fhInsCalc();
  out.planBefore = !!(bwFhQuoteModel() || {}).maxima;

  // FH reset
  resetFHQuote();
  out.afterFhReset = pay();
  out.cleanPick = CLEAN;
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  out.nextFamilyMaxima = (bwFhQuoteModel() || {}).maxima || null;

  // Cemetery reset clears the combined picks too
  dirtyPay();
  resetCemQuote();
  out.afterCemReset = pay();

  // Saved FH quote load: an old record without Maxima fields comes back with none; one with
  // its own age keeps its own.
  resetFHQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  const st = captureFhState();
  const stNoPay = JSON.parse(JSON.stringify(st));
  ['fhInsDOB', 'fhInsAge', 'fhInsDown'].forEach(k => delete stNoPay.fields[k]);
  const stOwn = JSON.parse(JSON.stringify(st)); stOwn.fields.fhInsAge = '65'; stOwn.fields.fhInsDown = '';
  _fhSavedQuotes.push({ id: 960601, label: 'ZZ TEST gap6 old', total: _fhTotal, state: stNoPay, date: '12/21/2026' });
  _fhSavedQuotes.push({ id: 960602, label: 'ZZ TEST gap6 own', total: _fhTotal, state: stOwn, date: '12/21/2026' });
  resetFHQuote();
  dirtyPay();
  loadSavedFhQuote(960601);
  out.afterLoadOld = pay();
  dirtyPay();
  loadSavedFhQuote(960602);
  out.afterLoadOwn = pay();

  // Saved cemetery quote load
  resetCemQuote();
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ gap6 item'; row.querySelector('.cl-amt').value = '5000'; cemUpdate();
  _cemSavedQuotes.push({ id: 960603, label: 'ZZ TEST gap6 cem', total: _cemTotal, state: captureCemState(), date: '12/21/2026' });
  resetCemQuote();
  dirtyPay();
  loadSavedCemQuote(960603);
  out.afterCemLoad = pay();

  // Combined reset (already worked) still does
  dirtyPay();
  resetCombQuote();
  out.afterCombReset = pay();

  _fhSavedQuotes.splice(_fhSavedQuotes.findIndex(q => q.id === 960601), 1);
  _fhSavedQuotes.splice(_fhSavedQuotes.findIndex(q => q.id === 960602), 1);
  _cemSavedQuotes.splice(_cemSavedQuotes.findIndex(q => q.id === 960603), 1);
  resetFHQuote(); resetCemQuote();
  return out;
});

const blankFh = p => p.dob === '' && p.age === '' && p.down === '' && p.cAge === '' && p.cDown === '';
const blankComb = p => p.cDownAmt === '' && p.cMonths === '' && p.pick === r.cleanPick;
// Since gap #20 (12/21) the funeral home's picked plan is saved with the FH quote, so a cemetery
// reset / load clears only the cemetery picks and leaves the FH pick with the FH quote.
const blankCemKeepFh = p => { const k = JSON.parse(p.pick); return p.cDownAmt === '' && p.cMonths === '' && k.down === 'all' && k.downAmt === 0 && k.months === 0 && k.fhPlan === '5 Pay'; };
// Since gap #29 (batch 3, 12/21) the cemetery picks are saved with the cemetery quote, so it is
// symmetric: a funeral home reset / load clears the funeral home picks (plan, due at signing) and
// leaves the cemetery picks with the cemetery quote still in the cemetery builder.
const blankFhKeepCem = p => { const k = JSON.parse(p.pick); return k.fhPlan === '' && k.fhPlan2 === '' && k.fhSign === 'both' && k.down === 'other' && k.downAmt === 1500 && k.months === 36 && p.cDownAmt === '1500' && p.cMonths === '36'; };
ok('setup: the first family had Maxima plans on its quote', r.planBefore === true);
ok('FH reset clears Maxima DOB / age / down (and the Combined mirrors)', blankFh(r.afterFhReset), r.afterFhReset);
ok('FH reset clears the Combined tab funeral home picks, keeps the cemetery quote\'s picks (gap #29)', blankFhKeepCem(r.afterFhReset), r.afterFhReset);
ok('next family\'s FH quote has no Maxima plans from the last family', r.nextFamilyMaxima === null, r.nextFamilyMaxima);
ok('cemetery reset clears the Combined tab cemetery picks (down, term), keeps the FH quote\'s plan pick', blankCemKeepFh(r.afterCemReset), r.afterCemReset);
ok('loading an old saved FH quote (no Maxima fields) starts with none (FH side; cemetery picks stay, gap #29)', blankFh(r.afterLoadOld) && blankFhKeepCem(r.afterLoadOld), r.afterLoadOld);
ok('loading a saved FH quote restores its own age, nothing else', r.afterLoadOwn.age === '65' && r.afterLoadOwn.down === '' && r.afterLoadOwn.dob === '' && blankFhKeepCem(r.afterLoadOwn), r.afterLoadOwn);
ok('loading a saved cemetery quote clears the Combined tab cemetery picks, keeps the FH plan pick', blankCemKeepFh(r.afterCemLoad), r.afterCemLoad);
ok('Combined reset still clears its picks and typed boxes', blankComb(r.afterCombReset), r.afterCombReset);
await done();
