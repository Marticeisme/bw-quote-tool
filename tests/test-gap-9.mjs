// Gap #9 (app 1.0.0.40): an at-need funeral home quote is for one person. People is locked at 1
// (a higher number is set back with a staff note), so People 2 no longer doubles the quote.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const setType = an => { el(an ? 'fhTypeAN' : 'fhTypePN').checked = true; fhQuoteTypeChange(); };
  const note = () => { const n = el('fhPplAtNeedNote'); return n && n.style.display !== 'none' ? n.textContent : ''; };
  show('fh-quote', null);
  resetFHQuote();
  setType(false);
  el('fhBasicSvc').checked = true; el('fhTransfer').checked = true; el('fhCremProcessing').checked = true;
  fhUpdate();
  out.pn1 = _fhTotal;
  el('fhPersonQty').value = '2'; fhUpdate();
  out.pn2 = _fhTotal;

  setType(true);                      // People 2 -> at need
  out.an = { ppl: el('fhPersonQty').value, disabled: el('fhPersonQty').disabled, note: note(), total: _fhTotal };
  // Even if the box is forced to 2 somehow, the quote figures one person
  el('fhPersonQty').value = '3'; fhUpdate();
  out.anForced = _fhTotal;
  el('fhPersonQty').value = '1'; fhUpdate();
  out.an1 = _fhTotal;

  setType(false);
  out.pnAgain = { disabled: el('fhPersonQty').disabled, note: note() };

  // A saved at-need quote that says People 2 reopens as one person
  setType(true);
  const st = captureFhState();
  st.fields.fhPersonQty = '2';
  resetFHQuote(); setType(false);
  _bwRestoreFhState(st); fhUpdate();
  out.restored = { ppl: el('fhPersonQty').value, disabled: el('fhPersonQty').disabled, total: _fhTotal };

  setType(false); resetFHQuote();
  return out;
});

ok('setup: pre-need People 2 doubles the per-person lines', Math.abs(r.pn2 - 2 * r.pn1) < 0.01, [r.pn1, r.pn2]);
ok('switching to at-need sets People back to 1 and locks it', r.an.ppl === '1' && r.an.disabled === true, r.an);
ok('staff note says why (was 2, now 1)', /one person/i.test(r.an.note) && /2/.test(r.an.note), r.an.note);
ok('at-need total is the one-person total', Math.abs(r.an.total - r.an1) < 0.01 && r.an1 < r.pn2, r.an);
ok('at need, a forced People 3 still figures one person', Math.abs(r.anForced - r.an1) < 0.01, [r.anForced, r.an1]);
ok('back to pre-need: People unlocked, note hidden', r.pnAgain.disabled === false && r.pnAgain.note === '', r.pnAgain);
ok('a saved at-need quote with People 2 reopens as one person', r.restored.ppl === '1' && r.restored.disabled && Math.abs(r.restored.total - r.an1) < 0.01, r.restored);
await done();
