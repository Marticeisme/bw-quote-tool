// Gap list #22 (12/21): Existing Plans Promotion (Martice 12/17-12/18 rulings; app r93m fx93a,
// r94m fx94a). For a family that already OWNS a space: 15% off the burial merchandise (taxed:
// vault, vault setting, every marker item) and services (not taxed: opening and closing, recording),
// pre-need only. Never the space, ECF or rights, never the $325 deed transfer fee, never funeral
// home items. The merchandise part lowers the tax; the services part does not. Ends 1/31/2027
// (a label only: no automatic date switch on the website). Its 0% / 60 mo / 10% down ACH financing
// runs to the same 1/31/2027 as the Q4 special already on the website.
// App cases (tax 10.4%): XPM 3,772.44 / DXP 2,778.98 / XPN 11,880.00 / XMK (all marker items).
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  if (o.atneed) { const an = document.getElementById('cemTypeAN'); if (an) { an.checked = true; cemQuoteTypeChange(); } }
  __G.garden(new RegExp(o.garden || '^Garden 19 – Rock of Ages'));
  if (o.owned !== false) document.getElementById('qSpaceOwned').checked = true;
  if (o.urn !== false) document.getElementById('qUrnArrange').checked = true;
  if (o.lawnOC) document.getElementById('qOCLawnSingle').checked = true;
  if (o.deed) document.getElementById('qDeedChange').checked = true;
  if (o.marker) markerItems.push({ name: 'Flush Granite 12"x8"x4" — Group 1 Non-Tariffed', price: 910, install: 495, qty: 1 });
  if (o.tent) document.getElementById('qAfter3').checked = true;
  const row = __G.addDisc('promo_existing');
  const r = __G.read();
  r.note = (row.querySelector('.disc-staff-note') || {}).textContent || '';
  r.optText = (row.querySelector('.disc-mode option[value="promo_existing"]') || {}).textContent || '';
  r.merchDisc = r.lines.filter((l) => l.isDiscount && /Existing Plans/.test(l.label)).length;
  return r;
}, o);

console.log('\n1. Owned lawn space + urn package + flush granite marker (app XPM)');
{
  const r = await build({ marker: true });
  ok('picker offers the Existing Plans Promotion with its end date', /Existing Plans/.test(r.optText) && /1\/31\/2027|January 31, 2027/.test(r.optText), r.optText);
  ok('discount -$620.25 (15% of 2,915 merchandise + 15% of 1,220 services)', near(r.disc, 620.25), { disc: r.disc, labels: r.discLabels });
  ok('tax $257.69 (merchandise part lowers the tax)', near(r.tax, 257.69), r.tax);
  ok('total $3,772.44', near(r.total, 3772.44), r.total);
}

console.log('\n2. The $325 deed transfer fee is never discounted (app DXP)');
{
  const r = await build({ deed: true });
  ok('discount -$409.50 (fee not in it)', near(r.disc, 409.5), r.disc);
  ok('total $2,778.98', near(r.total, 2778.98), r.total);
}

console.log('\n3. Only for a space the family already owns (app XPN)');
{
  const r = await build({ garden: '^Garden 11 – Garden of Devotion \\(Good\\)', owned: false, urn: false, lawnOC: true });
  ok('new space: $0', r.disc === 0, r.discLabels);
  ok('staff note: only with Space already owned', /already own/i.test(r.note), r.note);
  ok('total $11,880.00', near(r.total, 11880), r.total);
}

console.log('\n4. Other services are not in it (after-3 surcharge)');
{
  const r = await build({ tent: true });
  ok('urn package only is discounted: -$409.50', near(r.disc, 409.5), r.disc);
}

console.log('\n5. Pre-need only');
{
  const r = await build({ atneed: true });
  ok('at need: $0', r.disc === 0, r.discLabels);
}

console.log('\n6. Family print');
{
  await build({ marker: true });
  const t = await printText();
  ok('family quote names the Existing Plans Promotion', /Existing Plans Promotion/.test(t), t.slice(0, 900));
  ok('family quote shows -$620.25', /620\.25/.test(t));
  ok('total $3,772.44 printed', /3,772\.44/.test(t));
}

await done();
