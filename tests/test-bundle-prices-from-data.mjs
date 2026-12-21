// Cemetery bundle prices come from the price data, not from literals (Martice, 2026-12-04,
// before the 1/1/2027 price list).
//
// The Standard Burial / Urn Burial bundles, the standalone vault-setting rows, the Garden of
// Meditation Interlude Urn and the comparison panel's quick arrangements used to carry their
// prices as literals in the code ($2,305 / $685 / $935 / $575 / $665 / the $225 monobar
// install). A price-list update to the vault list or the setting rows left every bundle on the
// old price. They now read the item from where the tool sells it on its own:
//   vault    the #qVault <option> with that product name      (bwVaultPrice)
//   setting  the #qSettingBurial / #qSettingCrem label         (bwSettingPrice)
//   urn      URN_DATA                                          (bwUrnPrice)
//
// 1. MONEY IS IDENTICAL. tests/fixtures/bundle-prices-baseline.json was recorded from the code
//    BEFORE this change (`node tests/test-bundle-prices-from-data.mjs --capture` at 520fa2d5).
//    Every bundle, qty 1 and 2, pre-need and at-need, with and without each promo: every line
//    (label, amount, taxable) and the total must match it exactly. Same for the comparison panel.
// 2. SAVED QUOTES RELOAD WITH THE SAME MONEY. The fixture also holds quote states captured by
//    captureCemState() under the old code. Each is restored here (the loadSavedCemQuote path,
//    minus the Firebase read) and must rebuild to the saved lines and total.
// 3. CHANGING THE SOURCE CHANGES THE BUNDLE. Raise the Monticello option / setting labels /
//    Interlude Urn catalog price in the page and the bundle lines, standalone setting lines,
//    comparison lines and the displayed item prices all follow.
// 4. A missing source item is a visible error, never a silent $0 bundle line.
//
// AMENDED 2026-12-04, the indoor-crypt arrangement (tests/test-crypt-monobar-vase.mjs owns it,
// to the cent against Ray's packages). It used to be 1 entombment + 1 deluxe $1,445 monobar per
// qty for every crypt; it is now priced by the CRYPT KIND the counselor picks (Single, Tandem,
// Deluxe or Hidden companion: Ray's entombment and monobar counts), qty = crypts, and nothing
// until a kind is picked. No kind reproduces the old money, by design. The intended differences:
//   a. mausIndoor (28 quotes) and cmp/indoorMaus (10 comparisons) leave the identity checks in
//      sections 1 and 2. Every other bundle is still held to the recording line for line.
//   b. The 4 mausIndoor states SAVED under the old code reload with no kind: the bundle's 4 lines
//      are reported "could not be rebuilt" (the banner lists them with their saved amounts) and
//      every other line is identical, except that the promo_burial state's $1,000 Burial O&C
//      credit leaves its discount line with the O&C it was taken against.
//   c. The fixture is as recorded at 520fa2d5; nothing in it was amended.
//
// AMENDED 2026-12-05, urn burial by section (Martice's binding rulings; tests/test-urn-burial-by-
// section.mjs owns the rule). The baseline's "urn garden" bundle is the Lake Urn Garden, which is
// now a SINGLE space: ONE Batesville cultured marble single urn at $395 instead of the Monticello
// urn vault. Setting, recording and the $875 O&C are unchanged. The intended differences:
//   d. urnGarden (28 quotes) and cmp/stdUrnGarden (10 comparisons) leave the identity checks. With
//      no discount they must equal the recording line for line, except that the Monticello urn
//      vault line is the marble urn line at $395 per urn (and the total moves by that, with tax).
//   e. The 4 urnGarden states SAVED under the old code reload with exactly one line missing, the
//      Monticello urn vault (the vintage banner names it as taken off by the section rule), the
//      marble urn in its place, and every other line identical.
//
// AMENDED 2026-12-21, gap list #5 (at-need quotes get no pre-need promotion money). At need, a Q4
// row (promo_burial / promo_crem / promo_property) now gives $0 and prints no line; the app has
// never priced them at need. The intended difference:
//   f. at-need cases with a Q4 row equal the recording with its discount line removed and the
//      total up by that discount (an exempt discount; tax is unchanged). The Veteran Space Credit
//      still applies at need and is held to the recording as before.
//
// AMENDED 2026-12-21, app-gap batch 2 (Martice's 12/18 ruling + the batch-1 rules carried to the
// comparison panel; tests/test-gap-16.mjs and tests/test-gap-cmpb.mjs own the rules):
//   g. Q4 Cremation is for CREMATION PLACEMENTS only. A pre-need promo_crem row on a casket bundle
//      on a lawn space (burial, burialNoVault, burialPlusList, settings) or on a crypt (mausOutdoor)
//      now gives $0: the recording with its discount line removed and the total up by it (an
//      exempt discount; tax unchanged). On a lawn space with an urn placed in it (urnLawn,
//      urnNoSetting) the money is the recording's and the label reads "20% off the lawn space for
//      the urn" instead of "20% off cremation property". Saved promo_crem states of those bundles
//      reload with that same difference (the vintage banner may name it); the old mausIndoor
//      promo_crem state reloads without its 10% crypt line.
//   h. Comparison panel: at need a Q4 row gives $0 (as (f)); Q4 Cremation on the casket Standard
//      Burial gives $0 (as (g)); "10% off Services" no longer comes off the ECF, so its discount is
//      10% of the exempt items less the ECF line and the total moves by the difference.
//
// Fake Firebase only; production is never contacted. Nothing here saves or persists: the
// "saved quotes" are state objects read from the fixture and restored in memory.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const CAPTURE = process.argv.includes('--capture');
const FIX = 'tests/fixtures/bundle-prices-baseline.json';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => {
  if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 1500) : '')); }
};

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

// ── The matrix ───────────────────────────────────────────────────────────────────────────
const LAWN = '18|6995|1050', LAKE = 'lake_urn|5495|825';
const BUNDLES = {
  burial:        { garden: LAWN, check: 'qBurialArrange', qtyId: 'qBurialArrangeQty', disp: 'qBurialArrangeDisp' },
  burialNoVault: { garden: LAWN, check: 'qBurialArrange', qtyId: 'qBurialArrangeQty', disp: 'qBurialArrangeDisp', untick: ['qBAItemVault'] },
  urnLawn:       { garden: LAWN, check: 'qUrnArrange', qtyId: 'qUrnArrangeQty', disp: 'qUrnArrangeDisp' },
  urnGarden:     { garden: LAKE, check: 'qUrnArrange', qtyId: 'qUrnArrangeQty', disp: 'qUrnArrangeDisp' },
  urnNoSetting:  { garden: LAWN, check: 'qUrnArrange', qtyId: 'qUrnArrangeQty', disp: 'qUrnArrangeDisp', untick: ['qUAItemSetting'] },
  nicheGlass:    { niche: ['Crystal Niches', 3995], check: 'qNicheGlass', qtyId: 'qNicheGlassQty', disp: 'qNicheGlassDisp' },
  nicheGranite:  { niche: ['Court of Honor Niches', 4395], check: 'qNicheGranite', qtyId: 'qNicheGraniteQty', disp: 'qNicheGraniteDisp' },
  nicheMeditate: { niche: ['Garden of Meditation Niches', 5995], check: 'qNicheGranite', qtyId: 'qNicheGraniteQty', disp: 'qNicheGraniteDisp' },
  mausIndoor:    { maus: ['Chapel of Memories', 14995], check: 'qMausIndoor', qtyId: 'qMausIndoorQty', disp: 'qMausIndoorDisp' },
  mausOutdoor:   { maus: ['Garden Court Mausoleum', 12995], check: 'qMausOutdoor', qtyId: 'qMausOutdoorQty', disp: 'qMausOutdoorDisp' },
  scatterRose:   { garden: 'scatter_rose|545|85', qtyId: 'qGardenQty' },
  scatterEternal:{ garden: 'scatter_eternal|435|70', qtyId: 'qGardenQty' },
  scatterOssuary:{ garden: 'scatter_ossuary|325|50', qtyId: 'qGardenQty' },
  // The standalone setting rows read the same source as the bundles' setting lines.
  settings:      { garden: LAWN, settings: true },
  // A list vault (Monticello from #qVault) beside the burial bundle: auto-setting interplay.
  burialPlusList:{ garden: LAWN, check: 'qBurialArrange', qtyId: 'qBurialArrangeQty', disp: 'qBurialArrangeDisp', listVault: 'Monticello Burial Vault', untick: ['qBAItemVault'] },
};
const PROMOS = {
  none: null,
  promo_burial: { mode: 'promo_burial' },
  promo_crem: { mode: 'promo_crem' },
  promo_property: { mode: 'promo_property' },
  promo_veteran: { mode: 'promo_veteran', dd214: true },
  pct_taxable10: { mode: 'percent_taxable', amt: 10 },
  flat_exempt100: { mode: 'flat_exempt', amt: 100 },
};
const cases = [];
for (const b of Object.keys(BUNDLES)) for (const q of [1, 2]) for (const need of ['preneed', 'atneed']) for (const p of Object.keys(PROMOS)) cases.push({ b, q, need, p });
const key = (c) => [c.b, c.q, c.need, c.p].join('/');

// Build one cemetery quote on a clean form; return its lines, total and the bundle display.
async function build(c, saveState) {
  return page.evaluate(({ spec, c, promo, saveState }) => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null);
    resetCemQuote();
    if (c.need === 'atneed') { $('cemTypeAN').checked = true; bwNeedToggle('cem'); }
    if (spec.garden) $('qGarden').value = spec.garden;
    if (spec.niche) { $('qNicheName').value = spec.niche[0]; bwFillSpaceSelect('niche', spec.niche[0]); $('qNichePrice').value = String(spec.niche[1]); }
    if (spec.maus) { $('qMausName').value = spec.maus[0]; bwFillSpaceSelect('maus', spec.maus[0]); $('qMausPrice').value = String(spec.maus[1]); }
    if (spec.listVault) {
      const v = $('qVault');
      v.selectedIndex = [...v.options].findIndex((o) => o.text.replace(/\s*\$[\d,]+$/, '') === spec.listVault);
      $('qVaultQty').value = String(c.q);
      vaultAdd();
    }
    if (spec.settings) {
      $('qSettingBurial').checked = true; $('qSettingBurialQty').value = String(c.q);
      $('qSettingCrem').checked = true; $('qSettingCremQty').value = String(c.q);
    }
    (spec.untick || []).forEach((id) => { $(id).checked = false; });
    if (spec.check) $(spec.check).checked = true;
    if (spec.qtyId) $(spec.qtyId).value = String(c.q);
    if (promo) {
      addCemDiscount();
      const rows = document.querySelectorAll('#cemDiscountList .disc-row');
      const row = rows[rows.length - 1];
      row.querySelector('.disc-mode').value = promo.mode;
      cemDiscModeChange(row.querySelector('.disc-mode'));
      if (promo.amt != null) row.querySelector('.disc-amt').value = String(promo.amt);
      if (promo.dd214) { const d = row.querySelector('.disc-dd214'); if (d) d.checked = true; }
    }
    cemUpdate(); cemUpdate();
    const out = {
      lines: (_cemLines || []).map((l) => ({ label: l.label, amount: Math.round(l.amount * 100) / 100, taxable: !!l.taxable, isDiscount: !!l.isDiscount })),
      total: Math.round((_cemTotal || 0) * 100) / 100,
      disp: spec.disp ? $(spec.disp).textContent : null,
    };
    if (saveState) {
      // Saved as captureCemState() saves it. Only the fields that differ from a fresh form are
      // kept in the fixture (a restore starts from resetCemQuote(), so the rest are already
      // those values); lines and total are kept whole.
      const st = captureCemState(), def = window.__bwDefFields || {};
      st.fields = Object.fromEntries(Object.entries(st.fields).filter(([k, v]) => def[k] !== v));
      out.state = st;
    }
    return out;
  }, { spec: BUNDLES[c.b], c, promo: PROMOS[c.p], saveState });
}

// The comparison panel's quick arrangements (Option B, manual mode). No quantity there.
const CMP = { stdBurial: LAWN, stdUrnLawn: LAWN, stdUrnGarden: LAKE, indoorMaus: '', outdoorMaus: '', glassNiche: '', graniteNiche: '' };
const CMP_BOX = { stdBurial: 'cmpB_stdBurial', stdUrnLawn: 'cmpB_stdUrn', stdUrnGarden: 'cmpB_stdUrn', indoorMaus: 'cmpB_indoorMaus', outdoorMaus: 'cmpB_outdoorMaus', glassNiche: 'cmpB_glassNiche', graniteNiche: 'cmpB_graniteNiche' };
const CMP_DISC = ['', 'promo_burial', 'promo_crem', 'pct10_merch', 'pct10_svc'];
const cmpCases = [];
for (const k of Object.keys(CMP)) for (const need of ['preneed', 'atneed']) for (const d of CMP_DISC) cmpCases.push({ k, need, d });
async function cmp(c) {
  return page.evaluate(({ c, garden, box }) => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null);
    resetCemQuote();
    if (c.need === 'atneed') { $('cemTypeAN').checked = true; bwNeedToggle('cem'); }
    $('cmpB_garden').value = garden;
    if (/Maus/.test(box)) $('cmpB_maus').value = '12995';
    if (/Niche/.test(box)) $('cmpB_niche').value = '4395';
    $(box).checked = true;
    $('cmpB_discType').value = c.d;
    const r = calcBTotal();
    return { lines: r.lines.map((l) => ({ label: l.label, amount: Math.round(l.amount * 100) / 100, taxable: !!l.taxable })), total: Math.round(r.total * 100) / 100 };
  }, { c, garden: CMP[c.k], box: CMP_BOX[c.k] });
}
const cmpKey = (c) => ['cmp', c.k, c.need, c.d || 'none'].join('/');

// Which built quotes are also kept as saved-quote states (the reload check). Not at-need with a
// monthly incentive: loading an at-need quote strips those rows (cemQuoteTypeChange: at-need
// property is not eligible), so no saved at-need quote carries one. (Those 30 states were
// recorded in the first capture and pruned from the fixture; the recorded data is otherwise as
// captured.)
const SAVED = cases.filter((c) => c.q === 2 && (c.p === 'none' || ((c.p === 'promo_burial' || c.p === 'promo_crem') && c.need === 'preneed'))).map(key);

// ── Capture mode: record today's money from whatever code is being served ──────────────
if (CAPTURE) {
  await page.evaluate(() => { show('cem-quote', null); resetCemQuote(); window.__bwDefFields = captureCemState().fields; });
  const fix = { recorded: new Date().toISOString(), note: 'Recorded from the code BEFORE bundle prices were read from data (520fa2d5). Do not regenerate to make a failure go away.', quotes: {}, compare: {}, saved: {} };
  for (const c of cases) {
    const r = await build(c, SAVED.includes(key(c)));
    if (r.state) { fix.saved[key(c)] = r.state; delete r.state; }
    fix.quotes[key(c)] = r;
  }
  for (const c of cmpCases) fix.compare[cmpKey(c)] = await cmp(c);
  fs.writeFileSync(FIX, JSON.stringify(fix, null, 0));
  console.log('captured ' + Object.keys(fix.quotes).length + ' quotes, ' + Object.keys(fix.compare).length + ' comparisons, ' + Object.keys(fix.saved).length + ' saved states -> ' + FIX);
  console.log('page errors: ' + errs.length + (errs.length ? '\n  ' + errs.slice(0, 5).join('\n  ') : ''));
  await browser.close();
  process.exit(0);
}

const FIXD = JSON.parse(fs.readFileSync(FIX, 'utf8'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('\n0. The lookups exist and read today\'s list');
{
  const r = await page.evaluate(() => ({
    bv: bwVaultPrice('Monticello Burial Vault'), uv: bwVaultPrice('Monticello Urn Vault'),
    sb: bwSettingPrice('burial'), sc: bwSettingPrice('crem'), iu: bwUrnPrice('Interlude Urn'),
  }));
  ok('Monticello Burial Vault reads $2,305 from #qVault', r.bv === 2305, r);
  ok('Monticello Urn Vault reads $935 from #qVault', r.uv === 935, r);
  ok('Burial Vault Setting reads $685 from its row', r.sb === 685, r);
  ok('Cremation Vault Setting reads $575 from its row', r.sc === 575, r);
  ok('Interlude Urn reads $665 from URN_DATA', r.iu === 665, r);
  const shown = await page.evaluate(() => [...document.querySelectorAll('[data-item-price]')].map((e) => e.getAttribute('data-item-price') + '=' + e.textContent));
  ok('every displayed item price is filled from the same source', shown.length >= 8 && shown.every((s) => /=\$[\d,]+$/.test(s)), shown);
}

// (d)/(e) above: the Lake Urn Garden single carries the $395 marble single urn, not the Monticello.
const LUG_URN = 'Batesville Cultured Marble Urn (single)';
// The garden option was split the same day: the one "Lake Urn Garden" option is now its single.
const lugSwap = (label) => label.replace(/^Monticello Urn Vault(?= ×\d|$)/, LUG_URN)
  .replace(/^Lake Urn Garden —$/, 'Lake Urn Garden – Single (Granite or Bronze) —')   // the name since 12/09 (Williamsburg has its own option)
  .replace(/^Lake Urn Garden$/, 'Lake Urn Garden – Single');
const lugAmt = (label, amt) => { const m = /^Monticello Urn Vault(?: ×(\d+))?$/.exec(label); return m ? 395 * (Number(m[1]) || 1) : amt; };
const lugNone = [];
// (g) above: Q4 Cremation, cremation placements only.
const CREM_CASKET = ['burial', 'burialNoVault', 'burialPlusList', 'settings', 'mausOutdoor'];
const CREM_LAWN_URN = ['urnLawn', 'urnNoSetting'];
function cremRuled(b, want) {
  if (CREM_CASKET.includes(b)) {
    const off = want.lines.filter((l) => l.isDiscount).reduce((a, l) => a - l.amount, 0);
    return { ...want, lines: want.lines.filter((l) => !l.isDiscount), total: Math.round((want.total + off) * 100) / 100 };
  }
  if (CREM_LAWN_URN.includes(b)) return { ...want, lines: want.lines.map((l) => l.isDiscount ? { ...l, label: l.label.replace('20% off cremation property', '20% off the lawn space for the urn') } : l) };
  return want;
}
console.log('\n1. Every bundle total is identical to the pre-change baseline (' + cases.length + ' quotes)');
{
  const bad = [];
  let n = 0;
  const groups = {};
  for (const c of cases) {
    if (c.b === 'mausIndoor') continue;   // (a) above
    if (c.b === 'urnGarden') { if (c.p === 'none') lugNone.push(c); continue; }   // (d) above
    const r = await build(c, false);
    let want = FIXD.quotes[key(c)];
    if (want && c.need === 'atneed' && /^promo_(burial|crem|property)$/.test(c.p)) {   // (f) above
      const off = want.lines.filter((l) => l.isDiscount).reduce((a, l) => a - l.amount, 0);
      want = { ...want, lines: want.lines.filter((l) => !l.isDiscount), total: Math.round((want.total + off) * 100) / 100 };
    }
    if (want && c.need === 'preneed' && c.p === 'promo_crem') want = cremRuled(c.b, want);   // (g) above
    n++;
    const g = c.b;
    groups[g] = groups[g] || { n: 0, bad: 0 };
    groups[g].n++;
    if (!want || !same(r, want)) { bad.push({ case: key(c), got: r, want }); groups[g].bad++; }
  }
  for (const [g, s] of Object.entries(groups)) ok(g + ': ' + s.n + ' quotes (qty 1/2, pre/at-need, 7 promo states) match line for line', s.bad === 0, bad.filter((b) => b.case.startsWith(g + '/')).slice(0, 2));
  ok('all ' + n + ' quotes matched', bad.length === 0, bad.slice(0, 1));
  // (d) the Lake Urn Garden bundle, no discount: the recording with the vault line swapped.
  const lugBad = [];
  for (const c of lugNone) {
    const r = await build(c, false), want = FIXD.quotes[key(c)];
    const wantLines = want.lines.map((l) => ({ ...l, label: lugSwap(l.label), amount: lugAmt(l.label, l.amount) }));
    const wantTotal = Math.round((want.total - (935 - 395) * c.q * 1.104) * 100) / 100;
    if (!same(r.lines, wantLines) || Math.abs(r.total - wantTotal) > 0.011) lugBad.push({ case: key(c), got: r, wantLines, wantTotal });
  }
  ok('urnGarden (Lake Urn Garden single), ' + lugNone.length + ' no-discount quotes: the recording line for line, Monticello urn vault -> $395 marble single urn', lugNone.length === 4 && lugBad.length === 0, lugBad.slice(0, 1));
  // The cases that matter to Martice by name, as plain numbers.
  const t = (k) => FIXD.quotes[k] && FIXD.quotes[k].disp;
  ok('baseline sanity: Standard Burial bundle was $4,760 at qty 1', /4,760/.test(t('burial/1/preneed/none')), t('burial/1/preneed/none'));
  ok('baseline sanity: Standard Urn bundle (lawn) was $2,730 at qty 1', /2,730/.test(t('urnLawn/1/preneed/none')), t('urnLawn/1/preneed/none'));
  ok('baseline sanity: Standard Urn bundle (urn garden) was $5,240 at qty 2', /5,240/.test(t('urnGarden/2/preneed/none')), t('urnGarden/2/preneed/none'));
}

console.log('\n2. Comparison panel quick arrangements are identical (' + cmpCases.length + ' cases)');
{
  const bad = [];
  for (const c of cmpCases) {
    if (c.k === 'indoorMaus') continue;   // (a) above
    if (c.k === 'stdUrnGarden') {         // (d) above
      if (c.d) continue;
      const r = await cmp(c), want = FIXD.compare[cmpKey(c)];
      const wantLines = want.lines.map((l) => ({ ...l, label: lugSwap(l.label), amount: lugAmt(l.label, l.amount) }));
      const wantTotal = Math.round((want.total - (935 - 395) * 1.104) * 100) / 100;
      ok('comparison Standard Urn, Lake Urn Garden single (' + c.need + '): the recording with the $395 marble single urn for the Monticello', same(r.lines, wantLines) && Math.abs(r.total - wantTotal) < 0.011, { got: r, wantLines, wantTotal });
      continue;
    }
    const r = await cmp(c);
    let want = FIXD.compare[cmpKey(c)];
    if (want) {   // (h) above
      const isD = (l) => l.amount < 0;
      const dropDisc = (w) => { const off = w.lines.filter(isD).reduce((a, l) => a - l.amount, 0); return { ...w, lines: w.lines.filter((l) => !isD(l)), total: Math.round((w.total + off) * 100) / 100 }; };
      if (c.need === 'atneed' && /^promo_/.test(c.d)) want = dropDisc(want);
      else if (c.d === 'promo_crem' && c.k === 'stdBurial') want = dropDisc(want);
      if (c.d === 'pct10_svc') {
        const old = want.lines.filter(isD).reduce((a, l) => a - l.amount, 0);
        const base = want.lines.filter((l) => !isD(l) && !l.taxable && !/ECF|Endowment Care/i.test(l.label)).reduce((a, l) => a + l.amount, 0);
        const nu = Math.round(base * 0.10 * 100) / 100;
        want = { ...want, lines: want.lines.map((l) => isD(l) ? { ...l, amount: -nu } : l), total: Math.round((want.total + old - nu) * 100) / 100 };
      }
    }
    if (!want || !same(r, want)) bad.push({ case: cmpKey(c), got: r, want });
  }
  ok('every comparison matches line for line', bad.length === 0, bad.slice(0, 2));
}

console.log('\n3. Quotes saved under the old code reload with the same money (' + SAVED.length + ' states)');
{
  const bad = [], mausOld = [], lugOld = [];
  ok('the fixture holds every saved state this suite reloads', SAVED.every((k) => FIXD.saved[k]), SAVED.filter((k) => !FIXD.saved[k]));
  for (const [k, state] of Object.entries(FIXD.saved).filter(([k]) => SAVED.includes(k))) {
    const r = await page.evaluate((s) => {
      show('cem-quote', null);
      try { resetCemQuote(); } catch (e) {}
      _bwRestoreCemState(JSON.parse(JSON.stringify(s)));
      cemUpdate();
      const v = bwCompareQuoteVintage(s.lines, s.total, _cemLines, _cemTotal);
      return { total: Math.round(_cemTotal * 100) / 100, lines: _cemLines.map((l) => [l.label, Math.round(l.amount * 100) / 100]), v };
    }, state);
    const want = state.lines.map((l) => [l.label, Math.round(l.amount * 100) / 100]);
    const unchanged = r.v && !(r.v.changed || []).length && !(r.v.missing || []).length && !(r.v.added || []).length;
    if (k.startsWith('mausIndoor/')) {
      // (b) above: saved before the crypt kind existed. The bundle's 4 lines (recording, O&C,
      // monobar, install) are reported missing, nothing is repriced, the rest is the saved quote.
      const isBundle = (l) => /^(Monobar Indoor Crypt – (Memorial|Install)|Recording Fee – Entombment|Mausoleum Entombment O&C)/.test(l[0]);
      const missing = (r.v.missing || []).map((l) => l.label).sort();
      const wantMissing = want.filter(isBundle).map((l) => l[0]).sort();
      // The promo's $1,000 Burial O&C credit is per O&C opening, so it leaves with the O&C until a
      // kind is picked: the discount line loses exactly that part and nothing else.
      const OC_CREDIT = / \+ −\$1,000 Burial O&C$/;
      let wantLive = want.filter((l) => !isBundle(l)).map((l) => OC_CREDIT.test(l[0]) ? [l[0].replace(OC_CREDIT, ''), Math.round((l[1] + 1000) * 100) / 100] : l);
      if (/\/promo_crem$/.test(k)) wantLive = wantLive.filter((l) => l[1] >= 0);   // (g) above: no Q4 Cremation on a crypt
      if (!same(missing, wantMissing) || wantMissing.length !== 4 || (r.v.changed || []).length || !same(r.lines, wantLive)) bad.push({ k, got: r, wantLive, step: 'reload' });
      mausOld.push(k);
      continue;
    }
    if (k.startsWith('urnGarden/')) {
      // (e) above: the Monticello urn vault is the one line missing; the marble urn is in its place.
      const missing = (r.v.missing || []).map((l) => l.label);
      const wantLive = want.map((l) => [lugSwap(l[0]), lugAmt(l[0], l[1])]);
      if (missing.join() !== 'Monticello Urn Vault ×2' || (r.v.changed || []).length || !same(r.lines.filter((l) => !/discount|promo|credit|incentive|−/i.test(l[0])), wantLive.filter((l) => !/discount|promo|credit|incentive|−/i.test(l[0])))) bad.push({ k, got: r, wantLive, step: 'lug reload' });
      lugOld.push(k);
      continue;
    }
    const kb = k.split('/')[0];
    if (/\/preneed\/promo_crem$/.test(k) && (CREM_CASKET.includes(kb) || CREM_LAWN_URN.includes(kb))) {   // (g) above
      const isD = (l) => l[1] < 0;
      const off = want.filter(isD).reduce((a, l) => a - l[1], 0);
      const wantG = CREM_CASKET.includes(kb) ? want.filter((l) => !isD(l)) : want.map((l) => isD(l) ? [l[0].replace('20% off cremation property', '20% off the lawn space for the urn'), l[1]] : l);
      const wantT = Math.round(((CREM_CASKET.includes(kb) ? state.total + off : state.total)) * 100) / 100;
      if (Math.abs(r.total - wantT) > 0.005 || !same(r.lines, wantG)) bad.push({ k, got: r, wantG, wantT, step: '(g) reload' });
      continue;
    }
    if (r.total !== Math.round(state.total * 100) / 100 || !same(r.lines, want) || !unchanged) bad.push({ k, got: r, wantTotal: state.total });
  }
  ok('every saved state rebuilds to its saved lines and total, and the vintage check sees no change', bad.length === 0, bad.slice(0, 1));
  ok('the ' + mausOld.length + ' old indoor-crypt saved states reload asking for the kind, with exactly the bundle\'s 4 lines "could not be rebuilt"', mausOld.length === 4 && bad.length === 0, mausOld);
  ok('the ' + lugOld.length + ' old Lake Urn Garden saved states reload with the marble single urn, only the Monticello urn vault missing', lugOld.length === 4 && bad.length === 0, lugOld);
}

console.log('\n4. Changing the source price changes the bundle line');
{
  const r = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const v = $('qVault');
    const bOpt = [...v.options].find((o) => /^Monticello Burial Vault \$/.test(o.text));
    const uOpt = [...v.options].find((o) => /^Monticello Urn Vault \$/.test(o.text));
    const sB = document.querySelector('label[for="qSettingBurial"]'), sC = document.querySelector('label[for="qSettingCrem"]');
    const iu = URN_DATA.find((u) => u.n === 'Interlude Urn');
    const orig = { b: [bOpt.value, bOpt.text], u: [uOpt.value, uOpt.text], sB: sB.textContent, sC: sC.textContent, iu: iu.p };
    // A 1/1/2027-style price-list update, made where the tool sells each item on its own.
    bOpt.value = '2405'; bOpt.text = 'Monticello Burial Vault $2,405';
    uOpt.value = '985'; uOpt.text = 'Monticello Urn Vault $985';
    sB.textContent = 'Burial Vault Setting — $715';
    sC.textContent = 'Cremation Vault Setting — $600';
    iu.p = 695;
    bwApplyItemPriceLabels();
    const out = {};
    const L = () => (_cemLines || []).map((l) => [l.label, l.amount]);
    show('cem-quote', null);
    resetCemQuote(); $('qGarden').value = '18|6995|1050'; $('qBurialArrange').checked = true; $('qBurialArrangeQty').value = '2'; cemUpdate();
    out.burial = { lines: L(), disp: $('qBurialArrangeDisp').textContent };
    resetCemQuote(); $('qGarden').value = '18|6995|1050'; $('qUrnArrange').checked = true; cemUpdate();
    out.urn = { lines: L(), disp: $('qUrnArrangeDisp').textContent };
    resetCemQuote(); $('qSettingBurial').checked = true; $('qSettingCrem').checked = true; $('qSettingCremQty').value = '3'; cemUpdate();
    out.settings = L();
    resetCemQuote(); $('qNicheName').value = 'Garden of Meditation Niches'; $('qNichePrice').value = '5995'; $('qNicheGranite').checked = true; cemUpdate();
    out.interlude = L().filter((l) => /Interlude/.test(l[0]));
    resetCemQuote(); $('cmpB_garden').value = '18|6995|1050'; $('cmpB_stdBurial').checked = true; $('cmpB_stdUrn').checked = true;
    out.cmp = calcBTotal().lines.map((l) => [l.label, l.amount]);
    out.shown = [...document.querySelectorAll('[data-item-price]')].map((e) => e.getAttribute('data-item-price') + '=' + e.textContent);
    // Put the page back.
    bOpt.value = orig.b[0]; bOpt.text = orig.b[1]; uOpt.value = orig.u[0]; uOpt.text = orig.u[1];
    sB.textContent = orig.sB; sC.textContent = orig.sC; iu.p = orig.iu;
    bwApplyItemPriceLabels();
    resetCemQuote(); $('qGarden').value = '18|6995|1050'; $('qBurialArrange').checked = true; cemUpdate();
    out.restored = $('qBurialArrangeDisp').textContent;
    return out;
  });
  const has = (lines, label, amt) => lines.some((l) => l[0] === label && l[1] === amt);
  ok('burial bundle vault line follows #qVault: 2 x $2,405 = $4,810', has(r.burial.lines, 'Monticello Burial Vault ×2', 4810), r.burial.lines);
  ok('burial bundle setting line follows its row: 2 x $715 = $1,430', has(r.burial.lines, 'Burial Vault Setting ×2', 1430), r.burial.lines);
  ok('burial bundle total follows: 2 x (2405 + 715 + 235 + 1535) = $9,780', /9,780/.test(r.burial.disp), r.burial.disp);
  ok('urn bundle vault line follows #qVault: $985', has(r.urn.lines, 'Monticello Urn Vault', 985), r.urn.lines);
  ok('urn bundle setting line follows its row: $600', has(r.urn.lines, 'Cremation Vault Setting', 600), r.urn.lines);
  ok('standalone Burial Vault Setting row charges $715', has(r.settings, 'Burial Vault Setting', 715), r.settings);
  ok('standalone Cremation Vault Setting row charges 3 x $600', has(r.settings, 'Cremation Vault Setting ×3', 1800), r.settings);
  ok('Garden of Meditation Interlude Urn follows URN_DATA: $695', has(r.interlude, 'Interlude Urn', 695), r.interlude);
  ok('comparison Standard Burial follows: $2,405 vault + $715 setting', has(r.cmp, 'Monticello Burial Vault', 2405) && has(r.cmp, 'Burial Vault Setting', 715), r.cmp);
  ok('comparison Standard Urn follows: $985 vault + $600 setting', has(r.cmp, 'Monticello Urn Vault', 985) && has(r.cmp, 'Cremation Vault Setting', 600), r.cmp);
  ok('the displayed bundle item prices follow too', ['vault:Monticello Burial Vault=$2,405', 'vault:Monticello Urn Vault=$985', 'setting:burial=$715', 'setting:crem=$600', 'urn:Interlude Urn=$695'].every((s) => r.shown.includes(s)), r.shown);
  ok('putting the source back puts the bundle back ($4,760)', /4,760/.test(r.restored), r.restored);
}

console.log('\n5. A missing source item is a visible error, not a $0 line');
{
  const r = await page.evaluate(() => {
    const v = document.getElementById('qVault');
    const o = [...v.options].find((x) => /^Monticello Burial Vault \$/.test(x.text));
    const parent = o.parentNode, next = o.nextSibling;
    parent.removeChild(o);
    let threw = false;
    try { bwVaultPrice('Monticello Burial Vault'); } catch (e) { threw = true; }
    const banner = document.getElementById('bwPriceBanner');
    const msg = banner ? banner.textContent : '';
    parent.insertBefore(o, next);
    if (banner) banner.remove();
    return { threw, msg };
  });
  ok('bwVaultPrice throws when the product is gone from #qVault', r.threw, r);
  ok('and says so on the price banner', /Monticello Burial Vault/.test(r.msg), r.msg);
}

const realErrs = errs.filter((e) => !/\[prices\] .*Monticello Burial Vault/.test(e));
ok('no page errors', realErrs.length === 0, realErrs.slice(0, 5));

await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
