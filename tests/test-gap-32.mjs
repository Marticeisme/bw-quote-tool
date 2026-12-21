// Gap #32: the funeral home Compare screen showed the CEMETERY financing estimate (10% down, 60
// months) under each FH option. Funeral home arrangements are paid through WA Maxima, not that
// grid, so the FH options show no monthly estimate (the printed FH comparison was already clean).
// The cemetery Compare screen keeps its estimate. Fake Firebase only; nothing is saved.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(async () => {
  const out = {};
  show('fh-quote', null);
  resetFHQuote(); resetCemQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  const p2 = el('fhCmpB_plan');
  p2.value = [...p2.options].find(o => (o.value || '').split('|').length >= 3).value;
  calcFhBTotal(); fhCompareUpdate();
  out.a = el('fhCmpA_monthly').textContent.trim();
  out.b = el('fhCmpB_monthly').textContent.trim();
  out.aTotal = _fhTotal; out.bTotal = calcFhBTotal().total;
  // The cemetery compare keeps its estimate
  out.cemEst = typeof finEstimateText === 'function' ? finEstimateText(10000) : '';
  return out;
});

ok('both FH options are priced', r.aTotal > 0 && r.bTotal > 0, r);
ok('FH Option A shows no financing estimate', r.a === '', r.a);
ok('FH Option B shows no financing estimate', r.b === '', r.b);
ok('the cemetery estimate text still exists for the cemetery compare', /\/mo/.test(r.cemEst), r.cemEst);
await done();
