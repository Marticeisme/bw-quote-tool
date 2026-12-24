// Harness for the dashboard's Move tab: one in-memory database (in this Node process) that several
// browser contexts share, so two "phones" can edit at the same time. No request leaves the machine:
// everything except the local dev server is aborted, and any attempt to reach the real database is
// recorded in `net` so a suite can fail on it.
//
// The stand-in enforces the real write rules (scratch notes 12/03), because a more forgiving fake
// would hide real failures: writes are per child, need _secret, and apartments/<id> cannot be deleted.
import { BASE } from './_base.mjs';

export const SECRET = 'MorrisonFrink2026Secret';
const copy = v => v == null ? null : JSON.parse(JSON.stringify(v));
const clean = v => { // Firebase drops nulls and empty objects
  if (v == null || typeof v !== 'object') return v;
  const o = Array.isArray(v) ? v.slice() : {};
  if (!Array.isArray(v)) for (const k of Object.keys(v)) { const c = clean(v[k]); if (c != null) o[k] = c; }
  return o;
};

export function makeServer(seed = {}) {
  const srv = { db: copy(seed), log: [], pages: new Set(), refuse: false, net: [], latency: 40 };
  srv.write = async (who, op, path, val, expect) => {
    await new Promise(r => setTimeout(r, srv.latency));
    const parts = path.split('/').filter(Boolean), [root, id, ...rest] = parts;
    if (op === 'cas') { // the server half of a transaction: only lands if nothing changed meanwhile
      const cur = copy((srv.db[root] || {})[id]);
      if (JSON.stringify(cur) !== JSON.stringify(expect == null ? null : expect)) return { ok: false, retry: true, cur };
      op = 'set';
    }
    srv.log.push({ who, op, path, val: copy(val) });
    const deny = why => { srv.log[srv.log.length - 1].denied = why; return { ok: false }; };
    if (srv.refuse) return deny('test asked for a refusal');
    let next;
    if (root === 'dashboard' || root === 'apartments_meta') {
      if (parts.length !== 1) return deny('unexpected path');
      next = op === 'set' ? clean(val) : op === 'update' ? clean({ ...srv.db[root], ...val }) : null;
      if (!next || next._secret !== SECRET) return deny('_secret');
      srv.db[root] = next;
    } else if (root === 'apartments' || root === 'apartments_test') {
      if (!id || rest.length) return deny('writes must name exactly one child');
      const cur = (srv.db[root] || {})[id];
      next = op === 'set' ? clean(val) : op === 'update' ? clean({ ...cur, ...val }) : null;
      if (next == null ? root !== 'apartments_test' : next._secret !== SECRET) return deny('rule on ' + root + '/$id');
      srv.db[root] = srv.db[root] || {};
      if (next == null) delete srv.db[root][id]; else srv.db[root][id] = next;
    } else return deny('no rule for ' + root);
    await Promise.all([...srv.pages].map(p => p.evaluate(([p, v]) => window.__push(p, v), [parts.slice(0, id ? 2 : 1).join('/'), next]).catch(() => {})));
    return { ok: true };
  };
  return srv;
}

// Runs in the page before its own scripts. Mirrors the SDK where it matters: a local write shows at
// once, and is taken back if the server refuses it.
function clientStub({ tree }) {
  const T = tree, L = [];
  const get = p => p.split('/').reduce((n, k) => n == null ? null : n[k] == null ? null : n[k], T);
  const put = (p, v) => { const a = p.split('/'), k = a.pop(); let n = T; for (const x of a) n = n[x] = n[x] || {}; if (v == null) delete n[k]; else n[k] = v; };
  const strip = v => { if (v && typeof v === 'object' && !Array.isArray(v)) for (const k of Object.keys(v)) { if (v[k] == null) delete v[k]; else strip(v[k]); } return v; };
  const J = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const fire = l => {
    let v = J(get(l.path));
    if (v && (l.lo || l.hi)) { v = Object.fromEntries(Object.entries(v).filter(([k]) => (!l.lo || k >= l.lo) && (!l.hi || k <= l.hi))); if (!Object.keys(v).length) v = null; }
    window.__delivered = window.__delivered || {}; window.__delivered[l.path] = v && typeof v === 'object' ? Object.keys(v) : [];
    l.cb({ key: l.path.split('/').pop(), val: () => v });
  };
  const emit = p => L.filter(l => p === l.path || p.startsWith(l.path + '/')).forEach(fire);
  window.__push = (p, v) => { put(p, v); emit(p); };
  const ref = (path, q = {}) => ({
    orderByKey: () => ref(path, { ...q, byKey: true }),
    startAt: k => ref(path, { ...q, lo: k }), endAt: k => ref(path, { ...q, hi: k }),
    on: (ev, cb) => { if (ev !== 'value') throw new Error('stub: only value listeners'); const l = { path, cb, ...q }; L.push(l); setTimeout(() => fire(l), 30); return cb; },
    set: v => send('set', path, v), update: v => send('update', path, v), remove: () => send('remove', path, null), transaction: fn => transact(path, fn),
  });
  async function transact(path, fn) {
    let cur = J(get(path));
    for (;;) {
      const next = fn(J(cur));
      if (next === undefined) { put(path, cur); emit(path); return { committed: false }; }
      put(path, strip(J(next))); emit(path);
      const r = await window.__srvWrite('cas', path, J(next), cur);
      if (r.ok) return { committed: true };
      if (!r.retry) { put(path, cur); emit(path); throw new Error('PERMISSION_DENIED'); }
      cur = r.cur;
    }
  }
  async function send(op, path, val) {
    val = J(val);
    const before = J(get(path));
    put(path, op === 'set' ? strip(J(val)) : op === 'update' ? strip({ ...(before || {}), ...J(val) }) : null);
    emit(path);
    const r = await window.__srvWrite(op, path, val);
    if (!r.ok) { put(path, before); emit(path); throw new Error('PERMISSION_DENIED'); }
  }
  window.firebase = { initializeApp: () => ({}), database: () => ({ ref: p => ref(p) }) };
}

export async function openPhone(browser, srv, who, o = {}) {
  const ctx = await browser.newContext({
    viewport: { width: o.width || 375, height: o.height || 812 }, timezoneId: 'America/Los_Angeles', locale: 'en-US',
    deviceScaleFactor: o.scale || 1, hasTouch: !!o.touch, reducedMotion: 'reduce',
  });
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith(BASE) && r.request().method() === 'GET') return o.html && /dashboard\.html/.test(u) ? r.fulfill({ contentType: 'text/html', body: o.html }) : r.continue();
    srv.net.push(r.request().method() + ' ' + u); return r.abort();
  });
  if (ctx.routeWebSocket) await ctx.routeWebSocket(/.*/, ws => { srv.net.push('WS ' + ws.url()); ws.close(); });
  await ctx.exposeBinding('__srvWrite', (_s, op, path, val, expect) => srv.write(who, op, path, val, expect));
  await ctx.addInitScript(({ who, theme, voter }) => {
    localStorage.setItem('bw:dashMode', theme); if (voter) localStorage.setItem('bw:homesVoter', who);
  }, { who, theme: o.theme || 'light', voter: o.voter !== false && (who === 'martice' || who === 'chloe') });
  await ctx.addInitScript(clientStub, { tree: copy(srv.db) });
  if (o.now) await ctx.clock.setFixedTime(new Date(o.now));
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(BASE + 'dashboard.html' + (o.query || '') + (o.hash == null ? '#move' : o.hash));
  srv.pages.add(page);
  if (o.hash == null) await page.waitForFunction(() => { const b = document.getElementById('mvBody'); return b && !/Loading/.test(b.textContent); });
  return { ctx, page, errors, close: async () => { srv.pages.delete(page); await ctx.close(); } };
}

// Made-up data only.
export const listings = () => Object.fromEntries([1, 2, 3].map(n => ['addr-' + n + '-example-st-00000', {
  id: 'addr-' + n + '-example-st-00000', title: n + ' Example St', address: n + ' Example St', city: 'Sampletown', zip: '00000', rent: 2000 + n, status: n === 3 ? 'gone' : 'active', removed: n === 2,
  type: 'townhome', garage: 'attached', feedback: n === 1 ? { vote: 'up', by: 'martice', note: 'old shared slot', at: '2026-12-01T00:00:00.000Z' } : { chloe: { vote: 'down', at: '2026-12-05T00:00:00.000Z' } }, _secret: SECRET }]));
export const baseTree = move => ({
  dashboard: {
    cases: [{ id: 'c1', owner: 'martice', decedent: 'Test Family', status: 'In Progress', checklist: { Paperwork: [{ text: 'Contract signed', done: false }] }, createdAt: '2026-12-01T00:00:00.000Z' }],
    tasks: [{ id: 't1', text: 'Sample work task', dueDate: '2026-12-28', cat: 'Work', priority: 'High', done: false }],
    meals: { '2026-12-23': [{ type: 'Dinner', text: 'Soup' }] },
    events: [{ id: 'e1', title: 'Sample event', date: '2026-12-29', cat: 'Family' }],
    school: [{ id: 's1', title: 'Sample essay', type: 'Assignment', priority: 'Medium', due: '2027-01-08', done: false }],
    recipeLibrary: [{ id: 'r1', title: 'Chili' }], updatedAt: 1, _secret: SECRET,
  },
  apartments: { ...listings(), ...(move || {}) },
  apartments_meta: { lastRun: '2026-12-15T00:00:00.000Z', feedback: { liked: 1, reasonsUp: { 'Love it': 1 } }, _secret: SECRET },
});
