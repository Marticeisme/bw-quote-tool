// Grey Doeskin Oval (#147970) and Clifton (#263630) are real Batesville caskets that the FH builder
// also offers in its cremation list (fhCremContainer). They printed "Cremation Container: ..." on
// every quote, even a burial plan. Martice 12/11: burial plan -> "Casket", cremation plan with a real
// casket -> "Cremation casket", "Cremation container" only for true containers; both items stay in
// both lists. Same rule as the desktop app 1.0.0.71 (cremation plan or no plan -> Cremation casket).
//
// The label is display-only: the stored line keeps "Cremation Container: ..." so saved quotes, the
// rebuild check and the GA / ClearPoint importers read what they always did. This suite checks every
// place the label shows (builder summary, family quote model = Print / PDF / Family Packet, combined,
// compare A and B, text quote, copy text) and a saved-quote reopen. Fake Firebase only; nothing here
// saves, persists, logs history or stamps an export.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const killer = setTimeout(() => { console.log('HARD TIMEOUT (5 min)'); console.log(`\n${pass} passed, ${fail + 1} failed`); process.exit(1); }, 5 * 60 * 1000);

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
page.setDefaultTimeout(60000);
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('dialog', (d) => { errs.push('dialog: ' + d.message().slice(0, 160)); d.accept(); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw-test');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.fill('#bwUser', 'martice');
await page.fill('#bwPass', 'pw-test');
await page.click('#bwGateBtn');
await page.waitForTimeout(600);

// Build one FH quote and read the casket/container label off every display surface.
async function run(spec) {
  return page.evaluate(async (spec) => {
    const SEL = { burial: 'fhBurialPlan', crem: 'fhCremPlan', direct: 'fhDirectCremPlan', dburial: 'fhDirectBurialPlan' };
    show('fh-quote', null);
    resetFHQuote();
    el('fhClientName').value = 'ZZ TEST Casket Label';
    if (spec.plan) {
      const s = el(SEL[spec.plan]);
      s.value = [...s.options].find((o) => o.value).value;
      fhPlanChange(spec.plan);
    }
    if (spec.cc) el('fhCremContainer').value = spec.cc;
    if (spec.casket) { el('fhCasketSearch').value = spec.casket[0]; el('fhCasket').value = String(spec.casket[1]); fhCasketAdd(); }
    fhUpdate();
    await new Promise((r) => setTimeout(r, 200));
    const pick = (arr) => arr.filter((t) => /casket|container/i.test(t) && !/rental/i.test(t));
    const stored = pick(_fhLines.map((l) => l.label));
    const summary = pick([...document.querySelectorAll('#fhSummary .s-prev')].map((e) => e.getAttribute('title')));
    const model = bwFhQuoteModel();
    const rows = []; model.surfaces.forEach((s) => s.groups.forEach((g) => g.rows.forEach((r) => rows.push(g.kicker + ' | ' + r.name))));
    // Combined quote
    _syncCombinedFuneral();
    const combBreak = pick([...document.querySelectorAll('#combFhBreakdown .breakdown-line span:first-child')].map((e) => e.textContent));
    const cm = bwCombQuoteModel(), combRows = [];
    cm.surfaces.filter((s) => s.kind === 'fh').forEach((s) => s.groups.forEach((g) => g.rows.forEach((r) => combRows.push(g.kicker + ' | ' + r.name))));
    // Compare: A = this quote; B mirrors it under another plan.
    fhCompareUpdate();
    const cmpA = pick([...el('fhCmpA_breakdown').querySelectorAll('span')].map((s) => s.textContent));
    let cmpB = [];
    if (spec.bPlan !== undefined) {
      el('fhCmpB_mirror').checked = true;
      const bs = el('fhCmpB_plan');
      bs.value = spec.bPlan ? [...bs.options].find((o) => o.value.indexOf(spec.bPlan + '|') === 0).value : '';
      cmpB = pick(calcFhBTotal().lines.map((l) => l.label));
    }
    let cmpModel = null;
    const realPC = window._fqPrintCompare;
    window._fqPrintCompare = (m) => { cmpModel = m; };
    try { if (spec.bPlan !== undefined) printFhCompare(); } finally { window._fqPrintCompare = realPC; }
    const cmpPrint = cmpModel ? cmpModel.options.map((o) => o.letter + ': ' + o.groups.map((g) => g.rows.map((r) => g.kicker + ' | ' + r.name).join(' ; ')).join(' ; ')) : [];
    if (spec.bPlan !== undefined) { el('fhCmpB_mirror').checked = false; el('fhCmpB_plan').value = ''; }
    // Text quote + copy/export text (clipboard stubbed, nothing leaves the page)
    const txt = bwQuoteText('fh'), combTxt = bwQuoteText('comb');
    let clip = '';
    const realClip = navigator.clipboard && navigator.clipboard.writeText;
    try {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { clip = t; return Promise.resolve(); } } });
      exportFhQuote();
    } catch (e) { clip = 'ERR ' + e.message; }
    void realClip;
    return { stored, summary, rows: pick(rows), combBreak, combRows: pick(combRows), cmpA, cmpB, cmpPrint,
      txt: pick(txt.split('\n')), combTxt: pick(combTxt.split('\n')), clip: pick(clip.split('\n')).map((s) => s.trim()) };
  }, spec);
}

const GD = 'Grey Doeskin Oval – Cloth, Crepe (#147970)';
const CL = 'Clifton – Hardwood Select (#263630)';
const everywhere = (r, want) => {
  const name = want.replace(/\s*\(#\d+\)$/, '');   // the family quote splits the "(#...)" into a note
  return {
    summary: r.summary.some((t) => t.indexOf(want) === 0),
    familyQuote: r.rows.some((t) => t === 'Caskets | ' + name),
    combinedPanel: r.combBreak.some((t) => t.indexOf(want) === 0),
    combinedQuote: r.combRows.some((t) => t === 'Caskets | ' + name),
    compareA: r.cmpA.some((t) => t.indexOf(want) === 0),
    textQuote: r.txt.some((t) => t.indexOf(want) === 0),
    combinedText: r.combTxt.some((t) => t.indexOf(want) === 0),
    copyText: r.clip.some((t) => t.indexOf(want) === 0),
  };
};
const allTrue = (o) => Object.values(o).every(Boolean);

console.log('\n1. Grey Doeskin from the cremation list on a BURIAL plan reads "Casket"');
let r = await run({ plan: 'burial', cc: '1610', bPlan: 'crem' });
let e = everywhere(r, 'Casket: ' + GD);
ok('"Casket: Grey Doeskin..." on every surface', allTrue(e), { e, r });
ok('no surface says Cremation Container or Cremation casket', ![].concat(r.summary, r.rows, r.combBreak, r.cmpA, r.txt, r.clip).some((t) => /cremation (container|casket)/i.test(t)), r);
ok('stored line is unchanged ("Cremation Container: ...", contracts read this)', r.stored.length === 1 && r.stored[0] === 'Cremation Container: ' + GD, r.stored);
ok('compare B (mirror, cremation plan) reads "Cremation casket"', r.cmpB.length === 1 && r.cmpB[0] === 'Cremation casket: ' + GD, r.cmpB);
ok('compare print: A Casket, B Cremation casket', /^A: .*Caskets \| Casket: Grey Doeskin/.test(r.cmpPrint[0] || '') && /^B: .*Caskets \| Cremation casket: Grey Doeskin/.test(r.cmpPrint[1] || ''), r.cmpPrint);

console.log('\n2. Grey Doeskin on a CREMATION plan reads "Cremation casket"');
r = await run({ plan: 'crem', cc: '1610', bPlan: 'burial' });
e = everywhere(r, 'Cremation casket: ' + GD);
ok('"Cremation casket: Grey Doeskin..." on every surface', allTrue(e), { e, r });
ok('stored line is unchanged', r.stored[0] === 'Cremation Container: ' + GD, r.stored);
ok('compare B (mirror, burial plan) reads "Casket"', r.cmpB[0] === 'Casket: ' + GD, r.cmpB);

console.log('\n3. Clifton both ways');
r = await run({ plan: 'burial', cc: '4695' });
e = everywhere(r, 'Casket: ' + CL);
ok('burial plan: "Casket: Clifton..." on every surface', allTrue(e), { e, r });
r = await run({ plan: 'crem', cc: '4695' });
e = everywhere(r, 'Cremation casket: ' + CL);
ok('cremation plan: "Cremation casket: Clifton..." on every surface', allTrue(e), { e, r });
r = await run({ plan: 'dburial', cc: '4695' });
ok('direct burial plan: "Casket: Clifton..."', allTrue(everywhere(r, 'Casket: ' + CL)), r.summary);
r = await run({ plan: 'direct', cc: '4695' });
ok('direct cremation plan: "Cremation casket: Clifton..."', allTrue(everywhere(r, 'Cremation casket: ' + CL)), r.summary);
r = await run({ plan: null, cc: '1610' });
ok('no plan: "Cremation casket" (chosen from the cremation list; desktop app rule)', allTrue(everywhere(r, 'Cremation casket: ' + GD)), r.summary);

console.log('\n4. A real container stays "Cremation Container"');
r = await run({ plan: 'crem', cc: '740' });
ok('Andura on a cremation plan: "Cremation Container: Andura..." everywhere', allTrue(everywhere(r, 'Cremation Container: Andura Cremation Container (#279179)')), r);
r = await run({ plan: 'burial', cc: '880' });
ok('Standard Brown on a burial plan: still "Cremation Container"', allTrue(everywhere(r, 'Cremation Container: Standard Brown (#177130)')), r.summary);

console.log('\n5. A regular casket from the casket list is unchanged');
r = await run({ plan: 'burial', casket: ['Apollo Blue (#221503) — $1,130.00', 1130] });
ok('"Casket: Apollo Blue (#221503)" everywhere, stored the same', allTrue(everywhere(r, 'Casket: Apollo Blue (#221503)')) && r.stored[0] === 'Casket: Apollo Blue (#221503)', r);
r = await run({ plan: 'crem', casket: ['Grey Doeskin Oval Cut Top (#147970) — $1,610.00', 1610] });
ok('Grey Doeskin from the casket list on a cremation plan stays "Casket:" (casket-list row, as the desktop app)', r.summary[0] === 'Casket: Grey Doeskin Oval Cut Top (#147970)', r.summary);

console.log('\n6. Both lists still offer both caskets; the cremation list groups them as Cremation Caskets');
const groups = await page.evaluate(() => [...el('fhCremContainer').querySelectorAll('optgroup')].map((g) => g.label + ': ' + [...g.querySelectorAll('option')].map((o) => o.value).join(',')));
ok('cremation list: Cremation Caskets group = Clifton + Grey Doeskin', groups.some((g) => /Cremation Caskets ──: 4695,1610$/.test(g)), groups);
ok('cremation list: Cremation Containers group = the true containers only', groups.some((g) => /Cremation Containers ──: 740,1195,1570$/.test(g)), groups);
const inCasketList = await page.evaluate(() => ['147970', '263630'].every((s) => CASKET_DATA.some((c) => c.i === s)));
ok('casket list still has Grey Doeskin and Clifton', inCasketList);

console.log('\n7. Saved-quote reopen: an old save relabels on open and is not flagged as unrebuildable');
const reopen = await page.evaluate(async () => {
  show('fh-quote', null);
  resetFHQuote();
  el('fhClientName').value = 'ZZ TEST Reopen';
  el('fhBurialPlan').value = [...el('fhBurialPlan').options].find((o) => o.value).value;
  fhPlanChange('burial');
  el('fhCremContainer').value = '1610';
  fhUpdate();
  const snap = JSON.parse(JSON.stringify(captureFhState()));   // what a save writes (never persisted here)
  resetFHQuote(); fhUpdate();
  _bwRestoreFhState(snap); fhUpdate();
  await new Promise((r) => setTimeout(r, 200));
  const cmp = bwCompareQuoteVintage(snap.lines, snap.total, _fhLines, _fhTotal);
  return {
    savedLabel: snap.lines.filter((l) => /Doeskin/.test(l.label)).map((l) => l.label),
    summary: [...document.querySelectorAll('#fhSummary .s-prev')].map((e) => e.getAttribute('title')).filter((t) => /Doeskin/.test(t)),
    missing: cmp.missing.length, changed: cmp.changed.length, same: Math.abs(cmp.savedTotal - cmp.liveTotal) < 0.005,
  };
});
ok('the save holds the stored label (old saves look exactly like this)', reopen.savedLabel[0] === 'Cremation Container: ' + GD, reopen.savedLabel);
ok('reopened quote shows "Casket: Grey Doeskin..." on its burial plan', reopen.summary[0] === 'Casket: ' + GD, reopen.summary);
ok('rebuild check: nothing missing or changed, same total', reopen.missing === 0 && reopen.changed === 0 && reopen.same, reopen);

console.log('\n8. GA / ClearPoint "Model # and Name": item number + Batesville name, no category word (Martice 12/12)');
const models = await page.evaluate(() => [
  'Cremation Container: Grey Doeskin Oval – Cloth, Crepe (#147970)', 'Cremation Container: Clifton – Hardwood Select (#263630)',
  'Cremation Container: Andura Cremation Container (#279179)', 'Grey Doeskin Oval – Cloth, Crepe (#147970)',
  'Cremation Container: Trayview Cremation Container #242414', 'Cremation Container (customer-provided)',
].map(bwCremListModel));
ok('Grey Doeskin -> "#147970 Grey Doeskin Oval – Cloth, Crepe"', models[0] === '#147970 Grey Doeskin Oval – Cloth, Crepe', models[0]);
ok('Clifton -> "#263630 Clifton – Hardwood Select"', models[1] === '#263630 Clifton – Hardwood Select', models[1]);
ok('a true container drops the prefix too: "#279179 Andura Cremation Container"', models[2] === '#279179 Andura Cremation Container', models[2]);
ok('the select-option fallback (no prefix) gets the same format', models[3] === '#147970 Grey Doeskin Oval – Cloth, Crepe', models[3]);
ok('no "(#...)": just the name without the prefix', models[4] === 'Trayview Cremation Container #242414' && models[5] === 'Cremation Container (customer-provided)', models.slice(4));

ok('no page errors or dialogs', errs.length === 0, errs.slice(0, 3));
clearTimeout(killer);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
