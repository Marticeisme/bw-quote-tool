// Ground inurnment opening & closing follows where the urn goes.
//
// Martice, 12/17/2026 (supersedes his 10/22/2026 split): "urn gardens and niches [$875], 985 for
// any lawn space, lets make it that simple i dont want to get caught up with it any other way
// thats my ruling."
//
//   urn garden (Lake / Rest Haven, Rose, Court of Honor, Garden of Verses)   $875, vault or not
//   lawn space, with a separate urn vault OR a combination urn               $985
//   (niches keep their own $875 O&C, OC:niche_inurnment)
//
// From 10/22 to 12/17 a lawn space with a combination urn vault was $875. That rate is gone: no
// cemetery quote may carry the $875 ground-inurnment O&C in a lawn space (sections 1 and 2, and
// bwGroundOCLow on every built quote). A quote saved with it reopens at $985 like any other price
// change, the vintage banner showing the line as repriced (section 9).
//
// Before 10/22 (Sprint-09, 2026-07-31) every ground inurnment was $875, so every lawn space with a
// separate urn vault came out $110 low until a contract (Monticello urn vault, lawn space) was
// caught at contracts. That case is still section 1.
//
// Fake Firebase only; production is never contacted, and nothing here saves or persists.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const FEES = JSON.parse(fs.readFileSync('data/prices.json', 'utf8')).current.fees;
const FIXD = JSON.parse(fs.readFileSync('tests/fixtures/bundle-prices-baseline.json', 'utf8'));
let pass = 0, fail = 0;
const ok = (n, c, x) => {
  if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); }
};

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);

// Build one cemetery quote from a clean form and return its lines and the guard's UI state.
async function quote(o) {
  return page.evaluate(async (o) => {
    show('cem-quote', null);
    resetCemQuote();
    vaultItems.length = 0;
    ['qOCGround', 'qOCGroundVault', 'qSettingCrem', 'qUrnArrange'].forEach((id) => { document.getElementById(id).checked = false; });
    document.getElementById('qUAItemVault').checked = true;
    document.getElementById('qUAItemSetting').checked = true;
    document.getElementById('qGarden').value = o.garden || '';
    document.getElementById('qSpaceLocation').value = o.loc || '';
    if (o.vault) { const v = document.getElementById('qVault'); v.value = '935'; v.selectedIndex = [...v.options].findIndex((x) => /Monticello Urn Vault/.test(x.text)); vaultAdd(); }
    if (o.setting) document.getElementById('qSettingCrem').checked = true;
    if (o.combo) document.getElementById('qOCGround').checked = true;
    if (o.sep) document.getElementById('qOCGroundVault').checked = true;
    if (o.arrange) document.getElementById('qUrnArrange').checked = true;
    if (o.uaNoVault) { document.getElementById('qUAItemVault').checked = false; document.getElementById('qUAItemSetting').checked = false; }
    cemUpdate();
    const L = (_cemLines || []).map((l) => ({ label: l.label, amount: l.amount }));
    const note = document.getElementById('qOCGroundNote');
    const out = {
      lines: L,
      ground: L.filter((l) => /ground inurnment/i.test(l.label)),
      combo: document.getElementById('qOCGround').checked,
      sep: document.getElementById('qOCGroundVault').checked,
      note: note.style.display === 'none' ? '' : note.textContent,
      uaFee: document.getElementById('qUAItemOCFee').textContent,
      uaDisp: document.getElementById('qUrnArrangeDisp').textContent,
      low: bwGroundOCLow(_cemLines, (document.getElementById('qGarden').value || '').split('|')[0], document.getElementById('qSpaceLocation').value),
    };
    document.getElementById('qUAItemVault').checked = true;
    document.getElementById('qUAItemSetting').checked = true;
    return out;
  }, o);
}
const LAWN = '18|6995|1050', LAKE = 'lake_urn|5495|825', ROSE = 'rose_urn|4395|660', COH = 'coh_cremorial|4395|660';
const amts = (r) => r.ground.map((l) => l.amount);

console.log('\n0. The two fees');
ok('OC:ground_inurnment_vault is $985 in data/prices.json', FEES['OC:ground_inurnment_vault'] === 985, FEES['OC:ground_inurnment_vault']);
ok('OC:ground_inurnment is $875 in data/prices.json', FEES['OC:ground_inurnment'] === 875, FEES['OC:ground_inurnment']);
ok('the page carries both', await page.evaluate(() => BW_FEES['OC:ground_inurnment_vault'] === 985 && BW_FEES['OC:ground_inurnment'] === 875));
{
  const t = await page.evaluate(() => ({
    sep: document.querySelector('label[for="qOCGroundVault"]').textContent.trim(),
    combo: document.querySelector('label[for="qOCGround"]').textContent.trim(),
  }));
  ok('the $985 box says Lawn Space, with no vault condition', t.sep === 'Ground Inurnment, Lawn Space — $985', t.sep);
  ok('the $875 box says Urn Garden only, no combination urn', t.combo === 'Ground Inurnment, Urn Garden — $875', t.combo);
}

console.log('\n1. Lawn space with a separate urn vault can never quote $875');
{
  let r = await quote({ garden: LAWN, vault: true, combo: true });
  ok('$875 box + Monticello urn vault in Garden 18 quotes $985', amts(r).join() === '985', r.ground);
  ok('the line says Lawn Space, the price list wording', (r.ground[0] || {}).label === 'Ground Inurnment – Lawn Space', r.ground);
  ok('the checkbox moved to the $985 box', r.sep && !r.combo, r);
  ok('and the counselor is told why', /lawn space is \$985/i.test(r.note) && /only for an urn garden/.test(r.note), r.note);
  ok('bwGroundOCLow finds nothing on the built quote', r.low === false);
  const later = await page.evaluate(async () => {
    await new Promise((res) => setTimeout(res, 900));   // cemUpdateD's redraw pass
    const panel = document.getElementById('qOCGroundVault').closest('.q-panel');
    const note = document.getElementById('qOCGroundNote');
    return { head: panel.querySelector('.q-panel-header').textContent, note: note.style.display !== 'none' };
  });
  ok('after the redraw the collapsed panel summary says $985', /\$985/.test(later.head) && !/\$875/.test(later.head), later.head);
  ok('and the note is still showing', later.note === true);

  r = await quote({ garden: LAWN, setting: true, combo: true });
  ok('a cremation vault setting alone (vault bought elsewhere) also means $985', amts(r).join() === '985', r.ground);

  r = await quote({ garden: '', loc: '18-227-B-4', vault: true, combo: true });
  ok('no garden picked, lawn location 18-227-B-4 + urn vault: $985', amts(r).join() === '985', r.ground);

  r = await quote({ garden: '', loc: '', vault: true, combo: true });
  ok('no garden, no location, but a separate urn vault: $985 (as before)', amts(r).join() === '985', r.ground);

  r = await quote({ garden: LAWN, vault: true, sep: true });
  ok('the $985 box with an urn vault stays $985, no note', amts(r).join() === '985' && !r.note, r);
}

console.log('\n2. Combination urn in a lawn space is $985 too (12/17 ruling)');
{
  let r = await quote({ garden: LAWN, combo: true });
  ok('Garden 18, no vault, no setting, $875 box picked: quotes $985', amts(r).join() === '985', r.ground);
  ok('the line says Lawn Space', (r.ground[0] || {}).label === 'Ground Inurnment – Lawn Space', r.ground);
  ok('the checkbox moved to the $985 box', r.sep && !r.combo, r);
  ok('and the note says lawn spaces are $985 with a combination urn', /combination urn/.test(r.note) && /\$985/.test(r.note), r.note);
  ok('bwGroundOCLow finds nothing on the built quote', r.low === false);

  r = await quote({ garden: LAWN, sep: true });
  ok('the $985 box, no vault: stays $985, no note', amts(r).join() === '985' && !r.note && r.sep && !r.combo, r);

  for (const g of ['lawn_crypt|0|0', 'vets|0|0', '23|0|0', 'cc_estate|0|0']) {
    const key = g.split('|')[0];
    const real = await page.evaluate((k) => { const o = [...document.getElementById('qGarden').options].find((x) => x.value.split('|')[0] === k); return o ? o.value : null; }, key);
    if (!real) { ok('garden option ' + key + ' exists', false); continue; }
    r = await quote({ garden: real, combo: true });
    ok(key + ' (a lawn section), combination urn: $985', amts(r).join() === '985', r.ground);
  }

  r = await quote({ garden: '', loc: 'Garden 23, Lot 274, Space B', combo: true });
  ok('no garden picked, lawn location typed, combination urn: $985', amts(r).join() === '985', r.ground);

  r = await quote({ garden: '', loc: '', combo: true });
  ok('nothing says where the urn goes and no urn vault: the counselor\'s $875 pick stands', amts(r).join() === '875' && !r.note, r);
}

console.log('\n3. Urn gardens are $875 with or without an urn vault');
for (const [name, g] of [['Lake Urn Garden', LAKE], ['Rose Urn Garden', ROSE], ['Court of Honor', COH]]) {
  let r = await quote({ garden: g, vault: true, combo: true });
  ok(name + ' + urn vault: $875', amts(r).join() === '875', r.ground);
  r = await quote({ garden: g, vault: true, sep: true });
  ok(name + ' + urn vault, $985 box picked: corrected to $875', amts(r).join() === '875' && r.combo && !r.sep, r);
  r = await quote({ garden: g, sep: true });
  ok(name + ', no vault, $985 box picked: corrected to $875', amts(r).join() === '875' && r.combo && !r.sep, r);
}
{
  let r = await quote({ garden: '', loc: 'Lake Urn Garden, LUG 14', vault: true, combo: true });
  ok('no garden picked, urn-garden location typed: $875', amts(r).join() === '875', r.ground);
  const gov = await page.evaluate(() => { const o = [...document.getElementById('qGarden').options].find((x) => /^verses_/.test(x.value)); return o ? o.value : null; });
  r = await quote({ garden: gov, sep: true });
  ok('Garden of Verses, O&C ticked by hand: the urn-garden $875', amts(r).join() === '875', r.ground);
}

console.log('\n4. Standard Urn Burial Arrangement');
{
  let r = await quote({ garden: LAWN, arrange: true });
  ok('lawn space: the arrangement O&C is $985', amts(r).join() === '985', r.ground);
  ok('the item label shows $985', r.uaFee === '$985', r.uaFee);
  ok('the arrangement total is 935 + 575 + 235 + 985 = $2,730', /2,730/.test(r.uaDisp), r.uaDisp);
  r = await quote({ garden: LAWN, arrange: true, uaNoVault: true });
  ok('lawn space, combination urn (vault + setting unticked): the O&C is still $985', amts(r).join() === '985', r.ground);
  ok('the item label shows $985', r.uaFee === '$985', r.uaFee);
  ok('the arrangement total is 235 + 985 = $1,220', /1,220/.test(r.uaDisp), r.uaDisp);
  // No garden and no location (the comparison panel's Option B can be left blank): the package is
  // the lawn package (bwUrnBurialMode('')), so its O&C settles at the lawn rate even without a vault.
  const ua = await page.evaluate(() => { const L = [{ label: 'Recording Fee', amount: 235, uaPkg: 'recording' }, { label: 'Ground Inurnment', amount: 875, groundOC: 'combo', groundQty: 1, groundSrc: 'ua', uaPkg: 'oc' }]; const f = bwResolveGroundOC(L, '', ''); return { amt: L[1].amount, label: L[1].label, key: f.uaKey, delta: f.uaDelta }; });
  ok('package O&C with no garden, no location, no vault: $985', ua.amt === 985 && ua.label === 'Ground Inurnment – Lawn Space' && ua.key === 'OC:ground_inurnment_vault' && ua.delta === 110, ua);
  r = await quote({ garden: LAKE, arrange: true });
  ok('Lake Urn Garden: the arrangement O&C is $875', amts(r).join() === '875', r.ground);
  ok('the item label shows $875', r.uaFee === '$875', r.uaFee);
  // 12/05/2026 (urn burial by section, tests/test-urn-burial-by-section.mjs): a Lake Urn Garden
  // single carries the $395 marble single urn, not the $935 Monticello: 395 + 575 + 235 + 875.
  ok('the arrangement total is $2,080 (marble single urn, not the Monticello)', /2,080/.test(r.uaDisp), r.uaDisp);
}

console.log('\n5. Comparison panel, Standard Urn Burial');
{
  const cmp = async (g) => page.evaluate((g) => {
    document.getElementById('cmpB_garden').value = g;
    document.getElementById('cmpB_stdUrn').checked = true;
    calcBTotal();
    const t = document.getElementById('cmpB_breakdown').textContent;
    const m = /Ground Inurnment[^—]*—\s*\$([\d,]+)/.exec(t);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  }, g);
  ok('lawn garden: $985', (await cmp('18|6995|1050')) === 985);
  ok('Lake Urn Garden: $875', (await cmp('lake_urn|5495|825')) === 875);
  ok('Rose Urn Garden: $875', (await cmp('rose_urn|4395|660')) === 875);
}

console.log('\n6. At-Need CIRGAS tab');
{
  const r = await page.evaluate(() => {
    show('an-contract', null);
    const sel = document.getElementById('anAmtOpening').parentElement.querySelector('select');
    const opts = [...sel.options].map((o) => o.value + ' ' + o.text);
    const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
    const warn = () => document.getElementById('anOCWarn').style.display !== 'none';
    const text = () => document.getElementById('anOCWarn').textContent;
    const out = { opts };
    set('anVault', 'Monticello Urn Vault'); set('anPropertyLocation', '18-227-B-4'); set('anAmtOpening', '875');
    out.lawn875 = warn(); out.lawnText = text();
    set('anAmtOpening', '985'); out.lawn985 = warn();
    set('anAmtOpening', '875'); set('anPropertyLocation', 'Rose Urn Garden'); out.garden875 = warn();
    set('anPropertyLocation', '18-227-B-4'); set('anVault', 'Marbleon Combination Urn Vault'); out.combo875 = warn();
    set('anVault', ''); set('anOpenClose', 'Ground Inurnment'); out.ocLabel875 = warn();
    set('anOpenClose', ''); out.noEvidence875 = warn();
    set('anOpenClose', 'Niche Inurnment'); set('anPropertyLocation', 'Columbarium of Memories, Niche 12'); out.niche875 = warn();
    ['anVault', 'anPropertyLocation', 'anAmtOpening', 'anOpenClose'].forEach((id) => set(id, ''));
    return out;
  });
  ok('quick-fill offers "Ground Inurnment, lawn space $985"', r.opts.some((o) => /^985 Ground Inurnment, lawn space \$985$/.test(o)), r.opts);
  ok('and "Ground Inurnment, urn garden $875"', r.opts.some((o) => /^875 Ground Inurnment, urn garden \$875$/.test(o)), r.opts);
  ok('no combination-urn $875 option is left', !r.opts.some((o) => /combination/i.test(o)), r.opts);
  ok('Niche Inurnment $875 is still offered', r.opts.some((o) => /^875 Niche Inurnment \$875$/.test(o)), r.opts);
  ok('urn vault + lawn location + $875: warns', r.lawn875 === true);
  ok('the warning says lawn space $985, $875 only for an urn garden', /Lawn space/.test(r.lawnText) && /\$985/.test(r.lawnText) && /only for an urn garden/.test(r.lawnText), r.lawnText);
  ok('urn vault + lawn location + $985: no warning', r.lawn985 === false);
  ok('urn vault + urn garden + $875: no warning', r.garden875 === false);
  ok('combination urn + lawn location + $875: warns (12/17)', r.combo875 === true);
  ok('Open/Close "Ground Inurnment" + lawn location + $875, no vault named: warns', r.ocLabel875 === true);
  ok('$875 with nothing saying it is a ground inurnment: no warning (it may be a niche)', r.noEvidence875 === false);
  ok('Niche Inurnment in a columbarium at $875: no warning', r.niche875 === false);
}

console.log('\n7. bwGroundOCLow, the check the impact list runs over saved quotes');
{
  const r = await page.evaluate(() => {
    const V = { label: 'Monticello Urn Vault', amount: 935, taxable: true };
    const S = { label: 'Cremation Vault Setting', amount: 575, taxable: true };
    const M = { label: 'Meadow Green Synthetic Marble Companion Urn', amount: 595 };
    return {
      lawnLow: bwGroundOCLow([V, S, { label: 'Ground Inurnment', amount: 875 }], '18'),
      lawnLowQty: bwGroundOCLow([V, { label: 'Ground Inurnment ×2', amount: 1750 }], '18'),
      lawnOk: bwGroundOCLow([V, S, { label: 'Ground Inurnment – Lawn Space', amount: 985 }], '18'),
      combo: bwGroundOCLow([M, { label: 'Ground Inurnment', amount: 875 }], '18'),
      comboLoc: bwGroundOCLow([M, { label: 'Ground Inurnment', amount: 875 }], '', '18-227-B-4'),
      comboOk: bwGroundOCLow([M, { label: 'Ground Inurnment – Lawn Space', amount: 985 }], '18'),
      comboUnknown: bwGroundOCLow([M, { label: 'Ground Inurnment', amount: 875 }], '', ''),
      garden: bwGroundOCLow([V, S, { label: 'Ground Inurnment', amount: 875 }], 'lake_urn'),
      gardenText: bwGroundOCLow([V, { label: 'Ground Inurnment', amount: 875 }], '', 'Rose Urn Garden 4'),
    };
  });
  ok('negative control: lawn + urn vault + $875 IS flagged', r.lawnLow === true);
  ok('negative control: ×2 at $875 each IS flagged', r.lawnLowQty === true);
  ok('lawn + urn vault + $985: not flagged', r.lawnOk === false);
  ok('12/17: lawn (Garden 18) + combination urn + $875 IS flagged', r.combo === true);
  ok('12/17: lawn location typed + combination urn + $875 IS flagged', r.comboLoc === true);
  ok('lawn + combination urn + $985: not flagged', r.comboOk === false);
  ok('combination urn + $875 with no garden or location: not flagged (cannot tell)', r.comboUnknown === false);
  ok('urn garden + urn vault + $875: not flagged', r.garden === false && r.gardenText === false);
}

console.log('\n8. Downstream sorters still see the $985 line as O&C, never as a vault');
{
  // The line deliberately avoids the word "vault": the At-Need categorizer checks /vault|container/
  // before O&C, and the RIC/print grouping checks /Vault/ right after it.
  const r = await page.evaluate(() => {
    const l = { label: 'Ground Inurnment – Lawn Space', amount: 985, taxable: false };
    const g = categorizeCemLines([l]);
    return { an: _anCategorizeLine(l), cem: g.map((x) => x.title) };
  });
  ok('At-Need categorizer: oc', r.an === 'oc', r.an);
  ok('quote grouping: Cemetery Services', r.cem.join() === 'Cemetery Services', r.cem);
}

console.log('\n9. A lawn quote saved at the old $875 combination-urn rate');
{
  // As the code before 12/17 saved it: Garden 18, the $875 box, a combination urn (no vault).
  const base = FIXD.saved['urnGarden/2/preneed/none'];
  const old = JSON.parse(JSON.stringify(base));
  old.fields = { qGarden: '18|6995|1050', qOCGround: true, qOCGroundQty: '1' };
  old.lines = [
    { label: 'Garden 18 – Garden of Flowers', amount: 6995, taxable: false, isSpace: true },
    { label: 'Endowment Care Fund (ECF)', amount: 1050, taxable: false, isSpace: true },
    { label: 'Ground Inurnment', amount: 875, taxable: false, groundOC: 'combo', groundQty: 1 },
  ];
  old.total = 6995 + 1050 + 875;
  const r = await page.evaluate((s) => {
    const $ = (x) => document.getElementById(x);
    // The real Open path (loadSavedCemQuote) on an in-memory record; nothing is written anywhere.
    const snap = { id: 'zz-old-lawn-combo', date: 'Dec 1, 2026', state: JSON.parse(JSON.stringify(s)) };
    _cemSavedQuotes.push(snap);
    // Section 7 typed into the builder (input events), so Open would now ask "You have unsaved
    // changes..." (gap #40) and the headless dialog would cancel it. That work is throwaway here.
    if (typeof bwMarkClean === 'function') bwMarkClean();
    try { loadSavedCemQuote(snap.id); } finally { _cemSavedQuotes.splice(_cemSavedQuotes.indexOf(snap), 1); }
    const out = {
      banner: ($('bwVintageBanner') || {}).textContent || '',
      total: Math.round(_cemTotal * 100) / 100,
      ground: _cemLines.filter((l) => /ground inurnment/i.test(l.label)).map((l) => l.label + '=' + l.amount),
      sep: $('qOCGroundVault').checked, combo: $('qOCGround').checked,
      keysAlike: _bwLineKey({ label: 'Ground Inurnment – Lawn Space ×2' }) === _bwLineKey({ label: 'Ground Inurnment ×2' }),
    };
    show('cem-quote', null); resetCemQuote(); cemUpdate(); bwHideVintageBanner();
    out.list = _bwRepriceSnap('cem', snap);
    return out;
  }, old);
  ok('the saved key OC:ground_inurnment (qOCGround) still loads', r.ground.length === 1, r);
  ok('it reopens at today\'s rule: Ground Inurnment – Lawn Space $985, on the $985 box', r.ground.join() === 'Ground Inurnment – Lawn Space=985' && r.sep && !r.combo, r);
  ok('total $8,920 -> $9,030', r.total === 9030, r.total);
  ok('the banner shows both totals and +$110', /Quoted Dec 1, 2026: \$8,920\.00/.test(r.banner) && /At today's prices: \$9,030\.00/.test(r.banner) && /\+\$110\.00/.test(r.banner), r.banner);
  ok('the O&C shows as repriced, not as a line that "could not be rebuilt"', !/could not be rebuilt/.test(r.banner), r.banner);
  ok('the saved-list price check agrees: nothing missing, one line repriced $875 -> $985', r.list && r.list.missing.length === 0 && r.list.changed.length === 1 && r.list.changed[0].was === 875 && r.list.changed[0].now === 985, r.list);
  ok('the two labels key alike, with a quantity too', r.keysAlike === true);
}

ok('no page errors', errs.length === 0, errs);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
