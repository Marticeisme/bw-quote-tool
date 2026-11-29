// ClearPoint + RIC: the next family's contract never goes out on the previous family's pricing.
// 2026-11-28, the same guard GA got the same day (tests/test-ga-urn-totals.mjs, section 6).
//
// The GA case (10/20): a contract was imported for family A; family B's quote was then built, B's
// name went onto the contract tab and Generate ran without a fresh Import. The contract came out
// with B's name on A's items and totals. ClearPoint had the same hole (its _cpPricing snapshot only
// changes on Import, Load or Clear, and the totals check compares the snapshot with itself), and
// RIC's _ricPricing recorded the client's name but never looked at it. Generate now asks:
//   - when the quote open now is not the one that was imported (OK re-imports from the open quote
//     and keeps the names typed on the contract tab; Cancel makes nothing), and
//   - when the contract's people (insured / purchaser) do not share a surname with the snapshot's
//     client (a loaded saved contract with someone else typed over it).
// A matching quote is never asked about.
//
// Drives the real UI and the real generators, reading the PDF bytes they hand to the download.
// Fake Firebase only (the Firebase scripts are blocked): production is never contacted, and no
// save or persist function is called. Saved-contract loads use an in-memory record built with
// captureRicState()/captureCpState(), which only read.
// Invented names only; the repo is public.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const money = (s) => +String(s || '0').replace(/[$,\s]/g, '') || 0;
const same = (a, b) => Math.abs(a - b) < 0.005;

async function signedIn(browser, who) {
  const ctx = await browser.newContext();
  await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => { errs.push('dialog: ' + d.message().slice(0, 160)); d.accept(); });
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount('${who}@bwquote.local', 'pw-test');`);
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate((w) => _fbAuth.signInWithEmailAndPassword(w + '@bwquote.local', 'pw-test'), who);
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  // In-page helpers: run a generator with confirm() answered, catch the PDF it hands to the
  // download, and read every filled box from the page annotations.
  await page.evaluate(() => {
    window.__gen = async function (fn, answer) {
      window.__asked = [];
      const realConfirm = window.confirm, realCreate = URL.createObjectURL;
      let blob = null;
      window.confirm = function (m) { window.__asked.push(m); return answer; };
      URL.createObjectURL = function (b) { blob = b; return realCreate.call(URL, b); };
      try { await fn(); } finally { window.confirm = realConfirm; URL.createObjectURL = realCreate; }
      const out = { asked: window.__asked.join('\n---\n'), made: !!blob, vals: {} };
      if (!blob) return out;
      const doc = await PDFLib.PDFDocument.load(new Uint8Array(await blob.arrayBuffer()), { ignoreEncryption: true });
      const PN = PDFLib.PDFName;
      doc.getPages().forEach(function (pg, pi) {
        const an = pg.node.Annots(); if (!an) return;
        for (let j = 0; j < an.size(); j++) {
          const a = an.lookup(j, PDFLib.PDFDict); if (!a) continue;
          let t = a.get(PN.of('T')); let par = a.lookup(PN.of('Parent'));
          if (par && typeof par.get !== 'function') par = null;
          if (!t && par) t = par.get(PN.of('T'));
          if (!t) continue;
          const v = a.get(PN.of('V')) || (par && par.get(PN.of('V')));
          const val = v instanceof PDFLib.PDFName ? '' : v ? (v.decodeText ? v.decodeText() : String(v)) : '';
          if (val) out.vals[pi + ':' + (t.decodeText ? t.decodeText() : String(t))] = val;
        }
      });
      // AcroForm text fields too, by name alone (today's RIC keeps some widgets off the page annots)
      try { doc.getForm().getFields().forEach(function (f) { try { const v = f.getText && f.getText(); if (v) out.vals['f:' + f.getName()] = v; } catch (e) {} }); } catch (e) {}
      out.text = Object.values(out.vals).join(' | ');
      return out;
    };
  });
  return { ctx, page, errs };
}

const browser = await chromium.launch();

// ════════════════════════════════════════════════════════════════════════════════════════════
// ClearPoint
// ════════════════════════════════════════════════════════════════════════════════════════════
{
  const { ctx, page, errs } = await signedIn(browser, 'martice');
  // Build an FH quote for `name` (a cremation plan + one urn) and leave it open.
  await page.evaluate(() => {
    window.__fh = async function (name, plan, urn) {
      show('fh-quote', null); resetFHQuote();
      document.getElementById('fhClientName').value = name;
      document.getElementById('fhCremPlan').value = String(plan); fhPlanChange('crem');
      fhUrns.push({ name: urn[0], price: urn[1], qty: 1 });
      fhUpdate(); await new Promise((r) => setTimeout(r, 250));
      return _fhTotal;
    };
    window.__cpNames = function (first, middle, last) {
      document.getElementById('cpFirstName').value = first;
      document.getElementById('cpMiddleName').value = middle;
      document.getElementById('cpLastName').value = last;
    };
  });

  console.log('\nClearPoint 1. Imported for family A, generated for family B without a fresh Import');
  const cpFamB = (answer) => page.evaluate(async (answer) => {
    const quoteA = await __fh('Alma Arden', 4040, ['Meadow Green Synthetic Marble Urn (#184606)', 395]);
    show('cp-contract', null); cpClearAll(); cpImportFromFH();
    const first = await __gen(generateClearPointContract, true);
    const quoteB = await __fh('Bruno Bexley', 4995, ['Grecian Blue Brass Urn', 260]);
    show('cp-contract', null);
    __cpNames('Bruno', 'Kept', 'Bexley');   // B's name typed on the ClearPoint tab; no Import
    const r = await __gen(generateClearPointContract, answer);
    return Object.assign(r, { quoteA, quoteB, firstAsked: first.asked, firstTotal: first.vals['2:FPTotal'],
      names: [el('cpFirstName').value, el('cpMiddleName').value, el('cpLastName').value].join('|'),
      snapClient: (window._cpPricing || {}).client, snapTotal: (window._cpPricing || {}).total });
  }, answer);
  const yes = await cpFamB(true);
  ok('the first contract (A\'s own quote) was made without a question', yes.firstAsked === '' && same(money(yes.firstTotal), yes.quoteA),
    { asked: yes.firstAsked, total: yes.firstTotal, quoteA: yes.quoteA });
  ok('it asks before using pricing imported for someone else, naming both', /Alma Arden/.test(yes.asked) && /Bruno Bexley/.test(yes.asked), yes.asked);
  ok('answering OK builds it from family B\'s quote', yes.made && same(money(yes.vals['2:FPTotal']), yes.quoteB) && !same(yes.quoteA, yes.quoteB),
    { total: yes.vals['2:FPTotal'], quoteA: yes.quoteA, quoteB: yes.quoteB });
  ok('and keeps the names typed on the ClearPoint tab', yes.names === 'Bruno|Kept|Bexley', yes.names);
  ok('the snapshot now belongs to family B', yes.snapClient === 'Bruno Bexley' && same(yes.snapTotal, yes.quoteB), [yes.snapClient, yes.snapTotal]);
  ok('only one question was asked', yes.asked.split('\n---\n').length === 1, yes.asked);
  const no = await cpFamB(false);
  ok('answering Cancel makes no contract at all', no.made === false && /Alma Arden/.test(no.asked), no);

  console.log('\nClearPoint 2. A saved contract loaded with someone else typed over it');
  const cpLoad = (insured, purchaser, answer) => page.evaluate(async ([insured, purchaser, answer]) => {
    const quote = await __fh('Lee First', 4040, ['Meadow Green Synthetic Marble Urn (#184606)', 395]);
    show('cp-contract', null); cpClearAll(); cpImportFromFH();
    const rec = { id: 990000001, label: 'Lee First (test, in memory)', total: cpGetTotal(), state: captureCpState(), date: 'Nov 28, 2026' };
    _cpSavedContracts.push(rec);
    try {
      cpClearAll();
      await __fh('Somebody Else', 4995, ['Grecian Blue Brass Urn', 260]);   // the open quote is another family's
      loadSavedCpContract(rec.id);
      if (insured) __cpNames(insured[0], '', insured[1]);
      if (purchaser) { el('cpFirstName2').value = purchaser[0]; el('cpLastName2').value = purchaser[1]; }
      const r = await __gen(generateClearPointContract, answer);
      return Object.assign(r, { quote, total: r.vals['2:FPTotal'] });
    } finally { _cpSavedContracts.splice(_cpSavedContracts.indexOf(rec), 1); }
  }, [insured, purchaser, answer]);
  const l1 = await cpLoad(null, null, true);
  ok('loaded as saved, the open quote being another family\'s does not matter: no question, saved pricing used',
    l1.asked === '' && l1.made && same(money(l1.total), l1.quote), { asked: l1.asked, total: l1.total, quote: l1.quote });
  const l2 = await cpLoad(['Pat', 'Second'], null, false);
  ok('another surname typed over a loaded contract: it asks, naming both', /Lee First/.test(l2.asked) && /Pat Second/.test(l2.asked), l2.asked);
  ok('answering Cancel makes no contract', l2.made === false, l2.made);
  const l3 = await cpLoad(['Pat', 'Second'], null, true);
  ok('answering OK generates anyway, on the saved pricing', l3.made && same(money(l3.total), l3.quote), { total: l3.total, quote: l3.quote });
  const l4 = await cpLoad(['Pat', 'Second'], ['Lee', 'First'], true);
  ok('the purchaser is the quote\'s client (a parent\'s plan bought by family): no question', l4.asked === '' && l4.made, l4.asked);

  ok('ClearPoint: no page errors or unexpected dialogs', errs.length === 0, errs);
  await ctx.close();
}

// ════════════════════════════════════════════════════════════════════════════════════════════
// RIC (both templates: Martice gets the rebuilt RIC, another FSD today's form)
// ════════════════════════════════════════════════════════════════════════════════════════════
for (const who of ['martice', 'randy']) {
  const { ctx, page, errs } = await signedIn(browser, who);
  const form = await page.evaluate(() => bwRicUseRebuilt() ? 'rebuilt' : 'today\'s form');
  await page.evaluate(() => {
    // A cemetery quote for `name`: the `pick`-th priced garden, lawn O&C, ground recording.
    window.__cem = async function (name, pick) {
      show('cem-quote', null); resetCemQuote();
      const g = el('qGarden');
      const priced = [...g.options].filter((o) => (o.value || '').split('|').length >= 2 && parseFloat(o.value.split('|')[1]) > 0);
      g.value = priced[pick].value;
      el('qOCLawnSingle').checked = true; el('qRecGround').checked = true;
      if (el('cemClientName')) el('cemClientName').value = name;
      cemUpdate(); await new Promise((r) => setTimeout(r, 150));
      return _cemTotal;
    };
    window.__ricFill = function () {
      el('ricStreet').value = '100 Example Way'; el('ricCity').value = 'SeaTac'; el('ricZip').value = '98188';
      el('ricContractDate').value = '2026-11-28';
    };
  });

  console.log('\nRIC (' + who + ', ' + form + ') 1. Imported for family A, generated for family B without a fresh Import');
  const ricFamB = (answer) => page.evaluate(async (answer) => {
    const quoteA = await __cem('Alma Arden', 0);
    show('ric-contract', null); ricClearAll(); ricImportFromQuote(); __ricFill();
    const first = await __gen(generateRICFromTab, true);
    const quoteB = await __cem('Bruno Bexley', 3);
    show('ric-contract', null);
    el('ricName').value = 'Bruno Bexley';          // B's name typed over A's; no Import
    el('ricBenefit').value = 'Bruno Bexley Kept';
    el('ricNiche').checked = true;                 // a property-type box set by hand stays set
    const r = await __gen(generateRICFromTab, answer);
    return Object.assign(r, { quoteA, quoteB, firstAsked: first.asked, firstTotal: first.vals['f:TotalCP'],
      total: r.vals['f:TotalCP'], names: [el('ricName').value, el('ricBenefit').value].join('|'), niche: el('ricNiche').checked,
      snapClient: (window._ricPricing || {}).clientName, snapTotal: (window._ricPricing || {}).total });
  }, answer);
  const yes = await ricFamB(true);
  ok('the first RIC (A\'s own quote) was made without a question', yes.firstAsked === '' && same(money(yes.firstTotal), yes.quoteA),
    { asked: yes.firstAsked, total: yes.firstTotal, quoteA: yes.quoteA });
  ok('it asks before using pricing imported for someone else, naming both', /Alma Arden/.test(yes.asked) && /Bruno Bexley/.test(yes.asked), yes.asked);
  ok('answering OK builds it from family B\'s quote', yes.made && same(money(yes.total), yes.quoteB) && !same(yes.quoteA, yes.quoteB),
    { total: yes.total, quoteA: yes.quoteA, quoteB: yes.quoteB });
  ok('and keeps the names and boxes set on the RIC tab', yes.names === 'Bruno Bexley|Bruno Bexley Kept' && yes.niche === true, [yes.names, yes.niche]);
  ok('the snapshot now belongs to family B', yes.snapClient === 'Bruno Bexley' && same(yes.snapTotal, yes.quoteB), [yes.snapClient, yes.snapTotal]);
  ok('only one question was asked', yes.asked.split('\n---\n').length === 1, yes.asked);
  const no = await ricFamB(false);
  ok('answering Cancel makes no contract at all', no.made === false && /Alma Arden/.test(no.asked), no);

  console.log('\nRIC (' + who + ') 2. A saved RIC loaded with someone else typed over it');
  const ricLoad = (purchaser, co, answer) => page.evaluate(async ([purchaser, co, answer]) => {
    const quote = await __cem('Lee First', 1);
    show('ric-contract', null); ricClearAll(); ricImportFromQuote(); __ricFill();
    const rec = { id: 990000002, label: 'Lee First (test, in memory)', total: _ricPricing.total, state: captureRicState(), date: 'Nov 28, 2026' };
    _ricSavedContracts.push(rec);
    try {
      ricClearAll();
      await __cem('Somebody Else', 2);    // the open cemetery quote is another family's
      loadSavedRicContract(rec.id);
      if (purchaser) el('ricName').value = purchaser;
      if (co) el('ricCoPurchaser').value = co;
      const r = await __gen(generateRICFromTab, answer);
      return Object.assign(r, { quote, total: r.vals['f:TotalCP'] });
    } finally { _ricSavedContracts.splice(_ricSavedContracts.indexOf(rec), 1); }
  }, [purchaser, co, answer]);
  const l1 = await ricLoad(null, null, true);
  ok('loaded as saved, the open quote being another family\'s does not matter: no question, saved pricing used',
    l1.asked === '' && l1.made && same(money(l1.total), l1.quote), { asked: l1.asked, total: l1.total, quote: l1.quote });
  const l2 = await ricLoad('Pat Second', null, false);
  ok('another surname typed over a loaded RIC: it asks, naming both', /Lee First/.test(l2.asked) && /Pat Second/.test(l2.asked), l2.asked);
  ok('answering Cancel makes no contract', l2.made === false, l2.made);
  const l3 = await ricLoad('Pat Second', null, true);
  ok('answering OK generates anyway, on the saved pricing', l3.made && same(money(l3.total), l3.quote), { total: l3.total, quote: l3.quote });
  const l4 = await ricLoad('Pat Second', 'Lee First', true);
  ok('the co-purchaser is the quote\'s client: no question', l4.asked === '' && l4.made, l4.asked);

  ok('RIC (' + who + '): no page errors or unexpected dialogs', errs.length === 0, errs);
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
