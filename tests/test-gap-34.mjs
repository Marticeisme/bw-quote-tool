// Gap list #34 (12/21): price items the desktop app sells that the website did not.
//   Garden 7 – Lakeside Garden  $6,995 + $1,050 ECF (MIS Property Info 11/06/2026: $6,995 + $1,049.25;
//     the ECF rounded like Gardens 8, 9, 18, 21); Martice OK'd adding it 12/21.
//   Boulders (MIS Property Info 11/06/2026, ECF 10% as MIS shows it): Garden of Gethsemane boulder
//     $9,995 + $999.50; Veterans North boulders $16,495 / $23,095 / $34,095 / $45,095; Lake Urn Garden
//     boulder $12,095 + $1,209.50. An urn in a boulder: Boulder Inurnment $1,425 + recording, no urn
//     vault, no setting (urn_burial_by_section; app r43b); cremation property for Q4 Cremation.
//   Paradiso pedestal bench (Terrace Garden Memorial Path): $795 installation on grass (PCM book
//     pedestal bench install; Martice 12/14), staff switch "Going on concrete (no install)".
// Held, NOT added (see batch4_NOTES.md): the five vaults removed 7/26 and left out by Martice's
// 11/28 ruling; the bronze cylinder urn $295, LUGB 2-8 sets and the Veterans North added placement
// (on no official list found).
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  if (o.garden) __G.garden(new RegExp(o.garden));
  if (o.urn) document.getElementById('qUrnArrange').checked = true;
  if (o.burial) document.getElementById('qBurialArrange').checked = true;
  if (o.niche) {
    const n = document.getElementById('qNicheName'); n.value = o.niche; bwSpaceBuildingChanged('niche');
    const sp = document.getElementById('qNicheSpace'); sp.value = o.space; bwSpacePicked('niche');
    document.getElementById('qBenchConcrete').checked = !!o.concrete;
    document.getElementById('qNicheOwned').checked = !!o.owned;
  }
  if (o.disc) __G.addDisc(o.disc);
  const r = __G.read();
  r.ecfLbl = (document.querySelector('#qEcfRow label') || {}).textContent || '';
  r.uaNote = (document.getElementById('qUrnArrangeNote') || {}).textContent || '';
  r.burialRow = (document.getElementById('qBurialArrangeRow') || {}).style.display;
  r.benchRow = (document.getElementById('qBenchPlaceRow') || {}).style.display;
  r.benchNote = (document.getElementById('qBenchPlaceNote') || {}).textContent || '';
  return r;
}, o);
const has = (r, re) => r.lines.filter((l) => !l.isDiscount && re.test(l.label));
const sum = (a) => a.reduce((s, l) => s + l.amount, 0);

console.log('\n1. Garden 7 – Lakeside Garden');
{
  const opts = await page.evaluate(() => ({
    q: [...document.querySelectorAll('#qGarden option')].filter((o) => /^7\|/.test(o.value)).map((o) => o.value + ' ' + o.text),
    c: [...document.querySelectorAll('#cmpB_garden option')].filter((o) => /^7\|/.test(o.value)).map((o) => o.value + ' ' + o.text),
  }));
  ok('builder list: 7|6995|1050 Garden 7 – Lakeside Garden', opts.q.length === 1 && /^7\|6995\|1050 Garden 7 – Lakeside Garden \$6,995$/.test(opts.q[0]), opts.q);
  ok('compare Option B list has Garden 7 too', opts.c.length === 1 && /^7\|6995\|1050 /.test(opts.c[0]), opts.c);
  const r = await build({ garden: '^Garden 7 – Lakeside' });
  ok('space $6,995 + ECF $1,050 = $8,045.00', near(r.total, 8045) && has(r, /^Garden 7 – Lakeside Garden$/).length === 1, r.lines);
  const b = await build({ garden: '^Garden 7 – Lakeside', burial: true });
  ok('a lawn garden: Standard Burial package = Monticello + setting + recording + lawn O&C', near(sum(has(b, /Monticello Burial Vault|Burial Vault Setting|Recording|Lawn Interment/)), 2305 + 685 + 235 + 1535), b.lines);
  const t = await printText();
  ok('family quote prints Garden 7 – Lakeside Garden and the total', /Garden 7 – Lakeside Garden/.test(t) && new RegExp((b.total).toLocaleString('en-US', { minimumFractionDigits: 2 }).replace('.', '\\.')).test(t), t.slice(0, 600));
}

console.log('\n2. Boulders (MIS 11/06, 10% ECF)');
{
  const want = [
    ['^Garden of Gethsemane Boulder', 9995, 999.5],
    ['^Veterans North Boulder 1-8', 16495, 1649.5],
    ['^Veterans North Boulder 9 ', 23095, 2309.5],
    ['^Veterans North Boulder 10 or 13', 34095, 3409.5],
    ['^Veterans North Boulder 14', 45095, 4509.5],
    ['^Lake Urn Garden Boulder', 12095, 1209.5],
  ];
  for (const [re, sp, ecf] of want) {
    const r = await build({ garden: re });
    ok(re.slice(1).trim() + ': $' + sp.toLocaleString() + ' + ECF $' + ecf.toLocaleString('en-US', { minimumFractionDigits: 2 }), near(r.total, sp + ecf) && near(r.ecf, ecf), { total: r.total, ecf: r.ecf });
  }
  const r = await build({ garden: '^Garden of Gethsemane Boulder', urn: true });
  ok('ECF row reads 10%', /10%/.test(r.ecfLbl), r.ecfLbl);
  ok('urn package: Boulder Inurnment $1,425 + recording $235', near(sum(has(r, /^Boulder Inurnment$/)), 1425) && near(sum(has(r, /^Recording Fee/)), 235), r.lines);
  ok('no urn vault, no setting, no ground inurnment', has(r, /Urn Vault|Vault Setting|Ground Inurnment/).length === 0, r.lines.map((l) => l.label));
  ok('total $12,654.50, no tax', near(r.total, 9995 + 999.5 + 1425 + 235) && r.tax === 0, { total: r.total, tax: r.tax });
  ok('staff note: no vault/setting, boulder opening, bronze cylinder urn as a custom line', /no urn vault/.test(r.uaNote) && /cylinder urn/.test(r.uaNote), r.uaNote);
  ok('casket burial package row hidden on a boulder', r.burialRow === 'none', r.burialRow);
  const t = await printText();
  ok('family quote: boulder, ECF, Boulder Inurnment and $12,654.50', /Garden of Gethsemane Boulder/.test(t) && /Boulder Inurnment/.test(t) && /12,654\.50/.test(t), t.slice(0, 700));
  ok('staff note never printed', !/cylinder urn/i.test(t));
  const q = await build({ garden: '^Garden of Gethsemane Boulder', urn: true, disc: 'promo_crem' });
  ok('Q4 Cremation: 20% of $9,995 + $500 O&C credit = -$2,499.00', near(q.disc, 1999 + 500), { disc: q.disc, labels: q.discLabels });
}

console.log('\n3. Paradiso pedestal bench (Terrace Garden Memorial Path)');
{
  const r = await build({ niche: 'Terrace Garden Memorial Path', space: '|Pedestal bench|Bench 2' });
  ok('switch + note shown for a Paradiso bench', r.benchRow === 'block' && /Grass needs installation/.test(r.benchNote), r.benchRow);
  ok('install $795, taxable', near(sum(has(r, /^Paradiso Bench Installation$/)), 795) && has(r, /^Paradiso Bench Installation$/)[0].taxable, r.lines);
  ok('24,000 + 2,400 ECF + 795 + tax 82.68 = $27,277.68', near(r.total, 27277.68), r.total);
  const t = await printText();
  ok('family quote prints the installation and $27,277.68', /Paradiso Bench Installation/.test(t) && /27,277\.68/.test(t), t.slice(0, 700));
  ok('staff note never printed', !/Grass needs installation/.test(t));
  const c = await build({ niche: 'Terrace Garden Memorial Path', space: '|Pedestal bench|Bench 2', concrete: true });
  ok('going on concrete: no install, $26,400.00', has(c, /Installation/).length === 0 && near(c.total, 26400), c.total);
  const p = await build({ niche: 'Terrace Garden Memorial Path', space: '|Cremation post|Space 1' });
  ok('a cremation post: no bench switch, no install', p.benchRow === 'none' && has(p, /Installation/).length === 0);
  const o = await build({ niche: 'Terrace Garden Memorial Path', space: '|Pedestal bench|Bench 2', owned: true });
  ok('an owned bench: no install', has(o, /Installation/).length === 0, o.lines);
}

await done();
