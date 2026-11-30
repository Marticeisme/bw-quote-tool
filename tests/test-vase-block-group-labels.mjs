// Vase block lines name the stone group in words, not the short code (Martice 11/30: "this should
// say group 1 no tariff not g1nt thats too confusing"). The line reads
// 'Vase Block 12"x12"x4" — Group 1 Non-Tariffed', matching the Group dropdown and the SharePoint
// price list app. The stored option values (g1nt, g4t, ...) do not change, so saved quotes still
// restore, and a quote saved with the old "... G1NT" line is not reported as a lost line.
//
// Checks every group on: the line itself, the summary panel, the plain-text export, the family
// quote print page, the family quote PDF (the strings pdf-lib actually draws), and Compare
// Option B; and the Granite Color the Memorial Designer fills on the CIRGAS Memorial Order for each
// group. Fake Firebase only: production is never contacted, and nothing here saves or persists
// (the saved record is placed in the in-memory _quoteStore, as test-saved-lines does).
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

const GROUPS = {
  g1nt: 'Group 1 Non-Tariffed', g1t: 'Group 1 Tariffed', g2: 'Group 2',
  g3: 'Group 3', g4nt: 'Group 4 Non-Tariffed', g4t: 'Group 4 Tariffed',
};
const CODE = /\bG[1-4](?:N?T)?\b/;   // G1NT, G1T, G2, G3, G4NT, G4T as a bare word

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
// The app's setVal lives inside a closure; the test sets selects through its own helper.
await page.evaluate(() => { window.tSet = (id, v) => { const e = document.getElementById(id); e.value = String(v); }; });

// ── 1. Every group: line, summary, text export, print page, PDF ─────────────────────────────────
console.log('\n1. Vase block line names the group in words, everywhere the family or counselor reads it');
for (const [g, name] of Object.entries(GROUPS)) {
  const r = await page.evaluate(async (g) => {
    show('cem-quote', null);
    resetCemQuote();
    tSet('qVBGroup', g); vbPopulateSizes(); tSet('qVBSize', '0'); el('qty_vb').value = '1';
    cemUpdate();
    const vb = (_cemLines || []).filter(l => /^Vase Block/.test(l.label));
    const summary = (document.getElementById('cemSummary') || {}).innerText || '';
    const text = buildExportText(_cemLines || [], _cemTotal || 0, 'Test Family', 'Cemetery Quote');
    const model = bwCemQuoteModel();
    const doc = new DOMParser().parseFromString(_fqRenderHTML(model), 'text/html');
    const printed = (doc.body.textContent || '').replace(/\s+/g, ' ');
    // The strings the downloaded PDF actually draws.
    const proto = PDFLib.PDFPage.prototype, real = proto.drawText; let drawn = [];
    proto.drawText = function (t) { drawn.push(String(t)); return real.apply(this, arguments); };
    try { await _fqBuildPDFBytes(model); } finally { proto.drawText = real; }
    return { labels: vb.map(l => l.label), amounts: vb.map(l => l.amount), summary, text, printed,
             pdf: drawn.join(' | '), groupVal: val('qVBGroup') };
  }, g);
  const want = 'Vase Block 12"x12"x4" — ' + name;
  ok(`${g}: line reads '${want}'`, r.labels[0] === want, r.labels);
  ok(`${g}: install fee line unchanged`, r.labels[1] === 'Vase Block Install Fee', r.labels);
  ok(`${g}: no short code on any vase block line`, r.labels.every(l => !CODE.test(l)), r.labels);
  ok(`${g}: stored value is still '${g}'`, r.groupVal === g, r.groupVal);
  ok(`${g}: summary panel shows the group name`, r.summary.includes(want) && !CODE.test(r.summary), r.summary.slice(0, 300));
  ok(`${g}: plain-text export shows the group name`, r.text.includes(want) && !CODE.test(r.text), r.text.slice(0, 300));
  ok(`${g}: family quote print page shows the group name`, r.printed.includes(want) && !CODE.test(r.printed));
  // The PDF's clean() draws every dash as '-' (its fonts are WinAnsi-subset), as for all item names;
  // the full name must be drawn, not truncated.
  ok(`${g}: family quote PDF draws the full line`, r.pdf.includes(want.replace('—', '-')) && !CODE.test(r.pdf),
     (r.pdf.match(/Vase Block[^|]*/) || ['(missing)'])[0]);
}

// ── 2. Every size, and a quantity, for the longest group name ──────────────────────────────────
console.log('\n2. All three sizes, with a quantity');
{
  const r = await page.evaluate(() => {
    resetCemQuote();
    tSet('qVBGroup', 'g4nt'); vbPopulateSizes();
    const out = [];
    for (let i = 0; i < VASE_BLOCK_SIZES.length; i++) {
      tSet('qVBSize', String(i)); el('qty_vb').value = i === 2 ? '2' : '1'; cemUpdate();
      out.push((_cemLines || []).filter(l => /^Vase Block/.test(l.label))[0].label);
    }
    return out;
  });
  ok('12x12x4 Group 4 Non-Tariffed', r[0] === 'Vase Block 12"x12"x4" — Group 4 Non-Tariffed', r);
  ok('28x12x4 Group 4 Non-Tariffed', r[1] === 'Vase Block 28"x12"x4" — Group 4 Non-Tariffed', r);
  ok('36x12x4 Group 4 Non-Tariffed ×2 (quantity after the group)', r[2] === 'Vase Block 36"x12"x4" — Group 4 Non-Tariffed ×2', r);
}

// ── 3. Compare Option B uses the same wording ──────────────────────────────────────────────────
console.log('\n3. Compare Option B vase block');
{
  const r = await page.evaluate(() => {
    tSet('cmpB_vbGroup', 'g1nt'); cmpBVbPopulateSizes(); tSet('cmpB_vbSize', '0'); calcBTotal();
    const t = (document.getElementById('cmpB_breakdown') || {}).textContent || '';
    tSet('cmpB_vbGroup', ''); cmpBVbPopulateSizes();
    return t;
  });
  ok('Option B shows "Vase Block 12"x12"x4" — Group 1 Non-Tariffed"', r.includes('Vase Block 12"x12"x4" — Group 1 Non-Tariffed'), r.slice(0, 300));
}

// ── 4. A quote saved with g1nt (and the old "G1NT" line) still restores ─────────────────────────
console.log('\n4. Saved quote with g1nt restores; the old-wording line is not reported lost');
{
  const r = await page.evaluate(async () => {
    resetCemQuote();
    const g = document.getElementById('qGarden');
    g.value = [...g.options].find(o => /\|/.test(o.value)).value;
    tSet('qVBGroup', 'g1nt'); vbPopulateSizes(); tSet('qVBSize', '0'); el('qty_vb').value = '1';
    cemUpdate();
    const state = captureCemState();
    // Written before 11/30, the saved line carried the short code.
    state.lines = state.lines.map(l => /^Vase Block 12/.test(l.label) ? Object.assign({}, l, { label: 'Vase Block 12"x12"x4" G1NT' }) : l);
    const legacyLines = state.lines.map(l => l.label);
    const snap = { id: 7101, label: 'Legacy G1NT', total: _cemTotal, state, date: 'Nov 1, 2026' };
    _quoteStore.cem['q7101'] = snap; _rebuildTypeArray('cem');
    resetCemQuote(); cemUpdate();
    loadSavedCemQuote(7101);
    await new Promise(res => setTimeout(res, 300));
    const banner = document.getElementById('bwVintageBanner');
    const vb = (_cemLines || []).filter(l => /^Vase Block/.test(l.label));
    const cmp = bwCompareQuoteVintage(state.lines, state.total, _cemLines, _cemTotal);
    const out = { legacyLines, group: val('qVBGroup'), size: val('qVBSize'), labels: vb.map(l => l.label), amounts: vb.map(l => l.amount),
                  total: _cemTotal, savedTotal: snap.total, missing: cmp.missing.map(l => l.label), changed: cmp.changed,
                  banner: banner ? banner.textContent.replace(/\s+/g, ' ').trim() : '' };
    delete _quoteStore.cem['q7101']; _rebuildTypeArray('cem');
    return out;
  });
  ok('the saved record carried the old "G1NT" line', r.legacyLines.includes('Vase Block 12"x12"x4" G1NT'), r.legacyLines);
  ok('qVBGroup restores to g1nt', r.group === 'g1nt', r.group);
  ok('qVBSize restores to the 12x12x4 row', r.size === '0', r.size);
  ok('the rebuilt line uses the new wording', r.labels[0] === 'Vase Block 12"x12"x4" — Group 1 Non-Tariffed', r.labels);
  ok('the rebuilt vase block keeps its $525 price', r.amounts[0] === 525, r.amounts);
  ok('the rebuilt total equals the saved total', Math.abs(r.total - r.savedTotal) < 0.005, [r.total, r.savedTotal]);
  ok('the old-wording line is matched, not reported as lost', r.missing.length === 0, r.missing);
  ok('no line is reported as changed', r.changed.length === 0, r.changed);
  ok('the banner does not say a line could not be rebuilt', r.banner !== '' && !/could not be rebuilt/.test(r.banner), r.banner.slice(0, 200));
}

// ── 5. Memorial Designer → CIRGAS Memorial Order "Granite Color" uses the same group wording ─────
// The designer sends g1nt/g1t/g2 today; g3/g4 are checked too, since the field used to fall back to
// the raw code ("g3") for any group outside those three. Only the filled value is checked: the
// CIRGAS template's wording is never touched.
console.log('\n5. CIRGAS Memorial Order granite color names the group in words');
{
  const COLORS = { g1nt: 'Cloud White', g1t: 'Classic Gray', g2: 'Absolute Black',
                   g3: 'Balmoral Red', g4nt: 'American Bouquet', g4t: 'Crystal White' };
  for (const [g, name] of Object.entries(GROUPS)) {
    const r = await page.evaluate(([g, color]) => {
      resetCemQuote();
      ['anoMkGraniteColor', 'anoMkFlatSize'].forEach(id => { const e = el(id); if (e) e.value = ''; });
      const res = window.bwUprightImportRun({ v: 2, type: 'flat', need: 'atneed', fm: 'granite', row: 0, w: 12, l: 8,
        group: g, color, n: 1, vase: null, sub: 0, total: 0 }, { confirmReplace: false });
      return { imported: !/could not|Unknown|not in the/.test(res.message || ''), message: res.message,
               color: el('anoMkGraniteColor').value, size: el('anoMkFlatSize').value, flat: el('anoMkCatFlat').checked };
    }, [g, COLORS[g]]);
    const want = COLORS[g] + ' (' + name + ')';
    ok(`${g}: Granite Color reads '${want}'`, r.imported && r.color === want, r);
    ok(`${g}: no short or raw code in Granite Color`, !CODE.test(r.color) && !/\bg[1-4](?:n?t)?\b/.test(r.color), r.color);
  }
  await page.evaluate(() => { resetCemQuote(); ['anoMkGraniteColor', 'anoMkFlatSize', 'anoMkMonumentType', 'anoMkVaseOption', 'anoMkVaseType'].forEach(id => { const e = el(id); if (e) e.value = ''; }); });
}

ok('no page errors', errs.length === 0, errs.slice(0, 3));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
