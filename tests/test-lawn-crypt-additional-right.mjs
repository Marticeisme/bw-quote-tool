// Garden 21 lawn crypt: "Additional right" (Martice 12/09 + 12/10).
//
// A lawn crypt comes with two rights, so it offers NO "Second right". Its one extra right is named
// "Additional right" and is priced like a standard Garden 21 second right: half the Garden 21 –
// Garden of Prayer space + half its ECF ($3,497.50 + $525.00 = $4,022.50 at today's $6,995 +
// $1,050), read from the Garden 21 option so it follows price changes. Staff see a tooltip
// "Confirm pricing with a manager before selling."; the family PDF never does.
// Every other space keeps its 2nd/3rd rights exactly as before.
//
// Fake Firebase only; production is never contacted. Save/persist functions are replaced with
// throwers first, so nothing here can write.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const c2 = (n) => Math.round(n * 100) / 100;
const TIP = 'Confirm pricing with a manager before selling.';
const LCRYPT = 'lawn_crypt|14000|2100', G21 = '21|6995|1050', G6 = '6_good|14995|2250';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('dialog', (d) => d.dismiss());
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);
await page.evaluate(() => {
  window.bwStampExport = function () {}; window.logQuoteHistory = function () {};
  ['persistSavedQuotes', 'saveCemQuote', 'saveFhQuote', 'saveCombQuote', 'saveQuote', 'cloudSaveCemQuote'].forEach((n) => {
    if (typeof window[n] === 'function') window[n] = function () { throw new Error('test must not save: ' + n); };
  });
});

async function quote(o) {
  return page.evaluate((o) => {
    const $ = (id) => document.getElementById(id);
    const vis = (id) => { const e = $(id); return !!e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; };
    show('cem-quote', null);
    resetCemQuote();
    $('cemClientName').value = 'Test Family';
    $('qGarden').value = o.garden || '';
    cemUpdate();
    if (o.qty) $('qGardenQty').value = String(o.qty);
    $('qSpaceOwned').checked = !!o.owned;
    $('q2ndRight').checked = !!o.second;
    $('q3rdRight').checked = !!o.third;
    cemUpdate(); cemUpdate();
    return {
      lines: (_cemLines || []).map((l) => [l.label, Math.round(l.amount * 100) / 100, !!l.isSecondRight]),
      total: Math.round((_cemTotal || 0) * 100) / 100,
      row2: vis('q2ndRightRow'), row3: vis('q3rdRightRow'), second: $('q2ndRight').checked,
      lbl3: $('q3rdRightLblText').textContent, tipShown: vis('q3rdRightTip'), tipTitle: $('q3rdRightTip').title,
      disp3: $('q3rdRightDisp').textContent.trim(),
    };
  }, o);
}
const has = (r, label, amt) => r.lines.some((l) => l[0] === label && l[1] === amt);
const rights = (r) => r.lines.filter((l) => /Right/.test(l[0]));

console.log('\n1. Lawn crypt: no Second right, one Additional right with the staff tooltip');
{
  const r = await quote({ garden: LCRYPT });
  ok('Second right row hidden', r.row2 === false, r);
  ok('extra-right row shown, named "Additional right"', r.row3 && /^Additional right/.test(r.lbl3), r.lbl3);
  ok('tooltip shown with "' + TIP + '"', r.tipShown && r.tipTitle === TIP, r);
  const t = await quote({ garden: LCRYPT, third: true });
  ok('Additional Right = $3,497.50 (half the Garden 21 space)', has(t, 'Additional Right', 3497.5), t.lines);
  ok('Additional Right – ECF = $525.00 (half the Garden 21 ECF)', has(t, 'Additional Right – ECF', 525), t.lines);
  ok('both lines flagged isSecondRight (never promo-discounted; contracts route them as an extra right)', rights(t).every((l) => l[2]), t.lines);
  ok('on-screen amount $4,022.50', /4,022\.50/.test(t.disp3), t.disp3);
  ok('total goes up by exactly $4,022.50', c2(t.total - r.total) === 4022.5, [r.total, t.total]);
  ok('no Second/Third Right lines on a lawn crypt', !t.lines.some((l) => /^(Second|Third) Right/.test(l[0])), t.lines);
  const s = await quote({ garden: LCRYPT, second: true });
  ok('a ticked Second right is dropped (and unticked) on a lawn crypt', !s.second && rights(s).length === 0 && s.total === r.total, s);
  const q = await quote({ garden: LCRYPT, third: true, qty: 2 });
  ok('qty 2: ×2, doubled', has(q, 'Additional Right ×2', 6995) && has(q, 'Additional Right – ECF ×2', 1050), q.lines);
  const w = await quote({ garden: LCRYPT, third: true, owned: true });
  ok('owned lawn crypt: "Additional Right – Garden 21 – Lawn Crypt" still priced', has(w, 'Additional Right – Garden 21 – Lawn Crypt', 3497.5) && has(w, 'Additional Right – ECF', 525), w.lines);
}

console.log('\n2. The price follows the Garden 21 standard option (no hard-coded figure)');
{
  await page.evaluate(() => { const o = document.querySelector('#qGarden option[value^="21|"]'); window.__g21 = o.value; o.value = '21|8000|1200'; });
  const r = await quote({ garden: LCRYPT, third: true });
  ok('Garden 21 at $8,000 + $1,200 -> $4,000 + $600', has(r, 'Additional Right', 4000) && has(r, 'Additional Right – ECF', 600), r.lines);
  await page.evaluate(() => { document.querySelector('#qGarden option[value^="21|"]').value = window.__g21; });
}

console.log('\n3. Other spaces unchanged');
{
  const r = await quote({ garden: G21, second: true, third: true });
  ok('Garden 21 standard: 2nd + 3rd right rows, usual label, no tooltip', r.row2 && r.row3 && r.lbl3 === 'Add 3rd Right? (½ space + ½ ECF)' && !r.tipShown, r);
  ok('Garden 21 standard: Second Right $3,497.50 + ECF $525, Third Right the same', has(r, 'Second Right', 3497.5) && has(r, 'Second Right – ECF', 525) && has(r, 'Third Right', 3497.5) && has(r, 'Third Right – ECF', 525), r.lines);
  const g = await quote({ garden: G6, second: true, third: true });
  ok('Garden 6: Second/Third Right still half of $14,995 + half of $2,250', has(g, 'Second Right', 7497.5) && has(g, 'Third Right', 7497.5) && has(g, 'Second Right – ECF', 1125), g.lines);
  // switching back from a lawn crypt restores the label
  await quote({ garden: LCRYPT });
  const b = await quote({ garden: G6 });
  ok('label and tooltip reset after leaving the lawn crypt', b.lbl3 === 'Add 3rd Right? (½ space + ½ ECF)' && !b.tipShown && b.row2, b);
}

console.log('\n4. Family quote PDF: "Additional Right" with its price, no manager note');
{
  await quote({ garden: LCRYPT, third: true });
  const r = await page.evaluate(async () => {
    const md = bwCemQuoteModel();
    const texts = [];
    const orig = PDFLib.PDFPage.prototype.drawText;
    PDFLib.PDFPage.prototype.drawText = function (t) { texts.push(String(t)); return orig.apply(this, arguments); };
    try { await _fqBuildPDFBytes(md); } finally { PDFLib.PDFPage.prototype.drawText = orig; }
    const html = _fqRenderHTML(md);
    return { joined: texts.join(' | '), html };
  });
  ok('PDF draws "Additional Right"', /Additional Right/.test(r.joined), r.joined.slice(0, 600));
  ok('PDF draws $3,497.50 and $525.00', /\$3,497\.50/.test(r.joined) && /\$525\.00/.test(r.joined), r.joined.slice(0, 600));
  ok('PDF and print page carry no manager note', !/manager|Confirm pricing/i.test(r.joined) && !/Confirm pricing|with a manager/i.test(r.html));
}

console.log('\n5. Compare sheet Option B');
{
  const r = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const vis = (id) => { const e = $(id); return !!e && getComputedStyle(e).display !== 'none'; };
    resetOptionB();
    $('cmpB_garden').value = 'lawn_crypt|14000|2100';
    $('cmpB_2ndRight').checked = true; $('cmpB_3rdRight').checked = true;
    const res = calcBTotal();
    const out = { lines: res.lines.map((l) => [l.label, Math.round(l.amount * 100) / 100]), wrap2: vis('cmpB_2ndRightWrap'),
                  txt: $('cmpB_3rdRightTxt').textContent, tip: vis('cmpB_3rdRightTip'), tipTitle: $('cmpB_3rdRightTip').title };
    $('cmpB_garden').value = '21|6995|1050';
    $('cmpB_2ndRight').checked = true; $('cmpB_3rdRight').checked = true;
    const res2 = calcBTotal();
    out.g21 = res2.lines.map((l) => [l.label, Math.round(l.amount * 100) / 100]);
    out.wrap2b = vis('cmpB_2ndRightWrap'); out.txtb = $('cmpB_3rdRightTxt').textContent; out.tipb = vis('cmpB_3rdRightTip');
    resetOptionB(); calcBTotal();
    return out;
  });
  ok('lawn crypt: 2nd right box hidden, 3rd box reads "Additional right", tooltip shown', !r.wrap2 && r.txt === 'Additional right' && r.tip && r.tipTitle === TIP, r);
  ok('lawn crypt: Additional Right $3,497.50 + ECF $525, no 2nd/3rd Right', r.lines.some((l) => l[0] === 'Additional Right' && l[1] === 3497.5) && r.lines.some((l) => l[0] === 'Additional Right – ECF' && l[1] === 525) && !r.lines.some((l) => /^(2nd|3rd) Right/.test(l[0])), r.lines);
  ok('Garden 21 standard: 2nd + 3rd Right as before, usual label', r.wrap2b && r.txtb === 'Add 3rd Right?' && !r.tipb && r.g21.some((l) => l[0] === '2nd Right' && l[1] === 3497.5) && r.g21.some((l) => l[0] === '3rd Right' && l[1] === 3497.5), r);
}

ok('no page errors', errs.length === 0, errs);
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
