// Sample-engraving note (Martice 12/21): 68 urn and keepsake photos are Batesville's samples
// engraved with made-up names. Under THOSE photos only, a small note says
// "Sample engraving shown. Engraving is an additional cost."
//
//   1. Catalog cards: exactly the listed items carry the note, right under the photo, on
//      screen and in print (the downloadable catalog PDFs are printed from these pages).
//      No other card in any of the six catalogs has it.
//   2. Product pages: exactly the listed items' pages carry the note (all ~500 pages read),
//      under the main photo, on screen and in the one-page print.
//   3. Compare page: the data flags exactly the listed items; the Photos view shows the note
//      under their photo only, and keeps it in print.
//
// The list and the wording live in data/sample-engraving-skus.json. No Firebase: static pages.
import { chromium } from 'playwright';
import fs from 'fs';
import vm from 'vm';
import { BASE } from './_base.mjs';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x).slice(0, 600) : '')); } };

const cfg = JSON.parse(fs.readFileSync('data/sample-engraving-skus.json', 'utf8'));
const NOTE = 'Sample engraving shown. Engraving is an additional cost.';
ok('the note reads exactly as Martice asked, no em dash', cfg.note === NOTE && !/[\u2014\u2013]/.test(cfg.note), cfg.note);
const want = new Set([...cfg.urns.map(k => 'urns/' + k + '.html'), ...cfg.keepsakes.map(k => 'keepsakes/' + k + '.html')]);
ok('the list has 68 items (56 urns + 12 keepsakes), no repeats', cfg.urns.length === 56 && cfg.keepsakes.length === 12 && want.size === 68,
   { urns: cfg.urns.length, keepsakes: cfg.keepsakes.length, unique: want.size });
const sameSet = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
const diff = (a, b) => ({ extra: [...a].filter(x => !b.has(x)).slice(0, 8), missing: [...b].filter(x => !a.has(x)).slice(0, 8) });

const CATALOGS = ['all-caskets.html', 'metal-caskets.html', 'wood-caskets.html', 'cremation-containers-rental-caskets.html',
  'urns-guide.html', 'keepsake-urns-guide.html'];
const browser = await chromium.launch();

// ------------------------------------------------------------------ 1. catalog cards
const allHrefs = new Set();
const cardNoted = new Set();
for (const file of CATALOGS) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + file, { waitUntil: 'networkidle' });
  const r = await page.evaluate(() => [...document.querySelectorAll('.product-card')].map(c => {
    const n = c.querySelectorAll('.card-engr');
    const e = n[0];
    const img = c.querySelector('.product-img');
    const bi = img.getBoundingClientRect(), be = e ? e.getBoundingClientRect() : null;
    return { href: c.querySelector('a.card-link').getAttribute('href'), count: n.length, text: e ? e.textContent : '',
             afterPhoto: !!e && e.previousElementSibling === img && be.top >= bi.bottom - 1 && be.height > 0,
             color: e ? getComputedStyle(e).color : '', bg: e ? getComputedStyle(e).backgroundColor : '' };
  }));
  r.forEach(x => allHrefs.add(x.href));
  const noted = r.filter(x => x.count);
  noted.forEach(x => cardNoted.add(x.href));
  const expect = r.filter(x => want.has(x.href)).length;
  ok(`${file}: ${noted.length} of ${r.length} cards carry the note, exactly the listed ones (${expect})`,
     noted.length === expect && noted.every(x => want.has(x.href) && x.count === 1), noted.filter(x => !want.has(x.href) || x.count !== 1).slice(0, 5));
  ok(`${file}: every note is the exact wording, right under the photo, plain text (no box)`,
     noted.every(x => x.text === NOTE && x.afterPhoto && x.bg === 'rgba(0, 0, 0, 0)'), noted.filter(x => !(x.text === NOTE && x.afterPhoto && x.bg === 'rgba(0, 0, 0, 0)')).slice(0, 3));
  if (noted.length) {
    await page.emulateMedia({ media: 'print' });
    const shown = await page.evaluate(() => [...document.querySelectorAll('.card-engr')].filter(e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0).length);
    ok(`${file}: the note prints too (the downloadable catalog PDF is printed from this page)`, shown === noted.length, { shown, noted: noted.length });
  }
  await page.close();
}
ok('catalog cards: exactly the 68 listed items carry the note, across all six catalogs', sameSet(cardNoted, want), diff(cardNoted, want));

// ------------------------------------------------------------------ 2. product pages (all of them, as served)
const pageNoted = new Set();
const bad = [];
const hrefs = [...allHrefs];
for (let i = 0; i < hrefs.length; i += 25) {
  await Promise.all(hrefs.slice(i, i + 25).map(async h => {
    const s = await (await fetch(BASE + h)).text();
    const n = (s.match(/class="engr-note"/g) || []).length;
    if (n) pageNoted.add(h);
    if (n > 1 || (n && !s.includes(`<p class="engr-note">${NOTE}</p>`))) bad.push(h);
  }));
}
ok(`product pages: ${pageNoted.size} of ${hrefs.length} carry the note, exactly the 68 listed`, sameSet(pageNoted, want) && bad.length === 0, { ...diff(pageNoted, want), bad });

// a listed urn, a listed keepsake, and two that are not listed: placement, screen and print
for (const [href, listed] of [['urns/100059.html', true], ['keepsakes/148360.html', true], ['urns/272051.html', false], ['keepsakes/282810.html', false]]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + href, { waitUntil: 'load' });
  const look = () => page.evaluate(() => {
    const e = document.querySelector('.engr-note'), g = document.getElementById('galleryMain');
    if (!e) return null;
    const be = e.getBoundingClientRect(), bg = g.getBoundingClientRect();
    return { text: e.textContent, under: be.top >= bg.bottom - 1 && be.left >= bg.left - 1 && be.right <= bg.right + 1,
             shown: getComputedStyle(e).display !== 'none' && be.height > 0, bg: getComputedStyle(e).backgroundColor };
  });
  const s = await look();
  ok(`${href}: ${listed ? 'note under the main photo on screen' : 'no note'}`,
     listed ? (s && s.text === NOTE && s.under && s.shown && s.bg === 'rgba(0, 0, 0, 0)') : s === null, s);
  if (listed) {
    await page.emulateMedia({ media: 'print' });
    const p = await look();
    const pdf = (await page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true })).toString('latin1');
    const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, links = (pdf.match(/\/Subtype\s*\/Link/g) || []).length;
    ok(`${href}: note prints under the photo; still 1 page, 0 links`, p && p.shown && p.under && pages === 1 && links === 0, { p, pages, links });
  }
  await page.close();
}

// ------------------------------------------------------------------ 3. compare page
const dataNoted = new Set();
for (const store of ['caskets', 'urns', 'keepsakes']) {
  const ctx = { window: {} };
  vm.runInNewContext(await (await fetch(BASE + `catalog/data-${store}.js`)).text(), ctx);
  for (const [k, d] of Object.entries(ctx.window.BW_COMPARE_DATA[store])) if (d.engr) { dataNoted.add(k + '.html'); if (d.engr !== NOTE) bad.push(k); }
}
ok('compare data flags exactly the 68 listed items, with the exact wording', sameSet(dataNoted, want) && bad.length === 0, { ...diff(dataNoted, want), bad });

for (const [store, items, listed] of [['urns', ['urns/100059', 'urns/272051'], 'urns/100059'], ['keepsakes', ['keepsakes/282810', 'keepsakes/148360'], 'keepsakes/148360']]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + `catalog/compare.html?type=${store}&items=${items.map(encodeURIComponent).join(',')}`, { waitUntil: 'load' });
  await page.click('.tabs button[data-view="photos"]');
  const look = () => page.evaluate(() => [...document.querySelectorAll('.cphotos figure')].map(f => {
    const e = f.querySelector('.engr-note'), b = f.querySelector('button');
    return { name: f.querySelector('.nm').textContent, note: e ? e.textContent : null,
             under: !!e && e.getBoundingClientRect().top >= b.getBoundingClientRect().bottom - 1,
             shown: !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0 };
  }));
  const r = await look();
  const good = r.length === 2 && r.filter(x => x.note).length === 1 && r.every(x => x.note === null || (x.note === NOTE && x.under && x.shown));
  ok(`compare ${store} Photos view: note under ${listed}'s photo only`, good, r);
  await page.emulateMedia({ media: 'print' });
  const p = await look();
  ok(`compare ${store} Photos view: the note prints`, p.filter(x => x.note && x.shown).length === 1, p);
  await page.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
