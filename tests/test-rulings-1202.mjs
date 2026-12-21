// Martice's rulings of 2026-12-02 (orchestrator lane, branch rulings1202).
//
//  R1  ENDOWMENT CARE on niches: "any niche in the cemetery has ECF added to it and it's 10% of
//      whatever the property value is." The Terrace Garden Memorial Path (TGMP) Paradiso posts
//      and benches are niche-type cremation property: they are now a Columbarium choice with the
//      26 open MIS spaces, and carry the 10% niche ECF (WMP202650180: 3 posts at $8,000 + $800 =
//      $26,400).
//  R2  ECF rounds up for spaces, EXCEPT niches and crypts, which stay exact today ($999.50).
//  R3  Niches and crypts come with TWO rights; each additional right is HALF today's price of
//      that niche/crypt. ECF follows the garden 2nd/3rd-right pattern (half the space + half its
//      ECF), exact like all niche ECF (one 2026 sale: $5,995 niche -> $3,297.25). The RIC puts it
//      on row 2 with its ECF; the CIRGAS packet on Addendum A.
//  R4  Family 45-Day Certificate + Q4 O&C credit STACK ("typically allowed": WMP202650124 =
//      15% + 2 x $1,000 O&C = $7,098.50; WMP202650175 = 15% + $1,000 = $2,049.25). Property is
//      discounted once; the Q4 row adds only its O&C credit.
//
// Fake Firebase only. Nothing here saves, persists or writes anywhere: the quote state is read
// with captureCemState() (pure) and put back with restoreFieldState() (DOM only).
import { chromium } from 'playwright';
import fs from 'fs';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const near = (a, b) => Math.abs(a - b) < 0.005;
const money = (s) => (s == null ? null : +String(s).replace(/[^0-9.\-]/g, ''));

const browser = await chromium.launch();
async function open(who = 't') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  page.on('dialog', async d => { await d.accept(); });
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount('${who}@bwquote.local','pw');`);
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate((w) => _fbAuth.signInWithEmailAndPassword(w + '@bwquote.local', 'pw'), who);
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  await page.evaluate(() => { location.hash = '#cem-quote'; });
  await page.waitForTimeout(400);
  return { ctx, page, errs };
}
const vis = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && getComputedStyle(e).display !== 'none'; }, id);
const model = (page) => page.evaluate(() => (cemUpdate(), {
  lines: _cemLines.map(l => ({ label: l.label, amount: l.amount, isSpace: !!l.isSpace, sr: !!l.isSecondRight, isDiscount: !!l.isDiscount,
    propDiscPct: l.propDiscPct, ocDiscAmount: l.ocDiscAmount })),
  total: _cemTotal,
}));
const find = (m, re) => m.lines.find(l => re.test(l.label));
const set = (page, vals) => page.evaluate((v) => {
  for (const [id, val] of Object.entries(v)) {
    const e = document.getElementById(id);
    if (e.type === 'checkbox') e.checked = !!val; else e.value = String(val);
    e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  }
}, vals);

// ═════════════════════════════════════════════════════════════════════════════════════
console.log('\nR1. Terrace Garden Memorial Path posts and benches carry the 10% niche ECF');
{
  const { ctx, page, errs } = await open();
  const TG = 'Terrace Garden Memorial Path';
  const opt = await page.evaluate((n) => [...qNicheName.options].some(o => o.value === n), TG);
  ok('Columbarium list offers "Terrace Garden Memorial Path"', opt);
  const inv = await page.evaluate((n) => BW_SPACE_INV.niche[n], TG);
  ok('inventory lists the 26 open MIS TGMP spaces (MIS 11/06)', inv && inv.code === 'TGMP' && inv.units.length === 26, inv && inv.units.length);
  const kinds = inv.units.reduce((a, u) => (a[u[1]] = (a[u[1]] || 0) + 1, a), {});
  ok('19 posts, 3 double posts, 2 benches, birdbath, companion columbarium',
    kinds['Cremation post'] === 19 && kinds['Double cremation post'] === 3 && kinds['Pedestal bench'] === 2
    && kinds['Birdbath and pedestal'] === 1 && kinds['Companion columbarium'] === 1, kinds);
  ok('classified granite (shutter inscription + niche inurnment O&C)', await page.evaluate((n) => BW_NICHE_TYPE[n] === 'granite', TG));

  await set(page, { qNicheName: TG });
  const groups = await page.evaluate(() => [...qNicheSpace.querySelectorAll('optgroup')].map(g => g.label));
  ok('the space list is grouped by kind, not "Level …"', groups.includes('Cremation post') && groups.includes('Pedestal bench') && !groups.some(g => /^Level /.test(g)), groups);

  // WMP202650180: three posts at $8,000 + $800 ECF each = $26,400.
  await page.selectOption('#qNicheSpace', '|Cremation post|Space 1');
  await page.evaluate(() => bwSpacePicked('niche'));
  await set(page, { qNicheQty: 3 });
  let m = await model(page);
  const post = find(m, /^Terrace Garden Memorial Path/);
  const pEcf = find(m, /^Niche ECF/);
  ok('post line reads kind, space and its ONE right', post && post.label === 'Terrace Garden Memorial Path ×3 — Cremation post, Space 1 (1 right)', post);
  ok('3 posts = $24,000', post && near(post.amount, 24000), post);
  ok('ECF = 10% = $2,400', pEcf && near(pEcf.amount, 2400), pEcf);
  ok('posts + ECF = $26,400 (WMP202650180)', near(post.amount + pEcf.amount, 26400));
  ok('granite arrangement offered, glass hidden', await vis(page, 'qNicheGraniteRow') && !(await vis(page, 'qNicheGlassRow')));

  for (const [key, price, ecf, rights] of [['|Pedestal bench|Bench 2', 24000, 2400, ''], ['|Pedestal bench|Bench 1', 42000, 4200, ' (4 rights)'],
    ['|Double cremation post|Space 18', 16000, 1600, ''], ['|Birdbath and pedestal|Space 24', 52000, 5200, ' (4 rights)'],
    ['|Companion columbarium|Space 5', 52000, 5200, ' (4 rights)']]) {
    await page.selectOption('#qNicheSpace', key);
    await page.evaluate(() => bwSpacePicked('niche'));
    m = await model(page);
    const sp = find(m, /^Terrace Garden Memorial Path/), e = find(m, /^Niche ECF/);
    ok(`${key.split('|').slice(1).join(' ')}: $${price.toLocaleString()} + ECF $${ecf.toLocaleString()}`,
      sp && near(sp.amount, price) && e && near(e.amount, ecf) && sp.label.endsWith(rights), { sp, e });
  }
  // every TGMP unit: ECF exactly 10%
  let allTen = true;
  for (const u of inv.units) {
    await page.selectOption('#qNicheSpace', '|' + u[1] + '|' + u[2]);
    await page.evaluate(() => bwSpacePicked('niche'));
    m = await model(page);
    const e = find(m, /^Niche ECF/);
    if (!e || !near(e.amount, u[3] * 0.1)) { allTen = false; console.log('        ', u, e); }
  }
  ok('all 26 TGMP spaces: ECF = exactly 10% of the price', allTen);

  // R2: niche/crypt ECF is exact (not rounded up) today.
  await page.evaluate(() => resetCemQuote());
  await set(page, { qNicheName: 'Rock of Ages Columbarium', qNichePrice: 9995 });
  m = await model(page);
  ok('R2: a $9,995 niche keeps ECF $999.50 (not rounded to $1,000)', near(find(m, /^Niche ECF/).amount, 999.5), find(m, /^Niche ECF/));
  await page.evaluate(() => resetCemQuote());
  await set(page, { qMausName: 'Chapel of Memories', qMausPrice: 12497.5 });
  m = await model(page);
  ok('R2: a $12,497.50 crypt keeps ECF $1,249.75', near(find(m, /^Mausoleum ECF/).amount, 1249.75), find(m, /^Mausoleum ECF/));
  // and a garden space keeps its whole-dollar ECF from the price table
  await page.evaluate(() => resetCemQuote());
  await set(page, { qGarden: '8|6995|1050' });
  m = await model(page);
  ok('R2: a $6,995 garden space ECF is $1,050 (rounded, unchanged)', near(find(m, /^Endowment Care Fund/).amount, 1050));
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// ═════════════════════════════════════════════════════════════════════════════════════
console.log('\nR3. Additional rights on a niche or crypt: half the price + half the ECF each');
{
  const { ctx, page, errs } = await open();
  ok('no niche: the additional-rights row is hidden', !(await vis(page, 'qNicheAddRightRow')));
  ok('no crypt: the additional-rights row is hidden', !(await vis(page, 'qMausAddRightRow')));
  await set(page, { qNicheName: 'Garden of Meditation Niches', qNichePrice: 5995 });
  await model(page);   // cemUpdateD() is debounced
  ok('a priced niche shows the row', await vis(page, 'qNicheAddRightRow'));
  let m = await model(page);
  ok('0 additional rights: no extra line', !find(m, /^Additional Right/));
  await set(page, { qNicheAddRight: 1 });
  m = await model(page);
  const r = find(m, /^Additional Right – Garden of Meditation Niches$/), e = find(m, /^Additional Right – Niche ECF$/);
  ok('1 right: $2,997.50 (half of $5,995)', r && near(r.amount, 2997.5), r);
  ok('its ECF: $299.75 (half the $599.50 niche ECF, exact)', e && near(e.amount, 299.75), e);
  ok('right + ECF = $3,297.25 (the 2026 sale)', r && e && near(r.amount + e.amount, 3297.25));
  ok('both lines are property and flagged additional rights', r.isSpace && r.sr && e.isSpace && e.sr, { r, e });
  ok('niche itself unchanged ($5,995 + $599.50)', near(find(m, /^Garden of Meditation Niches/).amount, 5995) && near(find(m, /^Niche ECF/).amount, 599.5));
  ok('row display shows $3,297.25', /3,297\.25/.test(await page.evaluate(() => qNicheAddRightDisp.textContent)), await page.evaluate(() => qNicheAddRightDisp.textContent));
  await set(page, { qNicheAddRight: 2 });
  m = await model(page);
  ok('2 rights: ×2 labels, $5,995 + $599.50', near(find(m, /^Additional Right – Garden of Meditation Niches ×2$/).amount, 5995)
    && near(find(m, /^Additional Right – Niche ECF ×2$/).amount, 599.5), m.lines.filter(l => /Additional/.test(l.label)));

  // Q4 promo: additional rights are never discounted
  await set(page, { qNicheAddRight: 1 });
  await page.evaluate(() => { addCemDiscount(); const s = document.querySelector('#cemDiscountList .disc-row:last-child .disc-mode'); s.value = 'promo_property'; cemDiscModeChange(s); });
  m = await model(page);
  const d = m.lines.find(l => l.isDiscount);
  ok('Q4 property row: 20% of the niche only ($1,199), not of the additional right', d && near(-d.amount, 1199), d);
  ok('…and says additional rights are not included', d && /additional rights not included/.test(d.label), d && d.label);

  // Save shape: the count is captured with the quote and restored (no write: DOM only)
  const st = await page.evaluate(() => captureCemState().fields);
  ok('captureCemState carries qNicheAddRight', st.qNicheAddRight === '1', st.qNicheAddRight);
  await page.evaluate(() => resetCemQuote());
  ok('reset clears the count to 0 and hides the row', (await page.evaluate(() => qNicheAddRight.value)) === '0' && !(await vis(page, 'qNicheAddRightRow')));
  await page.evaluate((s) => { restoreFieldState(s); cemUpdate(); }, st);
  m = await model(page);
  ok('restored quote prices the additional right again', near(find(m, /^Additional Right – Garden of Meditation Niches$/).amount, 2997.5));

  // owned niche: the niche + ECF leave the quote, the additional right stays (priced from today's price)
  await page.evaluate(() => { cemDiscountList.innerHTML = ''; });
  await set(page, { qNicheOwned: true });
  m = await model(page);
  ok('owned niche: no niche or niche-ECF line', !find(m, /^Garden of Meditation Niches/) && !find(m, /^Niche ECF/), m.lines.map(l => l.label));
  ok('owned niche: additional right + ECF still $3,297.25', near(find(m, /^Additional Right – Garden of Meditation Niches$/).amount + find(m, /^Additional Right – Niche ECF$/).amount, 3297.25));

  // crypt
  await page.evaluate(() => resetCemQuote());
  await set(page, { qMausName: 'Chapel of Memories', qMausPrice: 12995 });
  await model(page);
  ok('a priced crypt shows the row', await vis(page, 'qMausAddRightRow'));
  await set(page, { qMausAddRight: 1 });
  m = await model(page);
  ok('crypt right: $6,497.50 + ECF $649.75', near(find(m, /^Additional Right – Chapel of Memories$/).amount, 6497.5)
    && near(find(m, /^Additional Right – Mausoleum ECF$/).amount, 649.75), m.lines.filter(l => /Additional/.test(l.label)));
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// ── R3 on the contracts ──────────────────────────────────────────────────────────────
console.log('\nR3 on the RIC: the additional right is row 2, ECF included');
{
  const { ctx, page, errs } = await open();
  await page.evaluate(() => { show('cem-quote', null); cemClientName.value = 'Ruling Twelve Two'; });
  await set(page, { qNicheName: 'Garden of Meditation Niches', qNichePrice: 5995, qNicheAddRight: 1 });
  await model(page);
  const dl = page.waitForEvent('download', { timeout: 90000 });
  await page.evaluate(async () => { show('ric-contract', null); ricImportFromQuote(); ricName.value = 'Ruling Twelve Two'; await generateRICFromTab(); });
  const d = await dl;
  const tmp = (process.env.TEMP || '/tmp') + '/bw-ric-1202-' + process.pid + '.pdf';
  await d.saveAs(tmp);
  const form = (await PDFDocument.load(fs.readFileSync(tmp))).getForm();
  fs.unlinkSync(tmp);
  const f = {};
  for (const x of form.getFields()) { try { if (x.getText) f[x.getName()] = x.getText(); } catch { /* not text */ } }
  ok('row 1: niche, 2 rights, ECF $599.50, $6,594.50', f['Qty 1'] === '2' && near(money(f['ECF 1']), 599.5) && near(money(f['NonTax1']), 6594.5),
    { q: f['Qty 1'], e: f['ECF 1'], t: f['NonTax1'] });
  ok('row 2: the additional right, qty 1, ECF $299.75, $3,297.25', f['Qty 2'] === '1' && near(money(f['ECF 2']), 299.75) && near(money(f['NonTax2']), 3297.25),
    { q: f['Qty 2'], e: f['ECF 2'], t: f['NonTax2'] });
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// ── RIC rows for picked spaces with their own rights, and the stacked discount note ──────
// (Acrobat check of d9654d67: a TGMP post's "(1 right)" label tripped the RIC's row-1 test and
// left rows 1-2 blank; niche rights printed x2 for 1-right posts; the stacked discount note read
// "15% Prop Disc + -$1,000 Burial O&C".)
async function ricFor(build, onTab, who) {
  const { ctx, page, errs } = await open(who);
  await page.evaluate(() => { show('cem-quote', null); cemClientName.value = 'Ruling Twelve Two'; });
  await build(page);
  await model(page);
  const dl = page.waitForEvent('download', { timeout: 90000 });
  await page.evaluate(() => { show('ric-contract', null); ricImportFromQuote(); ricName.value = 'Ruling Twelve Two'; });
  if (onTab) await page.evaluate(onTab);
  const tab = await page.evaluate(() => ({ niche: ricNiche.checked, maus: ricMausoleum.checked, lawn: ricLawnSpace.checked, dev: ricDeveloped.checked }));
  await page.evaluate(async () => { await generateRICFromTab(); });
  const d = await dl;
  const tmp = (process.env.TEMP || '/tmp') + '/bw-ric-1202b-' + process.pid + '-' + Date.now() + '.pdf';
  await d.saveAs(tmp);
  const form = (await PDFDocument.load(fs.readFileSync(tmp))).getForm();
  fs.unlinkSync(tmp);
  const f = {};
  for (const x of form.getFields()) { try { if (x.getText) f[x.getName()] = x.getText(); else if (x.isChecked) f[x.getName()] = x.isChecked(); } catch { /* other */ } }
  await ctx.close();
  return { f, errs, tab };
}
const pickNiche = async (page, building, key, qty) => {
  await set(page, { qNicheName: building });
  await page.selectOption('#qNicheSpace', key);
  if (qty) await set(page, { qNicheQty: qty });
};
const row1 = (f) => ({ q: f['Qty 1'], e: f['ECF 1'], t: f['NonTax1'], q2: f['Qty 2'], t2: f['NonTax2'] });

console.log('\nRIC: Memorial Path posts and benches print their rows and their own rights');
{
  let { f, errs } = await ricFor((p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Cremation post|Space 1', 3));
  ok('3 posts: row 1 filled, Qty 3 (1 right each), ECF $2,400, $26,400', f['Qty 1'] === '3' && near(money(f['ECF 1']), 2400) && near(money(f['NonTax1']), 26400), row1(f));
  ok('3 posts: row 2 stays empty (no additional right sold)', !f['Qty 2'] && !f['NonTax2'], row1(f));
  ok('no page errors', errs.length === 0, errs);
  ({ f, errs } = await ricFor((p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Pedestal bench|Bench 1')));
  ok('$42,000 bench: Qty 4, ECF $4,200, $46,200', f['Qty 1'] === '4' && near(money(f['ECF 1']), 4200) && near(money(f['NonTax1']), 46200), row1(f));
  ({ f } = await ricFor((p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Pedestal bench|Bench 2')));
  ok('$24,000 bench: Qty 2, $26,400', f['Qty 1'] === '2' && near(money(f['NonTax1']), 26400), row1(f));
  ({ f } = await ricFor((p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Double cremation post|Space 18', 2)));
  ok('2 double posts: Qty 4 (2 rights each), $35,200', f['Qty 1'] === '4' && near(money(f['NonTax1']), 35200), row1(f));
  ({ f } = await ricFor((p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Birdbath and pedestal|Space 24')));
  ok('birdbath: Qty 4, $57,200', f['Qty 1'] === '4' && near(money(f['NonTax1']), 57200), row1(f));
  ({ f } = await ricFor((p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Companion columbarium|Space 5')));
  ok('companion columbarium: Qty 4, $57,200', f['Qty 1'] === '4' && near(money(f['NonTax1']), 57200), row1(f));
  // unchanged: an ordinary listed niche (2 rights) and a typed price with no space picked
  ({ f } = await ricFor((p) => pickNiche(p, 'Crystal Niches', '1|G|9')));
  ok('picked Crystal niche: still Qty 2', f['Qty 1'] === '2' && near(money(f['NonTax1']), 4394.5), row1(f));
  ({ f } = await ricFor((p) => set(p, { qNicheName: 'Rock of Ages Columbarium', qNichePrice: 9995, qNicheQty: 2 })));
  ok('typed price, 2 niches, no space picked: still Qty 4 (niche x 2)', f['Qty 1'] === '4' && near(money(f['NonTax1']), 21989), row1(f));
  // a known 4-right MVC two-tier niche now prints its 4 rights (its label already said "(4 rights)")
  ({ f } = await ricFor((p) => pickNiche(p, 'Mountain View Columbarium (Inside)', 'E-INT|ED|2')));
  ok('MVC two-tier niche E-INT ED-2: Qty 4', f['Qty 1'] === '4', row1(f));
}

console.log('\nRIC: Family 45-Day + Q4 O&C discount note is the structured form');
{
  const addDisc = (page, mode) => page.evaluate((md) => { addCemDiscount(); const s = document.querySelector('#cemDiscountList .disc-row:last-child .disc-mode'); s.value = md; cemDiscModeChange(s); if (md === 'promo_family45') { const t = new Date(Date.now() - 10 * 864e5); s.closest('.disc-row').querySelector('.disc-f45-date').value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); } }, mode);
  const { f, errs } = await ricFor(async (p) => {
    await set(p, { qGarden: '8|6995|1050', qOCLawnSingle: true });
    await addDisc(p, 'promo_family45');
    await addDisc(p, 'promo_burial');
  });
  ok('Discount Notes = "15% Prop Disc + $1k O/C Disc"', f['Discount Notes'] === '15% Prop Disc + $1k O/C Disc', f['Discount Notes']);
  ok('Discount = -$2,049.25', near(money(f['Discount']), -2049.25), f['Discount']);
  ok('no "+ -" in the note', !/\+\s*-/.test(f['Discount Notes'] || ''), f['Discount Notes']);
  ok('no page errors', errs.length === 0, errs);
  const q4 = await ricFor(async (p) => { await set(p, { qGarden: '8|6995|1050', qOCLawnSingle: true }); await addDisc(p, 'promo_burial'); });
  ok('Q4 row alone unchanged: "10% Prop Disc + $1k O/C Disc"', q4.f['Discount Notes'] === '10% Prop Disc + $1k O/C Disc', q4.f['Discount Notes']);
}

console.log('\nRIC (No-SSN form): an interest plan prints its finance charge; (a) + (d) = (f)');
{
  // The test user is not Martice, so this is the old No-SSN form (RIC_PDF_B64), the one that printed
  // 0.00 / "0" and the cash price as the total sale price.
  const plan = (months, rate, down) => new Function(`ricDownAmt.value='${down}'; ricFinMonths.value='${months}'; ricFinRate.value='${rate}';`);
  const build = (p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Cremation post|Space 1', 3);
  let { f, errs } = await ricFor(build, plan(36, 4, 2640));
  const cash = 26400, unpaid = 23760;
  const fc = money(f['FCAmount']), tp = money(f['TotalPayments']);
  ok('36 mo at 4%: finance charge (d) > 0 and = total of payments - amount financed', fc > 0 && near(fc, Math.round((tp - unpaid) * 100) / 100), { fc, tp });
  ok('TIL finance charge = (d)', near(money(f['FCAmount_TIL']), fc), f['FCAmount_TIL']);
  ok('(f) Total Sales Price = (a) + (d)', near(money(f['Total Sales Price']), cash + fc), f['Total Sales Price']);
  ok('TIL Total Sale Price = (a) + (d) = down + total of payments', near(money(f['TotalSalesPrice_TIL']), cash + fc) && near(money(f['TotalSalesPrice_TIL']), 2640 + tp), f['TotalSalesPrice_TIL']);
  ok('no page errors', errs.length === 0, errs);
  ({ f } = await ricFor(build, plan(24, 0, 2640)));
  ok('0% plan: finance charge 0.00 on both boxes', f['FCAmount'] === '0.00' && f['FCAmount_TIL'] === '0.00', { a: f['FCAmount'], b: f['FCAmount_TIL'] });
  ok('0% plan: Total Sales Price = cash price', near(money(f['Total Sales Price']), cash) && near(money(f['TotalSalesPrice_TIL']), cash), { a: f['Total Sales Price'], b: f['TotalSalesPrice_TIL'] });
}

console.log('\nRIC: the property-type box matches the space');
{
  let r = await ricFor((p) => pickNiche(p, 'Crystal Niches', '1|G|9'));
  ok('niche: tab ticks Niche + Developed, not Lawn Space', r.tab.niche && r.tab.dev && !r.tab.lawn && !r.tab.maus, r.tab);
  ok('niche: form Niche box (Check Box13) on, Lawn Space (Check Box10) off', r.f['Check Box13'] === true && r.f['Check Box10'] === false && r.f['Check Box4'] === true, { n: r.f['Check Box13'], l: r.f['Check Box10'] });
  r = await ricFor((p) => pickNiche(p, 'Terrace Garden Memorial Path', '|Pedestal bench|Bench 2'));
  ok('Memorial Path bench: Niche box on', r.f['Check Box13'] === true && r.f['Check Box10'] === false, r.tab);
  r = await ricFor((p) => set(p, { qMausName: 'Chapel of Memories', qMausPrice: 12995 }));
  ok('crypt: Mausoleum box (Check Box12) on, Lawn Space off', r.f['Check Box12'] === true && r.f['Check Box10'] === false && r.f['Check Box13'] === false, r.tab);
  r = await ricFor((p) => set(p, { qGarden: '8|6995|1050' }));
  ok('garden space: Lawn Space on as before, Niche/Mausoleum off', r.f['Check Box10'] === true && r.f['Check Box13'] === false && r.f['Check Box12'] === false, r.tab);
}

console.log('\nRIC: Garden 21 lawn crypt ticks Lawn Crypt');
{
  const r = await ricFor((p) => set(p, { qGarden: 'lawn_crypt|14000|2100' }));
  ok('lawn crypt: Lawn Crypt (Check Box11) on, Lawn Space off', r.f['Check Box11'] === true && r.f['Check Box10'] === false && r.f['Check Box4'] === true, r.tab);
}

console.log('\nRIC: a niche/crypt additional right on row 2 is named in the Remarks');
{
  const NOTE_N = 'Row 2: additional right(s) of interment in the niche.';
  const rem = (f) => [5, 6, 7, 8, 9].map((n) => f['Notes ' + n] || '');
  const zeroPlan = new Function("ricDownAmt.value='659.45'; ricFinMonths.value='24'; ricFinRate.value='0';");
  const nicheAddl = (p) => set(p, { qNicheName: 'Garden of Meditation Niches', qNichePrice: 5995, qNicheAddRight: 1 });
  const check = (label, lines, note) => {
    const i = lines.findIndex((l) => l.includes('Row 2:'));
    ok(label + ': the note sits whole on one line', i >= 0 && lines[i] === note, lines);
    ok(label + ': it is the first line after the other remarks (all lines above filled, none below)',
      i >= 0 && lines.slice(0, i).every(Boolean) && lines.slice(i + 1).every((l) => !l), lines);
    const before = lines.slice(0, Math.max(0, i)).join(' ');
    ok(label + ': ACH sentence and benefit line come first, intact', /ACH bank withdrawals required to receive 0 percent financing and discount if applicable\./.test(before)
      && /benefit of/.test(before), before);
  };
  // today's (No-SSN) form
  let r = await ricFor(nicheAddl, zeroPlan);
  check('No-SSN form', rem(r.f), NOTE_N);
  // typed remarks are kept, the note follows them
  r = await ricFor(nicheAddl, new Function("ricDownAmt.value='659.45'; ricFinMonths.value='24'; ricFinRate.value='0'; ricRemarks.value='Family to choose inscription by spring.';"));
  const tl = rem(r.f).join(' ');
  ok('typed remarks printed as typed, before the note', /Family to choose inscription by spring\..*Row 2: additional right\(s\) of interment in the niche\./.test(tl), rem(r.f));
  // crypt wording
  r = await ricFor((p) => set(p, { qMausName: 'Chapel of Memories', qMausPrice: 12995, qMausAddRight: 1 }), zeroPlan);
  ok('crypt: "...in the crypt."', rem(r.f).includes('Row 2: additional right(s) of interment in the crypt.'), rem(r.f));
  // no additional right: no note
  r = await ricFor((p) => set(p, { qNicheName: 'Garden of Meditation Niches', qNichePrice: 5995 }), zeroPlan);
  ok('no additional right: no row-2 note', !rem(r.f).join(' ').includes('Row 2:'), rem(r.f));
  // garden second right: row 2 IS the 2nd right, so no note
  r = await ricFor((p) => set(p, { qGarden: '8|6995|1050', q2ndRight: true }), zeroPlan);
  ok('garden 2nd right: no row-2 note', !rem(r.f).join(' ').includes('Row 2:') && r.f['Qty 2'] === '1', rem(r.f));
  // the rebuilt (SSN) form, Martice's
  r = await ricFor(nicheAddl, zeroPlan, 'martice');
  ok('rebuilt form is the one used for Martice (it has a City box)', 'City' in r.f && !('Text3' in r.f), Object.keys(r.f).length);
  // 2026-12-05: the rebuilt RIC is now the fillable sent to Ray, with its own scripts live. Its Notes 5
  // calculation lays the remarks out as one flow (no forced line break) whenever anything on the form
  // changes, so the tool writes that same flow (a forced break would be undone by the first edit, and a
  // change after a signature shows as "updated after signing"). The note still prints whole, last.
  {
    const t = rem(r.f).join(' ').replace(/\s+/g, ' ').trim();
    ok('rebuilt form: ACH sentence, benefit line, then the whole note, last (the form\'s own remark flow)',
      /^ACH bank withdrawals required to receive 0 percent financing and discount if applicable\. .*benefit of.* Row 2: additional right\(s\) of interment in the niche\.$/.test(t), rem(r.f));
  }
  ok('no page errors', r.errs.length === 0, r.errs);
}

console.log('\nR3 on the CIRGAS packet: the additional right goes on Addendum A');
{
  const { ctx, page, errs } = await open();
  await page.evaluate(() => { show('cem-quote', null); cemTypeAN.checked = true; cemQuoteTypeChange(); cemClientName.value = 'Ruling Twelve Two'; });
  await set(page, { qNicheName: 'Garden of Meditation Niches', qNichePrice: 5995, qNicheAddRight: 1 });
  await model(page);
  await page.evaluate(() => { show('an-contract', null); anImportFromCemeteryQuote(); anPurchName.value = 'Pat Example'; });
  const dl = page.waitForEvent('download', { timeout: 90000 });
  await page.evaluate(() => generateCirgasPacket());
  const d = await dl;
  const tmp = (process.env.TEMP || '/tmp') + '/bw-cirgas-1202-' + process.pid + '.xlsx';
  await d.saveAs(tmp);
  const zip = await JSZip.loadAsync(fs.readFileSync(tmp));
  fs.unlinkSync(tmp);
  const wb = await zip.file('xl/workbook.xml').async('string');
  const rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const relMap = {};
  for (const mm of rels.matchAll(/<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap[mm[1]] = mm[2];
  const paths = {};
  for (const mm of wb.matchAll(/<sheet name="([^"]+)"[^>]*r:id="(rId\d+)"/g)) paths[mm[1].replace(/&amp;/g, '&')] = 'xl/' + relMap[mm[2]].replace(/^\.?\/?/, '');
  const cell = async (sheet, coord) => {
    const xml = await zip.file(paths[sheet]).async('string');
    const mm = xml.match(new RegExp('<c r="' + coord + '"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)'));
    const v = mm && (mm[2] || '').match(/<v>([\s\S]*?)<\/v>/);
    return v ? +v[1] : null;
  };
  ok('Cemetery Contract space = the niche only ($5,995)', near(await cell('Cemetery Contract', 'I22'), 5995), await cell('Cemetery Contract', 'I22'));
  ok('Cemetery Contract ECF = the niche ECF only ($599.50)', near(await cell('Cemetery Contract', 'I23'), 599.5), await cell('Cemetery Contract', 'I23'));
  ok('Addendum A space = $2,997.50', near(await cell('Addendum A', 'I22'), 2997.5), await cell('Addendum A', 'I22'));
  ok('Addendum A ECF = $299.75', near(await cell('Addendum A', 'I23'), 299.75), await cell('Addendum A', 'I23'));
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// ═════════════════════════════════════════════════════════════════════════════════════
console.log('\nR4. Family 45-Day Certificate + Q4 O&C credit stack');
{
  const { ctx, page, errs } = await open();
  const addDisc = (mode) => page.evaluate((md) => { addCemDiscount(); const s = document.querySelector('#cemDiscountList .disc-row:last-child .disc-mode'); s.value = md; cemDiscModeChange(s); if (md === 'promo_family45') { const t = new Date(Date.now() - 10 * 864e5); s.closest('.disc-row').querySelector('.disc-f45-date').value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); } }, mode);
  const discs = async () => (await model(page)).lines.filter(l => l.isDiscount);

  // WMP202650175: a $6,995 garden space, one burial O&C: 15% + $1,000 = $2,049.25
  await set(page, { qGarden: '8|6995|1050', qOCLawnSingle: true });
  await addDisc('promo_family45');
  let ds = await discs();
  ok('certificate alone: 15% = $1,049.25', ds.length === 1 && near(-ds[0].amount, 1049.25), ds);
  await addDisc('promo_burial');
  ds = await discs();
  const tot = ds.reduce((s, l) => s - l.amount, 0);
  ok('certificate + Q4 burial row = $2,049.25 (WMP202650175)', near(tot, 2049.25), ds);
  const q4 = ds.find(l => /O&C/.test(l.label));
  ok('the Q4 row is the $1,000 O&C credit only', q4 && near(-q4.amount, 1000) && q4.ocDiscAmount === 1000, q4);
  ok('…with no property rate (RIC will not print "0% Prop Disc")', q4 && q4.propDiscPct == null, q4);
  ok('…and its label reads as an O&C credit', q4 && /^−\$1,000 Burial O&C$/.test(q4.label), q4 && q4.label);
  const warn = await page.evaluate(() => cemVetPromoWarn.style.display !== 'none' ? cemVetPromoWarn.textContent : '');
  ok('the counselor is told the property is discounted once', /discounted once/.test(warn), warn);

  // WMP202650124: two $16,995 spaces, two burial O&Cs: 15% ($5,098.50) + 2 x $1,000 = $7,098.50
  await page.evaluate(() => resetCemQuote());
  await set(page, { qGarden: '6_best|16995|2550', qGardenQty: 2, qOCLawnSingle: true, qOCLawnSingleQty: 2 });
  await addDisc('promo_family45');
  await addDisc('promo_burial');
  ds = await discs();
  ok('two spaces: 15% + 2 x $1,000 = $7,098.50 (WMP202650124)', near(ds.reduce((s, l) => s - l.amount, 0), 7098.5), ds);

  // order does not matter
  await page.evaluate(() => { cemDiscountList.innerHTML = ''; });
  await addDisc('promo_burial');
  await addDisc('promo_family45');
  ds = await discs();
  ok('Q4 row first, certificate second: same $7,098.50', near(ds.reduce((s, l) => s - l.amount, 0), 7098.5), ds);

  // controls: each alone is unchanged
  await page.evaluate(() => resetCemQuote());
  await set(page, { qGarden: '8|6995|1050', qOCLawnSingle: true });
  await addDisc('promo_burial');
  ds = await discs();
  ok('Q4 burial row alone still 10% + $1,000 = $1,699.50', ds.length === 1 && near(-ds[0].amount, 1699.5) && ds[0].propDiscPct === 10, ds);
  ok('no stacking note without the certificate', !(await page.evaluate(() => /discounted once/.test(cemVetPromoWarn.textContent))));
  // cremation side: niche + niche inurnment, certificate + Q4 cremation row = 15% + $500
  await page.evaluate(() => resetCemQuote());
  await set(page, { qNicheName: 'Rock of Ages Columbarium', qNichePrice: 7995, qOCNiche: true });
  await addDisc('promo_family45');
  await addDisc('promo_crem');
  ds = await discs();
  ok('niche: certificate 15% ($1,199.25) + $500 cremation O&C = $1,699.25', near(ds.reduce((s, l) => s - l.amount, 0), 1699.25), ds);
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// ═════════════════════════════════════════════════════════════════════════════════════
console.log('\nFH: plan savings need a Bonney Watson casket or container (staff-only note, 12/02)');
{
  const { ctx, page, errs } = await open();
  const r = await page.evaluate(() => {
    show('fh-quote', null);
    const SEL = { burial:'fhBurialPlan', crem:'fhCremPlan', direct:'fhDirectCremPlan', dburial:'fhDirectBurialPlan',
                  terra:'fhTerraPlan', ship:'fhShipPlan', disinter:'fhDisinterPlan' };
    const plan = (type, key) => { resetFHQuote(); el(SEL[type]).value = key; fhPlanChange(type); fhUpdate(); };
    const shown = () => { const n = el('fhPlanCasketNote'); return !!n && n.style.display !== 'none'; };
    // 12/12: cremation plans show ONE warning, the cremation plan-savings text in fhNoContainerNote.
    const shownCrem = () => { const n = el('fhNoContainerNote'); return !!n && n.style.display !== 'none' && /savings apply only/.test(n.textContent); };
    const savings = () => -(_fhLines || []).filter(l => l.isDiscount && / Discount/.test(l.label)).reduce((s, l) => s + l.amount, 0);
    const o = {};
    plan('burial', '7220');
    o.burialNone = { shown: shown(), savings: savings(), text: el('fhPlanCasketNote').textContent };
    o.familyModel = JSON.stringify(bwFhQuoteModel());
    o.noPrintClass = el('fhPlanCasketNote').classList.contains('no-print');
    fhCaskets.push({ name: 'Test Casket', price: 2995, qty: 1 }); fhCasketRender(); fhUpdate();
    o.burialCasket = { shown: shown(), savings: savings() };
    plan('dburial', '3780c');
    o.dburialCustomer = { shown: shown(), savings: savings() };
    plan('direct', '3055c');
    o.directCustomer = { shown: shown(), savings: savings() };
    plan('dburial', '3780b');
    o.dburialBwNone = shown();
    fhCaskets.push({ name: 'Test Casket', price: 2995, qty: 1 }); fhUpdate();
    o.dburialBwCasket = shown();
    plan('crem', '6725');
    o.cremNone = { shown: shown(), crem: shownCrem(), savings: savings() };
    const cc = el('fhCremContainer'); cc.value = [...cc.options].find(x => parseFloat(x.value) > 0).value; fhUpdate();
    o.cremContainer = shown() || shownCrem();
    plan('direct', '3535');
    o.directTrayview = { shown: shown(), savings: savings() };
    plan('terra', '7795');
    o.terra = shown();
    plan('ship', '4290');
    o.ship = shown();
    // 12/12: on a cremation plan a BW rental casket qualifies
    plan('crem', '6725');
    const rc = el('fhRentalCasket'); rc.value = [...rc.options].find(x => parseFloat(x.value) > 0).value; fhUpdate();
    o.cremRental = shown() || shownCrem();
    return o;
  });
  ok('burial plan, no casket: note shown, savings NOT removed', r.burialNone.shown && r.burialNone.savings > 0, r.burialNone);
  // Reworded 12/12 (Martice): burial packages only; cremation plans get their own wording (test-fh-no-container-warning.mjs).
  ok('note wording is the ruling', r.burialNone.text === "This plan's savings apply only when the casket is bought from Bonney Watson. No casket is on this quote yet. If the family is providing their own, use Remove plan savings.", r.burialNone.text);
  ok('never on family outputs: not in the FH family quote model', !/savings apply only/i.test(r.familyModel));
  ok('the note is marked no-print', r.noPrintClass);
  ok('burial plan + BW casket: note hidden, savings unchanged', !r.burialCasket.shown && r.burialCasket.savings === r.burialNone.savings, r.burialCasket);
  // Exceptions (Martice 12/02): the GPL customer-provided packages keep their savings, no note.
  ok('Direct Burial (Customer-Provided Casket): no note, savings kept', !r.dburialCustomer.shown && r.dburialCustomer.savings > 0, r.dburialCustomer);
  ok('Direct Cremation (Customer-Provided Container): no note', !r.directCustomer.shown, r.directCustomer);
  ok('Direct Burial, BW casket billed separately: shown until a casket is added', r.dburialBwNone && !r.dburialBwCasket, [r.dburialBwNone, r.dburialBwCasket]);
  ok('cremation plan, no container: ONE warning (the cremation plan-savings note), savings kept', r.cremNone.crem && !r.cremNone.shown && r.cremNone.savings > 0, r.cremNone);
  ok('cremation plan + BW cremation container: hidden', !r.cremContainer);
  ok('cremation plan + BW rental casket only: hidden (12/12: a rental qualifies on a cremation plan)', !r.cremRental);
  ok('Direct Cremation with its Trayview container in the plan: hidden', !r.directTrayview.shown, r.directTrayview);
  ok('Terramation / Forwarding: never shown', !r.terra && !r.ship, [r.terra, r.ship]);
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
