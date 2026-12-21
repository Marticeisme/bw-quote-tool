// Gap list #12 (12/21): two urns in ONE lawn space (Martice 12/16 + 12/17 rulings; app r93m
// Packages #21-23). A lawn space is always $985 opening and closing (12/17), and it is ONE opening
// for both urns:
//   two urns, one urn vault  = 1 Monticello urn vault + 1 setting + 2 recordings + 1 O&C $985
//   two urns, combination urn = 2 recordings + 1 O&C $985 (no vault, no setting)
//   one urn, combination urn  = 1 recording + 1 O&C $985 (vault + setting boxes unticked)
// Before: the only way was the urn package x2, which doubled the vault, setting and the $985 O&C.
// App cases A2U / B2U / C1U (owned space, tax 10.4%): 3,122.04 / 1,455.00 / 1,220.00.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  __G.garden(new RegExp(o.garden || '^Garden 19 – Rock of Ages'));
  document.getElementById('qSpaceOwned').checked = o.owned !== false;
  document.getElementById('qUrnArrange').checked = true;
  if (o.qty) document.getElementById('qUrnArrangeQty').value = String(o.qty);
  const two = document.getElementById('qUATwoUrns');
  if (o.two != null && two) two.value = o.two;
  if (o.noVault) { document.getElementById('qUAItemVault').checked = false; document.getElementById('qUAItemSetting').checked = false; }
  const r = __G.read();
  r.twoShown = !!two && two.offsetParent !== null;
  r.note = (document.getElementById('qUrnArrangeNote') || {}).textContent || '';
  r.pkgDisp = (document.getElementById('qUrnArrangeDisp') || {}).textContent || '';
  return r;
}, o);
const has = (r, re) => r.lines.filter((l) => !l.isDiscount && re.test(l.label));
const sum = (a) => a.reduce((s, l) => s + l.amount, 0);

console.log('\n1. Two urns, one Monticello urn vault (app A2U)');
{
  const r = await build({ two: 'vault' });
  ok('choice shown on a lawn space', r.twoShown === true);
  ok('one urn vault $935', near(sum(has(r, /Urn Vault/)), 935) && has(r, /Urn Vault/).length === 1, has(r, /Urn Vault/));
  ok('one setting $575', near(sum(has(r, /Vault Setting/)), 575));
  ok('two recordings $470', near(sum(has(r, /^Recording Fee/)), 470), has(r, /^Recording Fee/));
  ok('ONE lawn O&C $985', near(sum(has(r, /Ground Inurnment/)), 985), has(r, /Ground Inurnment/));
  ok('owned space: 2,965 + tax 157.04 = $3,122.04', near(r.total, 3122.04), r.total);
}

console.log('\n2. Two urns, combination urn (app B2U)');
{
  const r = await build({ two: 'combo' });
  ok('no urn vault, no setting', has(r, /Urn Vault|Vault Setting/).length === 0, r.lines.map((l) => l.label));
  ok('two recordings + ONE $985 O&C = $1,455.00, no tax', near(r.total, 1455) && r.tax === 0, { total: r.total, tax: r.tax });
}

console.log('\n3. One urn, combination urn (app C1U): untick vault + setting');
{
  const r = await build({ two: '', noVault: true });
  ok('$235 + $985 = $1,220.00', near(r.total, 1220), r.total);
}

console.log('\n4. One urn (default) is unchanged');
{
  const r = await build({ two: '' });
  ok('935 + 575 + 235 + 985 = 2,730 + tax 157.04 = $2,887.04', near(r.total, 2887.04), r.total);
  const q2 = await build({ two: '', qty: 2 });
  ok('qty 2 on one lawn space: staff note points to the two-urn choice', /two urns/i.test(q2.note), q2.note);
  const q2b = await build({ two: 'vault', qty: 2, owned: false });
  ok('two lawn spaces, two urns each: qty 2 doubles the two-urn package', near(sum(has(q2b, /Ground Inurnment/)), 1970) && near(sum(has(q2b, /^Recording Fee/)), 940));
}

console.log('\n5. Urn gardens do not offer it');
{
  const r = await build({ garden: '^Rose Urn Garden', two: 'vault' });
  ok('choice hidden on a cremorial unit', r.twoShown === false);
  ok('Rose Urn Garden package unchanged: recording + $875 O&C', near(sum(has(r, /^Recording Fee/)), 235) && near(sum(has(r, /Ground Inurnment/)), 875), r.lines.map((l) => l.label + ' ' + l.amount));
}

console.log('\n6. Family print');
{
  await build({ two: 'combo' });
  const t = await printText();
  ok('family quote total $1,455.00', /1,455\.00/.test(t), t.slice(0, 500));
}

await done();
