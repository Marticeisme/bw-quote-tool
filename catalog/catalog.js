/* Catalog refresh (Martice 12/21). One small file for the catalog pages, every product
   page and catalog/compare.html:
     - compare picks, kept in localStorage so the tray matches in every tab and after a reload
     - the compare tray, the product page's "Add to compare", the compare page itself
     - the catalog sidebar (open/close groups, live counts, chips, empty state, phone sheet)
     - click to enlarge, gallery thumbnails, "Viewed" marks, print with a proper file name
     - ?family: hidden navigation carries over to every catalog link (it is not access control)
   No framework, no build step. */
(function () {
  'use strict';
  var MAX = 4;
  var doc = document, body = doc.body, html = doc.documentElement;
  var FAMILY = html.classList.contains('family-view');
  var NOUNS = { caskets: ['casket', 'caskets', 'a casket'], urns: ['urn', 'urns', 'an urn'], keepsakes: ['keepsake', 'keepsakes', 'a keepsake'], flowers: ['arrangement', 'arrangements', 'an arrangement'], pcm: ['design', 'designs', 'a design'] };
  var HOME = { caskets: 'all-caskets.html', urns: 'urns-guide.html', keepsakes: 'keepsake-urns-guide.html', flowers: 'sympathy-flowers.html', pcm: 'pcm-design-catalog.html' };
  var ICON_X = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var ICON_EXT = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';

  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var tray = $('#compareTray');
  var ROOT = (body.getAttribute('data-root') != null ? body.getAttribute('data-root') : (tray && tray.getAttribute('data-root'))) || '';

  // The "Print these" heading shows this logo only in print, and the browser could start the print before it had loaded it.
  // Loading it with the page keeps it ready.
  (window.bwPrintLogo = new Image()).src = ROOT + 'catalog/logo-slate.svg';

  // ---------------------------------------------------------------- family links
  function fam(href) {
    if (!FAMILY || !href || /^(#|[a-z]+:|\/\/)/i.test(href) || /[?&]family(=|&|$)/.test(href)) return href;
    var h = href.split('#');
    h[0] += (h[0].indexOf('?') > -1 ? '&' : '?') + 'family';
    return h.join('#');
  }
  function famLinks(root) { if (FAMILY) $$('a[href]', root).forEach(function (a) { a.setAttribute('href', fam(a.getAttribute('href'))); }); }

  // ---------------------------------------------------------------- storage
  function load(key, dflt) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? dflt : v; } catch (e) { return dflt; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode: picks last for this page only */ } }
  var memo = {};
  function picks(store) { var v = load('bw-compare-v1:' + store, null); if (!Array.isArray(v)) v = memo[store] || []; return v.filter(function (x) { return x && x.key; }).slice(0, MAX); }
  function setPicks(store, list) { memo[store] = list.slice(0, MAX); save('bw-compare-v1:' + store, memo[store]); changed(store); }
  function has(store, key) { return picks(store).some(function (x) { return x.key === key; }); }
  function add(store, item) { var l = picks(store); if (l.length >= MAX || has(store, item.key)) return false; l.push(item); setPicks(store, l); return true; }
  function remove(store, key) { setPicks(store, picks(store).filter(function (x) { return x.key !== key; })); }
  var listeners = [];
  function changed(store) { listeners.forEach(function (fn) { fn(store); }); }
  window.addEventListener('storage', function (e) {
    if (e.key && e.key.indexOf('bw-compare-v1:') === 0) changed(e.key.split(':')[1]);
  });
  function compareHref(store, list) {
    // marker designs have their own compare page: big pictures, never a spec table
    if (store === 'pcm') return fam(ROOT + 'pcm-compare.html' + (list.length ? '?items=' + list.map(function (x) { return encodeURIComponent(x.key); }).join(',') : ''));
    return fam(ROOT + 'catalog/compare.html?type=' + store + (list.length ? '&items=' + list.map(function (x) { return encodeURIComponent(x.key); }).join(',') : ''));
  }

  // ---------------------------------------------------------------- print with a file name
  function printWithTitle(title) {
    var old = doc.title;
    doc.title = title.replace(/[\\\/:*?"<>|]/g, ' - ').replace(/\s+/g, ' ').replace(/( - )+/g, ' - ').trim();
    var faces = ['600 1em "Cormorant Garamond"', '400 1em "Source Sans 3"', '600 1em "Source Sans 3"', '700 1em "Source Sans 3"']
      .map(function (f) { return doc.fonts && doc.fonts.load ? doc.fonts.load(f).catch(function () {}) : null; });
    var go = function () { if (go.done) return; go.done = true; window.print(); };
    Promise.all(faces).then(function () { setTimeout(go, 100); });
    setTimeout(go, 1500);
    window.addEventListener('afterprint', function h() { doc.title = old; window.removeEventListener('afterprint', h); });
  }
  window.bwCatalogPrint = printWithTitle;
  function today() { return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
  $$('.print-date').forEach(function (e) { e.textContent = 'Printed ' + today(); });

  // ---------------------------------------------------------------- lightbox (click to enlarge)
  var lb, lbImg, lbCap, lbReturn;
  function lightbox(src, alt, caption) {
    if (!lb) {
      lb = doc.createElement('div');
      lb.className = 'cr-lightbox';
      lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Enlarged photo');
      lb.innerHTML = '<button type="button" class="lb-close" aria-label="Close enlarged photo">' + ICON_X + '</button><figure><img alt=""><figcaption></figcaption></figure>';
      body.appendChild(lb);
      lbImg = $('img', lb); lbCap = $('figcaption', lb);
      lb.addEventListener('click', function (e) { if (e.target === lb || e.target.closest('.lb-close')) closeLb(); });
      lb.addEventListener('keydown', function (e) { if (e.key === 'Tab') { e.preventDefault(); $('.lb-close', lb).focus(); } });
    }
    lbReturn = doc.activeElement;
    lbImg.src = src; lbImg.alt = alt || ''; lbCap.textContent = caption || '';
    lb.classList.add('open');
    $('.lb-close', lb).focus();
  }
  function closeLb() { if (lb && lb.classList.contains('open')) { lb.classList.remove('open'); if (lbReturn && lbReturn.focus) lbReturn.focus(); return true; } return false; }
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && closeLb()) e.stopPropagation(); }, true);

  // ---------------------------------------------------------------- compare tray
  function renderTray() {
    if (!tray) return;
    var store = tray.getAttribute('data-store');
    var n = NOUNS[store];
    var list = picks(store);
    var filled = $('#compareTrayItems'), empty = $('#compareTrayEmpty');
    filled.innerHTML = list.map(function (x) {
      return '<div class="slot"><img src="' + esc(ROOT + x.img) + '" alt=""><div><div class="nm">' + esc(x.name) + '</div><div class="pr">' + esc(x.price) +
        '</div></div><button type="button" class="rm" data-key="' + esc(x.key) + '" aria-label="Remove ' + esc(x.name) + ' from compare">' + ICON_X + '</button></div>';
    }).join('');
    var e = '';
    for (var i = list.length; i < MAX; i++) e += '<div class="slot empty">Add ' + n[2] + '</div>';
    empty.innerHTML = e;
    $('#compareCount').textContent = String(list.length);
    var open = $('#compareOpenBtn');
    open.setAttribute('href', compareHref(store, list));
    if (list.length < 2) { open.setAttribute('aria-disabled', 'true'); $('#compareOpenLabel').textContent = 'Pick 2 to compare'; }
    else { open.removeAttribute('aria-disabled'); $('#compareOpenLabel').textContent = 'Compare ' + list.length; }
    $('#compareTrayMsg').textContent = list.length >= MAX ? '4 picked, the most you can compare. Remove one to add another.' : '';
    tray.classList.toggle('visible', list.length > 0);
    body.classList.toggle('cr-tray-on', list.length > 0);
  }
  if (tray) {
    var store0 = tray.getAttribute('data-store');
    tray.addEventListener('click', function (e) {
      var rm = e.target.closest('.rm');
      if (rm) { remove(store0, rm.getAttribute('data-key')); return; }
      if (e.target.closest('#compareClearBtn')) { setPicks(store0, []); return; }
      var open = e.target.closest('#compareOpenBtn');
      if (open && open.getAttribute('aria-disabled') === 'true') e.preventDefault();
    });
    listeners.push(function (s) { if (s === store0) renderTray(); });
    renderTray();
  }

  // ---------------------------------------------------------------- shared with catalog/pcm.js (the PCM marker pages)
  window.bwCatalog = { MAX: MAX, FAMILY: FAMILY, ROOT: ROOT, picks: picks, setPicks: setPicks, add: add, remove: remove, has: has,
    onChange: function (fn) { listeners.push(fn); }, compareHref: compareHref, fam: fam, famLinks: famLinks,
    lightbox: lightbox, print: printWithTitle, today: today, iconX: ICON_X, iconExt: ICON_EXT };

  // ---------------------------------------------------------------- viewed marks
  function viewed() { return load('bw-viewed-v1', []); }

  // =================================================================== CATALOG PAGE
  var cat = $('.cat');
  if (cat && cat.getAttribute('data-store') !== 'pcm') initCatalog();   // the marker pages draw their own cards (catalog/pcm.js)
  function initCatalog() {
    var store = cat.getAttribute('data-store');
    var noun = cat.getAttribute('data-noun'), nouns = cat.getAttribute('data-nouns');
    var cards = $$('.product-card');
    var total = cards.length;
    function keyOf(card) { return (card.getAttribute('data-href') || '').replace(/\.html$/, ''); }
    function itemOf(card) {
      var img = $('.product-img img', card), meta = $('.product-meta', card);
      return { key: keyOf(card), name: ($('.product-name', card) || {}).textContent.trim(), price: ($('.product-price', card) || {}).textContent.trim(),
               img: img ? img.getAttribute('src') : '', href: card.getAttribute('data-href'), item: meta ? meta.textContent.trim() : '' };
    }
    famLinks(doc);

    // compare checkboxes
    function syncCards() {
      var list = picks(store), full = list.length >= MAX;
      var keys = {}; list.forEach(function (x) { keys[x.key] = 1; });
      cards.forEach(function (c) {
        var cb = $('.compare-cb', c); if (!cb) return;
        var on = !!keys[keyOf(c)];
        cb.checked = on; cb.disabled = !on && full;
        c.classList.toggle('picked', on);
        var lbl = cb.nextElementSibling; if (lbl) lbl.textContent = on ? 'Comparing' : 'Compare';
        cb.setAttribute('aria-label', (on ? 'Comparing ' : 'Compare ') + itemOf(c).name);
      });
    }
    cards.forEach(function (c) {
      var cb = $('.compare-cb', c); if (!cb) return;
      cb.addEventListener('change', function () {
        if (cb.checked) { if (!add(store, itemOf(c))) cb.checked = false; }
        else remove(store, keyOf(c));
        syncCards();
      });
    });
    listeners.push(function (s) { if (s === store) syncCards(); });
    syncCards();

    // viewed marks
    var seen = {}; viewed().forEach(function (k) { seen[k] = 1; });
    cards.forEach(function (c) { if (seen[keyOf(c)]) c.classList.add('is-viewed'); });

    // grid / list
    var tog = $$('.viewtog button');
    function setView(v) {
      cat.classList.toggle('list-view', v === 'list');
      tog.forEach(function (b) { var on = b.getAttribute('data-view') === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    tog.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-view')); save('bw-view-v1', b.getAttribute('data-view')); }); });
    setView(load('bw-view-v1', 'grid'));

    // sidebar groups: open/close (not the old pop-overs), "show more", hide one-value groups
    var api = window.bwFacetApi;
    var facetEls = $$('#facets .facet');
    var shown = 0;
    facetEls.forEach(function (f) {
      var opts = $$('.facet-opt', f);
      var btn = $('.facet-btn', f);
      var panel = $('.facet-panel', f);
      var id = 'facet-' + f.getAttribute('data-key');
      panel.id = id; btn.setAttribute('aria-controls', id);
      if (opts.length === 1 && +($('.facet-opt-count', opts[0]) || {}).textContent === total) { f.classList.add('cr-hidden'); return; }
      var open = shown < 4 || f.getAttribute('data-key') === 'price' || f.getAttribute('data-key') === 'crem';
      shown++;
      f.classList.toggle('cr-closed', !open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.addEventListener('click', function (e) {
        e.stopImmediatePropagation(); e.preventDefault();
        var closed = f.classList.toggle('cr-closed');
        btn.setAttribute('aria-expanded', closed ? 'false' : 'true');
      }, true);
      if (opts.length > 7 && f.getAttribute('data-key') !== 'price') {
        opts.slice(6).forEach(function (o) { o.classList.add('cr-more'); });
        var more = doc.createElement('button');
        more.type = 'button'; more.className = 'cr-morebtn';
        more.textContent = 'Show ' + (opts.length - 6) + ' more';
        more.setAttribute('aria-expanded', 'false');
        more.addEventListener('click', function () {
          var all = f.classList.toggle('cr-showall');
          more.textContent = all ? 'Show fewer' : 'Show ' + (opts.length - 6) + ' more';
          more.setAttribute('aria-expanded', all ? 'true' : 'false');
        });
        panel.appendChild(more);
      }
    });

    // live counts, chips, empty state: run after every filter pass
    var search = $('#searchInput');
    var countEl = $('#filterCount');
    countEl.setAttribute('aria-live', 'polite');
    function q() { return (search.value || '').trim().toLowerCase().replace(/^#\s*/, ''); }
    function passSearch(card, qq) {
      if (!qq) return true;
      return (card.getAttribute('data-name') || '').indexOf(qq) > -1 || (card.getAttribute('data-item') || '').indexOf(qq) > -1 ||
        (card.getAttribute('data-search') || '').indexOf(qq) > -1;
    }
    function passFacets(card, skip) {
      if (!api) return true;
      for (var i = 0; i < api.facets.length; i++) {
        var f = api.facets[i]; if (f.key === skip) continue;
        var sel = api.selected[f.key];
        if (Object.keys(sel).length && !api.vals(f, card).some(function (v) { return sel[v]; })) return false;
      }
      return true;
    }
    function after(visible) {
      var qq = q();
      if (api) {
        api.facets.forEach(function (f) {
          var el = $('#facets .facet[data-key="' + f.key + '"]'); if (!el) return;
          var counts = {};
          api.cards.forEach(function (card) {
            if (!passSearch(card, qq) || !passFacets(card, f.key)) return;
            api.vals(f, card).forEach(function (v) { counts[v] = (counts[v] || 0) + 1; });
          });
          $$('.facet-opt', el).forEach(function (o) {
            var inp = $('input', o), n = counts[inp.value] || 0;
            $('.facet-opt-count', o).textContent = n;
            o.classList.toggle('cr-zero', !n && !inp.checked);
            inp.disabled = !n && !inp.checked;
          });
        });
      }
      var filtered = visible !== total;
      countEl.innerHTML = '<b>' + visible + '</b>' + (filtered ? ' of ' + total : '') + ' ' + (visible === 1 && !filtered ? noun : nouns);
      // chips
      var chips = $('#crChips'), html2 = '', n = 0;
      if (qq) { html2 += '<button type="button" class="chip" data-chip="search">Search: ' + esc(search.value.trim()) + '<span class="x">' + ICON_X + '</span><span class="sr-only">, remove</span></button>'; n++; }
      $$('#facets .facet-opt input:checked').forEach(function (i) {
        html2 += '<button type="button" class="chip" data-chip="facet" data-val="' + esc(i.value) + '" data-key="' + esc(i.closest('.facet').getAttribute('data-key')) + '">' +
          esc(i.value) + '<span class="x">' + ICON_X + '</span><span class="sr-only">, remove filter</span></button>'; n++;
      });
      if (n) html2 += '<button type="button" class="clear" data-chip="all">Clear all</button>';
      chips.innerHTML = html2;
      $('#crEmpty').hidden = visible !== 0;
      var mf = $('#mFilterN'); if (mf) mf.textContent = n ? String(n) : '';
      var done = $('#sideDone'); if (done) done.textContent = 'Show ' + visible + ' ' + (visible === 1 ? noun : nouns);
    }
    function clearAll() { search.value = ''; if (window.clearFacets) window.clearFacets(); else if (window.filterCards) window.filterCards(); }
    $('#crChips').addEventListener('click', function (e) {
      var c = e.target.closest('[data-chip]'); if (!c) return;
      var kind = c.getAttribute('data-chip');
      if (kind === 'all') return clearAll();
      if (kind === 'search') { search.value = ''; window.filterCards(); return; }
      var inp = $$('#facets .facet[data-key="' + c.getAttribute('data-key') + '"] .facet-opt input').filter(function (i) { return i.value === c.getAttribute('data-val'); })[0];
      if (inp) { inp.checked = false; inp.dispatchEvent(new Event('change')); }
    });
    $('#crEmptyClear').addEventListener('click', clearAll);
    var orig = window.bwUpdateFilterPrintBtn;
    window.bwUpdateFilterPrintBtn = function (n) { if (orig) orig(n); after(n); };
    after(cards.filter(function (c) { return c.style.display !== 'none'; }).length);

    // phone: the sidebar becomes a sheet
    var side = $('#catSide'), mbtn = $('#mFilterBtn');
    function sheet(open) {
      body.classList.toggle('cr-filters-open', open);
      if (mbtn) mbtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true'); $('#sideClose').focus(); }
      else { side.removeAttribute('role'); side.removeAttribute('aria-modal'); if (mbtn && window.matchMedia('(max-width:900px)').matches) mbtn.focus(); }
    }
    if (mbtn) mbtn.addEventListener('click', function () { sheet(true); });
    $('#sideClose').addEventListener('click', function () { sheet(false); });
    $('#sideDone').addEventListener('click', function () { sheet(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('cr-filters-open')) sheet(false); });
  }

  // =================================================================== PRODUCT PAGE
  var prodData = body.getAttribute('data-product');
  if (prodData) initProduct(JSON.parse(prodData));
  function initProduct(p) {
    famLinks(doc);
    var store = p.store;
    var n = NOUNS[store];
    // viewed
    var v = viewed().filter(function (k) { return k !== p.key; }); v.unshift(p.key); save('bw-viewed-v1', v.slice(0, 300));
    // back: to the catalog this tab came from, when there is one
    try {
      var ref = doc.referrer && new URL(doc.referrer);
      if (ref && ref.origin === location.origin && /(caskets|urns-guide|keepsake-urns-guide|cremation-containers-rental-caskets|sympathy-flowers)\.html$/.test(ref.pathname)) {
        var b = $('#backLink'); b.setAttribute('href', fam(ref.pathname.split('/').pop() + ref.search).replace(/^/, ROOT));
        var nm = { 'all-caskets.html': 'caskets', 'metal-caskets.html': 'metal caskets', 'wood-caskets.html': 'wood caskets',
                   'cremation-containers-rental-caskets.html': 'cremation &amp; rental', 'urns-guide.html': 'urns', 'keepsake-urns-guide.html': 'keepsakes', 'sympathy-flowers.html': 'sympathy flowers' }[ref.pathname.split('/').pop()];
        if (nm) b.lastChild.nodeValue = ' Back to ' + nm.replace('&amp;', '&');
      }
    } catch (e) { /* no referrer: keep the default */ }
    // compare toggle
    var btn = $('#cmpToggle'), msg = $('#cmpMsg');
    function sync(note) {
      var list = picks(store), on = has(store, p.key);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      $('span', btn).textContent = on ? 'In compare, click to remove' : 'Add to compare';
      btn.setAttribute('aria-disabled', !on && list.length >= MAX ? 'true' : 'false');
      var cmpLink = list.length >= 2 ? ' <a href="' + esc(compareHref(store, list)) + '" target="_blank" rel="noopener">Compare ' + list.length + ' now<span class="sr-only"> (opens in a new tab)</span></a>' : '';
      if (note) msg.innerHTML = note + cmpLink;
      else if (!on && list.length >= MAX) msg.innerHTML = 'You have 4 ' + n[1] + ' picked, the most you can compare. Remove one first.' + cmpLink;
      else msg.innerHTML = on ? (list.length + ' of 4 picked.' + cmpLink) : '';
    }
    btn.addEventListener('click', function () {
      if (has(store, p.key)) { remove(store, p.key); sync('Removed from compare.'); return; }
      if (!add(store, { key: p.key, name: p.name, price: p.price, img: p.img, href: p.href, item: p.item })) { sync(); return; }
      sync('Added. ' + picks(store).length + ' of 4 picked.');
    });
    listeners.push(function (s) { if (s === store) sync(); });
    sync();
    // print
    $('#printBtn').addEventListener('click', function () { printWithTitle(doc.title); });
    // gallery + enlarge
    var main = $('#galleryMain'), img = $('#mainImg'), label = $('#galleryLabel');
    main.addEventListener('click', function () { lightbox(img.getAttribute('src'), img.alt, p.name + (label.textContent ? ', ' + label.textContent : '')); });
    if (window.matchMedia('(hover: none)').matches) $$('.zoom-t').forEach(function (z) { z.textContent = 'Tap to enlarge'; });
    $$('.thumb').forEach(function (t) {
      t.addEventListener('click', function () {
        img.src = t.getAttribute('data-full');
        label.textContent = t.getAttribute('data-label') || '';
        $$('.thumb').forEach(function (o) { o.classList.toggle('on', o === t); o.setAttribute('aria-pressed', o === t ? 'true' : 'false'); });
      });
    });
  }

  // =================================================================== COMPARE PAGE
  if (body.classList.contains('cmp-page')) initCompare();
  function initCompare() {
    var params = new URLSearchParams(location.search);
    var store = params.get('type');
    if (store === 'pcm') { location.replace(compareHref('pcm', picks('pcm'))); return; }
    if (!NOUNS[store]) store = 'caskets';
    var n = NOUNS[store];
    var mount = $('#cmpMount');
    var s = doc.createElement('script');
    s.src = 'data-' + store + '.js';
    s.onload = function () { start(window.BW_COMPARE_DATA[store] || {}); };
    s.onerror = function () { mount.innerHTML = '<div class="cmp-empty"><p>The product list did not load. Reload the page to try again.</p></div>'; };
    doc.head.appendChild(s);

    function start(DATA) {
      var view = 'specs', onlyDiff = false;
      var fromUrl = (params.get('items') || '').split(',').map(decodeURIComponent).filter(function (k) { return DATA[k]; }).slice(0, MAX);
      if (fromUrl.length) {
        var cur = picks(store).map(function (x) { return x.key; }).join(',');
        if (cur !== fromUrl.join(',')) setPicks(store, fromUrl.map(item));
      }
      function item(k) { var d = DATA[k]; return { key: k, name: d.name, price: d.price, img: d.img, href: d.href, item: d.item || d.maker }; }
      function keys() { return picks(store).map(function (x) { return x.key; }).filter(function (k) { return DATA[k]; }); }
      $('#cmpTitle').textContent = 'Compare ' + n[1];
      var back = $('#backLink');
      back.setAttribute('href', fam(ROOT + HOME[store]));
      back.lastChild.nodeValue = ' Back to ' + n[1];
      // Sympathy Flowers: the florist's credit and logo, on screen and in print (the text comes with the data file)
      var credit = store === 'flowers' && window.BW_COMPARE_CREDIT;
      if (credit) {
        var cd = doc.createElement('div');
        cd.className = 'florist';
        cd.innerHTML = '<img src="' + esc(ROOT + credit.logo) + '" alt="' + esc(credit.name) + '"><p><b>Flowers by ' + esc(credit.name) + '</b>' + esc(credit.text) + '</p>';
        $('#cmpLegend').lastChild.nodeValue = ' Highlighted rows are different.';
        mount.parentNode.insertBefore(cd, $('#cmpLegend'));
      }
      var tabs = $$('.tabs button'), tog = $('#diffToggle');
      tabs.forEach(function (t) { t.addEventListener('click', function () { view = t.getAttribute('data-view'); draw(); }); });
      tog.addEventListener('click', function () { onlyDiff = !onlyDiff; draw(); });
      $('#cmpPrint').addEventListener('click', function () {
        var ks = keys(); if (!ks.length) return;
        printWithTitle('Compare ' + ks.map(function (k) { return DATA[k].name; }).join(' vs ') + ' ' + view + ' - Bonney Watson');
      });
      mount.addEventListener('click', function (e) {
        var rm = e.target.closest('[data-remove]');
        if (rm) { remove(store, rm.getAttribute('data-remove')); return; }
        var ph = e.target.closest('[data-enlarge]');
        if (ph) { var d = DATA[ph.getAttribute('data-enlarge')]; lightbox(ROOT + d.big, d.name, d.name + ', ' + d.price); }
      });
      listeners.push(function (st) { if (st === store) draw(); });
      draw();

      function norm(v) { return String(v || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
      function draw() {
        var ks = keys();
        history.replaceState(null, '', '?type=' + store + (ks.length ? '&items=' + ks.map(encodeURIComponent).join(',') : '') + (FAMILY ? '&family' : ''));
        tabs.forEach(function (t) { t.setAttribute('aria-selected', t.getAttribute('data-view') === view ? 'true' : 'false'); });
        tog.setAttribute('aria-checked', onlyDiff ? 'true' : 'false');
        tog.hidden = view !== 'specs';
        $('#cmpLegend').hidden = view !== 'specs' || ks.length < 2;
        $('#cmpPrint').disabled = !ks.length;
        var allMetal = ks.every(function (k) { return DATA[k].kind === 'metal' || DATA[k].kind === 'wood'; });
        $('#cmpSheetTitle').textContent = store === 'caskets' ? (allMetal ? 'Casket Comparison' : 'Casket and Container Comparison') : ({ urns: 'Urn Comparison', flowers: 'Sympathy Flowers Comparison' }[store] || 'Keepsake Comparison');
        doc.title = 'Compare ' + n[1] + ' - Bonney Watson';
        if (!ks.length) {
          mount.innerHTML = '<div class="cmp-empty"><p>Nothing picked yet. Tick <b>Compare</b> on 2 to 4 ' + n[1] + ' in the catalog, then come back here.</p>' +
            '<a class="btn btn-slate" href="' + esc(fam(ROOT + HOME[store])) + '">Go to the ' + n[1] + '</a></div>';
          return;
        }
        var cols = ks.length + (ks.length < MAX ? 1 : 0);
        if (view === 'photos') {
          mount.innerHTML = '<div class="cphotos" style="--n:' + Math.min(ks.length, 4) + '">' + ks.map(function (k) {
            var d = DATA[k];
            return '<figure><button type="button" data-enlarge="' + esc(k) + '" aria-label="Enlarge photo of ' + esc(d.name) + '"><img src="' + esc(ROOT + d.big) + '" alt="' + esc(d.name) + '"></button>' +
              (d.engr ? '<p class="engr-note">' + esc(d.engr) + '</p>' : '') +
              '<figcaption><div class="nm">' + esc(d.name) + '</div><div class="pr">' + esc(d.price) + '</div></figcaption></figure>';
          }).join('') + '</div>';
          return;
        }
        var hdr = '<div class="crow hdr" style="--n:' + cols + ';--m:' + ks.length + '"><div><span class="sr-only">Product</span></div>' + ks.map(function (k) {
          var d = DATA[k];
          return '<div><button type="button" class="chdr-photo" data-enlarge="' + esc(k) + '" aria-label="Enlarge photo of ' + esc(d.name) + '" style="border:0;padding:0;width:100%;cursor:zoom-in"><img src="' + esc(ROOT + d.img) + '" alt=""></button>' +
            '<div class="chdr-name">' + esc(d.name) + '</div>' + (d.item ? '<div class="chdr-item">#' + esc(d.item) + '</div>' : (d.maker ? '<div class="chdr-item">' + esc(d.maker) + '</div>' : '')) +
            '<div class="chdr-price">' + esc(d.price) + '</div><div class="chdr-links"><a href="' + esc(fam(ROOT + d.href)) + '" target="_blank" rel="noopener">View page ' + ICON_EXT +
            '<span class="sr-only"> for ' + esc(d.name) + ' (opens in a new tab)</span></a><button type="button" data-remove="' + esc(k) + '">Remove<span class="sr-only"> ' + esc(d.name) + '</span></button></div></div>';
        }).join('') + (ks.length < MAX ? '<div class="addcol"><div class="addslot"><a href="' + esc(fam(ROOT + HOME[store])) + '">+ Add ' + n[2] + '</a>Pick one from the catalog. Up to 4.</div></div>' : '') + '</div>';
        // rows: union of labels, in each group's own order
        var groups = [];
        ks.forEach(function (k) {
          DATA[k].groups.forEach(function (g) {
            var G = groups.filter(function (x) { return x.name === g[0]; })[0];
            if (!G) { G = { name: g[0], labels: [] }; groups.push(G); }
            g[1].forEach(function (r) { if (G.labels.indexOf(r[0]) < 0) G.labels.push(r[0]); });
          });
        });
        function val(k, gname, label) {
          var g = DATA[k].groups.filter(function (x) { return x[0] === gname; })[0];
          var r = g && g[1].filter(function (x) { return x[0] === label; })[0];
          return r ? r[1] : '';
        }
        var body2 = '';
        groups.forEach(function (G) {
          var rows = '', anyDiff = false;
          G.labels.forEach(function (label) {
            var vals = ks.map(function (k) { return val(k, G.name, label); });
            if (vals.every(function (x) { return !x; })) return;
            var diff = ks.length > 1 && vals.map(norm).some(function (x, i, a) { return x !== a[0]; });
            anyDiff = anyDiff || diff;
            rows += '<div class="crow' + (diff ? ' diff' : ' same') + '" style="--n:' + cols + ';--m:' + ks.length + '"><div>' + esc(label) + '</div>' +
              vals.map(function (x) { return '<div>' + (x ? esc(x) : '<span class="dash" aria-label="none">-</span>') + '</div>'; }).join('') + (ks.length < MAX ? '<div class="addcol"></div>' : '') + '</div>';
          });
          if (rows) body2 += '<div class="crow group' + (anyDiff ? '' : ' nodiff') + '" style="--n:' + cols + ';--m:' + ks.length + '"><div><span>' + esc(G.name) + '</span></div></div>' + rows;
        });
        var fsets = ks.map(function (k) { return DATA[k].features || []; });
        if (fsets.some(function (f) { return f.length; })) {
          var fdiff = ks.length > 1 && fsets.map(function (f) { return f.slice().sort().join('|'); }).some(function (x, i, a) { return x !== a[0]; });
          body2 += '<div class="crow group' + (fdiff ? '' : ' nodiff') + '" style="--n:' + cols + ';--m:' + ks.length + '"><div><span>Features</span></div></div>' +
            '<div class="crow' + (fdiff ? ' diff' : ' same') + '" style="--n:' + cols + ';--m:' + ks.length + '"><div>' + (store === 'caskets' ? 'Batesville features' : 'Features') + '</div>' + fsets.map(function (fs, i) {
              var others = {}; fsets.forEach(function (o, j) { if (j !== i) o.forEach(function (t) { others[t] = 1; }); });
              return '<div>' + (fs.length ? '<ul class="cfeat">' + fs.map(function (t) { return '<li class="' + (ks.length > 1 && !others[t] ? 'only' : '') + '">' + esc(t) + '</li>'; }).join('') + '</ul>' : '<span class="dash" aria-label="none">-</span>') + '</div>';
            }).join('') + (ks.length < MAX ? '<div class="addcol"></div>' : '') + '</div>';
        }
        mount.innerHTML = '<div class="ctable-wrap" role="region" aria-label="Comparison table" tabindex="0"><div class="ctable' + (onlyDiff ? ' only-diff' : '') + '" style="--n:' + cols + ';--m:' + ks.length + '">' + hdr + body2 + '</div></div>';
      }
    }
  }
})();
