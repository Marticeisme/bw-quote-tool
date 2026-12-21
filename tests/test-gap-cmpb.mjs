// Compare panel (Option B) parity with the main builder (app-gap batch 2, 12/21). Option B has its
// own one-row discount picker; it still had the three batch-1 bugs, and now also follows the 12/18
// rulings the builder follows:
//   - "Exempt only" (and "10% off Services") never comes off the ECF or 2nd/3rd rights, and stops
//     at the exempt items (no spill onto taxed merchandise) (gap #3, Martice 12/21 "cap it at the
//     exempt total");
//   - Family 45-Day needs a date of passing on day 1-45 and excludes private estates (gap #4);
//   - at need, every pre-need promotion gives $0; the Veteran Space Credit still applies (gap #5);
//   - Q4 Cremation only on cremation placements (gap #16);
//   - a Garden 21 lawn crypt's Standard Burial carries no vault and no setting (gap #11).
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near } = await openCem();

const B = (o) => page.evaluate((o) => {
  __G.fresh();
  if (o.atneed) { document.getElementById('cemTypeAN').checked = true; cemQuoteTypeChange(); }
  const g = document.getElementById('cmpB_garden');
  g.value = [...g.options].find((x) => new RegExp(o.garden || '^Garden 19').test(x.text)).value;
  document.getElementById('cmpB_stdBurial').checked = !!o.burial;
  document.getElementById('cmpB_stdUrn').checked = !!o.urn;
  document.getElementById('cmpB_2ndRight').checked = !!o.second;
  document.getElementById('cmpB_discType').value = o.disc || '';
  document.getElementById('cmpB_discAmt').value = o.amt != null ? String(o.amt) : '';
  const d = document.getElementById('cmpB_f45Date');
  if (d) {
    if (o.days != null) { const t = new Date(Date.now() - o.days * 864e5); d.value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
    else d.value = '';
  }
  const r = calcBTotal();
  const disc = r.lines.filter((l) => l.isDiscount).reduce((s, l) => s - l.amount, 0);
  const taxable = r.lines.filter((l) => l.taxable && !l.isDiscount).reduce((s, l) => s + l.amount, 0);
  return { total: r.total, tax: r.tax, disc, taxable, labels: r.lines.map((l) => l.label + ' ' + l.amount),
           note: (document.getElementById('cmpB_discNote') || {}).textContent || '',
           dateShown: !!document.getElementById('cmpB_f45Wrap') && document.getElementById('cmpB_f45Wrap').style.display !== 'none' };
}, o);

console.log('\n1. Exempt only never takes the ECF or rights, and never spills');
{
  const r = await B({ burial: true, disc: 'pct_svc', amt: 10 });
  ok('10% exempt on G19 + burial = 10% of (8,995 + 235 + 1,535) = -$1,076.50 (ECF not in it)', near(r.disc, 1076.5), r.disc);
  const r2 = await B({ second: true, disc: 'pct_svc', amt: 10 });
  ok('2nd right not in the exempt base: 10% of 8,995 only', near(r2.disc, 899.5), r2.disc);
  const r3 = await B({ burial: true, disc: 'flat_svc', amt: 50000 });
  ok('$50,000 exempt stops at the exempt items (10,765)', near(r3.disc, 10765), r3.disc);
  ok('tax untouched by an exempt discount', near(r3.tax, Math.round(r3.taxable * 0.104 * 100) / 100), { tax: r3.tax, taxable: r3.taxable });
  ok('staff note says how much was not applied', /not applied/i.test(r3.note), r3.note);
  const r4 = await B({ burial: true, disc: 'pct10_svc' });
  ok('"10% off Services" follows the same base', near(r4.disc, 1076.5), r4.disc);
}

console.log('\n2. Family 45-Day: date of passing and estates');
{
  const blank = await B({ disc: 'promo_family45' });
  ok('date box shown for the 45-Day choice', blank.dateShown === true);
  ok('no date: $0', blank.disc === 0, blank.labels);
  const d10 = await B({ disc: 'promo_family45', days: 10 });
  ok('day 10: 15% of $8,995 = -$1,349.25', near(d10.disc, 1349.25), d10.disc);
  const d50 = await B({ disc: 'promo_family45', days: 50 });
  ok('day 50: $0', d50.disc === 0);
  const est = await B({ garden: '^Family Estates – 2-Space', disc: 'promo_family45', days: 10 });
  ok('private estate: $0', est.disc === 0, est.labels);
}

console.log('\n3. At need: pre-need promotions give $0, the Veteran credit stays');
{
  const q4 = await B({ atneed: true, burial: true, disc: 'promo_burial' });
  ok('Q4 Burial at need: $0', q4.disc === 0, q4.labels);
  const vet = await B({ atneed: true, disc: 'promo_veteran' });
  ok('Veteran Space Credit at need: -$5,995.00', near(vet.disc, 5995), vet.disc);
}

console.log('\n4. Q4 Cremation: cremation placements only');
{
  const cas = await B({ burial: true, disc: 'promo_crem' });
  ok('G19 + casket burial + Q4 Cremation: $0', cas.disc === 0, cas.labels);
  const urn = await B({ urn: true, disc: 'promo_crem' });
  ok('G19 + urn burial + Q4 Cremation: -$2,299.00', near(urn.disc, 2299), urn.disc);
}

console.log('\n5. Lawn crypt Standard Burial: no vault, no setting');
{
  const r = await B({ garden: 'Lawn Crypt', burial: true });
  ok('no burial vault / setting on a lawn crypt', !r.labels.some((l) => /Burial Vault/.test(l)), r.labels);
  ok('double-depth opening (1st) + recording', r.labels.some((l) => /Double Depth \(1st\) 2085/.test(l)) && r.labels.some((l) => /Recording Fee/.test(l)), r.labels);
}

await done();
