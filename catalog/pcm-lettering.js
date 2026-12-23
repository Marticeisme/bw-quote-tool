/* Design Your Lettering, the builder on pcm-lettering.html (Martice, 2026-10-27; its own page since 12/22). */
/* ---- Design Your Lettering ----------------------------------------------------------
   One state object drives three views: the line rows, the drawn marker (canvas, which is
   also what Download/Share/Print send) and the comparison grid. Every grid card's font loads
   only when the card nears the screen. */
(function () {
  var grid = document.getElementById('ltGrid');
  var dataEl = document.getElementById('ltData');
  if (!grid || !dataEl) return;
  var STYLES = JSON.parse(dataEl.textContent);
  var BY = {};
  STYLES.forEach(function (s) { BY[s.s] = s; });
  var ltCards = [].slice.call(grid.querySelectorAll('.lt-card'));
  var KEY = 'bwLettering.v1';

  /* The lines PCM's own proofs use. `rel` is the line's capital height as a share of the
     marker's height; `two` = one box per person on a companion. */
  var ROLES = {
    single: [
      { k: 'top', label: 'Top line', opt: true, ph: ['Forever in our hearts'], rel: 0.07 },
      { k: 'first', label: 'First and middle names', ph: ['Margaret Ann'], rel: 0.115 },
      { k: 'last', label: 'Last name', ph: ['Wilson'], rel: 0.165 },
      { k: 'dates', label: 'Dates', dates: true, rel: 0.08 },
      { k: 'bottom', label: 'Bottom line', opt: true, ph: ['Beloved Mother and Grandmother'], rel: 0.065 }
    ],
    companion: [
      { k: 'top', label: 'Top line', opt: true, ph: ['Loving parents'], rel: 0.078 },
      { k: 'family', label: 'Family name', ph: ['Wilson'], rel: 0.18 },
      { k: 'first', label: 'First names', two: true, ph: ['Robert J.', 'Margaret A.'], rel: 0.115 },
      { k: 'dates', label: 'Dates', two: true, dates: true, rel: 0.082 },
      { k: 'bottom', label: 'Under each name', opt: true, two: true, ph: ['Beloved Father', 'Beloved Mother'], rel: 0.07 },
      { k: 'middle', label: 'Center line', opt: true, ph: ['Married June 1, 1960'], rel: 0.072 }
    ]
  };
  var CASES = [['as', 'As typed'], ['upper', 'ALL CAPS'], ['small', 'Small Caps']];
  var FORMATS = [['full', 'June 21, 1938'], ['abbr', 'Jun. 21, 1938'], ['years', '1938 (years only)']];
  var ARRANGE = [['line', 'One line'], ['stack', 'Stacked'], ['labels', 'Born / Died']];
  /* Starting points read off PCM's proofs: capitals surname over roman dates, a script name,
     a plain modern face, capitals throughout, a blackletter surname. */
  var PRESETS = {
    classic:  { top: ['zapf-chancery', 'as'], first: ['palatino', 'as'], last: ['trajan', 'upper'], family: ['trajan', 'upper'], dates: ['palatino', 'as'], bottom: ['zapf-chancery', 'as'], middle: ['zapf-chancery', 'as'] },
    script:   { top: ['zapf-chancery', 'as'], first: ['park-avenue', 'as'], last: ['park-avenue', 'as'], family: ['park-avenue', 'as'], dates: ['garamond', 'as'], bottom: ['garamond', 'as'], middle: ['garamond', 'as'] },
    modern:   { top: ['optima', 'as'], first: ['optima', 'as'], last: ['franklin-gothic', 'upper'], family: ['franklin-gothic', 'upper'], dates: ['optima', 'as'], bottom: ['optima', 'as'], middle: ['optima', 'as'] },
    caps:     { top: ['monument', 'upper'], first: ['monument', 'upper'], last: ['monument', 'upper'], family: ['monument', 'upper'], dates: ['monument', 'upper'], bottom: ['monument', 'upper'], middle: ['monument', 'upper'] },
    oldworld: { top: ['monotype-corsiva', 'as'], first: ['garamond', 'as'], last: ['old-english', 'as'], family: ['old-english', 'as'], dates: ['garamond', 'as'], bottom: ['monotype-corsiva', 'as'], middle: ['monotype-corsiva', 'as'] }
  };
  function fresh() {
    var st = { v: 1, layout: 'single', stone: 'barrell-gray', engrave: 'cut-border', target: 'all', kind: '', fmt: 'full', arr: 'line', starred: [], roles: {},
      text: { first: 'Margaret Ann', last: 'Wilson', born: 'June 21, 1938', died: 'July 10, 2024', top: '', bottom: '',
              family: 'Wilson', first1: 'Robert J.', first2: 'Margaret A.', born1: '1936', died1: '2019',
              born2: '1938', died2: '', bottom1: '', bottom2: '', middle: '' } };
    applyPreset(st, 'classic');
    return st;
  }
  function applyPreset(st, name) {
    var p = PRESETS[name];
    Object.keys(p).forEach(function (k) { st.roles[k] = { s: p[k][0], c: p[k][1] }; });
    if (name === 'caps' || name === 'modern') st.fmt = 'abbr';
    else if (name === 'classic' || name === 'script' || name === 'oldworld') st.fmt = 'full';
  }
  var state = fresh();
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.v === 1 && saved.roles && saved.text) {
      Object.keys(saved).forEach(function (k) { state[k] = saved[k]; });
      Object.keys(state.roles).forEach(function (k) { if (!BY[state.roles[k].s]) state.roles[k].s = 'palatino'; });
    }
  } catch (e) {}
  /* Opened from a design ("Try this in Design Your Lettering"): start on that design's one-name
     or two-name layout. What was typed for either layout is kept. */
  if (window.bwPcmFrom && state.from !== window.bwPcmFrom.n) {
    state.from = window.bwPcmFrom.n;
    state.layout = window.bwPcmFrom.k === 1 ? 'single' : 'companion';
    persist();
  }
  if (state.target !== 'all' && !ROLES[state.layout].some(function (r) { return r.k === state.target; })) state.target = 'all';
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function roles() { return ROLES[state.layout]; }
  function roleOf(k) { return roles().filter(function (r) { return r.k === k; })[0]; }

  /* ---- dates: typed once, shown in the family's format -------------------------------- */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var ABBR = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  function monthIndex(w) {
    w = w.toLowerCase().replace(/\./g, '');
    for (var i = 0; i < 12; i++) if (MONTHS[i].toLowerCase().indexOf(w.slice(0, 3)) === 0 && w.length >= 3) return i;
    return -1;
  }
  function parseDate(s) {
    s = String(s || '').trim();
    if (!s) return null;
    var m;
    if ((m = s.match(/^(\d{4})$/))) return { y: +m[1] };
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return { y: +m[1], m: +m[2] - 1, d: +m[3] };
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/))) {
      var y = +m[3]; if (y < 100) y += (y > 30 ? 1900 : 2000);
      if (+m[1] >= 1 && +m[1] <= 12) return { y: y, m: +m[1] - 1, d: +m[2] };
    }
    if ((m = s.match(/^([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/)) && monthIndex(m[1]) >= 0) return { y: +m[3], m: monthIndex(m[1]), d: +m[2] };
    if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})$/)) && monthIndex(m[2]) >= 0) return { y: +m[3], m: monthIndex(m[2]), d: +m[1] };
    if ((m = s.match(/^([A-Za-z]+)\.?,?\s+(\d{4})$/)) && monthIndex(m[1]) >= 0) return { y: +m[2], m: monthIndex(m[1]) };
    return { raw: s };
  }
  function fmtDate(s) {
    var p = parseDate(s);
    if (!p) return '';
    if (p.raw) return p.raw;
    if (state.fmt === 'years' || p.m == null) return String(p.y);
    var mo = (state.fmt === 'abbr' ? ABBR : MONTHS)[p.m];
    return p.d ? mo + ' ' + p.d + ', ' + p.y : mo + ' ' + p.y;
  }
  /* A living person's date of death is left blank (pre-arrangement): one line ends on the
     dash, stacked keeps the empty line so the space is visibly there. */
  function dateLines(born, died) {
    var b = fmtDate(born), d = fmtDate(died);
    if (state.arr === 'stack') return [b, d];
    if (state.arr === 'labels') return [b ? 'Born ' + b : '', d ? 'Died ' + d : ''];
    if (b && d) return [b + ' – ' + d];
    return [b ? b + ' –' : d];
  }

  /* ---- case and text ------------------------------------------------------------------ */
  function cased(text, rk) {
    var r = state.roles[rk] || { s: 'palatino', c: 'as' }, s = BY[r.s];
    if (s && s.c === 'all') return String(text).toUpperCase();
    if (r.c === 'upper') return String(text).toUpperCase();
    return String(text);
  }
  function smallCaps(rk) {
    var r = state.roles[rk], s = r && BY[r.s];
    return !!(r && r.c === 'small' && s && !s.c);
  }

  /* ---- fonts -------------------------------------------------------------------------- */
  var ctx0 = document.createElement('canvas').getContext('2d');
  function fontStr(s, px) { return (s.i ? 'italic ' : '') + s.w + ' ' + px.toFixed(2) + 'px "' + s.ff + '"'; }
  var capCache = {};
  /* Sizes are set by CAPITAL height, not font size, so a small script and a big serif come
     out the same height. Measured once the face has loaded. */
  function capScale(s) {
    if (capCache[s.s]) return capCache[s.s];
    ctx0.font = fontStr(s, 100);
    var cap = ctx0.measureText('HIEB').actualBoundingBoxAscent || 70;
    var v = Math.max(0.8, Math.min(1.7, 70 / cap));
    if (document.fonts.check(fontStr(s, 30))) capCache[s.s] = v;
    return v;
  }
  function loadStyles(list) {
    return Promise.all(list.map(function (s) {
      return document.fonts.load(fontStr(s, 30), 'HIEBa1').catch(function () {});
    }));
  }

  /* ---- granite and engraving ------------------------------------------------------------
     The four stones are PCM's own swatch photographs (pcm-granite-images/), laid as mirrored
     tiles about 6 inches across so the grain is the right size on a 24-inch marker. How each
     engraving looks follows PCM's Engraving Styles pages (2020 book pp 98-99) and PCM's
     glossary ("Frosted Panel: surface created by removing polish to produce a contrasting
     surface"): taking the polish off LIGHTENS granite, so frosted panels and frosted letters
     read lighter than the polished stone; cut letters on light granite are filled black (the
     book's Barrell Gray example), on dark granite they read frosted; raised polish letters
     keep the stone's own polished face; gold leaf is gold. `frost` is the panel color, `cut`
     the color of a frosted cut letter, `line` a frosted outline; all are approximations. */
  var STONES = {
    'barrell-gray':   { n: 'Barrell Gray',   light: true,  avg: '#b7b8b7', frost: '#e2e2df', cut: '#18191b', line: '#18191b' },
    'absolute-black': { n: 'Absolute Black', light: false, avg: '#131211', frost: '#a9a9a6', cut: '#cfcecb', line: '#d9d8d4' },
    'bahama-blue':    { n: 'Bahama Blue',    light: false, avg: '#454553', frost: '#b5b6c1', cut: '#d3d4dc', line: '#dcdde4' },
    'sentinel-red':   { n: 'Sentinel Red',   light: false, avg: '#754131', frost: '#d3b0a3', cut: '#efdcd3', line: '#f1e1d9' }
  };
  var OLD_STONE = { black: 'absolute-black', gray: 'barrell-gray', red: 'sentinel-red', brown: 'sentinel-red' };
  var LITHO = '#18191b';
  var ENGRAVE = {
    'cut-border': { panel: 0, border: 1, bc: 'cut', letters: 'cut',
      say: 'Letters cut into the polished stone, with one line around the inscription. On gray granite the cut letters are filled black so they read; on dark granite they show frosted.' },
    'cut-panel': { panel: 1, border: 1, bc: 'litho', letters: 'litho',
      say: 'The polish is taken off a panel behind the words, leaving it frosted and lighter. The panel is outlined, and the letters are cut in and filled black.' },
    'polish-outline-double': { panel: 0, border: 2, bc: 'line', letters: 'polish-outline',
      say: 'The letters stay polished and are traced with a thin outline, inside two thin border lines. Elegant, but quieter than a filled letter.' },
    'polish-outline-panel': { panel: 1, border: 1, bc: 'litho', letters: 'polish-dark',
      say: 'Polished letters with a dark outline, standing out on a frosted panel.' },
    'polish-panel': { panel: 1, border: 0, letters: 'polish',
      say: 'The panel around the letters is frosted away, so the letters stay polished and show the stone’s own color. No border.' },
    'cut-polish-outline': { panel: 1, border: 1, bc: 'polish', letters: 'frost-polish',
      say: 'Frosted letters edged with a thin band of polished stone, on a frosted panel with a polished border.' },
    'frost-outline': { panel: 0, border: 2, bc: 'litho', letters: 'frost-dark',
      say: 'Frosted letters with a dark outline, inside a double border, right on the polished stone.' },
    'gold': { panel: 0, border: 0, letters: 'gold',
      say: 'Letters cut in and finished in gold leaf. PCM shows it on black granite, where it reads best.' }
  };
  function stone() { return STONES[state.stone] || STONES['barrell-gray']; }
  function engraving() { return ENGRAVE[state.engrave] || ENGRAVE['cut-border']; }
  var IMG = {};
  function stoneImg(k) {
    if (!IMG[k]) {
      IMG[k] = new Image();
      IMG[k].src = 'pcm-granite-images/' + k + '.webp';
      IMG[k]._ready = (IMG[k].decode ? IMG[k].decode() : Promise.resolve()).catch(function () {});
    }
    return IMG[k];
  }
  var tileCache = {};
  function stonePattern(c, W) {
    var img = stoneImg(state.stone), s = Math.max(48, Math.round(W / 4)), key = state.stone + '@' + s;
    if (!img.complete || !img.naturalWidth) return null;
    if (!tileCache[key]) {
      var t = document.createElement('canvas'); t.width = t.height = 2 * s;
      var x = t.getContext('2d');
      [[0, 0, 1, 1], [2, 0, -1, 1], [0, 2, 1, -1], [2, 2, -1, -1]].forEach(function (m) {
        x.save(); x.translate(m[0] * s, m[1] * s); x.scale(m[2], m[3]); x.drawImage(img, 0, 0, s, s); x.restore();
      });
      tileCache[key] = t;
    }
    return c.createPattern(tileCache[key], 'repeat');
  }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  var curPat = null;
  function drawStone(c, W, H) {
    var st = stone();
    c.beginPath(); c.rect(0, 0, W, H); c.clip();   // nothing drawn spills off the stone
    c.fillStyle = curPat || st.avg;
    c.fillRect(0, 0, W, H);
    var g = c.createLinearGradient(0, 0, W, H);      // the sheen of a polished face
    g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.10)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = Math.max(1, W / 500);
    c.strokeRect(0, 0, W, H);
  }
  function drawPanel(c, R, W) {
    var st = stone();
    c.fillStyle = st.frost;
    c.fillRect(R.x, R.y, R.w, R.h);
    var r = rng(98), n = Math.round(R.w * R.h / 90);   // the fine grain of a sandblasted face
    for (var i = 0; i < n; i++) {
      c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.07)';
      var s = Math.max(1, W / 1400);
      c.fillRect(R.x + r() * R.w, R.y + r() * R.h, s, s);
    }
  }
  function drawBorder(c, R, W, e) {
    if (!e.border) return;
    var st = stone(), lw = Math.max(1, W * 0.0035), col;
    if (e.bc === 'polish') col = curPat || st.avg;
    else if (e.bc === 'line') col = st.light ? LITHO : st.line;
    else if (e.bc === 'cut') col = st.light ? LITHO : st.cut;
    else col = e.panel || st.light ? LITHO : st.line;   // 'litho': dark on a light face, light on dark stone
    c.strokeStyle = col;
    c.lineWidth = e.bc === 'polish' ? lw * 2.4 : lw;
    var ins = e.bc === 'polish' ? lw * 3 : 0;
    c.strokeRect(R.x + ins, R.y + ins, R.w - 2 * ins, R.h - 2 * ins);
    if (e.border === 2) { var gap = W * 0.009; c.strokeRect(R.x + gap, R.y + gap, R.w - 2 * gap, R.h - 2 * gap); }
  }
  /* How the letters are drawn for this stone and engraving: a fill, an outline on top, an
     outline underneath (a band of polished stone), and a cut shadow. */
  function look() {
    var st = stone();
    switch (engraving().letters) {
      case 'cut': return st.light ? { fill: LITHO, shadow: 'rgba(255,255,255,.4)' } : { fill: st.cut, shadow: 'rgba(0,0,0,.6)' };
      case 'litho': return { fill: LITHO, shadow: 'rgba(255,255,255,.45)' };
      case 'polish-outline': return { stroke: st.light ? LITHO : st.line, strokeW: 0.045 };
      /* Outlines on a FILLED letter go underneath (half of the line shows, outside the
         letter): drawn on top, a dark line eats a thin serif's whole face. */
      case 'polish-dark': return { under: LITHO, underW: 0.08, fill: curPat || st.avg };
      case 'polish': return { fill: curPat || st.avg, stroke: 'rgba(0,0,0,.35)', strokeW: 0.012 };
      case 'frost-polish': return { under: curPat || st.avg, underW: 0.13, fill: '#f6f5f2' };
      case 'frost-dark': return { under: LITHO, underW: 0.09, fill: st.light ? '#f6f6f3' : st.cut };
      case 'gold': return { fill: 'gold', shadow: 'rgba(0,0,0,.55)' };
    }
    return { fill: LITHO };
  }
  function goldFill(c, base, px) {
    var g = c.createLinearGradient(0, base - px * 0.8, 0, base + px * 0.1);
    g.addColorStop(0, '#f8e08f'); g.addColorStop(0.45, '#d8a945'); g.addColorStop(0.75, '#b98a2e'); g.addColorStop(1, '#efcd70');
    return g;
  }
  /* A line as runs, so Small Caps can be drawn (canvas has no small caps of its own). */
  function runs(text, small) {
    if (!small) return [{ t: text, k: 1 }];
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], low = ch !== ch.toUpperCase();
      var k = low ? 0.78 : 1, t = low ? ch.toUpperCase() : ch;
      if (out.length && out[out.length - 1].k === k) out[out.length - 1].t += t; else out.push({ t: t, k: k });
    }
    return out;
  }
  function measure(c, s, px, rs) {
    var w = 0;
    rs.forEach(function (r) { c.font = fontStr(s, px * r.k); w += c.measureText(r.t).width; });
    return w;
  }
  function drawLine(c, ln, cx, base, lk) {
    var w = measure(c, ln.s, ln.px, ln.rs), x = cx - w / 2;
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.lineJoin = 'round';
    ln.rs.forEach(function (r) {
      var px = ln.px * r.k, off = Math.max(0.6, px / 34);
      c.font = fontStr(ln.s, px);
      if (lk.shadow) { c.fillStyle = lk.shadow; c.fillText(r.t, x + off, base + off); }
      if (lk.under) { c.strokeStyle = lk.under; c.lineWidth = px * lk.underW; c.strokeText(r.t, x, base); }
      if (lk.fill) { c.fillStyle = lk.fill === 'gold' ? goldFill(c, base, px) : lk.fill; c.fillText(r.t, x, base); }
      if (lk.stroke) { c.strokeStyle = lk.stroke; c.lineWidth = Math.max(0.8, px * lk.strokeW); c.strokeText(r.t, x, base); }
      x += c.measureText(r.t).width;
    });
  }
  /* Build one line: its style, size from the role, shrunk to its width. */
  function mkLine(c, rk, text, rel, H, maxW) {
    var r = state.roles[rk], s = BY[r.s] || BY.palatino;
    text = cased(text, rk);
    var px = rel * H * capScale(s) * 1.45;
    var rs = runs(text, smallCaps(rk));
    var w = measure(c, s, px, rs);
    if (w > maxW && w > 0) px *= maxW / w;
    return { s: s, px: px, rs: rs, text: text };
  }
  /* Stack lines into a block: each advances by its own size plus a little air. */
  function blockH(lines) { return lines.reduce(function (h, l) { return h + (l ? l.px * 1.22 : 0); }, 0); }
  function drawBlock(c, lines, cx, top, lk) {
    var y = top;
    lines.forEach(function (l) {
      if (!l) return;
      y += l.px * 0.98;
      if (l.text) drawLine(c, l, cx, y, lk);
      y += l.px * 0.24;
    });
  }
  function layoutLines(c, H, k, maxW) {
    var T = state.text, R = roles(), rel = {}, out;
    R.forEach(function (r) { rel[r.k] = r.rel * k; });
    function line(rk, text, mw, relOverride) {
      return mkLine(c, rk, text, relOverride || rel[rk], H, mw);
    }
    if (state.layout === 'single') {
      var L = [];
      if (T.top) L.push(line('top', T.top, maxW));
      if (T.first) L.push(line('first', T.first, maxW));
      if (T.last) L.push(line('last', T.last, maxW));
      var dl = dateLines(T.born, T.died);
      dl.forEach(function (d) { L.push(line('dates', d, maxW, dl.length > 1 ? rel.dates * 0.9 : rel.dates)); });
      if (T.bottom) L.push(line('bottom', T.bottom, maxW));
      out = { center: L };
    } else {
      var col = maxW * 0.46, head = [], cols = [[], []], foot = [];
      if (T.top) head.push(line('top', T.top, maxW));
      if (T.family) head.push(line('family', T.family, maxW));
      [1, 2].forEach(function (p, i) {
        if (T['first' + p]) cols[i].push(line('first', T['first' + p], col));
        dateLines(T['born' + p], T['died' + p]).forEach(function (d, j, all) {
          cols[i].push(line('dates', d, col, all.length > 1 ? rel.dates * 0.9 : rel.dates));
        });
        if (T['bottom' + p]) cols[i].push(line('bottom', T['bottom' + p], col));
      });
      if (T.middle) foot.push(line('middle', T.middle, maxW));
      out = { head: head, cols: cols, foot: foot };
    }
    return out;
  }
  function render(c, W, H) {
    c.save();
    curPat = stonePattern(c, W);
    drawStone(c, W, H);
    var e = engraving(), framed = !!(e.panel || e.border), k = 1, L, total;
    /* The panel or border sits inside the polished margin; the inscription sits inside that. */
    var R = state.layout === 'single' ? { x: W * 0.07, y: H * 0.12, w: W * 0.86, h: H * 0.76 }
                                      : { x: W * 0.055, y: H * 0.13, w: W * 0.89, h: H * 0.74 };
    if (e.panel) drawPanel(c, R, W);
    drawBorder(c, R, W, e);
    var budget = framed ? R.h * 0.82 : H * 0.8, maxW = framed ? R.w * 0.88 : W * 0.84;
    /* Shrink everything together until the whole inscription fits. */
    for (var tries = 0; tries < 12; tries++) {
      L = layoutLines(c, H, k, maxW);
      total = state.layout === 'single' ? blockH(L.center)
        : blockH(L.head) + Math.max(blockH(L.cols[0]), blockH(L.cols[1])) + blockH(L.foot) + H * 0.04;
      if (total <= budget) break;
      k *= budget / total * 0.98;
    }
    var lk = look();
    var top = framed ? R.y + (R.h - total) / 2 : (H - total) / 2;
    if (state.layout === 'single') {
      drawBlock(c, L.center, W / 2, top, lk);
    } else {
      var lx = framed ? R.x + R.w * 0.26 : W * 0.28, rx = framed ? R.x + R.w * 0.74 : W * 0.72;
      drawBlock(c, L.head, W / 2, top, lk);
      var y2 = top + blockH(L.head) + H * 0.02, colH = Math.max(blockH(L.cols[0]), blockH(L.cols[1]));
      drawBlock(c, L.cols[0], lx, y2 + (colH - blockH(L.cols[0])) / 2, lk);
      drawBlock(c, L.cols[1], rx, y2 + (colH - blockH(L.cols[1])) / 2, lk);
      drawBlock(c, L.foot, W / 2, y2 + colH + H * 0.02, lk);
    }
    c.restore();
  }
  /* The grid's swatches mirror the drawing as closely as CSS can: the stone photo (or the
     frosted panel color), and the letters in the engraving's color for that stone. */
  function cardLook() {
    /* A card is far smaller than the marker, so busy granite (Barrell Gray's speckle) is
       washed toward its own average color behind the letters: a light veil over light
       stone, a dark one over dark stone. Thin black letters stay readable either way. */
    var st = stone(), e = engraving(), veil = st.light ? 'rgba(232,233,231,.55)' : 'rgba(0,0,0,.25)', v = {
      bg: e.panel ? st.frost : 'linear-gradient(' + veil + ',' + veil + "),url('" + new URL('pcm-granite-images/' + state.stone + '.webp', location.href).href + "')",
      ink: LITHO, sw: '0px', stroke: 'transparent', shadow: 'none' };
    switch (e.letters) {
      case 'cut': v.ink = st.light ? LITHO : st.cut; break;
      case 'litho': v.ink = LITHO; break;
      case 'polish-outline': v.ink = 'transparent'; v.sw = '1px'; v.stroke = st.light ? LITHO : st.line; break;
      case 'polish-dark': v.ink = st.avg; v.sw = '1px'; v.stroke = LITHO; break;
      case 'polish': v.ink = st.avg; break;
      case 'frost-polish': v.ink = '#f6f5f2'; v.sw = '3px'; v.stroke = st.avg; break;
      case 'frost-dark': v.ink = st.light ? '#f6f6f3' : st.cut; v.sw = '1px'; v.stroke = LITHO; break;
      case 'gold': v.ink = '#d8a945'; v.shadow = '1px 1px 0 rgba(0,0,0,.5)'; break;
    }
    var g = grid.style;
    g.setProperty('--lt-bg', v.bg); g.setProperty('--lt-ink', v.ink); g.setProperty('--lt-stroke-w', v.sw);
    g.setProperty('--lt-stroke', v.stroke); g.setProperty('--lt-shadow', v.shadow);
  }
  function engraveSay() {
    var e = engraving(), st = stone(), note = '';
    if (state.engrave === 'gold' && st.light) note = 'Gold leaf is hard to read on light granite. PCM shows it on black.';
    if (state.engrave === 'polish-outline-double' && st.light) note = 'On light granite a polished outline is subtle; PCM shows this style on dark granite.';
    document.getElementById('ltEngraveSay').innerHTML = e.say.replace(/&/g, '&amp;').replace(/</g, '&lt;') + (note ? '<em>' + note + '</em>' : '');
  }
  var RATIO = { single: 12 / 24, companion: 14 / 44 };   // 24x12 and 44x14 flat markers
  var canvas = document.getElementById('ltCanvas');
  var pending = false;
  function usedStyles() {
    var seen = {}, out = [];
    roles().forEach(function (r) { var s = BY[(state.roles[r.k] || {}).s]; if (s && !seen[s.s]) { seen[s.s] = 1; out.push(s); } });
    return out;
  }
  function ready() { return Promise.all([loadStyles(usedStyles()), stoneImg(state.stone)._ready]); }
  function paint() {
    if (pending) return;
    pending = true;
    ready().then(function () {
      pending = false;
      var cssW = canvas.clientWidth || 600, dpr = Math.min(2, window.devicePixelRatio || 1);
      var W = Math.round(cssW * dpr), H = Math.round(W * RATIO[state.layout]);
      canvas.width = W; canvas.height = H;
      render(canvas.getContext('2d'), W, H);
      canvas.dataset.painted = String(Date.now());
    });
  }

  /* ---- the picture families keep: the marker plus a key to every line ------------------ */
  var CASE_LABEL = { as: 'as typed', upper: 'all capitals', small: 'small capitals' };
  function keyRows() {
    var T = state.text, out = [
      { label: 'Granite', style: stone().n, detail: 'PCM granite', match: '' },
      { label: 'Engraving', style: document.querySelector('#ltEngrave option[value="' + state.engrave + '"]').textContent, detail: '', match: '' }
    ];
    roles().forEach(function (r) {
      var has = r.dates ? true : r.two ? (T[r.k + '1'] || T[r.k + '2']) : T[r.k];
      if (!has) return;
      var ro = state.roles[r.k], s = BY[ro.s];
      var cs = s.c === 'all' ? 'capitals only' : s.c === 'small' ? 'capitals and small capitals' : CASE_LABEL[ro.c];
      var extra = r.dates ? ', ' + FORMATS.filter(function (f) { return f[0] === state.fmt; })[0][1].replace(' (years only)', '') +
        ' style, ' + ARRANGE.filter(function (a) { return a[0] === state.arr; })[0][1].toLowerCase() : '';
      out.push({ label: r.label, style: s.n, detail: cs + extra, match: { same: 'same font', close: 'very close look-alike', similar: 'similar style' }[s.m] });
    });
    return out;
  }
  function picture() {
    return ready().then(function () {
      return document.fonts.load("600 20px 'Source Sans 3'").catch(function () {});
    }).then(function () {
      var W = 2400, MH = Math.round(W * RATIO[state.layout]), rows = keyRows();
      var pad = 90, rowH = 64, keyH = 150 + rows.length * rowH + 150;
      var cv = document.createElement('canvas');
      cv.width = W; cv.height = pad + MH + keyH;
      var c = cv.getContext('2d');
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height);
      c.save(); c.translate(pad, pad);
      var mw = W - 2 * pad, mh = Math.round(mw * RATIO[state.layout]);
      render(c, mw, mh);
      c.restore();
      var y = pad + mh + 90;
      c.fillStyle = '#2a4556'; c.font = "600 46px 'Cormorant Garamond', serif";
      c.fillText('My marker lettering', pad, y);
      y += 30;
      rows.forEach(function (r) {
        y += rowH;
        c.fillStyle = '#5f6b75'; c.font = "700 26px 'Source Sans 3', sans-serif";
        c.fillText(r.label.toUpperCase(), pad, y);
        var room = W - pad * 2 - 520, fs = 36;
        c.fillStyle = '#24313b'; c.font = "600 36px 'Source Sans 3', sans-serif";
        while (c.measureText(r.style).width > room && fs > 22) { fs -= 1; c.font = '600 ' + fs + "px 'Source Sans 3', sans-serif"; }
        c.fillText(r.style, pad + 520, y);
        var sw = c.measureText(r.style).width, rest = [r.detail, r.match].filter(Boolean);
        c.fillStyle = '#45525c'; c.font = "400 30px 'Source Sans 3', sans-serif";
        if (rest.length) c.fillText('  ·  ' + rest.join('  ·  '), pad + 520 + sw, y);
      });
      y += 90;
      c.fillStyle = '#5f6b75'; c.font = "400 28px 'Source Sans 3', sans-serif";
      c.fillText('Shown in free fonts that look like PCM’s lettering, on PCM’s photo of the granite. Every stone varies; the proof PCM sends shows the actual lettering, sizes and spacing.', pad, y);
      c.fillStyle = '#c23a0d'; c.font = "700 26px 'Source Sans 3', sans-serif";
      c.fillText('BONNEY WATSON  ·  WASHINGTON MEMORIAL PARK  ·  206-445-9794', pad, y + 52);
      return cv;
    });
  }
  function fileName() {
    var n = state.layout === 'single' ? state.text.last : state.text.family;
    n = String(n || '').replace(/[^\w\- ]+/g, '').trim();
    return 'Marker lettering' + (n ? ' - ' + n : '') + '.png';
  }
  function download() {
    return picture().then(function (cv) {
      return new Promise(function (res) { cv.toBlob(res, 'image/png'); });
    }).then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fileName();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      return blob;
    });
  }
  window.bwLetteringPicture = picture;   // the test suite reads the picture through this
  window.bwLetteringKey = keyRows;       // ...and the key printed under it

  /* ---- the line rows -------------------------------------------------------------------- */
  var rowsEl = document.getElementById('ltRows');
  var styleOptions = (function () {
    var groups = [['roman', 'Classic serif'], ['script', 'Script'], ['sans', 'Sans serif'], ['caps', 'Capitals'], ['deco', 'Decorative']];
    var tag = { same: '', close: ' (very close)', similar: '' };
    return groups.map(function (g) {
      return '<optgroup label="' + g[1] + '">' + STYLES.filter(function (s) { return s.k === g[0]; }).map(function (s) {
        return '<option value="' + s.s + '">' + s.n + tag[s.m] + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
  })();
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
  function input(key, ph, sub) {
    return '<label>' + (sub ? '<div class="lt-sub">' + sub + '</div>' : '') +
      '<input type="text" data-key="' + key + '" value="' + esc(state.text[key] || '') + '" placeholder="' + esc(ph || '') + '" maxlength="70" autocomplete="off"></label>';
  }
  function select(cls, opts, val, label) {
    return '<select class="' + cls + '" aria-label="' + label + '">' + (typeof opts === 'string' ? opts :
      opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('')) + '</select>';
  }
  function buildRows() {
    rowsEl.innerHTML = roles().map(function (r) {
      var texts;
      if (r.dates && r.two) {
        texts = '<div class="lt-texts two">' + input('born1', '1936', 'Left: born') + input('died1', '2019', 'Left: died') +
          input('born2', 'August 11, 1938', 'Right: born') + input('died2', 'leave blank if living', 'Right: died') + '</div>';
      } else if (r.dates) {
        texts = '<div class="lt-texts two">' + input('born', 'June 21, 1938', 'Born') + input('died', 'leave blank if living', 'Died') + '</div>';
      } else if (r.two) {
        texts = '<div class="lt-texts two">' + input(r.k + '1', r.ph[0], 'Left') + input(r.k + '2', r.ph[1], 'Right') + '</div>';
      } else {
        texts = '<div class="lt-texts">' + input(r.k, r.ph[0]) + '</div>';
      }
      var opts = '<div class="lt-opts' + (r.dates ? ' dates' : '') + '">' + select('lt-font', styleOptions, '', r.label + ' lettering style') +
        select('lt-case', CASES, '', r.label + ' capitals') +
        (r.dates ? select('lt-fmt', FORMATS, '', 'Date format') + select('lt-arr', ARRANGE, '', 'Date layout') : '') + '</div>';
      return '<div class="lt-row" data-role="' + r.k + '"><div class="lt-row-top"><span class="lt-row-label">' + r.label +
        (r.opt ? ' <span>(optional)</span>' : '') + '</span><button type="button" class="lt-cmp" aria-pressed="false">Compare styles</button></div>' +
        texts + opts + '<div class="lt-hint" hidden></div></div>';
    }).join('');
    rowsEl.querySelectorAll('.lt-row').forEach(function (row) {
      var rk = row.dataset.role, ro = state.roles[rk];
      row.querySelector('.lt-font').value = ro.s;
      row.querySelector('.lt-case').value = ro.c;
      if (row.querySelector('.lt-fmt')) { row.querySelector('.lt-fmt').value = state.fmt; row.querySelector('.lt-arr').value = state.arr; }
    });
    syncTargetUI();
    hints();
  }
  /* Script is the hardest lettering to read small (and flat markers are read from above);
     PCM's own proofs keep dates in plain lettering. Say so, never forbid it. */
  function hints() {
    rowsEl.querySelectorAll('.lt-row').forEach(function (row) {
      var rk = row.dataset.role, s = BY[state.roles[rk].s], r = roleOf(rk), msg = '';
      var longest = 0;
      row.querySelectorAll('input').forEach(function (i) { longest = Math.max(longest, i.value.length); });
      var ro = state.roles[rk];
      if (s.k === 'script' && ro.c !== 'as') msg = 'Script letters in capitals are very hard to read. Script looks best with “As typed”.';
      else if (s.k === 'script' && r.dates) msg = 'Script is the hardest lettering to read on dates. PCM’s own designs usually keep the dates in plain lettering.';
      else if (s.k === 'script' && longest > 32) msg = 'Script reads best on a short line. A long line in script can be hard to read on a flat marker.';
      var h = row.querySelector('.lt-hint');
      h.textContent = msg; h.hidden = !msg;
    });
  }
  rowsEl.addEventListener('input', function (e) {
    var k = e.target.dataset && e.target.dataset.key;
    if (!k) return;
    state.text[k] = e.target.value;
    changed(true);
  });
  rowsEl.addEventListener('change', function (e) {
    var row = e.target.closest('.lt-row'); if (!row) return;
    var rk = row.dataset.role, t = e.target;
    if (t.classList.contains('lt-font')) state.roles[rk].s = t.value;
    else if (t.classList.contains('lt-case')) state.roles[rk].c = t.value;
    else if (t.classList.contains('lt-fmt')) state.fmt = t.value;
    else if (t.classList.contains('lt-arr')) state.arr = t.value;
    else return;
    changed(true);
  });
  rowsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.lt-cmp'); if (!b) return;
    var rk = b.closest('.lt-row').dataset.role;
    setTarget(state.target === rk ? 'all' : rk);
  });

  /* ---- the comparison grid --------------------------------------------------------------- */
  var targetSel = document.getElementById('ltTarget');
  function syncTargetUI() {
    targetSel.innerHTML = '<option value="all">All lines</option>' + roles().map(function (r) {
      return '<option value="' + r.k + '">' + r.label + '</option>';
    }).join('');
    if (state.target !== 'all' && !roleOf(state.target)) state.target = 'all';
    targetSel.value = state.target;
    rowsEl.querySelectorAll('.lt-row').forEach(function (row) {
      var on = row.dataset.role === state.target;
      row.classList.toggle('lt-target', on);
      row.querySelector('.lt-cmp').setAttribute('aria-pressed', on ? 'true' : 'false');
      row.querySelector('.lt-cmp').textContent = on ? 'Comparing below' : 'Compare styles';
    });
    var r = roleOf(state.target);
    document.getElementById('ltGalTitle').textContent = r ? 'Your ' + r.label.toLowerCase() + ' in every style' : 'Every style, with your lettering';
    ltCards.forEach(function (c) {
      var b = c.querySelector('.lt-use');
      if (b) b.textContent = r ? 'Use for ' + r.label.toLowerCase() : 'Use for every line';
    });
  }
  targetSel.addEventListener('change', function () { setTarget(targetSel.value); });
  function setTarget(t) {
    state.target = t;
    syncTargetUI();
    cardText();
    persist();
    if (t !== 'all') { var g = document.getElementById('ltGrid'); if (g.getBoundingClientRect().top > window.innerHeight) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  /* What every card shows: the compared line, or the name and dates for "All lines". */
  function cardLines() {
    var T = state.text, t = state.target;
    if (state.layout === 'single') {
      if (t === 'all') return [[T.first, T.last].filter(Boolean).join(' '), dateLines(T.born, T.died)[0], ''];
      if (t === 'dates') return dateLines(T.born, T.died).concat(['']).slice(0, 3);
      return [T[t] || roleOf(t).ph[0], '', ''];
    }
    var r = roleOf(t);
    if (t === 'all') return [T.family, [T.first1, T.first2].filter(Boolean).join('    '), dateLines(T.born1, T.died1)[0]];
    if (t === 'dates') return dateLines(T.born1, T.died1).concat(['']).slice(0, 3);
    if (r.two) return [T[t + '1'] || r.ph[0], T[t + '2'] || r.ph[1], ''];
    return [T[t] || r.ph[0], '', ''];
  }
  function cardText() {
    var lines = cardLines(), t = state.target, ro = state.roles[t];
    var upper = t !== 'all' && ro && ro.c === 'upper', small = t !== 'all' && ro && ro.c === 'small';
    var n = lines.filter(Boolean).length;
    BASE = n <= 1 ? [36, 0, 0] : n === 2 ? [30, 22, 0] : [26, 20, 18];
    ltCards.forEach(function (c) {
      var pv = c.querySelector('.lt-preview'); if (!pv) return;
      pv.classList.toggle('lt-upper', !!upper);
      pv.classList.toggle('lt-small', !!small && !c.dataset.caps);
      c.querySelectorAll('.lt-line').forEach(function (el, i) { el.textContent = lines[i] || ''; });
      var cur = t === 'all' ? roles().every(function (r) { return state.roles[r.k].s === c.dataset.slug; })
        : (ro && ro.s === c.dataset.slug);
      c.classList.toggle('lt-current', !!cur);
      c.querySelector('.lt-inuse').hidden = !cur;
      fit(c);
    });
  }
  var BASE = [30, 22, 18];
  function fit(c) {
    if (!c._ready || c.hidden) return;
    var s = BY[c.dataset.slug], k = s ? capScale(s) : 1;
    c.querySelectorAll('.lt-line').forEach(function (el, i) {
      if (!BASE[i]) return;
      el.style.fontSize = (BASE[i] * k) + 'px';
      var room = el.clientWidth;
      if (room > 0 && el.scrollWidth > room) el.style.fontSize = (BASE[i] * k * room / el.scrollWidth * 0.97) + 'px';
    });
  }
  function load(c) {
    if (c._loading || !c.dataset.ff) return;
    c._loading = true;
    var pv = c.querySelector('.lt-preview');
    pv.style.fontFamily = '"' + c.dataset.ff + '", serif';
    pv.style.fontWeight = c.dataset.w;
    pv.style.fontStyle = c.dataset.i === '1' ? 'italic' : 'normal';
    var done = function () { c._ready = true; fit(c); c.classList.add('lt-ready'); };
    document.fonts.load((c.dataset.i === '1' ? 'italic ' : '') + c.dataset.w + ' 30px "' + c.dataset.ff + '"', 'HIEB').then(done, done);
  }
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (seen) {
    seen.forEach(function (e) { if (e.isIntersecting) { load(e.target); io.unobserve(e.target); } });
  }, { rootMargin: '800px 0px' }) : null;
  ltCards.forEach(function (c) { if (io) io.observe(c); else load(c); });
  window.addEventListener('resize', function () { ltCards.forEach(fit); paint(); });

  grid.addEventListener('click', function (e) {
    var card = e.target.closest('.lt-card'); if (!card) return;
    if (e.target.closest('.lt-use')) {
      var t = state.target;
      (t === 'all' ? roles().map(function (r) { return r.k; }) : [t]).forEach(function (rk) { state.roles[rk].s = card.dataset.slug; });
      rowsEl.querySelectorAll('.lt-row').forEach(function (row) { row.querySelector('.lt-font').value = state.roles[row.dataset.role].s; });
      changed(false);
      var b = card.querySelector('.lt-use'), was = b.textContent;
      b.textContent = 'Done – see the marker above';
      setTimeout(function () { b.textContent = was; syncTargetUI(); }, 1600);
    } else if (e.target.closest('.lt-star')) {
      var sl = card.dataset.slug, i = state.starred.indexOf(sl);
      if (i >= 0) state.starred.splice(i, 1); else state.starred.push(sl);
      stars();
      persist();
      if (kind === 'starred') applyFilters();
    }
  });
  function stars() {
    ltCards.forEach(function (c) {
      var b = c.querySelector('.lt-star'); if (!b) return;
      var on = state.starred.indexOf(c.dataset.slug) >= 0;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.innerHTML = '<span aria-hidden="true">' + (on ? '★' : '☆') + '</span> ' + (on ? 'On short list' : 'Short list');
    });
    document.getElementById('ltStarCount').textContent = String(state.starred.length);
  }

  /* ---- everything else ------------------------------------------------------------------- */
  function changed(textOnly) {
    persist();
    hints();
    cardText();
    paint();
  }
  document.querySelectorAll('.lt-seg-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      state.layout = b.dataset.layout;
      document.querySelectorAll('.lt-seg-btn').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      buildRows();
      changed(false);
    });
  });
  document.querySelectorAll('.lt-preset').forEach(function (b) {
    b.addEventListener('click', function () { applyPreset(state, b.dataset.preset); buildRows(); changed(false); });
  });
  document.querySelectorAll('.lt-stone-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      state.stone = b.dataset.stone; restoreControls(); persist(); paint();
    });
  });
  document.getElementById('ltEngrave').addEventListener('change', function () {
    state.engrave = this.value; restoreControls(); persist(); paint();
  });
  var kind = state.kind || '';
  document.querySelectorAll('.lt-chip').forEach(function (b) {
    b.addEventListener('click', function () {
      kind = b.dataset.kind; state.kind = kind; persist();
      document.querySelectorAll('.lt-chip').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      applyFilters();
    });
  });
  document.getElementById('ltDownload').addEventListener('click', function () { download(); });
  var shareBtn = document.getElementById('ltShare');
  try {
    if (navigator.canShare && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] })) shareBtn.hidden = false;
  } catch (e) {}
  shareBtn.addEventListener('click', function () {
    picture().then(function (cv) { return new Promise(function (res) { cv.toBlob(res, 'image/png'); }); }).then(function (blob) {
      return navigator.share({ files: [new File([blob], fileName(), { type: 'image/png' })], title: 'Marker lettering' });
    }).catch(function () {});
  });
  document.getElementById('ltPrint').addEventListener('click', function () {
    picture().then(function (cv) {
      var sheet = document.getElementById('ltSheet');
      if (!sheet) { sheet = document.createElement('div'); sheet.id = 'ltSheet'; sheet.innerHTML = '<img alt="Marker lettering">'; document.body.appendChild(sheet); }
      var img = sheet.querySelector('img');
      /* bwPcmPrint (catalog/pcm.js) names the Save-as-PDF file, sets the body class the print rules key
         on, and clears both after printing. */
      img.onload = function () { window.bwPcmPrint(fileName().replace(/\.png$/, ''), 'lettering-printing'); };
      img.src = cv.toDataURL('image/png');
    });
  });
  document.getElementById('ltReset').addEventListener('click', function () {
    if (!window.confirm('Clear what you typed and start over?')) return;
    try { localStorage.removeItem(KEY); } catch (e) {}
    state = fresh(); kind = '';
    restoreControls();
    buildRows(); stars(); changed(false); applyFilters();
  });
  function restoreControls() {
    document.querySelectorAll('.lt-seg-btn').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.layout === state.layout ? 'true' : 'false'); });
    /* A visit saved before the PCM granites (black/gray/red/brown) maps to the nearest one. */
    if (!STONES[state.stone]) state.stone = OLD_STONE[state.stone] || 'barrell-gray';
    if (!ENGRAVE[state.engrave]) state.engrave = 'cut-border';
    document.querySelectorAll('.lt-stone-btn').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.stone === state.stone ? 'true' : 'false'); });
    document.getElementById('ltEngrave').value = state.engrave;
    grid.dataset.stone = state.stone;
    cardLook();
    engraveSay();
    document.querySelectorAll('.lt-chip').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.kind === kind ? 'true' : 'false'); });
  }

  /* The kind buttons narrow the styles below. A button that empties the grid (an empty
     short list) can still be switched off. */
  function applyFilters() {
    ltCards.forEach(function (c) {
      c.hidden = !(!kind || (kind === 'starred' ? state.starred.indexOf(c.dataset.slug) >= 0 : c.dataset.kind === kind));
    });
    requestAnimationFrame(function () { ltCards.forEach(fit); });
  }
  restoreControls();
  buildRows();
  stars();
  cardText();
  applyFilters();
  paint();
})();
