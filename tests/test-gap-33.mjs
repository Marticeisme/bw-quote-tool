// Gap list #33 (12/21): marker and vase rules by garden and number of rights. The desktop app's
// Settings defaults (Markers · Upright sections / Bench sections / First marker, one right / Two
// rights, one grave / Three or more rights / Two graves (companion) / Second marker, below a primary /
// By garden / 36x18 warning / Vase blocks / Vase block on one grave), r71 (Veterans gardens take the
// normal lawn rules) and the 12/06 rulings (3+ rights may also take a 36x72 full ledger).
// STAFF GUIDANCE ONLY (FSD decides, 12/14): a size or type outside the rules is coloured in its list
// and named in a staff note; nothing is ever blocked, removed or repriced, and nothing prints.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

// State after building; flags = the option texts marked data-not-usual.
const run = (o) => page.evaluate((o) => {
  __G.fresh();
  markerItems.length = 0; markerRender(); bronzeItems.length = 0; bronzeRender();
  if (o.garden) __G.garden(new RegExp(o.garden));
  if (o.qty) document.getElementById('qGardenQty').value = String(o.qty);
  if (o.niche) { document.getElementById('qNicheName').value = o.niche; document.getElementById('qNichePrice').value = '3995'; }
  (o.tick || []).forEach((id) => { document.getElementById(id).checked = true; });
  document.getElementById('qMarkerFor').value = o.for || '';
  document.getElementById('qMarkerType').value = o.type || 'flush'; populateMarkerSizes();
  if (o.size) { const s = document.getElementById('qMarkerSize'); s.selectedIndex = [...s.options].findIndex((x) => x.text.indexOf(o.size) === 0); populateMarkerColors(); }
  if (o.color) document.getElementById('qMarkerColor').value = o.color;
  if (o.add) markerAdd();
  if (o.vb) { document.getElementById('qVBGroup').value = o.vb; vbPopulateSizes(); if (o.vbSize) { const v = document.getElementById('qVBSize'); v.selectedIndex = [...v.options].findIndex((x) => x.text.indexOf(o.vbSize) === 0); } }
  const r = __G.read();
  const flagged = (id) => [...document.querySelectorAll('#' + id + ' option[data-not-usual]')].map((x) => x.text);
  const txt = (id) => (document.getElementById(id) || {}).textContent || '';
  return { total: r.total, lines: r.lines.map((l) => l.label + ' ' + l.amount),
    note: txt('markerRuleNote'), warn: txt('markerRuleWarn'), bnote: txt('bronzeRuleNote'), vbn: txt('vbRuleNote'),
    sizes: flagged('qMarkerSize'), types: flagged('qMarkerType'), bronze: flagged('qBronze'), vbs: flagged('qVBSize'),
    forShown: document.getElementById('qMarkerForRow').style.display };
}, o);
const f = (arr, s) => arr.some((t) => t.indexOf(s) === 0);

console.log('\n1. Lawn garden, one right (Garden 8)');
{
  const r = await run({ garden: '^Garden 8 ' });
  ok('rule line: uprights not allowed + first marker for one right', /Uprights aren't allowed in Garden 8/.test(r.note) && /28x16 is the smallest/.test(r.note), r.note);
  ok('"Marker for" shown', r.forShown === 'flex', r.forShown);
  ok('18x10 and 16x8 flagged; 28x16, 32x20, 24x12, 28x34, 36x72 not', f(r.sizes, '18"x10"') && f(r.sizes, '16"x8"') && !f(r.sizes, '28"x16"') && !f(r.sizes, '32"x20"') && !f(r.sizes, '24"x12"') && !f(r.sizes, '28"x34"') && !f(r.sizes, '36"x72"'), r.sizes);
  ok('upright, slant, pillow and benches flagged as types', ['Upright Monument', 'Slant', 'Pillow', 'Pedestal Bench'].every((t) => r.types.includes(t)), r.types);
  ok('bronze: Companion 44×14 flagged, Single 28×16 and scrolls not', f(r.bronze, 'Companion 44×14') && !f(r.bronze, 'Single 28×16') && !r.bronze.some((t) => /Scroll/.test(t)), r.bronze.slice(0, 6));
  const p = await run({ garden: '^Garden 8 ', size: '18"x10"', color: 'g2', add: true });
  ok('picking 18x10: staff warning, still added (never blocks)', /usually aren't allowed/.test(p.warn) && /Not usually allowed here: Flush Granite 18"x10"/.test(p.warn) && p.lines.some((l) => /Flush Granite 18"x10"/.test(l)), { warn: p.warn, lines: p.lines });
  const t = await printText();
  ok('family quote prints the marker, never the rule text', /Flush Granite 18"x10"x4"/.test(t) && !/usually allowed|smallest|Uprights aren't/.test(t), t.slice(0, 600));
}

console.log('\n2. Rights and situations');
{
  const a = await run({ garden: '^Garden 8 ', tick: ['q2ndRight'] });
  ok('2nd right = two rights, one grave: 32x20 ok, 24x12 and 40x16 flagged', /two rights in one grave/.test(a.note) && !f(a.sizes, '32"x20"') && f(a.sizes, '24"x12"') && f(a.sizes, '40"x16"'), a.sizes);
  const b = await run({ garden: '^Garden 8 ', tick: ['q2ndRight', 'q3rdRight'] });
  ok('3rd right = three or more: 16x8 and 36x72 ok, 32x20 flagged', /Three or more rights/.test(b.note) && !f(b.sizes, '16"x8"') && !f(b.sizes, '36"x72"') && f(b.sizes, '32"x20"'), b.sizes);
  const c = await run({ garden: '^Garden 8 ', qty: 2 });
  ok('two spaces = companion across two graves: 40x16, 44x20, 60x20 ok, 28x16 flagged', /Companion across two graves/.test(c.note) && !f(c.sizes, '40"x16"') && !f(c.sizes, '60"x20"') && f(c.sizes, '28"x16"'), c.sizes);
  const d = await run({ garden: '^Garden 8 ', for: '2nd' });
  ok('Marker for = second marker below a primary: 16x8 and 18x10 only', /Second marker below a primary/.test(d.note) && !f(d.sizes, '16"x8"') && !f(d.sizes, '18"x10"') && f(d.sizes, '28"x16"'), d.sizes);
  const e = await run({ garden: '^Garden 8 ', tick: ['q2ndRight'], size: '36"x18"' });
  ok('36x18 picked: the 36x18 warning', /36x18 is almost never sold/.test(e.warn), e.warn);
}

console.log('\n3. Sections and gardens');
{
  const a = await run({ garden: '^Garden 6 – Sunrise \\(Good\\)' });
  ok('Sunrise (upright section): uprights and benches not flagged', !a.types.includes('Upright Monument') && !a.types.includes('Pedestal Bench') && !/Uprights aren't/.test(a.note), a.types);
  const g = await run({ garden: '^Garden 23 – Garden of Gethsemane \\$' });
  ok('Garden 23 (flat): uprights flagged, benches allowed', g.types.includes('Upright Monument') && !g.types.includes('Pedestal Bench'), g.types);
  const b = await run({ garden: '^Family Estates – 4-Space' });
  ok('Family estates: every type and size, nothing flagged', /every type and size/.test(b.note) && !b.sizes.length && !b.types.length && b.forShown === 'none', b);
  const c = await run({ garden: '^Lake Urn Garden – Single' });
  ok('Lake Urn Garden single: 15x10 only; Gasser Olds bronze ok', /15x10 markers only/.test(c.note) && !f(c.sizes, '15"x10"') && f(c.sizes, '28"x16"') && !f(c.bronze, 'Flat Bronze Single – Gasser Olds'), c.sizes);
  const v = await run({ garden: '^Garden of Verses – Burial' });
  ok('Garden of Verses: 18x10 granite only', /18x10 granite only/.test(v.note) && !f(v.sizes, '18"x10"') && f(v.sizes, '28"x16"'), v.sizes);
  const r = await run({ garden: '^Rose Urn Garden' });
  ok('Rose Urn Garden: Together Forever Roses scroll; flat granite flagged', /Together Forever Roses/.test(r.note) && f(r.sizes, '28"x16"') && !f(r.bronze, 'Cremorial Unit Scroll – Together Forever Roses'), r.sizes.slice(0, 3));
  const bd = await run({ garden: '^Garden of Gethsemane Boulder' });
  ok('Boulder: boulder cap', /boulder cap/.test(bd.note) && !f(bd.bronze, 'Bronze Boulder Cap'), bd.note);
  const vg = await run({ garden: '^Veterans Garden' });
  ok('Veterans Garden: the normal lawn rules (r71), uprights not allowed', /28x16 is the smallest/.test(vg.note) && /Uprights aren't allowed in Veterans Garden/.test(vg.note), vg.note);
  const n = await run({ niche: 'Crystal Niches' });
  ok('niche only: no ground markers, every flat size flagged', /don't use vaults or ground markers/.test(n.note) && f(n.sizes, '28"x16"'), n.note);
  const none = await run({});
  ok('no space on the quote: no note, nothing flagged', none.note === '' && !none.sizes.length, none);
}

console.log('\n4. Vase blocks');
{
  const a = await run({ garden: '^Garden 8 ', vb: 'g2' });
  ok('one right: 12x12 listed, 28x12 and 36x12 flagged', !f(a.vbs, '12"x12"') && f(a.vbs, '28"x12"') && f(a.vbs, '36"x12"'), a.vbs);
  ok('vases that fit are named', /Vases that fit a block/.test(a.vbn) && /Doric Bronze/.test(a.vbn) && /Gray Zinc/.test(a.vbn), a.vbn);
  const b = await run({ garden: '^Garden 8 ', qty: 2, vb: 'g2', vbSize: '28"x12"' });
  ok('companion across two graves: larger blocks not flagged, no warning', !b.vbs.length && !/rarely done/.test(b.vbn), b);
  const c = await run({ garden: '^Garden 8 ', tick: ['q2ndRight'], vb: 'g2', vbSize: '36"x12"' });
  ok('companion on ONE grave with a larger block: "rarely done on one grave"', /rarely done on one grave/.test(c.vbn), c.vbn);
  const d = await run({ garden: '^Garden 8 ', size: '28"x16"', color: 'g2', vb: 'g3' });
  ok('marker group shown: Matches your marker: Group 2', /Matches your marker: Group 2/.test(d.vbn), d.vbn);
  const e = await run({ garden: '^Garden 8 ', vb: 'g2', vbSize: '28"x12"' });
  ok('one right with a 28x12 block: staff warning, block still priced', /usually aren't allowed/.test(e.vbn) && e.lines.some((l) => /Vase Block 28"x12"/.test(l)), { vbn: e.vbn, lines: e.lines });
}

await done();
