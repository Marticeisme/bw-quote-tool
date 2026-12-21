// Gap list #37 (12/21): staff notes, never printed and never blocking.
//  - Garden 23 uprights: "Some Garden 23 blocks are tight: get the Superintendent's site check before
//    the sale." (app, Upright memorial note; Guide p.27/40/57)
//  - Hand-picked lines that break the urn burial by section rule (urn_burial_by_section; app r43b):
//    urn vault / urn setting on a companion cremorial unit, boulder or post; ground inurnment on a
//    boulder or post; urn vault on a Lake Urn Garden single; burial vault / setting on a Garden 21
//    lawn crypt.
//  - An urn in a lawn space with no urn vault (Guide p.36).
// The money is never changed by any of these.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, printText } = await openCem();

const run = (o) => page.evaluate((o) => {
  __G.fresh();
  if (o.garden) __G.garden(new RegExp(o.garden));
  if (o.niche) { document.getElementById('qNicheName').value = o.niche; document.getElementById('qNichePrice').value = '8795'; }
  if (o.vault) __G.vault(new RegExp(o.vault), 1);
  (o.tick || []).forEach((id) => { document.getElementById(id).checked = true; });
  if (o.marker) { document.getElementById('qMarkerType').value = o.marker; populateMarkerSizes(); }
  const r = __G.read();
  return { total: r.total, rule: (document.getElementById('cemRuleNotes') || {}).textContent || '',
           space: (document.getElementById('qSpaceRuleNote') || {}).textContent || '' };
}, o);

console.log('\n1. Garden 23 site check');
{
  const a = await run({ garden: '^Garden 23 – Gethsemane \\(Uprights\\)' });
  ok('Gethsemane (Uprights): site-check note', /Superintendent's site check/.test(a.space), a.space);
  const b = await run({ garden: '^Garden 23 – Garden of Gethsemane', marker: 'upright' });
  ok('Garden 23 with an upright picked: site-check note', /site check/.test(b.space), b.space);
  const c = await run({ garden: '^Garden 23 – Garden of Gethsemane', marker: 'flush' });
  ok('Garden 23 with a flat marker: no note', c.space === '', c.space);
  const d = await run({ garden: '^Garden 8 ' });
  ok('another garden: no note', d.space === '');
  const t = await printText();
  ok('never printed', !/site check/i.test(t));
}

console.log('\n2. Urn burial by section, hand-picked lines');
{
  const a = await run({ garden: '^Rose Urn Garden', vault: '^Monticello Urn Vault' });
  ok('urn vault on a cremorial unit', /holds the urn itself/.test(a.rule), a.rule);
  const b = await run({ garden: '^Garden of Gethsemane Boulder', tick: ['qOCGround'] });
  ok('ground inurnment on a boulder', /Boulder Inurnment/.test(b.rule) && /not the ground inurnment/.test(b.rule), b.rule);
  const p = await run({ niche: 'Lake Cremation Garden', vault: '^Monticello Urn Vault' });
  ok('urn vault on a Lake Cremation Garden post', /holds the urn itself/.test(p.rule), p.rule);
  const c = await run({ garden: '^Lake Urn Garden – Single', vault: '^Monticello Urn Vault' });
  ok('urn vault on a Lake Urn Garden single', /cultured marble single urn/.test(c.rule), c.rule);
  const d = await run({ garden: '^Garden 21 – Lawn Crypt', vault: '^Monticello Burial Vault' });
  ok('burial vault on a Garden 21 lawn crypt', /liners in the ground/.test(d.rule), d.rule);
  const e = await run({ garden: '^Garden 8 ', vault: '^Monticello Burial Vault' });
  ok('a burial vault in a lawn garden: no note', e.rule === '', e.rule);
}

console.log('\n3. Urn in a lawn space with no urn vault');
{
  const a = await run({ garden: '^Garden 8 ', tick: ['qOCGroundVault'] });
  ok('ground inurnment, no urn vault: note', /needs an urn vault/.test(a.rule), a.rule);
  const b = await run({ garden: '^Garden 8 ', tick: ['qOCGroundVault'], vault: '^Monticello Urn Vault' });
  ok('with an urn vault: no note', !/needs an urn vault/.test(b.rule), b.rule);
  const c = await run({ garden: '^Garden 8 ', tick: ['qUrnArrange'] });
  ok('urn package with its Monticello: no note', c.rule === '', c.rule);
  const before = await run({ garden: '^Garden 8 ', tick: ['qOCGroundVault'] });
  const t = await printText();
  ok('never printed', !/needs an urn vault/.test(t));
  ok('the note changes no money: $6,995 + $1,050 + $985 = $9,030.00', Math.abs(before.total - 9030) < 0.01, before.total);
}

await done();
