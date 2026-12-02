// At-need payment note (Martice 2026-11-29, approved word for word: "Yes add and push live").
//
// On AT-NEED family prints only (cemetery, funeral home, combined; once on combined):
//   - a "Paying for these arrangements" section carrying the approved text, exactly once;
//   - "A note" drops "nothing here requires a decision today" and never says the payment
//     details follow on the next page;
//   - the funeral home print is titled "Funeral Home At-Need Quote", like the cemetery's.
// Pre-need prints are unchanged. Both renderers are checked: the Print page (_fqRenderHTML)
// and the Download PDF / packet artifact (_fqBuildPDFBytes, text captured as it is drawn).
//
// Fake Firebase only. Production is never contacted. Nothing here saves or persists: the
// print functions are driven with bwStampExport, logQuoteHistory and _fqPrint stubbed out.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

// The approved text, typed here independently of index.html so a drift in either fails.
const TEXT = "We know this is a hard time, and we want everything to go smoothly for your family. If you decide to move forward with these arrangements, full payment is due before the first scheduled service, such as a viewing, funeral, graveside service or interment, with enough time for it to clear: at least 5 banking days before for a check, 3 business days before for a card, or 2 business days before for a cashier's check or cash. We aren't able to offer payment plans at the time of need. Items we order for you from others, like death certificates, clergy, flowers and limousines, are paid for before we order them.";
const KICK = 'Paying for these arrangements';
const count = (hay, needle) => hay.split(needle).length - 1;

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);

ok('index.html carries the approved text exactly', await page.evaluate(t => _FQ_ATNEED_PAY_TEXT === t, TEXT));

const r = await page.evaluate(async () => {
  // Never write: the print buttons stamp the module and log history; stub both, and capture
  // the model _fqPrint would open instead of opening a window.
  window.bwStampExport = function(){}; window.logQuoteHistory = function(){};
  let captured = null; window._fqPrint = function(m){ captured = m; };

  const FHL = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
               { label: 'Transfer of Deceased to Funeral Home', amount: 715, taxable: false },
               { label: 'Casket: Scorpio White/Gold', amount: 1695, taxable: true }];
  const setCem = an => { document.getElementById(an ? 'cemTypeAN' : 'cemTypePN').checked = true; cemQuoteTypeChange(); };
  // fhQuoteTypeChange() rebuilds _fhLines from the empty FH builder, so the lines go back after.
  const setFh = an => { document.getElementById(an ? 'fhTypeAN' : 'fhTypePN').checked = true; fhQuoteTypeChange();
                        _fhLines = FHL.slice(); _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', ''); };
  // One need type per combined quote (Martice 2026-12-02): both switches set before either side
  // recomputes, as the real switch (bwNeedToggle) does.
  const setBoth = an => { document.getElementById(an ? 'cemTypeAN' : 'cemTypePN').checked = true;
                          document.getElementById(an ? 'fhTypeAN' : 'fhTypePN').checked = true;
                          cemQuoteTypeChange(); setFh(an); };

  show('cem-quote', null);
  const g = document.getElementById('qGarden');
  g.value = [...g.options].find(o => o.value.split('|')[0] === '18').value;
  document.getElementById('qBurialArrange').checked = true;
  document.getElementById('fhInsAge').value = '75'; document.getElementById('fhInsDown').value = '0';

  const htmlText = m => { const d = new DOMParser().parseFromString(_fqRenderHTML(m), 'text/html');
                          return d.body.textContent.replace(/\s+/g, ' '); };
  const pdfText = async m => {
    const orig = PDFLib.PDFPage.prototype.drawText, seen = [];
    PDFLib.PDFPage.prototype.drawText = function(t, o){ seen.push(String(t)); return orig.call(this, t, o); };
    let pages = 0;
    try { const bytes = await _fqBuildPDFBytes(m); pages = (await PDFLib.PDFDocument.load(bytes)).getPageCount(); }
    finally { PDFLib.PDFPage.prototype.drawText = orig; }
    // Lines are drawn one at a time (and kickers one letter at a time): join both ways.
    return { lines: seen.join(' '), letters: seen.join(''), pages };
  };
  const look = async (m) => ({ title: m.typeLabel, atNeed: m.atNeed, page2: !!m.hasPage2,
                               html: htmlText(m), pdf: await pdfText(m) });
  const syncAll = () => { cemUpdate(); _syncCombinedCemetery(); _syncCombinedFuneral(); };

  const out = {};
  setBoth(true); syncAll();
  out.cemAn = await look(bwCemQuoteModel()); out.fhAn = await look(bwFhQuoteModel()); out.combAn = await look(bwCombQuoteModel());
  printCemQuote();  out.printCemAn  = { title: captured.typeLabel, atNeed: captured.atNeed };
  printFhQuote();   out.printFhAn   = { title: captured.typeLabel, atNeed: captured.atNeed };
  printCombQuote(); out.printCombAn = { atNeed: captured.atNeed, html: htmlText(captured) };

  setBoth(false); syncAll();
  out.cemPre = await look(bwCemQuoteModel()); out.fhPre = await look(bwFhQuoteModel()); out.combPre = await look(bwCombQuoteModel());
  printCemQuote();  out.printCemPre  = { title: captured.typeLabel, atNeed: captured.atNeed };
  printFhQuote();   out.printFhPre   = { title: captured.typeLabel, atNeed: captured.atNeed };

  // An old mixed pair (one side's saved quote at-need, the other's pre-need) opens at-need: the
  // combined quote is one need type and prints exactly like the all-at-need case.
  setCem(true); setFh(false); syncAll(); out.combCemOnly = await look(bwCombQuoteModel());
  out.combCemOnly.sw = [document.getElementById('cemTypeAN').checked, document.getElementById('fhTypeAN').checked];
  setBoth(false); syncAll();
  setFh(true); syncAll(); out.combFhOnly = await look(bwCombQuoteModel());
  out.combFhOnly.sw = [document.getElementById('cemTypeAN').checked, document.getElementById('fhTypeAN').checked];
  setBoth(false);
  return out;
});

const OLD_DECISION = 'nothing here requires a decision today';
const OLD_NEXT = 'follows on the next page';
// Martice 2026-11-30: the note calls itself a price quote; never 'an estimate prepared for your planning'.
const NOTE_AN = 'This is a price quote, not a contract. Prices are valid for 30 days';
const NOTE_PN = 'This is a price quote, not a contract, and nothing here requires a decision today.';
const OLD_PLANNING = 'prepared for your planning';
for (const [key, name, title] of [['cemAn', 'cemetery', 'Cemetery At-Need Quote'], ['fhAn', 'funeral home', 'Funeral Home At-Need Quote'], ['combAn', 'combined', null]]) {
  const q = r[key];
  console.log('\nAt-need ' + name);
  ok(name + ' at-need: model is at-need, no payment page', q.atNeed === true && q.page2 === false, { atNeed: q.atNeed, page2: q.page2 });
  if (title) ok(name + ' at-need: titled "' + title + '"', q.title === title, q.title);
  ok(name + ' at-need print: the approved text exactly once', count(q.html, TEXT) === 1, count(q.html, TEXT));
  ok(name + ' at-need print: the "' + KICK + '" label once', count(q.html, KICK) === 1, count(q.html, KICK));
  ok(name + ' at-need print: no "' + OLD_DECISION + '"', !q.html.includes(OLD_DECISION));
  ok(name + ' at-need print: no "payment details follow on the next page" line', !q.html.includes(OLD_NEXT) && !/next page/i.test(q.html));
  ok(name + ' at-need print: "A note" keeps its calm at-need wording', /A note.*not a contract\. Prices are valid for 30 days/.test(q.html));
  ok(name + ' at-need PDF: the approved text exactly once', count(q.pdf.lines, TEXT) === 1, count(q.pdf.lines, TEXT));
  ok(name + ' at-need PDF: the label once', count(q.pdf.letters, KICK.toUpperCase()) === 1);
  ok(name + ' at-need PDF: no "' + OLD_DECISION + '", no next-page line', !q.pdf.lines.includes(OLD_DECISION) && !/next page/i.test(q.pdf.lines));
  ok(name + ' at-need PDF: one page', q.pdf.pages === 1, q.pdf.pages);
  ok(name + ' at-need: "A note" says it is a price quote (print + PDF), never "planning"', q.html.includes(NOTE_AN) && q.pdf.lines.includes('price quote, not a contract.') && !/planning/i.test(q.html) && !/planning/i.test(q.pdf.lines));
}
console.log('\nPrint buttons');
ok('Print cemetery at-need: at-need model and title', r.printCemAn.atNeed === true && r.printCemAn.title === 'Cemetery At-Need Quote', r.printCemAn);
ok('Print funeral home at-need: at-need model, "Funeral Home At-Need Quote"', r.printFhAn.atNeed === true && r.printFhAn.title === 'Funeral Home At-Need Quote', r.printFhAn);
ok('Print combined at-need: the approved text exactly once', r.printCombAn.atNeed === true && count(r.printCombAn.html, TEXT) === 1, count(r.printCombAn.html, TEXT));
ok('Print cemetery pre-need: unchanged title, not at-need', r.printCemPre.atNeed === false && r.printCemPre.title === 'Cemetery Quote', r.printCemPre);
ok('Print funeral home pre-need: "Funeral Home Quote", not at-need', r.printFhPre.atNeed === false && r.printFhPre.title === 'Funeral Home Quote', r.printFhPre);

for (const [key, name] of [['cemPre', 'cemetery'], ['fhPre', 'funeral home'], ['combPre', 'combined']]) {
  const q = r[key];
  console.log('\nPre-need ' + name);
  ok(name + ' pre-need print: no at-need payment note', count(q.html, TEXT) === 0 && !q.html.includes(KICK) && count(q.pdf.lines, TEXT) === 0, { html: count(q.html, TEXT), pdf: count(q.pdf.lines, TEXT) });
  ok(name + ' pre-need: "A note" says it is a price quote (print + PDF), never "' + OLD_PLANNING + '"', q.html.includes(NOTE_PN) && q.pdf.lines.includes('price quote, not a contract,') && !q.html.includes(OLD_PLANNING) && !q.pdf.lines.includes(OLD_PLANNING));
  ok(name + ' pre-need print: "A note" unchanged (decision-today line + next-page line)', q.html.includes(OLD_DECISION) && q.html.includes('A summary of payment options follows on the next page.') && q.page2 === true, { page2: q.page2 });
}
ok('pre-need funeral home title unchanged', r.fhPre.title === 'Funeral Home Quote', r.fhPre.title);
console.log('\nCombined, an old mixed pair (one need type, Martice 2026-12-02)');
for (const [key, name] of [['combCemOnly', 'cemetery at-need, FH pre-need'], ['combFhOnly', 'FH at-need, cemetery pre-need']]) {
  const q = r[key];
  // Supersedes the 2026-12-01 one-side-at-need page: the pair opens at-need on both sides and
  // prints exactly like the all-at-need combined quote (one page, approved note once, no next page).
  ok('combined ' + name + ': opens at-need on both sides', q.sw[0] === true && q.sw[1] === true, q.sw);
  ok('combined ' + name + ': prints like all at-need (approved note once, print + PDF, one page, no next-page line)', q.atNeed === true && q.page2 === false && count(q.html, TEXT) === 1 && count(q.pdf.lines, TEXT) === 1 && q.pdf.pages === 1 && !q.html.includes(OLD_NEXT) && !q.html.includes(OLD_DECISION), { atNeed: q.atNeed, page2: q.page2, html: count(q.html, TEXT), pdf: count(q.pdf.lines, TEXT) });
}

// The longer FH at-need title ran off the masthead and widened the printed sheet; the print
// fit pass now shrinks an overflowing title to fit.
console.log('\nMasthead title fits');
const fit = await page.evaluate(async () => {
  document.getElementById('fhTypeAN').checked = true; fhQuoteTypeChange();
  _fhLines = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false }];
  _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', '');
  const m = bwFhQuoteModel();
  const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:1200px;visibility:hidden;';
  document.body.appendChild(fr);
  const d = fr.contentDocument; d.open(); d.write(_fqRenderHTML(m)); d.close();
  if (d.fonts && d.fonts.ready) await d.fonts.ready;
  await new Promise(res => setTimeout(res, 300));
  const t = d.querySelector('.mast-t'), mast = d.querySelector('.mast');
  const before = { sw: t.scrollWidth, cw: t.clientWidth };
  _fqFitForPrint(d);
  const out = { title: t.textContent, before, sw: t.scrollWidth, cw: t.clientWidth, mastSW: mast.scrollWidth, mastCW: mast.clientWidth };
  fr.remove();
  document.getElementById('fhTypePN').checked = true; fhQuoteTypeChange();
  return out;
});
ok('FH at-need print: "Funeral Home At-Need Quote" fits the masthead after the fit pass', fit.title === 'Funeral Home At-Need Quote' && fit.sw <= fit.cw + 1 && fit.mastSW <= fit.mastCW + 1, fit);

ok('no page errors', errs.length === 0, errs);
await ctx.close();
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
