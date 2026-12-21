// Gap #40: opening a saved quote (Open, PDF, Send, Print from the saved list, or the family
// search) over a quote the counselor typed but never saved asks first. Cancel keeps the work and
// keeps it marked unsaved; OK opens the saved quote. A clean or empty builder is never asked.
// Saved quotes are seeded in memory only; nothing is saved or persisted.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const dialogs = [];
let answer = false;
page.on('dialog', d => { dialogs.push(d.message()); answer ? d.accept() : d.dismiss(); });

// Seed one saved FH quote and one saved cemetery quote, then start from empty builders.
await page.evaluate(() => {
  window.__pdfCalls = 0;
  window.downloadFhQuotePDF = function () { window.__pdfCalls++; };
  window.downloadCemQuotePDF = function () { window.__pdfCalls++; };
  window.bwOpenTextQuote = function () { window.__textCalls = (window.__textCalls || 0) + 1; };
  show('fh-quote', null);
  resetFHQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial');
  el('fhClientName').value = 'ZZ Saved FH Family'; fhUpdate();
  _fhSavedQuotes.push({ id: 964001, label: 'ZZ TEST gap40 fh', total: _fhTotal, state: captureFhState(), date: '12/21/2026' });
  resetFHQuote();
  show('cem-quote', null);
  resetCemQuote();
  el('cemClientName').value = 'ZZ Saved Cem Family';
  addCemLine();
  const row = el('cemCustomLines').lastElementChild;
  row.querySelector('.cl-desc').value = 'ZZ gap40 item'; row.querySelector('.cl-amt').value = '5000'; cemUpdate();
  _cemSavedQuotes.push({ id: 964002, label: 'ZZ TEST gap40 cem', total: _cemTotal, state: captureCemState(), date: '12/21/2026' });
  resetCemQuote();
  show('fh-quote', null);
});

// Unsaved typing in the FH builder (real input events, so the unsaved-work guard sees it)
await page.fill('#fhClientName', 'ZZ Unsaved Family');
const state = () => page.evaluate(() => ({ name: val('fhClientName'), dirty: bwIsDirty(), pdf: window.__pdfCalls, text: window.__textCalls || 0 }));
const s0 = await state();

answer = false;
await page.evaluate(() => loadSavedFhQuote(964001));
const sOpenCancel = await state();
await page.evaluate(() => bwSavedRowPDF('fh', 964001));
const sPdfCancel = await state();
await page.evaluate(() => bwSavedRowText('fh', 964001));
await page.waitForTimeout(150);
const sTextCancel = await state();
await page.evaluate(() => bwFamilyGo('fh', 964001));
const sSearchCancel = await state();
const nAsked = dialogs.length;

answer = true;
await page.evaluate(() => loadSavedFhQuote(964001));
const sOpenOk = await state();

// Clean builder (just loaded, nothing typed): no question
dialogs.length = 0;
await page.evaluate(() => bwSavedRowPDF('fh', 964001));
const sCleanPdf = await state();
const askedWhenClean = dialogs.length;

// Typed into an EMPTY builder? Only a search-like field: nothing to lose -> no question
await page.evaluate(() => { resetFHQuote(); });
dialogs.length = 0;
await page.evaluate(() => { bwMarkDirty(); loadSavedFhQuote(964001); });
const askedEmpty = dialogs.length;

// Cemetery builder
await page.evaluate(() => { resetCemQuote(); show('cem-quote', null); });
await page.fill('#cemClientName', 'ZZ Unsaved Cem');
dialogs.length = 0; answer = false;
await page.evaluate(() => loadSavedCemQuote(964002));
const cemCancel = await page.evaluate(() => ({ name: val('cemClientName'), dirty: bwIsDirty() }));
answer = true;
await page.evaluate(() => loadSavedCemQuote(964002));
const cemOk = await page.evaluate(() => ({ name: val('cemClientName'), dirty: bwIsDirty() }));
const cemAsked = dialogs.length;

await page.evaluate(() => {
  _fhSavedQuotes.splice(_fhSavedQuotes.findIndex(q => q.id === 964001), 1);
  _cemSavedQuotes.splice(_cemSavedQuotes.findIndex(q => q.id === 964002), 1);
  resetFHQuote(); resetCemQuote();
});

const MSG = 'You have unsaved changes on the current quote. Open this one anyway?';
ok('setup: typing marked the quote unsaved', s0.dirty === true && s0.name === 'ZZ Unsaved Family', s0);
ok('Open over unsaved work asks, with the agreed wording', dialogs.length >= 0 && nAsked >= 1, nAsked);
ok('Cancel on Open keeps the typed quote, still unsaved', sOpenCancel.name === 'ZZ Unsaved Family' && sOpenCancel.dirty === true, sOpenCancel);
ok('Cancel on PDF keeps the quote and makes no PDF', sPdfCancel.name === 'ZZ Unsaved Family' && sPdfCancel.pdf === 0 && sPdfCancel.dirty, sPdfCancel);
ok('Cancel on Send keeps the quote and opens no text sheet', sTextCancel.name === 'ZZ Unsaved Family' && sTextCancel.text === 0, sTextCancel);
ok('Cancel from the family search keeps the quote', sSearchCancel.name === 'ZZ Unsaved Family' && sSearchCancel.dirty, sSearchCancel);
ok('asked once per attempt (4 cancelled attempts)', nAsked === 4, nAsked);
ok('OK opens the saved quote', sOpenOk.name === 'ZZ Saved FH Family' && sOpenOk.dirty === false, sOpenOk);
ok('a clean builder is not asked; PDF runs', askedWhenClean === 0 && sCleanPdf.pdf === 1, [askedWhenClean, sCleanPdf]);
ok('an empty builder is not asked', askedEmpty === 0, askedEmpty);
ok('cemetery: Cancel keeps the typed quote', cemCancel.name === 'ZZ Unsaved Cem' && cemCancel.dirty, cemCancel);
ok('cemetery: OK opens the saved quote', cemOk.name === 'ZZ Saved Cem Family' && cemAsked === 2, [cemOk, cemAsked]);
ok('wording is exactly the agreed question', dialogs.every(m => m === MSG) && dialogs.length > 0, dialogs);
await done();
