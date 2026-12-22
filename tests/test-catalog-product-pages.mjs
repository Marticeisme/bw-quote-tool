// Catalog refresh (Martice 12/21): every card is a real link to its own product page, and
// every product page works. Not spot checks: this walks ALL catalog cards and ALL product
// pages (about 500).
//
//   1. Seven catalogs (Sympathy Flowers joined 12/22): 0 console errors; every card carries a .card-link (target=_blank,
//      rel=noopener, hidden "opens in a new tab" text) to a page that exists.
//   2. Every product page: 0 console errors, 0 broken images (lazy images forced to load),
//      noindex, its own <title>, the card's exact name and price (the data rule: prices are
//      copied, never changed), "Item #" only in front of a real item number.
//   3. Every product page prints as exactly ONE Letter page with ZERO link annotations.
//   4. ?family: product pages hide the staff navigation, and every visible link either
//      stays inside the catalog with ?family carried over or is bonneywatson.com.
//
// No Firebase involved: these are static pages.
import { chromium } from 'playwright';
import { BASE } from './_base.mjs';

let pass = 0, fail = 0;
const fails = [];
const ok = (n, c, x) => { if (c) { pass++; } else { fail++; fails.push(n); console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 600) : '')); } };
const say = (n) => console.log('  PASS  ' + n);

const CATALOGS = ['all-caskets.html', 'metal-caskets.html', 'wood-caskets.html', 'cremation-containers-rental-caskets.html',
  'urns-guide.html', 'keepsake-urns-guide.html', 'sympathy-flowers.html'];
const browser = await chromium.launch();

// ------------------------------------------------------------------ 1. catalogs
const cards = new Map();   // href -> {name, price, item, from}
for (const file of CATALOGS) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(BASE + file, { waitUntil: 'networkidle' });
  const r = await page.evaluate(() => [...document.querySelectorAll('.product-card')].map(c => {
    const a = c.querySelector('a.card-link');
    return { href: a && a.getAttribute('href'), target: a && a.target, rel: a && a.rel,
             sr: a ? a.textContent.replace(/\s+/g, ' ').trim() : '',
             name: c.querySelector('.product-name').textContent.trim(),
             price: c.querySelector('.product-price').textContent.trim(),
             meta: (c.querySelector('.product-meta') || { textContent: '' }).textContent.trim() };
  }));
  const bad = r.filter(x => !x.href || x.target !== '_blank' || !/noopener/.test(x.rel) || !/opens in a new tab/.test(x.sr) || !x.sr.startsWith(x.name));
  ok(`${file}: all ${r.length} cards are real new-tab links with a name and "opens in a new tab"`, r.length > 0 && bad.length === 0, bad.slice(0, 3));
  for (const x of r) {
    const prev = cards.get(x.href);
    if (prev && (prev.price !== x.price || prev.name !== x.name)) ok(`${x.href}: same product shows the same name and price in ${prev.from} and ${file}`, false, { prev, x });
    if (!prev) cards.set(x.href, { ...x, from: file });
  }
  // the old pop-up is gone; clicking a card's photo follows the link instead
  const popup = await page.evaluate(() => !!document.getElementById('productModal'));
  ok(`${file}: no product pop-up left on the page`, !popup);
  ok(`${file}: 0 console errors`, errs.length === 0, errs);
  if (!fail) say(`${file}: ${r.length} cards`);
  await page.close();
}

// ------------------------------------------------------------------ 2 + 3. product pages
const hrefs = [...cards.keys()];
let checked = 0, printed = 0;
const pdfStats = [];
async function worker(list) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  let errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('requestfailed', r => errs.push('request failed ' + r.url()));
  for (const href of list) {
    errs = [];
    const card = cards.get(href);
    const resp = await page.goto(BASE + href, { waitUntil: 'load' });
    if (!resp || resp.status() !== 200) { ok(`${href}: page exists`, false, resp && resp.status()); continue; }
    const r = await page.evaluate(async () => {
      document.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; });
      await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(res => { i.onload = i.onerror = res; setTimeout(res, 8000); })));
      const thumbs = [...document.querySelectorAll('.thumb')].map(t => t.dataset.full);
      const thumbOk = await Promise.all(thumbs.map(u => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = u; })));
      return {
        broken: [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')),
        badThumbs: thumbs.filter((u, i) => !thumbOk[i]),
        robots: (document.querySelector('meta[name=robots]') || {}).content,
        title: document.title,
        h1: document.querySelector('h1.pname').textContent.trim(),
        price: document.querySelector('.pprice').textContent.trim(),
        item: (document.querySelector('.pitem') || { textContent: '' }).textContent.trim(),
        specItem: [...document.querySelectorAll('.spec th')].some(th => th.textContent === 'Item number'),
        advisor: document.querySelector('.ps-foot').textContent,
        oldTitle: /Family Service Advisor/.test(document.body.innerHTML),
      };
    });
    const flower = href.startsWith('flowers/');            // the florist's own item numbers (T267-3A)
    const numeric = flower || /^#\d[\d-]*$/.test(card.meta);
    ok(`${href}: 0 broken images (${r.broken.join(', ')})`, r.broken.length === 0 && r.badThumbs.length === 0, r);
    ok(`${href}: noindex + own title`, r.robots === 'noindex' && r.title.endsWith(' - Bonney Watson') && r.title.startsWith(card.name.replace(/\//g, ' - ').slice(0, 8)), r.title);
    ok(`${href}: same name and price as its card`, r.h1 === card.name && r.price === card.price, { r: [r.h1, r.price], card });
    ok(`${href}: "Item #" only for a real item number`,
       numeric ? (r.item === 'Item ' + card.meta && (flower || r.specItem)) : (!/Item #/.test(r.item) && !r.specItem), { item: r.item, meta: card.meta });
    ok(`${href}: signed Family Service Director`, /Family Service Director/.test(r.advisor) && !r.oldTitle);

    // 3. print: exactly one Letter page, no links
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true });
    await page.emulateMedia({ media: 'screen' });
    const raw = pdf.toString('latin1');
    const pages = (raw.match(/\/Type\s*\/Page[^s]/g) || []).length;
    const links = (raw.match(/\/Subtype\s*\/Link/g) || []).length;
    pdfStats.push({ href, pages });
    ok(`${href}: prints as 1 page with 0 link annotations`, pages === 1 && links === 0, { pages, links });
    printed++;
    ok(`${href}: 0 console errors`, errs.length === 0, errs);
    checked++;
  }
  await ctx.close();
}
const N = 4;
await Promise.all(Array.from({ length: N }, (_, i) => worker(hrefs.filter((_, j) => j % N === i))));
say(`${checked} of ${hrefs.length} product pages loaded, checked and printed (${printed} PDFs)`);
ok('every card links to a product page that was checked', checked === hrefs.length, { checked, total: hrefs.length });

// ------------------------------------------------------------------ 4. ?family on product pages
for (const href of ['caskets/229305.html', 'urns/272051.html', 'keepsakes/282810.html', 'cremation/242414.html', 'flowers/T230-3A.html']) {
  for (const q of ['', '?family']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(BASE + href + q, { waitUntil: 'load' });
    await page.evaluate(() => localStorage.setItem('bw-compare-v1:caskets', '[]'));
    const r = await page.evaluate(() => {
      const vis = e => !!e && e.offsetParent !== null;
      return { fam: document.documentElement.classList.contains('family-view'),
               back: vis(document.querySelector('.nav-back')), footer: vis(document.querySelector('.site-footer')),
               nav: vis(document.querySelector('.topnav')),
               links: [...document.querySelectorAll('a[href]')].filter(vis).map(a => a.getAttribute('href')).filter(h => !h.startsWith('#')) };
    });
    const want = q === '?family';
    const linksOk = !want || r.links.every(h => h === 'https://www.bonneywatson.com' || (/[?&]family(&|$)/.test(h) && !/guides\.html|index\.html/.test(h)));
    ok(`${href}${q}: family=${want} hides staff nav (${want}), every visible link keeps ?family`,
       r.fam === want && r.back === !want && r.footer === !want && r.nav === !want && linksOk, r);
    await page.close();
  }
}
say('?family on product pages');

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
