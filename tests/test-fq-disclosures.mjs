// Family-quote disclosures (orchestrator 12/02; source scratch/orchestrator/research/funeral-rule-check-1202.md
// S1, S2, S4, S6; wording left to the orchestrator by Martice). Every family-facing quote output reads
// the one model (_fqBuildModel): the Print page (_fqRenderHTML), the PDF (_fqBuildPDFBytes) and the
// Family Packet's quote pages. Each note is checked present where it belongs and absent elsewhere:
//   S1  funeral home and combined quotes, pre-need and at-need: appended to "A note"
//   S2  an embalming line on the funeral home side: a fine-print line under it
//   S4  funeral home plan savings print (burial, cremation, direct cremation, immediate burial plans;
//       never the two customer-provided plans): a fine-print line under the savings
//   S6  cemetery or combined quote with a casket burial vault: a fine-print line under its group
// The approved at-need payment paragraph is untouched; page 1 stays one Letter page.
// Fake Firebase only: production is never contacted and nothing here saves or persists.
import { chromium } from 'playwright';
import fs from 'fs';
import { execSync } from 'child_process';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 900) : '')); } };

const S1 = "You'll receive our General Price List to keep, and an itemized statement of the goods and services you select when you make arrangements. You may choose only the items you want.";
const S2 = 'Embalming is not required by law except in certain special cases. It is included because of the arrangements selected, such as a viewing.';
const S4 = 'Plan savings apply when the casket or cremation container is purchased from Bonney Watson and no plan items are removed. The plan price includes our full basic services fee.';
const S6 = 'Washington Memorial Park requires an outer burial container for casket burials in the ground. This is a cemetery rule; state law does not require one.';

// No em dashes in any of the four (orchestrator rule).
ok('no em dash or en dash in the four notes', ![S1, S2, S4, S6].some(s => /[—–]/.test(s)));
// The approved at-need payment paragraph is byte-for-byte what main has.
{
  const pick = (s) => (s.match(/^var _FQ_ATNEED_PAY_TEXT = .*$/m) || [''])[0] + (s.match(/^var _FQ_ATNEED_PAY_KICK = .*$/m) || [''])[0];
  const here = pick(fs.readFileSync('index.html', 'utf8'));
  let main = '';
  try { main = pick(execSync('git show main:index.html', { maxBuffer: 64 * 1024 * 1024 }).toString('utf8')); } catch (e) { main = 'git show failed: ' + e.message; }
  ok('at-need payment paragraph and kicker unchanged from main', here.length > 100 && here === main, { here: here.slice(0, 80), main: main.slice(0, 80) });
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.clock.setFixedTime(new Date('2026-12-02T10:00:00'));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.evaluate(() => {
  window.bwStampExport = function () {}; window.logQuoteHistory = function () {};
  ['persistSavedQuotes', 'saveCemQuote', 'saveFhQuote', 'saveCombQuote', 'saveQuote'].forEach(n => {
    if (typeof window[n] === 'function') window[n] = function () { throw new Error('test must not save: ' + n); };
  });
  const SEL = { burial: 'fhBurialPlan', crem: 'fhCremPlan', direct: 'fhDirectCremPlan', dburial: 'fhDirectBurialPlan',
                terra: 'fhTerraPlan', ship: 'fhShipPlan', disinter: 'fhDisinterPlan' };
  // FH quote from a package (or none), optionally at-need, optionally with embalming ticked.
  window.__fh = (o) => {
    show('fh-quote', null); resetFHQuote();
    document.getElementById(o.an ? 'fhTypeAN' : 'fhTypePN').checked = true; fhQuoteTypeChange();
    document.getElementById('fhClientName').value = 'Test Family';
    if (o.plan) { el(SEL[o.plan[0]]).value = o.plan[1]; fhPlanChange(o.plan[0]); }
    else { el('fhBasicSvc').checked = true; el('fhTransfer').checked = true; }
    if (o.embalm) el('fhEmbalming').checked = true;
    if (o.ticks) o.ticks.forEach(id => { el(id).checked = true; });
    if (o.age) el('fhInsAge').value = String(o.age); else el('fhInsAge').value = '';
    fhUpdate();
    return bwFhQuoteModel();
  };
  // Cemetery quote: Garden 18 with a package (burial: vault + lawn interment; cremation: urn vault).
  window.__cem = (o) => {
    show('cem-quote', null);
    if (typeof resetCemQuote === 'function') resetCemQuote();
    document.getElementById(o.an ? 'cemTypeAN' : 'cemTypePN').checked = true; cemQuoteTypeChange();
    document.getElementById('cemClientName').value = 'Test Family';
    const g = document.getElementById('qGarden');
    g.value = [...g.options].find(x => x.value.split('|')[0] === '18').value;
    if (o.burial) document.getElementById('qBurialArrange').checked = true;
    if (o.urn) document.getElementById('qUrnArrange').checked = true;
    if (o.vault) { const v = el('qVault'); v.value = [...v.options].find(x => x.text.indexOf(o.vault) === 0).value; vaultAdd(); }
    cemUpdate();
    return bwCemQuoteModel();
  };
  window.__comb = (o) => {
    __cem({ burial: o.burial, urn: o.urn, an: o.an });
    __fh({ plan: o.plan, an: o.an, embalm: o.embalm, age: o.age });
    _syncCombinedCemetery(); _syncCombinedFuneral();
    if (typeof combInsCalc === 'function') combInsCalc();
    return bwCombQuoteModel();
  };
  // What a model prints: the note, each fine line and where it sits.
  window.__notes = (m) => {
    const out = { note: _fqNoteText(m), fine: [] };
    m.surfaces.forEach(sf => {
      sf.groups.forEach(g => {
        g.rows.forEach(r => { if (r.fine) out.fine.push({ at: sf.kind + ':row:' + r.name, text: r.fine }); });
        if (g.fine) out.fine.push({ at: sf.kind + ':group:' + g.kicker, text: g.fine });
      });
      if (sf.discount && sf.discount.fine) out.fine.push({ at: sf.kind + ':discount', text: sf.discount.fine });
    });
    out.html = _fqRenderHTML(m);
    return out;
  };
  // PDF: every string drawn (to find the notes) and the page count.
  window.__pdf = async (m) => {
    const texts = [];
    const orig = PDFLib.PDFPage.prototype.drawText;
    PDFLib.PDFPage.prototype.drawText = function (t, opt) { texts.push({ t: String(t), y: opt && opt.y }); return orig.apply(this, arguments); };
    let bytes;
    try { bytes = await _fqBuildPDFBytes(m); } finally { PDFLib.PDFPage.prototype.drawText = orig; }
    const doc = await PDFLib.PDFDocument.load(bytes);
    return { texts: texts, joined: texts.map(x => x.t).join(' ').replace(/\s+/g, ' '), pages: doc.getPageCount() };
  };
});

const norm = s => String(s).replace(/\s+/g, ' ');
const has = (hay, needle) => norm(hay).indexOf(norm(needle).replace(/'/g, "'")) >= 0;
const htmlHas = (html, needle) => norm(html).indexOf(norm(needle).replace(/&/g, '&amp;')) >= 0;
const pdfHas = (p, needle) => p.joined.indexOf(norm(needle)) >= 0;
async function run(fn, o) {
  const n = await page.evaluate(([fn, o]) => { const m = window[fn](o); return m ? window.__notes(m) : null; }, [fn, o]);
  const p = await page.evaluate(async ([fn, o]) => { const m = window[fn](o); return m ? await window.__pdf(m) : null; }, [fn, o]);
  return { n, p };
}
const fineOf = (r, t) => r.n.fine.filter(f => f.text === t);

console.log('\n1. Funeral home pre-need, Viewing & Funeral (burial): embalming in the plan, $715 savings');
{
  const r = await run('__fh', { plan: ['burial', '7220'] });
  ok('S1 appended to "A note"', r.n.note.endsWith(S1) && htmlHas(r.n.html, S1), r.n.note);
  ok('S2 under the Embalming row (once)', fineOf(r, S2).length === 1 && fineOf(r, S2)[0].at === 'fh:row:Embalming' && htmlHas(r.n.html, S2), r.n.fine);
  ok('S4 under the plan savings', fineOf(r, S4).length === 1 && fineOf(r, S4)[0].at === 'fh:discount' && htmlHas(r.n.html, S4), r.n.fine);
  ok('no S6 on a funeral home quote', fineOf(r, S6).length === 0 && !htmlHas(r.n.html, S6));
  ok('PDF draws S1, S2 and S4 on one page', r.p.pages === 1 && pdfHas(r.p, S1) && pdfHas(r.p, S2) && pdfHas(r.p, S4), { pages: r.p.pages });
}

console.log('\n2. Funeral home, no package, embalming ticked');
{
  const r = await run('__fh', { embalm: true });
  ok('S1 present; S2 under Embalming; no S4 (no plan savings)', r.n.note.endsWith(S1) && fineOf(r, S2).length === 1 && fineOf(r, S4).length === 0, r.n.fine);
}

console.log('\n3. Funeral home, no package, no embalming');
{
  const r = await run('__fh', {});
  ok('S1 present; no S2, S4 or S6', r.n.note.endsWith(S1) && r.n.fine.length === 0 && !htmlHas(r.n.html, S2) && !pdfHas(r.p, S2) && !pdfHas(r.p, S4), r.n.fine);
}

console.log('\n4. Direct cremation, Trayview ($470 savings, no embalming)');
{
  const r = await run('__fh', { plan: ['direct', '3535'] });
  ok('S4 under the savings; no S2', fineOf(r, S4).length === 1 && fineOf(r, S2).length === 0 && pdfHas(r.p, S4), r.n.fine);
}

console.log('\n5. The two customer-provided plans keep their savings with no S4');
for (const plan of [['direct', '3055c'], ['dburial', '3780c']]) {
  const r = await run('__fh', { plan });
  ok(plan.join(' ') + ': savings print, S4 does not', r.n.html.indexOf('discount applied') >= 0 && fineOf(r, S4).length === 0 && !pdfHas(r.p, S4), r.n.fine);
}
{
  const r = await run('__fh', { plan: ['dburial', '3780b'] });
  ok('Direct Burial, BW casket billed separately: S4 prints', fineOf(r, S4).length === 1, r.n.fine);
}

console.log('\n6. Receiving of Remains ($170 savings, no casket or container): no S4');
{
  const r = await run('__fh', { plan: ['ship', '3165'] });
  ok('savings print, S4 does not (the casket/container condition does not apply)', r.n.html.indexOf('discount applied') >= 0 && fineOf(r, S4).length === 0, r.n.fine);
}

console.log('\n7. Savings held off by the slot rule: no savings line, no S4');
{
  const r = await page.evaluate(() => {
    __fh({ plan: ['burial', '4900'] });
    const x = [...document.querySelectorAll('#fhPlanItems .plan-item-row')].find(x => x.querySelector('.pi-label').value === 'Flower Allowance');
    x.remove(); fhUpdate();
    return __notes(bwFhQuoteModel());
  });
  ok('no discount row and no S4', r.html.indexOf('discount applied') < 0 && !r.fine.some(f => f.text === S4), r.fine);
}

console.log('\n8. Funeral home at-need: S1 and S2, the payment paragraph intact');
{
  const r = await run('__fh', { plan: ['burial', '7220'], an: true });
  const pay = await page.evaluate(() => _FQ_ATNEED_PAY_TEXT);
  ok('at-need note ends with S1', r.n.note.startsWith('This is a price quote, not a contract.') && r.n.note.endsWith(S1), r.n.note);
  ok('S2 and S4 print at-need too', fineOf(r, S2).length === 1 && fineOf(r, S4).length === 1, r.n.fine);
  ok('payment paragraph prints once, whole (HTML and PDF), page 1 still one page',
    norm(r.n.html).split(norm(pay).replace(/&/g, '&amp;')).length - 1 === 1 && pdfHas(r.p, pay.replace(/[‘’]/g, "'")) && htmlHas(r.n.html, 'Paying for these arrangements') && r.p.pages === 1, { pages: r.p.pages });
}

console.log('\n9. Cemetery quotes');
{
  const r = await run('__cem', { burial: true });
  ok('burial package (casket vault + lawn interment): S6 under the vault group', fineOf(r, S6).length === 1 && /^cem:group:/.test(fineOf(r, S6)[0].at) && htmlHas(r.n.html, S6) && pdfHas(r.p, S6), r.n.fine);
  ok('cemetery-only quote: no S1, S2 or S4', !has(r.n.note, S1) && !pdfHas(r.p, S1) && fineOf(r, S2).length === 0 && fineOf(r, S4).length === 0, r.n.note);
  const u = await run('__cem', { urn: true });
  ok('urn vault only: no S6', fineOf(u, S6).length === 0 && !pdfHas(u.p, S6), u.n.fine);
  const s = await run('__cem', {});
  ok('no vault: no S6', fineOf(s, S6).length === 0, s.n.fine);
  const t = await run('__cem', { vault: 'Stainless Steel Triune' });
  ok('a picked casket vault whose name lacks "vault" (Stainless Steel Triune): S6', fineOf(t, S6).length === 1, t.n.fine);
  const a = await run('__cem', { burial: true, an: true });
  ok('cemetery at-need burial: S6, no S1', fineOf(a, S6).length === 1 && !has(a.n.note, S1), a.n.fine);
}

console.log('\n10. Combined: burial + Viewing & Funeral; one Letter page 1 and a one-page payment page');
{
  const r = await run('__comb', { burial: true, plan: ['burial', '7220'], age: 72 });
  ok('S1, S2, S4 (funeral home) and S6 (cemetery) all print', has(r.n.note, S1) && fineOf(r, S2).length === 1 && fineOf(r, S4).length === 1 && fineOf(r, S6).length === 1, r.n.fine);
  ok('PDF: all four drawn; page 1 + one payment page', pdfHas(r.p, S1) && pdfHas(r.p, S2) && pdfHas(r.p, S4) && pdfHas(r.p, S6) && r.p.pages === 2, { pages: r.p.pages });
  const an = await run('__comb', { burial: true, plan: ['burial', '7220'], an: true });
  ok('combined at-need: S1 + the notes, one page', has(an.n.note, S1) && fineOf(an, S6).length === 1 && an.p.pages === 1, { pages: an.p.pages });
  const cu = await run('__comb', { urn: true, plan: ['direct', '3055c'] });
  ok('combined cremation (urn vault, customer container): S1 only', has(cu.n.note, S1) && cu.n.fine.length === 0, cu.n.fine);
}

console.log('\n11. Print page fits: page 1 on one sheet, payment page on one sheet');
{
  const fit = await page.evaluate(async () => {
    const m = __comb({ burial: true, plan: ['burial', '7220'], age: 72 });
    const f = document.createElement('iframe'); f.style.cssText = 'position:absolute;left:-9999px;width:816px;height:1056px;';
    document.body.appendChild(f);
    const d = f.contentDocument; d.open(); d.write(_fqRenderHTML(m)); d.close();
    await new Promise(r => setTimeout(r, 600));
    const css = _fqFitForPrint(d);
    const sheets = [...d.querySelectorAll('.sheet')];
    const zoom = (el, attr) => { const mm = css.match(new RegExp('\\[' + attr + '="1"\\]\\{zoom:([0-9.]+)')); return el.hasAttribute(attr) && mm ? +mm[1] : 1; };
    const r = { p1: sheets[0].offsetHeight * zoom(sheets[0], 'data-fq'), p2: sheets[1] ? sheets[1].offsetHeight * zoom(sheets[1], 'data-fq2') : 0, n: sheets.length,
      fine: d.querySelectorAll('.fine').length };
    f.remove();
    return r;
  });
  ok('page 1 and payment page each fit a 1056px Letter sheet; 3 fine lines rendered', fit.n === 2 && fit.p1 <= 1056.5 && fit.p2 <= 1056.5 && fit.fine === 3, fit);
}

console.log('\n12. Funeral home comparison sheet carries S1; the cemetery one does not');
{
  const r = await page.evaluate(() => {
    __fh({ plan: ['burial', '7220'] });
    const cm = (kind) => _fqRenderCompareHTML(_fqCompareModel({ typeLabel: 'Comparison', scopeLabel: 'x', clientName: 'T', kind: kind, showPayment: false,
      options: [{ letter: 'A', label: 'A', lines: _fhLines, total: _fhTotal }, { letter: 'B', label: 'B', lines: _fhLines, total: _fhTotal }] }));
    return { fh: cm('fh'), cem: cm('cem') };
  });
  ok('FH comparison note ends with S1', htmlHas(r.fh, S1) && r.fh.indexOf('ERR') < 0, r.fh.slice(0, 200));
  ok('cemetery comparison has no S1', !htmlHas(r.cem, S1) && r.cem.length > 1000, r.cem.slice(0, 200));
}

await page.evaluate(() => { show('fh-quote', null); resetFHQuote(); });
ok('no page errors', errs.length === 0, errs);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
