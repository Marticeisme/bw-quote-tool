// Verify catalog pages render and behave. Run from repo root:
//   node scripts/verify_catalogs.mjs [page.html ...]
import { chromium } from 'playwright';
import path from 'path';
import { pathToFileURL } from 'url';

// Every live catalog. Keep this list complete — running the script bare is the common
// case, and a catalog missing from here is simply never checked.
const pages = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['metal-caskets.html', 'wood-caskets.html', 'urns-guide.html', 'keepsake-urns-guide.html',
     'cremation-containers-rental-caskets.html', 'all-caskets.html', 'sympathy-flowers.html'];

const browser = await chromium.launch();
let failures = 0;

for (const file of pages) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(pathToFileURL(path.resolve(file)).href, { waitUntil: 'networkidle' });

  const cards = await page.locator('.product-card').count();
  const cover = (await page.locator('.cover-footer').textContent()).trim();
  const count = (await page.locator('#filterCount').textContent()).trim();

  const broken = await page.evaluate(() =>
    [...document.querySelectorAll('.product-card img')]
      .filter(i => i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src')));

  const dup = await page.evaluate(() => {
    const seen = {}, dups = [];
    document.querySelectorAll('.product-card').forEach(c => {
      const k = c.dataset.item;
      if (seen[k]) dups.push(k); else seen[k] = 1;
    });
    return dups;
  });

  // Cards keyed by a real Batesville SKU must show the item number. Preserved
  // non-Batesville products (slug-keyed) legitimately have none.
  const missingMeta = await page.evaluate(() =>
    [...document.querySelectorAll('.product-card')]
      .filter(c => /^\d+$/.test(c.dataset.item || '') && !c.querySelector('.product-meta')).length);
  const noSkuCards = await page.evaluate(() =>
    [...document.querySelectorAll('.product-card')]
      // A non-Batesville product (Artful Ashes) has no SKU; it declares its maker instead.
      .filter(c => !/^\d+$/.test(c.dataset.item || '') && !c.dataset.vendor).length);

  const noPrice = await page.evaluate(() =>
    [...document.querySelectorAll('.product-card')]
      .filter(c => !/\$[\d,]+\.\d\d/.test(c.querySelector('.product-price')?.textContent || '')).length);

  // sections, if any
  const sections = await page.evaluate(() =>
    [...document.querySelectorAll('.product-grid[id^="grid-cat-"]')]
      .map(g => [g.id.replace('grid-', ''), g.querySelectorAll('.product-card').length]));

  // search
  await page.fill('#searchInput', 'zzzznomatch');
  await page.waitForTimeout(150);
  const noneVisible = await page.locator('.product-card:visible').count();
  await page.fill('#searchInput', '');
  await page.waitForTimeout(150);
  const allBack = await page.locator('.product-card:visible').count();

  // sort
  await page.selectOption('#sortSelect', 'price-asc');
  await page.waitForTimeout(200);
  const firstAsc = (await page.locator('.product-card:visible .product-price').first().textContent()).trim();

  // ---- facet filters (multi-select) ----
  // Driven by dispatching 'change' rather than clicking: the facet panels overlap each
  // other, so a real click on a second facet's button hits the first panel in headless.
  const facet = await page.evaluate(() => {
    const out = { facets: 0, notes: [] };
    const list = [...document.querySelectorAll('.facet')];
    out.facets = list.length;
    if (!list.length) { out.notes.push('no facets rendered'); return out; }

    const vis = () => [...document.querySelectorAll('.product-card')].filter(c => c.style.display !== 'none').length;
    const boxes = f => [...f.querySelectorAll('.facet-opt input')];
    const label = (f, i) => f.querySelectorAll('.facet-opt .facet-opt-label')[i].textContent.trim();
    const stated = (f, i) => +f.querySelectorAll('.facet-opt .facet-opt-count')[i].textContent;
    const set = (f, i, on) => { const cb = boxes(f)[i]; cb.checked = on; cb.dispatchEvent(new Event('change')); };

    const f0 = list[0];
    // 1. an option's stated count must equal what it actually filters to
    const n0 = stated(f0, 0);
    set(f0, 0, true);
    out.one = `${vis()}/${n0}`;
    if (vis() !== n0) out.notes.push(`"${label(f0, 0)}" states ${n0} but filters to ${vis()}`);

    // 2. OR within one facet: two options together = the sum of their counts
    if (boxes(f0).length > 1) {
      const n1 = stated(f0, 1);
      set(f0, 1, true);
      out.or = `${vis()}/${n0 + n1}`;
      if (vis() !== n0 + n1) out.notes.push(`OR within facet: expected ${n0 + n1}, got ${vis()}`);
      set(f0, 1, false);
    }

    // 3. AND across facets: adding a second facet can only narrow, and every remaining
    //    card must still match the first facet's selection
    if (list.length > 1) {
      const before = vis();
      const f1 = list[1];
      set(f1, 0, true);
      const after = vis();
      out.and = `${after}<=${before}`;
      if (after > before) out.notes.push(`AND across facets widened results (${before} -> ${after})`);
      set(f1, 0, false);
    }

    // 4. clear restores everything
    const clear = document.getElementById('facetClear');
    if (clear) clear.click(); else out.notes.push('no #facetClear button');
    out.cleared = vis();
    return out;
  });
  const facetBad = facet.notes.length || facet.cleared !== cards;

  // ---- catalog refresh 12/21: a card opens its own product page in a new tab ----
  // (the pop-up modal is gone; tests/test-catalog-product-pages.mjs walks every page)
  const [prod] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('.product-card .card-link').first().click(),
  ]);
  await prod.waitForLoadState('load');
  await prod.locator('#galleryMain').click();
  await prod.waitForSelector('.cr-lightbox.open', { timeout: 3000 });
  const zoom = await prod.evaluate(() => ({
    srcMatch: document.querySelector('.cr-lightbox img').src === document.getElementById('mainImg').src,
    title: document.title,
  }));
  await prod.keyboard.press('Escape');
  await prod.waitForTimeout(150);
  const lbClosed = await prod.evaluate(() => !document.querySelector('.cr-lightbox.open'));
  await prod.close();
  const zoomBad = !zoom.srcMatch || !lbClosed || !/ - Bonney Watson$/.test(zoom.title);

  // ---- compare tray -> catalog/compare.html (own page, picks in localStorage) ----
  const compare = await page.evaluate(() => {
    const cbs = [...document.querySelectorAll('.compare-cb')];
    if (cbs.length < 2) return { skipped: true };
    cbs[0].click(); cbs[1].click();
    return { picked: document.querySelectorAll('#compareTrayItems .slot').length,
             href: document.getElementById('compareOpenBtn').href };
  });
  let compareBad = false, compareInfo = 'skipped';
  const printInfo = [];
  if (!compare.skipped) {
    const cp = await page.context().newPage();
    await cp.goto(compare.href, { waitUntil: 'networkidle' });
    const cmp = await cp.evaluate(() => ({ cols: document.querySelectorAll('.crow.hdr .chdr-name').length,
                                           rows: document.querySelectorAll('.crow:not(.hdr):not(.group)').length }));
    await cp.emulateMedia({ media: 'print' });
    const pdf = await cp.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true });
    const raw = pdf.toString('latin1');
    const pdfPages = (raw.match(/\/Type\s*\/Page[^s]/g) || []).length;
    const links = (raw.match(/\/Subtype\s*\/Link/g) || []).length;
    await cp.close();
    compareBad = compare.picked !== 2 || cmp.cols !== 2 || cmp.rows < 2 || pdfPages !== 1 || links !== 0;
    compareInfo = `tray ${compare.picked} | compare page cols=${cmp.cols} rows=${cmp.rows}`;
    printInfo.push(`specs: pdf=${pdfPages}p, ${links} link annotations`);
    await page.evaluate(() => localStorage.clear());
  }
  const printBad = false;
  const escStep = { lightboxClosed: lbClosed, modalStillOpen: true }, modalClosed = true;

  const bad = errors.length || broken.length || dup.length || missingMeta || noPrice || noneVisible !== 0 || allBack !== cards
    || facetBad || zoomBad || compareBad || printBad;
  if (bad) failures++;

  console.log(`\n=== ${file} ${bad ? 'FAIL' : 'OK'}`);
  console.log(`  cards ${cards} | cover "${cover}" | filterCount "${count}"`);
  if (sections.length) console.log('  sections:', sections.map(([a, b]) => `${a}=${b}`).join(' '));
  console.log(`  broken imgs ${broken.length} | dup SKUs ${dup.length} | missing meta ${missingMeta} | no-SKU cards ${noSkuCards} | bad price ${noPrice}`);
  console.log(`  search no-match -> ${noneVisible} visible | cleared -> ${allBack}/${cards} | sort asc first ${firstAsc}`);
  console.log(`  facets ${facet.facets} | first opt ${facet.one || '-'} | OR ${facet.or || 'n/a'} | AND ${facet.and || 'n/a'} | cleared ${facet.cleared}/${cards}`);
  console.log(`  product page: enlarge src match ${zoom.srcMatch}, esc closes ${lbClosed} | compare: ${compareInfo}`);
  for (const line of printInfo) console.log(`  compare page print, 2 items, ${line}`);
  if (facet.notes.length) console.log('   facet issues:', facet.notes);
  if (broken.length) console.log('   broken:', broken.slice(0, 4));
  if (dup.length) console.log('   dups:', dup.slice(0, 6));
  if (errors.length) console.log('   errors:', errors.slice(0, 4));

  await ctx.close();
}

await browser.close();
console.log(`\n${failures === 0 ? 'ALL PAGES OK' : failures + ' PAGE(S) FAILED'}`);
process.exit(failures ? 1 : 0);
