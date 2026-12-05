// Indoor-crypt arrangement by CRYPT KIND, and the crypt vase, against Ray's packages and
// Martice's official crypt price sheet (12/04). The price list wins (Martice 12/04).
//
// Ray's list: D:\Property Cards\out\review\price_lists\ray_2026-11-06\
//   BW Cemetery Price List - For Review (11-18-2026).xlsx, sheet "3A Crypts" (values, no formulas)
//   D7  Entombment O&C, per placement $1,205     D9  Recording fee, per placement $235
//   D10 Monobar #6031 (single & tandem companion) $1,535
//   D11 Monobar #6033 / #6239, each (deluxe companion) $1,445     D14 Monobar install, each $225
//   D15 Crypt vase #5516, includes installation $195
//   Package rows (F space, G ECF, I memorial, J O&C + recording, K package total):
//   row 30 COM G 194,197  Single            1 placement  F 16,995 G 1,700 I 1,760 J 1,440 K 21,895
//   row 33 COM G 112,113  Tandem            2 placements F 22,995 G 2,300 I 3,520 J 2,880 K 31,695
//   row 24 COM G 116...   Deluxe companion  2 placements F 45,990 G 4,600 I 5,010 J 2,880 K 58,480
//   row 29 COM G 118-121  Hidden companion  2 placements F 45,990 G 4,600 I 3,520 J 2,880 K 56,990
//   row 94 ELM Isl 4 N E  Tandem            2 placements F 17,595 G 1,760 I 3,520 J 2,880 K 25,755
// So: Single = 1 bar at $1,535 (+$225), Tandem and Hidden = 2 bars at $1,535, Deluxe = 3 bars at
// $1,445 (5,010 = 3 x 1,670); recording + O&C once per placement.
//
// Ray's G column is 10% of F rounded to the nearest $10 (16,995 -> 1,700; 45,990 -> 4,600); the
// tool's ECF is exactly 10% (1,699.50; 4,599.00) and was NOT changed here. So I and J match to
// the cent, and K matches to the cent once Ray's rounded G is swapped for the tool's exact ECF.
// That difference (50c to $1 per crypt) is asserted below so it cannot drift unnoticed.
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
const TAX = PRICES.current.rates.TAX;
const RAY = [
  { cell: 'row 30', kind: 'single', maus: 'Chapel of Memories', F: 16995, G: 1700, I: 1760, J: 1440, K: 21895, ent: 1, bars: 1, bar: 1535 },
  { cell: 'row 33', kind: 'tandem', maus: 'Chapel of Memories', F: 22995, G: 2300, I: 3520, J: 2880, K: 31695, ent: 2, bars: 2, bar: 1535 },
  { cell: 'row 24', kind: 'deluxe', maus: 'Chapel of Memories', F: 45990, G: 4600, I: 5010, J: 2880, K: 58480, ent: 2, bars: 3, bar: 1445 },
  { cell: 'row 29', kind: 'hidden', maus: 'Chapel of Memories', F: 45990, G: 4600, I: 3520, J: 2880, K: 56990, ent: 2, bars: 2, bar: 1535 },
  { cell: 'row 94', kind: 'tandem', maus: 'Eternal Light Mausoleum', F: 17595, G: 1760, I: 3520, J: 2880, K: 25755, ent: 2, bars: 2, bar: 1535 },
];
const MEM = /^Monobar Indoor Crypt – Memorial/, INST = /^Monobar Indoor Crypt – Install/;

let pass = 0, fail = 0;
const ok = (n, c, x) => {
  if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 1500) : '')); }
};
const c2 = (n) => Math.round(n * 100) / 100;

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

// One indoor-crypt quote on a clean form. The kind is picked through its onchange handler, as a
// counselor would; `bars` (optional) is then typed over the filled count.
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
  cemUpdate();
  if (o.kind != null) { $('qMausIndoorKind').value = o.kind; bwMausKindChanged(); }
  if (o.bars != null) $('qMausIndoorBars').value = String(o.bars);
  if (o.vase) { $('qVase').value = o.vase; $('qty_vase').value = String(o.vaseQty || 1); }
  cemUpdate(); cemUpdate();
  const lines = (_cemLines || []).map((l) => ({ label: l.label, amount: Math.round(l.amount * 100) / 100, taxable: !!l.taxable }));
  return {
    lines,
    pretax: Math.round(lines.filter((l) => !/discount/i.test(l.label)).reduce((a, l) => a + l.amount, 0) * 100) / 100,
    total: Math.round((_cemTotal || 0) * 100) / 100,
    disp: $('qMausIndoorDisp').textContent,
    kindNote: getComputedStyle($('qMausIndoorKindNote')).display !== 'none',
    barsNote: getComputedStyle($('qMausIndoorBarsNote')).display !== 'none' ? $('qMausIndoorBarsNote').textContent : '',
    kind: $('qMausIndoorKind').value, bars: $('qMausIndoorBars').value,
  };
}, o);
const sumOf = (r, re) => c2(r.lines.filter((l) => re.test(l.label)).reduce((a, l) => a + l.amount, 0));
const lineOf = (r, re) => r.lines.find((l) => re.test(l.label));

console.log('\n1. The file and the page carry the sheet\'s numbers');
{
  ok('prices.json: MONOBAR:crypt_single_tandem $1,535 (Ray D10)', FEES['MONOBAR:crypt_single_tandem'] === 1535);
  ok('prices.json: MONOBAR:crypt_deluxe $1,445 (Ray D11)', FEES['MONOBAR:crypt_deluxe'] === 1445);
  ok('prices.json: MONOBAR_INSTALL:crypt $225 (Ray D14)', FEES['MONOBAR_INSTALL:crypt'] === 225);
  ok('prices.json: VASE:crypt $195 (Ray D15; was the 01-2025 workbook\'s $415)', FEES['VASE:crypt'] === 195);
  ok('prices.json: O&C $1,205 and recording $235 (Ray D7, D9)', FEES['OC:mausoleum_entombment'] === 1205 && FEES['RECORDING:all'] === 235);
  const p = await page.evaluate(() => ({
    kinds: JSON.parse(JSON.stringify(BW_CRYPT_KINDS)),
    q: [...document.getElementById('qMausIndoorKind').options].map((o) => o.value),
    c: [...document.getElementById('cmpB_indoorMausKind').options].map((o) => o.value),
    first: document.getElementById('qMausIndoorKind').options[0].textContent,
    install: BW_MONOBAR_INSTALL,
  }));
  const k = p.kinds;
  ok('the kinds carry Ray\'s counts: single 1/1, tandem 2/2, deluxe 2/3, hidden 2/2 (placements/bars)',
    k.single.placements === 1 && k.single.bars === 1 && k.tandem.placements === 2 && k.tandem.bars === 2
    && k.deluxe.placements === 2 && k.deluxe.bars === 3 && k.hidden.placements === 2 && k.hidden.bars === 2, k);
  ok('deluxe uses the $1,445 bar, the others the $1,535 bar', k.deluxe.bar === 'deluxe' && ['single', 'tandem', 'hidden'].every((x) => k[x].bar === 'single_tandem'), k);
  ok('builder and comparison offer the same four kinds, blank first (no silent default)',
    JSON.stringify(p.q) === JSON.stringify(['', 'single', 'tandem', 'deluxe', 'hidden']) && JSON.stringify(p.c) === JSON.stringify(p.q) && /Choose/.test(p.first), p);
  ok('the install is read from the file ($225)', p.install === 225, p.install);
}

console.log('\n2. Each kind against Ray\'s package row, qty 1 (pre-tax, to the cent)');
for (const R of RAY) {
  const r = await build({ kind: R.kind, maus: R.maus, price: R.F });
  const ecf = lineOf(r, /^Mausoleum ECF/).amount;
  const mem = sumOf(r, MEM) + sumOf(r, INST);
  const ocr = sumOf(r, /^Recording Fee – Entombment|^Mausoleum Entombment O&C/);
  const tag = R.kind + ' (Ray 3A ' + R.cell + ', ' + R.maus + ')';
  ok(tag + ': memorial = I ' + R.I.toLocaleString(), mem === R.I, { mem, lines: r.lines });
  ok(tag + ': O&C + recording = J ' + R.J.toLocaleString(), ocr === R.J, { ocr });
  ok(tag + ': ' + R.ent + ' entombment(s), ' + R.bars + ' bar(s) at $' + R.bar + ' + ' + R.bars + ' install(s)',
    sumOf(r, MEM) === R.bars * R.bar && sumOf(r, INST) === R.bars * 225 && sumOf(r, /^Mausoleum Entombment O&C/) === 1205 * R.ent, r.lines);
  ok(tag + ': package = K ' + R.K.toLocaleString() + ' with the exact ECF (' + c2(R.F * 0.1) + ' vs Ray G ' + R.G + ')',
    r.pretax === c2(R.K - R.G + R.F * 0.1) && ecf === c2(R.F * 0.1), { pretax: r.pretax, ecf, want: c2(R.K - R.G + R.F * 0.1) });
  ok(tag + ': the bundle shows I + J = $' + (R.I + R.J).toLocaleString(), r.disp === '$' + (R.I + R.J).toLocaleString('en-US') + '.00', r.disp);
}
{
  const r = await build({ kind: 'single', price: 16995 });
  ok('Ray\'s K vs the tool: the only gap is ECF rounding, single row 30 = $0.50 (21,895 vs 21,894.50)', c2(21895 - r.pretax) === 0.5, r.pretax);
}

console.log('\n3. Qty is crypts: qty 2 doubles the whole package');
for (const R of RAY.slice(0, 4)) {
  const r = await build({ kind: R.kind, q: 2, price: R.F });
  const ent = R.ent * 2, nb = R.bars * 2;
  const okLines = lineOf(r, /^Recording Fee – Entombment/).label === 'Recording Fee – Entombment ×' + ent
    && sumOf(r, /^Mausoleum Entombment O&C/) === 1205 * ent && sumOf(r, MEM) === R.bar * nb
    && lineOf(r, INST).label === 'Monobar Indoor Crypt – Install ×' + nb && sumOf(r, INST) === 225 * nb;
  ok(R.kind + ' x 2 crypts: ' + ent + ' entombments, ' + nb + ' bars + installs = 2 x (I + J) = $' + (2 * (R.I + R.J)).toLocaleString(),
    okLines && r.disp === '$' + (2 * (R.I + R.J)).toLocaleString('en-US') + '.00', r);
}
{
  const r = await build({ kind: 'deluxe', q: 2, price: 45990 });
  ok('the deluxe memorial line names its bars and says "per crypt"', /^Monobar Indoor Crypt – Memorial \(Deluxe Companion: #6033 \+ 2 × #6239 per crypt\) ×6$/.test(lineOf(r, MEM).label), lineOf(r, MEM).label);
}

console.log('\n4. The monobar count is editable for an exception');
{
  const r = await build({ kind: 'deluxe', bars: 2, price: 45990 });
  ok('deluxe with 2 bars typed: 2 x $1,445 + 2 x $225, entombments unchanged', sumOf(r, MEM) === 2890 && sumOf(r, INST) === 450 && sumOf(r, /^Mausoleum Entombment O&C/) === 2410, r.lines);
  ok('the edited line drops the package bar list, and the row names the exception', lineOf(r, MEM).label === 'Monobar Indoor Crypt – Memorial (Deluxe Companion) ×2' && /Exception: 2 monobars per crypt; the Deluxe Companion package has 3/.test(r.barsNote), { l: lineOf(r, MEM).label, note: r.barsNote });
  const r2 = await build({ kind: 'deluxe', bars: 2, q: 2, price: 45990 });
  ok('the edited count still multiplies by crypts: 2 crypts x 2 bars = 4', sumOf(r2, MEM) === 4 * 1445 && sumOf(r2, INST) === 4 * 225, r2.lines);
  const r0 = await build({ kind: 'single', bars: 0, price: 16995 });
  ok('0 bars: no monobar lines, entombment still charged', !r0.lines.some((l) => MEM.test(l.label) || INST.test(l.label)) && sumOf(r0, /^Mausoleum Entombment O&C/) === 1205, r0.lines);
  const back = await page.evaluate(() => { const $ = (id) => document.getElementById(id); $('qMausIndoorKind').value = 'tandem'; bwMausKindChanged(); return $('qMausIndoorBars').value; });
  ok('picking a kind again refills the package count', back === '2', back);
}

console.log('\n5. No kind: no arrangement money, the row asks, the family prints refuse');
{
  const r = await build({ q: 2 });
  ok('no entombment, recording or monobar line', !r.lines.some((l) => MEM.test(l.label) || INST.test(l.label) || /Entombment/.test(l.label)), r.lines);
  ok('the bundle display says "Choose crypt kind" and the prompt shows', r.disp === 'Choose crypt kind' && r.kindNote && r.bars === '', r);
  const g = await page.evaluate(() => {
    const opened = [], alerts = [];
    const o = window.open, a = window.alert;
    window.open = function () { opened.push(1); return null; };
    window.alert = function (m) { alerts.push(String(m)); };
    try { printCemQuote(); } finally { window.open = o; window.alert = a; }
    const pending = bwMonobarPendingMsg('quote');
    document.getElementById('qMausIndoorKind').value = 'single'; bwMausKindChanged(); cemUpdate();   // cemUpdateD is debounced
    return { opened: opened.length, alerts, pending, after: bwMonobarPendingMsg('quote'), note: getComputedStyle(document.getElementById('qMausIndoorKindNote')).display };
  });
  ok('printCemQuote refuses with the reason and opens nothing', g.opened === 0 && g.alerts.length === 1 && /Choose the crypt kind/.test(g.alerts[0]), g);
  ok('picking a kind clears the block and the prompt', g.pending !== '' && g.after === '' && g.note === 'none', g);
}

console.log('\n6. Comparison panel (Option B) Indoor Mausoleum');
{
  const c = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const run = (k) => {
      show('cem-quote', null); resetCemQuote();
      $('cmpB_maus').value = '12995'; $('cmpB_indoorMaus').checked = true; $('cmpB_indoorMausKind').value = k;
      const r = calcBTotal();
      return { lines: r.lines.map((l) => [l.label, l.amount]), flagged: $('cmpB_indoorMausKind').style.borderColor !== '' };
    };
    const out = { single: run('single'), tandem: run('tandem'), deluxe: run('deluxe'), hidden: run('hidden'), none: run('') };
    const opened = [], alerts = [];
    const o = window.open, a = window.alert;
    window.open = function () { opened.push(1); return null; };
    window.alert = function (m) { alerts.push(String(m)); };
    try { printCompare(); } finally { window.open = o; window.alert = a; }
    out.gate = { opened: opened.length, alerts };
    resetCemQuote();
    return out;
  });
  const arr = (r) => c2(r.lines.filter((l) => /Entombment|Monobar Indoor/.test(l[0])).reduce((a, l) => a + l[1], 0));
  for (const R of RAY.slice(0, 4)) ok('Option B ' + R.kind + ': arrangement = I + J = $' + (R.I + R.J).toLocaleString() + ' (Ray 3A ' + R.cell + ')', arr(c[R.kind]) === R.I + R.J, c[R.kind].lines);
  ok('no kind: no arrangement lines, the choice is flagged', arr(c.none) === 0 && c.none.flagged && !c.deluxe.flagged, c.none);
  ok('the comparison print refuses while Option B has no kind', c.gate.opened === 0 && c.gate.alerts.length === 1 && /Option B/.test(c.gate.alerts[0]), c.gate);
}

console.log('\n7. Crypt vase: $195, installation included (Ray D15)');
{
  const base = await build({ kind: 'single', price: 16995 });
  const v = await build({ kind: 'single', price: 16995, vase: '195', vaseQty: 1 });
  const v2 = await build({ kind: 'single', price: 16995, vase: '195', vaseQty: 2 });
  const opts = await page.evaluate(() => ['qVase', 'cmpB_vase'].map((id) => [...document.getElementById(id).options].filter((o) => /#5516/.test(o.textContent)).map((o) => [o.value, o.textContent])));
  ok('the crypt vase option is $195 in the builder and the comparison, and equals VASE:crypt', opts.every((a) => a.length === 1 && a[0][0] === String(FEES['VASE:crypt']) && /— \$195$/.test(a[0][1])), opts);
  const vl = v.lines.filter((l) => /vase/i.test(l.label));
  ok('one vase line at $195, taxable; qty 2 is $390', vl.length === 1 && vl[0].amount === 195 && vl[0].taxable && sumOf(v2, /vase/i) === 390, { vl, v2: v2.lines.filter((l) => /vase/i.test(l.label)) });
  ok('no separate vase install: the only install line is the monobar\'s', v.lines.filter((l) => /install/i.test(l.label)).map((l) => l.label).join() === 'Monobar Indoor Crypt – Install', v.lines);
  ok('the vase adds exactly $195 + tax and nothing else', Math.abs(v.total - base.total - 195 * (1 + TAX)) < 0.011, { v: v.total, base: base.total });
}

console.log('\n8. Saved quotes reload');
{
  const state = FIXD.saved['mausIndoor/2/preneed/none'];   // saved by the code before 12/04
  const old = await page.evaluate((s) => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null);
    try { resetCemQuote(); } catch (e) {}
    _bwRestoreCemState(JSON.parse(JSON.stringify(s)));
    cemUpdate();
    const v = bwCompareQuoteVintage(s.lines, s.total, _cemLines, _cemTotal);
    bwShowVintageBanner('cem-quote', 'Nov 20, 2026', v);
    const banner = ($('bwVintageBanner') || {}).textContent || '';
    const out = { kind: $('qMausIndoorKind').value, disp: $('qMausIndoorDisp').textContent, pending: bwMonobarPendingMsg('quote'), v, banner };
    // The counselor answers: it is one deluxe companion crypt (the old qty 2 meant 2 entombments).
    $('qMausIndoorKind').value = 'deluxe'; bwMausKindChanged();
    $('qMausIndoorQty').value = '1'; cemUpdate();
    out.after = bwCompareQuoteVintage(s.lines, s.total, _cemLines, _cemTotal);
    bwHideVintageBanner();
    return out;
  }, state);
  ok('an old saved indoor-crypt quote reopens asking for the crypt kind, and will not print yet', old.kind === '' && old.disp === 'Choose crypt kind' && old.pending !== '', old);
  const saved4 = ['Recording Fee – Entombment ×2 — $470.00', 'Mausoleum Entombment O&C ×2 — $2,410.00', 'Monobar Indoor Crypt – Memorial ×2 — $2,890.00', 'Monobar Indoor Crypt – Install ×2 — $450.00'];
  ok('its banner shows what was saved: the 4 arrangement lines with their saved amounts', /4 lines could not be rebuilt/.test(old.banner) && saved4.every((t) => old.banner.indexOf(t.replace(' — ', ' — ')) > -1 || old.banner.indexOf(t.split(' — ')[0]) > -1) && old.v.missing.length === 4 && old.v.changed.length === 0,
    { banner: old.banner.slice(0, 600), missing: old.v.missing });
  ok('the banner lists the saved amounts', old.v.missing.map((l) => l.amount).sort((a, b) => a - b).join() === '450,470,2410,2890', old.v.missing);
  ok('after picking Deluxe, 1 crypt: recording and O&C match what was saved; the bars now follow the package (2 saved -> 3)',
    old.after.missing.map((l) => l.label).sort().join('|') === 'Monobar Indoor Crypt – Install ×2|Monobar Indoor Crypt – Memorial ×2' && old.after.changed.length === 0, old.after);
  const rt = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    resetCemQuote();
    $('qMausName').value = 'Eternal Light Mausoleum'; $('qMausPrice').value = '17595';
    $('qMausIndoor').checked = true; $('qMausIndoorQty').value = '2';
    $('qMausIndoorKind').value = 'tandem'; bwMausKindChanged();
    $('qMausIndoorBars').value = '3'; cemUpdate();
    const st = JSON.parse(JSON.stringify(captureCemState()));
    resetCemQuote();
    const cleared = [$('qMausIndoorKind').value, $('qMausIndoorBars').value];
    _bwRestoreCemState(st); cemUpdate();
    const v = bwCompareQuoteVintage(st.lines, st.total, _cemLines, _cemTotal);
    return { saved: [st.fields.qMausIndoorKind, st.fields.qMausIndoorBars], cleared, back: [$('qMausIndoorKind').value, $('qMausIndoorBars').value], v };
  });
  ok('a new quote saves its kind and edited count, a fresh quote starts blank, and it reloads unchanged',
    rt.saved.join() === 'tandem,3' && rt.cleared.join() === ',' && rt.back.join() === 'tandem,3' && !rt.v.missing.length && !rt.v.changed.length, rt);
}

ok('no page errors', errs.length === 0, errs.slice(0, 5));
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
