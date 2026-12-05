// Indoor-crypt monobar and crypt vase, against Martice's official crypt price sheet (12/04) and
// Ray's list (BW Cemetery Price List - For Review (11-18-2026).xlsx, sheet 3A Crypts):
//   Monobar (each)  Single & Tandem Companion #6031 (Name & Years)                 $1,535
//                   Deluxe Companion #6033 (Surname Only) + #6239 (First Name & Years) $1,445
//                   Ray: Garden Court Ct "O" #5015 & #5103 $1,535, #5104 $1,445
//   Monobar Install Fee (each)                                                       $225
//   Vase (includes installation)                                                     $195
//   Recording $235 · Open & Closing $1,205 · E.C.F. 10%, not included in the property price
//
// Until 12/04 the Indoor Mausoleum Arrangement charged every crypt the deluxe $1,445, so a single
// or tandem crypt was $90 short per monobar. The tool cannot tell the crypt kind (MIS's space list
// carries none), so the counselor picks, and an unpicked monobar is priced at NEITHER figure.
//
//  1. The file and the page carry the sheet's numbers; the choice reads them.
//  2. Both monobar types at bundle qty 1 and 2: lines, display, install $225 each.
//  3. No pick: no monobar money, the row asks, the family prints refuse.
//  4. Before vs after, against tests/fixtures/bundle-prices-baseline.json (recorded from the code
//     BEFORE this change): Deluxe = the old money exactly; Single & Tandem = the old money + $90 per
//     monobar on the memorial line and nothing else.
//  5. The comparison panel's Indoor Mausoleum follows the same choice.
//  6. The crypt vase is $195 with no separate install line.
//  7. Saved quotes: an old indoor-crypt quote reloads with the two monobar lines flagged by the
//     "quoted then vs today" banner; a new one reloads with its pick.
//  8. Recording / O&C / ECF for these crypts match the sheet.
//
// Fake Firebase only. Nothing here saves, persists, stamps or prints: the print gates are driven
// only down their refusal path, which returns before anything is recorded.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const PRICES = JSON.parse(fs.readFileSync('data/prices.json', 'utf8'));
const FEES = PRICES.current.fees;
const FIXD = JSON.parse(fs.readFileSync('tests/fixtures/bundle-prices-baseline.json', 'utf8'));
const SHEET = { single: 1535, deluxe: 1445, install: 225, vase: 195, recording: 235, oc: 1205, ecf: 0.10 };
const MEM = 'Monobar Indoor Crypt – Memorial';

let pass = 0, fail = 0;
const ok = (n, c, x) => {
  if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 1500) : '')); }
};
const r2 = (n) => Math.round(n * 100) / 100;

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('dialog', (d) => d.dismiss());
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);

// One indoor-crypt quote on a clean form (the bundle suite's build, promo-free).
const build = (o) => page.evaluate((o) => {
  const $ = (id) => document.getElementById(id);
  show('cem-quote', null);
  resetCemQuote();
  if (o.need === 'atneed') { $('cemTypeAN').checked = true; bwNeedToggle('cem'); }
  $('qMausName').value = o.maus || 'Chapel of Memories';
  bwFillSpaceSelect('maus', $('qMausName').value);
  $('qMausPrice').value = String(o.price || 14995);
  $('qMausIndoor').checked = true;
  $('qMausIndoorQty').value = String(o.q || 1);
  if (o.mb != null) $('qMausIndoorMonobar').value = o.mb;
  if (o.vase) { $('qVase').value = o.vase; $('qty_vase').value = String(o.vaseQty || 1); }
  cemUpdate(); cemUpdate();
  return {
    lines: (_cemLines || []).map((l) => ({ label: l.label, amount: Math.round(l.amount * 100) / 100, taxable: !!l.taxable, isDiscount: !!l.isDiscount })),
    total: Math.round((_cemTotal || 0) * 100) / 100,
    disp: $('qMausIndoorDisp').textContent,
    note: getComputedStyle($('qMausIndoorMonobarNote')).display !== 'none',
    sel: $('qMausIndoorMonobar').value,
  };
}, o);
const amt = (r, label) => { const l = r.lines.find((x) => x.label === label); return l ? l.amount : null; };

console.log('\n1. The file and the page carry the sheet\'s numbers');
{
  ok('prices.json: MONOBAR:crypt_single_tandem $1,535', FEES['MONOBAR:crypt_single_tandem'] === SHEET.single, FEES['MONOBAR:crypt_single_tandem']);
  ok('prices.json: MONOBAR:crypt_deluxe $1,445', FEES['MONOBAR:crypt_deluxe'] === SHEET.deluxe, FEES['MONOBAR:crypt_deluxe']);
  ok('prices.json: MONOBAR_INSTALL:crypt $225', FEES['MONOBAR_INSTALL:crypt'] === SHEET.install, FEES['MONOBAR_INSTALL:crypt']);
  ok('prices.json: VASE:crypt $195 (was the 01-2025 workbook\'s $415)', FEES['VASE:crypt'] === SHEET.vase, FEES['VASE:crypt']);
  ok('prices.json: the single MONOBAR:crypt key is gone (split in two)', !('MONOBAR:crypt' in FEES));
  const p = await page.evaluate(() => {
    const opt = (id) => [...document.getElementById(id).options].map((o) => [o.value, o.textContent]);
    buildPriceIndex();
    return {
      fees: { st: BW_FEES['MONOBAR:crypt_single_tandem'], dx: BW_FEES['MONOBAR:crypt_deluxe'], inst: BW_FEES['MONOBAR_INSTALL:crypt'], old: BW_FEES['MONOBAR:crypt'] },
      install: BW_MONOBAR_INSTALL, item: bwItemPrice('monobar_install'),
      q: opt('qMausIndoorMonobar'), c: opt('cmpB_indoorMausMonobar'),
      indexed: PRICE_INDEX.filter((it) => /Companion \(#60/.test(it.name)).map((it) => it.name),
      vaseIdx: PRICE_INDEX.filter((it) => /Plastic Vase #5516/.test(it.name)).map((it) => it.price),
    };
  });
  ok('the page\'s BW_FEES mirror the file', p.fees.st === 1535 && p.fees.dx === 1445 && p.fees.inst === 225 && p.fees.old === undefined, p.fees);
  ok('the install is read from the file: BW_MONOBAR_INSTALL = bwItemPrice(monobar_install) = 225', p.install === 225 && p.item === 225, p);
  const want = [['', 'Choose the monobar for this crypt'],
    ['single_tandem', 'Single & Tandem Companion (#6031 / #5015 / #5103), $1,535'],
    ['deluxe', 'Deluxe Companion (#6033 + #6239 / #5104), $1,445']];
  ok('builder choice reads exactly as specified, blank first (no silent default)', JSON.stringify(p.q) === JSON.stringify(want), p.q);
  ok('comparison choice offers the same two, blank first', p.c.length === 3 && p.c[0][0] === '' && JSON.stringify(p.c.slice(1)) === JSON.stringify(want.slice(1)), p.c);
  ok('the bundle choices are not listed as Price List items of their own', p.indexed.length === 0, p.indexed);
  ok('the crypt vase is still in the Price List at $195', p.vaseIdx.length === 1 && p.vaseIdx[0] === 195, p.vaseIdx);
}

console.log('\n2. Both monobar types, bundle qty 1 and 2 (Chapel of Memories, $14,995 crypt)');
for (const [mb, name, bar] of [['single_tandem', 'Single & Tandem Companion', SHEET.single], ['deluxe', 'Deluxe Companion', SHEET.deluxe]]) {
  for (const q of [1, 2]) {
    const r = await build({ mb, q });
    const sfx = q > 1 ? ' ×' + q : '';
    const per = SHEET.recording + SHEET.oc + bar + SHEET.install;
    ok(name + ' qty ' + q + ': memorial ' + q + ' × $' + bar, amt(r, MEM + ' (' + name + ')' + sfx) === bar * q, r.lines);
    ok(name + ' qty ' + q + ': install ' + q + ' × $225, taxable', amt(r, 'Monobar Indoor Crypt – Install' + sfx) === SHEET.install * q && r.lines.find((l) => /Install/.test(l.label)).taxable, r.lines);
    ok(name + ' qty ' + q + ': recording + O&C follow the qty', amt(r, 'Recording Fee – Entombment' + sfx) === SHEET.recording * q && amt(r, 'Mausoleum Entombment O&C' + sfx) === SHEET.oc * q, r.lines);
    ok(name + ' qty ' + q + ': bundle shows $' + (per * q).toLocaleString(), r.disp === '$' + (per * q).toLocaleString('en-US') + '.00', r.disp);
    ok(name + ' qty ' + q + ': exactly one memorial and one install line, no prompt', r.lines.filter((l) => /^Monobar/.test(l.label)).length === 2 && !r.note, r);
  }
}

console.log('\n3. No pick: no monobar money, the row asks, the family prints refuse');
{
  const r = await build({ mb: '', q: 2 });
  ok('no monobar line at either price', !r.lines.some((l) => /^Monobar/.test(l.label)), r.lines);
  ok('recording and O&C are still on the quote', amt(r, 'Recording Fee – Entombment ×2') === 470 && amt(r, 'Mausoleum Entombment O&C ×2') === 2410, r.lines);
  ok('the bundle display says "Choose monobar", not a total', r.disp === 'Choose monobar', r.disp);
  ok('the prompt under the choice is showing', r.note === true, r);
  const g = await page.evaluate(() => {
    const opened = [], alerts = [];
    const o = window.open, a = window.alert;
    window.open = function () { opened.push(1); return null; };
    window.alert = function (m) { alerts.push(String(m)); };
    try { printCemQuote(); } finally { window.open = o; window.alert = a; }
    const pending = bwMonobarPendingMsg('quote');
    document.getElementById('qMausIndoorMonobar').value = 'deluxe'; cemUpdate();
    const after = bwMonobarPendingMsg('quote');
    const noteAfter = getComputedStyle(document.getElementById('qMausIndoorMonobarNote')).display;
    return { opened: opened.length, alerts, pending, after, noteAfter };
  });
  ok('printCemQuote refuses with the reason and opens nothing', g.opened === 0 && g.alerts.length === 1 && /Choose the monobar/.test(g.alerts[0]), g);
  ok('picking a monobar clears the block and the prompt', g.pending !== '' && g.after === '' && g.noteAfter === 'none', g);
  const u = await page.evaluate(() => {
    resetCemQuote();
    document.getElementById('qMausName').value = 'Chapel of Memories';
    document.getElementById('qMausPrice').value = '14995';
    document.getElementById('qMausIndoor').checked = true;
    cemUpdate();
    const a = bwMonobarPendingMsg('quote');
    document.getElementById('qMausIndoor').checked = false; cemUpdate();
    const b = bwMonobarPendingMsg('quote');
    return { a, b, note: getComputedStyle(document.getElementById('qMausIndoorMonobarNote')).display };
  });
  ok('unticking the bundle drops the block and the prompt', u.a !== '' && u.b === '' && u.note === 'none', u);
}

console.log('\n4. Before vs after (fixture recorded before this change)');
{
  const bad = [], seen = [];
  for (const need of ['preneed', 'atneed']) for (const q of [1, 2]) {
    const k = 'mausIndoor/' + q + '/' + need + '/none';
    const before = FIXD.quotes[k];
    const sfx = q > 1 ? ' ×' + q : '';
    const dx = await build({ mb: 'deluxe', q, need });
    const st = await build({ mb: 'single_tandem', q, need });
    seen.push(k);
    // Deluxe: the money is the old money, line for line (the label names the type now).
    if (JSON.stringify(dx.lines) !== JSON.stringify(before.lines) || dx.total !== before.total || dx.disp !== before.disp) bad.push({ k, type: 'deluxe', dx, before });
    // Single & Tandem: identical except the memorial line: new label, +$90 per monobar.
    const exp = before.lines.map((l) => l.label === MEM + ' (Deluxe Companion)' + sfx
      ? Object.assign({}, l, { label: MEM + ' (Single & Tandem Companion)' + sfx, amount: l.amount + 90 * q }) : l);
    const taxDelta = r2(90 * q * PRICES.current.rates.TAX);
    if (JSON.stringify(st.lines) !== JSON.stringify(exp)) bad.push({ k, type: 'single lines', st: st.lines, exp });
    if (Math.abs(st.total - before.total - 90 * q - taxDelta) > 0.011) bad.push({ k, type: 'single total', got: st.total, before: before.total, wantDelta: 90 * q + taxDelta });
  }
  ok('Deluxe Companion: ' + seen.length + ' quotes (qty 1/2, pre/at-need) equal the pre-change money exactly', !bad.some((b) => b.type === 'deluxe'), bad.filter((b) => b.type === 'deluxe').slice(0, 1));
  ok('Single & Tandem Companion: only the memorial line moves, +$90 per monobar', !bad.some((b) => b.type === 'single lines'), bad.filter((b) => b.type === 'single lines').slice(0, 1));
  ok('Single & Tandem Companion: the total moves by exactly $90 per monobar + its 10.4% tax', !bad.some((b) => b.type === 'single total'), bad.filter((b) => b.type === 'single total').slice(0, 1));
  const one = await build({ mb: 'single_tandem', q: 1 });
  ok('worked example: single crypt, qty 1, bundle was $3,110, is $3,200', FIXD.quotes['mausIndoor/1/preneed/none'].disp === '$3,110.00' && one.disp === '$3,200.00', one.disp);
}

console.log('\n5. Comparison panel (Option B) Indoor Mausoleum');
{
  const c = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const run = (mb) => {
      show('cem-quote', null); resetCemQuote();
      $('cmpB_maus').value = '12995'; $('cmpB_indoorMaus').checked = true; $('cmpB_indoorMausMonobar').value = mb;
      const r = calcBTotal();
      return { lines: r.lines.map((l) => [l.label, l.amount]), total: Math.round(r.total * 100) / 100, flagged: $('cmpB_indoorMausMonobar').style.borderColor !== '' };
    };
    const out = { st: run('single_tandem'), dx: run('deluxe'), none: run('') };
    const opened = [], alerts = [];
    const o = window.open, a = window.alert;
    window.open = function () { opened.push(1); return null; };
    window.alert = function (m) { alerts.push(String(m)); };
    try { printCompare(); } finally { window.open = o; window.alert = a; }
    out.gate = { opened: opened.length, alerts };
    resetCemQuote();
    return out;
  });
  const has = (r, l, a) => r.lines.some((x) => x[0] === l && x[1] === a);
  ok('Single & Tandem: memorial $1,535 + install $225', has(c.st, MEM + ' (Single & Tandem Companion)', 1535) && has(c.st, 'Monobar Indoor Crypt – Install', 225), c.st.lines);
  ok('Deluxe: memorial $1,445 + install $225', has(c.dx, MEM + ' (Deluxe Companion)', 1445) && has(c.dx, 'Monobar Indoor Crypt – Install', 225), c.dx.lines);
  ok('no pick: no monobar lines, the choice is flagged', !c.none.lines.some((l) => /^Monobar/.test(l[0])) && c.none.flagged && !c.dx.flagged, c.none);
  ok('the comparison print refuses while Option B has no pick', c.gate.opened === 0 && c.gate.alerts.length === 1 && /Option B/.test(c.gate.alerts[0]), c.gate);
}

console.log('\n6. Crypt vase: $195, installation included');
{
  const v = await build({ mb: 'deluxe', q: 1, vase: '195', vaseQty: 1 });
  const v2 = await build({ mb: 'deluxe', q: 1, vase: '195', vaseQty: 2 });
  const opts = await page.evaluate(() => ['qVase', 'cmpB_vase'].map((id) => [...document.getElementById(id).options].filter((o) => /#5516/.test(o.textContent)).map((o) => [o.value, o.textContent])));
  ok('the crypt vase option is $195 in the builder and the comparison, and equals VASE:crypt', opts.every((a) => a.length === 1 && a[0][0] === String(FEES['VASE:crypt']) && /— \$195$/.test(a[0][1])), opts);
  const vl = v.lines.filter((l) => /vase/i.test(l.label));
  ok('one vase line at $195, taxable', vl.length === 1 && vl[0].amount === 195 && vl[0].taxable, vl);
  ok('qty 2 is $390 on one line', v2.lines.filter((l) => /vase/i.test(l.label)).map((l) => l.amount).join() === '390', v2.lines);
  const inst = v.lines.filter((l) => /install/i.test(l.label));
  ok('no separate vase install: the only install line is the monobar\'s', inst.length === 1 && inst[0].label === 'Monobar Indoor Crypt – Install', inst);
  ok('the vase adds exactly $195 (+ tax) to the quote and nothing else', Math.abs(v.total - (await build({ mb: 'deluxe', q: 1 })).total - 195 * (1 + PRICES.current.rates.TAX)) < 0.011, v.total);
}

console.log('\n7. Saved quotes reload');
{
  const state = FIXD.saved['mausIndoor/2/preneed/none'];
  const old = await page.evaluate((s) => {
    show('cem-quote', null);
    try { resetCemQuote(); } catch (e) {}
    _bwRestoreCemState(JSON.parse(JSON.stringify(s)));
    cemUpdate();
    const v = bwCompareQuoteVintage(s.lines, s.total, _cemLines, _cemTotal);
    bwShowVintageBanner('cem-quote', 'Nov 20, 2026', v);
    const banner = (document.getElementById('bwVintageBanner') || {}).textContent || '';
    const out = { sel: document.getElementById('qMausIndoorMonobar').value, disp: document.getElementById('qMausIndoorDisp').textContent, v, banner, total: _cemTotal };
    document.getElementById('qMausIndoorMonobar').value = 'single_tandem'; cemUpdate();
    out.vSingle = bwCompareQuoteVintage(s.lines, s.total, _cemLines, _cemTotal);
    document.getElementById('qMausIndoorMonobar').value = 'deluxe'; cemUpdate();
    out.vDeluxe = bwCompareQuoteVintage(s.lines, s.total, _cemLines, _cemTotal);
    bwHideVintageBanner();
    return out;
  }, state);
  ok('an old saved indoor-crypt quote reloads with no pick and asks for one', old.sel === '' && old.disp === 'Choose monobar', old);
  ok('its banner names the two monobar lines as "could not be rebuilt"', old.v.missing.map((l) => l.label).sort().join('|') === ['Monobar Indoor Crypt – Install ×2', 'Monobar Indoor Crypt – Memorial ×2'].join('|') && /2 lines could not be rebuilt/.test(old.banner) && old.v.changed.length === 0, { missing: old.v.missing, banner: old.banner.slice(0, 300) });
  ok('picking Single & Tandem shows the memorial as repriced $2,890 → $3,070, nothing missing', old.vSingle.missing.length === 0 && old.vSingle.changed.length === 1 && old.vSingle.changed[0].was === 2890 && old.vSingle.changed[0].now === 3070, old.vSingle);
  ok('picking Deluxe makes it the saved quote again: no change, same total', old.vDeluxe.missing.length === 0 && old.vDeluxe.changed.length === 0 && Math.abs(old.vDeluxe.liveTotal - state.total) < 0.005, old.vDeluxe);
  const rt = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    resetCemQuote();
    $('qMausName').value = 'Eternal Light Mausoleum'; $('qMausPrice').value = '18695';
    $('qMausIndoor').checked = true; $('qMausIndoorQty').value = '2'; $('qMausIndoorMonobar').value = 'single_tandem';
    cemUpdate();
    const st = JSON.parse(JSON.stringify(captureCemState()));
    resetCemQuote();
    const cleared = $('qMausIndoorMonobar').value;
    _bwRestoreCemState(st); cemUpdate();
    const v = bwCompareQuoteVintage(st.lines, st.total, _cemLines, _cemTotal);
    return { saved: st.fields.qMausIndoorMonobar, cleared, back: $('qMausIndoorMonobar').value, v };
  });
  ok('a new quote saves its pick, a fresh quote starts blank, and the pick reloads with no change', rt.saved === 'single_tandem' && rt.cleared === '' && rt.back === 'single_tandem' && !rt.v.missing.length && !rt.v.changed.length, rt);
}

console.log('\n8. Recording, O&C and ECF for these crypts match the sheet');
{
  const r = await build({ mb: 'deluxe', q: 1, price: 14995 });
  ok('Recording Fee $235', amt(r, 'Recording Fee – Entombment') === SHEET.recording, r.lines);
  ok('Open & Closing $1,205', amt(r, 'Mausoleum Entombment O&C') === SHEET.oc, r.lines);
  ok('E.C.F. 10%, a line of its own beside the crypt price (not included in it)', amt(r, 'Mausoleum ECF (10%)') === r2(14995 * SHEET.ecf) && amt(r, 'Chapel of Memories') === 14995, r.lines);
}

ok('no page errors', errs.length === 0, errs.slice(0, 5));
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
