// Shared boot for the tests/test-gap-*.mjs suites (app-gap batch 1F, Martice 12/21).
// Real index.html in headless Chromium against tests/fake-firebase.js. Production Firebase is
// never contacted, and no suite calls a save / persist function: saved quotes are seeded into
// the in-memory store only. Not matched by run-all's /^test-.*\.mjs$/ filter.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

export async function boot() {
  const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) { pass++; console.log('  PASS  ' + n); }
    else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); }
  };
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  const done = async () => {
    ok('no page errors', errs.length === 0, errs);
    await browser.close();
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  };
  return { browser, ctx, page, ok, done };
}
