// Gap list #16 (12/21): Q4 Cremation 20% is for CREMATION PLACEMENTS only (Martice 12/18 ruling;
// app r95m fx95a "Q4C"). Cremation property (urn gardens, scattering) and niches as before; a lawn
// space only when the quote places an urn there (lawn spaces not taken by a casket opening, up to
// the number of urn inurnments). Never a casket placement (lawn casket burial, crypt, private
// estate), never 2nd/3rd rights. Not applied -> $0 + a staff note on the row.
// Before: the Cremation row gave 20% on ANY lawn space (casket burial included) and 10% on crypts.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  if (o.garden) __G.garden(new RegExp(o.garden));
  if (o.gqty) document.getElementById('qGardenQty').value = String(o.gqty);
  if (o.burial) document.getElementById('qBurialArrange').checked = true;
  if (o.urn) document.getElementById('qUrnArrange').checked = true;
  if (o.second) document.getElementById('q2ndRight').checked = true;
  if (o.niche) { document.getElementById('qNichePrice').value = String(o.niche); document.getElementById('qNicheGlass').checked = true; }
  if (o.maus) document.getElementById('qMausPrice').value = String(o.maus);
  if (o.lawnOC) document.getElementById('qOCLawnSingle').checked = true;
  const row = __G.addDisc(o.mode || 'promo_crem');
  const r = __G.read();
  r.note = (row.querySelector('.disc-staff-note') || {}).textContent || '';
  return r;
}, o);

console.log('\n1. A lawn space with an urn placed in it: 20% + the $500 cremation O&C credit');
{
  const r = await build({ garden: '^Garden 19 – Rock of Ages', urn: true });
  ok('G19 + urn burial + Q4 Cremation = -$2,299.00 (app case)', near(r.disc, 2299), { disc: r.disc, labels: r.discLabels });
  ok('label names the lawn space for the urn', r.discLabels.some((l) => /20% off the lawn space for the urn/.test(l)), r.discLabels);
  const r2 = await build({ garden: '^Garden 19 – Rock of Ages', urn: true, second: true });
  ok('a 2nd right is never in the base (still -$2,299.00)', near(r2.disc, 2299), r2.disc);
}

console.log('\n2. A casket placement never gets Q4 Cremation');
{
  const r = await build({ garden: '^Garden 19 – Rock of Ages', burial: true });
  ok('G19 + standard (casket) burial + Q4 Cremation = $0', r.disc === 0, r.discLabels);
  ok('staff note: cremation placements only', /cremation placements only/i.test(r.note), r.note);
  const s = await build({ garden: '^Garden 19 – Rock of Ages' });
  ok('lawn space alone (no urn placement) = $0', s.disc === 0, s.discLabels);
  const c = await build({ maus: 20000 });
  ok('mausoleum crypt + Q4 Cremation = $0 (was 10%)', c.disc === 0, c.discLabels);
  const e = await build({ garden: '^Family Estates – 2-Space Lot', urn: true });
  ok('private estate + urn package = $0 (estates are casket property)', e.disc === 0, e.discLabels);
}

console.log('\n3. Mixed: two lawn spaces, one casket and one urn = one space at 20%');
{
  const r = await page.evaluate(() => {
    __G.fresh(); __G.garden(/^Garden 19 – Rock of Ages/);
    document.getElementById('qGardenQty').value = '2';
    document.getElementById('qBurialArrange').checked = true;
    document.getElementById('qUrnArrange').checked = true;
    __G.addDisc('promo_crem');
    return __G.read();
  });
  ok('2 x G19, 1 casket + 1 urn: 20% of ONE space + $500 = -$2,299.00', near(r.disc, 2299), { disc: r.disc, labels: r.discLabels });
}

console.log('\n4. Cremation property and niches are unchanged');
{
  const rose = await build({ garden: '^Rose Urn Garden', urn: true });
  ok('Rose Urn Garden + urn package = -$1,379.00 (20% of 4,395 + $500)', near(rose.disc, 1379), rose.disc);
  const n = await build({ niche: 5000 });
  ok('niche $5,000 + glass front = -$1,500.00 (20% + $500)', near(n.disc, 1500), n.disc);
}

console.log('\n5. Q4 Burial / Property Only rows are not touched by this rule');
{
  const b = await build({ garden: '^Garden 19 – Rock of Ages', burial: true, mode: 'promo_burial' });
  ok('G19 + casket burial + Q4 Burial = 10% + $1,000 = -$1,899.50', near(b.disc, 1899.5), b.disc);
  const p = await build({ maus: 20000, mode: 'promo_property' });
  ok('crypt + Q4 Property Only still 10%', near(p.disc, 2000), p.disc);
}

console.log('\n6. Family print');
{
  await build({ garden: '^Garden 19 – Rock of Ages', urn: true });
  const t = await printText();
  ok('family quote shows -$2,299.00', /2,299\.00/.test(t), t.slice(0, 600));
  await build({ garden: '^Garden 19 – Rock of Ages', burial: true });
  const t2 = await printText();
  ok('casket quote prints no Q4 Cremation discount and no staff note', !/cremation placements only/i.test(t2) && !/20% off/i.test(t2));
}

await done();
