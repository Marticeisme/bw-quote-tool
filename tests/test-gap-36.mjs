// Gap list #36 (12/21):
//  a. A Q4 promotion row's property rate starts at its maximum and can only be lowered (app fx92c,
//     Martice 12/16: "o/c discount plus 5% instead of 10%", "dont let it go past the maximum",
//     "dont need to do that with the 15% one"). - / + 1% steps; blank = the maximum; O&C credit unchanged.
//     App case p1: pre-need Garden 11 $8,995 + lawn interment, Q4 Burial = -$1,899.50 at 10%.
//  b. Manager discount: optional "Approved by" name (staff only, saved with the quote, never printed,
//     never blocks), cemetery and funeral home rows.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const setup = () => page.evaluate(() => {
  __G.fresh();
  __G.garden(/^Garden 11 – Garden of Devotion \(Good\)/);
  document.getElementById('qOCLawnSingle').checked = true;
  __G.addDisc('promo_burial');
});
const state = () => page.evaluate(() => {
  const r = __G.read();
  const row = document.querySelector('#cemDiscountList .disc-row');
  const inp = row.querySelector('.disc-rate');
  return { disc: r.disc, total: r.total, labels: r.discLabels, shown: row.querySelector('.disc-rate-wrap').style.display,
           val: inp.value, ph: inp.placeholder, upDis: row.querySelector('.disc-rate-up').disabled };
});
const click = (cls) => page.evaluate((cls) => { document.querySelector('#cemDiscountList .disc-row .' + cls).click(); }, cls);

console.log('\n1. Q4 Burial rate steps (app p1)');
{
  await setup();
  let s = await state();
  ok('rate box shown on a Q4 row', s.shown === 'inline-flex', s.shown);
  ok('starts at the maximum (blank, reads 10), + disabled', s.val === '' && s.ph === '10' && s.upDis === true, s);
  ok('10% of $8,995 + $1,000 O&C = -$1,899.50', near(s.disc, 1899.5), s.disc);
  await click('disc-rate-dn'); await click('disc-rate-dn');
  s = await state();
  ok('- twice = 8%: -$719.60 - $1,000 = -$1,719.60; + enabled', s.val === '8' && near(s.disc, 1719.6) && s.upDis === false, s);
  ok('row label names the lowered rate', /8% off burial property/.test(s.labels.join(' ')), s.labels);
  await click('disc-rate-up'); await click('disc-rate-up');
  s = await state();
  ok('+ back to the maximum = blank again, -$1,899.50', s.val === '' && near(s.disc, 1899.5), s);
  await page.evaluate(() => { const i = document.querySelector('#cemDiscountList .disc-rate'); i.value = '50'; cemUpdate(); });
  s = await state();
  ok('typing above the maximum is held to the maximum', s.val === '' && near(s.disc, 1899.5), s);
  await page.evaluate(() => { const i = document.querySelector('#cemDiscountList .disc-rate'); i.value = '0'; cemUpdate(); });
  s = await state();
  ok('0% = the O&C credit only, -$1,000', near(s.disc, 1000), s.disc);
  await page.evaluate(() => { const i = document.querySelector('#cemDiscountList .disc-rate'); i.value = '5'; cemUpdate(); });
  const saved = await page.evaluate(() => captureDiscountRows('cemDiscountList'));
  ok('the lowered rate is saved with the quote', saved[0] && saved[0]['disc-rate'] === '5', saved);
  const t = await printText();
  ok('family quote: 5% of $8,995 + $1,000 = -$1,449.75', /1,449\.75/.test(t), t.slice(0, 900));
}

console.log('\n2. Q4 Cremation (20%) on an urn garden, and the 15% certificate');
{
  await page.evaluate(() => { __G.fresh(); __G.garden(/^Rose Urn Garden/); document.getElementById('qUrnArrange').checked = true; __G.addDisc('promo_crem'); });
  let s = await state();
  ok('Cremation row starts at 20', s.ph === '20' && s.val === '', s);
  await page.evaluate(() => { const i = document.querySelector('#cemDiscountList .disc-rate'); i.value = '15'; cemUpdate(); });
  s = await state();
  ok('15% of $4,395 + $500 = -$1,159.25', near(s.disc, 659.25 + 500), s.disc);
  const f = await page.evaluate(() => { __G.fresh(); __G.garden(/^Garden 11 – Garden of Devotion \(Good\)/); const row = __G.addDisc('promo_family45'); __G.read(); return row.querySelector('.disc-rate-wrap').style.display; });
  ok('Family 45-Day Certificate: no steppers', f === 'none', f);
}

console.log('\n3. Approved by (manager discount)');
{
  const r = await page.evaluate(() => {
    __G.fresh(); __G.garden(/^Garden 11 – Garden of Devotion \(Good\)/);
    const row = __G.addDisc('percent_exempt', 10);
    row.querySelector('.disc-note').value = 'Courtesy';
    const ap = row.querySelector('.disc-approved');
    const shown = ap && ap.style.display !== 'none';
    ap.value = 'Pat Manager';
    const p = __G.addDisc('promo_burial');
    const promoAp = p.querySelector('.disc-approved').style.display;
    const rd = __G.read();
    return { shown, promoAp, saved: captureDiscountRows('cemDiscountList'), total: rd.total, disc: rd.disc };
  });
  ok('cemetery manager row shows Approved by', r.shown);
  ok('a promotion row does not', r.promoAp === 'none', r.promoAp);
  ok('saved with the quote', r.saved[0]['disc-approved'] === 'Pat Manager', r.saved[0]);
  ok('never blocks: the discount is applied', r.disc > 0, r.disc);
  const t = await printText();
  ok('never printed on the family quote', !/Pat Manager/.test(t));
  const fh = await page.evaluate(() => {
    show('fh-quote', null); addFhDiscount();
    const rows = document.querySelectorAll('#fhDiscountList .disc-row');
    const row = rows[rows.length - 1];
    const ap = row.querySelector('.disc-approved'); if (ap) ap.value = 'Pat Manager';
    return { has: !!ap, saved: captureDiscountRows('fhDiscountList').pop() };
  });
  ok('funeral home discount row has Approved by, saved', fh.has && fh.saved['disc-approved'] === 'Pat Manager', fh);
}

await done();
