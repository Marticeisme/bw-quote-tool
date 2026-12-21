// Gap list #11 (12/21): Garden 21 lawn crypt packages (Martice 12/05 + 9/24 rulings; app r42
// packages). A lawn crypt already holds its two in-ground vaults, so a burial there takes NO
// burial vault and NO setting. Two placements, one per person:
//   1st placement (bottom) = Double Depth O&C (1st) $2,085 + recording $235
//   2nd placement (top)    = Double Depth O&C (2nd) $1,535 + recording $235
// Before: the Standard Burial box on a lawn crypt added the $2,305 Monticello vault + $685 setting
// + the single-depth O&C, with no warning. Q4 Burial on a lawn crypt with both placements gives
// ONE $1,000 O&C credit (Martice 12/18 "One credit").
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  __G.garden(new RegExp(o.garden || '^Garden 21 – Lawn Crypt'));
  document.getElementById('qBurialArrange').checked = true;
  if (o.p2off && document.getElementById('qBALC2')) document.getElementById('qBALC2').checked = false;
  if (o.p1off && document.getElementById('qBALC1')) document.getElementById('qBALC1').checked = false;
  (o.disc || []).forEach((m) => __G.addDisc(m));
  const r = __G.read();
  const vis = (id) => { const e = document.getElementById(id); return !!e && e.offsetParent !== null; };
  r.vis = { lc1: vis('qBALC1'), lc2: vis('qBALC2'), vault: vis('qBAItemVault'), setting: vis('qBAItemSetting') };
  r.pkgDisp = (document.getElementById('qBurialArrangeDisp') || {}).textContent || '';
  r.note = (document.getElementById('qBurialArrangeNote') || {}).textContent || '';
  return r;
}, o);
const has = (r, re) => r.lines.filter((l) => !l.isDiscount && re.test(l.label));
const sum = (a) => a.reduce((s, l) => s + l.amount, 0);

console.log('\n1. Lawn crypt + Standard Burial = the two lawn-crypt placements, no vault, no setting');
{
  const r = await build({});
  ok('no burial vault line', has(r, /Burial Vault$|Monticello Burial Vault/).length === 0, r.lines.map((l) => l.label));
  ok('no burial vault setting line', has(r, /Burial Vault Setting/).length === 0);
  ok('no single-depth O&C', has(r, /Single Depth/).length === 0);
  ok('1st placement: Double Depth (1st) $2,085', near(sum(has(r, /Double Depth \(1st\)/)), 2085));
  ok('2nd placement: Double Depth (2nd) $1,535', near(sum(has(r, /Double Depth \(2nd\)/)), 1535));
  ok('one recording per placement: 2 x $235', near(sum(has(r, /^Recording Fee/)), 470), has(r, /^Recording Fee/));
  ok('quote total = 14,000 + 2,100 ECF + 2,085 + 1,535 + 470 = $20,190.00', near(r.total, 20190), r.total);
  ok('package shows $4,090', /4,090/.test(r.pkgDisp), r.pkgDisp);
  ok('placement boxes shown, vault + setting boxes hidden', r.vis.lc1 && r.vis.lc2 && !r.vis.vault && !r.vis.setting, r.vis);
  ok('staff note says the vaults come with the crypt', /vault/i.test(r.note) && /lawn crypt/i.test(r.note), r.note);
}

console.log('\n2. One placement only');
{
  const r = await build({ p2off: true });
  ok('1st only: $2,085 + $235', near(sum(has(r, /Double Depth|^Recording Fee/)), 2320) && has(r, /\(2nd\)/).length === 0);
  const r2 = await build({ p1off: true });
  ok('2nd only: $1,535 + $235', near(sum(has(r2, /Double Depth|^Recording Fee/)), 1770) && has(r2, /\(1st\)/).length === 0);
}

console.log('\n3. Q4 Burial on a lawn crypt with both placements = ONE O&C credit');
{
  const r = await build({ disc: ['promo_burial'] });
  ok('10% of $14,000 + one $1,000 credit = -$2,400.00', near(r.disc, 2400), { disc: r.disc, labels: r.discLabels });
}

console.log('\n4. Other gardens keep the standard burial package');
{
  const r = await build({ garden: '^Garden 19 – Rock of Ages' });
  ok('G19: Monticello vault + setting + single depth + recording', has(r, /Monticello Burial Vault/).length === 1 && has(r, /Burial Vault Setting/).length === 1 && has(r, /Single Depth/).length === 1);
  ok('G19: no lawn-crypt placements', has(r, /Double Depth/).length === 0);
  ok('G19: placement boxes hidden, vault box shown', !r.vis.lc1 && r.vis.vault, r.vis);
}

console.log('\n5. Family print');
{
  await build({});
  const t = await printText();
  ok('prints the double-depth openings', /Double Depth/.test(t), t.slice(0, 500));
  ok('prints no burial vault or setting', !/Monticello Burial Vault|Burial Vault Setting/.test(t));
  ok('staff note not printed', !/come with the crypt/i.test(t));
}

await done();
