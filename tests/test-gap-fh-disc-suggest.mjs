// Martice 12/21: infant, child and clergy discounts are not offered pre-need, so the funeral home
// discount row suggests only "Courtesy Discount" (label still free text; no caps added).
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  show('fh-quote', null);
  resetFHQuote();
  addFhDiscount();
  const row = el('fhDiscountList').lastElementChild;
  const note = row.querySelector('.disc-note');
  const opts = [...(el('fhDiscNoteSuggest') || { options: [] }).options].map(o => o.value);
  // A typed label still works
  el('fhBasicSvc').checked = true;
  row.querySelector('.disc-applies').value = 'exempt';
  row.querySelector('.disc-mode-fh').value = 'flat';
  row.querySelector('.disc-amt').value = '100';
  note.value = 'ZZ Typed Label';
  fhUpdate();
  const d = (_fhLines || []).find(l => l.isDiscount);
  const out = { opts, title: note.title, list: note.getAttribute('list'), disc: d ? [d.label, d.amount] : null };
  resetFHQuote();
  return out;
});

ok('suggestions list has only Courtesy Discount', JSON.stringify(r.opts) === '["Courtesy Discount"]', r.opts);
ok('tooltip no longer names infant / child / clergy', !/infant|child|clergy/i.test(r.title) && /Courtesy/.test(r.title), r.title);
ok('label field still uses the suggestion list', r.list === 'fhDiscNoteSuggest', r.list);
ok('a typed label still applies', r.disc && r.disc[0] === 'ZZ Typed Label' && r.disc[1] === -100, r.disc);
await done();
