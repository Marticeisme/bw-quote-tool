// What a Standard Urn Burial carries depends on the section the urn goes in (Martice's BINDING
// rulings, 12/05/2026; memory urn_burial_by_section, source table r42_1205/URN_RULE.md).
//
//   lawn gardens          Monticello urn vault + $575 setting + recording + O&C $985
//                         (combination urn: no vault, no setting, O&C $985 since the 12/17 ruling)
//   Lake Urn Garden single (granite single, bronze single, Williamsburg)
//                         ONE Batesville cultured marble SINGLE urn at the $395 single price,
//                         never a Monticello vault ("its always going to be the single 395 ones
//                         never a monticello vault"); setting $575 + O&C $875 + recording
//   companion cremorial   Rose Urn Garden, Court of Honor, Lake Urn Garden "Together Forever":
//                         NO urn vault and NO setting ("Right, neither"); O&C $875 + recording
//   Garden of Verses      the space only: no vault, no setting, no O&C, no recording
//   scattering            the package does not apply                                unchanged
//
// Until 12/05 the tool added the Monticello urn vault $935 + $575 setting in every non-scatter
// garden, so a Rose Urn Garden companion cremorial with one urn quoted $7,832.04 instead of
// $6,165.00 (space $4,395 + ECF $660 + O&C $875 + recording $235, no tax). That figure is the
// SharePoint app's r42 port (scenario U1) and is held to the cent here.
//
// Covers: every section, new and owned space, qty 2, the comparison panel (manual and mirror),
// the combined quote, the family quote model and PDF, a garden switch after ticking the package
// (both ways), and quotes saved under the old rule (reload reprices with the vintage banner
// naming the lines the section rule took off).
//
// Fake Firebase only; production is never contacted. Nothing here saves or persists: the save /
// persist functions are replaced with throwers first, and the "saved quotes" are state objects
// held in memory. SHOT_DIR (default scratch/urn1205) receives the family-quote PDFs and PNGs.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const FEES = JSON.parse(fs.readFileSync('data/prices.json', 'utf8')).current.fees;
const FIXD = JSON.parse(fs.readFileSync('tests/fixtures/bundle-prices-baseline.json', 'utf8'));
const SHOT_DIR = path.resolve(process.env.SHOT_DIR || 'scratch/urn1205');
fs.mkdirSync(SHOT_DIR, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, x) => {
  if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 1500) : '')); }
};
const TAX = 0.104;
const c2 = (n) => Math.round(n * 100) / 100;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('dialog', (d) => d.dismiss());
await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);
await page.evaluate(() => {
  window.bwStampExport = function () {}; window.logQuoteHistory = function () {};
  ['persistSavedQuotes', 'saveCemQuote', 'saveFhQuote', 'saveCombQuote', 'saveQuote', 'cloudSaveCemQuote'].forEach((n) => {
    if (typeof window[n] === 'function') window[n] = function () { throw new Error('test must not save: ' + n); };
  });
});

const LAWN = '18|6995|1050', LUG = 'lake_urn|5495|825', LUGTF = 'lake_urn_tf|5495|825', ROSE = 'rose_urn|4395|660',
  COH = 'coh_cremorial|4395|660', GOV = 'verses_burial|325|50', GOVN = 'verses_niches|325|50', SCAT = 'scatter_rose|545|85';
const LUG_URN = 'Batesville Cultured Marble Urn (single)';

// Build one cemetery quote from a clean form. o: garden, qty, owned, untick[], list (urn vault
// name from #qVault), noPkg.
async function quote(o) {
  return page.evaluate((o) => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null);
    resetCemQuote();
    vaultItems.length = 0;
    $('cemClientName').value = o.name || 'Test Family';
    $('qGarden').value = o.garden || '';
    if (o.owned) $('qSpaceOwned').checked = true;
    (o.untick || []).forEach((id) => { $(id).checked = false; });
    if (!o.noPkg) $('qUrnArrange').checked = true;
    $('qUrnArrangeQty').value = String(o.qty || 1);
    if (o.list) { const v = $('qVault'); v.selectedIndex = [...v.options].findIndex((x) => x.text.replace(/\s*\$[\d,]+$/, '') === o.list); vaultAdd(); }
    cemUpdate(); cemUpdate();
    // Shown = its own display and the package row's (the Burial Space panel may be collapsed).
    const vis = (id) => { const e = $(id); return !!e && e.style.display !== 'none' && (id === 'qUrnArrangeRow' || $('qUrnArrangeRow').style.display !== 'none'); };
    return {
      lines: (_cemLines || []).map((l) => [l.label, Math.round(l.amount * 100) / 100, !!l.taxable]),
      total: Math.round((_cemTotal || 0) * 100) / 100,
      disp: $('qUrnArrangeDisp').textContent,
      row: vis('qUrnArrangeRow'),
      items: { vault: vis('qUAItemVaultLbl'), setting: vis('qUAItemSettingLbl'), recording: vis('qUAItemRecordingLbl'), oc: vis('qUAItemOCLbl'), include: vis('qUrnArrangeIncRow') },
      vaultName: $('qUAItemVaultName').textContent, vaultPrice: $('qUAItemVaultPrice').textContent,
      note: vis('qUrnArrangeNote') ? $('qUrnArrangeNote').textContent : '',
      ticks: ['qUAItemVault', 'qUAItemSetting', 'qUAItemRecording', 'qUAItemOC'].map((id) => $(id).checked),
      settingStandalone: [$('qSettingCrem').checked, $('qSettingCremQty').value],
    };
  }, o);
}
const pkg = (r) => r.lines.filter((l) => /Urn Vault|Marble Urn|Vault Setting|Recording Fee|Ground Inurnment/.test(l[0]));
const has = (r, label, amt) => r.lines.some((l) => l[0] === label && l[1] === amt);
const sumOf = (r, re) => c2(r.lines.filter((l) => re.test(l[0])).reduce((a, l) => a + l[1], 0));

console.log('\n0. The rule and its price source');
{
  const r = await page.evaluate(() => ({
    modes: ['18', '6_good', 'lawn_crypt', 'vets', 'fam_4', 'cc_single', 'lake_urn', 'lake_urn_wb', 'lake_urn_tf', 'rose_urn', 'coh_cremorial', 'verses_burial', 'verses_niches', 'scatter_rose', ''].map((k) => k + '=' + bwUrnBurialMode(k)),
    lug: bwLugUrnPrice(),
    singles: URN_DATA.filter((u) => / Synthetic Marble Urn$/.test(u.n) && !/Companion|Catalina/.test(u.n)).map((u) => [u.n, u.i, u.p]),
    companions: URN_DATA.filter((u) => /Synthetic Marble/.test(u.n) && /Companion/.test(u.n)).map((u) => u.p),
    catalina: (URN_DATA.find((u) => /Catalina Synthetic Marble/.test(u.n)) || {}).p,
    opts: [...document.getElementById('qGarden').options].filter((o) => /^lake_urn/.test(o.value)).map((o) => o.value + ' ' + o.text),
  }));
  ok('sections: lawn gardens, Lake Urn Garden single, the three cremorial units, Garden of Verses, scattering',
    r.modes.join() === '18=lawn,6_good=lawn,lawn_crypt=lawn,vets=lawn,fam_4=lawn,cc_single=lawn,lake_urn=lug_single,lake_urn_wb=lug_single,lake_urn_tf=cremorial,rose_urn=cremorial,coh_cremorial=cremorial,verses_burial=verses,verses_niches=verses,scatter_rose=scatter,=lawn', r.modes);
  ok('the Lake Urn Garden urn is read from URN_DATA: $395', r.lug === 395, r.lug);
  ok('every Batesville "Synthetic Marble Urn" single is $395 (Alpine White #184607, Navy #238320, Rose #238322 ...)',
    r.singles.length >= 10 && r.singles.every((s) => s[2] === 395) && ['184607', '238320', '238322'].every((i) => r.singles.some((s) => s[1] === i)), r.singles);
  ok('negative control: the companions are $595 and the Catalina $250, so the single price is not theirs', r.companions.length > 0 && r.companions.every((p) => p === 595) && r.catalina === 250, r);
  // 12/09: the Williamsburg unit has its own option (companion cremorial, priced once for a couple).
  ok('the garden list splits the Lake Urn Garden: single spaces, the Williamsburg unit and Together Forever', r.opts.length === 3 && /Single \(Granite or Bronze\)/.test(r.opts[0]) && /^lake_urn_wb\|.*Williamsburg Companion Cremorial/.test(r.opts[1]) && /Together Forever Companion Cremorial/.test(r.opts[2]), r.opts);
}

console.log('\n1. Each section, new space, one urn');
{
  let r = await quote({ garden: LAWN });
  ok('lawn (Garden 18): Monticello $935 + setting $575 + recording $235 + O&C $985 = $2,730',
    has(r, 'Monticello Urn Vault', 935) && has(r, 'Cremation Vault Setting', 575) && has(r, 'Recording Fee', 235) && has(r, 'Ground Inurnment – Lawn Space', 985) && pkg(r).length === 4 && /2,730/.test(r.disp), r);
  ok('lawn: every item shows, the vault item names the Monticello, no section note', r.items.vault && r.items.setting && r.items.recording && r.items.oc && r.vaultName === 'Monticello Urn Vault' && r.vaultPrice === '$935' && !r.note, r);
  r = await quote({ garden: LAWN, untick: ['qUAItemVault', 'qUAItemSetting'] });
  // 12/17/2026 (Martice): "985 for any lawn space"; the $875 combination-urn lawn rate is gone.
  ok('lawn, combination urn (vault + setting unticked): O&C $985, nothing else changes', pkg(r).map((l) => l[0] + '=' + l[1]).join() === 'Recording Fee=235,Ground Inurnment – Lawn Space=985', pkg(r));

  r = await quote({ garden: LUG });
  ok('Lake Urn Garden single: ONE marble single urn $395, taxable, and no Monticello', has(r, LUG_URN, 395) && r.lines.find((l) => l[0] === LUG_URN)[2] === true && !r.lines.some((l) => /Monticello/.test(l[0])), r.lines);
  ok('Lake Urn Garden single: setting $575 + recording $235 + O&C $875; package $2,080', has(r, 'Cremation Vault Setting', 575) && has(r, 'Recording Fee', 235) && has(r, 'Ground Inurnment', 875) && pkg(r).length === 4 && /2,080/.test(r.disp), r);
  ok('Lake Urn Garden single total: 5,495 + 825 + 395 + 575 + 235 + 875 + 10.4% of 970 = $8,500.88', r.total === c2(5495 + 825 + 395 + 575 + 235 + 875 + 970 * TAX), r.total);
  ok('the vault item is relabelled to the marble urn at $395 and the note says why', r.items.vault && r.vaultName === LUG_URN && r.vaultPrice === '$395' && /never a Monticello/.test(r.note), r);

  for (const [name, g] of [['Rose Urn Garden', ROSE], ['Court of Honor cremorial', COH], ['Lake Urn Garden Together Forever', LUGTF]]) {
    r = await quote({ garden: g });
    ok(name + ': no urn vault, no setting; recording $235 + O&C $875 only', pkg(r).map((l) => l[0] + '=' + l[1]).join() === 'Recording Fee=235,Ground Inurnment=875' && /1,110/.test(r.disp), pkg(r));
    ok(name + ': the vault and setting items are hidden, recording and O&C show, the note says the urn goes in the unit', !r.items.vault && !r.items.setting && r.items.recording && r.items.oc && /goes in the unit/.test(r.note), r);
  }
  r = await quote({ garden: ROSE });
  ok('THE CROSS-CHECK (SharePoint r42 U1): Rose Urn Garden companion cremorial, one urn, no memorial = $6,165.00, no tax line',
    r.total === 6165 && sumOf(r, /./) === 6165 && !r.lines.some((l) => l[2]), r);
  ok('and its lines are exactly space $4,395 + ECF $660 + recording $235 + O&C $875', r.lines.map((l) => l[1]).join() === '4395,660,235,875', r.lines);

  for (const [name, g] of [['Garden of Verses burial', GOV], ['Garden of Verses niche', GOVN]]) {
    r = await quote({ garden: g });
    ok(name + ': the space only, $325 + $50 ECF = $375; no vault, setting, O&C or recording', r.total === 375 && pkg(r).length === 0 && r.lines.length === 2, r.lines);
    ok(name + ': the package checkbox and items are hidden; the note names the Loved and Cherished casket on the funeral home side', !r.items.include && !r.items.vault && !r.items.setting && !r.items.recording && !r.items.oc && /space only/.test(r.note) && /Loved and Cherished/.test(r.note), r);
  }
  r = await quote({ garden: SCAT });
  ok('scattering: the package does not show and adds nothing (unchanged)', !r.row && pkg(r).filter((l) => l[0] !== 'Recording Fee').length === 0, r);
}

console.log('\n2. Space already owned');
{
  let r = await quote({ garden: ROSE, owned: true });
  ok('owned Rose Urn Garden space: recording + O&C = $1,110, no space, no ECF, no tax', r.total === 1110 && r.lines.length === 2, r.lines);
  r = await quote({ garden: LUG, owned: true });
  ok('owned Lake Urn Garden single: urn $395 + setting $575 + recording $235 + O&C $875 + tax = $2,180.88', r.total === c2(395 + 575 + 235 + 875 + 970 * TAX) && !r.lines.some((l) => /Lake Urn Garden|ECF/.test(l[0])), r);
  r = await quote({ garden: GOV, owned: true });
  ok('owned Garden of Verses: nothing to charge ($0, no lines)', r.total === 0 && r.lines.length === 0, r);
  r = await quote({ garden: LAWN, owned: true });
  ok('owned lawn space: the full lawn package, $2,730 + tax on $1,510', r.total === c2(2730 + 1510 * TAX), r.total);
}

console.log('\n3. Qty 2');
{
  let r = await quote({ garden: LUG, qty: 2 });
  ok('Lake Urn Garden single ×2: two marble single urns $790, setting ×2 $1,150, recording ×2 $470, O&C ×2 $1,750',
    has(r, LUG_URN + ' ×2', 790) && has(r, 'Cremation Vault Setting ×2', 1150) && has(r, 'Recording Fee ×2', 470) && has(r, 'Ground Inurnment ×2', 1750) && pkg(r).length === 4, pkg(r));
  r = await quote({ garden: ROSE, qty: 2 });
  ok('Rose Urn Garden ×2: recording ×2 $470 + O&C ×2 $1,750, no vault, no setting', pkg(r).map((l) => l[0] + '=' + l[1]).join() === 'Recording Fee ×2=470,Ground Inurnment ×2=1750', pkg(r));
  ok('Rose Urn Garden ×2 total $7,280.00', r.total === 4395 + 660 + 470 + 1750, r.total);
  r = await quote({ garden: GOV, qty: 2 });
  ok('Garden of Verses ×2: still nothing', pkg(r).length === 0 && r.total === 375, r.lines);
  r = await quote({ garden: LAWN, qty: 2 });
  ok('lawn ×2 unchanged: Monticello ×2 $1,870 + setting ×2 $1,150 + recording ×2 $470 + O&C ×2 $1,970', has(r, 'Monticello Urn Vault ×2', 1870) && has(r, 'Cremation Vault Setting ×2', 1150) && has(r, 'Recording Fee ×2', 470) && has(r, 'Ground Inurnment – Lawn Space ×2', 1970), pkg(r));
}

console.log('\n4. Garden switch after ticking the package: the lines follow, both ways');
{
  const r = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const L = () => (_cemLines || []).filter((l) => /Urn Vault|Marble Urn|Vault Setting|Recording Fee|Ground Inurnment/.test(l.label)).map((l) => l.label + '=' + l.amount).join(',');
    show('cem-quote', null); resetCemQuote(); vaultItems.length = 0;
    const out = {};
    const go = (g) => { $('qGarden').value = g; cemUpdate(); return L(); };
    $('qGarden').value = '18|6995|1050'; $('qUrnArrange').checked = true; cemUpdate();
    out.lawn = L();
    out.rose = go('rose_urn|4395|660');
    out.lug = go('lake_urn|5495|825');
    out.gov = go('verses_burial|325|50');
    out.tf = go('lake_urn_tf|5495|825');
    out.back = go('18|6995|1050');
    out.ticks = ['qUAItemVault', 'qUAItemSetting', 'qUAItemRecording', 'qUAItemOC'].map((id) => $(id).checked).join();
    out.vaultName = $('qUAItemVaultName').textContent;
    // A counselor's untick survives the trip: setting off in a lawn space, through a LUG single and back.
    $('qUAItemSetting').checked = false; cemUpdate();
    out.lawnNoSet = L();
    out.lugNoSet = go('lake_urn|5495|825');
    out.backNoSet = go('18|6995|1050');
    return out;
  });
  ok('lawn: Monticello + setting + recording + $985', r.lawn === 'Monticello Urn Vault=935,Cremation Vault Setting=575,Recording Fee=235,Ground Inurnment – Lawn Space=985', r.lawn);
  ok('-> Rose Urn Garden: vault and setting drop, O&C goes to $875', r.rose === 'Recording Fee=235,Ground Inurnment=875', r.rose);
  ok('-> Lake Urn Garden single: the marble single urn and the setting come in', r.lug === LUG_URN + '=395,Cremation Vault Setting=575,Recording Fee=235,Ground Inurnment=875', r.lug);
  ok('-> Garden of Verses: nothing', r.gov === '', r.gov);
  ok('-> Lake Urn Garden Together Forever: recording + O&C', r.tf === 'Recording Fee=235,Ground Inurnment=875', r.tf);
  ok('-> back to the lawn space: the full lawn package again, O&C $985', r.back === r.lawn, r.back);
  ok('the item ticks were never changed by the switching, and the vault item names the Monticello again', r.ticks === 'true,true,true,true' && r.vaultName === 'Monticello Urn Vault', r);
  ok('an unticked setting stays off through a Lake Urn Garden single and back', r.lawnNoSet === 'Monticello Urn Vault=935,Recording Fee=235,Ground Inurnment – Lawn Space=985'
    && r.lugNoSet === LUG_URN + '=395,Recording Fee=235,Ground Inurnment=875' && r.backNoSet === r.lawnNoSet, r);
}

console.log('\n5. A list urn vault beside the package');
{
  // In a cremorial unit the package carries no setting, so it has no "spare" setting to lend a
  // vault from the list: the standalone Cremation Vault Setting is auto-ticked for it.
  let r = await quote({ garden: ROSE, untick: ['qUAItemVault'], list: 'Venetian Urn Vault' });
  ok('Rose Urn Garden + a Venetian urn vault from the list: its own setting is auto-ticked (the package has none to lend)', r.settingStandalone[0] === true && has(r, 'Cremation Vault Setting', 575), r);
  r = await quote({ garden: LAWN, untick: ['qUAItemVault'], list: 'Venetian Urn Vault' });
  ok('lawn + the same: the package setting sets it, no second setting (unchanged)', r.settingStandalone[0] === false && r.lines.filter((l) => /Vault Setting/.test(l[0])).length === 1, r);
}

console.log('\n6. Comparison panel');
{
  const cmp = (g, o = {}) => page.evaluate(({ g, o }) => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null); resetCemQuote(); vaultItems.length = 0;
    if (o.a) { $('qGarden').value = o.a; $('qUrnArrange').checked = true; $('qUrnArrangeQty').value = String(o.aQty || 1); cemUpdate(); }
    $('cmpB_garden').value = g;
    $('cmpB_mirror').checked = !!o.mirror;
    if (!o.mirror) $('cmpB_stdUrn').checked = true;
    const r = calcBTotal();
    const n = $('cmpB_stdUrnNote');
    return { lines: r.lines.map((l) => [l.label, Math.round(l.amount * 100) / 100]), total: Math.round(r.total * 100) / 100, note: n && n.style.display !== 'none' ? n.textContent : '' };
  }, { g, o });
  const p = (r) => r.lines.filter((l) => /Urn Vault|Marble Urn|Vault Setting|Recording Fee|Ground Inurnment/.test(l[0])).map((l) => l[0] + '=' + l[1]).join(',');
  let r = await cmp(LAWN);
  ok('Option B lawn: unchanged, Monticello + setting + recording + $985', p(r) === 'Monticello Urn Vault=935,Cremation Vault Setting=575,Recording Fee – Inurnment=235,Ground Inurnment – Lawn Space=985', p(r));
  r = await cmp(ROSE);
  ok('Option B Rose Urn Garden: recording + $875 only; total $6,165.00', p(r) === 'Recording Fee – Inurnment=235,Ground Inurnment=875' && r.total === 6165, r);
  ok('and the note under its Standard Urn Burial box says the urn goes in the unit', /goes in the unit/.test(r.note), r.note);
  r = await cmp(COH);
  ok('Option B Court of Honor cremorial: recording + $875 only', p(r) === 'Recording Fee – Inurnment=235,Ground Inurnment=875', p(r));
  r = await cmp(LUGTF);
  ok('Option B Lake Urn Garden Together Forever: recording + $875 only', p(r) === 'Recording Fee – Inurnment=235,Ground Inurnment=875', p(r));
  r = await cmp(LUG);
  ok('Option B Lake Urn Garden single: marble single urn $395 + setting + recording + $875', p(r) === LUG_URN + '=395,Cremation Vault Setting=575,Recording Fee – Inurnment=235,Ground Inurnment=875', p(r));
  r = await cmp(GOV);
  ok('Option B Garden of Verses: the space only, $375', p(r) === '' && r.total === 375, r);
  r = await cmp(ROSE, { mirror: true, a: LAWN });
  ok('mirror: A lawn with the package, B Rose Urn Garden: B gets recording + $875, not A\'s vault and setting', p(r) === 'Recording Fee=235,Ground Inurnment=875' && r.total === 6165, r);
  r = await cmp(LAWN, { mirror: true, a: ROSE, aQty: 2 });
  ok('mirror: A Rose Urn Garden ×2, B lawn: B gets the full lawn package ×2, O&C $985 each', p(r) === 'Monticello Urn Vault ×2=1870,Cremation Vault Setting ×2=1150,Recording Fee ×2=470,Ground Inurnment – Lawn Space ×2=1970', p(r));
  r = await cmp(LUG, { mirror: true, a: ROSE });
  ok('mirror: A Rose, B Lake Urn Garden single: B gets the marble single urn and setting', p(r) === LUG_URN + '=395,Cremation Vault Setting=575,Recording Fee=235,Ground Inurnment=875', p(r));
  r = await cmp(GOV, { mirror: true, a: LAWN });
  ok('mirror: A lawn, B Garden of Verses: nothing for B', p(r) === '' && r.total === 375, r);
}

console.log('\n7. Combined quote and the family quote outputs');
{
  const r = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null); resetCemQuote(); vaultItems.length = 0;
    $('cemClientName').value = 'Test Family';
    $('qGarden').value = 'rose_urn|4395|660'; $('qUrnArrange').checked = true; cemUpdate(); cemUpdate();
    const cemModel = bwCemQuoteModel();
    show('fh-quote', null); resetFHQuote();
    $('fhClientName').value = 'Test Family';
    el('fhBasicSvc').checked = true; fhUpdate();
    _syncCombinedCemetery(); _syncCombinedFuneral();
    const comb = bwCombQuoteModel();
    const cemSurf = comb && comb.surfaces.find((s) => s.kind === 'cem');
    return {
      cemSurf: cemModel.surfaces[0].total, cemHtml: _fqRenderHTML(cemModel),
      combCem: cemSurf ? cemSurf.total : null, combCemLines: (_combCemLines || []).map((l) => l.label + '=' + l.amount), combCemTotal: _combCemTotal,
      combHtml: _fqRenderHTML(comb),
    };
  });
  ok('the family quote model carries the Rose Urn Garden at $6,165.00', r.cemSurf === 6165, r.cemSurf);
  ok('the family quote page has no Monticello, no vault setting and no sales tax figure', !/Monticello|Vault Setting/.test(r.cemHtml) && /6,165\.00/.test(r.cemHtml), r.cemHtml.length);
  ok('the combined quote\'s cemetery side is $6,165.00 with the same four lines', r.combCem === 6165 && r.combCemTotal === 6165 && r.combCemLines.length === 4 && !r.combCemLines.some((l) => /Monticello|Setting/.test(l)), r);
  ok('the combined page has no Monticello', !/Monticello/.test(r.combHtml));
  const g = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    show('cem-quote', null); resetCemQuote(); vaultItems.length = 0;
    $('qGarden').value = 'lake_urn|5495|825'; $('qUrnArrange').checked = true; cemUpdate();
    return categorizeCemLines(_cemLines).map((s) => s.title + ': ' + s.items.map((l) => l.label).join(' + '));
  });
  ok('family quote groups: the Lake Urn Garden marble single urn sits with its setting under Outer Burial Container',
    g.includes('Outer Burial Container: Batesville Cultured Marble Urn (single) + Cremation Vault Setting') && !g.some((s) => /^Other Merchandise/.test(s)), g);
}

console.log('\n8. Quotes saved under the old rule');
{
  // A real state saved by the code before 12/05 (bundle-prices fixture, recorded at 520fa2d5):
  // Lake Urn Garden, Standard Urn Burial ×2, Monticello urn vault ×2.
  const lug = FIXD.saved['urnGarden/2/preneed/none'];
  // The same quote in the other sections, as the old code would have saved it.
  const mk = (garden, spaceLabel, space, ecf, qty) => {
    const s = JSON.parse(JSON.stringify(lug));
    s.fields.qGarden = garden; s.fields.qUrnArrangeQty = String(qty);
    const x = qty > 1 ? ' ×' + qty : '';
    s.lines = [
      { label: spaceLabel, amount: space, taxable: false, isSpace: true }, { label: 'Endowment Care Fund (ECF)', amount: ecf, taxable: false, isSpace: true },
      { label: 'Monticello Urn Vault' + x, amount: 935 * qty, taxable: true }, { label: 'Cremation Vault Setting' + x, amount: 575 * qty, taxable: true },
      { label: 'Recording Fee' + x, amount: 235 * qty, taxable: false }, { label: 'Ground Inurnment' + x, amount: 875 * qty, taxable: false, groundOC: 'combo', groundQty: qty, groundSrc: 'ua' }];
    s.total = Math.round((space + ecf + 1110 * qty + 1510 * qty * (1 + 0.104)) * 100) / 100;
    return s;
  };
  const rose = mk('rose_urn|4395|660', 'Rose Urn Garden (Sec. 18, in/out perimeter) —', 4395, 660, 1);
  const gov = mk('verses_burial|325|50', 'Garden of Verses – Burial', 325, 50, 1);
  const lawn = mk('18|6995|1050', 'Garden 18 – Garden of Flowers', 6995, 1050, 1);
  lawn.lines[5] = { label: 'Ground Inurnment – Lawn Space', amount: 985, taxable: false, groundOC: 'vault', groundQty: 1, groundSrc: 'ua' };
  lawn.total = Math.round((6995 + 1050 + 235 + 985 + 1510 * 1.104) * 100) / 100;
  const reload = (s, id) => page.evaluate(({ s, id }) => {
    const $ = (x) => document.getElementById(x);
    // The real Open path (loadSavedCemQuote) on an in-memory record; nothing is written anywhere.
    const snap = { id: id, date: 'Nov 20, 2026', state: JSON.parse(JSON.stringify(s)) };
    _cemSavedQuotes.push(snap);
    try { loadSavedCemQuote(id); } finally { _cemSavedQuotes.splice(_cemSavedQuotes.indexOf(snap), 1); }
    const banner = ($('bwVintageBanner') || {}).textContent || '';
    const out = { banner, total: Math.round(_cemTotal * 100) / 100, lines: _cemLines.map((l) => l.label + '=' + l.amount) };
    // The saved-list "today's price" check (same rebuild, builder reset after).
    show('cem-quote', null); resetCemQuote(); cemUpdate(); bwHideVintageBanner();
    out.list = _bwRepriceSnap('cem', snap);
    return out;
  }, { s, id });
  let r = await reload(lug, 'zz-old-lug');
  ok('old Lake Urn Garden ×2 reopens at today\'s rule: marble single urns ×2 in, total $11,874.08 -> $10,681.76', r.total === 10681.76 && r.lines.includes(LUG_URN + ' ×2=790') && !r.lines.some((l) => /Monticello/.test(l)), r);
  ok('its banner shows both totals and the difference', /Quoted Nov 20, 2026: \$11,874\.08/.test(r.banner) && /At today's prices: \$10,681\.76/.test(r.banner) && /−\$1,192\.32/.test(r.banner), r.banner);
  ok('and names the Monticello urn vault ×2 ($1,870.00) as taken off by the section rule, not "could not be rebuilt"', /Urn burial by section \(12\/05\/2026\): 1 saved line is no longer part/.test(r.banner) && /Monticello Urn Vault ×2 — \$1,870\.00/.test(r.banner) && !/could not be rebuilt/.test(r.banner), r.banner);
  ok('the saved-list price check agrees: nothing to re-pick, one rule line', r.list && r.list.missing.length === 0 && r.list.urnRule.length === 1 && Math.round(r.list.liveTotal * 100) / 100 === 10681.76, r.list);

  r = await reload(rose, 'zz-old-rose');
  ok('old Rose Urn Garden quote reopens at $6,165.00 (was $7,832.04)', r.total === 6165 && rose.total === 7832.04, { total: r.total, saved: rose.total });
  ok('its banner lists the Monticello urn vault and the setting as taken off, with what was quoted', /2 saved lines are no longer part/.test(r.banner) && /Monticello Urn Vault — \$935\.00/.test(r.banner) && /Cremation Vault Setting — \$575\.00/.test(r.banner) && /goes in the unit/.test(r.banner) && !/could not be rebuilt/.test(r.banner), r.banner);
  ok('the saved-list check: 0 to re-pick, 2 rule lines', r.list.missing.length === 0 && r.list.urnRule.length === 2, r.list);

  r = await reload(gov, 'zz-old-gov');
  ok('old Garden of Verses quote reopens at $375.00: the space only', r.total === 375 && r.lines.length === 2, r);
  ok('its banner lists all four package lines as taken off', /4 saved lines are no longer part/.test(r.banner) && ['Monticello Urn Vault — $935.00', 'Cremation Vault Setting — $575.00', 'Recording Fee — $235.00', 'Ground Inurnment — $875.00'].every((t) => r.banner.indexOf(t) > -1) && /space only/.test(r.banner), r.banner);

  r = await reload(lawn, 'zz-old-lawn');
  ok('negative control: an old lawn quote reopens unchanged, no rule lines, no difference', r.total === lawn.total && !/Urn burial by section/.test(r.banner) && !/could not be rebuilt/.test(r.banner) && (!r.list.urnRule || !r.list.urnRule.length) && !r.list.missing.length && !r.list.changed.length, { r, want: lawn.total });

  // A quote saved under the new rule reloads with no difference at all.
  const rt = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const out = {};
    for (const g of ['rose_urn|4395|660', 'lake_urn|5495|825', 'verses_burial|325|50', 'lake_urn_tf|5495|825']) {
      show('cem-quote', null); resetCemQuote(); vaultItems.length = 0;
      $('qGarden').value = g; $('qUrnArrange').checked = true; $('qUrnArrangeQty').value = '2'; cemUpdate();
      const st = JSON.parse(JSON.stringify(captureCemState()));
      resetCemQuote(); cemUpdate();
      _bwRestoreCemState(st); cemUpdate();
      const v = bwUrnRuleVintageSplit(bwCompareQuoteVintage(st.lines, st.total, _cemLines, _cemTotal));
      out[g] = !v.missing.length && !v.changed.length && !(v.urnRule || []).length && Math.abs(v.savedTotal - v.liveTotal) < 0.005;
    }
    resetCemQuote();
    return out;
  });
  ok('a quote saved under the new rule reloads unchanged (Rose, LUG single, Garden of Verses, Together Forever; qty 2)', Object.values(rt).every(Boolean), rt);
}

console.log('\n9. Family quote PDFs to look at');
{
  await page.evaluate(() => {
    window.__pdf = async (m) => {
      const texts = [];
      const orig = PDFLib.PDFPage.prototype.drawText;
      PDFLib.PDFPage.prototype.drawText = function (t) { texts.push(String(t)); return orig.apply(this, arguments); };
      let bytes;
      try { bytes = await _fqBuildPDFBytes(m); } finally { PDFLib.PDFPage.prototype.drawText = orig; }
      let b64 = '', u8 = new Uint8Array(bytes);
      for (let i = 0; i < u8.length; i += 0x8000) b64 += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return { joined: texts.join(' ').replace(/\s+/g, ' '), b64: btoa(b64) };
    };
  });
  const raster = (pdf) => {
    const py = 'import fitz,sys\nd=fitz.open(sys.argv[1])\nout=[]\nfor i in range(d.page_count):\n  p=sys.argv[2]+"-p"+str(i+1)+".png"; d[i].get_pixmap(dpi=110).save(p); out.append(p)\nprint("\\n".join(out))';
    try { return execFileSync('python', ['-c', py, pdf, pdf.replace(/\.pdf$/, '')]).toString().trim().split(/\r?\n/); }
    catch (e) { console.log('  (rasterize skipped: ' + e.message.split('\n')[0] + ')'); return []; }
  };
  for (const [name, g, want, not] of [
    ['rose-urn-garden', ROSE, '6,165.00', /Monticello|Vault Setting/],
    ['lake-urn-garden-single', LUG, '8,500.88', /Monticello/],
    ['garden-of-verses', GOV, '375.00', /Monticello|Vault Setting|Inurnment|Recording/],
  ]) {
    const r = await page.evaluate(async (g) => {
      const $ = (id) => document.getElementById(id);
      show('cem-quote', null); resetCemQuote(); vaultItems.length = 0;
      $('cemClientName').value = 'Sample Family';
      $('qGarden').value = g; $('qUrnArrange').checked = true; cemUpdate(); cemUpdate();
      const m = bwCemQuoteModel();
      const p = await window.__pdf(m);
      return { text: p.joined, b64: p.b64 };
    }, g);
    const f = path.join(SHOT_DIR, 'family-quote-' + name + '.pdf');
    fs.writeFileSync(f, Buffer.from(r.b64, 'base64'));
    const pngs = raster(f);
    console.log('  PDF: ' + f + (pngs.length ? '\n  PNG: ' + pngs.join('\n  PNG: ') : ''));
    ok(name + ': the PDF draws $' + want + ' and none of the items the section leaves out', r.text.indexOf(want) > -1 && !not.test(r.text), r.text.slice(0, 900));
  }
}

ok('no page errors', errs.length === 0, errs.slice(0, 5));
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
