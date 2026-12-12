// Martice 12/12, staff-only warnings on the FH builder and the Combined builder's FH pull panel:
//  - "it should definitely warn when no container is selected" and, for packages, "a warning should
//    pop up if a package is selected and a casket isn't on the quote at all ... i don't want it to
//    physically remove". Cremation plan with savings and no container / cremation casket / rental
//    from BW: ONE plan-savings warning. Cremation quote otherwise (savings off, Direct Cremation billed
//    separately, no plan with cremation services): the plain container warning. Burial package with
//    savings and no casket: the plan-savings casket warning. "Trayview from $480" is read from the
//    Cremation Container picker (cheapest true container).
//  - Screen only: never a quote line, never saved, never on the family quote / PDF / Family Packet
//    model, text quote, copy text or compare print; money unchanged.
//
// Fake Firebase only; nothing here saves, persists, logs history or stamps an export.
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
const PLAIN = 'No cremation container on this quote. Add one (' + CHEAP + ') or note that the family is providing one.';
const PLAN_CREM = "This plan's savings apply only when the cremation container or casket is bought from Bonney Watson. None is on this quote yet. Add one (" + CHEAP + ') or, if the family is providing their own, remove the plan savings.';
const PLAN_CASKET = "This plan's savings apply only when the casket is bought from Bonney Watson. No casket is on this quote yet. If the family is providing their own, remove the plan savings.";

// Build one FH quote; return the warning state on the FH builder and the Combined pull panel.
async function run(spec) {
  return page.evaluate(async (spec) => {
    const SEL = { burial: 'fhBurialPlan', crem: 'fhCremPlan', direct: 'fhDirectCremPlan', dburial: 'fhDirectBurialPlan', terra: 'fhTerraPlan', ship: 'fhShipPlan', disinter: 'fhDisinterPlan' };
    show('fh-quote', null);
    resetFHQuote();
    el('fhClientName').value = 'ZZ TEST No Container';
    if (spec.plan) { el(SEL[spec.plan]).value = spec.key; fhPlanChange(spec.plan); }
    if (spec.zeroRow) {   // a package line taken out: the slot rule removes the plan savings
      el('fhPlanItems').querySelectorAll('.plan-item-row').forEach((row) => { if (row.querySelector('.pi-label').value === spec.zeroRow) row.querySelector('.pi-amount').value = '0'; });
    }
    if (spec.check) spec.check.forEach((id) => { el(id).checked = true; });
    if (spec.cc) el('fhCremContainer').value = spec.cc;
    if (spec.rental) el('fhRentalCasket').value = spec.rental;
    if (spec.casket) { const c = CASKET_DATA.find((x) => x.i === spec.casket); el('fhCasketSearch').value = c.n + ' (#' + c.i + ')'; el('fhCasket').value = String(c.p); fhCasketAdd(); }
    if (spec.custom) {
      addFhLine();
      const rows = el('fhCustomLines').querySelectorAll('.custom-line-row'), row = rows[rows.length - 1];
      row.querySelector('.cl-desc').value = spec.custom[0];
      row.querySelector('.cl-amt').value = String(spec.custom[1]);
    }
    fhUpdate();
    await new Promise((r) => setTimeout(r, 150));
    const n = el('fhNoContainerNote'), k = el('fhPlanCasketNote');
    _syncCombinedFuneral();
    const c = el('combFhNoContainerNote');
    const disc = _fhLines.filter((l) => l.isDiscount && / Discount/.test(l.label)).reduce((t, l) => t - l.amount, 0);
    return {
      planType: _activePlanType, planKey: _activePlanKey, savings: disc,
      cont: n.style.display !== 'none' ? n.textContent : '',
      casket: k.style.display !== 'none' ? k.textContent : '',
      comb: c.style.display !== 'none' ? c.textContent : '',
      noPrint: n.classList.contains('no-print') && k.classList.contains('no-print') && c.classList.contains('no-print'),
    };
  }, spec);
}
const only = (r, want, where) => (where === 'casket' ? r.casket === want && r.cont === '' : r.cont === want && r.casket === '') && r.comb === want;
const quiet = (r) => r.cont === '' && r.casket === '' && r.comb === '';

console.log('\n1. Cheapest container comes from the picker data');
const cheap = await page.evaluate(() => {
  const opts = [...el('fhCremContainer').options].filter((o) => parseFloat(o.value) > 0)
    .filter((o) => { const m = /\(#(\d+)\)/.exec(o.text); return !(m && CASKET_DATA.some((c) => c.i === m[1])); });
  const min = opts.reduce((a, o) => (!a || parseFloat(o.value) < parseFloat(a.value) ? o : a), null);
  return { text: min.text, value: min.value, helper: _fhCheapestContainer() };
});
ok('cheapest true container is Trayview $480 (#242414)', /^Trayview Cremation Container \(#242414\)/.test(cheap.text) && parseFloat(cheap.value) === 480, cheap);
ok('helper reads "' + CHEAP + '"', cheap.helper === CHEAP, cheap);

console.log('\n2. Cremation plan with savings and nothing from BW: ONE plan-savings warning');
let r = await run({ plan: 'crem', key: '4995' });
ok('Memorial Service Cremation Plan: plan warning (FH + Combined), no casket note', r.planKey === '4995' && r.savings > 0 && only(r, PLAN_CREM), r);
ok('all three notes are no-print', r.noPrint, r);
r = await run({ plan: 'crem', key: '6725' });
ok('Viewing & Funeral Plan (Cremation): plan warning', only(r, PLAN_CREM), r);
r = await run({ plan: 'crem', key: '4040' });
ok('Basic Cremation with ID Viewing Plan: plan warning', only(r, PLAN_CREM), r);
r = await run({ plan: 'crem', key: '4995', custom: ['Cremation container (family provided)', 0] });
ok('family-provided note does not clear it while the savings are on', only(r, PLAN_CREM), r);

console.log('\n3. Cremation plan: a container, cremation casket or rental from BW clears it');
r = await run({ plan: 'crem', key: '4995', cc: '480' });
ok('+ Trayview: no warning', quiet(r), r);
r = await run({ plan: 'crem', key: '4995', cc: '1610' });
ok('+ Grey Doeskin (#147970) from the cremation list: no warning', quiet(r), r);
r = await run({ plan: 'crem', key: '4995', cc: '4695' });
ok('+ Clifton (#263630) from the cremation list: no warning', quiet(r), r);
r = await run({ plan: 'crem', key: '4995', casket: '147970' });
ok('+ Grey Doeskin from the casket picker: no warning', quiet(r), r);
r = await run({ plan: 'crem', key: '6725', rental: '1930' });
ok('+ rental casket ALONE (Brockton 27 Rental): no warning', quiet(r), r);

console.log('\n4. Cremation plan with the savings already off: plain container warning only');
r = await run({ plan: 'crem', key: '4995', zeroRow: 'Flower Allowance' });
ok('Memorial Service, Flower Allowance taken out (savings off): plain container warning', r.savings === 0 && only(r, PLAIN), r);
r = await run({ plan: 'crem', key: '4995', zeroRow: 'Flower Allowance', custom: ['Container (family provided)', 0] });
ok('... + family-provided note: no warning', r.savings === 0 && quiet(r), r);

console.log('\n5. Direct Cremation packages');
r = await run({ plan: 'direct', key: '3535' });
ok('Trayview Container (in the package): no warning', r.planKey === '3535' && quiet(r), r);
r = await run({ plan: 'direct', key: '3935' });
ok('Standard Brown Container (in the package): no warning', quiet(r), r);
r = await run({ plan: 'direct', key: '3055c' });
ok('Customer-Provided Container: no warning', quiet(r), r);
r = await run({ plan: 'direct', key: '3055b' });
ok('BW Container (billed separately), none picked: plain container warning', only(r, PLAIN), r);
r = await run({ plan: 'direct', key: '3055b', cc: '595' });
ok('BW Container (billed separately) + Baden: no warning', quiet(r), r);

console.log('\n6. Cremation quote without a plan');
r = await run({ check: ['fhCremProcessing'] });
ok('no plan, Cremation & Processing, no container: plain container warning', r.planType === '' && only(r, PLAIN), r);
r = await run({ check: ['fhCremProcessing'], cc: '480' });
ok('... + Trayview: no warning', quiet(r), r);
r = await run({ check: ['fhCremProcessing'], custom: ['Container (family provided)', 0] });
ok('... + family-provided note: no warning', quiet(r), r);
r = await run({});
ok('no plan, nothing cremation: no warning', r.planType === '' && quiet(r), r);

console.log('\n7. Burial packages with savings and no casket: plan-savings casket warning');
r = await run({ plan: 'burial', key: '4900' });
ok('Graveside Service Plan, no casket: warns (FH + Combined)', r.savings > 0 && only(r, PLAN_CASKET, 'casket'), r);
r = await run({ plan: 'burial', key: '4900', casket: '147970' });
ok('Graveside + a casket: no warning', quiet(r), r);
r = await run({ plan: 'burial', key: '4900', rental: '2300' });
ok('Graveside + rental casket: no warning', quiet(r), r);
r = await run({ plan: 'burial', key: '4900', cc: '1610' });
ok('Graveside + Grey Doeskin from the cremation list: no warning', quiet(r), r);
r = await run({ plan: 'burial', key: '4900', cc: '480' });
ok('Graveside + Trayview container (not a casket): still warns', only(r, PLAN_CASKET, 'casket'), r);
r = await run({ plan: 'burial', key: '4900', zeroRow: 'Flower Allowance' });
ok('Graveside with the savings already off: no warning', r.savings === 0 && quiet(r), r);
r = await run({ plan: 'burial', key: '7220' });
ok('Viewing & Funeral Plan (Burial), no casket: warns', only(r, PLAN_CASKET, 'casket'), r);
r = await run({ plan: 'dburial', key: '3780b' });
ok('Direct Burial, BW Casket (billed separately), none: warns', only(r, PLAN_CASKET, 'casket'), r);
r = await run({ plan: 'dburial', key: '3780c' });
ok('Direct Burial, Customer-Provided Casket: no warning', quiet(r), r);
for (const [p, k] of [['terra', '7795'], ['ship', '4290'], ['disinter', '3540']]) {
  r = await run({ plan: p, key: k });
  ok(p + ' package: no warning', r.planKey === k && quiet(r), r);
}

console.log('\n8. Family-facing outputs never carry either warning; money and saved data untouched');
for (const [plan, sel, key] of [['crem', 'fhCremPlan', '4995'], ['burial', 'fhBurialPlan', '4900']]) {
  const fam = await page.evaluate(async ([plan, sel, key]) => {
    show('fh-quote', null);
    resetFHQuote();
    el('fhClientName').value = 'ZZ TEST No Container';
    el(sel).value = key; fhPlanChange(plan);
    fhUpdate();
    await new Promise((r) => setTimeout(r, 150));
    _syncCombinedFuneral();
    const shown = el('fhNoContainerNote').style.display !== 'none' || el('fhPlanCasketNote').style.display !== 'none';
    const out = {};
    out.lines = JSON.stringify(_fhLines);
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
    el('fhCmpB_mirror').checked = true;
    const bs = el('fhCmpB_plan');
    bs.value = [...bs.options].find((o) => o.value.indexOf(plan + '|') === 0).value;
    let cmpModel = null;
    const realPC = window._fqPrintCompare;
    window._fqPrintCompare = (m) => { cmpModel = m; };
    try { printFhCompare(); } finally { window._fqPrintCompare = realPC; }
    el('fhCmpB_mirror').checked = false; bs.value = '';
    out.comparePrint = JSON.stringify(cmpModel);
    out.saved = JSON.stringify(captureFhState());
    return { shown, out };
  }, [plan, sel, key]);
  ok(plan + ': a warning is on screen', fam.shown, fam.shown);
  const leaks = Object.entries(fam.out).filter(([, v]) => typeof v !== 'string' || !v.length || /no cremation container|savings apply only|is on this quote yet|providing (one|their own)/i.test(v)).map(([k]) => k);
  ok(plan + ': no warning text in lines, family model/HTML (print, PDF, packet), combined model/HTML, text, copy, compare, saved state', leaks.length === 0, leaks);
}

ok('no page errors', errs.length === 0, errs);
clearTimeout(killer);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
