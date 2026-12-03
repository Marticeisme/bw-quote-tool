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

// Old single-slot feedback (before 12/03): must move into the right person's slot without losing anything.
const LEG1 = { id: 'addr-legacy-m', address: '500 Legacy Ln', city: 'Kent', zip: '98032', milesFromBW: 6.0, rent: 2400, beds: 2, baths: 2, sqft: 1100,
  type: 'townhome', garage: 'attached', gymSpace: 'Garage', tier: 1, highlights: ['End unit'], feesKnown: false,
  photoUrl: BASE + 'logo-brand.svg', source: 'Redfin', url: 'https://www.redfin.com/legacy', firstSeen: '2026-11-20T12:00:00.000Z', lastSeen: old, status: 'active', removed: false,
  feedback: { vote: 'up', by: 'martice', reasons: ['Love it'], note: 'Great layout', at: old } };
const LEG2 = { id: 'addr-legacy-c', address: '600 Legacy Ct', city: 'Tukwila', zip: '98168', milesFromBW: 2.5, rent: 2000, beds: 2, baths: 1, sqft: 700,
  type: 'apartment', garage: 'carport/none', gymSpace: 'Unknown', feesKnown: false, firstSeen: old, lastSeen: old, status: 'active', removed: true,
  feedback: { vote: 'down', by: 'chloe', reasons: ['Too small'], note: 'Tiny kitchen', at: old } };
const LEG3 = { id: 'addr-legacy-x', address: '700 Legacy Pl', city: 'Renton', zip: '98055', milesFromBW: 11.0, rent: 2250, beds: 2, baths: 2, sqft: 950,
  type: 'apartment', garage: 'unknown', gymSpace: 'Complex gym w/ squat rack', feesKnown: false, firstSeen: old, lastSeen: old, status: 'active', removed: false,
  feedback: { vote: 'up', reasons: ['Great gym space'], at: old } };
const ALL = [SEED, OVER, APT2, APT3, GONE, LEG1, LEG2, LEG3];
const BY_ID = Object.fromEntries(ALL.map(h => [h.id, h]));
const monthly = h => (h.rent || 0) + (h.fees || []).reduce((s, f) => s + f.amount, 0);
const seedTree = () => ({
  dashboard: { cases: [{ id: 'c1', owner: 'martice', decedent: 'Test Family', status: 'In Progress', checklist: {}, createdAt: old }],
    tasks: [{ id: 't1', title: 'Test task', done: false }], _secret: SECRET },
  apartments_test: Object.fromEntries(ALL.map(h => [h.id, h])),
});
const tierIds = (page, t) => page.locator(`section[data-tier="${t}"] .hm-card`).evaluateAll(els => els.map(e => e.dataset.home));
const asWho = async (page, p) => { await page.click(`#hmWho [data-v="${p}"]`); await page.waitForTimeout(50); };
const nonGone = ids => ids.filter(id => BY_ID[id] && BY_ID[id].status !== 'gone');
const sortedBy = (ids, f, desc) => ids.every((id, i) => i === 0 || (desc ? f(BY_ID[ids[i - 1]]) >= f(BY_ID[id]) : f(BY_ID[ids[i - 1]]) <= f(BY_ID[id])));

async function phaseFake(browser) {
  console.log('Phase 1: fake Firebase');
  const seed = seedTree();
  const { ctx, page, errors } = await fakePage(browser, { seed });

  // Tab renders
  ok(await page.locator('#panel-homes.active').count() === 1, 'Homes panel is the active panel');
  ok((await page.textContent('#pageTitle')).trim() === 'Homes', 'page title says Homes');
  ok(await page.locator('.nav-item[data-tab="homes"].active').count() === 1, 'Homes nav item is highlighted');
  ok(await page.locator('.hm-test-banner').count() === 1, 'test-node banner shows under ?aptNode=apartments_test');
  ok((await writes(page)).length === 0, 'loading the tab (and moving old votes into per-person slots in memory) writes nothing');

  // Seed card
  const s = card(page, SEED_ID);
  const st = await s.innerText();
  ok(await page.locator('section[data-tier="1"] .hm-card[data-home="' + SEED_ID + '"]').count() === 1, 'seed listing sits in Tier 1');
  ok(/\$2,300/.test(await s.locator('.hm-total').innerText()), 'seed big number is $2,300');
  ok(/fees not listed/.test(st), 'seed says fees not listed');
  ok(/NEW/.test(st), 'seed has NEW badge');
  ok(/Attached garage/.test(st) && /Gym space: garage/.test(st), 'seed garage + gym tags');
  ok(/3\.1 mi from BW/.test(await s.locator('.hm-mi').innerText()), 'seed miles from BW, in its own highlighted pill');
  ok(/2 bd · 2 ba · 1,007 sq ft · Townhome/.test(st), 'seed beds/baths/sqft/type');
  ok(/Est\. move-in \$2,300\+/.test(st) && /deposit and application fee not listed/.test(st), 'seed move-in line flags missing deposit/app fee');
  const link = s.locator('a.hm-act.link');
  ok(await link.getAttribute('target') === '_blank' && /^https:/.test(await link.getAttribute('href')), 'listing link opens in a new tab');
  ok(/\+\d+ more/.test(st), 'long highlight list collapses to +N more');
  ok(await s.locator('.hm-media .hm-ph').count() === 1 && await s.locator('.hm-media img').count() === 0, 'no-photo card gets the neutral placeholder, not a stand-in photo');
  ok(/Townhome · 2 bd/.test(await s.locator('.hm-ph').innerText()), 'placeholder shows type + beds');
  ok(await card(page, 'addr-legacy-m').locator('.hm-media img').count() === 1, 'card with a photo shows it in the same photo area');

  // Cost: fees + over budget
  const o = card(page, 'addr-over'); const ot = await o.innerText();
  ok(/\$2,850/.test(await o.locator('.hm-total').innerText()), 'over-budget card total = rent + fees ($2,850)');
  ok(await o.locator('.hm-cost .hm-badge.over').count() === 1 && /Over budget/.test(ot), 'Over budget badge sits next to the total though rent is $2,650');
  ok(/Rent \$2,650 \+ Parking \$150 \+ Water\/sewer\/trash \$50/.test(ot), 'fee breakdown line');
  ok(/Est\. move-in \$4,045 /.test(ot), 'move-in = deposit 1000 + app 45 + admin 150 + first month 2850');
  ok(!/Over budget/.test(st), 'seed is not over budget');

  // Tiers
  ok(await page.locator('section[data-tier="2"] .hm-card[data-home="addr-apt-garage"]').count() === 1, 'apartment with private garage auto-tiers to 2');
  ok(await page.locator('section[data-tier="3"] .hm-card[data-home="addr-apt-gym"]').count() === 1, 'apartment without garage is Tier 3');
  ok(/Gym: rack unknown/.test(await card(page, 'addr-apt-gym').innerText()), 'complex gym without a stated rack is tagged rack unknown');
  const t3 = await tierIds(page, 3);
  ok(t3[t3.length - 1] === 'addr-gone' && /Gone/.test(await card(page, 'addr-gone').innerText()), 'gone listing shows Gone and sorts last');
  const stats = await page.locator('#hmStats').innerText();
  ok(/Tier 1\s+2/.test(stats) && /Tier 2\s+2/.test(stats) && /Tier 3\s+2/.test(stats), 'summary counts per tier (gone + removed excluded): ' + stats.replace(/\s+/g, ' '));
  ok(/New\s+1/.test(stats), 'summary new count');
  ok(/Removed\s+1/.test(stats), 'summary removed count');
  ok(/daily check has not run yet/i.test(await page.locator('#hmLastRun').innerText()), 'last daily check line');
  let t2 = await tierIds(page, 2);
  ok(t2[0] === 'addr-apt-garage', 'Tier 2 sorted by score before votes');

  // Migration of the old single-slot feedback, read side
  const l1 = await card(page, 'addr-legacy-m').innerText();
  ok(/Martice likes/.test(l1) && /Chloe: not voted/.test(l1), "old vote by Martice shows as Martice's own vote; Chloe not voted");
  ok(/Martice:\s*Love it\. Note: Great layout/.test(l1), "old reasons + note attributed to Martice");
  ok(/Earlier vote, name not saved/.test(await card(page, 'addr-legacy-x').innerText()), 'old vote with no name is kept and labeled, not guessed');

  // Who is voting: obvious, and required before any vote
  ok(await page.locator('#hmWho.need').count() === 1 && /Who is voting\?/.test(await page.locator('#hmWho').innerText()), 'picker asks who is voting and is highlighted');
  await page.evaluate(() => window.__fake.clearLog());
  await o.locator('[data-hm="up"]').click();
  ok((await writes(page)).length === 0, 'no write when nobody picked Martice/Chloe');
  await asWho(page, 'chloe');
  ok(await page.evaluate(() => localStorage.getItem('bw:homesVoter')) === 'chloe', 'voter remembered in localStorage');
  ok(/Voting as/.test(await page.locator('#hmWho').innerText()) && await page.locator('#hmWho.need').count() === 0, 'picker now says Voting as');
  ok(await card(page, 'addr-over').locator('[data-hm="up"]').getAttribute('aria-label') === 'Thumbs up as Chloe', 'vote buttons say whose vote they are');
  ok((await card(page, 'addr-over').locator('.hm-myvote .hm-av').innerText()).trim() === 'C', "Chloe's initial sits next to the vote buttons");

  // Chloe: thumbs up
  await card(page, 'addr-over').locator('[data-hm="up"]').click();
  await page.waitForTimeout(150);
  t2 = await tierIds(page, 2);
  ok(t2[0] === 'addr-over', 'thumbs up moves the card to the top of its tier');
  let fbOver = await dbGet(page, 'apartments_test/addr-over/feedback');
  ok(fbOver && fbOver.chloe && fbOver.chloe.vote === 'up' && fbOver.chloe.at && !fbOver.martice && fbOver.vote === undefined && fbOver.by === undefined, "Chloe's thumbs up lands in feedback/chloe only");
  ok(await dbGet(page, 'apartments_test/addr-over/_secret') === SECRET, 'write carries _secret');
  let ovt = await card(page, 'addr-over').innerText();
  ok(/Chloe likes/.test(ovt) && /Martice: not voted/.test(ovt), 'card shows both people separately (Chloe likes, Martice not voted)');
  await card(page, 'addr-over').locator('[data-hm="reason"][data-r="Great gym space"]').click();
  await page.waitForTimeout(100);
  ok(JSON.stringify(await dbGet(page, 'apartments_test/addr-over/feedback/chloe/reasons')) === '["Great gym space"]', "reason chip saved in Chloe's slot");
  ok(/Chloe:\s*Great gym space/.test(await card(page, 'addr-over').innerText()), 'reason shown with her name');
  const meta1 = await dbGet(page, 'apartments_test/_meta/feedback');
  ok(meta1 && meta1.reasonsUp['Great gym space'] >= 1 && meta1.byPerson.chloe.reasonsUp['Great gym space'] === 1, 'feedback summary written to meta, per person too');

  // Martice: thumbs up on the same place -> Both like
  await asWho(page, 'martice');
  ok(await card(page, 'addr-over').locator('[data-hm="up"]').getAttribute('aria-pressed') === 'false', "Martice's buttons show Martice's vote, not Chloe's");
  await card(page, 'addr-over').locator('[data-hm="up"]').click();
  await page.waitForTimeout(150);
  fbOver = await dbGet(page, 'apartments_test/addr-over/feedback');
  ok(fbOver.martice.vote === 'up' && fbOver.chloe.vote === 'up' && JSON.stringify(fbOver.chloe.reasons) === '["Great gym space"]', "Martice's vote left Chloe's vote and reason alone");
  ok(/Both like/.test(await card(page, 'addr-over').innerText()) && await page.locator('.hm-card.both[data-home="addr-over"]').count() === 1, 'Both like badge + highlighted card');
  ok(/Both like\s+1/.test(await page.locator('#hmStats').innerText()), 'summary counts Both like');
  await page.selectOption('#hmVotesSel', 'both');
  let ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 1 && ids[0] === 'addr-over', 'Votes filter: Both like');
  await page.selectOption('#hmVotesSel', 'all');

  // Split: Martice passes, Chloe likes
  await card(page, 'addr-apt-garage').locator('[data-hm="down"]').click();
  ok(await card(page, 'addr-apt-garage').locator('.hm-reasons[data-panel="down"]').count() === 1, 'thumbs down opens the Why pass panel');
  ok(/Why pass, Martice\?/i.test(await card(page, 'addr-apt-garage').locator('.hm-reasons-t').innerText()), 'panel names the voter');
  await card(page, 'addr-apt-garage').locator('[data-hm="reason"][data-r="Too pricey"]').click();
  await card(page, 'addr-apt-garage').locator('[data-hm="pass"]').click();
  await page.waitForTimeout(150);
  let ag = await dbGet(page, 'apartments_test/addr-apt-garage');
  ok(ag.removed === false && ag.feedback.martice.vote === 'down' && JSON.stringify(ag.feedback.martice.reasons) === '["Too pricey"]', 'one pass: saved for Martice, listing NOT removed');
  ok(await page.locator('section[data-tier="2"] .hm-card.pass1[data-home="addr-apt-garage"]').count() === 1 && /Martice passed/.test(await card(page, 'addr-apt-garage').innerText()), 'one pass: card stays, dimmed, says Martice passed');
  ok((await tierIds(page, 2)).slice(-1)[0] === 'addr-apt-garage', 'one-passed card sorts to the bottom of its tier');
  await asWho(page, 'chloe');
  await card(page, 'addr-apt-garage').locator('[data-hm="up"]').click();
  await page.waitForTimeout(150);
  const agt = await card(page, 'addr-apt-garage').innerText();
  ok(/Split/.test(agt) && /Martice:\s*Too pricey/.test(agt) && /Chloe likes/.test(agt) && /Martice passed/.test(agt), 'Split badge, with each person shown and the pass reason attributed');
  await page.selectOption('#hmVotesSel', 'split');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 1 && ids[0] === 'addr-apt-garage', 'Votes filter: Split');
  await page.selectOption('#hmVotesSel', 'needs');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 5 && !ids.includes('addr-over') && !ids.includes('addr-apt-garage'), 'Votes filter: Needs your vote (Chloe) = the 5 she has not voted on');
  await page.selectOption('#hmVotesSel', 'all');

  // Both pass -> Removed
  await card(page, 'addr-apt-gym').locator('[data-hm="down"]').click();
  await card(page, 'addr-apt-gym').locator('[data-hm="reason"][data-r="Too far"]').click();
  await card(page, 'addr-apt-gym').locator('input[id^="hmNote-"]').fill('Commute is long');
  await card(page, 'addr-apt-gym').locator('[data-hm="pass"]').click();
  await page.waitForTimeout(150);
  let g = await dbGet(page, 'apartments_test/addr-apt-gym');
  ok(g.removed === false && g.feedback.chloe.vote === 'down' && JSON.stringify(g.feedback.chloe.reasons) === '["Too far"]' && g.feedback.chloe.note === 'Commute is long', "Chloe's pass, reason and note saved in her slot; still listed");
  await asWho(page, 'martice');
  await card(page, 'addr-apt-gym').locator('[data-hm="down"]').click();
  await card(page, 'addr-apt-gym').locator('[data-hm="pass"]').click();
  await page.waitForTimeout(150);
  g = await dbGet(page, 'apartments_test/addr-apt-gym');
  ok(g.removed === true && g.feedback.martice.vote === 'down' && g.feedback.chloe.note === 'Commute is long', 'second pass (Martice) moves it to Removed and keeps Chloe\'s note');
  ok(await page.locator('section[data-tier="3"] .hm-card[data-home="addr-apt-gym"]').count() === 0, 'both-passed card left its tier');
  ok(/Removed \(2\)/.test(await page.locator('#hmRemoved').innerText()), 'Removed section counts it (collapsed)');
  ok(await page.locator('#hmRemoved .hm-card').count() === 0, 'Removed section starts collapsed');
  await page.click('#hmRemoved .hm-removed-toggle');
  ok(await page.locator('#hmRemoved .hm-card[data-home="addr-apt-gym"]').count() === 1, 'Removed section expands');
  const l2 = await card(page, 'addr-legacy-c').innerText();
  ok(/Chloe passed/.test(l2) && /Chloe:\s*Too small\. Note: Tiny kitchen/.test(l2) && /Martice: not voted/.test(l2), 'old removed listing: Chloe\'s old pass and note shown under her name');
  await page.screenshot({ path: path.join(SHOTS, 'homes-removed-open.png'), fullPage: true });
  await page.locator('#hmRemoved .hm-card[data-home="addr-apt-gym"] [data-hm="restore"]').click();
  await page.waitForTimeout(150);
  g = await dbGet(page, 'apartments_test/addr-apt-gym');
  ok(g.removed === false && !g.feedback.martice.vote && g.feedback.chloe.vote === 'down', "restore (Martice) clears only Martice's pass");
  ok(await page.locator('section[data-tier="3"] .hm-card.pass1[data-home="addr-apt-gym"]').count() === 1, 'restored card is back in Tier 3, dimmed as one passed');

  // Migration, write side: first new vote on an old listing writes the move and clears the old fields
  await asWho(page, 'chloe');
  await card(page, 'addr-legacy-m').locator('[data-hm="up"]').click();
  await page.waitForTimeout(150);
  const lm = await dbGet(page, 'apartments_test/addr-legacy-m/feedback');
  ok(lm.martice && lm.martice.vote === 'up' && JSON.stringify(lm.martice.reasons) === '["Love it"]' && lm.martice.note === 'Great layout' && lm.martice.at === old &&
    lm.chloe.vote === 'up' && lm.vote === undefined && lm.by === undefined && lm.reasons === undefined && lm.note === undefined,
    'old shared slot moved into feedback/martice (vote, reasons, note, date kept), Chloe added, old fields cleared');
  ok(/Both like/.test(await card(page, 'addr-legacy-m').innerText()), 'migrated listing now shows Both like');
  await card(page, 'addr-legacy-x').locator('[data-hm="up"]').click();
  await page.waitForTimeout(150);
  const lx = await dbGet(page, 'apartments_test/addr-legacy-x/feedback');
  ok(lx.earlier && lx.earlier.vote === 'up' && JSON.stringify(lx.earlier.reasons) === '["Great gym space"]' && !lx.earlier.by && lx.chloe.vote === 'up' && !lx.martice && lx.vote === undefined,
    'unnamed old vote kept as feedback/earlier; nobody\'s slot was guessed');
  ok(/Earlier vote, name not saved/.test(await card(page, 'addr-legacy-x').innerText()), 'unnamed old vote still shown after the write');

  // Filters (tier segmented control + compact dropdowns)
  await page.click('#hmFilters [data-k="tier"][data-v="1"]');
  ok(await page.locator('section.hm-group').count() === 1 && await page.locator('section[data-tier="1"]').count() === 1, 'tier filter shows only Tier 1');
  await page.click('#hmFilters [data-k="tier"][data-v="all"]');
  await page.selectOption('#hmGymSel', 'Gym: rack unknown');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 1 && ids[0] === 'addr-apt-gym', 'gym filter: rack unknown only');
  await page.selectOption('#hmGymSel', 'all');
  await page.selectOption('#hmGarageSel', 'attached');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 2 && ids.includes(SEED_ID) && ids.includes('addr-legacy-m'), 'garage filter: attached only');
  await page.selectOption('#hmGarageSel', 'all');
  await page.click('#hmFilters [data-k="newOnly"]');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length === 1 && ids[0] === SEED_ID, 'New only filter');
  await page.click('#hmFilters [data-k="newOnly"]');
  await page.selectOption('#hmDistSel', '5');
  ids = await page.locator('section.hm-group .hm-card').evaluateAll(els => els.map(e => e.dataset.home));
  ok(ids.length > 0 && ids.every(id => BY_ID[id].milesFromBW <= 5) && ids.includes(SEED_ID) && !ids.includes('addr-legacy-m'), 'max distance filter: within 5 mi only (' + ids.length + ')');
  await page.selectOption('#hmDistSel', 'all');

  // Add a place (as Chloe)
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
  ok(added && added.tier === 1 && added.totalMonthly === 2520 && added.moveInTotal === 4970 && added.source === 'Redfin' && added.addedBy === 'chloe' && added._secret === SECRET && added.feedback === undefined,
    'Add a place writes one listing (tier 1, total $2,520, move-in $4,970, Redfin, no feedback yet)');
  const at = await card(page, newId).innerText();
  ok(/\$2,520/.test(at) && /Utilities \(RUBS\) \$120/.test(at) && /Martice: not voted/.test(at) && /Chloe: not voted/.test(at), 'new card shows total + breakdown + both not voted');
  ok(await page.locator('section[data-tier="1"] .hm-card[data-home="' + newId + '"]').count() === 1, 'new place lands in Tier 1');
  await card(page, newId).locator('[data-hm="edit"]').click();
  await page.click('#homeModal .add-row-btn');
  await page.locator('#hmFees .hm-fee-name').last().fill('Pet rent');
  await page.locator('#hmFees .hm-fee-amt').last().fill('400');
  await page.click('#hmSaveBtn');
  await page.waitForTimeout(150);
  ok((await dbGet(page, 'apartments_test/' + newId + '/totalMonthly')) === 2920, 'edit updates total ($2,920)');
  ok(/Over budget/.test(await card(page, newId).innerText()), 'edit pushes it over budget, flag shows');
  await page.click('[data-hm="add"]');
  await page.fill('#hmAddress', '999 Test Ln'); await page.fill('#hmUnit', '5'); await page.fill('#hmZip', '98032'); await page.fill('#hmRent', '2400');
  const before = (await writes(page)).length;
  await page.click('#hmSaveBtn');
  await page.waitForTimeout(100);
  ok((await writes(page)).length === before, 'duplicate address is not added twice');
  await page.click('#homeModal .modal-close-btn');

  await page.screenshot({ path: path.join(SHOTS, 'homes-desktop-light.png'), fullPage: true });

  // Every write so far: only apartments_test/<id>, never the whole node, never dashboard.
  const ws = await writes(page);
  ok(ws.length > 0 && ws.every(w => /^apartments_test\/[^/]+$/.test(w.path)), 'every write names one apartments_test child (' + ws.length + ' writes)');
  ok(ws.filter(w => w.op === 'update' && w.path !== 'apartments_test/_meta').every(w => w.keys.every(k => !/^feedback\/(vote|by|reasons|note|at)$/.test(k) || ['addr-legacy-m', 'addr-legacy-x'].includes(w.path.split('/')[1]))),
    'old shared-slot fields are only ever touched (cleared) on the two old listings');
  ok(!ws.some(w => /^dashboard/.test(w.path)), 'no write ever reached dashboard');
  ok((await page.evaluate(() => window.__dashWrites)).length === 0, 'dashboard guard log is empty');

  // Reload: data and voter persist
  await page.reload();
  await page.waitForSelector('#homesRoot .hm-card');
  ok(await page.locator('#hmWho [data-v="chloe"].active').count() === 1, 'voter picker remembered after reload');
  ok(await page.locator('.hm-card[data-home="' + newId + '"]').count() === 1, 'added place still there after reload');
  ok(/Both like/.test(await card(page, 'addr-over').innerText()), 'both votes still there after reload');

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

  // ── Sorting (fresh data, nobody has voted except the old Martice vote on LEG1) ──
  {
    const z = await fakePage(browser, { seed: seedTree(), voter: 'martice' });
    const p = z.page;
    ok(await p.inputValue('#hmSortSel') === 'match', 'default sort is Best match');
    ok((await tierIds(p, 1))[0] === 'addr-legacy-m', 'Best match: a liked place leads its tier');
    const check = async (v, f, desc, label) => {
      await p.selectOption('#hmSortSel', v);
      let good = true; const seen = [];
      for (const t of [1, 2, 3]) { const ids = nonGone(await tierIds(p, t)); seen.push(ids.join(',')); if (!sortedBy(ids, f, desc)) good = false; }
      ok(good, 'Sort ' + label + ' orders every tier (' + seen.join(' | ') + ')');
    };
    await check('miles', h => h.milesFromBW, false, 'Closest to BW');
    ok((await tierIds(p, 1)).join() === [SEED_ID, 'addr-legacy-m'].join(), 'Closest to BW puts 3.1 mi ahead of 6.0 mi');
    ok((await tierIds(p, 3)).slice(-1)[0] === 'addr-gone', 'gone listing still sorts last under Closest to BW');
    await check('total', monthly, false, 'Lowest total');
    await check('newest', h => Date.parse(h.firstSeen), true, 'Newest');
    await check('sqft', h => h.sqft, true, 'Most space');
    await p.selectOption('#hmSortSel', 'both');
    ok((await tierIds(p, 1))[0] === 'addr-legacy-m', 'Both like first: liked place first');
    await p.selectOption('#hmSortSel', 'miles');
    await p.reload(); await p.waitForSelector('#homesRoot .hm-card');
    ok(await p.inputValue('#hmSortSel') === 'miles' && await p.evaluate(() => localStorage.getItem('bw:homesSort')) === 'miles', 'sort choice remembered on this device after reload');

    // List view: one row per home, headers sort, choice remembered
    const nCards = await p.locator('section.hm-group .hm-card').count();
    await p.click('#hmFilters [data-hm="view"][data-v="list"]');
    ok(await p.locator('.hm-table').count() === 3 && await p.locator('section.hm-group .hm-card').count() === 0, 'List view swaps cards for one table per tier');
    ok(await p.locator('.hm-table tbody tr').count() === nCards, 'List view has one row per home (' + nCards + ')');
    const head = (await p.locator('section[data-tier="1"] .hm-table thead').innerText()).replace(/\s+/g, ' ');
    ok(/Total/i.test(head) && /Address/i.test(head) && /Miles/i.test(head) && /Bd \/ ba/i.test(head) && /Sq ft/i.test(head) && /Garage/i.test(head) && /Gym/i.test(head) && /Votes/i.test(head), 'list columns: total, address, miles, bd/ba, sq ft, garage, gym, votes');
    const r1 = (await p.locator('section[data-tier="1"] .hm-table tbody tr').first().innerText()).replace(/\s+/g, ' ');
    ok(/\$2,300/.test(r1) && /3\.1 mi/.test(r1) && /21230 40th Way S/.test(r1), 'list row shows total, address and miles: ' + r1);
    await p.locator('section[data-tier="1"] .hm-th[data-v="total"]').click();
    ok(await p.inputValue('#hmSortSel') === 'total', 'clicking the Total header sorts by lowest total');
    const rowIds = t => p.locator(`section[data-tier="${t}"] .hm-table tbody tr`).evaluateAll(els => els.map(e => e.dataset.row));
    ok(sortedBy(nonGone(await rowIds(2)), monthly, false), 'list rows follow the Total sort');
    await p.locator('section[data-tier="1"] .hm-th[data-v="miles"]').click();
    ok(await p.inputValue('#hmSortSel') === 'miles' && sortedBy(nonGone(await rowIds(3)), h => h.milesFromBW, false), 'clicking the Miles header sorts closest first');
    ok(await p.locator('section[data-tier="1"] th[aria-sort="ascending"] .hm-th[data-v="miles"]').count() === 1, 'sorted header announces aria-sort');
    await p.screenshot({ path: path.join(SHOTS, 'homes-list-view.png'), fullPage: true });
    await p.reload(); await p.waitForSelector('#homesRoot .hm-table');
    ok(await p.locator('.hm-table').count() === 3, 'List view remembered on this device after reload');
    await p.click('#hmFilters [data-hm="view"][data-v="cards"]');
    ok(await p.locator('section.hm-group .hm-card').count() === nCards, 'back to cards');
    ok((await writes(p)).length === 0, 'sorting, filtering and switching views write nothing');
    await z.ctx.close();
  }

  // ── Layout at 1280x720: homes above the fold, equal card heights per row, sticky bar, a11y ──
  {
    const L = await fakePage(browser, { seed: seedTree(), viewport: { width: 1280, height: 720 }, voter: 'martice' });
    const p = L.page;
    const first = await p.locator('section.hm-group .hm-card').first().boundingBox();
    const tot = await p.locator('section.hm-group .hm-card .hm-total').first().boundingBox();
    ok(first && first.y < 420 && tot && tot.y + tot.height < 720, 'first home and its total are above the fold at 1280x720 (card top ' + Math.round(first.y) + ')');
    const rows = await p.evaluate(() => [...document.querySelectorAll('#homesRoot .hm-grid')].map(g => {
      const by = {}; [...g.querySelectorAll('.hm-card')].forEach(c => { const r = c.getBoundingClientRect(); const k = Math.round(r.top); (by[k] = by[k] || []).push({ h: r.height, a: c.querySelector('.hm-actions').getBoundingClientRect().top, ph: c.querySelector('.hm-media').getBoundingClientRect().height }); });
      return Object.values(by); }).flat());
    const multi = rows.filter(r => r.length > 1);
    ok(multi.length > 0 && multi.every(r => r.every(x => Math.abs(x.h - r[0].h) < 1)), 'cards in the same row have equal heights (' + multi.length + ' multi-card rows)');
    ok(multi.every(r => r.every(x => Math.abs(x.a - r[0].a) < 1)), 'action rows line up across each row (pinned to the card bottom)');
    ok(rows.flat().every(x => Math.abs(x.ph - rows[0][0].ph) < 1), 'every card has the same photo-area height (photo or placeholder)');
    await p.evaluate(() => window.scrollTo(0, 900));
    await p.waitForTimeout(100);
    const bar = await p.locator('#hmFilters').boundingBox();
    ok(bar && Math.abs(bar.y) < 2, 'filter bar sticks to the top while scrolling (y ' + (bar && Math.round(bar.y)) + ')');
    const unnamed = await p.evaluate(() => [...document.querySelectorAll('#homesRoot button, #homesRoot a, #homesRoot select')].filter(b => !(b.getAttribute('aria-label') || b.textContent).trim()).map(b => b.outerHTML.slice(0, 80)));
    ok(unnamed.length === 0, 'every button, link and dropdown has an accessible name' + (unnamed.length ? ': ' + unnamed.join(' | ') : ''));
    ok(!/—/.test(await p.locator('#panel-homes').innerText()) && !/—/.test(await p.locator('#pageSub').innerText()), 'no em dashes in the Homes UI text');
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: path.join(SHOTS, 'homes-1280x720-top.png') });
    ok(L.errors.length === 0, 'no page errors at 1280x720' + (L.errors.length ? ': ' + L.errors.join(' | ') : ''));
    await L.ctx.close();
  }

  // Dark theme
  {
    const d = await fakePage(browser, { seed: seedTree(), theme: 'dark', voter: 'martice' });
    await d.page.screenshot({ path: path.join(SHOTS, 'homes-desktop-dark.png'), fullPage: true });
    ok(await d.page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'dark', 'dark theme renders');
    await d.ctx.close();
  }
  // Phone, 390 wide
  {
    const m = await fakePage(browser, { seed: seedTree(), viewport: { width: 390, height: 844 }, voter: 'chloe' });
    const sw = await m.page.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= 390, 'no horizontal scroll at 390px (scrollWidth ' + sw + ')');
    const r = await card(m.page, SEED_ID).boundingBox();
    ok(r && r.x >= 0 && r.x + r.width <= 390, 'card fits the phone width');
    const xs = await m.page.locator('section.hm-group .hm-card').evaluateAll(els => [...new Set(els.map(e => Math.round(e.getBoundingClientRect().left)))]);
    ok(xs.length === 1, 'single column of cards on phone');
    ok(/2 homes/.test(await m.page.locator('section[data-tier="1"] .hm-count').innerText()) && await m.page.locator('section[data-tier="1"] .hm-count').isVisible(), 'tier heading shows its count on phone');
    const over = await m.page.evaluate(() => [...document.querySelectorAll('#homesRoot *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > window.innerWidth + 0.5; }).map(e => e.className).slice(0, 5));
    ok(over.length === 0, 'nothing in the Homes panel spills past the screen' + (over.length ? ': ' + over.join(', ') : ''));
    const btn = await card(m.page, SEED_ID).locator('[data-hm="up"]').boundingBox();
    ok(btn && btn.height >= 36, 'thumb buttons are finger-sized on phone');
    const top = await m.page.locator('section.hm-group .hm-card').first().boundingBox();
    ok(top && top.y < 844, 'first home starts on the first phone screen (top ' + Math.round(top.y) + ')');
    ok(await m.page.locator('#hmFx').isHidden() && await m.page.locator('#hmSortSel').isVisible(), 'phone: extra filters fold into the Filters button, sort stays visible');
    await m.page.click('#hmFilters [data-hm="fx"]');
    ok(await m.page.locator('#hmGymSel').isVisible() && await m.page.locator('#hmDistSel').isVisible(), 'phone: Filters button opens the dropdowns');
    await m.page.click('#hmFilters [data-hm="fx"]');
    await m.page.screenshot({ path: path.join(SHOTS, 'homes-phone-390-top.png') });
    await m.page.screenshot({ path: path.join(SHOTS, 'homes-phone-390-full.png'), fullPage: true });
    await m.page.evaluate(() => window.scrollTo(0, 1600));
    await m.page.waitForTimeout(100);
    const bar = await m.page.locator('#hmFilters').boundingBox();
    ok(bar && Math.abs(bar.y) < 2, 'phone: filter bar sticks to the top while scrolling');
    await card(m.page, 'addr-apt-gym').locator('[data-hm="down"]').click();
    await card(m.page, 'addr-apt-gym').scrollIntoViewIfNeeded();
    await m.page.screenshot({ path: path.join(SHOTS, 'homes-phone-390-pass-panel.png') });
    await m.page.click('#hmFilters [data-hm="view"][data-v="list"]');
    const sw2 = await m.page.evaluate(() => document.documentElement.scrollWidth);
    ok(sw2 <= 390, 'phone list view: no page-level horizontal scroll (scrollWidth ' + sw2 + ')');
    await m.page.evaluate(() => window.scrollTo(0, 0));
    await m.page.screenshot({ path: path.join(SHOTS, 'homes-phone-390-list.png') });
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
    ok(r.json && r.json.martice && r.json.martice.vote === 'up' && !r.json.chloe && r.json.vote === undefined, "live: Martice's thumbs up landed in feedback/martice only");
    await card(page, SEED_ID).locator('[data-hm="down"]').click();
    await card(page, SEED_ID).locator('[data-hm="reason"][data-r="Stairs"]').click();
    await card(page, SEED_ID).locator('[data-hm="pass"]').click();
    await page.waitForTimeout(2500);
    r = await rest('GET', 'apartments_test/' + SEED_ID);
    ok(r.json && r.json.removed === false && r.json.feedback.martice.vote === 'down', 'live: one pass saved, listing kept');
    await page.click('#hmWho [data-v="chloe"]');
    await card(page, SEED_ID).locator('[data-hm="down"]').click();
    await card(page, SEED_ID).locator('[data-hm="pass"]').click();
    await page.waitForTimeout(2500);
    r = await rest('GET', 'apartments_test/' + SEED_ID);
    ok(r.json && r.json.removed === true && r.json.feedback.chloe.vote === 'down' && r.json.feedback.martice.vote === 'down', 'live: second pass (Chloe) removed it');
    await page.click('#hmRemoved .hm-removed-toggle');
    await page.locator(`#hmRemoved .hm-card[data-home="${SEED_ID}"] [data-hm="restore"]`).click();
    await page.waitForTimeout(2500);
    r = await rest('GET', 'apartments_test/' + SEED_ID);
    ok(r.json && r.json.removed === false && !r.json.feedback.chloe.vote && r.json.feedback.martice.vote === 'down', "live: restore landed and cleared only Chloe's pass");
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
