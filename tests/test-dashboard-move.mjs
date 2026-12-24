// Move tab (dashboard.html): calendar, checklist, to buy, to sell / donate, movers.
// Replaces test-dashboard-homes.mjs (the home search ended 12/2026 and its screens are gone).
// Everything runs against the in-memory database in _move-harness.mjs. Production Firebase is never
// contacted: all outside traffic is aborted, and the suite fails if anything even tried to reach it.
import { chromium } from 'playwright';
import { SECRET, makeServer, openPhone, baseTree } from './_move-harness.mjs';

let pass = 0, fail = 0;
const servers = [];
const NOW = '2026-12-23T17:30:00-08:00'; // already Dec 24 in UTC, so a UTC date would be caught
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const settle = p => p.waitForTimeout(180);
const sub = (p, k) => p.click(`#mvTabs [data-id="${k}"]`);
const row = (p, t) => p.locator('#mvBody .mv-row', { hasText: t });
const moves = srv => Object.entries(srv.db.apartments).filter(([k]) => k.startsWith('move_')).map(([id, v]) => ({ id, ...v }));
const byTitle = (srv, t) => moves(srv).find(m => m.title === t);
const text = (p, s) => p.locator(s).innerText();
const quick = async (p, title, o = {}) => {
  await p.focus('#mvAdd [name="title"]');
  for (const [k, v] of Object.entries(o)) { const c = p.locator(`#mvAdd [name="${k}"]`); if (k === 'owner' || k === 'cat') await c.selectOption(v); else await c.fill(v); }
  await p.fill('#mvAdd [name="title"]', title); await p.press('#mvAdd [name="title"]', 'Enter');
};
const T = (id, o) => ({ ['move_' + id.toLowerCase().replace(/\W+/g, '_')]: { kind: 'task', title: id, owner: 'both', cat: 'movers', prio: 'Medium', removed: true, created: 1, _secret: SECRET, ...o } });

async function section(name, fn) {
  const out = [], ok = (c, m) => { if (c) { pass++; out.push('  ok   ' + m); } else { fail++; out.push('  FAIL ' + m); } };
  const phones = [];
  const start = seed => { const s = makeServer(seed); servers.push(s); return s; };
  const phone = async (srv, who, o) => { const p = await openPhone(browser, srv, who, { now: NOW, ...o }); phones.push(p); return p; };
  try { await fn({ ok, start, phone }); } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  for (const p of phones) { ok(p.errors.length === 0, 'no page errors' + (p.errors.length ? ': ' + p.errors.join(' | ') : '')); await p.close(); }
  console.log(name + '\n' + out.join('\n'));
}

const browser = await chromium.launch();
await Promise.all([

section('Opening the tab', async ({ ok, start, phone }) => {
  const srv = start(baseTree()), before = JSON.stringify(srv.db);
  const { page } = await phone(srv, 'martice', { width: 1280 });
  ok((await text(page, '.nav-item[data-tab="move"] .nav-label')) === 'Move' && await page.locator('[data-tab="homes"]').count() === 0, 'nav says Move, Homes is gone');
  ok((await text(page, '#pageTitle')) === 'Move-In Hub', 'page title');
  for (const k of ['task', 'buy', 'sell', 'mover', 'cal']) await sub(page, k);
  await settle(page);
  ok(srv.log.length === 0 && JSON.stringify(srv.db) === before, 'opening and browsing all five lists writes nothing: old listings, votes and summary untouched');
  ok(same(await page.evaluate(() => window.__delivered.apartments), []), 'the page never even reads the old listings');
  ok((await text(page, '#navCount-move')) === '' && !/Example St/.test(await page.innerText('body')), 'old listings are not counted or shown');
  await page.evaluate(() => { location.hash = ''; switchTab('homes'); });
  ok(await page.locator('#panel-move.active').count() === 1, 'an old #homes link opens Move');
}),

section('Starter checklist', async ({ ok, start, phone }) => {
  const srv = start(baseTree());
  const [a, b] = [await phone(srv, 'martice'), await phone(srv, 'chloe')];
  for (const p of [a, b]) await sub(p.page, 'task');
  await Promise.all([a, b].map(p => p.page.click('[data-mv="starters"]')));
  await a.page.waitForTimeout(500);
  const list = moves(srv);
  ok(list.length === 16, 'both phones tapping Load at once still gives one list of 16 (got ' + list.length + ')');
  ok(await a.page.locator('#mvBody .mv-row').count() === 16 && await b.page.locator('#mvBody .mv-row').count() === 16, 'both phones show all 16');
  ok(await a.page.locator('[data-mv="starters"]').count() === 0, 'the Load button goes away once there are tasks');
  ok(list.every(t => t.due >= '2026-12-23' && t.due <= '2027-01-31' && t.kind === 'task'), 'every starter has a date on the calendar');
  ok(list.find(t => t.title === 'Move-In Day').due === '2027-01-23', 'Move-In Day is Jan 23');
  const want = [/movers/i, /move-out notice/i, /inspection/i, /electric/i, /water/i, /internet/i, /mail forwarding/i, /address/i, /pack/i, /deep clean/i, /unpack/i];
  ok(want.every(r => list.some(t => r.test(t.title))), 'covers every starter in the brief');
  ok((await text(a.page, '#navCount-move')) === '16', 'badge counts them, and shows on the phone rail');
  ok(await a.page.locator('#navCount-move').isVisible(), 'badge is visible at phone width');
}),

section('Checklist', async ({ ok, start, phone }) => {
  const srv = start(baseTree());
  const { page } = await phone(srv, 'chloe');
  await sub(page, 'task');
  ok(await page.inputValue('#mvAdd [name="owner"]') === 'chloe', 'new items default to whoever this phone belongs to');
  ok(await page.locator('#mvAdd [name="cat"]').isHidden(), 'phone: the extra boxes stay folded until the first tap');
  await page.click('#mvAdd [name="title"]');
  await page.selectOption('#mvAdd [name="cat"]', 'packing');
  await page.click('#mvAdd [name="title"]');
  for (let i = 1; i <= 10; i++) { await page.keyboard.type('Quick ' + i); await page.keyboard.press('Enter'); }
  await settle(page);
  ok(moves(srv).length === 10 && moves(srv).every(m => m.owner === 'chloe' && m.cat === 'packing'), 'ten tasks typed in a row with only the keyboard; owner and category stick');
  await quick(page, 'Dated one', { due: '2027-01-12', owner: 'both', cat: 'address' });
  await quick(page, '   '); await settle(page);
  ok(moves(srv).length === 11, 'a blank name adds nothing');
  // edit
  await row(page, 'Dated one').locator('.mv-main').click();
  srv.log.length = 0;
  await page.fill('#mvE_notes', 'Ask about "fees" & <b>dates</b>'); await page.fill('#mvE_cost', '$1,250.50'); await page.selectOption('#mvE_prio', 'High');
  await page.click('#mvForm [type="submit"]'); await settle(page);
  const d = byTitle(srv, 'Dated one');
  ok(d.cost === 1250.5 && d.prio === 'High' && d.notes === 'Ask about "fees" & <b>dates</b>', 'edit saves cost, priority and notes');
  ok(same(Object.keys(srv.log[0].val).sort(), ['_secret', 'cost', 'notes', 'prio']), 'an edit sends only the fields that changed');
  ok(/\$1,250\.50/.test(await row(page, 'Dated one').innerText()) && await page.locator('#mvBody b').count() === 0, 'cost shows; typed HTML stays text');
  await row(page, 'Dated one').locator('.mv-main').click(); await page.fill('#mvE_title', ''); await page.click('#mvForm [type="submit"]');
  ok(await page.locator('#moveModal.open').count() === 1, 'an empty name is refused');
  await page.fill('#mvE_title', 'Dated one'); await page.fill('#mvE_cost', 'lots'); await page.click('#mvForm [type="submit"]');
  ok(await page.locator('#moveModal.open').count() === 1 && /number/.test(await text(page, '#toast')), 'a price that is not a number is refused in plain words');
  await page.keyboard.press('Escape');
  // check off, undo
  await row(page, 'Quick 3').locator('.mv-check').click(); await settle(page);
  ok(byTitle(srv, 'Quick 3').done === true && await row(page, 'Quick 3').count() === 0, 'one tap checks it off and it leaves the Open list');
  await page.click('#mvUndo button'); await settle(page);
  ok(!byTitle(srv, 'Quick 3').done && await row(page, 'Quick 3').count() === 1, 'Undo brings it back');
  await row(page, 'Quick 3').locator('.mv-check').click(); await settle(page);
  // filters
  await page.click('#mvFilters [data-v="done"]');
  ok(await page.locator('#mvBody .mv-row').count() === 1 && await row(page, 'Quick 3').count() === 1, 'Done shows only the finished one');
  await row(page, 'Quick 3').locator('.mv-check').click(); await settle(page);
  ok(!byTitle(srv, 'Quick 3').done, 'tapping a done item opens it again');
  await page.click('#mvFilters [data-v="open"]');
  await page.click('#mvFilters [data-v="both"]'); ok(await page.locator('#mvBody .mv-row').count() === 1, 'owner filter: Both');
  await page.click('#mvFilters [data-v="martice"]'); ok(await page.locator('#mvBody .mv-row').count() === 0, 'owner filter: Martice (none)');
  await page.click('#mvFilters [data-v="chloe"]'); ok(await page.locator('#mvBody .mv-row').count() === 10, 'owner filter: Chloe');
  await page.selectOption('#mvFilters [data-mv-f="cat"]', 'cleaning'); ok(await page.locator('#mvBody .mv-row').count() === 0, 'category filter');
  await quick(page, 'Hidden by filter?', { owner: 'martice', cat: 'setup' }); await settle(page);
  ok(await row(page, 'Hidden by filter?').count() === 1, 'a new item is never hidden by the filter that was on');
  // calendar sync + delete
  await sub(page, 'cal');
  ok(await page.locator('.mv-cell[data-d="2027-01-12"] .mv-ev').count() === 1, 'a due date puts the task on the calendar');
  await sub(page, 'task');
  const others = JSON.stringify(moves(srv).filter(m => m.title !== 'Quick 5'));
  await row(page, 'Quick 5').locator('.mv-main').click(); await page.click('[data-mv="delete"]'); await settle(page);
  ok(await row(page, 'Quick 5').count() === 0 && JSON.stringify(moves(srv).filter(m => m.title !== 'Quick 5')) === others, 'delete removes that one item and nothing else');
  await page.click('#mvUndo button'); await settle(page);
  ok(await row(page, 'Quick 5').count() === 1 && byTitle(srv, 'Quick 5').cat === 'packing', 'delete can be undone, details intact');
}),

section('Calendar', async ({ ok, start, phone }) => {
  const srv = start(baseTree({ ...T('Early one', { due: '2026-12-10' }), ...T('Late one', { due: '2027-02-14', owner: 'chloe' }), ...T('Move-In Day', { due: '2027-01-23' }) }));
  const { page } = await phone(srv, 'martice');
  const days = await page.locator('button.mv-cell').evaluateAll(e => e.map(x => x.dataset.d));
  ok(days.length === 40 && days[0] === '2026-12-23' && days[39] === '2027-01-31', 'shows Dec 23 to Jan 31, 40 days');
  ok(await page.locator('.mv-week').nth(5).locator('.mv-cell').nth(6).getAttribute('data-d') === '2027-01-23', 'Jan 23 sits in the Saturday column');
  ok(same(await page.locator('.mv-cell.movein').evaluateAll(e => e.map(x => x.dataset.d)), ['2027-01-23']), 'only Jan 23 is marked as Move-In Day');
  ok(same(await page.locator('.mv-cell.today').evaluateAll(e => e.map(x => x.dataset.d)), ['2026-12-23']), 'today is Dec 23 at 5:30pm Pacific, not the UTC date');
  ok(await row(page, 'Early one').count() === 1 && await row(page, 'Late one').count() === 1, 'tasks dated outside these weeks are still listed below');
  await page.click('.mv-cell[data-d="2027-01-15"]');
  ok(/Fri, Jan 15/.test(await text(page, '#mvDayTitle')), 'tapping a day opens it');
  await page.selectOption('#mvDayAdd [name="owner"]', 'martice'); await page.fill('#mvDayAdd [name="title"]', 'Day task'); await page.press('#mvDayAdd [name="title"]', 'Enter'); await settle(page);
  ok(byTitle(srv, 'Day task').due === '2027-01-15' && await page.locator('#mvDayRows .mv-row').count() === 1, 'adding there uses that date and shows at once');
  await page.click('#mvDayRows .mv-main'); await page.fill('#mvE_due', '2027-01-16'); await page.click('#mvForm [type="submit"]'); await settle(page);
  ok(await page.locator('#mvDayRows .mv-row').count() === 0 && await page.locator('#moveDayModal.open').count() === 1, 'edited from the day: moved to the 16th, day still open');
  await page.click('#moveDayModal .mv-foot button');
  await page.click('.mv-cell[data-d="2027-01-16"]'); await page.click('#mvDayRows .mv-check'); await settle(page);
  ok(byTitle(srv, 'Day task').done === true, 'checked off from the day');
  await page.click('#moveDayModal .mv-foot button');
  ok(await page.locator('.mv-cell[data-d="2027-01-16"] .mv-ev.martice.done').count() === 1, "calendar mark uses the owner's color and shows done");
}),

section('To Buy', async ({ ok, start, phone }) => {
  const srv = start(baseTree({ move_bad: { kind: 'buy', title: 'Bad link', url: 'javascript:alert(1)', stage: 'nonsense', est: 'x', removed: true, _secret: SECRET } }));
  const { page } = await phone(srv, 'martice');
  await sub(page, 'buy');
  ok(await row(page, 'Bad link').locator('a').count() === 0, 'a link that is not http(s) never becomes a link');
  await quick(page, 'Shower curtain', { cat: 'bath', est: '25' });
  await quick(page, 'Couch', { cat: 'living', est: '$1,200' });
  await quick(page, 'Squat rack', { cat: 'garage', est: '400' }); await settle(page);
  ok((await text(page, '#mvLeft b')) === '$1,625' && (await text(page, '#mvSpent b')) === '$0', 'estimated remaining adds up');
  await row(page, 'Shower curtain').locator('.mv-main').click();
  await page.selectOption('#mvE_prio', 'day1'); await page.fill('#mvE_url', 'example.com/curtain'); await page.click('#mvForm [type="submit"]'); await settle(page);
  const a = row(page, 'Shower curtain').locator('a');
  ok(await a.getAttribute('href') === 'https://example.com/curtain' && /noopener/.test(await a.getAttribute('rel')), 'store link saved and opens safely');
  await row(page, 'Couch').locator('.mv-main').click(); await page.fill('#mvE_url', 'javascript:alert(1)'); await page.click('#mvForm [type="submit"]');
  ok(await page.locator('#moveModal.open').count() === 1, 'an unsafe link is refused'); await page.keyboard.press('Escape');
  await row(page, 'Couch').locator('.mv-stage').selectOption('ordered'); await settle(page);
  ok((await text(page, '#mvLeft b')) === '$425' && (await text(page, '#mvSpent b')) === '$1,200' && /1 at the estimate/.test(await text(page, '#mvSpent')), 'ordered: money moves to spent, marked as an estimate');
  await row(page, 'Couch').locator('.mv-price').click(); await page.waitForTimeout(40);
  ok(await page.evaluate(() => document.activeElement.id) === 'mvE_actual', 'Add price paid lands in the right box');
  await page.fill('#mvE_actual', '1099.99'); await page.click('#mvForm [type="submit"]'); await settle(page);
  ok((await text(page, '#mvSpent b')) === '$1,099.99' && !/estimate/.test(await text(page, '#mvSpent')), 'real price replaces the estimate');
  await row(page, 'Squat rack').locator('.mv-check').click(); await settle(page);
  ok(byTitle(srv, 'Squat rack').stage === 'got', 'one tap marks Got It');
  ok(/2/.test(await text(page, '#mvStatBuy .mv-stat-v')) === false && (await text(page, '#mvStatBuy .mv-stat-v')) === '3', 'header counts what is still to get');
  await page.selectOption('[data-mv-f="cat"]', 'bath'); ok(await page.locator('#mvBody .mv-row').count() === 1 && /Items shown only/.test(await text(page, '#mvLeft')), 'room filter, totals say they follow it');
  await page.selectOption('[data-mv-f="cat"]', 'all'); await page.selectOption('[data-mv-f="stage"]', 'got'); ok(await page.locator('#mvBody .mv-row').count() === 1, 'status filter');
  await page.selectOption('[data-mv-f="stage"]', 'all'); await page.selectOption('[data-mv-f="prio"]', 'day1'); ok(await page.locator('#mvBody .mv-row').count() === 1, 'priority filter');
}),

section('To Sell / Donate', async ({ ok, start, phone }) => {
  const srv = start(baseTree());
  const { page } = await phone(srv, 'chloe');
  await sub(page, 'sell');
  await quick(page, 'Old desk', { cat: 'sell', est: '80' }); await quick(page, 'Lamp', { cat: 'sell', est: '20' }); await quick(page, 'Books', { cat: 'donate' }); await settle(page);
  ok((await text(page, '#mvLeft b')) === '$100' && (await text(page, '#mvEarned b')) === '$0', 'potential cash');
  await row(page, 'Old desk').locator('.mv-main').click(); await page.selectOption('#mvE_site', 'OfferUp'); await page.fill('#mvE_url', 'https://example.com/desk'); await page.click('#mvForm [type="submit"]'); await settle(page);
  ok(/OfferUp/.test(await row(page, 'Old desk').innerText()) && await row(page, 'Old desk').locator('a').count() === 1, 'platform and listing link');
  for (const s of ['listed', 'pending', 'gone']) { await row(page, 'Old desk').locator('.mv-stage').selectOption(s); await settle(page); ok(byTitle(srv, 'Old desk').stage === s, 'status: ' + s); }
  ok((await text(page, '#mvEarned b')) === '$80' && /1 at asking price/.test(await text(page, '#mvEarned')), 'sold with no price typed counts at asking, and says so');
  await row(page, 'Old desk').locator('.mv-price').click(); await page.fill('#mvE_actual', '65'); await page.click('#mvForm [type="submit"]'); await settle(page);
  ok((await text(page, '#mvEarned b')) === '$65' && (await text(page, '#mvLeft b')) === '$20', 'earned uses the sold price');
  await row(page, 'Books').locator('.mv-check').click(); await settle(page);
  ok((await text(page, '#mvEarned b')) === '$65' && await row(page, 'Books').locator('.mv-price').count() === 0, 'a donation never asks for or adds money');
  await page.selectOption('[data-mv-f="cat"]', 'donate'); ok(await page.locator('#mvBody .mv-row').count() === 1, 'action filter');
  await page.selectOption('[data-mv-f="cat"]', 'all'); await page.selectOption('[data-mv-f="stage"]', 'list'); ok(await page.locator('#mvBody .mv-row').count() === 1, 'status filter');
}),

section('Movers: route and quote request', async ({ ok, start, phone }) => {
  const srv = start(baseTree());
  const m = await phone(srv, 'martice'), c = await phone(srv, 'chloe'), page = m.page;
  for (const p of [m, c]) await sub(p.page, 'mover');
  ok(/Sat, Jan 23, 2027/.test(await text(page, '.mv-route')) && srv.log.length === 0, 'route starts on Jan 23, 2027 with nothing saved');
  ok(/Apartment, floor, elevator, loading area/.test(await text(page, '.mv-route')), 'empty stops show generic hints');
  const stub = p => p.evaluate(() => { window.__clip = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__clip.push(t); return Promise.resolve(); } } }); });
  await stub(page); await page.click('[data-mv="copy"]');
  let t = await page.evaluate(() => window.__clip[0]);
  ok(/Move date: Saturday, January 23, 2027/.test(t) && !/Pickup|Stop #2|Drop-off|undefined|null/.test(t), 'copied text leaves out blank stops');
  ok(['Hourly rate', 'Minimum hours', 'Crew size', 'Truck, travel and extra-stop fees', 'COI', 'Total estimate'].every(x => t.includes(x)), 'it asks for everything needed back');
  await Promise.all([m, c].map(p => p.page.click('[data-mv="route"]')));
  ok(/no sign-in/.test(await text(page, '#mvFields')) && await page.locator('#moveModal [data-mv="delete"]').isHidden(), 'edit form says what is typed is not private; the route has no Delete');
  await page.fill('#mvE_from', 'Sampletown apartment'); await page.fill('#mvE_fromNotes', '9th floor\nFreight elevator');
  await c.page.fill('#mvE_mid', 'Example Storage'); await c.page.fill('#mvE_midNotes', 'Couch, 2 dressers');
  await Promise.all([m, c].map(p => p.page.click('#mvForm [type="submit"]'))); await settle(page);
  const r = srv.db.apartments.move_route;
  ok(r.from === 'Sampletown apartment' && r.mid === 'Example Storage' && r.date === '2027-01-23' && r.removed === true, 'both phones filling in the route for the first time at once: both kept, one record');
  await page.click('[data-mv="route"]'); await c.page.click('[data-mv="route"]'); await page.fill('#mvE_date', '2027-01-24'); await c.page.fill('#mvE_to', 'New place'); await page.click('#mvForm [type="submit"]'); await settle(page); await c.page.click('#mvForm [type="submit"]'); await settle(page);
  ok(srv.db.apartments.move_route.date === '2027-01-24' && srv.db.apartments.move_route.to === 'New place', "an edit does not put back the other phone's old date");
  await page.click('[data-mv="copy"]'); t = await page.evaluate(() => window.__clip[1]);
  ok(/Pickup #1: Sampletown apartment\nPickup #1 notes: 9th floor; Freight elevator\nStop #2, second pickup: Example Storage\nItems to pick up at stop #2: Couch, 2 dressers\nDrop-off #3: New place\n\nPlease/.test(t), 'filled stops are copied in order');
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); document.execCommand = c => { window.__exec = [c, document.activeElement.value]; return true; }; });
  await page.click('[data-mv="copy"]'); await settle(page);
  ok(same(await page.evaluate(() => window.__exec), ['copy', t]) && await page.locator('#mvCopyBox').count() === 0, 'clipboard blocked: the older copy method takes over');
  await page.evaluate(() => { document.execCommand = () => false; }); await page.click('[data-mv="copy"]'); await settle(page);
  ok(await page.inputValue('#mvCopyBox') === t && await page.evaluate(() => { const b = document.getElementById('mvCopyBox'); return b.selectionEnd - b.selectionStart === b.value.length; }), 'both blocked: the text appears, already selected, to copy by hand');
  const n = srv.log.length; await page.click('[data-mv="copy"]'); await settle(page);
  ok(srv.log.length === n && srv.net.every(u => /gstatic/.test(u)), 'copying sends nothing anywhere');
}),

section('Movers: compare', async ({ ok, start, phone }) => {
  const srv = start(baseTree());
  const m = await phone(srv, 'martice'), c = await phone(srv, 'chloe'), page = m.page, mover = t => page.locator('.mv-mover', { hasText: t });
  for (const p of [m, c]) await sub(p.page, 'mover');
  await settle(page);
  ok(srv.log.length === 0 && await page.locator('.mv-mover').count() === 7 && await c.page.locator('.mv-mover').count() === 7, 'all 7 starters show as soon as the tab opens, on both phones, and nothing is saved');
  ok(await page.locator('[data-mv="movers"]').count() === 0 && /places to call for a quote, not recommendations/.test(await text(page, '.mv-say')), 'no Load button; one line says what the starters are');
  const list = await page.evaluate(() => mvMovers().map(m => ({ ...m })));
  ok(list.every(x => /^\(\d{3}\) \d{3}-\d{4}$/.test(x.phone) && /^https:/.test(x.url) && /^HG-0\d{5} \(active 12\/23\/2026\)$/.test(x.license) && x.stage === 'call'), 'each has a phone, website and state permit, and starts at To Call');
  ok(list.every(x => ['rate', 'minhrs', 'travel', 'truck', 'stop', 'quote'].every(k => x[k] === null) && x.rating === '' && !x.vote_martice && !x.vote_chloe), 'no made-up prices, ratings or votes');
  ok(list.every(x => x.email ? /^[^@\s]+@[^@\s]+\.[a-z]+$/.test(x.email) : /^https:/.test(x.form)), 'each has an email or a quote form link');
  const lines = () => page.locator('.mv-contact.mail a span').evaluateAll(e => Math.max(...e.map(x => Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight)))));
  const at375 = await lines(); await page.setViewportSize({ width: 1360, height: 900 }); const at1360 = await lines(); await page.setViewportSize({ width: 375, height: 812 });
  ok(at375 <= 2 && at1360 <= 2, 'starter emails fit on two lines, phone and desktop (' + at375 + ', ' + at1360 + ')');
  const A = list[0].title, B = list[1].title, C = list[2].title;
  await Promise.all([page.click(`[data-id="${list[0].id}"][data-d="martice"]`), c.page.click(`[data-id="${list[0].id}"][data-d="chloe"]`)]); await settle(page);
  ok(moves(srv).length === 1 && moves(srv)[0].id === list[0].id && moves(srv)[0].vote_martice === true && moves(srv)[0].vote_chloe === true, 'both phones vote on the same unsaved starter at the same moment: one record, both votes kept');
  ok(moves(srv)[0].phone === list[0].phone && moves(srv)[0].kind === 'mover' && moves(srv)[0].removed === true, 'the first change saves the whole mover, not just the vote');
  ok(await page.locator('.mv-mover').count() === 7 && (await page.locator('.mv-mover .mv-title').first().innerText()) === A, 'the other six still show, and the saved one keeps its place');
  await page.click(`[data-id="${list[0].id}"][data-d="martice"]`); await settle(page);
  ok(moves(srv)[0].vote_martice === undefined && moves(srv)[0].vote_chloe === true, "taking a vote back leaves the other person's alone");
  const edit = async (t, o) => { await mover(t).locator('.mv-main').click(); for (const [k, v] of Object.entries(o)) { const e = page.locator('#mvE_' + k); if (['stage', 'coi'].includes(k)) await e.selectOption(v); else await e.fill(v); } await page.click('#mvForm [type="submit"]'); await settle(page); };
  await edit(A, { rate: '190', minhrs: '3', travel: '95', stop: '$50' });
  ok(/Minimum charge \$715, not a quote/.test(await mover(A).innerText()) && /No quote yet/.test(await mover(A).innerText()) && byTitle(srv, A).quote === undefined, 'rate x minimum + fees shows only as a minimum charge, never as a quote');
  ok(await page.locator('.t-low').count() === 0, 'no lowest-quote mark without real quotes');
  await edit(B, { quote: '1450', stage: 'quoted' });
  ok(await page.locator('.t-low').count() === 0, 'one quote alone is not called the lowest');
  await edit(C, { quote: '1,200.50', stage: 'quoted', coi: 'yes' });
  ok(await page.locator('.t-low').count() === 1 && await mover(C).locator('.t-low').count() === 1, 'lowest is marked among real quotes only (the $715 minimum does not count)');
  ok((await page.locator('.mv-mover .mv-title').first().innerText()) === C, 'real quotes sort low to high, on top');
  let said = ''; page.removeAllListeners('dialog'); page.on('dialog', d => { said = d.message(); return answer ? d.accept() : d.dismiss(); }); let answer = false;
  await mover(B).locator('.mv-stage').selectOption('booked'); await settle(page);
  ok(byTitle(srv, B).stage === 'booked' && said === '', 'first Booked needs no question');
  await mover(C).locator('.mv-stage').selectOption('booked'); await settle(page);
  ok(said.includes(B) && byTitle(srv, C).stage === 'quoted' && byTitle(srv, B).stage === 'booked' && await mover(C).locator('.mv-stage').inputValue() === 'quoted', 'a second Booked asks first; No changes nothing');
  answer = true; await mover(C).locator('.mv-stage').selectOption('booked'); await settle(page);
  ok(byTitle(srv, C).stage === 'booked' && byTitle(srv, B).stage === 'quoted', 'Yes switches, and the old one goes back to Quoted');
  await page.click('#mvUndo button'); await settle(page);
  ok(byTitle(srv, C).stage === 'quoted' && byTitle(srv, B).stage === 'booked', 'Undo puts both back');
  answer = false; said = ''; await mover(C).locator('.mv-main').click(); await page.selectOption('#mvE_stage', 'booked'); await page.click('#mvForm [type="submit"]');
  ok(said.includes(B) && await page.locator('#moveModal.open').count() === 1, 'the edit form asks the same question'); await page.keyboard.press('Escape');
  ok(moves(srv).length === 3, 'only the three that were changed are saved');
  await page.fill('#mvAdd [name="title"]', 'Our Own Find <b>LLC</b>'); await page.press('#mvAdd [name="title"]', 'Enter'); await page.waitForTimeout(60);
  ok(await page.locator('#moveModal.open').count() === 1 && await page.inputValue('#mvE_title') === 'Our Own Find <b>LLC</b>', 'adding your own mover goes straight to its details');
  await page.fill('#mvE_phone', '555 0100 22'); await page.fill('#mvE_url', 'javascript:alert(1)'); await page.click('#mvForm [type="submit"]');
  ok(await page.locator('#moveModal.open').count() === 1, 'an unsafe website is refused'); await page.fill('#mvE_url', ''); await page.fill('#mvE_minhrs', 'two'); await page.click('#mvForm [type="submit"]');
  ok(/Hours need to be a number/.test(await text(page, '#toast')), 'minimum hours must be a number'); await page.fill('#mvE_minhrs', '2.5'); await page.click('#mvForm [type="submit"]'); await settle(page);
  ok(await mover('Our Own Find').locator('a[href="tel:555010022"]').count() === 1 && /2\.5 hours/.test(await mover('Our Own Find').innerText()) && await page.locator('.mv-mover .mv-title b').count() === 0, 'saved, with a call link; typed HTML stays text');
  ok((await text(page, '#navCount-move')) === '', 'movers do not add to the count of things left to do');
}),

section('Movers: email', async ({ ok, start, phone }) => {
  // Two records shaped like the ones the live page saved on 12/23, before email existed.
  const live = (o) => ({ kind: 'mover', removed: true, created: 1798080000000, stage: 'call', license: 'HG-1 (active 12/23/2026)', _secret: SECRET, ...o });
  const srv = start(baseTree({
    move_mover_adams: live({ title: "Adam's Moving Service", phone: '(206) 251-1725', url: 'https://example.com', coi: 'yes', notes: 'Called, call back Monday' }),
    move_mover_hansen: live({ title: 'Hansen Bros. Moving & Storage', phone: '(206) 365-4454', url: 'https://example.com', notes: 'Asked about Saturday' }),
    move_mover_onthego: live({ title: 'On The Go Moving & Storage', email: '', notes: 'x' }),
    move_mover_easy: live({ title: 'Easy Company Moving', email: 'someone.else@example.com' }),
    move_c1: { kind: 'mover', title: 'Typed Badly', email: 'a@b.co?bcc=x@y.co"><img src=x>', removed: true, _secret: SECRET } }));
  const before = JSON.stringify(srv.db), m = await phone(srv, 'martice'), c = await phone(srv, 'chloe'), page = m.page, mover = (t, p = page) => p.locator('.mv-mover', { hasText: t });
  for (const p of [m, c]) await sub(p.page, 'mover');
  ok(await page.locator('.mv-mover').count() === 8, 'four saved starters, three unsaved ones and one of our own');
  ok(await mover("Adam's").locator('a[href="mailto:adamsmoving1@gmail.com"]').count() === 1 && /call back Monday/.test(await mover("Adam's").innerText()), 'a starter saved before today gets its email from the page, notes untouched');
  ok(await mover('Hansen').locator('a[href="https://www.hansenbros.com/free-quote/"]').count() === 1 && /Web form only/.test(await mover('Hansen').innerText()) && /Asked about Saturday/.test(await mover('Hansen').innerText()), 'one with only a web form gets the button and says so, notes untouched');
  ok(await mover('On The Go').locator('a[href^="mailto:"]').count() === 0, 'an email someone cleared stays cleared');
  ok(await mover('Easy Company').locator('a[href="mailto:someone.else@example.com"]').count() === 1, 'an email someone changed stays changed');
  ok(await mover('Typed Badly').locator('a').count() === 0 && await page.locator('.mv-mover img').count() === 0 && /a@b\.co\?bcc/.test(await mover('Typed Badly').innerText()), 'a bad email is plain text, never a link');
  ok(srv.log.length === 0 && JSON.stringify(srv.db) === before, 'showing all of that wrote nothing');
  await page.evaluate(() => { window.__clip = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__clip.push(t); return Promise.resolve(); } } }); });
  await mover("Adam's").locator('[data-mv="copymail"]').click();
  ok(same(await page.evaluate(() => window.__clip), ['adamsmoving1@gmail.com']) && /copied/i.test(await text(page, '#toast')), 'Copy copies just the address');
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); document.execCommand = () => false; });
  await mover("Adam's").locator('[data-mv="copymail"]').click(); await settle(page);
  ok(/Press and hold/.test(await text(page, '#toast')), 'if copying is blocked it says what to do instead');
  const save = async o => { for (const [k, v] of Object.entries(o)) await page.fill('#mvE_' + k, v); await page.click('#mvForm [type="submit"]'); await settle(page); };
  await mover("Adam's").locator('.mv-main').click();
  ok(await page.inputValue('#mvE_email') === 'adamsmoving1@gmail.com', 'the edit form shows the email'); await save({ rate: '180' });
  ok(srv.db.apartments.move_mover_adams.rate === 180 && srv.db.apartments.move_mover_adams.email === undefined && srv.db.apartments.move_mover_adams.notes === 'Called, call back Monday', 'editing something else saves only that');
  await mover("Adam's").locator('.mv-main').click(); await save({ email: '' });
  ok(srv.db.apartments.move_mover_adams.email === '' && await mover("Adam's", c.page).locator('a[href^="mailto:"]').count() === 0, 'clearing the email sticks on both phones');
  // An unsaved starter: clear one thing and change another in its very first save
  await mover('Gentle Giant').locator('.mv-main').click(); await save({ form: '', email: 'local@example.com', notes: '' });
  const g = srv.db.apartments.move_mover_gentlegiant;
  ok(g.email === 'local@example.com' && g.form === '' && g.notes === undefined && g.phone === '(206) 213-0426', 'first save of a starter keeps what was cleared, changed and left alone');
}),

section('Movers: deleting starters', async ({ ok, start, phone }) => {
  const srv = start(baseTree()), m = await phone(srv, 'martice'), c = await phone(srv, 'chloe'), page = m.page, n = p => p.locator('.mv-mover').count();
  for (const p of [m, c]) await sub(p.page, 'mover');
  const del = async (p, t) => { await p.locator('.mv-mover', { hasText: t }).locator('.mv-main').click(); await p.click('[data-mv="delete"]'); await settle(p); };
  await del(page, 'New Horizons');
  ok(await n(page) === 6 && await n(c.page) === 6 && srv.db.apartments.move_mover_newhorizons.deleted === true, 'deleting a starter nobody had saved takes it off both phones and leaves a marker');
  const d = await phone(srv, 'martice'); await sub(d.page, 'mover');
  ok(await n(d.page) === 6 && !/New Horizons/.test(await text(d.page, '#mvBody')), 'it is still gone after opening the page again');
  await page.click('#mvUndo button'); await settle(page);
  ok(await n(page) === 7 && await n(c.page) === 7 && !srv.db.apartments.move_mover_newhorizons.deleted, 'Undo brings it back on both phones');
  await page.click('[data-id="move_mover_easy"][data-d="martice"]'); await settle(page); await del(page, 'Easy Company');
  ok(await n(c.page) === 6 && srv.db.apartments.move_mover_easy.vote_martice === true, 'deleting a saved starter keeps its details for Undo');
  // Chloe's phone has not heard about a delete yet
  srv.pages.delete(c.page); await del(page, 'Hansen');
  await c.page.click('[data-id="move_mover_hansen"][data-d="chloe"]'); await settle(c.page);
  ok(srv.db.apartments.move_mover_hansen.deleted === true && !srv.db.apartments.move_mover_hansen.vote_chloe && /deleted on the other phone/.test(await text(c.page, '#toast')), 'a vote from a phone that is behind cannot bring a deleted starter back');
  ok((await text(page, '#navCount-move')) === '' && /^0/.test(await text(page, '#mvStatTask .mv-stat-v')), 'starters never change the badge or the numbers at the top');
}),

section('Two phones at once', async ({ ok, start, phone }) => {
  const srv = start(baseTree({ ...T('One', { due: '2027-01-05' }), ...T('Two', { due: '2027-01-06' }) }));
  const m = await phone(srv, 'martice'), c = await phone(srv, 'chloe');
  for (const p of [m, c]) await sub(p.page, 'task');
  await Promise.all([row(m.page, 'One').locator('.mv-check').click(), row(c.page, 'Two').locator('.mv-check').click()]); await settle(m.page);
  ok(srv.db.apartments.move_one.done && srv.db.apartments.move_two.done, 'different items checked at the same moment: both saved');
  ok(await m.page.locator('#mvBody .mv-row').count() === 0 && await c.page.locator('#mvBody .mv-row').count() === 0, 'both phones show both checks, no reload');
  await m.page.click('#mvUndo button'); await c.page.click('#mvUndo button'); await settle(m.page);
  for (const p of [m, c]) await row(p.page, 'One').locator('.mv-main').click();
  await m.page.fill('#mvE_notes', 'from Martice'); await c.page.fill('#mvE_cost', '300'); await c.page.selectOption('#mvE_owner', 'chloe');
  await Promise.all([m.page.click('#mvForm [type="submit"]'), c.page.click('#mvForm [type="submit"]')]); await settle(m.page);
  const o = srv.db.apartments.move_one;
  ok(o.notes === 'from Martice' && o.cost === 300 && o.owner === 'chloe', 'different fields of the SAME item, both forms open at once: both edits kept');
  await m.page.fill('#mvAdd [name="title"]', 'half typed'); await m.page.focus('#mvAdd [name="title"]');
  await quick(c.page, 'From Chloe'); await settle(m.page);
  ok(await row(m.page, 'From Chloe').count() === 1 && await m.page.inputValue('#mvAdd [name="title"]') === 'half typed' && await m.page.evaluate(() => document.activeElement.name) === 'title', "the other phone's change arrives without touching what is being typed");
  await row(m.page, 'Two').locator('.mv-main').click(); await row(c.page, 'Two').locator('.mv-main').click();
  await c.page.click('[data-mv="delete"]'); await settle(m.page);
  await m.page.fill('#mvE_notes', 'too late'); srv.log.length = 0; await m.page.click('#mvForm [type="submit"]'); await settle(m.page);
  ok(/deleted on the other phone/.test(await text(m.page, '#toast')) && srv.log.length === 0, 'saving something the other person just deleted says so and writes nothing');
  srv.refuse = true;
  await row(m.page, 'One').locator('.mv-check').click(); await settle(m.page);
  ok(await row(m.page, 'One').count() === 1 && /did not save/.test(await text(m.page, '#toast')), 'a refused save says so and the check comes back off');
  m.errors.length = 0;
}),

section('Countdown', async ({ ok, start, phone }) => {
  const srv = start(baseTree(T('Jan 22 job', { due: '2027-01-22' })));
  for (const [now, want] of [[NOW, '31 days to go'], ['2027-01-21T23:59:00-08:00', '2 days to go'], ['2027-01-22T00:01:00-08:00', '1 day to go'], ['2027-01-22T23:59:00-08:00', '1 day to go'],
    ['2027-01-23T00:01:00-08:00', 'Today is Move-In Day'], ['2027-01-23T23:59:00-08:00', 'Today is Move-In Day'], ['2027-01-24T00:01:00-08:00', '1 day since move-in'], ['2027-01-31T20:00:00-08:00', '8 days since move-in'], ['2027-03-20T12:00:00-07:00', '56 days since move-in']]) {
    const p = await phone(srv, 'martice', { now });
    const got = (await text(p.page, '#mvCount')).replace(/\s+/g, ' ');
    ok(got.startsWith(want), now.slice(0, 16) + ' -> ' + want + (got.startsWith(want) ? '' : ' (got ' + got + ')'));
    if (now.startsWith('2027-01-22T23')) {
      await p.ctx.clock.setFixedTime(new Date('2027-01-23T00:02:00-08:00')); await p.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      ok(/Today/.test(await text(p.page, '#mvCount')) && await row(p.page, 'Jan 22 job').locator('.late').count() === 1, 'a phone left open past midnight catches up when looked at again');
    }
  }
}),

section('Phone fit, light and dark', async ({ ok, start, phone }) => {
  const long = 'A really long item name that goes on and on with averyveryverylongunbrokenwordinthemiddleofit';
  const srv = start(baseTree({ move_route: { kind: 'route', date: '2027-01-23', from: long, fromNotes: long, removed: true, _secret: SECRET },
    move_m1: { kind: 'mover', title: long, phone: '(555) 555-0100', url: 'https://example.com', email: 'averyveryverylongmailboxname.withdots@averyveryverylongcompanyname-example.com', license: 'HG-000000 ' + long, crew: '3 movers + truck', rate: 1234.5, minhrs: 4, travel: 1000, truck: 200, stop: 300, quote: 12345.67, notes: long, removed: true, _secret: SECRET },
    move_m2: { kind: 'mover', title: 'Short', quote: 9000, stage: 'booked', removed: true, _secret: SECRET },
    ...T('a', { title: long, due: '2027-01-23', notes: long, cost: 12345.67, prio: 'High', cat: 'cleaning' }),
    move_b: { kind: 'buy', title: long, cat: 'garage', prio: 'nice', stage: 'ordered', est: 12000, url: 'https://example.com', removed: true, _secret: SECRET },
    move_c: { kind: 'sell', title: long, cat: 'sell', stage: 'gone', est: 9000, site: 'FB Marketplace', url: 'https://example.com', removed: true, _secret: SECRET } }));
  for (const theme of ['light', 'dark']) {
    const { page } = await phone(srv, 'martice', { theme });
    ok(await page.evaluate(() => document.documentElement.dataset.theme) === theme, theme + ' mode on');
    const small = (sel) => page.locator(sel).evaluateAll(els => els.filter(e => e.offsetParent && !e.closest('.sidebar')).map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute('aria-label') || e.textContent || e.name, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; }).filter(x => x[1] < 44 || x[2] < 44));
    for (const k of ['cal', 'task', 'buy', 'mover', 'sell']) {
      await sub(page, k); if (k !== 'cal') await page.focus('#mvAdd [name="title"]');
      const w = await page.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('#moveRoot *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > 375.5 || r.left < 63.5); }).map(e => e.className)]);
      ok(w[0] <= 375 && w.length === 1, theme + ' ' + k + ': nothing runs off a 375px screen' + (w.length > 1 || w[0] > 375 ? ' ' + JSON.stringify(w) : ''));
      const s = await small('#moveRoot button, #moveRoot select, #moveRoot a, #moveRoot input');
      ok(s.length === 0, theme + ' ' + k + ': every control is at least 44px' + (s.length ? ' ' + JSON.stringify(s.slice(0, 5)) : ''));
    }
    await page.locator('#mvBody .mv-main').first().click();
    const s = await small('#moveModal input, #moveModal select, #moveModal textarea, #moveModal .mv-foot button');
    ok(s.length === 0, theme + ' edit form: every control is at least 44px' + (s.length ? ' ' + JSON.stringify(s) : ''));
    ok(await page.locator('#moveModal .modal').evaluate(e => e.scrollWidth <= e.clientWidth), theme + ' edit form fits');
  }
}),

section('Other tabs still work', async ({ ok, start, phone }) => {
  const srv = start(baseTree(T('x', {})));
  const { page } = await phone(srv, 'martice', { width: 1280, hash: '' }); await settle(page);
  const go = t => page.click(`.nav-item[data-tab="${t}"]`);
  ok(/Test Family/.test(await text(page, '#panel-cases')), 'Cases list'); ok((await text(page, '#navCount-move')) === '1', 'Move badge shows from other tabs');
  await page.click('#caseTable .trow.body'); ok(/Contract signed/.test(await text(page, '#detailScreen')), 'case detail opens');
  await go('tasks'); ok(/Sample work task/.test(await text(page, '#panel-tasks')), 'Tasks list');
  await page.evaluate(() => toggleTask('t1')); await settle(page); ok(srv.db.dashboard.tasks[0].done === true, 'checking a work task saves to the dashboard record');
  await go('meals'); ok(/Soup/.test(await text(page, '#panel-meals')), 'Meals week');
  await go('calendar'); ok(/Sample event/.test(await text(page, '#panel-calendar')), 'Calendar list');
  await go('school'); ok(/Sample essay/.test(await text(page, '#panel-school')), 'School list');
  await go('move'); ok(await page.locator('#mvCal').isVisible(), 'and back to Move');
  ok(srv.db.dashboard.cases.length === 1 && srv.db.dashboard.events.length === 1, 'dashboard data intact');
}),

]);

{ // Across every section
  const ok = (c, m) => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
  console.log('Write safety, all sections');
  const w = servers.flatMap(s => s.log), mv = w.filter(l => !l.path.startsWith('dashboard')), fresh = JSON.stringify(baseTree());
  ok(mv.length > 0 && mv.every(l => /^apartments\/move_[a-z0-9_]+$/.test(l.path)), 'every Move write named exactly one move_ item (' + w.length + ' writes)');
  ok(mv.every(l => l.op !== 'remove' && l.val._secret === SECRET), 'never a remove, always with _secret');
  ok(mv.filter(l => l.op === 'set').every(l => l.val.removed === true), 'every new item carries removed:true, so old listing code and scripts skip it');
  ok(w.every(l => !l.denied || /refusal/.test(l.denied)), 'the database rules refused nothing');
  const base = JSON.parse(fresh);
  ok(servers.every(s => same(s.db.apartments_meta, base.apartments_meta) && Object.keys(base.apartments).every(k => same(s.db.apartments[k], base.apartments[k]))), 'old listings and their summary are identical at the end');
  const net = servers.flatMap(s => s.net), real = net.filter(n => /firebaseio\.com|firebasedatabase/.test(n));
  ok(real.length === 0, 'nothing tried to reach the real database' + (real.length ? ': ' + real.join(', ') : ''));
  ok(net.every(n => n.startsWith('GET ')), 'no outside request of any kind used a write method');
  // The ?aptNode test switch
  const srv = makeServer({}), p = await openPhone(browser, srv, 'martice', { query: '?aptNode=apartments_test' });
  await sub(p.page, 'task'); await quick(p.page, 'Test node item'); await settle(p.page);
  ok(srv.log.length === 1 && srv.log[0].path.startsWith('apartments_test/move_') && await p.page.locator('.mv-test').isVisible(), '?aptNode=apartments_test writes to the test node and says so');
  await p.close();
}
await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
