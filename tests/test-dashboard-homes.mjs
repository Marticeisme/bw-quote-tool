// Homes tab (dashboard.html): apartment / townhome tracker for the move.
//
// Phase 1 (always): runs the real page against tests/fake-firebase.js (in-memory, no
// network). Seeds a few listings, drives the UI, and asserts every write path.
// Phase 2 (only with HOMES_LIVE=1): real Firebase SDK, but database-compat.js is patched
// on the way in so any write to 'dashboard' is a logged no-op and any write outside
// 'apartments_test' is refused. Round-trips a vote through the real apartments_test node
// and deletes everything it put there afterwards.
//
// Both phases load dashboard.html?aptNode=apartments_test, so the page itself only ever
// addresses the throwaway node.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { BASE } from './_base.mjs';

const ROOT = process.cwd();
const SHOTS = process.env.HOMES_SHOTS || path.join(ROOT, 'scratch', 'apt-tab', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const FAKE = fs.readFileSync(path.join(ROOT, 'tests', 'fake-firebase.js'), 'utf8');
const RTDB = 'https://morrison-frink-dashboard-default-rtdb.firebaseio.com';
const SECRET = 'MorrisonFrink2026Secret';
const URL_ = BASE + 'dashboard.html?aptNode=apartments_test#homes';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };

const SEED_ID = 'addr-21230-40th-way-s-unit-g-98198';
const now = new Date().toISOString();
const old = '2026-11-01T12:00:00.000Z';
const SEED = {
  id: SEED_ID, title: '21230 40th Way S Unit G', address: '21230 40th Way S', unit: 'G', city: 'SeaTac', zip: '98198',
  lat: 47.41137, lng: -122.28361, milesFromBW: 3.1, rent: 2300, beds: 2, baths: 2, sqft: 1007,
  type: 'townhome', garage: 'attached', gymSpace: 'Garage', tier: 1,
  highlights: ['Direct garage access', 'End unit', 'No stairs', 'In-unit full-size washer/dryer', 'Backs to greenbelt',
    'Valley and mountain views', 'Fireplace', 'Deck', 'Stainless appliances', 'Walk-in closet', 'Guest parking'],
  availableDate: 'Available now', url: 'https://www.google.com/search?q=Redfin+21230+40th+Way+S+Unit+G+SeaTac+WA+98198',
  source: 'Redfin', mls: '2605716', feesKnown: false, totalMonthly: 2300,
  firstSeen: now, lastSeen: now, status: 'new', removed: false, feedback: { vote: null },
};
// Fixtures for the fake phase only.
const OVER = { id: 'addr-over', address: '100 Test Ave S', city: 'Burien', zip: '98166', milesFromBW: 4.2, rent: 2650, beds: 2, baths: 1.5, sqft: 980,
  type: 'townhome', garage: 'carport/none', gymSpace: 'Fits a rack', tier: 2, highlights: ['Ground floor'],
  fees: [{ name: 'Parking', amount: 150 }, { name: 'Water/sewer/trash', amount: 50 }], feesKnown: true,
  deposit: 1000, appFee: 45, adminFee: 150, lastMonthRequired: false,
  source: 'Zillow', url: 'https://www.zillow.com/homedetails/test', firstSeen: old, lastSeen: old, status: 'active', removed: false };
const APT2 = { id: 'addr-apt-garage', address: '200 Test Rd', city: 'Kent', zip: '98032', milesFromBW: 7.5, rent: 2100, beds: 2, baths: 2, sqft: 900,
  type: 'apartment', garage: 'private', gymSpace: 'Garage', highlights: ['Private garage'], feesKnown: false,
  source: 'Apartments.com', url: 'https://www.apartments.com/test', firstSeen: old, lastSeen: old, status: 'active', removed: false };
const APT3 = { id: 'addr-apt-gym', address: '300 Test Blvd', city: 'Renton', zip: '98055', milesFromBW: 9.0, rent: 1950, beds: 2, baths: 1, sqft: 850,
  type: 'apartment', garage: 'unknown', gymSpace: 'Gym: rack unknown', highlights: ['24/7 fitness center'], feesKnown: false,
  source: 'Redfin', url: 'https://www.redfin.com/test', firstSeen: old, lastSeen: old, status: 'active', removed: false };
const GONE = { id: 'addr-gone', address: '400 Gone St', city: 'Tukwila', zip: '98168', milesFromBW: 2.0, rent: 2200, beds: 2, baths: 1, sqft: 800,
  type: 'apartment', garage: 'carport/none', gymSpace: 'Unknown', feesKnown: false, firstSeen: old, lastSeen: old, status: 'gone', removed: false };

// Wraps firebase.database().ref so ref('dashboard').set/update/remove are logged no-ops.
const DASH_GUARD = `(() => {
  window.__dashWrites = [];
  const wrap = (fb) => {
    if (!fb || fb.__guarded) return fb;
    const origDb = fb.database;
    fb.database = function () {
      const db = origDb.apply(this, arguments);
      const origRef = db.ref;
      return Object.assign({}, db, { ref: function (p) {
        const r = origRef.call(db, p);
        if (/^\\/?dashboard(\\/|$)/.test(String(p || ''))) {
          ['set', 'update', 'remove'].forEach(m => { r[m] = function () { window.__dashWrites.push({ m, p: String(p) }); return Promise.resolve(); }; });
        }
        return r;
      } });
    };
    fb.__guarded = true;
    return fb;
  };
  wrap(window.firebase);
})();`;

async function fakePage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, colorScheme: opts.colorScheme || 'light' });
  await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
  await ctx.route(/accounts\.google\.com|googleapis\.com\/calendar/, r => r.abort());
  await ctx.addInitScript(FAKE);
  await ctx.addInitScript(({ seed, theme, voter }) => {
    if (!sessionStorage.getItem('__seeded')) {
      window.__fake.seed(seed);
      sessionStorage.setItem('__seeded', '1');
      sessionStorage.setItem('__db', JSON.stringify(seed));
      if (voter) localStorage.setItem('bw:homesVoter', voter); else localStorage.removeItem('bw:homesVoter');
    } else {
      // A reload keeps whatever the previous load wrote, like the real database would.
      window.__fake.seed(JSON.parse(sessionStorage.getItem('__db')));
    }
    window.addEventListener('beforeunload', () => sessionStorage.setItem('__db', JSON.stringify(window.__fake.dump())));
    if (theme) localStorage.setItem('bw:dashMode', theme);
  }, { seed: opts.seed, theme: opts.theme || 'light', voter: opts.voter || '' });
  await ctx.addInitScript(DASH_GUARD);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
  await page.goto(URL_);
  await page.waitForSelector('#homesRoot .hm-card', { timeout: 10000 });
  return { ctx, page, errors };
}
const card = (page, id) => page.locator(`.hm-card[data-home="${id}"]`);
const writes = page => page.evaluate(() => window.__fake.log().filter(l => l.op === 'set' || l.op === 'update' || l.op === 'remove'));
const dbGet = (page, p) => page.evaluate(p => window.__fake.get(p), p);

async function phaseFake(browser) {
  console.log('Phase 1: fake Firebase');
  const seed = {
    dashboard: { cases: [{ id: 'c1', owner: 'martice', decedent: 'Test Family', status: 'In Progress', checklist: {}, createdAt: old }],
      tasks: [{ id: 't1', title: 'Test task', done: false }], _secret: SECRET },
    apartments_test: { [SEED_ID]: SEED, 'addr-over': OVER, 'addr-apt-garage': APT2, 'addr-apt-gym': APT3, 'addr-gone': GONE },
  };
  const { ctx, page, errors } = await fakePage(browser, { seed });

  // Tab renders
  ok(await page.locator('#panel-homes.active').count() === 1, 'Homes panel is the active panel');
  ok((await page.textContent('#pageTitle')).trim() === 'Homes', 'page title says Homes');
  ok(await page.locator('.nav-item[data-tab="homes"].active').count() === 1, 'Homes nav item is highlighted');
  ok(await page.locator('.hm-test-banner').count() === 1, 'test-node banner shows under ?aptNode=apartments_test');

  // Seed card
  const s = card(page, SEED_ID);
  const st = await s.innerText();
  ok(await page.locator('section[data-tier="1"] .hm-card[data-home="' + SEED_ID + '"]').count() === 1, 'seed listing sits in Tier 1');
  ok(/\$2,300/.test(await s.locator('.hm-total').innerText()), 'seed big number is $2,300');
  ok(/fees not listed/.test(st), 'seed says fees not listed');
  ok(/NEW/.test(st), 'seed has NEW badge');
  ok(/Attached garage/.test(st) && /Gym space: garage/.test(st), 'seed garage + gym tags');
  ok(/3\.1 mi from BW/.test(st), 'seed miles from BW');
  ok(/2 bd · 2 ba · 1,007 sq ft · Townhome/.test(st), 'seed beds/baths/sqft/type');
  ok(/Est\. move-in \$2,300\+/.test(st) && /deposit and application fee not listed/.test(st), 'seed move-in line flags missing deposit/app fee');
  const link = s.locator('a.hm-act.link');
  ok(await link.getAttribute('target') === '_blank' && /^https:/.test(await link.getAttribute('href')), 'listing link opens in a new tab');
  ok(/\+\d+ more/.test(st), 'long highlight list collapses to +N more');

  // Cost: fees + over budget
  const o = card(page, 'addr-over'); const ot = await o.innerText();
  ok(/\$2,850/.test(await o.locator('.hm-total').innerText()), 'over-budget card total = rent + fees ($2,850)');
  ok(/Over budget/.test(ot), 'Over budget flag when total > $2,800 though rent is $2,650');
  ok(/Rent \$2,650 \+ Parking \$150 \+ Water\/sewer\/trash \$50/.test(ot), 'fee breakdown line');
  ok(/Est\. move-in \$4,045 /.test(ot), 'move-in = deposit 1000 + app 45 + admin 150 + first month 2850');
  ok(!/Over budget/.test(st), 'seed is not over budget');

  // Tiers
  ok(await page.locator('section[data-tier="2"] .hm-card[data-home="addr-apt-garage"]').count() === 1, 'apartment with private garage auto-tiers to 2');
  ok(await page.locator('section[data-tier="3"] .hm-card[data-home="addr-apt-gym"]').count() === 1, 'apartment without garage is Tier 3');
  ok(/Gym: rack unknown/.test(await card(page, 'addr-apt-gym').innerText()), 'complex gym without a stated rack is tagged rack unknown');
  const t3 = await page.locator('section[data-tier="3"] .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(t3[t3.length - 1] === 'addr-gone' && /Gone/.test(await card(page, 'addr-gone').innerText()), 'gone listing shows Gone and sorts last');
  const stats = await page.locator('#hmStats').innerText();
  ok(/Tier 1\s+1/.test(stats) && /Tier 2\s+2/.test(stats) && /Tier 3\s+1/.test(stats), 'header counts per tier (gone excluded): ' + stats.replace(/\s+/g, ' '));
  ok(/New\s+1/.test(stats), 'header new count');
  ok(/daily check has not run yet/i.test(await page.locator('#hmLastRun').innerText()), 'last daily check line');

  // Sorting inside Tier 2: APT2 (cheaper, garage) ranks above OVER; thumbs up on OVER moves it first.
  let t2 = await page.locator('section[data-tier="2"] .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(t2[0] === 'addr-apt-garage', 'Tier 2 sorted by score before votes');

  // Voting needs a name first
  await page.evaluate(() => window.__fake.clearLog());
  await o.locator('[data-hm="up"]').click();
  ok((await writes(page)).length === 0, 'no write when nobody picked Martice/Chloe');
  ok(await page.locator('#hmWho.need').count() === 1, 'picker is highlighted');
  await page.click('#hmWho [data-v="chloe"]');
  ok(await page.evaluate(() => localStorage.getItem('bw:homesVoter')) === 'chloe', 'voter remembered in localStorage');

  // Thumbs up
  await card(page, 'addr-over').locator('[data-hm="up"]').click();
  await page.waitForTimeout(150);
  t2 = await page.locator('section[data-tier="2"] .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(t2[0] === 'addr-over', 'thumbs up moves the card to the top of its tier');
  const fbOver = await dbGet(page, 'apartments_test/addr-over/feedback');
  ok(fbOver && fbOver.vote === 'up' && fbOver.by === 'chloe' && fbOver.at, 'vote up written with by + at');
  ok(await dbGet(page, 'apartments_test/addr-over/_secret') === SECRET, 'write carries _secret');
  ok(/Liked by Chloe/.test(await card(page, 'addr-over').innerText()), 'card shows who voted');
  // Reason chip (panel opens after a thumbs up)
  await card(page, 'addr-over').locator('[data-hm="reason"][data-r="Great gym space"]').click();
  await page.waitForTimeout(100);
  ok(JSON.stringify(await dbGet(page, 'apartments_test/addr-over/feedback/reasons')) === '["Great gym space"]', 'reason chip saved');
  ok((await dbGet(page, 'apartments_test/_meta/feedback/reasonsUp') || {})['Great gym space'] === 1, 'feedback summary written to meta');

  // Thumbs down: asks why, then moves to Removed
  await card(page, 'addr-apt-gym').locator('[data-hm="down"]').click();
  ok(await card(page, 'addr-apt-gym').locator('.hm-reasons[data-panel="down"]').count() === 1, 'thumbs down opens Why pass panel');
  await card(page, 'addr-apt-gym').locator('[data-hm="reason"][data-r="Too far"]').click();
  await card(page, 'addr-apt-gym').locator('input[id^="hmNote-"]').fill('Commute is long');
  await card(page, 'addr-apt-gym').locator('[data-hm="remove"]').click();
  await page.waitForTimeout(150);
  ok(await page.locator('section[data-tier="3"] .hm-card[data-home="addr-apt-gym"]').count() === 0, 'removed card left its tier');
  const g = await dbGet(page, 'apartments_test/addr-apt-gym');
  ok(g.removed === true && g.feedback.vote === 'down' && JSON.stringify(g.feedback.reasons) === '["Too far"]' && g.feedback.note === 'Commute is long', 'down vote, reason, note, removed written');
  ok(/Removed \(1\)/.test(await page.locator('#hmRemoved').innerText()), 'Removed section counts it (collapsed)');
  ok(await page.locator('#hmRemoved .hm-card').count() === 0, 'Removed section starts collapsed');
  await page.click('#hmRemoved .hm-removed-toggle');
  ok(await page.locator('#hmRemoved .hm-card[data-home="addr-apt-gym"]').count() === 1, 'Removed section expands');
  await page.screenshot({ path: path.join(SHOTS, 'homes-removed-open.png'), fullPage: true });
  await page.locator('#hmRemoved .hm-card[data-home="addr-apt-gym"] [data-hm="restore"]').click();
  await page.waitForTimeout(150);
  const g2 = await dbGet(page, 'apartments_test/addr-apt-gym');
  ok(g2.removed === false && !g2.feedback.vote, 'restore writes removed:false and clears the vote');
  ok(await page.locator('section[data-tier="3"] .hm-card[data-home="addr-apt-gym"]').count() === 1, 'restored card is back in Tier 3');

  // Filters
  await page.click('#hmFilters [data-k="tier"][data-v="1"]');
  ok(await page.locator('section.hm-group').count() === 1 && await page.locator('section[data-tier="1"]').count() === 1, 'tier filter shows only Tier 1');
  await page.click('#hmFilters [data-k="tier"][data-v="all"]');
  await page.click('#hmFilters [data-k="gym"][data-v="Gym: rack unknown"]');
  let ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 1 && ids[0] === 'addr-apt-gym', 'gym filter: rack unknown only');
  await page.click('#hmFilters [data-k="gym"][data-v="all"]');
  await page.click('#hmFilters [data-k="garage"][data-v="attached"]');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 1 && ids[0] === SEED_ID, 'garage filter: attached only');
  await page.click('#hmFilters [data-k="garage"][data-v="all"]');
  await page.click('#hmFilters [data-k="newOnly"]');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 1 && ids[0] === SEED_ID, 'New only filter');
  await page.click('#hmFilters [data-k="newOnly"]');

  // Add a place
  await page.click('[data-hm="add"]');
  await page.fill('#hmUrl', 'https://www.redfin.com/WA/Kent/999-Test-Ln-98032/unit-5/home/1');
  await page.fill('#hmAddress', '999 Test Ln');
  await page.fill('#hmUnit', '5');
  await page.fill('#hmCity', 'Kent'); await page.fill('#hmZip', '98032');
  await page.fill('#hmRent', '2,400'); await page.fill('#hmBeds', '2'); await page.fill('#hmBaths', '2.5'); await page.fill('#hmSqft', '1200'); await page.fill('#hmMiles', '8');
  await page.selectOption('#hmType', 'townhome'); await page.selectOption('#hmGarage', 'attached'); await page.selectOption('#hmGym', 'Garage');
  await page.locator('#hmFees .hm-fee-name').first().fill('Utilities (RUBS)');
  await page.locator('#hmFees .hm-fee-amt').first().fill('120');
  await page.check('#hmFeesKnown');
  await page.fill('#hmDeposit', '2400'); await page.fill('#hmAppFee', '50');
  await page.fill('#hmHighlights', 'End unit, Deck');
  await page.screenshot({ path: path.join(SHOTS, 'homes-add-form.png') });
  await page.click('#hmSaveBtn');
  await page.waitForTimeout(150);
  const newId = 'addr-999-test-ln-unit-5-98032';
  const added = await dbGet(page, 'apartments_test/' + newId);
  ok(added && added.tier === 1 && added.totalMonthly === 2520 && added.moveInTotal === 4970 && added.source === 'Redfin' && added.addedBy === 'chloe' && added._secret === SECRET,
    'Add a place writes one listing (tier 1, total $2,520, move-in $4,970, Redfin)');
  const at = await card(page, newId).innerText();
  ok(/\$2,520/.test(at) && /Utilities \(RUBS\) \$120/.test(at) && /no other monthly fees/.test(at) === false, 'new card shows total + breakdown');
  ok(await page.locator('section[data-tier="1"] .hm-card[data-home="' + newId + '"]').count() === 1, 'new place lands in Tier 1');
  // Edit: add a parking fee
  await card(page, newId).locator('[data-hm="edit"]').click();
  await page.click('#homeModal .add-row-btn');
  await page.locator('#hmFees .hm-fee-name').last().fill('Pet rent');
  await page.locator('#hmFees .hm-fee-amt').last().fill('400');
  await page.click('#hmSaveBtn');
  await page.waitForTimeout(150);
  ok((await dbGet(page, 'apartments_test/' + newId + '/totalMonthly')) === 2920, 'edit updates total ($2,920)');
  ok(/Over budget/.test(await card(page, newId).innerText()), 'edit pushes it over budget, flag shows');
  // Duplicate add is refused
  await page.click('[data-hm="add"]');
  await page.fill('#hmAddress', '999 Test Ln'); await page.fill('#hmUnit', '5'); await page.fill('#hmZip', '98032'); await page.fill('#hmRent', '2400');
  const before = (await writes(page)).length;
  await page.click('#hmSaveBtn');
  await page.waitForTimeout(100);
  ok((await writes(page)).filter(w => w.op === 'set').length === (await writes(page)).filter(w => w.op === 'set').length && (await writes(page)).length === before, 'duplicate address is not added twice');
  await page.click('#homeModal .modal-close-btn');

  await page.screenshot({ path: path.join(SHOTS, 'homes-desktop-light.png'), fullPage: true });

  // Every write so far: only apartments_test/<id>, never the whole node, never dashboard.
  const ws = await writes(page);
  ok(ws.length > 0 && ws.every(w => /^apartments_test\/[^/]+$/.test(w.path)), 'every write names one apartments_test child (' + ws.length + ' writes)');
  ok(!ws.some(w => /^dashboard/.test(w.path)), 'no write ever reached dashboard');
  ok((await page.evaluate(() => window.__dashWrites)).length === 0, 'dashboard guard log is empty');

  // Reload: data and voter persist
  await page.reload();
  await page.waitForSelector('#homesRoot .hm-card');
  ok(await page.locator('#hmWho [data-v="chloe"].active').count() === 1, 'voter picker remembered after reload');
  ok(await page.locator('.hm-card[data-home="' + newId + '"]').count() === 1, 'added place still there after reload');

  // Existing tabs still render
  for (const tab of ['cases', 'tasks', 'meals', 'calendar', 'school']) {
    await page.click(`.nav-item[data-tab="${tab}"]`);
    ok(await page.locator('#panel-' + tab + '.active').count() === 1, tab + ' tab still renders');
  }
  await page.click('.nav-item[data-tab="cases"]');
  ok(/Test Family/.test(await page.locator('#caseTable').innerText()), 'cases table shows the seeded case');
  ok(!(await page.evaluate(() => document.body.classList.contains('homes-on'))), 'homes-only layout class removed off the tab');
  ok((await page.evaluate(() => window.__dashWrites)).length === 0 && !(await writes(page)).some(w => /^dashboard/.test(w.path)), 'still no dashboard writes after visiting every tab');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  // Dark theme
  {
    const d = await fakePage(browser, { seed, theme: 'dark', voter: 'martice' });
    await d.page.screenshot({ path: path.join(SHOTS, 'homes-desktop-dark.png'), fullPage: true });
    ok(await d.page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'dark', 'dark theme renders');
    await d.ctx.close();
  }
  // Phone, 390 wide
  {
    const m = await fakePage(browser, { seed, viewport: { width: 390, height: 844 }, voter: 'chloe' });
    const sw = await m.page.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= 390, 'no horizontal scroll at 390px (scrollWidth ' + sw + ')');
    const r = await card(m.page, SEED_ID).boundingBox();
    ok(r && r.x >= 0 && r.x + r.width <= 390, 'card fits the phone width');
    const over = await m.page.evaluate(() => [...document.querySelectorAll('#homesRoot *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > window.innerWidth + 0.5; }).map(e => e.className).slice(0, 5));
    ok(over.length === 0, 'nothing in the Homes panel spills past the screen' + (over.length ? ': ' + over.join(', ') : ''));
    const btn = await card(m.page, SEED_ID).locator('[data-hm="up"]').boundingBox();
    ok(btn && btn.height >= 36, 'thumb buttons are finger-sized on phone');
    await m.page.screenshot({ path: path.join(SHOTS, 'homes-phone-390-top.png') });
    await m.page.screenshot({ path: path.join(SHOTS, 'homes-phone-390-full.png'), fullPage: true });
    await card(m.page, 'addr-apt-gym').locator('[data-hm="down"]').click();
    await card(m.page, 'addr-apt-gym').scrollIntoViewIfNeeded();
    await m.page.screenshot({ path: path.join(SHOTS, 'homes-phone-390-pass-panel.png') });
    ok(m.errors.length === 0, 'no page errors on phone' + (m.errors.length ? ': ' + m.errors.join(' | ') : ''));
    await m.ctx.close();
  }
}

// ── Phase 2: live round trip on apartments_test ──
const rest = async (method, p, body) => {
  const r = await fetch(RTDB + '/' + p + '.json', { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null };
};
const DB_PATCH = `
;(function(){
  try{
    var R=firebase.database.Reference.prototype;
    ['set','update','remove','push','transaction','setWithPriority','setPriority'].forEach(function(m){
      var o=R[m]; if(!o) return;
      R[m]=function(){
        var path=decodeURIComponent(new URL(this.toString()).pathname);
        if(/^\\/dashboard(\\/|$)/.test(path)){ window.__dashWrites.push({m:m,path:path}); return Promise.resolve(); }
        if(!/^\\/apartments_test(\\/|$)/.test(path)){ window.__blocked.push({m:m,path:path}); return Promise.reject(new Error('blocked by test guard: '+path)); }
        window.__aptWrites.push({m:m,path:path});
        return o.apply(this,arguments);
      };
    });
    window.__guardInstalled=true;
  }catch(e){ window.__guardError=String(e); }
})();`;

async function phaseLive(browser) {
  console.log('Phase 2: live Firebase, apartments_test only');
  const put = await rest('PUT', 'apartments_test/' + SEED_ID, Object.assign({}, SEED, { _secret: SECRET }));
  ok(put.status === 200, 'REST seed of apartments_test/' + SEED_ID);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { window.__dashWrites = []; window.__blocked = []; window.__aptWrites = []; localStorage.setItem('bw:homesVoter', 'martice'); });
  await ctx.route(/firebase-database-compat\.js/, async route => {
    const resp = await route.fetch();
    const body = (await resp.text()) + DB_PATCH;
    await route.fulfill({ response: resp, body, headers: Object.assign({}, resp.headers(), { 'content-type': 'application/javascript' }) });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(URL_);
    ok(await page.evaluate(() => window.__guardInstalled === true), 'write guard installed on the real SDK' + (await page.evaluate(() => window.__guardError || '')));
    await page.waitForSelector(`.hm-card[data-home="${SEED_ID}"]`, { timeout: 20000 });
    ok(true, 'seed card loaded from real apartments_test');
    await card(page, SEED_ID).locator('[data-hm="up"]').click();
    await page.waitForTimeout(2500);
    let r = await rest('GET', 'apartments_test/' + SEED_ID + '/feedback');
    ok(r.json && r.json.vote === 'up' && r.json.by === 'martice', 'live: vote up landed in apartments_test');
    await card(page, SEED_ID).locator('[data-hm="down"]').click();
    await card(page, SEED_ID).locator('[data-hm="reason"][data-r="Stairs"]').click();
    await card(page, SEED_ID).locator('[data-hm="remove"]').click();
    await page.waitForTimeout(2500);
    r = await rest('GET', 'apartments_test/' + SEED_ID);
    ok(r.json && r.json.removed === true && r.json.feedback.vote === 'down', 'live: thumbs down + remove landed');
    await page.click('#hmRemoved .hm-removed-toggle');
    await page.locator(`#hmRemoved .hm-card[data-home="${SEED_ID}"] [data-hm="restore"]`).click();
    await page.waitForTimeout(2500);
    r = await rest('GET', 'apartments_test/' + SEED_ID);
    ok(r.json && r.json.removed === false && !r.json.feedback.vote, 'live: restore landed');
    const meta = await rest('GET', 'apartments_test/_meta');
    ok(meta.json && meta.json.feedback, 'live: feedback summary written to apartments_test/_meta');
    const w = await page.evaluate(() => ({ dash: window.__dashWrites, blocked: window.__blocked, apt: window.__aptWrites }));
    ok(w.dash.length === 0, 'live: no dashboard writes attempted');
    ok(w.blocked.length === 0, 'live: nothing tried to write outside apartments_test' + (w.blocked.length ? ' ' + JSON.stringify(w.blocked) : ''));
    ok(w.apt.length > 0 && w.apt.every(x => /^\/apartments_test\/[^/]+$/.test(x.path)), 'live: every write named one apartments_test child (' + w.apt.length + ')');
    ok(errors.length === 0, 'live: no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } finally {
    await ctx.close();
    // Clean up every child of apartments_test (the rules allow per-child deletes there only).
    const keys = await rest('GET', 'apartments_test', null).then(x => x).catch(() => ({ json: null }));
    const shallow = await fetch(RTDB + '/apartments_test.json?shallow=true').then(x => x.json()).catch(() => null);
    for (const k of Object.keys(shallow || {})) await rest('DELETE', 'apartments_test/' + encodeURIComponent(k));
    const after = await fetch(RTDB + '/apartments_test.json').then(x => x.json());
    ok(after === null, 'apartments_test cleaned up' + (keys.json ? ' (' + Object.keys(keys.json).length + ' children removed)' : ''));
  }
}

const browser = await chromium.launch();
try {
  await phaseFake(browser);
  if (process.env.HOMES_LIVE === '1') await phaseLive(browser);
  else console.log('Phase 2 skipped (set HOMES_LIVE=1 to round-trip through the real apartments_test node)');
} catch (e) {
  fail++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
