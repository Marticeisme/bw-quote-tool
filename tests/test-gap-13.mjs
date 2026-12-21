// Gap #13, funeral home side (app M3, M4, M1):
//   - a quantity box at 0 or a negative number takes the line off (it charged x1 while showing 0);
//     a blank box still counts as 1, and the cemetery's qty() is unchanged;
//   - custom amounts are rounded to the cent, so printed lines add up to the subtotal;
//   - a manual discount percent is at most 100 (figured at 100 with a staff note in the row).
// The infant/child/clergy caps are NOT here: Martice hasn't ruled the numbers.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const has = re => (_fhLines || []).filter(l => re.test(l.label)).map(l => [l.label, l.amount]);
  show('fh-quote', null);
  resetFHQuote();
  el('fhHearse').checked = true;
  const hq = v => { el('fhHearseQty').value = v; fhUpdate(); return has(/^Use of Hearse/); };
  out.hearse = { two: hq('2'), zero: hq('0'), neg: hq('-3'), blank: hq(''), one: hq('1') };
  el('fhHearse').checked = false;

  el('fhAddlMileage').checked = true;
  el('fhAddlMileageQty').value = '0'; fhUpdate();
  out.mileage0 = has(/Additional Mileage/);
  el('fhAddlMileage').checked = false;

  el('fhViewing').value = '515';
  el('fhViewingQty').value = '0'; fhUpdate();
  out.viewing0 = has(/^Viewing/);
  el('fhViewingQty').value = '1'; fhUpdate();
  out.viewing1 = has(/^Viewing/);
  el('fhViewing').value = ''; fhUpdate();

  // Multi-add rows (casket / urn / flowers / memorial items): a box set to 0 charges nothing
  fhCaskets = [{ name: 'ZZ Test Casket', price: 1000, qty: 1 }]; fhCasketRender();
  fhCasketQtyChange(0, '0');
  out.casket0 = has(/^Casket:/);
  fhCaskets = []; fhCasketRender(); fhUpdate();

  // Custom amounts
  addFhLine(); addFhLine();
  const rows = [...el('fhCustomLines').querySelectorAll('.custom-line-row')];
  rows.forEach((row, i) => { row.querySelector('.cl-desc').value = 'ZZ half cent ' + i; row.querySelector('.cl-amt').value = '10.005'; });
  fhUpdate();
  out.custom = has(/^ZZ half cent/);
  const printed = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;
  out.customPrinted = (printed.match(/ZZ half cent \d\$[\d.,]+/g) || []);
  out.customSubtotal = (printed.match(/Funeral Home subtotal\$([\d.,]+)/) || [])[1] || '';
  el('fhCustomLines').innerHTML = ''; fhUpdate();

  // Discount percent cap
  el('fhBasicSvc').checked = true; el('fhTransfer').checked = true; fhUpdate();
  out.exemptSum = _fhLines.filter(l => !l.taxable && !l.isDiscount).reduce((s, l) => s + l.amount, 0);
  addFhDiscount();
  const drow = el('fhDiscountList').lastElementChild;
  drow.querySelector('.disc-applies').value = 'exempt';
  drow.querySelector('.disc-mode-fh').value = 'percent';
  drow.querySelector('.disc-amt').value = '150';
  drow.querySelector('.disc-note').value = 'ZZ Courtesy';
  fhUpdate();
  const d = _fhLines.find(l => l.isDiscount);
  out.disc = d ? [d.label, d.amount] : null;
  out.discHint = (drow.querySelector('.disc-cap-hint') || {}).textContent || '';
  out.discTotal = _fhTotal;
  out.discPrinted = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;
  drow.querySelector('.disc-amt').value = '50'; fhUpdate();
  out.disc50 = (_fhLines.find(l => l.isDiscount) || {}).amount;
  out.discHint50 = !!drow.querySelector('.disc-cap-hint');

  // Shared qty() (cemetery) is unchanged: 0 still reads as 1 there
  const tmp = document.createElement('input'); tmp.id = 'zzGapQty'; tmp.value = '0'; document.body.appendChild(tmp);
  out.cemQty0 = qty('zzGapQty'); tmp.remove();
  resetFHQuote();
  return out;
});

ok('hearse x2 charges 2', r.hearse.two.length === 1 && r.hearse.two[0][1] === 1410, r.hearse.two);
ok('hearse qty 0 takes the line off', r.hearse.zero.length === 0, r.hearse.zero);
ok('hearse qty -3 takes the line off', r.hearse.neg.length === 0, r.hearse.neg);
ok('hearse blank box still counts as 1 (as before)', r.hearse.blank.length === 1 && r.hearse.blank[0][1] === 705, r.hearse.blank);
ok('hearse qty 1 charges 1', r.hearse.one.length === 1 && r.hearse.one[0][1] === 705, r.hearse.one);
ok('additional mileage 0 takes the line off', r.mileage0.length === 0, r.mileage0);
ok('viewing qty 0 takes the line off; 1 charges it', r.viewing0.length === 0 && r.viewing1.length === 1 && r.viewing1[0][1] === 515, [r.viewing0, r.viewing1]);
ok('casket row set to 0 charges nothing', r.casket0.length === 0, r.casket0);
ok('custom 10.005 is figured as 10.01 on each line', r.custom.length === 2 && r.custom.every(l => l[1] === 10.01), r.custom);
ok('printed subtotal is $20.02: the printed lines add up', r.customSubtotal === '20.02', r.customSubtotal);
ok('printed family quote shows $10.01 for each custom line', r.customPrinted.length === 2 && r.customPrinted.every(t => /\$10\.01$/.test(t)), r.customPrinted);
ok('150% discount is figured at 100% of what it applies to', r.disc && Math.abs(-r.disc[1] - r.exemptSum) < 0.005 && /\(100%\)/.test(r.disc[0]), [r.disc, r.exemptSum]);
ok('staff note in the discount row', /at most 100%/.test(r.discHint), r.discHint);
ok('total never below $0 and printed discount says 100%', r.discTotal >= 0 && /ZZ Courtesy \(100%\)/.test(r.discPrinted) && !/150%/.test(r.discPrinted));
ok('staff note never prints on the family quote', !/at most 100%/.test(r.discPrinted));
ok('50% discount unchanged, note gone', Math.abs(-r.disc50 - r.exemptSum / 2) < 0.005 && r.discHint50 === false, [r.disc50, r.discHint50]);
ok('cemetery qty() unchanged (0 still reads as 1)', r.cemQty0 === 1, r.cemQty0);
await done();
