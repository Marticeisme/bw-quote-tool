/* The PCM Flat Marker Design Catalog (Martice 12/22). One file for all seven marker pages:
     pcm-design-catalog.html  Designs: 988 cards, filters, search, sort, "Print these"
     pcm-design.html?n=1183   one design, its own page
     pcm-compare.html         up to 4 designs, big pictures, one printed page
     pcm-elements.html        3,973 design elements by kind
     pcm-lettering.html       the builder itself is catalog/pcm-lettering.js
     pcm-photos.html, pcm-sizes.html   pictures that open bigger
   The pages, catalog/data-pcm.js and catalog/data-pcm-elements.js are written by
   scripts/build_pcm_catalog.py. This file and catalog/pcm.css are edited by hand.
   Loaded after catalog/catalog.js, which owns the picks, the tray, the enlarged picture,
   the ?family links and the print title. */
(function () {
  'use strict';
  var C = window.bwCatalog, RAW = window.PCM_DATA, EL = window.PCM_ELEMENTS;
  var doc = document, body = doc.body, P = new URLSearchParams(location.search);
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || doc).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function num(n) { return n.toLocaleString('en-US'); }
  var ICON_PRINT = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';
  var ICON_CMP = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/></svg>';
  var ICON_ZOOM = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="7"/><path d="M21 21l-5.5-5.5M10.5 7.5v6M7.5 10.5h6"/></svg>';

  C.famLinks(doc);
  var tabOn = $('.cattabs a.on');
  if (tabOn) {   // on a phone, bring the open tab into view only when it is cut off
    var tabBar = tabOn.parentNode, tr = tabOn.getBoundingClientRect(), br = tabBar.getBoundingClientRect();
    if (tr.right > br.right) tabBar.scrollLeft += tr.right - br.right + 24;
  }
  if (window.matchMedia('(hover: none)').matches) body.classList.add('pcm-touch');

  // ------------------------------------------------------------------ the designs
  // One record per PCM number. RAW.d rows: number, 1|2 names, title, sentence, tags, subjects,
  // book, page, granite, shape, proof file, theme, language.
  var S = RAW ? RAW.s : [], D = [], BY = {};
  if (RAW) D = RAW.d.map(function (a) {
    var r = { n: a[0], k: a[1], title: a[2], desc: a[3], tags: a[4].map(function (i) { return RAW.t[i]; }), s: a[5],
      book: a[6] ? RAW.b[a[6] - 1] : '', page: a[7], color: a[8] ? RAW.c[a[8] - 1] : '', sh: ['Flat', 'Ledger', 'Tall'][a[9] || 0],
      proof: a[10] ? (a[1] === 1 ? 'pcm-single-images/' : 'pcm-companion-images/') + (a[10] === 1 ? a[0] : a[10]) + '.webp' : '',
      theme: a[11] || '', lang: a[12] || '', names: a[13] || '' };
    r.plate = r.book ? 'pcm-design-images/' + r.book + '/' + r.n + '.webp' : '';
    BY[r.n] = r;
    return r;
  });
  function kind(r) { return r.k === 1 ? 'One name' : 'Two names'; }
  function says(r) { return r.names || kind(r); }   // PCM 961 holds four names; it is still found under Two names
  /* PCM labels its ledgers. The nine other tall pictures carry no label, so nothing here may call one an
     upright (Martice's orders get written from this page): they say "tall design" and to check with PCM. */
  var SHAPE = { Flat: 'flat marker', Ledger: 'ledger', Tall: 'tall design' };
  var CHECK = 'Could be a ledger or an upright. Check with PCM before ordering.';
  function kindSh(r) { return says(r) + (r.sh === 'Flat' ? '' : ', ' + SHAPE[r.sh]); }
  function words(t) { return t.replace(/-/g, ' '); }
  // Tags that say little on their own go last.
  var DULL = { portrait: 1, border: 1, oval: 1, flower: 1, landscape: 1, person: 1, classic: 1, plain: 1, ornament: 1, ledger: 1 };
  function nice(r) {
    var seen = {}, own = r.tags.filter(function (t) { var one = singular(t); if (t === 'ledger' || seen[one]) return false; return (seen[one] = true); });   // "books" and "book" once
    return own.filter(function (t) { return !DULL[t]; }).concat(own.filter(function (t) { return DULL[t]; }));
  }
  function title(r) {
    if (r.title) return r.title;
    var t = nice(r).slice(0, 3).map(words).join(', ');
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Plain design';
  }
  function sub(r) { return r.title ? nice(r).slice(0, 3).map(words).join(' · ') : (r.color ? 'Shown on ' + r.color : 'Design book drawing'); }
  function big(r) { return r.proof || r.plate; }
  function th(r) { return 'pcm-card-images/' + r.n + '.webp'; }
  function tall(r) { return r.sh !== 'Flat' ? ' class="tall"' : ''; }
  function alt(r) { return 'PCM ' + r.n + ', ' + title(r); }
  function href(n) { return C.fam('pcm-design.html?n=' + n); }
  function item(r) { return { key: String(r.n), name: 'PCM ' + r.n, price: says(r), img: th(r), href: 'pcm-design.html?n=' + r.n }; }
  /* "1183", "PCM 1183", "pcm1183", "#1183". Anything else is not a design number. */
  function readNum(v) { var m = String(v || '').trim().match(/^(?:pcm)?\s*#?\s*(\d+)$/i); return m ? +m[1] : null; }

  // ------------------------------------------------------------------ search
  /* A typed word finds a design when it IS one of the design's own words (its number, title,
     sentence, tags, granite, book) or the family's word for one of its tags ("angler" finds
     fishing). Only when no design has the word is it treated as the start of one, so "fish"
     while typing "fishing" works and "car" never brings back cardinals. Every word has to land. */
  var SKIP = { a: 1, an: 1, and: 1, the: 1, of: 1, 'with': 1, 'in': 1, on: 1, or: 1, 'for': 1, to: 1, pcm: 1 };
  // "a single rose" describes a rose, not a one-name marker: these words count only as facts about the marker
  var FACTS = { single: 1, singles: 1, companion: 1, companions: 1, individual: 1, proof: 1, proofs: 1, flat: 1, ledger: 1, ledgers: 1, upright: 1, uprights: 1, name: 1, names: 1 };
  function toks(s) { return String(s || '').toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9]+/).filter(Boolean); }
  function singular(w) {
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
    return w;
  }
  // Granite names are searched whole ("Cat's Eye" is a stone, not a cat): the name becomes one word on both sides.
  function whole(c) { return toks(c).join(''); }
  function engine(rows, hayOf, tagsOf, syn, names) {
    var hay = null, memo = {};
    function build() {
      hay = rows.map(function (r) {
        var h = { w: {}, t: {} };
        hayOf(r).forEach(function (w) { h.w[w] = 1; h.w[singular(w)] = 1; });
        tagsOf(r).forEach(function (t) { h.t[t] = 1; toks(t).forEach(function (w) { h.w[w] = 1; h.w[singular(w)] = 1; }); });
        return h;
      });
    }
    function hits(term) {
      if (memo[term]) return memo[term];
      if (!hay) build();
      var one = singular(term), want = (syn[term] || []).concat(syn[one] || []), any = false;
      var out = hay.map(function (h) {
        var ok = !!(h.w[term] || h.w[one] || want.some(function (t) { return h.t[t]; }));
        any = any || ok;
        return ok;
      });
      if (!any && term.length > 1) out = hay.map(function (h) { return Object.keys(h.w).some(function (w) { return w.indexOf(term) === 0; }); });
      return (memo[term] = out);
    }
    return function (q) {   // -> null (everything) or one true/false per row
      var s = ' ' + toks(q).join(' ') + ' ';
      s = s.replace(/ (one|1) names? /g, ' single ').replace(/ (two|2) names? /g, ' companion ');
      (names || []).forEach(function (c) { s = s.replace(' ' + toks(c).join(' ') + ' ', ' ' + whole(c) + ' '); });
      var terms = toks(s).filter(function (t) { return !SKIP[t]; });
      if (!terms.length) return null;
      var lists = terms.map(hits);
      return rows.map(function (r, i) { return lists.every(function (l) { return l[i]; }); });
    };
  }
  var findDesigns = RAW && engine(D, function (r) {
    var own = toks(r.title + ' ' + r.desc).filter(function (w) { return !FACTS[w]; });
    return own.concat([String(r.n), r.k === 1 ? 'single' : 'companion', r.k === 1 ? 'individual' : 'couple', r.sh.toLowerCase()],
      r.sh === 'Tall' ? ['upright'] : [], r.proof ? ['proof', 'color'] : [], r.book ? ['book', r.book] : [], r.color ? [whole(r.color)] : [], toks(r.theme), toks(r.lang));
  }, function (r) { return r.tags; }, RAW.y, RAW.c);

  // ------------------------------------------------------------------ compare picks on cards
  function syncCards() {
    var l = C.picks('pcm').map(function (x) { return x.key; });
    $$('.product-card').forEach(function (c) {
      var on = l.indexOf(c.getAttribute('data-n')) > -1, cb = $('.compare-cb', c);
      cb.checked = on; cb.disabled = !on && l.length >= C.MAX;
      c.classList.toggle('picked', on);
      $('.compare-toggle span', c).textContent = on ? 'Comparing' : 'Compare';
      cb.setAttribute('aria-label', (on ? 'Comparing PCM ' : 'Compare PCM ') + c.getAttribute('data-n'));
    });
  }

  // ------------------------------------------------------------------ print
  function loadAll(srcs, then) {   // print only once every picture is in, with a cap so a missing one still prints
    var left = srcs.length, done = false;
    function go() { if (!done) { done = true; then(); } }
    if (!left) return go();
    srcs.forEach(function (s) { var i = new Image(); i.onload = i.onerror = function () { if (!--left) go(); }; i.src = s; });
    setTimeout(go, 25000);
  }
  function printAs(name, cls) {
    if (cls) {
      body.classList.add(cls);
      window.addEventListener('afterprint', function h() { body.classList.remove(cls); window.removeEventListener('afterprint', h); });
    }
    C.print(name);
  }
  window.bwPcmPrint = printAs;
  function mast(t) {
    return '<div class="ps-mast"><img src="catalog/logo-slate.svg" alt="Bonney Watson"><div class="r"><b>' + esc(t) + '</b>16445 International Blvd, SeaTac WA 98188 · 206-445-9794</div></div>';
  }
  function foot(line) {
    return '<div class="ps-foot"><div><b>Martice Morrison</b>Family Service Director · Bonney Watson</div><div class="r">mmorrison@bonneywatson.com · 206-445-9794<br>' + line + '</div></div>';
  }
  /* The sheet "Print these" sends: `per` to a page, the filters named under the heading. */
  function sheet(rows, per, head, line, cell, cls) {
    var pages = Math.ceil(rows.length / per), h = '';
    for (var p = 0; p < pages; p++) {
      h += '<section class="fp ' + cls + '">' + mast(head) + '<p class="fp-line">' + esc(line) + '</p><div class="fp-grid">' +
        rows.slice(p * per, (p + 1) * per).map(cell).join('') + '</div>' + (rows.slice(p * per, (p + 1) * per).some(function (r) { return r.sh === 'Tall'; }) ? '<p class="fp-note">Tall design: ' + CHECK.charAt(0).toLowerCase() + CHECK.slice(1) + '</p>' : '') + foot('Page ' + (p + 1) + ' of ' + pages + ' · Printed ' + C.today()) + '</section>';
    }
    var el = $('#pcmSheet');
    el.innerHTML = h;
    return pages;
  }
  function printSheet(btn, name) {
    var was = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = ICON_PRINT + ' Getting the pictures ready';
    loadAll($$('#pcmSheet img').map(function (i) { return i.src; }), function () {
      btn.disabled = false; btn.innerHTML = was;
      printAs(name, 'pcm-printing');
    });
  }

  // ------------------------------------------------------------------ Go to PCM #
  var goto_ = $('#goto');
  if (goto_) initGoto();
  function initGoto() {
    var pop = $('#gotoPop'), codes = !!EL && goto_.hasAttribute('data-codes');
    function close() { pop.classList.remove('open'); }
    function show(h) { pop.innerHTML = h; pop.classList.add('open'); }
    function row(r, on) {
      return '<a href="' + esc(href(r.n)) + '"' + (on ? ' class="on"' : '') + '><img src="' + th(r) + '" alt=""><div><b>PCM ' + r.n + '</b><span>' + esc(title(r)) + '<br>' + kindSh(r) + '</span></div></a>';
    }
    function look(sent) {
      var v = goto_.value.trim();
      if (!v) return close();
      if (codes) return lookCode(v, sent);
      var n = readNum(v);
      if (n == null) {
        if (/^p?c?m?$/i.test(v)) return close();
        return show('<p>PCM design numbers are digits, like 1183.' + (/[a-z]/i.test(v) ? ' <a class="in" href="' + esc(C.fam('pcm-elements.html?code=' + encodeURIComponent(v))) + '">Look for ' + esc(v) + ' in Design Elements</a>' : '') + '</p>');
      }
      var ex = BY[n], near = ex ? [] : D.filter(function (r) { return String(r.n).indexOf(String(n)) === 0; }).slice(0, 4);
      if (ex) return show(row(ex, true));
      show((sent || !near.length ? '<p>There is no PCM ' + n + ' in the design books or the color proofs.' + (near.length ? ' These start with ' + n + ':' : '') + '</p>' : '') + near.map(function (r) { return row(r); }).join(''));
    }
    function lookCode(v, sent) {
      var ex = codeOf(v), near = ex ? [] : codesLike(v).slice(0, 4);
      var li = function (e, on) { return '<a href="' + esc(C.fam('pcm-elements.html?code=' + encodeURIComponent(e.code))) + '" data-code="' + esc(e.code) + '"' + (on ? ' class="on"' : '') + '><img src="' + esc(e.img) + '" alt=""><div><b>' + esc(e.code) + '</b><span>' + esc(EL.c[e.c][0]) + '</span></div></a>'; };
      if (ex) return show(li(ex, true));
      show((sent || !near.length ? '<p>There is no design element called ' + esc(v.toUpperCase()) + '.' + (near.length ? ' These are close:' : ' Codes look like BASS 001.') + '</p>' : '') + near.map(function (e) { return li(e); }).join(''));
    }
    goto_.addEventListener('input', function () { look(false); });
    goto_.addEventListener('focus', function () { look(false); });
    goto_.form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (codes) { var x = codeOf(goto_.value); if (x) { close(); goToCode(x); } else look(true); return; }
      var n = readNum(goto_.value);
      if (n != null && BY[n]) location.href = href(n); else look(true);
    });
    pop.addEventListener('click', function (e) {
      var a = e.target.closest('[data-code]');
      if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); close(); goToCode(codeOf(a.getAttribute('data-code'))); }
    });
    doc.addEventListener('click', function (e) { if (!e.target.closest('.goto')) close(); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  // ------------------------------------------------------------------ the phone filter sheet
  function initSheet() {
    var side = $('#catSide'), btn = $('#mFilterBtn');
    function set(open) {
      body.classList.toggle('cr-filters-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true'); $('#sideClose').focus(); }
      else { side.removeAttribute('role'); side.removeAttribute('aria-modal'); if (window.matchMedia('(max-width:900px)').matches) btn.focus(); }
    }
    btn.addEventListener('click', function () { set(true); });
    $('#sideClose').addEventListener('click', function () { set(false); });
    $('#sideDone').addEventListener('click', function () { set(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('cr-filters-open')) set(false); });
    return set;
  }
  function chip(attrs, text) { return '<button class="chip" type="button" ' + attrs + '>' + text + '<span class="x">' + C.iconX + '</span><span class="sr-only">, remove</span></button>'; }

  // ================================================================== DESIGNS
  var grid = $('#pcmGrid');
  if (grid) initDesigns();
  function initDesigns() {
    var STEP = 24, shown = STEP, L = [], q = P.get('q') || '', sort = P.get('sort') === 'num' ? 'num' : 'color';
    // Granite sits last and starts closed: only the 2020 book says which stone it drew.
    var F = [
      { k: 'k', l: 'One name or two', v: function (r) { return [kind(r)]; }, o: ['One name', 'Two names'], open: 1 },
      { k: 's', l: 'What it shows', v: function (r) { return r.s.map(function (i) { return S[i]; }); }, open: 1 },
      { k: 'b', l: 'Picture', v: function (r) { return (r.proof ? ['Full-color proof'] : []).concat(r.book ? [r.book + ' design book'] : []); }, o: ['Full-color proof', '2020 design book', '2011 design book'], open: 1 },
      { k: 'h', l: 'Shape', v: function (r) { return [{ Flat: 'Flat marker', Ledger: 'Ledger', Tall: 'Tall design' }[r.sh]]; }, o: ['Flat marker', 'Ledger', 'Tall design'] },
      { k: 'c', l: 'Granite shown', v: function (r) { return r.color ? [r.color] : []; } }];
    var sel = {}, all = {};
    F.forEach(function (f) {
      var ok = {}; D.forEach(function (r) { f.v(r).forEach(function (v) { ok[v] = 1; }); });
      sel[f.k] = {};
      (P.get(f.k) || '').split('|').forEach(function (x) { if (ok[x]) sel[f.k][x] = 1; });
    });
    var search = $('#searchInput'), sortEl = $('#sortSelect');
    search.value = q; sortEl.value = sort;
    function picked(k) { return Object.keys(sel[k]); }
    function pass(r, skip) { return F.every(function (f) { return f.k === skip || !picked(f.k).length || f.v(r).some(function (v) { return sel[f.k][v]; }); }); }
    // color proofs first, then the book drawings; the ledgers and tall designs after everything else, whichever sort is picked
    function rank(r) { return (r.sh !== 'Flat' ? 10 : 0) + (sort === 'color' && !r.proof ? 1 : 0); }
    function card(r) {
      return '<article class="product-card" data-n="' + r.n + '"><a class="card-link" href="' + esc(href(r.n)) + '" target="_blank" rel="noopener"><span class="sr-only">PCM ' + r.n + ', ' + esc(title(r)) + ' (opens in a new tab)</span></a>' +
        '<div class="product-img"><img src="' + th(r) + '" alt=""' + tall(r) + ' loading="lazy" width="340" height="194">' + (r.sh === 'Flat' ? '' : '<span class="product-gallery-badge">' + (r.sh === 'Tall' ? 'Tall<br>design' : 'Ledger') + '</span>') + '</div>' +
        '<div class="product-body"><div class="product-price">PCM ' + r.n + '</div><div class="product-meta">' + says(r) + '</div><div class="product-name">' + esc(title(r)) + '</div><div class="card-sub">' + esc(sub(r)) + '</div>' +
        '<label class="compare-toggle"><input type="checkbox" class="compare-cb"><span>Compare</span></label></div></article>';
    }
    function facetHtml(f, found) {
      var c = {};
      D.forEach(function (r, i) { if ((!found || found[i]) && pass(r, f.k)) f.v(r).forEach(function (v) { c[v] = (c[v] || 0) + 1; }); });
      picked(f.k).forEach(function (v) { c[v] = c[v] || 0; });
      var o = f.o || Object.keys(c).sort(function (a, b) { return c[b] - c[a] || a.localeCompare(b); });
      var n = picked(f.k).length, lim = f.k === 's' ? 12 : 7, cut = o.length > lim + 1;
      var list = cut && !all[f.k] ? o.filter(function (v, i) { return i < lim || sel[f.k][v]; }) : o;
      return '<div class="facet' + (f.open ? '' : ' cr-closed') + '" data-key="' + f.k + '"><button class="facet-btn" type="button" data-open="' + f.k + '" aria-expanded="' + (f.open ? 'true' : 'false') + '" aria-controls="facet-' + f.k + '"><span>' + f.l + '</span>' + (n ? '<span class="facet-badge">' + n + '<span class="sr-only"> picked</span></span>' : '') +
        '<svg class="facet-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="facet-panel" id="facet-' + f.k + '" role="group" aria-label="' + f.l + '">' +
        list.map(function (v) {
          var on = sel[f.k][v], z = !c[v] && !on;
          return '<label class="facet-opt' + (z ? ' cr-zero' : '') + '"><input type="checkbox" data-f="' + f.k + '" value="' + esc(v) + '"' + (on ? ' checked' : '') + (z ? ' disabled' : '') + '><span class="t">' + esc(v) + '</span><span class="facet-opt-count">' + (c[v] || 0) + '</span></label>';
        }).join('') + (cut ? '<button class="cr-morebtn" type="button" data-all="' + f.k + '" aria-expanded="' + (all[f.k] ? 'true' : 'false') + '">' + (all[f.k] ? 'Show fewer' : 'Show ' + (o.length - list.length) + ' more') + '</button>' : '') + '</div></div>';
    }
    function url() {
      var u = [];
      if (q.trim()) u.push('q=' + encodeURIComponent(q.trim()));
      F.forEach(function (f) { if (picked(f.k).length) u.push(f.k + '=' + encodeURIComponent(picked(f.k).join('|'))); });
      if (sort === 'num') u.push('sort=num');
      if (C.FAMILY) u.push('family');
      history.replaceState(null, '', location.pathname + (u.length ? '?' + u.join('&') : ''));
    }
    function draw() {
      var found = findDesigns(q);
      L = D.filter(function (r, i) { return (!found || found[i]) && pass(r); }).sort(function (a, b) { return rank(a) - rank(b) || a.n - b.n; });
      var act = doc.activeElement, keep = act && act.closest && act.closest('#facets') && [act.getAttribute('data-f'), act.value, act.getAttribute('data-open'), act.getAttribute('data-all')];
      $('#facets').innerHTML = F.map(function (f) { return facetHtml(f, found); }).join('');
      if (keep) {
        var b = $$('#facets input, #facets button').filter(function (e) { return e.getAttribute('data-f') === keep[0] && (!keep[0] || e.value === keep[1]) && e.getAttribute('data-open') === keep[2] && e.getAttribute('data-all') === keep[3]; })[0];
        if (b) b.focus({ preventScroll: true });
      }
      var ch = q.trim() ? [chip('data-chip="q"', '&ldquo;' + esc(q.trim()) + '&rdquo;')] : [];
      F.forEach(function (f) { picked(f.k).forEach(function (v) { ch.push(chip('data-chip="' + f.k + '" data-v="' + esc(v) + '"', esc(v))); }); });
      $('#crChips').innerHTML = ch.length ? ch.join('') + '<button class="clear" type="button" data-chip="all">Clear all</button>' : '';
      $('#mFilterN').textContent = ch.length ? '(' + ch.length + ')' : '';
      $('#filterCount').innerHTML = '<b>' + num(L.length) + '</b> ' + plural(L.length, 'design', 'designs');
      var pages = Math.ceil(L.length / 12), pb = $('#printThese');
      pb.disabled = !L.length;
      $('#pn').textContent = L.length; $('#pp').textContent = L.length ? ' · ' + pages + plural(pages, ' page', ' pages') : '';
      $('#sideDone').textContent = 'Show ' + num(L.length) + ' ' + plural(L.length, 'design', 'designs');
      $('#crEmpty').hidden = L.length > 0;
      grid.innerHTML = L.slice(0, shown).map(card).join('');
      more(); syncCards(); url();
    }
    function more() {
      var left = L.length - shown;
      $('#more').innerHTML = left > 0 ? '<span>Showing ' + shown + ' of ' + num(L.length) + '</span><button class="btn btn-line" type="button" id="moreBtn">Show ' + Math.min(STEP, left) + ' more</button>' : '';
    }
    function clear() { q = ''; search.value = ''; F.forEach(function (f) { sel[f.k] = {}; }); shown = STEP; draw(); }
    function line() {
      var b = [];
      F.forEach(function (f) { if (picked(f.k).length) b.push(picked(f.k).join(' or ')); });
      if (q.trim()) b.push('“' + q.trim() + '”');
      return b.join(', ');
    }
    search.addEventListener('input', function () { q = this.value; shown = STEP; draw(); });
    sortEl.addEventListener('change', function () { sort = this.value; shown = STEP; draw(); });
    $('#facets').addEventListener('change', function (e) {
      var t = e.target, k = t.getAttribute('data-f'); if (!k) return;
      if (t.checked) sel[k][t.value] = 1; else delete sel[k][t.value];
      shown = STEP; draw();
    });
    $('#facets').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var o = b.getAttribute('data-open'), a = b.getAttribute('data-all');
      if (a) { all[a] = !all[a]; draw(); }
      if (o) { F.forEach(function (f) { if (f.k === o) f.open = !f.open; }); draw(); }
    });
    $('#crChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-chip]'); if (!b) return;
      var k = b.getAttribute('data-chip');
      if (k === 'all') return clear();
      if (k === 'q') { q = ''; search.value = ''; } else delete sel[k][b.getAttribute('data-v')];
      shown = STEP; draw();
    });
    $('#crEmptyClear').addEventListener('click', clear);
    $('#more').addEventListener('click', function (e) {
      if (!e.target.closest('#moreBtn')) return;
      var from = shown; shown += STEP;
      grid.insertAdjacentHTML('beforeend', L.slice(from, shown).map(card).join(''));
      more(); syncCards();
      var next = grid.children[from] && $('.card-link', grid.children[from]);
      if (next) next.focus({ preventScroll: true });
    });
    grid.addEventListener('change', function (e) {
      if (!e.target.classList.contains('compare-cb')) return;
      var r = BY[e.target.closest('.product-card').getAttribute('data-n')];
      if (e.target.checked) C.add('pcm', item(r)); else C.remove('pcm', String(r.n));
      syncCards();
    });
    C.onChange(function (s) { if (s === 'pcm') syncCards(); });
    $('#printThese').addEventListener('click', function () {
      if (!L.length) return;
      buildSheet();
      var f = line();
      printSheet(this, 'PCM Designs ' + L.length + (f ? ' - ' + f.replace(/[“”]/g, '') : '') + ' - Bonney Watson');
    });
    function buildSheet() {
      var src = L.length <= 120 ? big : th;   // a short list prints from the full pictures
      return sheet(L, 12, 'Marker Designs', line() || 'All designs', function (r) {
        return '<div class="fp-item"><div class="fp-pic"><img src="' + src(r) + '" alt=""' + tall(r) + '></div><b>PCM ' + r.n + '</b><span>' + kindSh(r) + '</span><em>' + esc(title(r)) + '</em></div>';
      }, 'fp-designs');
    }
    window.bwPcm = { list: function () { return L.map(function (r) { return r.n; }); }, buildSheet: buildSheet, facets: F.map(function (f) { return f.k; }) };   // for the test suite
    initSheet();
    draw();
  }

  // ================================================================== ONE DESIGN
  var dp = $('#design');
  if (dp) initDesign();
  function initDesign() {
    var asked = P.get('n'), n = readNum(asked), r = n != null && BY[n];
    try {   // back to the catalog as it was left, filters and all
      var ref = doc.referrer && new URL(doc.referrer);
      if (ref && ref.origin === location.origin && /pcm-design-catalog\.html$/.test(ref.pathname)) $('#backLink').setAttribute('href', C.fam('pcm-design-catalog.html' + ref.search));
    } catch (e) { /* keep the plain link */ }
    if (!r) {
      $('#bcNow').textContent = asked ? 'Not found' : 'Design';
      dp.innerHTML = '<div class="cmp-empty pcm-none"><p><b>' + (asked ? 'There is no PCM ' + esc(String(asked).replace(/^\s*pcm\s*#?\s*/i, '')) + ' in the design books or the color proofs.' : 'Which design would you like to see?') + '</b></p>' +
        '<p>' + (asked ? 'Check the number and try again, or look through the designs.' : 'Type its PCM number, or look through the designs.') + '</p><form class="goto" autocomplete="off"><label for="goto2">Go to PCM #</label><div class="goto-box"><span class="pre">PCM</span><input id="goto2" inputmode="numeric" placeholder="1183"><button type="submit">Go</button></div></form>' +
        '<a class="btn btn-line" href="' + esc(C.fam('pcm-design-catalog.html')) + '">See all ' + num(D.length) + ' designs</a></div>';
      doc.title = 'Design not found - Bonney Watson';
      $('form', dp).addEventListener('submit', function (e) { e.preventDefault(); var v = $('#goto2').value.trim(); if (v) location.href = C.fam('pcm-design.html?n=' + encodeURIComponent(readNum(v) == null ? v : readNum(v))); });
      return;
    }
    var name = title(r);
    doc.title = 'PCM ' + r.n + ' ' + name + ' - Bonney Watson';
    $('#bcNow').textContent = 'PCM ' + r.n;
    var df = {};
    D.forEach(function (x) { x.tags.forEach(function (t) { df[t] = (df[t] || 0) + 1; }); });
    // most alike first: the rarer a tag they share, the more it counts
    var sim = D.filter(function (x) { return x !== r && x.k === r.k; }).map(function (x) {
      var s = 0; x.tags.forEach(function (t) { if (r.tags.indexOf(t) > -1) s += Math.log(D.length / df[t]); });
      return [s / Math.sqrt(x.tags.length || 1), x];
    }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 8).map(function (a) { return a[1]; });
    function cnt(i) { return D.filter(function (x) { return x.k === r.k && x.s.indexOf(i) > -1; }).length; }
    var top = r.s.filter(function (i) { return S[i] !== 'Place for a photo'; }).sort(function (a, b) { return cnt(a) - cnt(b); })[0];
    if (top == null) top = r.s[0];
    var found = [];
    if (r.proof) found.push('PCM full-color proof');
    if (r.book) found.push(r.book + ' design book, page' + (/and/.test(r.page) ? 's ' : ' ') + r.page);
    var both = r.proof && r.plate;
    function thumb(src, label, on) { return '<button class="thumb' + (on ? ' on' : '') + '" type="button" data-full="' + src + '" data-label="' + label + '" aria-pressed="' + (on ? 'true' : 'false') + '"><img src="' + src + '" alt=""><span>' + label + '</span></button>'; }
    dp.innerHTML = '<section class="hero mk"><div class="gallery"><button type="button" class="gallery-main' + (r.sh !== 'Flat' ? ' tall' : '') + '" id="galleryMain" aria-label="Enlarge the picture of PCM ' + r.n + '"><img id="mainImg" src="' + big(r) + '" alt="' + esc(alt(r)) + '"><span class="zoom no-print">' + ICON_ZOOM + ' <span>' + (body.classList.contains('pcm-touch') ? 'Tap' : 'Click') + ' to enlarge</span></span></button>' +
      (both ? '<div class="thumbs">' + thumb(r.proof, 'On granite', true) + thumb(r.plate, 'Book drawing', false) + '</div>' : '') +
      '<p class="samp">The names and dates in the picture are samples.</p></div><div class="summary"><div class="kicker">Marker for ' + says(r).toLowerCase() + '</div><h1 class="pnum">PCM ' + r.n + '</h1><div class="ptitle">' + esc(name) + '</div>' + (r.desc ? '<p class="pdesc">' + esc(r.desc) + '</p>' : '') +
      '<ul class="keys"><li><span class="k">Marker</span><span class="v">' + says(r) + ', ' + SHAPE[r.sh] + (r.sh === 'Tall' ? '<small>' + CHECK + '</small>' : '') + '</span></li>' + (r.color ? '<li><span class="k">Granite shown</span><span class="v">' + esc(r.color) + '</span></li>' : '') + '<li><span class="k">Find it in</span><span class="v">' + found.join('<br>') + '</span></li></ul>' +
      '<div class="tagrow no-print"><b>See more designs with</b><div>' + nice(r).slice(0, 6).map(function (t) { return '<a href="' + esc(C.fam('pcm-design-catalog.html?q=' + encodeURIComponent(words(t)))) + '">' + esc(words(t)) + '</a>'; }).join('') + '</div></div>' +
      '<div class="actions no-print"><button class="btn btn-slate" type="button" id="cmpToggle">' + ICON_CMP + ' <span>Add to compare</span></button><button class="btn btn-line" type="button" id="printBtn">' + ICON_PRINT + ' Print this design</button><a class="btn btn-line wide" href="' + esc(C.fam('pcm-lettering.html?from=' + r.n)) + '">Try this in Design Your Lettering</a></div><p class="cmp-msg" id="cmpMsg" role="status"></p>' +
      '<div class="ask no-print"><span>Questions? <b>Martice Morrison</b>, Family Service Director</span><span>206-445-9794</span></div></div></section>' +
      '<div class="print-only">' + foot('PCM ' + r.n + ' · Printed ' + C.today()) + '</div>' +
      '<section class="related no-print"><div class="related-h"><h2>Similar designs</h2><a href="' + esc(C.fam('pcm-design-catalog.html?k=' + encodeURIComponent(kind(r)) + '&s=' + encodeURIComponent(S[top]))) + '">See all ' + cnt(top) + ': ' + esc(S[top]) + ', ' + kind(r).toLowerCase() + '</a></div><div class="rgrid">' +
      sim.map(function (x) { return '<article class="rcard"><a class="rcard-link" href="' + esc(href(x.n)) + '" target="_blank" rel="noopener"><div class="rcard-photo"><img src="' + th(x) + '" alt=""' + tall(x) + ' loading="lazy"></div><div class="rcard-body"><div class="rcard-num">PCM ' + x.n + '<span>' + says(x) + '</span></div><h3 class="rcard-name">' + esc(title(x)) + C.iconExt + '</h3><span class="sr-only"> (opens in a new tab)</span></div></a></article>'; }).join('') + '</div></section>';
    var img = $('#mainImg'), label = both ? 'On granite' : '';
    $('#galleryMain').addEventListener('click', function () { C.lightbox(img.getAttribute('src'), img.alt, 'PCM ' + r.n + ', ' + name + (label ? ', ' + label.toLowerCase() : '')); });
    $$('.thumb', dp).forEach(function (t) {
      t.addEventListener('click', function () {
        img.src = t.getAttribute('data-full'); label = t.getAttribute('data-label');
        $$('.thumb', dp).forEach(function (o) { o.classList.toggle('on', o === t); o.setAttribute('aria-pressed', o === t ? 'true' : 'false'); });
      });
    });
    var btn = $('#cmpToggle');
    function sync() {
      var l = C.picks('pcm'), on = C.has('pcm', String(r.n)), full = !on && l.length >= C.MAX;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-disabled', full ? 'true' : 'false');
      $('span', btn).textContent = on ? 'In compare. Remove' : 'Add to compare';
      $('#cmpMsg').textContent = full ? 'You have 4 designs picked, the most you can compare. Remove one first.' : '';
    }
    btn.addEventListener('click', function () { if (C.has('pcm', String(r.n))) C.remove('pcm', String(r.n)); else C.add('pcm', item(r)); sync(); });
    C.onChange(function (s) { if (s === 'pcm') sync(); });
    sync();
    $('#printBtn').addEventListener('click', function () { loadAll([img.src], function () { C.print(doc.title); }); });
  }

  // ================================================================== COMPARE
  var cp = $('#pcmp');
  if (cp) initCompare();
  function initCompare() {
    var asked = (P.get('items') || '').split(',').map(readNum).filter(function (n, i, a) { return n != null && BY[n] && a.indexOf(n) === i; }).slice(0, C.MAX);
    if (asked.length && asked.join() !== C.picks('pcm').map(function (x) { return x.key; }).join()) C.setPicks('pcm', asked.map(function (n) { return item(BY[n]); }));
    function list() { return C.picks('pcm').map(function (x) { return BY[x.key]; }).filter(Boolean); }
    function draw() {
      var L = list();
      history.replaceState(null, '', location.pathname + (L.length ? '?items=' + L.map(function (r) { return r.n; }).join(',') : '') + (C.FAMILY ? (L.length ? '&' : '?') + 'family' : ''));
      cp.style.setProperty('--c', L.length === 3 ? 3 : 2);
      cp.style.setProperty('--pw', { 1: '5in', 2: '5in', 3: '4.7in', 4: '3.55in' }[L.length] || '5in');
      $('#cmpTitle').textContent = L.length > 1 ? 'Compare ' + L.length + ' designs' : 'Compare designs';
      $('#cmpPrint').disabled = !L.length;
      var hint = '<p>' + (L.length ? 'Pick at least one more design to put beside this one.' : 'Nothing picked yet. Tick <b>Compare</b> on 2 to 4 designs, then come back here.') + '</p><a class="btn btn-slate" href="' + esc(C.fam('pcm-design-catalog.html')) + '">Go to the designs</a>';
      cp.innerHTML = L.map(function (r) {
        return '<figure data-n="' + r.n + '"><button class="big" type="button" aria-label="Enlarge PCM ' + r.n + '"><img src="' + big(r) + '" alt="' + esc(alt(r)) + '"></button><figcaption><div class="nm">PCM ' + r.n + '</div><div class="kd">' + kindSh(r) + '</div><div class="tt">' + esc(title(r)) + '</div>' + (r.sh === 'Tall' ? '<div class="ck">' + CHECK + '</div>' : '') + '<div class="lk"><a href="' + esc(href(r.n)) + '" target="_blank" rel="noopener">Open its page<span class="sr-only"> for PCM ' + r.n + ' (opens in a new tab)</span></a><button type="button" class="rm">Remove<span class="sr-only"> PCM ' + r.n + '</span></button></div></figcaption></figure>';
      }).join('') + (L.length < 2 ? '<div class="cmp-empty">' + hint + '</div>' : '');
    }
    cp.addEventListener('click', function (e) {
      var f = e.target.closest('figure'); if (!f) return;
      var r = BY[f.getAttribute('data-n')];
      if (e.target.closest('.rm')) { C.remove('pcm', String(r.n)); $('#cmpTitle').focus(); return; }
      if (e.target.closest('.big')) C.lightbox(big(r), alt(r), 'PCM ' + r.n + ', ' + title(r));
    });
    $('#cmpPrint').addEventListener('click', function () {
      var L = list(); if (!L.length) return;
      loadAll(L.map(big), function () { C.print('PCM Compare ' + L.map(function (r) { return r.n; }).join(' vs ') + ' - Bonney Watson'); });
    });
    C.onChange(function (s) { if (s === 'pcm') draw(); });
    draw();
  }

  // ================================================================== DESIGN ELEMENTS
  var E = [], codeKey = {};
  function ck(v) { return toks(v).map(function (w) { return /^\d+$/.test(w) ? String(+w) : w; }).join(' ').replace(/([a-z])(\d)/g, '$1 $2'); }   // "bass 1", "BASS001" and "BASS 001" are one code
  function codeOf(v) { return codeKey[ck(v)] || codeKey[ck(String(v).replace(/([a-z])(\d)/gi, '$1 $2'))]; }
  function codesLike(v) { var k = ck(String(v).replace(/([a-z])(\d)/gi, '$1 $2')); return E.filter(function (e) { return e.key.indexOf(k) === 0; }).concat(E.filter(function (e) { return e.key.indexOf(' ' + k) > 0; })); }
  var goToCode = function () {};
  var eg = $('#elGrid');
  if (EL) EL.e.forEach(function (a) {
    var e = { code: a[0], c: a[1], tags: EL.t[a[2]].split(' '), img: 'pcm-element-images/' + EL.c[a[1]][1] + '/' + a[3] + '.png' };
    e.key = ck(e.code); codeKey[e.key] = e; E.push(e);
  });
  if (eg) initElements();
  function initElements() {
    var STEP = 48, shown = STEP, q = P.get('q') || '', cat = -1, L = [], find = engine(E, function (e) { return toks(e.code).concat(toks(EL.c[e.c][0])); }, function (e) { return e.tags; }, EL.y);
    EL.c.forEach(function (c, i) { if (c[1] === P.get('kind')) cat = i; });
    if (cat < 0 && !q) cat = 0;
    var search = $('#searchInput'); search.value = q;
    var set = initSheet();
    function card(e) { return '<button class="elcard" type="button" data-code="' + esc(e.code) + '" aria-label="Enlarge ' + esc(e.code) + '"><span class="im"><img src="' + esc(e.img) + '" alt="" loading="lazy"></span><b>' + esc(e.code) + '</b></button>'; }
    function what() { return q.trim() ? '“' + q.trim() + '”' + (cat > -1 ? ' in ' + EL.c[cat][0] : '') : EL.c[cat][0]; }
    function draw() {
      var found = find(q), counts = EL.c.map(function () { return 0; });
      E.forEach(function (e, i) { if (!found || found[i]) counts[e.c]++; });
      if (cat < 0 && !found) cat = 0;
      L = E.filter(function (e, i) { return (!found || found[i]) && (cat < 0 || e.c === cat); });
      var had = doc.activeElement && doc.activeElement.getAttribute('data-kind');
      $('#elKinds').innerHTML = EL.c.map(function (c, i) {
        return '<button type="button" class="facet-opt' + (i === cat ? ' on' : '') + (counts[i] ? '' : ' cr-zero') + '" data-kind="' + i + '" aria-pressed="' + (i === cat ? 'true' : 'false') + '"' + (counts[i] || i === cat ? '' : ' disabled') + '><span class="t">' + esc(c[0]) + '</span><span class="facet-opt-count">' + counts[i] + '</span></button>';
      }).join('');
      if (had != null) { var hb = $('#elKinds [data-kind="' + had + '"]'); if (hb) hb.focus({ preventScroll: true }); }
      var ch = q.trim() ? [chip('data-chip="q"', '&ldquo;' + esc(q.trim()) + '&rdquo;')].concat(cat > -1 ? [chip('data-chip="kind"', esc(EL.c[cat][0]))] : []) : [];
      $('#crChips').innerHTML = ch.length ? ch.join('') + '<button class="clear" type="button" data-chip="all">Clear all</button>' : '';
      $('#mFilterN').textContent = '(' + (ch.length || 1) + ')';
      $('#filterCount').innerHTML = '<b>' + num(L.length) + '</b> ' + (q.trim() ? plural(L.length, 'element', 'elements') : esc(EL.c[cat][0].toLowerCase()));
      $('#printThese').disabled = !L.length; $('#pn').textContent = num(L.length);
      $('#sideDone').textContent = 'Show ' + num(L.length) + ' ' + plural(L.length, 'element', 'elements');
      $('#crEmpty').hidden = L.length > 0;
      if (!L.length && q.trim() && cat > -1 && find(q).some(Boolean)) { $('#crEmptyText').textContent = 'Nothing in ' + EL.c[cat][0] + ' matches. Another kind does: pick it on the left, or clear the search.'; }
      else $('#crEmptyText').textContent = 'No design elements match that search. Try one plain word, like rose, truck or cross.';
      eg.innerHTML = L.slice(0, shown).map(card).join('');
      more();
      var u = [];
      if (q.trim()) u.push('q=' + encodeURIComponent(q.trim()));
      if (cat > -1 && (cat || q.trim())) u.push('kind=' + EL.c[cat][1]);
      if (C.FAMILY) u.push('family');
      history.replaceState(null, '', location.pathname + (u.length ? '?' + u.join('&') : ''));
    }
    function more() {
      var left = L.length - shown;
      $('#more').innerHTML = left > 0 ? '<span>Showing ' + shown + ' of ' + num(L.length) + '</span><button class="btn btn-line" type="button" id="moreBtn">Show ' + Math.min(STEP, left) + ' more</button>' : '';
    }
    goToCode = function (e) {
      q = ''; search.value = ''; cat = e.c; shown = STEP;
      var at = E.filter(function (x) { return x.c === cat; }).indexOf(e);
      shown = Math.max(STEP, Math.ceil((at + 1) / STEP) * STEP);
      draw();
      var b = $$('.elcard', eg)[at];
      $$('.elcard.hit').forEach(function (x) { x.classList.remove('hit'); });
      b.classList.add('hit');
      b.scrollIntoView({ block: 'center' });
      b.focus({ preventScroll: true });
    };
    // a search looks in every kind; picking a kind narrows it
    search.addEventListener('input', function () { var was = q.trim(); q = this.value; if (q.trim() && !was) cat = -1; shown = STEP; draw(); });
    $('#elKinds').addEventListener('click', function (e) {
      var b = e.target.closest('[data-kind]'); if (!b) return;
      var i = +b.getAttribute('data-kind');
      cat = i === cat && q.trim() ? -1 : i; shown = STEP; draw();
      if (body.classList.contains('cr-filters-open')) set(false);
    });
    function clear() { q = ''; search.value = ''; cat = Math.max(cat, 0); shown = STEP; draw(); }
    $('#crChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-chip]'); if (!b) return;
      if (b.getAttribute('data-chip') === 'kind') { cat = -1; shown = STEP; draw(); } else clear();
    });
    $('#crEmptyClear').addEventListener('click', clear);
    $('#more').addEventListener('click', function (e) {
      if (!e.target.closest('#moreBtn')) return;
      var from = shown; shown += STEP;
      eg.insertAdjacentHTML('beforeend', L.slice(from, shown).map(card).join(''));
      more();
      if (eg.children[from]) eg.children[from].focus({ preventScroll: true });
    });
    eg.addEventListener('click', function (e) {
      var b = e.target.closest('.elcard'); if (!b) return;
      var x = codeOf(b.getAttribute('data-code'));
      C.lightbox(x.img, x.code, x.code + ', ' + EL.c[x.c][0]);
    });
    function buildSheet() {
      return sheet(L, 30, 'Design Elements', what(), function (e) { return '<div class="fp-item"><div class="fp-pic"><img src="' + esc(e.img) + '" alt=""></div><b>' + esc(e.code) + '</b></div>'; }, 'fp-elements');
    }
    $('#printThese').addEventListener('click', function () { if (L.length) { buildSheet(); printSheet(this, 'PCM Elements ' + L.length + ' - ' + what().replace(/[“”]/g, '') + ' - Bonney Watson'); } });
    window.bwPcmElements = { list: function () { return L.map(function (e) { return e.code; }); }, buildSheet: buildSheet };   // for the test suite
    draw();
    if (P.get('code')) { var hit = codeOf(P.get('code')); if (hit) goToCode(hit); else { goto_.value = P.get('code'); goto_.form.requestSubmit(); } }
  }

  // ================================================================== DESIGN YOUR LETTERING
  var fr = $('#from');
  if (fr) {
    var x = BY[readNum(P.get('from'))];
    if (x) {
      window.bwPcmFrom = { n: x.n, k: x.k };
      fr.innerHTML = '<img src="' + big(x) + '" alt="' + esc(alt(x)) + '"' + tall(x) + '><div class="t"><b>PCM ' + x.n + '</b>' + esc(title(x)) + '. Keep it in view while you try names and lettering below. The preview draws the lettering, not the artwork.</div><a class="btn btn-line" href="' + esc(href(x.n)) + '">Back to PCM ' + x.n + '</a>';
    } else fr.remove();
  }

  // ================================================================== PHOTOS, SIZES
  var ph = $('.phgrid');
  if (ph) ph.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-full]'); if (!b) return;
    C.lightbox(b.getAttribute('data-full'), $('img', b).alt, b.getAttribute('data-cap'));
  });
})();
