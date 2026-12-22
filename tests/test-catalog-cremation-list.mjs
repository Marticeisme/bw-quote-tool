// Cremation list (Martice 12/21): "some of those wood caskets can't be cremated, which is why
// there is the 18. That's also exactly what are listed on Batesville's page."
//
// A casket is safe to cremate ONLY if it is one of the caskets in the Cremation & Rental page's
// "Caskets Suitable for Cremation" section. Material never decides it. Checked everywhere a
// casket says it:
//   1. Catalog cards (all four casket catalogs): data-crem Yes only on the list; the card's
//      suitable-for line is "Burial or Cremation" on the list and "Burial" everywhere else.
//   2. "Safe to cremate" filter: picking Yes shows exactly the listed caskets on each page.
//   3. Every casket product page: Safe to cremate Yes/No and Suitable for, on screen and in the
//      one-page print; no "Wood, so it is safe to cremate" style line.
//   4. Compare data (catalog/data-caskets.js) and the compare page + its print.
// Cremation containers keep "Made for cremation"; rental caskets keep their own labels.
import { chromium } from 'playwright';
import vm from 'vm';
import { BASE } from './_base.mjs';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 700) : '')); } };
const sameSet = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
const diff = (a, b) => ({ extra: [...a].filter(x => !b.has(x)).slice(0, 10), missing: [...b].filter(x => !a.has(x)).slice(0, 10) });

const browser = await chromium.launch();

// ------------------------------------------------------------------ the list, read from the page itself
let page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(BASE + 'cremation-containers-rental-caskets.html', { waitUntil: 'networkidle' });
const listed = await page.evaluate(() => [...document.querySelectorAll('#cat-cremation-caskets .product-card')].map(c => ({
  key: c.getAttribute('data-item'), name: c.querySelector('.product-name').textContent.trim() })));
await page.close();
const LIST = new Set(listed.map(x => x.key));
ok(`"Caskets Suitable for Cremation" holds the 18 caskets: ${listed.map(x => '#' + x.key + ' ' + x.name).join(', ')}`, LIST.size === 18 && listed.length === 18, listed.length);

// ------------------------------------------------------------------ 1 + 2. cards and the filter
const casketKeys = new Set();
for (const file of ['all-caskets.html', 'metal-caskets.html', 'wood-caskets.html', 'cremation-containers-rental-caskets.html']) {
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + file, { waitUntil: 'networkidle' });
  const cards = await page.evaluate(() => [...document.querySelectorAll('.product-card')]
    .filter(c => /^caskets\//.test(c.querySelector('a.card-link').getAttribute('href')))
    .map(c => ({ key: c.getAttribute('data-item'), crem: c.getAttribute('data-crem'),
                 suit: [...c.querySelectorAll('.product-detail')].map(d => d.textContent.trim()).filter(t => /^(Burial|Cremation)/.test(t)),
                 search: c.getAttribute('data-search') || '' })));
  cards.forEach(c => casketKeys.add(c.key));
  const bad = cards.filter(c => LIST.has(c.key)
    ? !(c.crem === 'Yes' && c.suit.length === 1 && c.suit[0] === 'Burial or Cremation')
    : !(c.crem === 'No' && c.suit.length === 1 && c.suit[0] === 'Burial' && !/cremat/.test(c.search)));
  ok(`${file}: ${cards.length} casket cards, "Yes"/"Burial or Cremation" only on the list, "No"/"Burial" on the rest`, cards.length > 0 && bad.length === 0, bad.slice(0, 5));

  // the filter: Yes = exactly the listed caskets on this page (group hidden when the page has one value)
  const want = cards.filter(c => LIST.has(c.key)).map(c => c.key).sort();
  const r = await page.evaluate(() => {
    const opt = [...document.querySelectorAll('#facets .facet-opt input')].find(i => i.value === 'Yes' && /cremate/i.test(i.closest('.facet').textContent));
    const vals = [...document.querySelectorAll('#facets .facet')].filter(f => /Safe to cremate/.test(f.textContent))
      .flatMap(f => [...f.querySelectorAll('.facet-opt input')].map(i => i.value));
    if (!opt) return { vals, shown: null };
    opt.click();
    const shown = [...document.querySelectorAll('.product-card')].filter(c => c.style.display !== 'none').map(c => c.getAttribute('data-item')).sort();
    opt.click();
    return { vals, shown };
  });
  if (r.shown === null) ok(`${file}: Safe to cremate filter hidden (one value on this page: ${want.length ? 'Yes' : 'No'})`,
                           (want.length === 0 || want.length === cards.length) && r.vals.length === 0, r);
  else {
    const shownCaskets = r.shown.filter(k => casketKeys.has(k));
    ok(`${file}: Safe to cremate = Yes shows exactly the ${want.length} listed caskets`, JSON.stringify(shownCaskets) === JSON.stringify(want) && !r.vals.some(v => /wood|metal|fiberboard/i.test(v)), { r, want });
  }
  await page.close();
}

// ------------------------------------------------------------------ 3. every casket product page (+ print)
const keys = [...casketKeys];
const pageCrem = new Set();
const badPages = [];
async function worker(list) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pg = await ctx.newPage();
  for (const k of list) {
    await pg.goto(BASE + 'caskets/' + k + '.html', { waitUntil: 'domcontentloaded' });
    const read = () => pg.evaluate(() => {
      const key = [...document.querySelectorAll('.keys li')].find(li => li.querySelector('.k').textContent === 'Safe to cremate');
      const spec = [...document.querySelectorAll('.spec tr')].find(tr => tr.querySelector('th').textContent === 'Suitable for');
      return { crem: key ? key.querySelector('.v').childNodes[0].textContent.trim() + '|' + key.querySelector('.v').textContent.trim() : '',
               shown: !!key && getComputedStyle(key).display !== 'none',
               suit: spec ? spec.querySelector('td').textContent : '', text: document.body.innerText };
    });
    const r = await read();
    const yes = /\bYes\b/.test(r.crem);
    if (yes) pageCrem.add(k);
    const okay = LIST.has(k)
      ? (yes && /On our cremation list\./.test(r.crem) && r.suit === 'Burial or cremation')
      : (/\bNo\b/.test(r.crem) && r.suit === 'Burial' && !/cremation list|safe to cremate, and/i.test(r.text.replace(/Safe to cremate/g, '')));
    const wordy = /so it is safe to cremate|Wood, so|wood or fiberboard/i.test(r.text);
    await pg.emulateMedia({ media: 'print' });
    const p = await read();
    await pg.emulateMedia({ media: 'screen' });
    if (!okay || wordy || !p.shown || p.crem !== r.crem) badPages.push({ k, r: { crem: r.crem, suit: r.suit }, wordy, print: p.shown });
  }
  await ctx.close();
}
const N = 4;
await Promise.all(Array.from({ length: N }, (_, i) => worker(keys.filter((_, j) => j % N === i))));
ok(`casket product pages: ${pageCrem.size} of ${keys.length} say Safe to cremate Yes, exactly the 18; the rest say No and Suitable for Burial (screen and print)`,
   sameSet(pageCrem, LIST) && badPages.length === 0, { ...diff(pageCrem, LIST), bad: badPages.slice(0, 4) });

// ------------------------------------------------------------------ 4. compare data + compare page
const ctxv = { window: {} };
vm.runInNewContext(await (await fetch(BASE + 'catalog/data-caskets.js')).text(), ctxv);
const D = ctxv.window.BW_COMPARE_DATA.caskets;
const rowOf = (d, label) => { for (const [, rows] of d.groups) for (const [k, v] of rows) if (k === label) return v; return ''; };
const dataYes = new Set(), dataBad = [];
for (const [pid, d] of Object.entries(D)) {
  const k = pid.split('/')[1];
  const safe = rowOf(d, 'Safe to cremate'), suit = rowOf(d, 'Suitable for');
  if (d.kind === 'metal' || d.kind === 'wood') {
    if (safe === 'Yes') dataYes.add(k);
    if (LIST.has(k) ? !(safe === 'Yes' && suit === 'Burial or cremation') : !(safe === 'No' && suit === 'Burial')) dataBad.push({ pid, safe, suit });
  } else if (d.kind === 'container' && safe !== 'Yes') dataBad.push({ pid, safe });
}
ok('compare data: Safe to cremate Yes on exactly the 18 caskets (and the containers); Suitable for follows', sameSet(dataYes, LIST) && dataBad.length === 0, { ...diff(dataYes, LIST), dataBad: dataBad.slice(0, 5) });

// one listed wood casket, one unlisted wood casket, one metal casket side by side
const unlistedWood = Object.entries(D).find(([pid, d]) => d.kind === 'wood' && !LIST.has(pid.split('/')[1]))[0];
const metal = Object.entries(D).find(([, d]) => d.kind === 'metal')[0];
const trio = ['caskets/229305', unlistedWood, metal];
page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(BASE + 'catalog/compare.html?type=caskets&items=' + trio.map(encodeURIComponent).join(','), { waitUntil: 'load' });
const cmp = () => page.evaluate(() => {
  const row = l => { const r = [...document.querySelectorAll('.crow')].find(r => r.firstElementChild.textContent.trim() === l); return r ? [...r.children].slice(1).map(c => c.textContent.trim()) : null; };
  return { safe: row('Safe to cremate'), suit: row('Suitable for') };
});
const c1 = await cmp();
ok(`compare page: ${trio.join(' / ')} read Yes / No / No and Burial or cremation / Burial / Burial`,
   JSON.stringify(c1.safe && c1.safe.slice(0, 3)) === '["Yes","No","No"]' && JSON.stringify(c1.suit && c1.suit.slice(0, 3)) === '["Burial or cremation","Burial","Burial"]', c1);
await page.emulateMedia({ media: 'print' });
const c2 = await cmp();
const pdf = (await page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true })).toString('latin1');
const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, links = (pdf.match(/\/Subtype\s*\/Link/g) || []).length;
ok('compare print: same Yes / No / No, 1 page, 0 links', JSON.stringify(c2) === JSON.stringify(c1) && pages === 1 && links === 0, { c2, pages, links });
await page.close();

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
