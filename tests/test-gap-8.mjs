// Gap #8 (live app "pays for both" note): a plan's Urn Allowance still charged next to an urn
// picked from the list = the family pays for both ($325 extra). A staff-only note says so, with a
// click that takes the allowance off; the package savings stay, and the urn allowance floor
// (gap #17) keeps the plan at its posted price when the urn is cheaper. Never on family outputs.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const note = () => { const n = el('fhPlanStaffNote'); return n && n.style.display !== 'none' ? n.innerText : ''; };
  const allowRows = () => [...el('fhPlanItems').querySelectorAll('.plan-item-row')]
    .filter(rw => /urn allowance/i.test(rw.querySelector('.pi-label').value)).length;
  const disc = () => _fhLines.filter(l => l.isDiscount).reduce((s, l) => s + l.amount, 0);
  show('fh-quote', null);
  resetFHQuote();
  el('fhCremPlan').value = '4995'; fhPlanChange('crem'); fhUpdate();
  out.posted = _fhTotal; out.postedDisc = disc();
  out.noteNoUrn = note();

  // $105 keepsake added, allowance still on: both charged, note shown
  fhUrns = [{ name: 'ZZ keepsake', price: 105, qty: 1 }]; fhUrnRender(); fhUpdate();
  out.both = { total: _fhTotal, note: note(), allow: allowRows() };
  out.printed = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;
  out.combinedNote = (() => { pullFuneral && pullFuneral(); return (el('combFhBreakdown') || {}).innerText || ''; })();
  show('fh-quote', null);

  // Click the note: the allowance comes off, savings stay, floor keeps the posted price
  const link = el('fhPlanStaffNote').querySelector('a.fh-note-act');
  out.hasLink = !!link;
  if (link) link.click();
  out.after = { total: _fhTotal, note: note(), allow: allowRows(), disc: disc(),
                bal: _fhLines.filter(l => /urn allowance balance/i.test(l.label)).map(l => l.amount) };

  // $500 urn with the allowance on -> note; click -> family pays the urn only (overage, not both)
  resetFHQuote(); el('fhCremPlan').value = '4995'; fhPlanChange('crem');
  fhUrns = [{ name: 'ZZ bronze', price: 500, qty: 1 }]; fhUrnRender(); fhUpdate();
  out.dearNote = note();
  fhUrnAllowanceOff();
  out.dear = { total: _fhTotal, note: note() };
  resetFHQuote();
  return out;
});

const c = n => Math.round(n * 100);
ok('no urn on the quote: no note', r.noteNoUrn === '', r.noteNoUrn);
ok('allowance + urn: staff note "the family pays for both"', /Urn Allowance \(\$325\.00\) is still on the package, and an urn is on the quote too, so the family pays for both/.test(r.both.note), r.both.note);
ok('note says the savings stay and the full allowance is still paid', /package savings stay/.test(r.both.note) && /full \$325\.00 allowance/.test(r.both.note), r.both.note);
ok('nothing is removed on its own (FSD decides)', r.both.allow === 1 && c(r.both.total - r.posted) === c(105 * 1.104), [r.both.allow, r.both.total - r.posted]);
ok('note is not on the printed family quote', !/pays for both|Take the allowance off/i.test(r.printed));
ok('note is not in the Combined tab funeral home lines', !/pays for both/i.test(r.combinedNote));
ok('the note has a "Take the allowance off" link', r.hasLink);
ok('after the click: allowance row gone, note gone', r.after.allow === 0 && r.after.note === '', r.after);
ok('after the click: savings stay', c(r.after.disc) === c(r.postedDisc), [r.after.disc, r.postedDisc]);
ok('after the click: $220 balance keeps the plan at its posted price (no $325 extra)', r.after.bal.length === 1 && c(r.after.bal[0]) === 22000 && c(r.after.total) === c(r.posted), r.after);
ok('$500 urn: note shown', /pays for both/.test(r.dearNote) && !/full \$325\.00 allowance/.test(r.dearNote), r.dearNote);
ok('$500 urn after the click: only the $175 overage (+tax) over the plan', c(r.dear.total - r.posted) === c(175 * 1.104) && r.dear.note === '', [r.dear.total - r.posted]);
await done();
