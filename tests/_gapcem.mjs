// Shared page setup for the tests/test-gap-*.mjs cemetery suites (app vs website gap list, 12/21).
// Not matched by run-all's /^test-.*\.mjs$/ filter, so it never runs as a suite on its own.
//
// Fake Firebase only: production is never contacted, and nothing here calls a save/persist function.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

export async function openCem() {
  const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) { pass++; console.log('  PASS  ' + n); }
    else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); }
  };
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  await page.waitForTimeout(250);

  // Page-scope helpers. __G.fresh() clears the cemetery builder; __G.read() returns the priced
  // lines, the buckets and the total exactly as the app figured them.
  await page.evaluate(() => {
    window.__G = {
      fresh() {
        show('cem-quote', null);
        resetCemQuote();
        vaultItems.length = 0;
        document.getElementById('cemDiscountList').innerHTML = '';
        const pn = document.getElementById('cemTypePN'); if (pn) { pn.checked = true; cemQuoteTypeChange(); }
      },
      garden(re) {
        const g = document.getElementById('qGarden');
        const o = [...g.options].find((x) => re.test(x.text) && (x.value || '').split('|').length >= 2);
        if (!o) throw new Error('no garden ' + re);
        g.value = o.value;
        return o.value;
      },
      addDisc(mode, amt) {
        addCemDiscount();
        const rows = document.querySelectorAll('#cemDiscountList .disc-row');
        const row = rows[rows.length - 1];
        row.querySelector('.disc-mode').value = mode;
        cemDiscModeChange(row.querySelector('.disc-mode'));
        if (amt != null) row.querySelector('.disc-amt').value = String(amt);
        return row;
      },
      vault(re, q) {
        const v = document.getElementById('qVault');
        v.selectedIndex = [...v.options].findIndex((x) => re.test(x.text));
        if (v.selectedIndex < 0) throw new Error('no vault ' + re);
        document.getElementById('qVaultQty').value = String(q || 1);
        vaultAdd();
      },
      read() {
        cemUpdate();
        const lines = (_cemLines || []).map((l) => ({ ...l }));
        const items = lines.filter((l) => !l.isDiscount && !l.isTax);
        const discs = lines.filter((l) => l.isDiscount);
        return {
          lines: lines.map((l) => ({ label: l.label, amount: l.amount, taxable: !!l.taxable, isDiscount: !!l.isDiscount })),
          taxableSub: items.filter((l) => l.taxable).reduce((a, l) => a + l.amount, 0),
          exemptSub: items.filter((l) => !l.taxable).reduce((a, l) => a + l.amount, 0),
          ecf: items.filter((l) => /ECF/i.test(l.label)).reduce((a, l) => a + l.amount, 0),
          rights: items.filter((l) => l.isSecondRight && !/ECF/i.test(l.label)).reduce((a, l) => a + l.amount, 0),
          disc: discs.reduce((a, l) => a - l.amount, 0),
          discLabels: discs.map((l) => l.label),
          tax: _fqTaxOf(lines),
          total: _cemTotal,
          warn: (document.getElementById('cemVetPromoWarn') || {}).textContent || '',
        };
      },
    };
  });
  const done = async () => {
    ok('no page errors', errs.length === 0, errs);
    await browser.close();
    console.log('\n' + pass + ' passed, ' + fail + ' failed');
    process.exit(fail ? 1 : 0);
  };
  // The printed family quote (printCemQuote -> HTML print window), as plain text.
  const printText = async () => {
    const pp = ctx.waitForEvent('page', { timeout: 20000 });
    await page.evaluate(() => {
      const ro = window.open;
      window.open = function () { const w = ro.apply(window, arguments); try { w.print = function () {}; } catch (e) {} window.open = ro; return w; };
      printCemQuote();
    });
    const pop = await pp;
    await pop.waitForLoadState('domcontentloaded');
    await pop.waitForTimeout(400);
    const t = await pop.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    await pop.close();
    return t;
  };
  return { page, ok, done, printText, near: (a, b, t = 0.005) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= t };
}
