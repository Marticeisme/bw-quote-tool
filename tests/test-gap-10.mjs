// Gap #10 (app 1.0.0.75, r75 item 4): on a one-person FH quote a newly picked casket replaces
// the one already there, so a swap never charges both. 2+ people keep one casket each.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const pick = (name, price) => {
    el('fhCasketSearch').value = name + ' \u2014 $' + price.toLocaleString('en-US');
    el('fhCasket').value = String(price);
    el('fhCasketPickQty').value = '1';
    fhCasketAdd(); fhUpdate();
  };
  const casketLines = () => (_fhLines || []).filter(l => /^Casket:/.test(l.label)).map(l => [l.label, l.amount]);
  show('fh-quote', null);
  resetFHQuote();
  pick('ZZ Apollo Silver', 1550);
  pick('ZZ Scorpio Blue', 1695);
  out.one = { list: fhCaskets.map(c => c.name + ' x' + c.qty), lines: casketLines() };
  pick('ZZ Scorpio Blue', 1695);      // the same one again: still one casket
  out.oneSame = fhCaskets.map(c => c.name + ' x' + c.qty);
  out.printed = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html').body.innerText;

  resetFHQuote();
  el('fhPersonQty').value = '2'; fhUpdate();
  pick('ZZ Apollo Silver', 1550);
  pick('ZZ Scorpio Blue', 1695);
  out.two = { list: fhCaskets.map(c => c.name + ' x' + c.qty), lines: casketLines() };
  resetFHQuote();
  return out;
});

ok('1 person: the second casket replaces the first', r.one.list.length === 1 && r.one.list[0] === 'ZZ Scorpio Blue x1', r.one.list);
ok('1 person: one casket line at the new price', r.one.lines.length === 1 && r.one.lines[0][1] === 1695, r.one.lines);
ok('1 person: picking the same casket again does not make it x2', r.oneSame.length === 1 && r.oneSame[0] === 'ZZ Scorpio Blue x1', r.oneSame);
ok('printed family quote shows only the new casket', /ZZ Scorpio Blue/.test(r.printed) && !/ZZ Apollo Silver/.test(r.printed));
ok('2 people: both caskets kept (one each), unchanged', r.two.list.length === 2 && r.two.lines.length === 2, r.two);
await done();
