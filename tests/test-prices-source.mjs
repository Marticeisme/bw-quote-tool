// data/prices.json is the single source for the overlapping cemetery fees. This suite is what
// makes that permanent rather than true-on-the-day-it-shipped.
//
// Three things are checked, and the third is the one that is easy to get wrong.
//
// 1. DRIFT. Every price the app quotes must equal the amount in data/prices.json. The tool
//    side is read from the RENDERED quote lines and the page's own BW_FEES, never from a
//    constant this file also imports — a test that reads the price from the same place the
//    code does passes forever and proves nothing.
//
// 2. THE UNSOURCED KEYS. prices.json carries two fee keys the tool deliberately does not
//    read (the vases), for reasons recorded in index.html's price block and
//    docs/PRICE_UPDATE.md. They are pinned here so a third cannot appear unnoticed.
//    MONOBAR_INSTALL left this list on 12/04: the official crypt sheet and Ray's list both say
//    $225, the file had said 225 since 07-26, and the tool now reads it.
//
// 3. SCRAPE FORMAT. buildPriceIndex() regex-scrapes rendered label text: an item enters the
//    Price List and the top-bar search only if its label reads `Name — $1,234`. Change the
//    dash, the spacing, or where the amount sits and the item vanishes from search with no
//    error and no console warning — and the generator baseline cannot see it, because search
//    is not on a contract. Every fee label is asserted against that regex AND asserted present
//    in PRICE_INDEX, and a negative control breaks a label on purpose to prove the check fires.
//
// Fake Firebase only; production is never contacted.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const PRICES = JSON.parse(fs.readFileSync('data/prices.json', 'utf8'));
const FEES = PRICES.current.fees;

// The fee keys the tool does not source, and why. Each must still be ABSENT from BW_FEES.
const UNSOURCED = {
  'VASE:crypt': 'the file has one vase per structure; the tool sells three distinct vase SKUs. $195 since 12/04, the same as the tool\'s Plastic Vase #5516 option (tests/test-crypt-monobar-vase.mjs holds them equal)',
  'VASE:niche': 'same — "Niche Vase (ROAC)" is $275 here, not the file\'s $260',
};

let pass = 0, fail = 0;
const ok = (n, c, x) => {
  if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); }
};

async function open(browser) {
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
  return { ctx, page, errs };
}

const browser = await chromium.launch();

// 1. The page's prices are the file's prices.
console.log('\n1. index.html and data/prices.json agree');
{
  const { ctx, page, errs } = await open(browser);
  const r = await page.evaluate(() => ({
    fees: window.BW_FEES,
    generated: window.BW_PRICES_GENERATED,
    url: window.BW_PRICES_URL,
  }));
  const keys = Object.keys(r.fees || {});
  ok('the page exposes a BW_FEES table', keys.length > 0, keys.length);
  const wrong = keys.filter((k) => r.fees[k] !== FEES[k]).map((k) => k + ': page ' + r.fees[k] + ' vs file ' + FEES[k]);
  ok('every price in the page matches data/prices.json', wrong.length === 0, wrong);
  ok('the generated stamp matches the file', r.generated === PRICES.generated, { page: r.generated, file: PRICES.generated });
  ok('the page fetches the file from a path Pages also serves', r.url === 'data/prices.json', r.url);
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// 2. The runtime guard against a deploy that shipped index.html without prices.json.
console.log('\n2. The runtime price-file check runs and finds no drift');
{
  const { ctx, page, errs } = await open(browser);
  const r = await page.evaluate(async () => {
    const drift = await window.bwVerifyPriceFile();
    return {
      drift: window._bwPriceFileDrift,
      returned: drift,
      banner: !!document.getElementById('bwPriceBanner'),
    };
  });
  ok('bwVerifyPriceFile() completed', Array.isArray(r.drift), r.drift);
  ok('it found nothing out of step', r.drift && r.drift.length === 0, r.drift);
  ok('so no warning banner is shown', r.banner === false, r.banner);
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// 3. The keys prices.json has that the tool deliberately does not read.
console.log('\n3. The unsourced keys are still unsourced, and still the same two (the vases)');
{
  const { ctx, page } = await open(browser);
  const fees = await page.evaluate(() => window.BW_FEES);
  const inFile = Object.keys(FEES).sort();
  const inPage = Object.keys(fees).sort();
  // Garden ECF joined the file on 2026-07-26 as ten per-garden AMOUNTS, read from the
  // tool's own option values. The tool still uses those option values directly rather than
  // reading them back, so they are unsourced by the same definition - as a family.
  const notRead = inFile.filter((k) => inPage.indexOf(k) < 0 && !/^ECF:garden/.test(k));
  const gardenEcf = inFile.filter((k) => /^ECF:garden/.test(k));
  ok('data/prices.json has exactly the unsourced keys we documented',
    JSON.stringify(notRead) === JSON.stringify(Object.keys(UNSOURCED).sort()),
    { found: notRead, documented: Object.keys(UNSOURCED).sort() });
  ok('and every key the page quotes really exists in the file',
    inPage.every((k) => typeof FEES[k] === 'number'), inPage.filter((k) => typeof FEES[k] !== 'number'));

  // The old 215/225 disagreement is closed (12/04): the tool reads MONOBAR_INSTALL:crypt.
  const monobar = await page.evaluate(async () => {
    show('cem-quote', null);
    document.getElementById('qMausPrice').value = '10000';
    document.getElementById('qMausIndoor').checked = true;
    document.getElementById('qMausIndoorKind').value = 'single';
    cemUpdateD();
    await new Promise((r) => setTimeout(r, 250));
    const l = (_cemLines || []).find((x) => /Monobar.*Install/i.test(x.label));
    return l ? l.amount : null;
  });
  ok('monobar install: the tool quotes MONOBAR_INSTALL:crypt, $225',
    monobar === 225 && FEES['MONOBAR_INSTALL:crypt'] === 225,
    { toolQuotes: monobar, fileSays: FEES['MONOBAR_INSTALL:crypt'] });
  ok('the ten garden ECF amounts are present and every one is a number',
    gardenEcf.length === 10 && gardenEcf.every((k) => typeof FEES[k] === 'number'),
    { count: gardenEcf.length });
  await ctx.close();
}

// 4. The quoted amounts — read off the built lines, not off a constant.
console.log('\n4. Every quoted fee line equals the file');
{
  const { ctx, page, errs } = await open(browser);
  const lines = await page.evaluate(async () => {
    show('cem-quote', null);
    const g = document.getElementById('qGarden');
    g.value = [...g.options].find((o) => /\|/.test(o.value)).value;
    ['qOCLawnSingle', 'qOCLawnDouble1', 'qOCLawnDouble2', 'qOCMaus', 'qOCMausInurn', 'qOCGround', 'qOCGroundVault',
      'qOCBoulder', 'qOCNiche', 'qOCNicheNon', 'qRecGround'].forEach((id) => {
      const e = document.getElementById(id); if (e) e.checked = true;
    });
    cemUpdateD();
    await new Promise((r) => setTimeout(r, 300));
    const out = {};
    (_cemLines || []).forEach((l) => { out[l.label] = l.amount; });
    // The $875 ground-inurnment key is the urn-garden rate (Martice 12/17/2026): in the lawn garden
    // picked above the $875 box is moved to the $985 lawn line, so read it from an urn garden.
    delete out['Ground Inurnment'];
    g.value = [...g.options].find((o) => /^lake_urn\|/.test(o.value)).value;
    ['qOCGroundVault', 'qOCLawnSingle', 'qOCLawnDouble1', 'qOCLawnDouble2', 'qOCMaus', 'qOCMausInurn', 'qOCBoulder', 'qOCNiche', 'qOCNicheNon'].forEach((id) => {
      const e = document.getElementById(id); if (e) e.checked = false;
    });
    document.getElementById('qOCGround').checked = true;   // the lawn pass moved it to the $985 box
    cemUpdateD();
    await new Promise((r) => setTimeout(r, 300));
    (_cemLines || []).forEach((l) => { if (l.label === 'Ground Inurnment') out[l.label] = l.amount; });
    return out;
  });
  const expect = {
    'Lawn Interment – Single Depth': 'OC:lawn_single',
    'Lawn Interment – Double Depth (1st)': 'OC:lawn_double_1st',
    'Lawn Interment – Double Depth (2nd)': 'OC:lawn_double_2nd',
    'Mausoleum Entombment': 'OC:mausoleum_entombment',
    'Mausoleum Inurnment': 'OC:mausoleum_inurnment',
    'Ground Inurnment': 'OC:ground_inurnment',
    'Ground Inurnment – Lawn Space': 'OC:ground_inurnment_vault',
    'Boulder Inurnment': 'OC:boulder_inurnment',
    'Niche Inurnment': 'OC:niche_inurnment',
    'Niche (Non-Inurnment)': 'OC:niche_non_inurnment',
    'Recording Fee – Interment': 'RECORDING:all',
  };
  Object.keys(expect).forEach((label) => {
    ok('"' + label + '" quotes ' + FEES[expect[label]] + ' (' + expect[label] + ')',
      lines[label] === FEES[expect[label]], { got: lines[label], want: FEES[expect[label]] });
  });
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// 5. The niche / mausoleum bundles, which are the other half of the fee surface.
console.log('\n5. The niche and mausoleum bundles equal the file');
{
  const { ctx, page } = await open(browser);
  const r = await page.evaluate(async () => {
    show('cem-quote', null);
    document.getElementById('qNichePrice').value = '5000';
    document.getElementById('qMausPrice').value = '9000';
    ['qNicheGlass', 'qNicheGranite', 'qMausIndoor', 'qMausOutdoor'].forEach((id) => {
      const e = document.getElementById(id); if (e) e.checked = true;
    });
    document.getElementById('qMausIndoorKind').value = 'single';
    cemUpdateD();
    await new Promise((r) => setTimeout(r, 300));
    const sum = {};
    (_cemLines || []).forEach((l) => { sum[l.label] = (sum[l.label] || 0) + l.amount; });
    return {
      sum,
      glass: (document.getElementById('qNicheGlassDisp') || {}).textContent,
      granite: (document.getElementById('qNicheGraniteDisp') || {}).textContent,
      indoor: (document.getElementById('qMausIndoorDisp') || {}).textContent,
      outdoor: (document.getElementById('qMausOutdoorDisp') || {}).textContent,
    };
  });
  const money = (n) => '$' + n.toLocaleString('en-US');
  ok('glass-front niche bundle totals recording + niche O&C',
    (r.glass || '').indexOf(money(FEES['RECORDING:all'] + FEES['OC:niche_inurnment'])) > -1, r.glass);
  ok('granite-front niche bundle adds the inscription',
    (r.granite || '').indexOf(money(FEES['RECORDING:all'] + FEES['OC:niche_inurnment'] + FEES['INSCRIPTION:all'])) > -1, r.granite);
  ok('indoor mausoleum bundle, single crypt = recording + entombment + #6031 monobar + install',
    (r.indoor || '').indexOf(money(FEES['RECORDING:all'] + FEES['OC:mausoleum_entombment'] + FEES['MONOBAR:crypt_single_tandem'] + FEES['MONOBAR_INSTALL:crypt'])) > -1, r.indoor);
  ok('outdoor mausoleum bundle = recording + entombment + inscription',
    (r.outdoor || '').indexOf(money(FEES['RECORDING:all'] + FEES['OC:mausoleum_entombment'] + FEES['INSCRIPTION:all'])) > -1, r.outdoor);
  ok('the monobar memorial line equals MONOBAR:crypt_single_tandem',
    r.sum['Monobar Indoor Crypt – Memorial (Single: #6031)'] === FEES['MONOBAR:crypt_single_tandem'], r.sum);
  ok('the monobar install line equals MONOBAR_INSTALL:crypt',
    r.sum['Monobar Indoor Crypt – Install'] === FEES['MONOBAR_INSTALL:crypt'], r.sum['Monobar Indoor Crypt – Install']);
  ok('the niche front inscription line equals INSCRIPTION:all',
    r.sum['Name and dates on the niche front'] === FEES['INSCRIPTION:all'], r.sum['Name and dates on the niche front']);
  await ctx.close();
}

// 6. SCRAPE FORMAT — the silent failure this whole design is arranged around.
console.log('\n6. Every fee label still reads `Name — $1,234`, and is in PRICE_INDEX');
{
  const { ctx, page, errs } = await open(browser);
  const r = await page.evaluate(() => {
    // The same regex buildPriceIndex() uses. Duplicated on purpose: if someone loosens the one
    // in the app, this copy keeps asserting the format the Price List actually renders.
    const priceRe = /^(.*?)\s*[—–-]\s*\$\s*([\d,]+(?:\.\d{1,2})?)(?:\s+(?:each|ea\.?|per\s+[\w-]+|\/\s*mo|\+))?\s*$/i;
    const scanned = [
      ...document.querySelectorAll('#section-cem-quote .q-check-row label, #section-fh-quote .q-check-row label'),
      ...document.querySelectorAll('#section-cem-quote .q-group-label, #section-fh-quote .q-group-label'),
    ];
    // The eleven index-bearing fee labels, named rather than sniffed: ten O&C checkboxes
    // (literal text — the map's build-prices.py scrapes these, see index.html's price block)
    // and the recording-fee group header (a data-fee span).
    const OC = {
      qOCLawnSingle: 'OC:lawn_single', qOCLawnDouble1: 'OC:lawn_double_1st',
      qOCLawnDouble2: 'OC:lawn_double_2nd', qOCMaus: 'OC:mausoleum_entombment', qOCMausInurn: 'OC:mausoleum_inurnment',
      qOCGround: 'OC:ground_inurnment', qOCGroundVault: 'OC:ground_inurnment_vault', qOCBoulder: 'OC:boulder_inurnment',
      qOCNiche: 'OC:niche_inurnment', qOCNicheNon: 'OC:niche_non_inurnment',
    };
    const feeLabels = Object.keys(OC)
      .map((id) => ({ node: document.querySelector('label[for="' + id + '"]'), key: OC[id] }))
      .concat(scanned
        .filter((n) => n.classList.contains('q-group-label') && n.querySelector('[data-fee]'))
        .map((n) => ({ node: n, key: n.querySelector('[data-fee]').getAttribute('data-fee') })));
    buildPriceIndex();
    return {
      total: document.querySelectorAll('[data-fee]').length,
      blank: [...document.querySelectorAll('[data-fee]')]
        .filter((n) => !/^\$[\d,]+$/.test(n.textContent)).map((n) => n.getAttribute('data-fee') + '=' + JSON.stringify(n.textContent)),
      scannedByIndex: scanned.length,
      labels: feeLabels.map((f) => {
        const t = f.node ? (f.node.textContent || '').trim() : '';
        const m = t.match(priceRe);
        return {
          text: t,
          found: !!f.node,
          scanned: !!f.node && scanned.indexOf(f.node) > -1,
          matches: !!m,
          name: m ? m[1].replace(/\s+/g, ' ').trim() : null,
          price: m ? parseFloat(m[2].replace(/,/g, '')) : null,
          keys: [f.key],
        };
      }),
      indexed: PRICE_INDEX.map((i) => i.name + '|' + i.price),
    };
  });

  ok('every data-fee span rendered an amount — none left blank', r.blank.length === 0, r.blank);
  // 12/21 (batch 2, gap #11): +4 = the Garden 21 lawn-crypt placement boxes (Double Depth 1st /
  // 2nd O&C and their recordings, read from the same keys).
  ok('all 46 fee spans are present', r.total === 46, r.total);
  ok('the O&C and recording labels were all found', r.labels.every((l) => l.found), r.labels.map((l) => l.text));
  ok('there are eleven of them', r.labels.length === 11, r.labels.map((l) => l.text));
  ok('and buildPriceIndex actually scans every one', r.labels.every((l) => l.scanned),
    r.labels.filter((l) => !l.scanned).map((l) => l.text));

  const badFormat = r.labels.filter((l) => !l.matches).map((l) => l.text);
  ok('every fee label still matches the buildPriceIndex regex', badFormat.length === 0, badFormat);

  const notIndexed = r.labels.filter((l) => l.matches && r.indexed.indexOf(l.name + '|' + l.price) < 0)
    .map((l) => l.name + '|' + l.price);
  ok('and every one of them made it into PRICE_INDEX', notIndexed.length === 0, notIndexed);

  const wrongPrice = r.labels.filter((l) => l.matches && l.keys.length === 1 && l.price !== FEES[l.keys[0]])
    .map((l) => l.text + ' vs file ' + FEES[l.keys[0]]);
  ok('at the amount data/prices.json gives', wrongPrice.length === 0, wrongPrice);
  ok('no page errors', errs.length === 0, errs);
  await ctx.close();
}

// 7. NEGATIVE CONTROL. Break a label the way a careless edit would and prove check 6 fires.
//    Without this, checks like the one above can quietly stop testing anything.
console.log('\n7. A broken label really does fail — the check is not vacuous');
{
  const { ctx, page } = await open(browser);
  const r = await page.evaluate(() => {
    const priceRe = /^(.*?)\s*[—–-]\s*\$\s*([\d,]+(?:\.\d{1,2})?)(?:\s+(?:each|ea\.?|per\s+[\w-]+|\/\s*mo|\+))?\s*$/i;
    const lbl = document.querySelector('label[for="qOCLawnSingle"]');
    const good = (lbl.textContent || '').trim();

    // a colon instead of the em dash — visually almost identical, fatal to the scrape
    lbl.textContent = good.replace(' — ', ' : ');
    const broken = (lbl.textContent || '').trim();
    buildPriceIndex();
    const afterBreak = PRICE_INDEX.filter((i) => /^Lawn Interment . Single Depth$/.test(i.name)).length;

    lbl.textContent = good;
    buildPriceIndex();
    const afterFix = PRICE_INDEX.filter((i) => /^Lawn Interment . Single Depth$/.test(i.name)).length;

    return { goodMatches: priceRe.test(good), brokenMatches: priceRe.test(broken), afterBreak, afterFix, broken };
  });
  ok('the real label matches the regex', r.goodMatches === true, r);
  ok('the dash-swapped label does NOT', r.brokenMatches === false, r.broken);
  ok('and it silently disappears from PRICE_INDEX — the failure this guards against', r.afterBreak === 0, r.afterBreak);
  ok('restoring the dash brings it back', r.afterFix === 1, r.afterFix);
  await ctx.close();
}

// 8. THE LOOP. The map's build-prices.py produces the O&C half of data/prices.json by
//    scraping index.html's eight qOC checkbox labels — this tool is the only place those
//    amounts have ever been written down. So those eight labels are a PUBLIC INTERFACE, and
//    the obvious tidy-up (make them <span data-fee> like every other displayed fee) silently
//    returns zero matches and drops all eight O&C fees out of the file both apps read. This
//    check is the tripwire. It goes away when build-prices.py carries its own O&C table —
//    see docs/PRICE_UPDATE.md.
console.log('\n8. The map\'s build-prices.py can still read our O&C labels');
{
  // build-prices.py's own regex, transliterated. If it changes there, change it here.
  const rx = /<label for="qOC(\w+)">([^<]*?)\s*[-—]+\s*\$([\d,]+)<\/label>/g;
  const OC_PRODUCTS = {
    LawnSingle: 'lawn_single', LawnDouble1: 'lawn_double_1st',
    LawnDouble2: 'lawn_double_2nd', Maus: 'mausoleum_entombment', MausInurn: 'mausoleum_inurnment',
    Ground: 'ground_inurnment', GroundVault: 'ground_inurnment_vault', Boulder: 'boulder_inurnment',
    Niche: 'niche_inurnment', NicheNon: 'niche_non_inurnment',
  };
  const html = fs.readFileSync('index.html', 'utf8');
  const found = {};
  let m;
  while ((m = rx.exec(html))) found['OC:' + (OC_PRODUCTS[m[1]] || '?' + m[1])] = Number(m[3].replace(/,/g, ''));
  const keys = Object.keys(found).sort();

  ok('all ten O&C labels are still scrapable text, not empty spans', keys.length === 10, keys);
  ok('every id maps to a known product slug', keys.every((k) => k.indexOf('?') < 0), keys);
  const wrong = keys.filter((k) => found[k] !== FEES[k]).map((k) => k + ': label ' + found[k] + ' vs file ' + FEES[k]);
  ok('and each reads the amount data/prices.json holds', wrong.length === 0, wrong);
}

// 9. The amounts themselves, pinned.
//
// Everything above proves the tool AGREES with data/prices.json. That is drift protection, and
// it is not the same as knowing the file is right: regenerate prices.json with a broken scrape,
// run `npm run sync-prices`, and the tool moves to the wrong number in lockstep — silently, and
// green. It has already happened once. On 2026-07-31 a rebuild produced INSCRIPTION:all at $605
// instead of $660 and dropped the sales-tax rate entirely, because the glass-front niche map no
// longer states either and build-prices.py returned quietly with fewer records.
//
// So the sourced amounts are written down HERE, in a repo that regeneration does not touch, and
// a move has to be made deliberately in two places.
//
// OPERATOR RULING 2026-07-31 (sprint-09): the $875 O&C applies ONLY to urn-garden GROUND
// inurnment. The lawn, mausoleum and boulder O&C fees are deliberately different and
// deliberately higher; they did not move, and must not be swept along by some later
// "make the O&C fees consistent" pass. That is why this is an explicit table and not a loop
// over whatever keys happen to be in the file.
console.log('\n9. The sourced amounts are what the operator says they are');
{
  const PINNED = {
    'OC:ground_inurnment': 875,          // urn garden only (12/17/2026: every lawn space is $985)
    'OC:ground_inurnment_vault': 985,    // lawn space + separate urn vault (2026-10-22: the $875 ruling
                                         // of 07-31 had swept these along, $110 low)
    'OC:lawn_single': 1535,              // unchanged - casket burial, deliberately higher
    'OC:lawn_double_1st': 2085,          // unchanged
    'OC:lawn_double_2nd': 1535,          // unchanged
    'OC:mausoleum_entombment': 1205,     // unchanged
    'OC:mausoleum_inurnment': 985,       // urn in crypt - new line on the 11/04/2026 price list
    'OC:boulder_inurnment': 1425,        // unchanged - the sheet has no boulder column
    'OC:niche_inurnment': 875,           // unchanged - already 875, for an unrelated reason
    'OC:niche_non_inurnment': 375,       // unchanged
    'RECORDING:all': 235,
    'INSCRIPTION:all': 660,              // the 2026-07-31 regression landed exactly here
    // Martice's official crypt price sheet, 12/04 (Ray's list 3A agrees):
    'MONOBAR:crypt_single_tandem': 1535, // #6031 / Ct "O" #5015 & #5103
    'MONOBAR:crypt_deluxe': 1445,        // #6033 + #6239 / Ct "O" #5104
    'MONOBAR_INSTALL:crypt': 225,        // every monobar
    'VASE:crypt': 195,                   // includes installation (was the 01-2025 workbook's 415)
  };
  Object.keys(PINNED).forEach((k) => {
    ok(k + ' is $' + PINNED[k].toLocaleString(), FEES[k] === PINNED[k], { got: FEES[k], want: PINNED[k] });
  });
  ok('the sales-tax rate survived the last regeneration', PRICES.current.rates.TAX === 0.104,
    { got: PRICES.current.rates.TAX });
  ok('the ECF rate survived the last regeneration', PRICES.current.rates.ECF === 0.10,
    { got: PRICES.current.rates.ECF });
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
