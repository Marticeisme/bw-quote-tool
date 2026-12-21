// Q4 2026 (Oct 1 – Dec 31) pre-need incentives + the Veteran Space Credit — the discount math in
// cemUpdate(), the compare Option B builder, and the discount panel's own wording.
//
// The September sheet is rate-for-rate identical to August: only the month, the validity
// date (September 30, 2026) and the user-facing strings moved. The rules it encodes:
//   • the property rate is no longer one flat 10%. Burial property is 10%, cremation
//     property is 20%, and a mausoleum crypt in Rows E/F/G is 25% in Q4 (counselor opt-in,
//     because the builder does not know a crypt's row).
//   • additional (2nd/3rd) interment rights are NO LONGER discounted. July folded them
//     into the same 10% base.
//   • O&C stacking is unchanged: -$1,000/space burial and -$500/space cremation, each
//     capped at the O&C actually quoted.
//   • ECF is never in the discount base, on any promo, and its own line never moves.
//   • the Family 45-Day Certificate (promo_family45) is untouched at 15%, no O&C.
//   • SECOND RIGHTS ARE NOT INCLUDED IN ANY PROPERTY DISCOUNT — pinned under the September
//     name in section 2, and stated on the panel note itself (section 11).
//
// New in September: the VETERAN SPACE CREDIT (promo_veteran) — a flat $5,995 against ONE
// space (the highest-priced ground space, niche or crypt on the quote), capped at that
// space's price, never touching ECF / O&C / merchandise / additional rights. It is
// available on pre-need AND at-need cemetery quotes, and the counselor attests a DD-214
// was received with a checkbox on the row: unchecked, the credit still computes but the
// row shows a red "DD-214 required" hint and the printed line says so. Sections 12–19.
//
// The internal mode ids (promo_burial / promo_crem / promo_property) are deliberately
// unchanged — they are persisted inside saved quotes. A saved July- or August-promo quote
// therefore reloads as a September-promo quote and recomputes at September rates; section
// 9 proves it loads without error rather than asserting a rate that no longer exists.
//
// Fake Firebase only — production is never contacted, and nothing here writes.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const near = (a, b, eps = 0.51) => Math.abs(a - b) < eps;

async function open(browser) {
  const ctx = await browser.newContext();
  await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  await page.waitForTimeout(250);

  // Page-scope harness. build({...}) resets the cemetery builder, applies a scenario and
  // returns the computed discount line plus the raw inputs it was derived from, so every
  // expectation below is computed from what the app itself priced, not from a copied
  // constant that would rot at the next price update.
  await page.evaluate(() => {
    window.__T = {
      reset() {
        show('cem-quote', null);
        // At-Need is sticky and drops discount rows on the way in, so every scenario starts
        // from Pre-Need unless it asks for At-Need.
        const pn = document.getElementById('cemTypePN');
        if (pn && !pn.checked) { pn.checked = true; cemQuoteTypeChange(); }
        const g = document.getElementById('qGarden'); if (g) g.value = '';
        ['qNichePrice', 'qMausPrice'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
        ['qGardenQty', 'qNicheQty', 'qMausQty'].forEach(id => { const e = document.getElementById(id); if (e) e.value = '1'; });
        ['q2ndRight', 'q3rdRight', 'qBurialArrange', 'qUrnArrange', 'qNicheGlass', 'qNicheGranite',
         'qMausIndoor', 'qMausOutdoor', 'qSpaceOwned', 'qNicheOwned'].forEach(id => {
          const e = document.getElementById(id); if (e) e.checked = false;
        });
        document.getElementById('cemDiscountList').innerHTML = '';
      },
      // First garden option that carries a "key|space|ecf" value.
      firstGarden() {
        const g = document.getElementById('qGarden');
        return [...g.options].find(o => (o.value || '').split('|').length >= 2 && parseFloat(o.value.split('|')[1]) > 0).value;
      },
      // The garden option whose value key is exactly `key` — used where a scenario needs a
      // specific price ($9,995 Sunset, the $5,995 Veterans Garden, the $325 Verses space)
      // and reads the price back off the option so a price update cannot silently rot it.
      gardenByKey(key) {
        const g = document.getElementById('qGarden');
        const o = [...g.options].find(o => (o.value || '').split('|')[0] === key);
        return o ? o.value : null;
      },
      gardenPrice(key) { const v = this.gardenByKey(key); return v ? parseFloat(v.split('|')[1]) : 0; },
      async build(s) {
        this.reset();
        if (s.atneed) {
          const an = document.getElementById('cemTypeAN');
          if (an) { an.checked = true; cemQuoteTypeChange(); }
        }
        if (s.garden) {
          const g = document.getElementById('qGarden');
          g.value = s.gardenKey ? this.gardenByKey(s.gardenKey) : this.firstGarden();
        }
        if (s.gardenQty) document.getElementById('qGardenQty').value = String(s.gardenQty);
        if (s.niche)   { document.getElementById('qNichePrice').value = String(s.niche); }
        if (s.nicheQty) document.getElementById('qNicheQty').value = String(s.nicheQty);
        if (s.maus)    { document.getElementById('qMausPrice').value = String(s.maus); }
        if (s.mausQty) document.getElementById('qMausQty').value = String(s.mausQty);
        (s.check || []).forEach(id => { const e = document.getElementById(id); if (e) e.checked = true; });
        if (s.mode) {
          addCemDiscount();
          const row = document.querySelector('#cemDiscountList .disc-row');
          row.querySelector('.disc-mode').value = s.mode;
          cemDiscModeChange(row.querySelector('.disc-mode'));
          if (s.efg) row.querySelector('.disc-efg').checked = true;
          if (s.dd214) { const dd = row.querySelector('.disc-dd214'); if (dd) dd.checked = true; }
          // Family 45-Day needs a date of passing, day 1-45 (gap #4, 12/21): 10 days ago.
          if (s.mode === 'promo_family45') { const t = new Date(Date.now() - 10 * 864e5); row.querySelector('.disc-f45-date').value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
        }
        (s.own || []).forEach(id => { const e = document.getElementById(id); if (e) e.checked = true; });
        cemUpdate();
        await new Promise(r => setTimeout(r, 60));
        cemUpdate(); // second pass: the E/F/G chip's visibility is settled by the first
        await new Promise(r => setTimeout(r, 60));
        const lines = (window._cemLines || []).map(l => ({ ...l }));
        const disc = lines.find(l => l.isDiscount) || null;
        const sum = re => lines.filter(l => !l.isDiscount && re.test(l.label)).reduce((a, l) => a + l.amount, 0);
        const row = document.querySelector('#cemDiscountList .disc-row');
        const wrap = row ? row.querySelector('.disc-efg-wrap') : null;
        const ddw  = row ? row.querySelector('.disc-dd214-wrap') : null;
        const ddh  = row ? row.querySelector('.disc-dd214-hint') : null;
        const warn = document.getElementById('cemVetPromoWarn');
        return {
          disc,
          quoteType: cemQuoteType(),
          discPanelVisible: document.getElementById('cemDiscountPanel').style.display !== 'none',
          noteVisible: document.getElementById('aprilPromoNote').style.display === 'block',
          ddVisible:     ddw ? ddw.style.display === 'inline-flex' : false,
          ddHintVisible: ddh ? ddh.style.display === 'inline' : false,
          ddOnClass:     ddw ? /(^|\s)on(\s|$)/.test(ddw.className) : false,
          warnVisible: warn ? warn.style.display === 'block' : false,
          warnText:    warn ? warn.textContent : '',
          propTotal: (typeof clPropertyTotal === 'function') ? clPropertyTotal(lines) : null,
          merchSum: lines.filter(l => l.taxable && !l.isDiscount).reduce((a, l) => a + l.amount, 0),
          labels: lines.map(l => l.label),
          total: window._cemTotal,
          spaceSum:  lines.filter(l => l.isSpace && !/ECF/i.test(l.label) && !l.isSecondRight).reduce((a, l) => a + l.amount, 0),
          rightsSum: lines.filter(l => l.isSecondRight).reduce((a, l) => a + l.amount, 0),
          ecfSum: sum(/ECF|Endowment Care/i),
          burialOC: sum(/Interment|Entombment/i) - sum(/Recording/i) * 0,
          efgVisible: wrap ? (wrap.style.display !== 'none' && wrap.style.display !== '') : false,
        };
      },
    };
  });
  return { ctx, page, errs };
}

const browser = await chromium.launch();
const { ctx, page, errs } = await open(browser);

// ── 1. Burial property is 10% ─────────────────────────────────────────────
console.log('\n1. Burial property — 10%');
{
  const r = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_burial' }));
  ok('a discount line was produced', !!r.disc, r.labels);
  ok('10% of the ground space', near(-r.disc.amount, r.spaceSum * 0.10), { amt: r.disc.amount, space: r.spaceSum });
  ok('label names burial property at 10%', /10% off burial property/.test(r.disc.label), r.disc.label);
  ok('structured propDiscPct is 10', r.disc.propDiscPct === 10, r.disc.propDiscPct);
  ok('ECF is not in the base', near(-r.disc.amount, (r.spaceSum) * 0.10) && r.ecfSum > 0, { ecf: r.ecfSum });
}

// ── 2. Additional rights are NOT discounted (changed from July) ────────────
console.log('\n2. Additional rights are excluded');
{
  const r = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_burial', check: ['q2ndRight'] }));
  ok('a 2nd right is on the quote', r.rightsSum > 0, r.rightsSum);
  ok('discount still only 10% of the SPACE', near(-r.disc.amount, r.spaceSum * 0.10), { amt: r.disc.amount, space: r.spaceSum, rights: r.rightsSum });
  ok('and NOT of space + rights (the July behaviour)', !near(-r.disc.amount, (r.spaceSum + r.rightsSum) * 0.10), -r.disc.amount);
  ok('label says rights are excluded', /additional rights not included/.test(r.disc.label), r.disc.label);
}

// ── 3. Cremation property is 20%, 2nd rights excluded ─────────────────────
console.log('\n3. Cremation property — 20%, 2nd rights excluded');
{
  const r = await page.evaluate(() => __T.build({ niche: 10000, mode: 'promo_crem' }));
  ok('20% of the niche', near(-r.disc.amount, 2000), r.disc);
  ok('label names cremation property at 20%', /20% off cremation property/.test(r.disc.label), r.disc.label);
  ok('structured propDiscPct is 20', r.disc.propDiscPct === 20, r.disc.propDiscPct);
  ok('niche ECF (10%) is untouched by the promo', near(r.ecfSum, 1000), r.ecfSum);

  // 12/21 (app-gap #16, Martice 12/18 ruling): Q4 Cremation is for CREMATION PLACEMENTS only. A
  // lawn space with no urn placed in it is no longer in the base (it was 20% of the lawn space +
  // the niche here); the niche alone is. The lawn-space-with-an-urn case is tests/test-gap-16.mjs.
  const r2 = await page.evaluate(() => __T.build({ garden: true, niche: 10000, mode: 'promo_crem', check: ['q2ndRight'] }));
  ok('with a 2nd right present, the right is not in the base (niche only: no urn in the lawn space)',
     near(-r2.disc.amount, 10000 * 0.20), { amt: r2.disc.amount, space: r2.spaceSum, rights: r2.rightsSum });
  ok('and the label says so', /additional rights not included/.test(r2.disc.label), r2.disc.label);
  ok('a lawn space with no urn placement is not discounted by the cremation promo (12/18)',
     /20% off cremation property/.test(r2.disc.label) && !/off burial property|lawn space/.test(r2.disc.label), r2.disc.label);
}

// ── 4. Mausoleum Rows E/F/G — 25% vs 10%, in one quote with ground at 10% ──
console.log('\n4. Mausoleum Rows E, F & G — 25% while ground stays 10%');
{
  const off = await page.evaluate(() => __T.build({ garden: true, maus: 20000, mode: 'promo_burial' }));
  const ground = off.spaceSum - 20000;
  ok('chip is visible once a promo row has mausoleum property', off.efgVisible === true, off.efgVisible);
  ok('unchecked: everything at 10%', near(-off.disc.amount, ground * 0.10 + 20000 * 0.10), { amt: off.disc.amount, ground });
  ok('unchecked label has no row mention', !/Row E\/F\/G/.test(off.disc.label), off.disc.label);

  const on = await page.evaluate(() => __T.build({ garden: true, maus: 20000, mode: 'promo_burial', efg: true }));
  const ground2 = on.spaceSum - 20000;
  ok('checked: crypt 25%, ground still 10%', near(-on.disc.amount, ground2 * 0.10 + 20000 * 0.25), { amt: on.disc.amount, ground: ground2 });
  ok('label shows both rates', /10% off burial property/.test(on.disc.label) && /25% off mausoleum crypt \(Row E\/F\/G\)/.test(on.disc.label), on.disc.label);
  ok('blended propDiscPct is reported, not a single rate',
     on.disc.propDiscPct > 10 && on.disc.propDiscPct < 25, on.disc.propDiscPct);

  const noMaus = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_burial' }));
  ok('chip hidden when there is no mausoleum line', noMaus.efgVisible === false, noMaus.efgVisible);
}

// ── 5. O&C stacking, capped at the O&C actually quoted ────────────────────
console.log('\n5. O&C stacking caps at the actual fee');
{
  // Burial: Standard Burial Arrangement adds a Lawn Interment O&C well under $1,000.
  const r = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_burial', check: ['qBurialArrange'] }));
  const ocActual = await page.evaluate(() => (window._cemLines || [])
    .filter(l => !l.isDiscount && /Interment|Entombment/i.test(l.label) && !/ECF|Inurn|Recording/i.test(l.label))
    .reduce((a, l) => a + l.amount, 0));
  ok('an interment O&C is on the quote', ocActual > 0, ocActual);
  ok('O&C discount is capped at the actual fee, not $1,000', near(r.disc.ocDiscAmount, Math.min(1000, ocActual)), { oc: r.disc.ocDiscAmount, actual: ocActual });
  ok('total discount = property + capped O&C', near(-r.disc.amount, r.spaceSum * 0.10 + Math.min(1000, ocActual)), r.disc);
  ok('label names the burial O&C', /Burial O&C/.test(r.disc.label), r.disc.label);
  ok('no cremation O&C component', !r.disc.inurnDiscAmount, r.disc.inurnDiscAmount);

  // Cremation: glass-front niche arrangement adds a Niche Inurnment O&C.
  const c = await page.evaluate(() => __T.build({ niche: 10000, mode: 'promo_crem', check: ['qNicheGlass'] }));
  const inActual = await page.evaluate(() => (window._cemLines || [])
    .filter(l => !l.isDiscount && /Inurnment/i.test(l.label) && !/ECF|Recording/i.test(l.label))
    .reduce((a, l) => a + l.amount, 0));
  ok('an inurnment O&C is on the quote', inActual > 0, inActual);
  ok('cremation O&C discount capped at min($500, actual)', near(c.disc.inurnDiscAmount, Math.min(500, inActual)), { d: c.disc.inurnDiscAmount, actual: inActual });
  ok('total = 20% property + capped O&C', near(-c.disc.amount, 2000 + Math.min(500, inActual)), c.disc);
  ok('label names the cremation O&C', /Cremation O&C/.test(c.disc.label), c.disc.label);

  // Two spaces, ONE interment on the quote: the credit is per opening actually purchased (Martice's
  // 2026-09-21 ruling — "10% off the two plots and then 1k off one of the opening and closings"),
  // so this earns a single $1,000, not $1,000 x 2 clamped to the whole interment fee.
  const two = await page.evaluate(() => __T.build({ garden: true, gardenQty: 2, mode: 'promo_burial', check: ['qBurialArrange'] }));
  const ocTwo = await page.evaluate(() => (window._cemLines || [])
    .filter(l => !l.isDiscount && /Interment|Entombment/i.test(l.label) && !/ECF|Inurn|Recording/i.test(l.label))
    .reduce((a, l) => a + l.amount, 0));
  ok('two spaces, one opening: one $1,000 credit, capped at that opening', near(two.disc.ocDiscAmount, Math.min(1000, ocTwo)), { d: two.disc.ocDiscAmount, actual: ocTwo });
}

// ── 6. Property-only mode takes no O&C ────────────────────────────────────
console.log('\n6. Property-only mode');
{
  const r = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_property', check: ['qBurialArrange'] }));
  ok('no O&C component', !r.disc.ocDiscAmount && !r.disc.inurnDiscAmount, r.disc);
  ok('property only, at the burial rate', near(-r.disc.amount, r.spaceSum * 0.10), { amt: r.disc.amount, space: r.spaceSum });

  const n = await page.evaluate(() => __T.build({ niche: 10000, mode: 'promo_property' }));
  ok('a niche under property-only takes the 20% cremation rate', near(-n.disc.amount, 2000), n.disc);
}

// ── 7. ECF is never discounted ────────────────────────────────────────────
console.log('\n7. ECF is never discounted');
{
  const noPromo = await page.evaluate(() => __T.build({ garden: true, maus: 20000 }));
  const promo   = await page.evaluate(() => __T.build({ garden: true, maus: 20000, mode: 'promo_burial', efg: true }));
  ok('the ECF lines are identical with and without the promo', near(noPromo.ecfSum, promo.ecfSum) && promo.ecfSum > 0, { a: noPromo.ecfSum, b: promo.ecfSum });
  ok('the discount base excludes ECF entirely',
     near(-promo.disc.amount, (promo.spaceSum - 20000) * 0.10 + 20000 * 0.25), { amt: promo.disc.amount, space: promo.spaceSum, ecf: promo.ecfSum });
}

// ── 8. Family 45-Day Certificate is untouched ─────────────────────────────
console.log('\n8. Family 45-Day Certificate untouched');
{
  const r = await page.evaluate(() => __T.build({ garden: true, maus: 20000, mode: 'promo_family45', check: ['q2ndRight', 'qBurialArrange'] }));
  ok('still 15% of property', near(-r.disc.amount, r.spaceSum * 0.15), { amt: r.disc.amount, space: r.spaceSum });
  ok('still excludes rights', !near(-r.disc.amount, (r.spaceSum + r.rightsSum) * 0.15), -r.disc.amount);
  ok('still no O&C component', !r.disc.ocDiscAmount && !r.disc.inurnDiscAmount, r.disc);
  ok('label unchanged', r.disc.label === '15% off pre-need property — Family 45-Day Certificate', r.disc.label);
  ok('propDiscPct is 15', r.disc.propDiscPct === 15, r.disc.propDiscPct);
  ok('the E/F/G chip is never offered on the certificate', r.efgVisible === false, r.efgVisible);
}

// ── 9. A quote saved under an earlier month's promo still loads ──────────
console.log('\n9. A quote saved under an earlier promo still loads');
{
  const r = await page.evaluate(async () => {
    __T.reset();
    document.getElementById('qGarden').value = __T.firstGarden();
    // Both persisted shapes: the object form captureDiscountRows() writes today, and the
    // legacy plain-string form restoreDiscountRows() still accepts.
    restoreDiscountRows('cemDiscountList', [{ 'disc-mode': 'promo_burial', 'disc-amt': '', 'disc-note': '' }]);
    cemUpdate();
    await new Promise(r => setTimeout(r, 60));
    const objForm = (window._cemLines || []).find(l => l.isDiscount);
    document.getElementById('cemDiscountList').innerHTML = '';
    // 12/21 (app-gap #16): Q4 Cremation needs a cremation placement; an urn in the lawn space.
    document.getElementById('qUrnArrange').checked = true;
    restoreDiscountRows('cemDiscountList', ['promo_crem']);
    cemUpdate();
    await new Promise(r => setTimeout(r, 60));
    const strForm = (window._cemLines || []).find(l => l.isDiscount);
    return {
      objMode: document.querySelector('#cemDiscountList .disc-mode') ? 'ok' : 'missing',
      objForm, strForm,
      efgPresent: !!document.querySelector('#cemDiscountList .disc-efg'),
    };
  });
  ok('an object-form saved promo row rebuilds and prices', !!r.objForm && r.objForm.amount < 0, r.objForm);
  ok('it recomputes at the September burial rate (10%)', r.objForm.propDiscPct === 10, r.objForm.propDiscPct);
  ok('a legacy string-form saved promo row rebuilds and prices', !!r.strForm && r.strForm.amount < 0, r.strForm);
  ok('it recomputes at the September cremation rate (20%)', r.strForm.propDiscPct === 20, r.strForm.propDiscPct);
  ok('the restored row carries the new E/F/G control', r.efgPresent === true, r.efgPresent);
}

// ── 10. The E/F/G choice survives save/restore ────────────────────────────
console.log('\n10. The E/F/G choice round-trips through a saved quote');
{
  const r = await page.evaluate(async () => {
    await __T.build({ garden: true, maus: 20000, mode: 'promo_burial', efg: true });
    const rows = captureDiscountRows('cemDiscountList');
    document.getElementById('cemDiscountList').innerHTML = '';
    restoreDiscountRows('cemDiscountList', rows);
    cemUpdate();
    await new Promise(r => setTimeout(r, 60));
    return { rows, disc: (window._cemLines || []).find(l => l.isDiscount) };
  });
  ok('the checkbox is captured', r.rows[0]['disc-efg'] === true, r.rows[0]);
  ok('and restored, so the 20% row rate survives', /Row E\/F\/G/.test(r.disc.label), r.disc.label);
}

// ── 11. The Q4 banner text ─────────────────────────────────────────
console.log('\n11. Q4 banner, financing note and discount options');
{
  const t = await page.evaluate(async () => {
    await __T.build({ garden: true, mode: 'promo_burial' });
    const sel = document.querySelector('#cemDiscountList .disc-mode');
    return {
      banner: document.getElementById('aprilPromoNote').innerText,
      fin: document.getElementById('cemFinancingPanel').innerText,
      optgroups: [...sel.querySelectorAll('optgroup')].map(o => o.label),
      options: [...sel.options].map(o => o.value + '\u0000' + o.text),
      cmpOptions: [...document.getElementById('cmpB_discType').options].map(o => o.value + '\u0000' + o.text),
      efgText: (document.querySelector('#cemDiscountList .disc-efg-wrap') || {}).textContent || '',
    };
  });
  ok('banner says Q4 2026, Oct 1 – Jan 31 (extended 2026-12-17)', /Q4 2026 Pre-Need Sales Incentives/.test(t.banner) && /October 1 – January 31/.test(t.banner) && !/December 31/.test(t.banner), t.banner.slice(0, 80));
  ok('banner has no "September", "August" or "July"', !/September|August|July/.test(t.banner), t.banner);
  ok('all six incentive bullets', ['10% off Burial Property', '25% off Select Mausoleum Rows: E, F & G',
      '20% off Cremation Property', '0% Financing for up to 60 Months with 10% or More Down',
      '$1,000 off Burial Opening & Closing', '$500 off Cremation Opening & Closing']
      .every(s => t.banner.indexOf(s) !== -1), t.banner);
  ok('the standing rules are stated', /only applicable to purchases of new Pre-Need property/.test(t.banner) && /ECF must always be paid in full/.test(t.banner), t.banner);
  ok('SECOND RIGHTS exclusion is explicit on the note',
     /Second Rights are NOT included in any property discount/.test(t.banner), t.banner);
  ok('valid through January 31, 2027', /Valid through January 31, 2027/.test(t.banner), t.banner);
  ok('only the discounts are guaranteed, other prices can change (Martice 12/17)',
     /Only these discounts are guaranteed through January 31; all other prices follow the current price list and can change before then\./.test(t.banner), t.banner);
  ok('no-combining rule names management approval before the contract', /management approval BEFORE the contract is written/.test(t.banner), t.banner);
  ok('financing note relabelled Q4', /Q4 Special/.test(t.fin) && /Through January 31, 2027/.test(t.fin) && !/September|August|July/.test(t.fin), t.fin.slice(0, 200));
  ok('financing note states the 11/30 rule (up to 60 months, 10% or more down, ACH)',
     t.fin.indexOf('Q4 Special: 0% financing for up to 60 months with 10% or more down and ACH · Through January 31, 2027') !== -1,
     t.fin.slice(0, 400));
  ok('the discount optgroup is labelled Q4 2026', t.optgroups.some(l => /Q4 2026 Incentives/.test(l)), t.optgroups);
  ok('the discount optgroup ends Jan 31', t.optgroups.some(l => /Q4 2026 Incentives, Oct 1 – Jan 31/.test(l)), t.optgroups);
  ok('a Veteran optgroup exists', t.optgroups.some(l => /Veteran/.test(l)), t.optgroups);
  ok('no discount option still says "September" or "August"', !t.options.some(o => /September|August/.test(o)), t.options.filter(o => /September|August/.test(o)));
  ok('the Row E/F/G chip reads 25%', /Crypt in Row E, F or G — 25%/.test(t.efgText), t.efgText);
  ok('the three incentive modes keep their persisted ids',
     ['promo_burial', 'promo_crem', 'promo_property'].every(v => t.options.some(o => o.split('\u0000')[0] === v)), t.options);
  ok('all three are relabelled Q4',
     t.options.filter(o => /^promo_(burial|crem|property)\u0000/.test(o)).every(o => /Q4 Incentive/.test(o)), t.options);
  ok('the veteran mode is offered, with its DD-214 requirement in the label',
     t.options.some(o => /^promo_veteran\u0000Veteran Space Credit — \$5,995 off one space \(DD-214 required\)$/.test(o)), t.options);
  ok('compare Option B is relabelled Q4 too', !t.cmpOptions.some(o => /September|August/.test(o))
     && t.cmpOptions.filter(o => /^promo_(burial|crem|property)\u0000/.test(o)).every(o => /Q4 Incentive/.test(o)), t.cmpOptions);
  ok('compare Option B offers the veteran mode',
     t.cmpOptions.some(o => /^promo_veteran\u0000Veteran Space Credit/.test(o)), t.cmpOptions);
}

// ══════════════════════════════════════════════════════════════════════════
// VETERAN SPACE CREDIT
// ══════════════════════════════════════════════════════════════════════════

// ── 12. $5,995 off one space, capped at that space's price ────────────────
console.log('\n12. Veteran Space Credit — $5,995 against one space');
{
  // Garden 16 – Sunset Garden, $9,995: a space worth more than the credit.
  const r = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran' }));
  const price = await page.evaluate(() => __T.gardenPrice('16'));
  ok('the fixture space really is $9,995', price === 9995, price);
  ok('a credit line was produced', !!r.disc, r.labels);
  ok('the credit is exactly $5,995', near(-r.disc.amount, 5995), r.disc);
  ok('not the whole space', -r.disc.amount < price, { amt: -r.disc.amount, price });
  ok('label names the credit and the amount', /^Veteran Space Credit — \$5,995 off one space \(/.test(r.disc.label), r.disc.label);
  ok('no property percentage is claimed', r.disc.propDiscPct === null, r.disc.propDiscPct);
  ok('the structured veteran amount is carried on the line', near(r.disc.vetCreditAmount, 5995), r.disc.vetCreditAmount);
  ok('no O&C component', !r.disc.ocDiscAmount && !r.disc.inurnDiscAmount, r.disc);
  ok('it counts as a property discount for the commission worksheet',
     near(r.disc.propertyDiscPortion, 5995), r.disc.propertyDiscPortion);
  ok('the September incentive note is NOT raised by a veteran row on its own', r.noteVisible === false, r.noteVisible);

  // Veterans Garden, $5,995 exactly: the credit is the whole space, never more.
  const v = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'vets', mode: 'promo_veteran' }));
  const vPrice = await page.evaluate(() => __T.gardenPrice('vets'));
  ok('the Veterans Garden space is $5,995', vPrice === 5995, vPrice);
  ok('credit is $5,995 — the entire space', near(-v.disc.amount, 5995), v.disc);
  ok('and never more than the space', -v.disc.amount <= vPrice, { amt: -v.disc.amount, price: vPrice });

  // Garden of Verses, $325: cheaper than the credit, so the credit is capped at the space.
  const c = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'verses_burial', mode: 'promo_veteran' }));
  const cPrice = await page.evaluate(() => __T.gardenPrice('verses_burial'));
  ok('the fixture space is $325', cPrice === 325, cPrice);
  ok('credit is capped at the price of the one space', near(-c.disc.amount, 325), c.disc);
  ok('the label reports the capped amount, not $5,995', /\$325 off one space/.test(c.disc.label), c.disc.label);
  ok('the total never goes negative from the credit', c.total > 0, c.total);
}

// ── 13. Niche only, crypt only, and the highest-priced space wins ─────────
console.log('\n13. Niche, crypt, and picking the highest-priced single space');
{
  const n = await page.evaluate(() => __T.build({ niche: 10000, mode: 'promo_veteran' }));
  ok('a niche alone earns the credit', near(-n.disc.amount, 5995), n.disc);
  ok('the niche ECF is untouched', near(n.ecfSum, 1000), n.ecfSum);

  const nSmall = await page.evaluate(() => __T.build({ niche: 4000, mode: 'promo_veteran' }));
  ok('a $4,000 niche caps the credit at $4,000', near(-nSmall.disc.amount, 4000), nSmall.disc);

  const m = await page.evaluate(() => __T.build({ maus: 20000, mode: 'promo_veteran' }));
  ok('a crypt alone earns the credit', near(-m.disc.amount, 5995), m.disc);
  ok('the E/F/G chip is never offered on a veteran row', m.efgVisible === false, m.efgVisible);

  // Several kinds present, all cheaper than the credit: the HIGHEST-priced one is credited,
  // and only one of them — this is the assertion that would catch a sum-of-spaces bug.
  const mix = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'verses_burial', niche: 1500, maus: 2500, mode: 'promo_veteran' }));
  ok('the highest-priced single space is credited', near(-mix.disc.amount, 2500), mix.disc);
  ok('and NOT the sum of the three spaces', !near(-mix.disc.amount, 325 + 1500 + 2500), -mix.disc.amount);

  // Quantity is deliberately ignored: one credit is one veteran, one space.
  const two = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', gardenQty: 2, mode: 'promo_veteran' }));
  ok('two spaces still earn ONE credit', near(-two.disc.amount, 5995), two.disc);

  // A space the family already owns is not on the quote and cannot be credited.
  const owned = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran', own: ['qSpaceOwned'] }));
  ok('an already-owned space earns no credit', !owned.disc, owned.disc);
}

// ── 14. The credit never touches ECF, O&C, merchandise or 2nd rights ──────
console.log('\n14. What the credit must never touch');
{
  const base = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', check: ['q2ndRight', 'qBurialArrange'] }));
  const vet  = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran', check: ['q2ndRight', 'qBurialArrange'] }));
  ok('the fixture carries a 2nd right', vet.rightsSum > 0, vet.rightsSum);
  ok('the fixture carries an O&C charge', vet.burialOC > 0, vet.burialOC);
  ok('the fixture carries taxable merchandise', vet.merchSum > 0, vet.merchSum);
  ok('the credit is still exactly $5,995 with all of it present', near(-vet.disc.amount, 5995), vet.disc);
  ok('ECF is identical with and without the credit', near(base.ecfSum, vet.ecfSum) && vet.ecfSum > 0, { a: base.ecfSum, b: vet.ecfSum });
  ok('the O&C lines are identical', near(base.burialOC, vet.burialOC), { a: base.burialOC, b: vet.burialOC });
  ok('the merchandise lines are identical', near(base.merchSum, vet.merchSum), { a: base.merchSum, b: vet.merchSum });
  ok('the 2nd-right lines are identical', near(base.rightsSum, vet.rightsSum), { a: base.rightsSum, b: vet.rightsSum });
  ok('the whole quote drops by exactly the credit', near(base.total - vet.total, 5995), { base: base.total, vet: vet.total });
}

// ── 15. DD-214 attestation ────────────────────────────────────────────────
console.log('\n15. DD-214 attestation chip');
{
  const off = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran' }));
  ok('the chip is shown on a veteran row', off.ddVisible === true, off.ddVisible);
  ok('unchecked: the red "DD-214 required" hint is shown', off.ddHintVisible === true, off.ddHintVisible);
  ok('unchecked: the printed line reads "(DD-214 required)"', /\(DD-214 required\)$/.test(off.disc.label), off.disc.label);
  ok('unchecked: the credit still computes', near(-off.disc.amount, 5995), off.disc);

  const on = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran', dd214: true }));
  ok('checked: the hint is gone', on.ddHintVisible === false, on.ddHintVisible);
  ok('checked: the chip is marked attested', on.ddOnClass === true, on.ddOnClass);
  ok('checked: the printed line reads "(DD-214 on file)"', /\(DD-214 on file\)$/.test(on.disc.label), on.disc.label);
  ok('checked: the customer-facing label is the one the sheet specifies',
     on.disc.label === 'Veteran Space Credit — $5,995 off one space (DD-214 on file)', on.disc.label);
  ok('checking the box does not change the money', near(off.disc.amount, on.disc.amount), { a: off.disc.amount, b: on.disc.amount });

  const other = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_burial' }));
  ok('the chip is hidden on a non-veteran row', other.ddVisible === false, other.ddVisible);
  ok('and so is the hint', other.ddHintVisible === false, other.ddHintVisible);
}

// ── 16. Save → reload restores the mode AND the DD-214 flag ───────────────
console.log('\n16. A saved veteran row round-trips through the quote store');
{
  const r = await page.evaluate(async () => {
    await __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran', dd214: true });
    // Exactly what captureCemState() persists for the discount panel, and exactly what a
    // reload feeds back in. Fake Firebase only — nothing here writes to production.
    const rows = captureDiscountRows('cemDiscountList');
    document.getElementById('cemDiscountList').innerHTML = '';
    cemUpdate();
    await new Promise(r => setTimeout(r, 60));
    const cleared = (window._cemLines || []).find(l => l.isDiscount) || null;
    restoreDiscountRows('cemDiscountList', rows);
    cemUpdate();
    await new Promise(r => setTimeout(r, 60));
    const row = document.querySelector('#cemDiscountList .disc-row');
    return {
      rows, cleared,
      mode: row.querySelector('.disc-mode').value,
      dd: (row.querySelector('.disc-dd214') || {}).checked === true,
      hint: (row.querySelector('.disc-dd214-hint') || { style: {} }).style.display,
      disc: (window._cemLines || []).find(l => l.isDiscount) || null,
    };
  });
  ok('the mode is captured', r.rows[0]['disc-mode'] === 'promo_veteran', r.rows[0]);
  ok('the DD-214 flag is captured', r.rows[0]['disc-dd214'] === true, r.rows[0]);
  ok('clearing the panel really did drop the credit first', r.cleared === null, r.cleared);
  ok('the restored row carries the veteran mode', r.mode === 'promo_veteran', r.mode);
  ok('the restored row brings the DD-214 flag back', r.dd === true, r.dd);
  ok('so the hint stays hidden after the reload', r.hint === 'none', r.hint);
  ok('and the credit reprices to $5,995', near(-r.disc.amount, 5995), r.disc);
  ok('with the attested label', /\(DD-214 on file\)$/.test(r.disc.label), r.disc.label);

  // An unattested row round-trips as unattested — the flag is not defaulted on.
  const u = await page.evaluate(async () => {
    await __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran' });
    const rows = captureDiscountRows('cemDiscountList');
    document.getElementById('cemDiscountList').innerHTML = '';
    restoreDiscountRows('cemDiscountList', rows);
    cemUpdate();
    await new Promise(r => setTimeout(r, 60));
    return {
      dd: (document.querySelector('#cemDiscountList .disc-dd214') || {}).checked === true,
      disc: (window._cemLines || []).find(l => l.isDiscount) || null,
    };
  });
  ok('an unattested row is captured as unattested', u.dd === false, u.dd);
  ok('and restores reading "(DD-214 required)"', /\(DD-214 required\)$/.test(u.disc.label), u.disc.label);
}

// ── 17. At-Need ───────────────────────────────────────────────────────────
console.log('\n17. The credit works on an At-Need quote');
{
  const r = await page.evaluate(() => __T.build({ atneed: true, garden: true, gardenKey: '16', mode: 'promo_veteran', dd214: true, check: ['qBurialArrange'] }));
  ok('the quote really is At-Need', r.quoteType === 'atneed', r.quoteType);
  ok('the Discounts panel is available at At-Need', r.discPanelVisible === true, r.discPanelVisible);
  ok('the credit is $5,995 at At-Need too', near(-r.disc.amount, 5995), r.disc);
  ok('the September Pre-Need note is not shown on an At-Need quote', r.noteVisible === false, r.noteVisible);
  ok('the commission worksheet sees it as a property discount',
     near(r.propTotal, r.spaceSum - 5995), { propTotal: r.propTotal, space: r.spaceSum });

  // The monthly incentives are still Pre-Need only: switching to At-Need drops such a row.
  const dropped = await page.evaluate(async () => {
    await __T.build({ garden: true, mode: 'promo_burial' });
    const before = document.querySelectorAll('#cemDiscountList .disc-row').length;
    const an = document.getElementById('cemTypeAN');
    an.checked = true; cemQuoteTypeChange();
    await new Promise(r => setTimeout(r, 60));
    return { before, after: document.querySelectorAll('#cemDiscountList .disc-row').length };
  });
  ok('a monthly-incentive row is dropped when the quote turns At-Need',
     dropped.before === 1 && dropped.after === 0, dropped);

  const kept = await page.evaluate(async () => {
    await __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran', dd214: true });
    const an = document.getElementById('cemTypeAN');
    an.checked = true; cemQuoteTypeChange();
    await new Promise(r => setTimeout(r, 80));
    const row = document.querySelector('#cemDiscountList .disc-row');
    return {
      rows: document.querySelectorAll('#cemDiscountList .disc-row').length,
      mode: row ? row.querySelector('.disc-mode').value : null,
      dd: row ? (row.querySelector('.disc-dd214') || {}).checked === true : null,
      disc: (window._cemLines || []).find(l => l.isDiscount) || null,
    };
  });
  ok('a veteran row SURVIVES the switch to At-Need', kept.rows === 1 && kept.mode === 'promo_veteran', kept);
  ok('with its DD-214 attestation intact', kept.dd === true, kept.dd);
  ok('and it is still priced', !!kept.disc && near(-kept.disc.amount, 5995), kept.disc);
}

// ── 18. It does not combine with the monthly incentive — warn, not block ──
console.log('\n18. Veteran + monthly incentive raises a warning');
{
  const r = await page.evaluate(async () => {
    await __T.build({ garden: true, gardenKey: '16', mode: 'promo_burial' });
    addCemDiscount();
    const rows = document.querySelectorAll('#cemDiscountList .disc-row');
    const row = rows[rows.length - 1];
    row.querySelector('.disc-mode').value = 'promo_veteran';
    cemDiscModeChange(row.querySelector('.disc-mode'));
    cemUpdate();
    await new Promise(r => setTimeout(r, 60));
    const warn = document.getElementById('cemVetPromoWarn');
    const discs = (window._cemLines || []).filter(l => l.isDiscount);
    return { visible: warn.style.display === 'block', text: warn.textContent, discs };
  });
  ok('the warning is shown', r.visible === true, r.text);
  ok('it names the conflict', /does not combine/i.test(r.text) && /Veteran Space Credit/.test(r.text), r.text);
  ok('but nothing is blocked — both discounts still price', r.discs.length === 2, r.discs.map(d => d.label));
  ok('the veteran credit is still $5,995', r.discs.some(d => near(-d.amount, 5995)), r.discs);

  const solo = await page.evaluate(() => __T.build({ garden: true, gardenKey: '16', mode: 'promo_veteran' }));
  ok('a veteran row alone raises no warning', solo.warnVisible === false, solo.warnText);
  const promoSolo = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_burial' }));
  ok('an incentive row alone raises no warning', promoSolo.warnVisible === false, promoSolo.warnText);

  const anWarn = await page.evaluate(() => __T.build({ atneed: true, garden: true, mode: 'promo_burial' }));
  ok('a monthly incentive added on an At-Need quote is flagged as ineligible',
     anWarn.warnVisible === true && /At-Need property is not eligible/.test(anWarn.warnText), anWarn.warnText);
}

// ── 19. Compare Option B, and the RIC's compact label ────────────────────
console.log('\n19. Compare Option B + the RIC contract label');
{
  const b = await page.evaluate(async () => {
    const out = {};
    const set = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; } };
    const g = document.getElementById('cmpB_garden');
    const opt = [...g.options].find(o => (o.value || '').split('|')[0] === '16');
    out.optPrice = opt ? parseFloat(opt.value.split('|')[1]) : 0;
    g.value = opt.value;
    ['cmpB_niche', 'cmpB_maus'].forEach(id => set(id, ''));
    const mir = document.getElementById('cmpB_mirror'); if (mir) mir.checked = false;
    const own = document.getElementById('cmpB_spaceOwned'); if (own) own.checked = false;
    set('cmpB_discType', 'promo_veteran');
    const res = calcBTotal();
    out.disc = res.lines.filter(l => l.isDiscount).map(l => ({ label: l.label, amount: l.amount }));

    // Cheap space: the credit caps at the space price on the compare side too.
    const cheap = [...g.options].find(o => (o.value || '').split('|')[0] === 'rose_urn');
    g.value = cheap.value;
    out.cheapPrice = parseFloat(cheap.value.split('|')[1]);
    out.cheapDisc = calcBTotal().lines.filter(l => l.isDiscount).map(l => ({ label: l.label, amount: l.amount }));

    // Owned space: nothing to credit.
    g.value = opt.value;
    if (own) own.checked = true;
    out.ownedDisc = calcBTotal().lines.filter(l => l.isDiscount).length;
    if (own) own.checked = false;
    set('cmpB_discType', '');
    calcBTotal();
    return out;
  });
  ok('Option B has the $9,995 garden', b.optPrice === 9995, b.optPrice);
  ok('Option B credits $5,995', b.disc.length === 1 && near(-b.disc[0].amount, 5995), b.disc);
  ok('with a label a family can read', b.disc.length === 1 && /^Veteran Space Credit — \$5,995 off one space$/.test(b.disc[0].label), b.disc);
  ok('Option B caps the credit at a cheaper space', b.cheapDisc.length === 1 && near(-b.cheapDisc[0].amount, b.cheapPrice), b.cheapDisc);
  ok('Option B credits nothing on an already-owned space', b.ownedDisc === 0, b.ownedDisc);

  // The RIC's compactDiscLabel is a closure inside generateRICContractCore, so it is lifted
  // out of the function source and exercised directly. Read-only: no contract is generated.
  const ric = await page.evaluate(() => {
    const src = generateRICContractCore.toString();
    const i = src.indexOf('function compactDiscLabel');
    let depth = 0, end = i;
    for (let k = src.indexOf('{', i); k < src.length; k++) {
      if (src[k] === '{') depth++;
      else if (src[k] === '}') { depth--; if (!depth) { end = k; break; } }
    }
    const fn = new Function('sanitizeForPdf', src.slice(i, end + 1) + '\nreturn compactDiscLabel;')(s => s);
    return {
      vet:  fn({ vetCreditAmount: 5995, propDiscPct: null, label: 'Veteran Space Credit — $5,995 off one space (DD-214 on file)' }),
      capped: fn({ vetCreditAmount: 325, propDiscPct: null, label: 'Veteran Space Credit — $325 off one space (DD-214 required)' }),
      promo: fn({ propDiscPct: 10, ocDiscAmount: 1000, inurnDiscAmount: 0, label: '10% off burial property + −$1,000 Burial O&C' }),
      plain: fn({ label: 'Courtesy Discount' }),
      noField: fn({ label: 'Veteran Space Credit — $5,995 off one space (DD-214 on file)' }),
    };
  });
  ok('the RIC label names the veteran credit and its amount', ric.vet === 'Veteran Credit $5,995', ric.vet);
  ok('and fits the RIC field (28 chars)', ric.vet.length <= 28, ric.vet.length);
  ok('a capped credit reports its real amount', ric.capped === 'Veteran Credit $325', ric.capped);
  ok('the monthly-incentive label is unchanged', ric.promo === '10% Prop Disc + $1k O/C Disc', ric.promo);
  ok('a plain discount label is unchanged', ric.plain === 'Courtesy Discount', ric.plain);
  ok('without the structured field the 28-char fallback would truncate mid-number — which is why it exists',
     /^Veteran Space Credit/.test(ric.noField) && ric.noField.length === 28 && !/5,995/.test(ric.noField), ric.noField);
}

// ── 20. Every cremation placement is 20% on every Q4 row (2026-11-29) ─────
// Martice: "its cremation placement so any cremation placement would be fully discounted by 20%
// through the end of the year". An urn-only ground space used to take the 10% burial rate on
// the Burial and Property Only rows (audit CEM13: Lake Urn Garden at 10%). Full-body property
// (lawn, lawn crypt, Veterans gardens) keeps 10%; Rows E/F/G keep 25% (section 4).
console.log('\n20. Cremation placements are 20% on every Q4 row');
{
  const CREM = ['lake_urn', 'rose_urn', 'coh_cremorial', 'verses_burial', 'verses_niches', 'scatter_rose', 'scatter_eternal', 'scatter_ossuary'];
  for (const key of CREM) {
    for (const mode of ['promo_burial', 'promo_crem', 'promo_property']) {
      const r = await page.evaluate(([k, m]) => __T.build({ garden: true, gardenKey: k, mode: m }), [key, mode]);
      const price = await page.evaluate(k => __T.gardenPrice(k), key);
      ok(key + ' on ' + mode + ': 20% of the space',
         !!r.disc && price > 0 && near(-r.disc.amount + (r.disc.ocDiscAmount || 0) + (r.disc.inurnDiscAmount || 0), price * 0.20) && r.disc.propDiscPct === 20,
         { disc: r.disc && { amount: r.disc.amount, pct: r.disc.propDiscPct, label: r.disc.label }, price });
    }
  }
  const lake = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'lake_urn', mode: 'promo_property' }));
  ok('Lake Urn Garden on Property Only is labelled cremation property', /20% off cremation property/.test(lake.disc.label) && !/burial property/.test(lake.disc.label), lake.disc.label);
  ok('Lake Urn Garden ECF is still never discounted', lake.ecfSum > 0 && near(-lake.disc.amount, lake.spaceSum * 0.20), { ecf: lake.ecfSum, d: lake.disc.amount, s: lake.spaceSum });
  for (const key of ['6_good', 'lawn_crypt', 'vets', '16']) {
    for (const mode of ['promo_burial', 'promo_property']) {
      const r = await page.evaluate(([k, m]) => __T.build({ garden: true, gardenKey: k, mode: m }), [key, mode]);
      ok('full-body ' + key + ' on ' + mode + ' stays 10%', !!r.disc && r.disc.propDiscPct === 10, r.disc && r.disc.label);
    }
  }
  // O&C on an urn garden: the $500 CREMATION credit for the inurnment, never the $1,000 burial one.
  const ua = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'lake_urn', mode: 'promo_burial', check: ['qUrnArrange'] }));
  const inActual = await page.evaluate(() => (window._cemLines || [])
    .filter(l => !l.isDiscount && /Inurnment/i.test(l.label) && !/ECF|Recording/i.test(l.label))
    .reduce((a, l) => a + l.amount, 0));
  ok('urn package on a Lake Urn Garden puts an inurnment on the quote', inActual > 0, inActual);
  ok('Burial row + urn garden: $500 cremation O&C credit', near(ua.disc.inurnDiscAmount, Math.min(500, inActual)) && !ua.disc.ocDiscAmount, ua.disc);
  ok('and the label says Cremation O&C, not Burial O&C', /Cremation O&C/.test(ua.disc.label) && !/Burial O&C/.test(ua.disc.label), ua.disc.label);
  ok('total = 20% of the space + the cremation O&C', near(-ua.disc.amount, ua.spaceSum * 0.20 + Math.min(500, inActual)), ua.disc);
  const uc = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'lake_urn', mode: 'promo_crem', check: ['qUrnArrange'] }));
  ok('Cremation row + urn garden prices the same as the Burial row', near(uc.disc.amount, ua.disc.amount), { crem: uc.disc.amount, burial: ua.disc.amount });
  const up = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'lake_urn', mode: 'promo_property', check: ['qUrnArrange'] }));
  ok('Property Only + urn garden: 20%, no O&C credit', near(-up.disc.amount, up.spaceSum * 0.20) && !up.disc.inurnDiscAmount && !up.disc.ocDiscAmount, up.disc);
  // A lawn space under the Burial row keeps its $1,000 burial credit and gets no cremation credit.
  const lawn = await page.evaluate(() => __T.build({ garden: true, mode: 'promo_burial', check: ['qBurialArrange'] }));
  ok('lawn + burial package: burial O&C only', lawn.disc.ocDiscAmount > 0 && !lawn.disc.inurnDiscAmount, lawn.disc);
  // Compare Option B follows the same rule.
  const b = await page.evaluate(() => {
    const g = document.getElementById('cmpB_garden');
    const pick = k => { g.value = [...g.options].find(o => (o.value || '').split('|')[0] === k).value; };
    ['cmpB_niche', 'cmpB_maus'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
    const mir = document.getElementById('cmpB_mirror'); if (mir) mir.checked = false;
    const own = document.getElementById('cmpB_spaceOwned'); if (own) own.checked = false;
    const out = {};
    for (const [k, m] of [['lake_urn', 'promo_property'], ['lake_urn', 'promo_burial'], ['8', 'promo_property']]) {
      pick(k); document.getElementById('cmpB_discType').value = m;
      const d = calcBTotal().lines.filter(l => l.isDiscount);
      out[k + '|' + m] = { amt: d.length ? -d[0].amount : 0, price: parseFloat(g.value.split('|')[1]), label: d.length ? d[0].label : '' };
    }
    document.getElementById('cmpB_discType').value = ''; g.value = ''; calcBTotal();
    return out;
  });
  ok('Compare B: Lake Urn Garden on Property Only is 20%', near(b['lake_urn|promo_property'].amt, b['lake_urn|promo_property'].price * 0.20), b['lake_urn|promo_property']);
  ok('Compare B: Lake Urn Garden on the Burial row is at least 20% of the space', b['lake_urn|promo_burial'].amt >= b['lake_urn|promo_burial'].price * 0.20 - 0.5 && /Cremation/.test(b['lake_urn|promo_burial'].label), b['lake_urn|promo_burial']);
  ok('Compare B: a lawn space on Property Only stays 10%', near(b['8|promo_property'].amt, b['8|promo_property'].price * 0.10), b['8|promo_property']);
}

// ── 21. New property only; O&C credit needs a matching new space (2026-11-29) ──
// Q4 memo: promotions apply to NEW property only, and the $1,000 burial / $500 cremation O&C
// credit comes only WITH matching new property, one credit per O&C purchased. The Family 45-Day
// Certificate is a family member pre-arranging a NEW space within 45 days of the passing.
// Audit CEM15: an owned $6,995 space with only 2nd/3rd rights on the quote took 15% ($1,049.25).
console.log('\n21. Owned spaces earn nothing; O&C credit needs a matching new space');
{
  // CEM15 exactly: Garden 23 owned, 2nd + 3rd right, Family 45-Day.
  const c15 = await page.evaluate(() => __T.build({ garden: true, gardenKey: '23', mode: 'promo_family45', own: ['qSpaceOwned'], check: ['q2ndRight', 'q3rdRight'] }));
  ok('CEM15: owned space + rights only, Family 45-Day gives nothing', !c15.disc, c15.disc);
  // Garden 23 is $7,995 from 12/1/2026 (Ray 11/18), so each right is $3,997.50.
  ok('CEM15: the rights are still priced (2 x $3,997.50)', near(c15.rightsSum, 7995), c15.rightsSum);
  ok('CEM15: the owned space itself is not on the quote', c15.spaceSum === 0, c15.spaceSum);
  for (const mode of ['promo_burial', 'promo_crem', 'promo_property']) {
    const r = await page.evaluate(m => __T.build({ garden: true, gardenKey: '23', mode: m, own: ['qSpaceOwned'], check: ['q2ndRight'] }), mode);
    ok('owned space + 2nd right on ' + mode + ': no Q4 discount', !r.disc, r.disc);
  }
  // Owned space, burial package (an interment) on the Burial row: no property, so no O&C credit.
  const ob = await page.evaluate(() => __T.build({ garden: true, gardenKey: '23', mode: 'promo_burial', own: ['qSpaceOwned'], check: ['qBurialArrange'] }));
  ok('owned space + burial package: no $1,000 O&C credit', !ob.disc, ob.disc);
  // Owned urn garden + urn package on the Burial row: no $500 cremation credit either.
  const ou = await page.evaluate(() => __T.build({ garden: true, gardenKey: 'lake_urn', mode: 'promo_burial', own: ['qSpaceOwned'], check: ['qUrnArrange'] }));
  ok('owned urn garden + urn package: no cremation O&C credit', !ou.disc, ou.disc);
  // Owned niche, glass arrangement (niche inurnment) on the Cremation row and on Family 45-Day.
  for (const mode of ['promo_crem', 'promo_family45']) {
    const r = await page.evaluate(m => __T.build({ niche: 10000, mode: m, own: ['qNicheOwned'], check: ['qNicheGlass'] }), mode);
    ok('owned niche on ' + mode + ': nothing', !r.disc, r.disc);
  }
  // Owned ground space + a NEW niche on Family 45-Day: 15% of the niche only.
  const mix = await page.evaluate(() => __T.build({ garden: true, gardenKey: '23', niche: 10000, mode: 'promo_family45', own: ['qSpaceOwned'] }));
  ok('owned space + new niche, Family 45-Day: 15% of the niche only', !!mix.disc && near(-mix.disc.amount, 1500), mix.disc);
  // A new space is still discounted as before (the regression guard).
  const nw = await page.evaluate(() => __T.build({ garden: true, gardenKey: '23', mode: 'promo_family45' }));
  ok('a NEW Garden 23 space still takes 15%', !!nw.disc && near(-nw.disc.amount, 7995 * 0.15), nw.disc);

  // O&C with no new space at all: used to earn one credit from a floor of 1.
  const bOnly = await page.evaluate(() => __T.build({ mode: 'promo_burial', check: ['qOCLawnSingle'] }));
  const bOC = await page.evaluate(() => (window._cemLines || []).filter(l => /Interment/i.test(l.label) && !l.isDiscount).length);
  ok('a lawn interment is on the quote', bOC > 0, bOC);
  ok('Burial row, interment only, no new space: no $1,000 credit', !bOnly.disc, bOnly.disc);
  const cOnly = await page.evaluate(() => __T.build({ mode: 'promo_crem', check: ['qOCNiche'] }));
  const cOC = await page.evaluate(() => (window._cemLines || []).filter(l => /Inurnment/i.test(l.label) && !l.isDiscount).length);
  ok('a niche inurnment is on the quote', cOC > 0, cOC);
  ok('Cremation row, niche inurnment only, no new niche: no $500 credit', !cOnly.disc, cOnly.disc);
  // A NEW crypt matches an entombment.
  const crypt = await page.evaluate(() => __T.build({ maus: 20000, mode: 'promo_burial', check: ['qOCMaus'] }));
  ok('new crypt + entombment: the $1,000 burial credit', !!crypt.disc && crypt.disc.ocDiscAmount > 0, crypt.disc);
  // __T.reset() does not clear the standalone O&C boxes; clear the three ticked above.
  await page.evaluate(() => ['qOCLawnSingle', 'qOCNiche', 'qOCMaus'].forEach(id => { document.getElementById(id).checked = false; }));
  // One credit per opening, capped at the new spaces: 2 spaces + 2 interments = 2 credits, and
  // 2 spaces + 1 interment = 1 credit (the package quantity is set explicitly both times).
  const byOpenings = n => page.evaluate(n => {
    __T.reset();
    document.getElementById('qGarden').value = __T.firstGarden();
    document.getElementById('qGardenQty').value = '2';
    document.getElementById('qBurialArrange').checked = true;
    document.getElementById('qBurialArrangeQty').value = String(n);
    addCemDiscount();
    const row = document.querySelector('#cemDiscountList .disc-row');
    row.querySelector('.disc-mode').value = 'promo_burial'; cemDiscModeChange(row.querySelector('.disc-mode'));
    cemUpdate(); cemUpdate();
    const d = (window._cemLines || []).find(l => l.isDiscount);
    const unit = bwFee('OC:lawn_single');
    document.getElementById('qBurialArrangeQty').value = '1';
    return d ? { oc: d.ocDiscAmount, label: d.label, unit } : null;
  }, n);
  const o1 = await byOpenings(1), o2 = await byOpenings(2);
  ok('2 new spaces + 1 interment: one credit', !!o1 && near(o1.oc, Math.min(1000, o1.unit)), o1);
  ok('2 new spaces + 2 interments: two credits', !!o2 && near(o2.oc, 2 * Math.min(1000, o2.unit)) && /× 2 openings/.test(o2.label), o2);

  // Compare Option B follows: an owned space earns nothing on any promo.
  const cb = await page.evaluate(() => {
    const g = document.getElementById('cmpB_garden');
    g.value = [...g.options].find(o => (o.value || '').split('|')[0] === '23').value;
    ['cmpB_niche', 'cmpB_maus'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
    const mir = document.getElementById('cmpB_mirror'); if (mir) mir.checked = false;
    const own = document.getElementById('cmpB_spaceOwned'); own.checked = true;
    const std = document.getElementById('cmpB_stdBurial'); if (std) std.checked = true;
    const out = {};
    for (const m of ['promo_family45', 'promo_burial', 'promo_crem', 'promo_property']) {
      document.getElementById('cmpB_discType').value = m;
      out[m] = calcBTotal().lines.filter(l => l.isDiscount).length;
    }
    own.checked = false;
    document.getElementById('cmpB_discType').value = 'promo_family45';
    // 12/21 (batch 2): the compare panel's Family 45-Day needs a date of passing on day 1-45, as the builder's does.
    { const t = new Date(Date.now() - 10 * 864e5); document.getElementById('cmpB_f45Date').value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
    out.newSpace = calcBTotal().lines.filter(l => l.isDiscount).map(l => -l.amount)[0] || 0;
    if (std) std.checked = false;
    document.getElementById('cmpB_discType').value = ''; g.value = ''; calcBTotal();
    return out;
  });
  ok('Compare B: owned space, no discount on any promo', cb.promo_family45 === 0 && cb.promo_burial === 0 && cb.promo_crem === 0 && cb.promo_property === 0, cb);
  ok('Compare B: a new space still takes Family 45-Day 15%', near(cb.newSpace, 7995 * 0.15), cb.newSpace);
}

// ── 22. One vault setting per vault, whatever the click order (2026-11-29) ──
// 4d47e324 fixed "package vault unticked, THEN a list vault added". The other order (list vault
// added while the package vault is ticked, THEN the package vault unticked) kept the auto-ticked
// standalone setting and billed $685 twice. The auto setting now follows the package.
console.log('\n22. Vault setting billed once, either click order');
{
  const scen = async (steps) => page.evaluate(async (steps) => {
    __T.reset();
    vaultItems = []; vaultRender(); if (typeof _bwClearAutoSettings === 'function') _bwClearAutoSettings();
    ['qSettingBurial', 'qSettingCrem'].forEach(id => { document.getElementById(id).checked = false; });
    ['qSettingBurialQty', 'qSettingCremQty', 'qBurialArrangeQty'].forEach(id => { document.getElementById(id).value = '1'; });
    ['qBAItemVault', 'qBAItemSetting', 'qBAItemRecording', 'qBAItemOC'].forEach(id => { document.getElementById(id).checked = true; });
    document.getElementById('qGarden').value = __T.firstGarden();
    document.getElementById('qBurialArrange').checked = true;
    cemUpdate();
    const out = [];
    const settings = () => (window._cemLines || []).filter(l => /^Burial Vault Setting/.test(l.label)).reduce((a, l) => a + l.amount, 0) / 685;
    for (const s of steps) {
      if (s === 'add') { const v = document.getElementById('qVault'); v.value = '3985'; vaultAdd(); }
      else if (s === 'untickPkg') { document.getElementById('qBAItemVault').checked = false; cemUpdate(); }
      else if (s === 'tickPkg') { document.getElementById('qBAItemVault').checked = true; cemUpdate(); }
      else if (s === 'remove') { vaultRemove(0); }
      else if (s === 'handTick') { const cb = document.getElementById('qSettingBurial'); cb.checked = true; cb.dispatchEvent(new Event('change')); cemUpdate(); }
      out.push(settings());
    }
    vaultItems = []; vaultRender(); if (typeof _bwClearAutoSettings === 'function') _bwClearAutoSettings();
    document.getElementById('qSettingBurial').checked = false;
    document.getElementById('qBAItemVault').checked = true;
    document.getElementById('qVault').value = '';
    return out;
  }, steps);
  const a = await scen(['add', 'untickPkg', 'tickPkg']);
  ok('package vault + list vault: two settings (two vaults)', a[0] === 2, a);
  ok('then the package vault unticked: ONE setting', a[1] === 1, a);
  ok('package vault ticked again: two settings again', a[2] === 2, a);
  const b = await scen(['untickPkg', 'add', 'tickPkg']);
  ok('package vault unticked first, then a list vault: one setting (the 4d47e324 order)', b[0] === 1 && b[1] === 1, b);
  ok('re-ticking the package vault: two settings', b[2] === 2, b);
  const c = await scen(['add', 'untickPkg', 'remove']);
  ok('list vault removed: its auto setting goes with it', c[2] === 1, c);
  const d = await scen(['handTick', 'add', 'untickPkg']);
  ok('a hand-ticked setting stays the counselor\'s', d[2] === 2, d);
}


ok('no page errors', errs.length === 0, errs);

await ctx.close();
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
