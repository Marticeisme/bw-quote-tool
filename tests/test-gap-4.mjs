// Gap list #4 (12/21): Family 45-Day Certificate.
//   - private estates (Family Estates, Cascade Court) are excluded, as the app does ("not applied:
//     estates excluded", bughunt94cem F15);
//   - the date of passing must be day 1-45 before the quote date (today). A small date box sits on
//     the row (staff only). Blank, future, same day or day 46+ = $0 with a short staff note.
//   - a 45-Day row that does NOT apply must not cut a Q4 row to its O&C credit (app F15).
//   - neither the date nor the note prints on the family quote.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

// days = how many days before today the passing was (null = leave the box blank).
const build = (o) => page.evaluate((o) => {
  __G.fresh();
  __G.garden(o.garden ? new RegExp(o.garden) : /^Garden 12 – Good Shepherd/);
  document.getElementById('qBurialArrange').checked = true;
  (o.pre || []).forEach((m) => __G.addDisc(m));
  const row = __G.addDisc('promo_family45');
  if (o.days != null) {
    const t = new Date(Date.now() - o.days * 864e5);
    row.querySelector('.disc-f45-date').value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }
  const r = __G.read();
  const wrap = row.querySelector('.disc-f45-wrap');
  r.dateShown = !!wrap && getComputedStyle(wrap).display !== 'none';
  r.note = (row.querySelector('.disc-staff-note') || {}).textContent || '';
  r.space = r.lines.filter((l) => !l.isDiscount && !l.taxable && !/ECF|Recording|Interment/i.test(l.label)).reduce((a, l) => a + l.amount, 0);
  r.f45 = r.lines.filter((l) => l.isDiscount && /45-Day/.test(l.label)).reduce((a, l) => a - l.amount, 0);
  return r;
}, o);

console.log('\n1. The date of passing decides');
{
  const blank = await build({ days: null });
  ok('date box shows on a 45-Day row', blank.dateShown === true);
  ok('blank date: $0', blank.disc === 0, blank.discLabels);
  ok('blank date: staff note asks for it', /date of passing/i.test(blank.note), blank.note);
  const d10 = await build({ days: 10 });
  ok('day 10: 15% of the space', near(d10.disc, 0.15 * d10.space, 0.01), { disc: d10.disc, space: d10.space });
  ok('day 10: note "Day 10 of 45"', /Day 10 of 45/.test(d10.note), d10.note);
  const d45 = await build({ days: 45 });
  ok('day 45: applies', near(d45.disc, 0.15 * d45.space, 0.01), d45.disc);
  const d1 = await build({ days: 1 });
  ok('day 1: applies', near(d1.disc, 0.15 * d1.space, 0.01), d1.disc);
  const d46 = await build({ days: 46 });
  ok('day 46: $0', d46.disc === 0, d46.discLabels);
  ok('day 46: note says past the 45 days', /46/.test(d46.note) && /past the 45/i.test(d46.note), d46.note);
  const d0 = await build({ days: 0 });
  ok('same day (day 0): $0', d0.disc === 0, d0.discLabels);
  const fut = await build({ days: -3 });
  ok('future date: $0', fut.disc === 0, fut.discLabels);
  ok('future date: note', /before today/i.test(fut.note), fut.note);
}

console.log('\n2. Private estates are excluded');
{
  const est = await build({ garden: '^Family Estates – 2-Space Lot', days: 10 });
  ok('Family Estates lot: $0', est.disc === 0, est.discLabels);
  ok('note says estates are excluded', /estate/i.test(est.note), est.note);
  const cc = await build({ garden: '^Cascade Court – Estate Lot', days: 10 });
  ok('Cascade Court estate lot: $0', cc.disc === 0, cc.discLabels);
  // App F15: the non-applying 45-Day row must not cut Q4 Burial to its O&C credit.
  const q4 = await build({ garden: '^Family Estates – 2-Space Lot', days: 10, pre: ['promo_burial'] });
  const q4only = await page.evaluate(() => {
    __G.fresh(); __G.garden(/^Family Estates – 2-Space Lot/);
    document.getElementById('qBurialArrange').checked = true;
    __G.addDisc('promo_burial');
    return __G.read();
  });
  ok('estate + Q4 Burial + 45-Day: Q4 gives what it gives alone', near(q4.disc, q4only.disc, 0.01) && q4only.disc > 1000, { with45: q4.disc, alone: q4only.disc });
  ok('no "discounted once" warning when the 45-Day row does not apply', !/discounted once/i.test(q4.warn), q4.warn);
}

console.log('\n3. Family print: the 45-Day line prints when it applies; the date and notes never do');
{
  await build({ days: 10 });
  const t = await printText();
  ok('certificate line printed', /Family 45-Day Certificate/i.test(t), t.slice(0, 400));
  ok('no "Day 10 of 45"', !/Day 10 of 45/.test(t));
  ok('no "Date of passing"', !/Date of passing/i.test(t));
  await build({ days: 50 });
  const t2 = await printText();
  ok('not applied: no certificate line printed', !/45-Day/i.test(t2), t2.slice(0, 400));
  ok('not applied: no staff note printed', !/past the 45|not applied/i.test(t2));
}

console.log('\n4. The date is saved with the row and restored');
{
  const r = await page.evaluate(() => {
    const rows = captureDiscountRows('cemDiscountList');
    document.getElementById('cemDiscountList').innerHTML = '';
    restoreDiscountRows('cemDiscountList', rows);
    const row = document.querySelector('#cemDiscountList .disc-row');
    return { saved: rows[0]['disc-f45-date'], back: row.querySelector('.disc-f45-date').value };
  });
  ok('captured in the saved row', /^\d{4}-\d{2}-\d{2}$/.test(r.saved || ''), r);
  ok('restored to the row', r.back === r.saved, r);
}

console.log('\n5. Other rows have no date box');
{
  const r = await page.evaluate(() => {
    __G.fresh();
    const row = __G.addDisc('promo_burial');
    cemUpdate();
    return getComputedStyle(row.querySelector('.disc-f45-wrap')).display;
  });
  ok('Q4 row: date box hidden', r === 'none', r);
}

await done();
