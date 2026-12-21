// Gap list #13, cemetery side (12/21; app fx95d M3/M4, fx95a F3):
//   - a quantity box at 0 or a negative charges nothing (it used to charge x1); blank still = 1;
//   - typed amounts (custom lines, typed niche / crypt price, $ discounts) are rounded to the cent;
//   - a manual % discount stops at 100%, with a short staff note that never prints.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const has = (r, re) => r.lines.some((l) => re.test(l.label));

console.log('\n1. Checkbox + quantity box at 0 / negative / blank');
{
  const r = await page.evaluate(() => {
    const out = {};
    const one = (id, q) => {
      __G.fresh();
      document.getElementById(id).checked = true;
      document.getElementById(id + 'Qty').value = q;
      return __G.read();
    };
    out.oc0  = one('qOCLawnSingle', '0');
    out.ocN  = one('qOCLawnSingle', '-3');
    out.ocB  = one('qOCLawnSingle', '');
    out.oc2  = one('qOCLawnSingle', '2');
    out.poem0 = one('qInscPoem', '0');
    out.fss0 = one('qFriSatSun', '0');
    out.fss2 = one('qFriSatSun', '2');
    out.hourly0 = one('qPcmHourly', '0');       // a PCM line, priced after the discounts
    out.vb3p0 = one('q3pVaseBlock', '0');
    out.vb3p1 = one('q3pVaseBlock', '1');
    out.fee = bwFee('OC:lawn_single');
    return out;
  });
  ok('O&C qty 0: no line, $0', !has(r.oc0, /Lawn Interment/) && r.oc0.total === 0, r.oc0.lines);
  ok('O&C qty -3: no line, $0', !has(r.ocN, /Lawn Interment/) && r.ocN.total === 0, r.ocN.lines);
  ok('O&C qty blank: x1 (unchanged)', near(r.ocB.exemptSub, r.fee), r.ocB.lines);
  ok('O&C qty 2: x2 (unchanged)', near(r.oc2.exemptSub, 2 * r.fee) && has(r.oc2, /×2/), r.oc2.lines);
  ok('Small poem qty 0: no line', !has(r.poem0, /Poem/), r.poem0.lines);
  ok('Fri/Sat/Sun qty 0: no line', !has(r.fss0, /Fri\/Sat\/Sun/), r.fss0.lines);
  ok('Fri/Sat/Sun qty 2: $1,150', near(r.fss2.exemptSub, 1150), r.fss2.lines);
  ok('PCM hourly qty 0: no line', !has(r.hourly0, /Hourly Shop Work/), r.hourly0.lines);
  ok('3rd-party vase block qty 0: no 3rd-party lines', !has(r.vb3p0, /3rd Party/), r.vb3p0.lines);
  ok('3rd-party vase block qty 1: charged (control)', has(r.vb3p1, /3rd Party/), r.vb3p1.lines);
}

console.log('\n2. Packages and select + quantity rows at 0');
{
  const r = await page.evaluate(() => {
    __G.fresh();
    __G.garden(/^Garden 12 – Good Shepherd/);
    document.getElementById('qBurialArrange').checked = true;
    document.getElementById('qBurialArrangeQty').value = '0';
    const pkg = __G.read();
    __G.fresh();
    const vs = document.getElementById('qVase');
    vs.selectedIndex = [...vs.options].findIndex((o) => parseFloat(o.value) > 0);
    document.getElementById('qty_vase').value = '0';
    const vase0 = __G.read();
    document.getElementById('qty_vase').value = '1';
    const vase1 = __G.read();
    return { pkg, vase0, vase1 };
  });
  ok('Standard burial package qty 0: only the space and its ECF', r.pkg.lines.every((l) => /Good Shepherd|ECF/.test(l.label)), r.pkg.lines);
  ok('vase qty 0: no vase line', !has(r.vase0, /^Vase:/), r.vase0.lines);
  ok('vase qty 1: one vase line (control)', has(r.vase1, /^Vase:/), r.vase1.lines);
}

console.log('\n3. Typed amounts to the cent');
{
  const r = await page.evaluate(() => {
    __G.fresh();
    addCemLine();
    const row = document.querySelector('#cemCustomLines .custom-line-row:last-child');
    row.querySelector('.cl-desc').value = 'Test item';
    row.querySelector('.cl-amt').value = '99.995';
    row.querySelector('.cl-tax').value = 'exempt';
    const a = __G.read();
    row.querySelector('.cl-amt').value = '10.005';
    const b = __G.read();
    const d = __G.addDisc('flat_exempt', '3.335');
    const c = __G.read();
    return { a: a.lines.find((l) => l.label === 'Test item'), b: b.lines.find((l) => l.label === 'Test item'), disc: c.disc };
  });
  ok('custom 99.995 = $100.00', r.a && r.a.amount === 100, r.a);
  ok('custom 10.005 = $10.01', r.b && r.b.amount === 10.01, r.b);
  ok('$ discount 3.335 = $3.34', near(r.disc, 3.34, 0.0001), r.disc);
}

console.log('\n4. Manual % discount stops at 100%');
{
  const r = await page.evaluate(() => {
    __G.fresh();
    __G.garden(/^Garden 12 – Good Shepherd/);
    document.getElementById('qBurialArrange').checked = true;
    const base = __G.read();
    const row = __G.addDisc('percent_taxable', 150);
    const r = __G.read();
    r.note = (row.querySelector('.disc-staff-note') || {}).textContent || '';
    r.base = base;
    return r;
  });
  ok('150% taxable = 100% of the taxed items', near(r.disc, r.base.taxableSub, 0.01), { disc: r.disc, taxable: r.base.taxableSub });
  ok('exempt items untouched (no spill)', near(r.total, r.base.exemptSub, 0.02), { total: r.total, exempt: r.base.exemptSub });
  ok('row note says capped at 100%', /Capped at 100%/.test(r.note), r.note);
  ok('label reads 100%', r.discLabels.some((l) => /100% taxable/.test(l)), r.discLabels);
  const t = await printText();
  ok('family print has no "Capped"', !/Capped/i.test(t), t.slice(0, 300));
}

await done();
