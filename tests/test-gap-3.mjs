// Gap list #3 (12/21): an "Exempt only" discount (% or $) never comes off the Endowment Care Fund
// or 2nd/3rd interment rights (and their ECF). The app never discounts those, by anything.
// Martice 12/21 on the open case: "cap it at the exempt total" = an exempt-only discount stops at
// the exempt items it may come off (after ECF and rights, less what promotions already took). No
// spill onto taxed items, so it never lowers sales tax. A short staff note says how much was not
// applied; it never prints on the family quote.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

// G11 lawn space + a 2nd right + the Standard burial package: exempt items include the ECF, the
// second right and its ECF; taxable = vault + setting.
const build = (discs, extra) => page.evaluate(({ discs, extra }) => {
  __G.fresh();
  __G.garden(/^Garden 11 – Garden of Devotion \(Good\)/);
  document.getElementById('q2ndRight').checked = true;
  document.getElementById('qBurialArrange').checked = true;
  if (extra && extra.atNeed) { document.getElementById('cemTypeAN').checked = true; bwNeedToggle('cem'); }
  discs.forEach(([m, a]) => { const r = __G.addDisc(m, a); if (m === 'promo_veteran') r.querySelector('.disc-dd214').checked = true; });
  const r = __G.read();
  r.notes = [...document.querySelectorAll('#cemDiscountList .disc-staff-note')].map((n) => n.textContent);
  r.eligible = r.exemptSub - r.ecf - r.rights;
  return r;
}, { discs, extra });

const base = await build([]);
ok('scenario has ECF and a 2nd right', base.ecf > 0 && base.rights > 0, base);

console.log('\n1. 10% exempt comes off the exempt items EXCEPT the ECF and the 2nd right');
{
  const r = await build([['percent_exempt', 10]]);
  ok('discount = 10% of (exempt - ECF - 2nd right and its ECF)', near(r.disc, 0.10 * r.eligible, 0.01), { disc: r.disc, eligible: r.eligible, exempt: r.exemptSub });
  ok('it is not 10% of all exempt items (the old base)', !near(r.disc, 0.10 * r.exemptSub, 0.01), r.disc);
  ok('tax unchanged by an exempt discount', near(r.tax, base.tax, 0.01), { tax: r.tax, base: base.tax });
}

console.log('\n2. $ exempt bigger than the eligible items is capped there, never on ECF/rights/taxed');
{
  const r = await build([['flat_exempt', 99999]]);
  ok('discount = the eligible exempt items', near(r.disc, r.eligible, 0.01), { disc: r.disc, eligible: r.eligible });
  ok('tax unchanged (no spill onto merchandise)', near(r.tax, base.tax, 0.01), { tax: r.tax, base: base.tax });
  ok('total = taxed items + tax + ECF + rights', near(r.total, base.taxableSub + base.tax + base.ecf + base.rights, 0.02), { total: r.total });
  ok('staff warning says how much was not applied', /not applied/i.test(r.warn), r.warn);
  ok('row note on the capped row', r.notes.some((n) => /not applied/i.test(n)), r.notes);
  const txt = await printText();
  ok('family print has no staff note', !/not applied|Capped|exempt items/i.test(txt), txt.slice(0, 300));
  ok('family print still shows the ECF line', /Endowment Care Fund/i.test(txt));
}

console.log('\n3. Two exempt rows together stop at the eligible items');
{
  const r = await build([['flat_exempt', 1000], ['flat_exempt', 99999]]);
  ok('sum = eligible exempt items', near(r.disc, r.eligible, 0.01), { disc: r.disc, eligible: r.eligible });
  ok('first row kept whole', r.discLabels.length === 2, r.discLabels);
  ok('tax unchanged', near(r.tax, base.tax, 0.01));
}

console.log('\n4. Promotion first, then a big exempt discount: together they stop at the eligible items');
{
  const vet = await build([['promo_veteran'], ['flat_exempt', 99999]]);
  ok('Veteran + exempt-only = eligible items', near(vet.disc, vet.eligible, 0.01), { disc: vet.disc, eligible: vet.eligible });
  ok('tax unchanged (app bughunt F4)', near(vet.tax, base.tax, 0.01), { tax: vet.tax, base: base.tax });
  const q4 = await build([['promo_burial'], ['flat_exempt', 99999]]);
  ok('Q4 Burial + exempt-only = eligible items', near(q4.disc, q4.eligible, 0.01), { disc: q4.disc, eligible: q4.eligible });
}

console.log('\n5. A discount that fits is unchanged');
{
  const r = await build([['flat_exempt', 250]]);
  ok('$250 exempt = $250', near(r.disc, 250), r.disc);
  ok('no warning', !/not applied/i.test(r.warn), r.warn);
  ok('no row note', r.notes.length === 0, r.notes);
}

await done();
