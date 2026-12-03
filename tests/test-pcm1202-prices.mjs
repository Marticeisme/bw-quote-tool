// PCM Markers Price Book UPDATED 12/2/2026 + Garden 23 increase (eff. 12/1/2026).
//
// 1. Pillows, Group 4 Tariffed: 24x12x6/4 $3,055 -> $4,820 (Pillows!I8); 28x16x6/4 $4,045 -> $5,775
//    (Pillows!I12). Every other pillow/slant cell is unchanged. Checked on the marker line the
//    counselor adds, so the table, the stone-group column and the line all agree.
// 2. Porcelain portraits (no frame; uprights and crypt fronts): new shapes in the Portraits panel,
//    every size at the book's color and B&W price, the $450 "set into granite" add-on, the line
//    label, and the porcelain-only rows hiding again for a ceramic steel shape or a reset.
//    The ceramic steel prices do not move.
// 3. Garden 23 is $7,995 + $1,200 ECF (15% rounded up to the next $5, like every garden), the second
//    right is half of each, and a quote saved with the old '23|6995|1050' reopens on the new option
//    (Compare B too) instead of a "No longer offered" placeholder. The deed letter list matches.
//
// Fake Firebase only: production is never contacted, and nothing here saves or persists. Saved
// state is built with captureCemState() (pure) and put back with restoreFieldState() (DOM only).
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const near = (a, b) => Math.abs(a - b) < 0.005;

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);
await page.evaluate(() => { window.tSet = (id, v) => { const e = document.getElementById(id); e.value = String(v); }; show('cem-quote', null); });

// ── 1. Pillows ────────────────────────────────────────────────────────────────────────────────
console.log('\n1. Pillow Group 4 Tariffed prices from the 12/2/2026 book');
const BOOK_PILLOW = [   // Pillows!D8:J13, the whole table
  ['24"x12"x6/4"', 1485, 1780, 1760, 2545, 4015, 4820, 795],
  ['24"x12"x8/6"', 1555, 1865, 1910, 2790, 4430, 5315, 795],
  ['36"x12"x6/4"', 1955, 2345, 2615, 3245, 4660, 5590, 795],
  ['36"x12"x8/6"', 2200, 2640, 3095, 3920, 5680, 6815, 795],
  ['28"x16"x6/4"', 2035, 2440, 2710, 3370, 4815, 5775, 795],
  ['32"x20"x6/4"', 2790, 3345, 3880, 4815, 6905, 8285, 795],
];
const BOOK_SLANT = [    // Slants!D10:J13 (unchanged)
  ['20"x10"x4"', 1880, 2255, 3175, 3890, 5530, 6635, 795],
  ['24"x10"x16"', 2255, 2705, 4030, 4565, 6135, 7360, 795],
  ['30"x10"x16"', 2860, 3430, 4880, 5625, 7660, 9190, 795],
  ['36"x10"x16"', 3055, 3665, 5885, 6725, 9090, 10905, 795],
];
{
  const t = await page.evaluate(() => ({ pillow: PILLOW_SIZES, slant: SLANT_SIZES }));
  ok('PILLOW_SIZES matches the book cell for cell', JSON.stringify(t.pillow) === JSON.stringify(BOOK_PILLOW), t.pillow);
  ok('SLANT_SIZES unchanged and matches the book', JSON.stringify(t.slant) === JSON.stringify(BOOK_SLANT), t.slant);
  for (const [idx, want] of [[0, 4820], [4, 5775]]) {
    const r = await page.evaluate((idx) => {
      resetCemQuote();
      tSet('qMarkerType', 'pillow'); populateMarkerSizes();
      tSet('qMarkerSize', String(idx)); populateMarkerColors();
      tSet('qMarkerColor', 'g4t'); el('qty_marker').value = '1';
      markerAdd(); cemUpdate();
      return (_cemLines || []).map(l => ({ label: l.label, amount: l.amount }));
    }, idx);
    const line = r.find(l => /Pillow/i.test(l.label) && !/Install/i.test(l.label));
    ok(`pillow ${BOOK_PILLOW[idx][0]} G4 Tariffed line = $${want}`, line && near(line.amount, want), r);
  }
}

// ── 2. Porcelain portraits ────────────────────────────────────────────────────────────────────
console.log('\n2. Porcelain portraits (no frame): uprights and crypt fronts');
const PORC = {   // Photos!A61:O84: [label start, color, bw]
  porc_oval:   [['2" x 2.75"', 281, 215], ['2.25" x 3"', 300, 225], ['2.75" x 3.5"', 315, 240], ['3" x 4"', 330, 250], ['3.5" x 4.75"', 350, 260],
                ['4" x 5"', 370, 280], ['4.25" x 6"', 380, 290], ['5" x 7"', 450, 350], ['6" x 7.75"', 580, 400], ['7" x 9.5"', 700, 450]],
  porc_rect:   [['2" x 2.75"', 281, 215], ['2.25" x 3"', 300, 225], ['2.75" x 3.5"', 315, 240], ['3" x 4"', 330, 250], ['3.5" x 4.75"', 350, 260],
                ['4.25" x 6"', 380, 290], ['5" x 7"', 450, 350], ['6" x 7.75"', 580, 400], ['7" x 9.5"', 700, 450]],
  porc_square: [['2.25" x 2.25"', 300, 225], ['4" x 4"', 350, 260], ['6" x 6"', 429, 330], ['7" x 7"', 660, 415]],
  porc_round:  [['3"', 300, 215], ['4"', 330, 250], ['6"', 450, 350], ['8"', 595, 430]],
  porc_heart:  [['4" x 4"', 360, 280], ['4.75" x 4.75"', 400, 315], ['6" x 6"', 450, 350], ['8" x 8"', 515, 370]],
};
{
  const shapes = await page.evaluate(() => [...document.querySelectorAll('#qPortraitShape option')].map(o => o.value).filter(Boolean));
  ok('shape list keeps the five ceramic steel shapes and adds five porcelain shapes',
     JSON.stringify(shapes) === JSON.stringify(['rectangle', 'oval', 'circle', 'heart', 'square', 'porc_oval', 'porc_rect', 'porc_square', 'porc_round', 'porc_heart']), shapes);
  let bad = [];
  for (const [shape, rows] of Object.entries(PORC)) {
    const got = await page.evaluate((shape) => {
      resetCemQuote();
      tSet('qPortraitShape', shape); populatePortraitSizes();
      const opts = [...el('qPortraitSize').options].filter(o => o.value !== '');
      return opts.map(o => {
        tSet('qPortraitSize', o.value);
        tSet('qPortraitFinish', 'color'); const c = getPortraitPrice();
        tSet('qPortraitFinish', 'bw'); const b = getPortraitPrice();
        el('qPortraitRecess').checked = true; tSet('qPortraitFinish', 'color'); const cr = getPortraitPrice();
        el('qPortraitRecess').checked = false;
        return { label: o.textContent, c, b, cr };
      });
    }, shape);
    if (got.length !== rows.length) bad.push([shape, 'count', got.length, rows.length]);
    rows.forEach((w, i) => {
      const g = got[i] || {};
      if (!(g.label || '').startsWith(w[0]) || g.c !== w[1] || g.b !== w[2] || g.cr !== w[1] + 450) bad.push([shape, w, g]);
    });
  }
  ok('every porcelain size: label, color, B&W and color + $450 set into granite match the book', bad.length === 0, bad);

  const r = await page.evaluate(() => {
    resetCemQuote();
    const noteHiddenAtStart = el('portraitPorcNote').style.display === 'none';
    tSet('qPortraitShape', 'porc_oval'); populatePortraitSizes();
    const noteShown = el('portraitPorcNote').style.display === 'block';
    tSet('qPortraitSize', '7'); tSet('qPortraitFinish', 'color'); cemUpdate();
    const recessShown = el('portraitRecessRow').style.display === 'flex';
    el('qPortraitRecess').checked = true; el('qty_portrait').value = '1';
    portraitAdd(); cemUpdate();
    const lines = (_cemLines || []).filter(l => /^Portrait:/.test(l.label)).map(l => ({ label: l.label, amount: l.amount, taxable: l.taxable }));
    // A ceramic steel shape: no porcelain note, no recess row, recess box cleared, old prices.
    tSet('qPortraitShape', 'oval'); populatePortraitSizes();
    tSet('qPortraitSize', '1'); tSet('qPortraitFinish', 'color'); cemUpdate();
    const ceramic = { note: el('portraitPorcNote').style.display, recessRow: el('portraitRecessRow').style.display,
                      recessChecked: el('qPortraitRecess').checked, price: getPortraitPrice(), data: PORTRAIT_DATA.oval };
    resetCemQuote();
    const afterReset = { note: el('portraitPorcNote').style.display, recessRow: el('portraitRecessRow').style.display,
                         recessChecked: el('qPortraitRecess').checked, items: portraitItems.length };
    return { noteHiddenAtStart, noteShown, recessShown, lines, ceramic, afterReset };
  });
  ok('porcelain note hidden until a porcelain shape is picked, then shown', r.noteHiddenAtStart && r.noteShown, r);
  ok('the set-into-granite row appears for a porcelain size', r.recessShown, r);
  ok('line: "Portrait: Porcelain Oval 5" x 7" (p13x18om) Color, set into granite" at $900, taxable',
     r.lines.length === 1 && r.lines[0].label === 'Portrait: Porcelain Oval 5" x 7" (p13x18om) Color, set into granite' && near(r.lines[0].amount, 900) && r.lines[0].taxable === true, r.lines);
  ok('ceramic steel shape: porcelain note and recess row hidden, box cleared', r.ceramic.note === 'none' && r.ceramic.recessRow === 'none' && r.ceramic.recessChecked === false, r.ceramic);
  ok('ceramic steel oval 5" x 7" still $1,350 color (book image unchanged)', r.ceramic.price === 1350, r.ceramic.price);
  ok('reset hides the porcelain rows and clears the list', r.afterReset.note === 'none' && r.afterReset.recessRow === 'none' && !r.afterReset.recessChecked && r.afterReset.items === 0, r.afterReset);
}

// ── 3. Garden 23 ──────────────────────────────────────────────────────────────────────────────
console.log('\n3. Garden 23: $7,995 + $1,200 ECF from 12/1/2026');
{
  const r = await page.evaluate(() => {
    const opts = (id) => [...el(id).options].filter(o => /^23[|_]/.test(o.value)).map(o => ({ v: o.value, t: o.textContent }));
    // ECF rule check across every lawn garden option: 15% rounded up to the next $5.
    const off = [...el('qGarden').options].filter(o => /^\w+\|\d+\|\d+$/.test(o.value) && !/^(fam_|cc_|scatter)/.test(o.value)).filter(o => {
      const [, p, e] = o.value.split('|').map(Number); return e !== Math.ceil(p * 0.15 / 5) * 5;
    }).map(o => o.value);
    resetCemQuote();
    tSet('qGarden', '23|7995|1200'); el('q2ndRight').checked = true; cemUpdate();
    const lines = (_cemLines || []).map(l => ({ label: l.label, amount: l.amount }));
    return { q: opts('qGarden'), c: opts('cmpB_garden'), off, lines };
  });
  ok('Cemetery quote Garden 23 option = 23|7995|1200, "$7,995"', r.q.length === 2 && r.q[0].v === '23|7995|1200' && /Gethsemane \$7,995$/.test(r.q[0].t), r.q);
  ok('Garden 23 uprights option unchanged (23_uprights|11995|1800)', r.q[1] && r.q[1].v === '23_uprights|11995|1800', r.q);
  ok('Compare B Garden 23 option = 23|7995|1200', r.c.length === 2 && r.c[0].v === '23|7995|1200' && /\$7,995$/.test(r.c[0].t), r.c);
  ok('every lawn garden ECF is 15% rounded up to the next $5', r.off.length === 0, r.off);
  const sp = r.lines.find(l => /Gethsemane/.test(l.label)), ecf = r.lines.find(l => /^Endowment Care Fund/.test(l.label));
  ok('space line $7,995 and ECF line $1,200', sp && near(sp.amount, 7995) && ecf && near(ecf.amount, 1200), r.lines);
  const right = r.lines.filter(l => /2nd Right|Second Right/i.test(l.label));
  ok('second right totals half the space + half the ECF ($4,597.50)', near(right.reduce((a, l) => a + l.amount, 0), 4597.5), right);

  // A quote saved before 12/1 holds the old value: it reopens on the new option, not a placeholder.
  const s = await page.evaluate(() => {
    resetCemQuote();
    const st = captureCemState().fields;
    st.qGarden = '23|6995|1050'; st.cmpB_garden = '23|6995|1050';
    restoreFieldState(st); cemUpdate();
    const retired = document.querySelectorAll('#qGarden option.' + BW_RETIRED_OPT_CLASS + ', #cmpB_garden option.' + BW_RETIRED_OPT_CLASS).length;
    return { q: val('qGarden'), c: val('cmpB_garden'), retired, sp: ((_cemLines || []).find(l => /Gethsemane/.test(l.label)) || {}).amount };
  });
  ok('saved 23|6995|1050 reopens on 23|7995|1200 (quote and Compare B), no "No longer offered" option',
     s.q === '23|7995|1200' && s.c === '23|7995|1200' && s.retired === 0, s);
  ok('reopened quote prices the space at today\'s $7,995', near(s.sp, 7995), s);
}
{
  const deed = fs.readFileSync('deed-transfer-letter.html', 'utf8');
  ok('deed transfer letter lists Garden 23 at 23|7995|1200', deed.includes("['23|7995|1200','Garden 23 – Garden of Gethsemane $7,995']") && !deed.includes('23|6995|1050'));
}

ok('no page errors', errs.length === 0, errs);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
