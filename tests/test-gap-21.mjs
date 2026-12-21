// Gap list #21 (12/21): "Credit from an old contract" (Martice 12/16-12/18 rulings; app r93m fx93b,
// r94m fx94d). A discount-picker choice with a typed $ amount and the old contract #. It comes off
// at the very END, AFTER sales tax (CIRGAS Rev 11: Total Cash Sales Price -> Credit From Contract #
// -> balance), so it never lowers the tax. The family quote shows "Credit from contract <#>" and
// "Balance after credit"; payment plans are figured on the balance; a combined quote reads
// "Total after cemetery credit". Staff-only warning (never blocks) when any other discount is on
// the same quote: "No discounts with a contract credit unless approved by management."
// App cases (tax 10.4%): CR1 11,380.00 / CRP 9,480.50 / TXC 1,387.04 (tax 157.04 unchanged) / CRX 0.00.
// Fake Firebase only; nothing here saves (the reopen check restores the captured state in memory).
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  if (o.garden) __G.garden(new RegExp(o.garden));
  if (o.owned) document.getElementById('qSpaceOwned').checked = true;
  if (o.lawnOC) document.getElementById('qOCLawnSingle').checked = true;
  if (o.urn) document.getElementById('qUrnArrange').checked = true;
  (o.pre || []).forEach((m) => __G.addDisc(m));
  let row = null;
  if (o.credit != null) {
    row = __G.addDisc('credit', o.credit);
    const c = row.querySelector('.disc-contract'); if (c) c.value = o.contract || '18-227-B-4';
  }
  const r = __G.read();
  r.balance = typeof bwCemPayTotal === 'function' ? bwCemPayTotal() : null;
  r.big = document.getElementById('cemSummaryTotal').textContent;
  r.kicker = document.getElementById('cemSummaryKicker').textContent;
  r.split = document.getElementById('cemSummarySplit').textContent;
  r.est = (document.getElementById('estPaymentHint') || {}).textContent || '';
  r.finTotal = typeof _finTotal !== 'undefined' ? _finTotal : null;
  r.note = row ? ((row.querySelector('.disc-staff-note') || {}).textContent || '') : '';
  r.contractShown = row ? (row.querySelector('.disc-contract') || {}).offsetParent != null : null;
  return r;
}, o);

console.log('\n1. Credit alone (app CR1): Garden 11 + lawn interment + credit $500');
{
  const r = await build({ garden: '^Garden 11 – Garden of Devotion \\(Good\\)', lawnOC: true, credit: 500 });
  ok('contract # box shown on a credit row', r.contractShown === true);
  ok('no discount line in the priced lines (the credit is not a discount)', r.disc === 0, r.discLabels);
  ok('total before the credit stays $11,880.00, tax $0', near(r.total, 11880) && r.tax === 0, { total: r.total, tax: r.tax });
  ok('balance after credit $11,380.00', near(r.balance, 11380), r.balance);
  ok('summary card big figure = balance', /11,380\.00/.test(r.big), r.big);
  ok('card says Balance after credit', /balance after credit/i.test(r.kicker + r.split), r.kicker + ' | ' + r.split);
  ok('card shows the credit row with the contract #', /Credit from contract 18-227-B-4/.test(r.split), r.split);
  ok('payment plans figured on the balance', near(r.finTotal, 11380), r.finTotal);
  ok('no warning with the credit alone', !/No discounts with a contract credit/.test(r.warn), r.warn);
}

console.log('\n2. Credit + Q4 Burial (app CRP): the credit comes off after the discount and the tax');
{
  const r = await build({ garden: '^Garden 11 – Garden of Devotion \\(Good\\)', lawnOC: true, pre: ['promo_burial'], credit: 500 });
  ok('Q4 discount -$1,899.50 (the credit is not in it)', near(r.disc, 1899.5), r.disc);
  ok('total $9,980.50, balance $9,480.50', near(r.total, 9980.5) && near(r.balance, 9480.5), { total: r.total, balance: r.balance });
  ok('staff warning shown', /No discounts with a contract credit unless approved by management/.test(r.warn), r.warn);
}

console.log('\n3. Tax is never lowered (app TXC): owned lawn space + urn package + credit $1,500');
{
  const r = await build({ garden: '^Garden 19 – Rock of Ages', owned: true, urn: true, credit: 1500 });
  ok('tax $157.04 unchanged', near(r.tax, 157.04), r.tax);
  ok('total $2,887.04, balance $1,387.04', near(r.total, 2887.04) && near(r.balance, 1387.04), { total: r.total, balance: r.balance });
  const x = await build({ garden: '^Garden 19 – Rock of Ages', owned: true, urn: true, credit: 5000 });
  ok('credit bigger than the quote (app CRX): balance $0.00, never negative', near(x.balance, 0), x.balance);
}

console.log('\n4. Family quote print');
{
  await build({ garden: '^Garden 11 – Garden of Devotion \\(Good\\)', lawnOC: true, pre: ['promo_burial'], credit: 500 });
  const t = await printText();
  ok('"Credit from contract 18-227-B-4" printed', /Credit from contract 18-227-B-4/.test(t), t.slice(0, 900));
  ok('"Balance after credit" printed with $9,480.50', /Balance after credit/i.test(t) && /9,480\.50/.test(t));
  ok('the pre-credit total $9,980.50 is printed too', /9,980\.50/.test(t));
  ok('staff warning never printed', !/approved by management/i.test(t));
}

console.log('\n5. Saved and reopened with the quote (in memory, nothing written)');
{
  await build({ garden: '^Garden 11 – Garden of Devotion \\(Good\\)', lawnOC: true, credit: 500, contract: 'OLD-77' });
  const r = await page.evaluate(() => {
    const st = captureCemState();
    __G.fresh();
    const cleared = bwCemPayTotal();
    _bwRestoreCemState(st); cemUpdate();
    const row = document.querySelector('#cemDiscountList .disc-row');
    return { cleared, balance: bwCemPayTotal(), mode: row && row.querySelector('.disc-mode').value,
             contract: row && row.querySelector('.disc-contract').value, amt: row && row.querySelector('.disc-amt').value };
  });
  ok('fresh quote has no credit', r.cleared === 0, r.cleared);
  ok('reopened: credit row, amount and contract # back', r.mode === 'credit' && r.amt === '500' && r.contract === 'OLD-77', r);
  ok('reopened: balance $11,380.00', near(r.balance, 11380), r.balance);
}

console.log('\n6. Combined quote: "Total after cemetery credit"');
{
  await build({ garden: '^Garden 11 – Garden of Devotion \\(Good\\)', lawnOC: true, credit: 500 });
  const r = await page.evaluate(() => {
    _fhLines = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false }];
    _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', '');
    _syncCombinedCemetery(); _syncCombinedFuneral();
    const m = bwCombQuoteModel();
    return { big: document.getElementById('combSummaryTotal').textContent,
             kick: document.getElementById('combSummaryKicker').textContent,
             split: document.getElementById('combSummarySplit').textContent,
             grand: m.grandTotal, cemBase: m.pay.cemBase };
  });
  ok('combined big figure = 11,380 + 2,425 = $13,805.00', /13,805\.00/.test(r.big), r.big);
  ok('combined card says Total after cemetery credit', /total after cemetery credit/i.test(r.kick + r.split), r.kick + ' | ' + r.split);
  ok('combined family model total = $13,805.00, cemetery plans on $11,380.00', near(r.grand, 13805) && near(r.cemBase, 11380), r);
}

console.log('\n7. At need: the credit is not a promotion, it stays');
{
  await build({ garden: '^Garden 11 – Garden of Devotion \\(Good\\)', lawnOC: true, pre: ['promo_burial'], credit: 500 });
  const r = await page.evaluate(() => { document.getElementById('cemTypeAN').checked = true; bwNeedToggle('cem'); cemUpdate();
    return { modes: [...document.querySelectorAll('#cemDiscountList .disc-mode')].map((m) => m.value), balance: bwCemPayTotal(), total: _cemTotal }; });
  ok('switching to at-need keeps the credit row (the Q4 row goes)', r.modes.join() === 'credit', r.modes);
  ok('at-need balance = total - credit', near(r.balance, r.total - 500), r);
}

await done();
