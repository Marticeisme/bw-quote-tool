// Martice 12/12: staff-only "Remove plan savings" / "Restore plan savings" on the FH builder, the
// website copy of the desktop app's btnFhNoSave / varFhNoSave. Plan savings apply only when the
// casket (or cremation container) is bought from Bonney Watson; when the family provides their own,
// staff take the savings off. The package savings line leaves the quote (total up by that amount),
// the family quote then shows no savings line, the flag saves with the quote and restores, and the
// plan-savings warnings hide. Picking or clearing a package resets it. Old saves (no flag) unchanged.
//
// Fake Firebase only; nothing here saves, persists, logs history or stamps an export. The
// save/reopen check pushes an in-memory snapshot into _fhSavedQuotes, loads it and takes it out again.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const killer = setTimeout(() => { console.log('HARD TIMEOUT (5 min)'); console.log(`\n${pass} passed, ${fail + 1} failed`); process.exit(1); }, 5 * 60 * 1000);

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
page.setDefaultTimeout(60000);
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('dialog', (d) => { errs.push('dialog: ' + d.message().slice(0, 160)); d.accept(); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw-test');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.fill('#bwUser', 'martice');
await page.fill('#bwPass', 'pw-test');
await page.click('#bwGateBtn');
await page.waitForTimeout(600);

const CHEAP = 'Trayview from $480';
const PLAN_CREM = "This plan's savings apply only when the cremation container or casket is bought from Bonney Watson. None is on this quote yet. Add one (" + CHEAP + ') or, if the family is providing their own, use Remove plan savings.';
const PLAN_CASKET = "This plan's savings apply only when the casket is bought from Bonney Watson. No casket is on this quote yet. If the family is providing their own, use Remove plan savings.";
const REMOVED = 'Plan savings removed (family provides their own casket or container).';

// Build one FH quote (no click).
async function build(spec) {
  await page.evaluate(async (spec) => {
    const SEL = { burial: 'fhBurialPlan', crem: 'fhCremPlan', direct: 'fhDirectCremPlan', dburial: 'fhDirectBurialPlan', terra: 'fhTerraPlan', ship: 'fhShipPlan', disinter: 'fhDisinterPlan' };
    show('fh-quote', null);
    resetFHQuote();
    el('fhClientName').value = 'ZZ TEST Plan Savings';
    if (spec.people) el('fhPersonQty').value = String(spec.people);
    if (spec.plan) { el(SEL[spec.plan]).value = spec.key; fhPlanChange(spec.plan); }
    if (spec.zeroRow) el('fhPlanItems').querySelectorAll('.plan-item-row').forEach((row) => { if (row.querySelector('.pi-label').value === spec.zeroRow) row.querySelector('.pi-amount').value = '0'; });
    if (spec.cc) el('fhCremContainer').value = spec.cc;
    if (spec.casket) { const c = CASKET_DATA.find((x) => x.i === spec.casket); el('fhCasketSearch').value = c.n + ' (#' + c.i + ')'; el('fhCasket').value = String(c.p); fhCasketAdd(); }
    fhUpdate();
    await new Promise((r) => setTimeout(r, 120));
  }, spec);
}
// Current state of the builder.
async function state() {
  return page.evaluate(() => {
    const b = el('fhNoPlanSaveBtn'), n = el('fhPlanSavingsNote');
    _syncCombinedFuneral();
    const vis = (e) => !!e && e.style.display !== 'none' && e.offsetParent !== null;
    return {
      btn: vis(b) ? b.textContent : '', btnNoPrint: b.classList.contains('no-print'), btnTitle: b.title,
      note: n.style.display !== 'none' ? n.textContent : '',
      flag: _fhNoPlanSavings, total: _fhTotal,
      lines: _fhLines.map((l) => ({ label: l.label, amount: l.amount, disc: !!l.isDiscount })),
      savings: _fhLines.filter((l) => l.isDiscount && / Discount/.test(l.label) && !/Courtesy/.test(l.label)).reduce((t, l) => t - l.amount, 0),
      planDisc: el('fhPlanDiscount').textContent, planNet: el('fhPlanNet').textContent,
      cont: el('fhNoContainerNote').style.display !== 'none' ? el('fhNoContainerNote').textContent : '',
      casket: el('fhPlanCasketNote').style.display !== 'none' ? el('fhPlanCasketNote').textContent : '',
      comb: el('combFhNoContainerNote').style.display !== 'none' ? el('combFhNoContainerNote').textContent : '',
    };
  });
}
const click = async () => { await page.click('#fhNoPlanSaveBtn'); await page.waitForTimeout(120); };

console.log('\n1. Where the button shows');
for (const [spec, want, why] of [
  [{}, '', 'no package'],
  [{ plan: 'terra', key: '7795' }, '', 'Terramation package'],
  [{ plan: 'ship', key: '4290' }, '', 'Shipping package'],
  [{ plan: 'dburial', key: '3780c' }, '', 'Direct Burial (Customer-Provided Casket)'],
  [{ plan: 'direct', key: '3055c' }, '', 'Direct Cremation (Customer-Provided Container)'],
  [{ plan: 'crem', key: '4995', zeroRow: 'Flower Allowance' }, '', 'savings already off by the slot rule'],
  [{ plan: 'burial', key: '4900' }, 'Remove plan savings', 'Graveside Service Plan (Burial)'],
  [{ plan: 'crem', key: '4995' }, 'Remove plan savings', 'Memorial Service Cremation Plan'],
  [{ plan: 'direct', key: '3535' }, 'Remove plan savings', 'Direct Cremation, Trayview'],
  [{ plan: 'dburial', key: '3780b' }, 'Remove plan savings', 'Direct Burial, BW Casket (billed separately)'],
]) {
  await build(spec);
  const s = await state();
  ok(why + ': ' + (want ? 'shows "' + want + '"' : 'no button'), s.btn === want, s);
}
let s = await state();
ok('button is no-print and carries the app tooltip', s.btnNoPrint && /^Staff only\. Plan savings apply only when the casket \(or cremation container\) is bought from Bonney Watson\./.test(s.btnTitle) && /family quote then shows no savings line/.test(s.btnTitle), s.btnTitle);

console.log('\n2. Toggle on / off: savings line, total, plan box');
await build({ plan: 'burial', key: '4900' });
const before = await state();
await click();
let on = await state();
ok('before: Graveside savings $480 on the quote', before.savings === 480 && before.planDisc === '-$480.00', before);
ok('after Remove: flag on, button reads "Restore plan savings"', on.flag === true && on.btn === 'Restore plan savings', on);
ok('after Remove: no savings line on the quote', on.savings === 0 && !on.lines.some((l) => / Discount$/.test(l.label)), on.lines);
ok('after Remove: every other line unchanged', JSON.stringify(on.lines) === JSON.stringify(before.lines.filter((l) => !(l.disc && / Discount$/.test(l.label)))), on.lines);
ok('after Remove: total up by exactly $480', Math.abs(on.total - before.total - 480) < 0.005, [before.total, on.total]);
ok('after Remove: plan box shows -$0.00 and plan price = subtotal ($5,380.00)', on.planDisc === '-$0.00' && on.planNet === '$5,380.00', on);
ok('after Remove: note reads "' + REMOVED + '"', on.note === REMOVED, on.note);
await click();
let back = await state();
ok('Restore: flag off, button back to "Remove plan savings"', back.flag === false && back.btn === 'Remove plan savings', back);
ok('Restore: lines and total identical to before', JSON.stringify(back.lines) === JSON.stringify(before.lines) && back.total === before.total && back.note === '', back);

console.log('\n3. Family quote and other outputs carry no savings line while removed');
await build({ plan: 'crem', key: '4995' });
const famOff = await page.evaluate(() => JSON.stringify(bwFhQuoteModel()));
await click();
const fam = await page.evaluate(() => {
  _syncCombinedFuneral();
  const out = {};
  out.fhModel = JSON.stringify(bwFhQuoteModel());
  out.fhHtml = _fqRenderHTML(bwFhQuoteModel());
  out.combModel = JSON.stringify(bwCombQuoteModel());
  out.combHtml = _fqRenderHTML(bwCombQuoteModel());
  out.fhText = bwQuoteText('fh');
  out.combText = bwQuoteText('comb');
  let clip = '';
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { clip = t; return Promise.resolve(); } } });
  exportFhQuote();
  out.copy = clip;
  fhCompareUpdate();
  out.compareA = el('fhCmpA_breakdown').textContent;
  return out;
});
ok('with savings on, the family model does carry the savings line (control)', /Memorial Service Cremation Plan Discount/.test(famOff), famOff.slice(0, 200));
const leaks = Object.entries(fam).filter(([, v]) => !v || /Memorial Service Cremation Plan Discount|Plan savings removed/.test(v)).map(([k]) => k);
ok('no savings line or staff note in family model/HTML, combined model/HTML, text, copy, compare', leaks.length === 0, leaks);

console.log('\n4. Warnings: name the button, hide once the savings are removed');
s = await state();   // still crem 4995, savings removed
ok('cremation plan, savings removed: no container / plan warning on FH or Combined', s.cont === '' && s.casket === '' && s.comb === '', s);
await build({ plan: 'crem', key: '4995' });
s = await state();
ok('cremation plan with savings, no container: warning names the button', s.cont === PLAN_CREM && s.comb === PLAN_CREM, s);
await build({ plan: 'burial', key: '4900' });
s = await state();
ok('burial plan with savings, no casket: warning names the button', s.casket === PLAN_CASKET && s.comb === PLAN_CASKET, s);
await click();
s = await state();
ok('burial plan, savings removed: casket warning hides (FH + Combined)', s.casket === '' && s.cont === '' && s.comb === '', s);
await click();
s = await state();
ok('burial plan, savings restored: casket warning back', s.casket === PLAN_CASKET, s);

console.log('\n5. Save / reopen keeps the flag; old saves behave as today');
await build({ plan: 'crem', key: '6725', cc: '480', people: 2 });
const pre = await state();
await click();
const onS = await state();
ok('2 people: savings ($1,170) removed, total up by $1,170', pre.savings === 1170 && Math.abs(onS.total - pre.total - 1170) < 0.005, [pre.savings, pre.total, onS.total]);
const saved = await page.evaluate(() => captureFhState());
ok('captureFhState carries noPlanSavings: true', saved.noPlanSavings === true, Object.keys(saved));
const reopened = await page.evaluate(async (st) => {
  const id = 990000000001;
  _fhSavedQuotes.push({ id, label: 'ZZ TEST Plan Savings', total: _fhTotal, state: st, date: '12/12/2026' });
  try { resetFHQuote(); loadSavedFhQuote(id); } finally { _fhSavedQuotes = _fhSavedQuotes.filter((q) => q.id !== id); }
  await new Promise((r) => setTimeout(r, 120));
  return { flag: _fhNoPlanSavings, total: _fhTotal, btn: el('fhNoPlanSaveBtn').textContent, left: _fhSavedQuotes.some((q) => q.id === id) };
}, saved);
ok('reopened: flag on, button "Restore plan savings", same total, no savings line', reopened.flag === true && reopened.btn === 'Restore plan savings' && Math.abs(reopened.total - onS.total) < 0.005 && !reopened.left, reopened);
s = await state();
ok('reopened: no savings line', s.savings === 0, s.lines);
const auto = await page.evaluate(async (st) => {
  resetFHQuote();
  localStorage.setItem('bw_as_cem', 'null');
  localStorage.setItem('bw_as_fh', JSON.stringify(st));
  restoreAutosave();
  await new Promise((r) => setTimeout(r, 120));
  return { flag: _fhNoPlanSavings, total: _fhTotal };
}, saved);
ok('session (autosave) restore keeps the flag', auto.flag === true && Math.abs(auto.total - onS.total) < 0.005, auto);
const old = await page.evaluate(async (st) => {
  const o = JSON.parse(JSON.stringify(st)); delete o.noPlanSavings;
  resetFHQuote(); _bwRestoreFhState(o); fhUpdate();
  await new Promise((r) => setTimeout(r, 120));
  return { flag: _fhNoPlanSavings, total: _fhTotal };
}, saved);
ok('an old save (no flag) opens with the savings on, as today', old.flag === false && Math.abs(old.total - pre.total) < 0.005, old);
await click();
const offSaved = await page.evaluate(() => { const a = captureFhState(); return { has: 'noPlanSavings' in a }; });
await click();
const offSaved2 = await page.evaluate(() => { const a = captureFhState(); return { has: 'noPlanSavings' in a }; });
ok('flag off: saved state has no noPlanSavings key (saves exactly as before)', offSaved.has === true && offSaved2.has === false, [offSaved, offSaved2]);

console.log('\n6. Package change and reset clear the flag');
await build({ plan: 'burial', key: '4900' });
await click();
await page.evaluate(() => { el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); });
s = await state();
ok('picking another package: savings back on, button "Remove plan savings"', s.flag === false && s.savings > 0 && s.btn === 'Remove plan savings', s);
await click();
await page.evaluate(() => resetFHQuote());
s = await state();
ok('resetFHQuote clears the flag and hides the button', s.flag === false && s.btn === '', s);

console.log('\n7. Combined builder FH pull');
await build({ plan: 'direct', key: '3535' });
const pull0 = await page.evaluate(() => { pullFuneral(); return { total: _combFhTotal, disc: _combFhLines.filter((l) => l.isDiscount).length }; });
await click();
const pull1 = await page.evaluate(() => ({ total: _combFhTotal, fh: _fhTotal, disc: _combFhLines.filter((l) => l.isDiscount).length, model: JSON.stringify(bwCombQuoteModel()) }));
ok('pulled FH quote follows the toggle: no savings line, total = FH total (+$470)', pull1.disc === 0 && pull0.disc === 1 && pull1.total === pull1.fh && Math.abs(pull1.total - pull0.total - 470) < 0.005, [pull0, pull1.total, pull1.disc]);
ok('combined family model has no savings line', !/Discount/.test(pull1.model), pull1.model.slice(0, 160));
await click();
const pull2 = await page.evaluate(() => ({ total: _combFhTotal, disc: _combFhLines.filter((l) => l.isDiscount).length }));
ok('restored: combined pull back to the original total with the savings line', pull2.total === pull0.total && pull2.disc === 1, pull2);
await page.evaluate(() => { resetFHQuote(); if (typeof clearAutosave === 'function') clearAutosave(); });

ok('no page errors', errs.length === 0, errs);
clearTimeout(killer);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
