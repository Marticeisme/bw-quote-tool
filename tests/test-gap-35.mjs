// Gap list #35 (12/21): a crypt can be marked "already owned", like a ground space or a niche (app
// Guide p.28: any space can be marked owned). Owned = the crypt price and its ECF stay off the quote;
// the entombment arrangement still prices; a typed price still prices an additional right; no Q4 /
// 45-Day / Veteran property discount or O&C credit is earned by an owned crypt; the Existing Plans
// Promotion (owned space only) applies.
// Not built in this batch (see batch4_NOTES.md): two different lawn spaces on one quote.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  document.getElementById('qMausName').value = 'Garden Court Mausoleum';
  bwSpaceBuildingChanged('maus');
  document.getElementById('qMausPrice').value = String(o.price || 0);
  document.getElementById('qMausOwned').checked = !!o.owned;
  document.getElementById('qMausOutdoor').checked = true;
  if (o.addRight) document.getElementById('qMausAddRight').value = String(o.addRight);
  if (o.disc) __G.addDisc(o.disc);
  const r = __G.read();
  r.ownedRow = !!document.getElementById('qMausOwnedRow');
  return r;
}, o);
const has = (r, re) => r.lines.filter((l) => !l.isDiscount && re.test(l.label));

console.log('\n1. The box exists');
{
  const r = await build({ price: 21995 });
  ok('"Crypt already purchased?" row in the Mausoleum group', r.ownedRow);
  ok('not owned: crypt $21,995 + ECF $2,199.50 on the quote', has(r, /^Garden Court Mausoleum/).length === 1 && has(r, /Mausoleum ECF/).length === 1);
}

console.log('\n2. Owned crypt');
{
  const r = await build({ price: 21995, owned: true });
  ok('no crypt line, no crypt ECF', has(r, /^Garden Court Mausoleum|Mausoleum ECF/).length === 0, r.lines.map((l) => l.label));
  ok('entombment arrangement still priced (recording + entombment + inscription)', has(r, /Entombment|Recording|niche front|Inscription|Name and dates/i).length >= 2, r.lines.map((l) => l.label));
  const t = await printText();
  ok('family quote does not print the owned crypt price or its ECF', !/21,995/.test(t) && !/Mausoleum ECF/.test(t), t.slice(0, 500));
  const blank = await build({ price: 0, owned: true });
  ok('owned with no price typed: arrangement still priced', near(blank.total, r.total), { a: blank.total, b: r.total });
  const ar = await build({ price: 21995, owned: true, addRight: 1 });
  ok('additional right still prices from the typed price: $10,997.50 + $1,099.75', near(ar.total - r.total, 10997.5 + 1099.75), ar.total - r.total);
}

console.log('\n3. Promotions');
{
  const q = await build({ price: 21995, owned: true, disc: 'promo_burial' });
  ok('Q4 Burial: no property discount, no O&C credit on an owned crypt', near(q.disc, 0), { disc: q.disc, labels: q.discLabels });
  const v = await build({ price: 21995, owned: true, disc: 'promo_veteran' });
  ok('Veteran credit: nothing off an owned crypt', near(v.disc, 0), v.disc);
  const x = await build({ price: 21995, owned: true, disc: 'promo_existing' });
  ok('Existing Plans Promotion applies with an owned crypt', x.disc > 0, { disc: x.disc, labels: x.discLabels });
  const n = await build({ price: 21995, owned: false, disc: 'promo_burial' });
  ok('not owned: Q4 Burial still gives 10% + O&C credit', n.disc > 2199, n.disc);
}

await done();
