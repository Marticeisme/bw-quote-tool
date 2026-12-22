// Sympathy Flowers (Martice 12/22): one price file, scripts/flowers-data.json, feeds the quote
// tool's Flowers dropdown, the catalog, the product pages and the compare page. This suite is
// what keeps them from drifting apart again:
//   1. every dropdown option equals the file (name, size, price, type, order), nothing extra
//   2. every card, product page and compare record equals the file
//   3. arrangements the florist dropped, and the old hand-typed names, are nowhere
//   4. an old saved quote with an old flower line still opens with that name and price
//   5. the florist's name and logo are on the catalog, product pages, compare page and prints
// Saved quotes are seeded in memory only. Nothing is saved: the suite checks that no write
// reached even the fake database.
import fs from 'fs';
import path from 'path';
import { BASE } from './_base.mjs';
import { boot } from './_gap-boot.mjs';

const D = JSON.parse(fs.readFileSync('scripts/flowers-data.json', 'utf8'));
const money = (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TITLE = Object.fromEntries(D.sections.map((s) => [s.id, s.title]));
const range = (p) => p.sizes.length > 1 ? money(p.sizes[0].price) + ' to ' + money(p.sizes[p.sizes.length - 1].price) : money(p.sizes[0].price);
const FLORIST = 'Love\u2019s Buds & Blooms';
const GONE = ['T261-2A', 'T27-2A', 'T27-2B', 'T27-2C', 'Strength & Solace', 'Strength &amp; Solace', 'Basket Full of Wishes'];
const OLD_NAMES = ['Deal of the Day', 'Colors Of The Rainbow \u2014', 'Lavender Charm Bouquet', 'Blue Horizons'];

const { browser, page, ok, done } = await boot();

// ---------------------------------------------------------------- the file itself
ok('data: 157 arrangements, 265 sizes, checked 2026-12-22', D.products.length === 157 &&
  D.products.reduce((n, p) => n + p.sizes.length, 0) === 265 && D.captured === '2026-12-22');
ok('data: Red Rose Sanctuary Casket Spray is $325', D.products.find((p) => p.sku === 'T230-3A').sizes[0].price === 325);

// ---------------------------------------------------------------- 1. the dropdown
const want = D.sections.flatMap((s) => D.products.filter((p) => p.section === s.id).flatMap((p) => p.sizes.map((z) => ({
  group: s.title, price: z.price, sku: z.sku, text: p.name + (p.sizes.length > 1 ? ` (${z.size})` : '') + ' - ' + money(z.price) }))));
const got = await page.evaluate(() => [...document.querySelectorAll('#fhFlowerPick option')].filter((o) => o.value).map((o) => ({
  group: o.parentNode.label, price: parseFloat(o.value), sku: o.value.split('|')[1], text: o.textContent })));
const key = (o) => [o.group, o.sku, o.price, o.text].join(' | ');
const G = new Set(got.map(key)), W = new Set(want.map(key));
ok(`dropdown: ${want.length} options, each equal to flowers-data.json`, got.length === want.length && got.every((o) => W.has(key(o))) && want.every((o) => G.has(key(o))),
  { n: got.length, extra: got.filter((o) => !W.has(key(o))).slice(0, 3), missing: want.filter((o) => !G.has(key(o))).slice(0, 3) });
ok('dropdown: same order as the catalog, no repeated names or values', got.map(key).join('\n') === want.map(key).join('\n') &&
  new Set(got.map((o) => o.text)).size === got.length && new Set(got.map((o) => o.sku)).size === got.length);

const add = await page.evaluate(() => {
  const out = {};
  show('fh-quote', null); resetFHQuote();
  const sel = el('fhFlowerPick');
  const pick = (sku, q) => { sel.value = [...sel.options].find((o) => o.value.endsWith('|' + sku)).value; el('fhFlowerPickQty').value = q; fhFlowerAdd(); };
  pick('T230-3A', 1); pick('TEV71-4B', 2); pick('T230-3A', 1);
  out.items = JSON.parse(JSON.stringify(fhFlowers));
  out.lines = _fhLines.filter((l) => /^Flowers:/.test(l.label)).map((l) => [l.label, l.amount, l.taxable]);
  out.tax = _fhLines.filter((l) => l.taxable).length;
  sel.value = ''; fhFlowerAdd(); out.afterNone = fhFlowers.length;
  resetFHQuote(); out.afterReset = [fhFlowers.length, sel.value];
  buildPriceIndex();
  out.index = PRICE_INDEX.filter((i) => i.name === 'Dearest One Casket Insert' || i.name === 'Tranquil Peace Cremation Tribute').map((i) => [i.price, i.cat]);
  return out;
});
ok('dropdown: + Add puts the name without the price on the quote, taxable, same item adds up',
  JSON.stringify(add.items) === JSON.stringify([{ name: 'Red Rose Sanctuary Casket Spray', price: 325, qty: 2 }, { name: "Teleflora's Peaceful Joy Bouquet (Deluxe)", price: 199.99, qty: 2 }]) &&
  JSON.stringify(add.lines) === JSON.stringify([['Flowers: Red Rose Sanctuary Casket Spray \u00d72', 650, true], ["Flowers: Teleflora's Peaceful Joy Bouquet (Deluxe) \u00d72", 399.98, true]]), add);
ok('dropdown: None adds nothing, reset clears the list', add.afterNone === 2 && add.afterReset[0] === 0 && add.afterReset[1] === '', add);
ok('Price List: every flower files under Flowers', add.index.length === 2 && add.index.every((i) => i[1] === 'Flowers'), add.index);

// ---------------------------------------------------------------- 4. an old saved quote
const writesBefore = await page.evaluate(() => window.__fake.log().filter((l) => !/^(once|on)$/.test(l.op)).length);
const old = await page.evaluate(() => {
  const out = {};
  window.__persist = 0;
  ['persistSavedQuotes'].forEach((f) => { if (typeof window[f] === 'function') window[f] = function () { window.__persist++; }; });
  resetFHQuote();
  el('fhClientName').value = 'ZZ Old Flower Quote';
  fhFlowers = [{ name: 'Serenity / Ringed by Love / In Memoriam / Meadows of Memories / With All Our Hearts', price: 249.99, qty: 1 }, { name: 'Deal of the Day', price: 49.99, qty: 2 }];
  fhFlowerRender(); fhUpdate();
  const st = captureFhState();
  st.fields.fhFlowerPick = '249.99';          // what the old picker stored; that option is gone now
  const total = _fhTotal;
  out.saved = JSON.parse(JSON.stringify(st.lines)).filter((l) => /^Flowers:/.test(l.label));
  resetFHQuote();
  out.cleared = fhFlowers.length;
  _fhSavedQuotes.push({ id: 122201, label: 'ZZ TEST old flowers', total, state: JSON.parse(JSON.stringify(st)), date: '09/01/2026' });
  loadSavedFhQuote(122201);
  const read = () => ({ lines: _fhLines.filter((l) => /^Flowers:/.test(l.label)), same: Math.abs(_fhTotal - total) < 0.005, list: el('fhFlowerList').innerText.replace(/\s+/g, ' '),
    pick: el('fhFlowerPick').value, retired: el('fhFlowerPick').querySelectorAll('.bw-retired-option').length });
  out.open = read();
  fhFlowerAdd();                              // nothing is picked, so nothing is added
  out.afterAdd = fhFlowers.length;
  // the same quote through the unsaved-work restore (localStorage), which has its own path
  resetFHQuote(); restoreFieldState(st.fields); out.pick2 = [el('fhFlowerPick').value, el('fhFlowerPick').querySelectorAll('.bw-retired-option').length];
  _fhSavedQuotes = _fhSavedQuotes.filter((q) => q.id !== 122201);
  resetFHQuote();
  out.persist = window.__persist;
  return out;
});
ok('old quote: the old names and prices come back exactly as saved', old.cleared === 0 && JSON.stringify(old.open.lines) === JSON.stringify(old.saved) &&
  old.open.lines[0].amount === 249.99 && old.open.lines[1].amount === 99.98 && old.open.same, old);
ok('old quote: the lines show in the Flowers panel', /Serenity \/ Ringed by Love/.test(old.open.list) && /\$249\.99/.test(old.open.list) && /Deal of the Day/.test(old.open.list) && /\$99\.98/.test(old.open.list), old.open.list);
ok('old quote: the picker comes back empty (no "No longer offered" option to add by mistake)', old.open.pick === '' && old.open.retired === 0 && old.afterAdd === 2 && old.pick2[0] === '' && old.pick2[1] === 0, old);
const writesAfter = await page.evaluate(() => window.__fake.log().filter((l) => !/^(once|on)$/.test(l.op)).length);
ok('nothing was saved', old.persist === 0 && writesAfter === writesBefore, { persist: old.persist, writesBefore, writesAfter });

// ---------------------------------------------------------------- 2. cards, product pages, compare data
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(BASE + 'sympathy-flowers.html', { waitUntil: 'load' });
const cards = await p.evaluate(() => [...document.querySelectorAll('.product-card')].map((c) => ({
  sku: c.dataset.item, name: c.querySelector('.product-name').textContent.trim(), price: c.querySelector('.product-price').textContent.trim(), low: +c.dataset.price,
  type: c.dataset.type, colors: c.dataset.colors, href: c.dataset.href, img: c.querySelector('img').getAttribute('src'),
  sizes: ([...c.querySelectorAll('.product-detail')].map((d) => d.textContent).find((t) => /^Sizes:/.test(t)) || '') })));
const bySku = Object.fromEntries(cards.map((c) => [c.sku, c]));
const badCards = D.products.filter((x) => { const c = bySku[x.sku];
  return !c || c.name !== x.name || c.price !== range(x) || c.low !== x.sizes[0].price || c.type !== TITLE[x.section] || c.colors !== x.colors.join('|') || c.href !== `flowers/${x.sku}.html` ||
    c.sizes !== (x.sizes.length > 1 ? 'Sizes: ' + x.sizes.map((z) => z.size + ' ' + money(z.price)).join(' \u00b7 ') : '') || !fs.existsSync(c.img); }).map((x) => x.sku);
ok('catalog: 157 cards, every name, price, size, type, color, photo and link equals the file', cards.length === D.products.length && badCards.length === 0, badCards);

const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const pages = fs.readdirSync('flowers').filter((f) => f.endsWith('.html'));
const badPages = D.products.filter((x) => {
  const f = `flowers/${x.sku}.html`; if (!fs.existsSync(f)) return true;
  const h = fs.readFileSync(f, 'utf8'), t = strip(h.slice(h.indexOf('<section class="hero">'), h.indexOf('<div class="ps-foot')));
  const sizes = x.sizes.length > 1 ? x.sizes.every((z) => t.includes(`${z.size} ${money(z.price)} Item #${z.sku}`)) : t.includes('Size One size');
  return !(t.includes(x.name) && h.includes(`<div class="pprice">${range(x)}</div>`) && sizes && t.includes('Type ' + TITLE[x.section]) && (!x.colors.length || t.includes('Colors ' + x.colors.join(', '))) &&
    x.sizes.every((z) => t.includes(z.flowers.replace(/\s+/g, ' ').trim())) && t.includes(x.desc.replace(/\s+/g, ' ').trim()) &&
    h.includes('../flower-images/loves-logo.png') && t.includes('Flowers by ' + FLORIST) && !/[\u2013\u2014]/.test(h) && !/bwquotetool/i.test(h));
}).map((x) => x.sku);
ok('product pages: 157, each with every size and price, the flowers, colors, type, story and the florist\'s name and logo', pages.length === D.products.length && badPages.length === 0, badPages);
const w = {}; new Function('window', fs.readFileSync('catalog/data-flowers.js', 'utf8'))(w);
const cmp = w.BW_COMPARE_DATA.flowers;
ok('compare data: every price equals the file', Object.keys(cmp).length === D.products.length && D.products.every((x) => { const c = cmp['flowers/' + x.sku];
  return c && c.name === x.name && c.price === range(x) && JSON.stringify(c.groups[0][1]) === JSON.stringify(x.sizes.map((z) => [z.size, money(z.price)])); }));

// ---------------------------------------------------------------- 3. gone means gone
const files = ['sympathy-flowers.html', 'index.html', 'guides.html', 'planning-ahead.html', 'catalog/data-flowers.js', 'scripts/flowers-data.json', ...pages.map((f) => 'flowers/' + f)];
const hits = files.flatMap((f) => { const h = fs.readFileSync(f, 'utf8'); return GONE.filter((g) => h.includes(g)).map((g) => f + ': ' + g); });
ok('the two arrangements the florist dropped are nowhere (pages, tool, data, photos)', hits.length === 0 && !fs.existsSync('flower-images/T261-2A.jpg') && !fs.existsSync('flower-images/T27-2A.jpg'), hits);
const idx = fs.readFileSync('index.html', 'utf8');
ok('the old hand-typed names the florist does not sell are gone from the tool', OLD_NAMES.every((n) => !idx.includes(n)), OLD_NAMES.filter((n) => idx.includes(n)));
ok('guides.html says 157 arrangements', /157 arrangements/.test(fs.readFileSync('guides.html', 'utf8')) && !/159 arrangements/.test(fs.readFileSync('guides.html', 'utf8')));
const photos = fs.readdirSync('flower-images').filter((f) => f.endsWith('.jpg')).map((f) => path.basename(f, '.jpg'));
ok('one photo per arrangement, none left over', photos.length === D.products.length && photos.every((s) => bySku[s]));

// ---------------------------------------------------------------- catalog behaviour
const vis = () => p.evaluate(() => [...document.querySelectorAll('.product-card')].filter((c) => c.style.display !== 'none').map((c) => c.dataset.item));
const search = async (q) => { await p.fill('#searchInput', q); return vis(); };
const sun = await search('sunflower');
const sunWant = D.products.filter((x) => (x.name + ' ' + x.sizes.map((z) => z.flowers).join(' ')).toLowerCase().includes('sunflower')).map((x) => x.sku);
ok(`search finds the flowers inside an arrangement ("sunflower": ${sunWant.length})`, sunWant.length > 2 && sun.length === sunWant.length && sunWant.every((s) => sun.includes(s)), { sun, sunWant });
ok('search finds an item number, any size', JSON.stringify(await search('#TEV71-4C')) === '["TEV71-4A"]');
await search('');
const filt = await p.evaluate(() => {
  const c = (k, v) => document.querySelector(`.facet[data-key=${k}] input[value="${v}"]`);
  const keys = [...document.querySelectorAll('.facet')].map((f) => f.dataset.key);
  const types = [...document.querySelectorAll('.facet[data-key=type] input')].map((i) => i.value);
  c('type', 'Wreaths').click();
  const n = [...document.querySelectorAll('.product-card')].filter((x) => x.style.display !== 'none');
  const live = +c('color', 'Pink').parentNode.querySelector('.facet-opt-count').textContent;
  const pink = n.filter((x) => x.dataset.colors.split('|').includes('Pink')).length;
  const count = document.getElementById('filterCount').textContent;
  clearFacets();
  return { keys, types, n: n.length, live, pink, count };
});
ok('filters: Type, Color, Price; types in catalog order; counts follow the other filters', filt.keys.join() === 'type,color,price' && filt.types.join('|') === D.sections.map((s) => s.title).join('|') &&
  filt.n === D.products.filter((x) => x.section === 'wreaths').length && filt.live === filt.pink && filt.count.startsWith(`${filt.n} of 157`), filt);
const chrome = await p.evaluate(() => { const s = document.querySelector('.phead .florist'), i = s.querySelector('img');
  return { on: document.querySelector('.topnav a.on').textContent, text: s.textContent, w: i.naturalWidth, vis: s.offsetParent !== null, h: document.querySelector('.phead').offsetHeight }; });
ok('header: Flowers tab active, florist name and logo showing', chrome.on === 'Flowers' && chrome.text.includes('Flowers by ' + FLORIST) && chrome.w > 0 && chrome.vis && chrome.h < 220, chrome);

// "Print these": each quarter-page box holds its whole listing, and the florist's logo prints on every page
await p.setViewportSize({ width: 816, height: 1056 });
await p.evaluate(() => { bwBuildFilteredSheet(); document.body.classList.add('filter-printing'); });
await p.emulateMedia({ media: 'print' });
const fsx = await p.evaluate(() => ({ over: [...document.querySelectorAll('.fs-item')].filter((i) => i.querySelector('.fs-body').scrollHeight > i.clientHeight).map((i) => i.querySelector('.fs-name').textContent),
  logos: [...document.querySelectorAll('.fs-subhead')].every((s) => /loves-logo\.png/.test(getComputedStyle(s, '::before').backgroundImage)), eyebrow: document.querySelector('.fs-eyebrow').textContent, pages: document.querySelectorAll('.fs-page').length }));
ok('Print these 157: nothing cut off, the florist\'s name and logo on every page', fsx.over.length === 0 && fsx.logos && fsx.eyebrow.includes(FLORIST) && fsx.pages === 40, fsx);
await p.emulateMedia({ media: 'screen' });

// phone: no sideways scroll on the catalog, a product page or the compare page; credit on the compare page
await p.setViewportSize({ width: 390, height: 844 });
const wide = [];
for (const u of ['sympathy-flowers.html', 'flowers/T224-1A.html', 'catalog/compare.html?type=flowers&items=flowers%2FT224-1A,flowers%2FT282-1A,flowers%2FT280-3A,flowers%2FT11E400A']) {
  await p.goto(BASE + u, { waitUntil: 'networkidle' });
  const sw = await p.evaluate(() => document.documentElement.scrollWidth); if (sw > 390) wide.push([u, sw]);
}
ok('phone: no page scrolls sideways', wide.length === 0, wide);
const cp = await p.evaluate(() => ({ title: document.querySelector('#cmpTitle').textContent, sheet: document.querySelector('#cmpSheetTitle').textContent, credit: document.querySelector('.florist').textContent,
  w: document.querySelector('.florist img').naturalWidth, back: document.querySelector('#backLink').getAttribute('href') }));
ok('compare page: arrangements, florist credit and logo, back to the flowers', cp.title === 'Compare arrangements' && cp.sheet === 'Sympathy Flowers Comparison' && cp.credit.includes('Flowers by ' + FLORIST) && cp.w > 0 && cp.back === '../sympathy-flowers.html', cp);
ok('no page errors on the flower pages', errs.length === 0, errs);

await done();
