// Gap #24 (app r95m fx95d Q2): a plan item ticked again from the cards (e.g. Basic Services, already
// in the package) is charged twice. The app's rule: a staff-only note "Already in the plan: ... so
// the family pays twice. Remove the extra line unless that is what they want." Here the note also
// has a one-click "Take the extra line off". Never on the family quote. A swap (plan row taken
// off, card ticked instead) is not a duplicate.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const note = () => { const n = el('fhPlanStaffNote'); return n && n.style.display !== 'none' ? n.innerText : ''; };
  const row = rx => [...el('fhPlanItems').querySelectorAll('.plan-item-row')].find(rw => rx.test(rw.querySelector('.pi-label').value));
  show('fh-quote', null);
  resetFHQuote();
  el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  out.posted = _fhTotal; out.note0 = note();

  el('fhBasicSvc').checked = true; fhUpdate();
  out.basic = { note: note(), total: _fhTotal };
  out.printed = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;
  el('fhEmbalming').checked = true; fhUpdate();
  out.two = note();
  const link = el('fhPlanStaffNote').querySelector('a.fh-note-act:last-of-type');
  [...el('fhPlanStaffNote').querySelectorAll('a.fh-note-act')].find(a => /extra line/.test(a.textContent)).click();
  out.after = { note: note(), total: _fhTotal, basic: el('fhBasicSvc').checked, emb: el('fhEmbalming').checked };

  // Swap: take the plan's Use of Hearse row off and tick the Hearse card -> not a duplicate
  row(/^Use of Hearse/).remove(); el('fhHearse').checked = true; fhUpdate();
  out.swap = note();
  // Hearse ticked while the plan row is still there -> duplicate
  resetFHQuote(); el('fhBurialPlan').value = '7220'; fhPlanChange('burial');
  el('fhHearse').checked = true; fhUpdate();
  out.hearse = note();
  // Cremation & Processing again on a cremation plan
  resetFHQuote(); el('fhCremPlan').value = '4995'; fhPlanChange('crem');
  el('fhCremProcessing').checked = true; fhUpdate();
  out.crem = note();
  // No plan: ticking cards is never a duplicate
  resetFHQuote(); el('fhBasicSvc').checked = true; fhUpdate();
  out.noPlan = note();
  resetFHQuote();
  return out;
});

const c = n => Math.round(n * 100);
ok('plan alone: no note', r.note0 === '');
ok('Basic Services ticked again: "Already in the plan" staff note', /Already in the plan: Basic Services of Funeral Director & Staff\. It is also added from the list, so the family pays twice/.test(r.basic.note), r.basic.note);
ok('the FSD decides: still on the quote until removed (app rule)', c(r.basic.total - r.posted) === 242500, r.basic.total - r.posted);
ok('note not on the printed family quote', !/Already in the plan|pays twice/i.test(r.printed));
ok('two at once: both named, "They are"', /Basic Services.*Embalming\. They are also added/.test(r.two), r.two);
ok('"Take the extra lines off" unticks both cards: back to the plan price, note gone', !r.after.basic && !r.after.emb && c(r.after.total) === c(r.posted) && r.after.note === '', r.after);
ok('swap (plan row off, card on) is not a duplicate', r.swap === '', r.swap);
ok('Use of Hearse ticked while in the plan: noted', /Already in the plan: Use of Hearse/.test(r.hearse), r.hearse);
ok('Cremation & Processing ticked again on a cremation plan: noted', /Already in the plan: Cremation & Processing/.test(r.crem), r.crem);
ok('no plan: never a duplicate note', r.noPlan === '');
await done();
