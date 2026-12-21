// Gap #17 (Martice 12/18 ruling, app fx95h): the FH plan urn allowance is a FLOOR. Any urn counts
// as the plan's urn (savings stay), but the family never pays less than the allowance: with the
// allowance row taken off and a cheaper urn (keepsake, mini), one "Urn allowance balance" line
// carries the difference, so the plan never drops under its posted price. A dearer urn adds only
// its overage. Two people: the allowance is x2, the floor applies once to the urns' sum.
import { boot } from './_gap-boot.mjs';
const { page, ok, done } = await boot();

const r = await page.evaluate(() => {
  const out = {};
  const allowRow = () => [...el('fhPlanItems').querySelectorAll('.plan-item-row')]
    .find(rw => /urn allowance/i.test(rw.querySelector('.pi-label').value));
  const bal = () => _fhLines.filter(l => /urn allowance balance/i.test(l.label));
  const disc = () => _fhLines.filter(l => l.isDiscount).reduce((s, l) => s + l.amount, 0);
  const setUrns = list => { fhUrns = list; fhUrnRender(); fhUpdate(); };
  const memorial = people => {
    resetFHQuote();
    el('fhPersonQty').value = String(people || 1);
    el('fhCremPlan').value = '4995'; fhPlanChange('crem'); fhUpdate();
  };
  show('fh-quote', null);

  // Posted plan, untouched
  memorial(1);
  out.posted = _fhTotal; out.postedDisc = disc(); out.postedTax = _fhLines.filter(l => l.taxable && !l.isDiscount).reduce((s, l) => s + l.amount, 0);

  // Allowance off + $105 keepsake: savings stay, $220 balance, total = posted plan
  allowRow().remove(); setUrns([{ name: 'ZZ keepsake', price: 105, qty: 1 }]);
  out.keep = { total: _fhTotal, bal: bal().map(l => [l.label, l.amount, l.taxable]), disc: disc(),
               taxable: _fhLines.filter(l => l.taxable && !l.isDiscount).reduce((s, l) => s + l.amount, 0) };
  // Printed family quote: the balance prints with the urns
  const doc = new DOMParser().parseFromString(_fqRenderHTML(bwFhQuoteModel()), 'text/html');
  out.printed = doc.body.innerText;

  // $49 mini: $276 balance
  setUrns([{ name: 'ZZ mini', price: 49, qty: 1 }]);
  out.mini = { total: _fhTotal, bal: bal().map(l => l.amount) };

  // Two keepsakes $105 + $49 = $154: floor applies once to the sum
  setUrns([{ name: 'ZZ keepsake', price: 105, qty: 1 }, { name: 'ZZ mini', price: 49, qty: 1 }]);
  out.two = { total: _fhTotal, bal: bal().map(l => l.amount) };

  // Dearer urn $500: no balance, only the $175 overage (taxed) on top
  setUrns([{ name: 'ZZ bronze', price: 500, qty: 1 }]);
  out.dear = { total: _fhTotal, bal: bal().length, disc: disc() };

  // Urn exactly the allowance: no balance, total = posted
  setUrns([{ name: 'ZZ exact', price: 325, qty: 1 }]);
  out.exact = { total: _fhTotal, bal: bal().length };

  // No urn at all and the allowance off: the existing slot rule takes the savings off, no balance
  setUrns([]);
  out.none = { bal: bal().length, disc: disc() };

  // Allowance row still charged (not the floor's job): no balance line
  memorial(1);
  setUrns([{ name: 'ZZ keepsake', price: 105, qty: 1 }]);
  out.allowOn = { bal: bal().length };

  // Two people: allowance $650, one $105 keepsake each (= $210) -> $440 balance, total = posted x2 plan
  memorial(2); out.posted2 = _fhTotal;
  allowRow().remove(); setUrns([{ name: 'ZZ keepsake', price: 105, qty: 1 }]);
  out.p2 = { total: _fhTotal, bal: bal().map(l => [l.label, l.amount]) };

  // A plan without an urn allowance (V&F Burial): never a balance line
  resetFHQuote(); el('fhBurialPlan').value = '7220'; fhPlanChange('burial');
  setUrns([{ name: 'ZZ keepsake', price: 105, qty: 1 }]);
  out.noAllowPlan = bal().length;

  // Saved and reopened: the balance comes back from the quote itself (not stored separately)
  memorial(1); allowRow().remove(); setUrns([{ name: 'ZZ keepsake', price: 105, qty: 1 }]);
  const st = captureFhState(); const t0 = _fhTotal;
  _fhSavedQuotes.push({ id: 961701, label: 'ZZ TEST gap17', total: t0, state: st, date: '12/21/2026' });
  resetFHQuote(); loadSavedFhQuote(961701);
  out.reload = { total: _fhTotal, t0, bal: bal().map(l => l.amount) };
  _fhSavedQuotes.splice(_fhSavedQuotes.findIndex(q => q.id === 961701), 1);
  resetFHQuote();
  return out;
});

const c = n => Math.round(n * 100);
ok('setup: Memorial Service Cremation Plan has its savings', r.postedDisc < 0, r.postedDisc);
ok('keepsake $105, allowance off: one balance line of $220.00', r.keep.bal.length === 1 && c(r.keep.bal[0][1]) === 22000, r.keep.bal);
ok('balance line names the allowance', /the plan includes a \$325\.00 urn allowance/.test((r.keep.bal[0] || [])[0]), r.keep.bal);
ok('balance taxed like the allowance (taxable merchandise)', r.keep.bal[0] && r.keep.bal[0][2] === true);
ok('savings stay (any urn counts)', c(r.keep.disc) === c(r.postedDisc), [r.keep.disc, r.postedDisc]);
ok('total = the posted plan to the cent (was $242.88 under: $220 + tax)', c(r.keep.total) === c(r.posted), [r.keep.total, r.posted]);
ok('taxable base unchanged ($105 urn + $220 balance = $325)', c(r.keep.taxable) === c(r.postedTax), [r.keep.taxable, r.postedTax]);
ok('printed family quote shows the balance line under Urns', /Urns[\s\S]*Urn allowance balance/i.test(r.printed), r.printed.slice(0, 400));
ok('printed family quote total = posted plan', r.printed.includes('$' + r.posted.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })));
ok('$49 mini: $276.00 balance, total = posted', r.mini.bal.length === 1 && c(r.mini.bal[0]) === 27600 && c(r.mini.total) === c(r.posted), r.mini);
ok('two small urns ($154): floor applies once, $171.00 balance, total = posted', r.two.bal.length === 1 && c(r.two.bal[0]) === 17100 && c(r.two.total) === c(r.posted), r.two);
ok('$500 urn: no balance, savings stay, only the $175 overage (+tax) on top', r.dear.bal === 0 && c(r.dear.disc) === c(r.postedDisc) && c(r.dear.total - r.posted) === c(175 * 1.104), [r.dear, r.dear.total - r.posted]);
ok('urn exactly $325: no balance, total = posted', r.exact.bal === 0 && c(r.exact.total) === c(r.posted), r.exact);
ok('no urn and allowance off: no balance (slot rule removes savings as before)', r.none.bal === 0 && c(r.none.disc) === 0, r.none);
ok('allowance row still charged: the floor adds nothing', r.allowOn.bal === 0);
ok('two people: allowance $650, $105 x2 urns -> $440.00 balance', r.p2.bal.length === 1 && c(r.p2.bal[0][1]) === 44000 && /\$650\.00/.test(r.p2.bal[0][0]), r.p2.bal);
ok('two people: total = the posted plan x2 to the cent', c(r.p2.total) === c(r.posted2), [r.p2.total, r.posted2]);
ok('plan with no urn allowance: never a balance line', r.noAllowPlan === 0);
ok('saved + reopened: same total, balance recomputed', c(r.reload.total) === c(r.reload.t0) && r.reload.bal.length === 1 && c(r.reload.bal[0]) === 22000, r.reload);
await done();
