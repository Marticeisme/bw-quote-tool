// Gap list #5 (12/21): an at-need cemetery quote gets no pre-need promotion money (Q4 incentives,
// Family 45-Day). It used to price them and only warn. The row now gives $0 with the warning kept
// (and a row note); nothing prints. The Veteran Space Credit DOES apply at need (ruling 11/29:
// "regardless of pre-need or at need") and manager discounts are unchanged.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (modes, atNeed) => page.evaluate(({ modes, atNeed }) => {
  __G.fresh();
  __G.garden(/^Garden 12 – Good Shepherd/);
  // 12/21 (batch 2, gap #16): Q4 Cremation is for cremation placements only, so its rows get an
  // urn burial in the lawn space instead of the casket burial (which now gives $0 pre-need too).
  const crem = modes.some(([m]) => m === 'promo_crem');
  document.getElementById(crem ? 'qUrnArrange' : 'qBurialArrange').checked = true;
  // Switch first (switching strips promo rows), then add the rows, as a counselor can.
  if (atNeed) { document.getElementById('cemTypeAN').checked = true; bwNeedToggle('cem'); }
  modes.forEach(([m, a]) => {
    const row = __G.addDisc(m, a);
    if (m === 'promo_veteran') row.querySelector('.disc-dd214').checked = true;
    if (m === 'promo_family45') { const t = new Date(Date.now() - 10 * 864e5); row.querySelector('.disc-f45-date').value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  });
  const r = __G.read();
  r.notes = [...document.querySelectorAll('#cemDiscountList .disc-staff-note')].map((n) => n.textContent);
  r.q4Note = getComputedStyle(document.getElementById('aprilPromoNote')).display;
  r.space = r.lines.filter((l) => /Good Shepherd/.test(l.label)).reduce((a, l) => a + l.amount, 0);
  return r;
}, { modes, atNeed });

console.log('\n1. Pre-need promotions give $0 at need');
for (const m of ['promo_burial', 'promo_crem', 'promo_property', 'promo_family45']) {
  const pn = await build([[m]], false);
  const an = await build([[m]], true);
  ok(m + ': priced pre-need (control)', pn.disc > 0, pn.disc);
  ok(m + ': $0 at need', an.disc === 0, an.discLabels);
  ok(m + ': row note at need', an.notes.some((n) => /at-need|at need|pre-need only/i.test(n)), an.notes);
}

console.log('\n2. The warning stays, and says the rows are not applied');
{
  const an = await build([['promo_burial']], true);
  ok('warning shown', /not eligible/i.test(an.warn) && /\$0/.test(an.warn), an.warn);
  ok('Q4 incentive note hidden at need', an.q4Note === 'none', an.q4Note);
}

console.log('\n3. Veteran Space Credit and manager discounts still apply at need');
{
  const vet = await build([['promo_veteran']], true);
  ok('Veteran credit at need', near(vet.disc, Math.min(5995, vet.space), 0.01), { disc: vet.disc, space: vet.space });
  const both = await build([['promo_veteran'], ['promo_burial']], true);
  ok('Veteran + Q4 at need: only the Veteran credit', near(both.disc, vet.disc, 0.01), both.discLabels);
  const mgr = await build([['flat_exempt', 300]], true);
  ok('manager $300 exempt at need', near(mgr.disc, 300), mgr.disc);
}

console.log('\n4. A saved at-need quote that carries a Q4 row reopens at $0 for it');
{
  const r = await page.evaluate(() => {
    __G.fresh();
    __G.garden(/^Garden 12 – Good Shepherd/);
    document.getElementById('cemTypeAN').checked = true; bwNeedToggle('cem');
    restoreDiscountRows('cemDiscountList', [{ 'disc-mode': 'promo_burial' }]);
    return __G.read();
  });
  ok('restored Q4 row: $0', r.disc === 0, r.discLabels);
}

console.log('\n5. Family print at need: no promotion line, no staff text');
{
  await build([['promo_burial']], true);
  const t = await printText();
  ok('no Q4 / O&C credit line', !/off burial property|O&C credit|Burial O&C/i.test(t), t.slice(0, 400));
  ok('no staff note', !/not applied|pre-need promotions/i.test(t));
}

await done();
