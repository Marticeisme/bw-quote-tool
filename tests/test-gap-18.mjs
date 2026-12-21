// Gap #18 (Martice 12/18; chapel service = 12/20 ruling, confirmed 12/21): the $425 secondary
// graveside is right only with a chapel service on the quote. Chapel service = price rows 10
// (fhSvcFuneral, Funeral / Memorial / Reception Mon-Thu $965) and 13 (fhSvcCeremony, Ceremony within
// 30 mi $965), and package items 7 / 27 (the "Funeral Ceremony / Use of Facilities" row of the two
// Viewing & Funeral plans). NOT row 14 Limited Memorial Service, NOT package item 35 "Use of
// Facilities for Memorial Service", NOT receptions, NOT Chapel Rental. Without one: a staff-only
// warning (app fx95j wording); the quote itself is unchanged (no block, no swap, savings as today).
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const warn = () => { const n = el('fhGravesideSecNote'); return n && n.style.display !== 'none' ? n.innerText : ''; };
  const tick = (id, on) => { el(id).checked = on; fhUpdate(); };
  const row = rx => [...el('fhPlanItems').querySelectorAll('.plan-item-row')].find(rw => rx.test(rw.querySelector('.pi-label').value));
  show('fh-quote', null);

  // Graveside Service Plan: swap the $655 graveside for the $425 secondary, no chapel service
  resetFHQuote();
  el('fhBurialPlan').value = '4900'; fhPlanChange('burial'); fhUpdate();
  out.plain = { warn: warn(), total: _fhTotal };
  row(/^Graveside Service \(within/).remove();
  tick('fhSvcGravesideSec', true);
  out.swap = { warn: warn(), total: _fhTotal, disc: _fhLines.filter(l => l.isDiscount).reduce((s, l) => s + l.amount, 0) };
  out.printed = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;
  // Not chapel services: Limited Memorial (row 14), a reception, Chapel Rental
  tick('fhSvcMemorial', true); out.limited = warn(); tick('fhSvcMemorial', false);
  el('fhReception').selectedIndex = 1; fhUpdate(); out.reception = warn(); el('fhReception').value = ''; fhUpdate();
  tick('fhSvcChapel', true); out.chapelRental = warn(); tick('fhSvcChapel', false);
  // Chapel services: row 10, row 13
  tick('fhSvcFuneral', true); out.row10 = warn(); out.row10Total = _fhTotal; tick('fhSvcFuneral', false);
  tick('fhSvcCeremony', true); out.row13 = warn(); tick('fhSvcCeremony', false);
  // A regular graveside back on the quote also clears it
  tick('fhSvcGraveside', true); out.regular = warn(); tick('fhSvcGraveside', false);
  out.back = warn();

  // V&F Plan (Burial): its own secondary graveside (pkg item 6) follows its Funeral Ceremony row (pkg 7)
  resetFHQuote(); el('fhBurialPlan').value = '7220'; fhPlanChange('burial'); fhUpdate();
  out.vf = warn();
  row(/^Funeral Ceremony/).remove(); fhUpdate();
  out.vfNoCeremony = warn();

  // Memorial Service Cremation Plan's "Use of Facilities for Memorial Service" (pkg 35) is not one
  resetFHQuote(); el('fhCremPlan').value = '4995'; fhPlanChange('crem'); tick('fhSvcGravesideSec', true);
  out.pkg35 = warn();
  // V&F Plan (Cremation)'s Funeral Ceremony row (pkg 27) is one
  resetFHQuote(); el('fhCremPlan').value = '6725'; fhPlanChange('crem'); tick('fhSvcGravesideSec', true);
  out.pkg27 = warn();

  // No plan at all: secondary graveside alone warns; with a funeral it doesn't
  resetFHQuote(); tick('fhSvcGravesideSec', true); out.noPlan = warn();
  tick('fhSvcFuneral', true); out.noPlanFuneral = warn();
  resetFHQuote(); out.reset = warn();
  return out;
});

const W = /Secondary graveside is only for a graveside after a chapel service\. Without a chapel service, use the \$655 graveside\./;
ok('graveside plan as posted: no warning', r.plain.warn === '');
ok('graveside swapped for the $425 secondary with no chapel service: staff warning (app wording)', W.test(r.swap.warn), r.swap.warn);
ok('quote unchanged: plan savings kept, nothing blocked or swapped', r.swap.disc < 0 && Math.abs(r.plain.total - 230 - r.swap.total) < 0.005, [r.plain.total, r.swap.total, r.swap.disc]);
ok('warning not on the printed family quote', !/chapel service/i.test(r.printed));
ok('Limited Memorial Service (row 14) is not a chapel service', W.test(r.limited));
ok('a reception is not a chapel service', W.test(r.reception));
ok('Chapel Rental is not a chapel service', W.test(r.chapelRental));
ok('Funeral / Memorial / Reception Mon-Thu (row 10) clears it', r.row10 === '');
ok('Ceremony within 30 mi (row 13) clears it', r.row13 === '');
ok('a regular graveside on the quote clears it', r.regular === '');
ok('taking those off brings it back', W.test(r.back));
ok('V&F Plan (Burial) as posted: no warning (its Funeral Ceremony row, pkg item 7)', r.vf === '');
ok('V&F Plan (Burial) with its Funeral Ceremony row taken off: warning', W.test(r.vfNoCeremony), r.vfNoCeremony);
ok('Use of Facilities for Memorial Service (pkg item 35) is not a chapel service', W.test(r.pkg35), r.pkg35);
ok('V&F Plan (Cremation) Funeral Ceremony row (pkg item 27) is one', r.pkg27 === '', r.pkg27);
ok('no plan: secondary graveside alone warns', W.test(r.noPlan));
ok('no plan: with a funeral, no warning', r.noPlanFuneral === '');
ok('reset clears it', r.reset === '');
await done();
