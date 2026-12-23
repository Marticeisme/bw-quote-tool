# -*- coding: utf-8 -*-
"""
The PCM Flat Marker Design Catalog: writes every marker page (Martice 12/22/2026, "yes build
the PCM catalog like the pictures").

    python scripts/pcm_extract.py          # books -> images + data/pcm-catalog.json
    python scripts/pcm_tags.py             # curated subjects -> data/pcm-catalog-tags.json
    python scripts/build_pcm_catalog.py    # data  -> everything below (--check: compare, write nothing)

GENERATED, never edited by hand:
    pcm-design-catalog.html   Designs (the address people already have)
    pcm-elements.html  pcm-lettering.html  pcm-photos.html  pcm-sizes.html   the other tabs
    pcm-design.html           one design, reads its number from the address (?n=1183)
    pcm-compare.html          up to four designs, big pictures, no spec table
    catalog/data-pcm.js  catalog/data-pcm-elements.js
    pcm-card-images/          small card pictures, only when a source picture changed
Edited by hand: catalog/pcm.js, catalog/pcm.css, catalog/pcm-lettering.js, catalog/pcm-lettering.css.
No other builder writes any of these files.

ONE CARD PER PCM NUMBER. The books print 699 designs and PCM's color proofs cover 619; 330
numbers have both, and 699 + 619 - 330 = 988. Where there is a proof it is the main picture
and the book drawing is the second picture on the design's page. All 330 pairs were compared
by eye on 12/22/2026: every pair is the same artwork (often with a different sample name, and
sometimes a photo on the proof). A pair that ever turns out to be two designs goes in
NOT_THE_SAME and stops the build until somebody rules on it. A single proof's file id is NOT
its number: id 1148 is PCM 1448, id 1148-2 is PCM 1148, id 16521 is PCM 1651. The pages show
the number, only the number.

Titles, sentences and tags come from data/pcm-desc-singles.json, data/pcm-desc-companions.json
and, for the 369 designs only a book shows, data/pcm-desc-books.json (keyed by number). Those
369 use the tags in that file ALONE: about 60 of the older ones in data/pcm-subject-tags.json
name something that is not in the picture (12/22/2026). A design with a proof keeps the older
tags of its book drawing too, less the wrong ones listed in NOT_IN_THE_PICTURE. If the books
file is missing, a book design falls back to its older tags and is titled by them.

The card pictures are made FROM the published pictures in pcm-design-images/,
pcm-single-images/ and pcm-companion-images/, which stay exactly as they are (their bytes are
pinned by hash). The photo-masked plates are therefore masked on the cards too.

NO PRICES ANYWHERE. This is a design-lookup surface; the quote is built in the tool.
"""
import hashlib, html, json, os, re, sys

sys.stdout.reconfigure(encoding='utf-8')

DATA = 'data/pcm-catalog.json'
TAGS = 'data/pcm-catalog-tags.json'
SUBJECTS = 'data/pcm-subject-tags.json'
DESC = {'single': 'data/pcm-desc-singles.json', 'companion': 'data/pcm-desc-companions.json',
        'books': 'data/pcm-desc-books.json'}
CARDS = 'pcm-card-images'
CARD_MANIFEST = 'data/pcm-card-images.json'

# Numbers whose proof and book drawing are two different designs. None today (12/22/2026).
NOT_THE_SAME = set()

# PCM prints these two proofs under two numbers each, the very same picture: 245 is 2457 and 258
# is 2458, and the 2011 book lists 2457 and 2458 under Ledgers.
SAME_LEDGER = {245: 2457, 258: 2458}

# PCM 961 is one family design with four names on it. It is found under "Two names" (it is not
# a one-name marker) and says "Four names" wherever its names are described.
NAMES_SHOWN = {961: 'Four names'}

# Older book tags that are not in the picture, on designs that also have a color proof. Found
# 12/22/2026 by checking every older tag that alone put a design under a subject.
NOT_IN_THE_PICTURE = {
    1113: 'mountain', 1125: 'flower', 1143: 'celtic celtic-cross', 1157: 'wheat', 1161: 'angel', 1166: 'bear',
    1177: 'bear', 1225: 'rose', 1264: 'hunting', 1385: 'sports', 1392: 'native-american', 1396: 'deer',
    1439: 'fishing fishing-rod', 2147: 'mary', 2196: 'rose', 2274: 'music', 2301: 'rose', 2307: 'deer',
    2328: 'flower', 2395: 'dog', 2405: 'fishing',
}

# "What it shows": the groups in the left column (the page sorts them by count). A design is in
# a group when it carries any of the group's tags.
SUBJECT_GROUPS = [
    ('Flowers', 'flower rose lily dogwood daisy tulip sunflower floral-spray calla-lily cherry-blossom hibiscus plumeria orchid lotus magnolia iris daffodil'),
    ('Roses', 'rose'),
    ('Crosses', 'cross celtic-cross crucifix'),
    ('Angels', 'angel cherub'),
    ('Jesus and Mary', 'jesus mary sacred-heart'),
    ('Praying hands', 'praying-hands praying'),
    ('Mountains and lakes', 'mountain lake'),
    ('Trees and forest', 'tree pine forest'),
    ('Ocean, boats and beach', 'ocean boat beach sailboat sailing ship lighthouse nautical'),
    ('Birds', 'bird eagle dove hummingbird owl hawk'),
    ('Fishing', 'fishing fishing-rod fish trout salmon bass'),
    ('Deer, bears and wildlife', 'deer elk bear wolf wildlife moose antlers hunting'),
    ('Horses and western', 'horse cowboy western ranching rodeo'),
    ('Dogs and cats', 'dog cat'),
    ('Children and babies', 'child baby teddy-bear toy baby-shoes'),
    ('Hearts and wedding rings', 'heart rings wedding love'),
    ('Military and flags', 'military army navy marines american-flag patriotic soldier veteran'),
    ('Sports', 'sports golf baseball football basketball soccer racing bowling'),
    ('Music', 'music music-note guitar piano'),
    ('Cars, trucks and motorcycles', 'car truck semi-truck trucking motorcycle hot-rod'),
    ('Farming', 'farm farming tractor wheat barn cattle'),
    ('Airplanes', 'airplane aviation'),
    ('Asian designs', 'asian bamboo dragon buddhist'),
    ('Jewish designs', 'jewish star-of-david menorah hebrew'),
    ('Native American', 'native-american'),
    ('Celtic', 'celtic celtic-knot celtic-cross'),
    ('LDS temples', 'lds mormon temple'),
    ('Place for a photo', 'portrait'),
    ('Plain, borders and panels', 'plain border classic'),
    ('Hobbies, work and other', ''),          # everything none of the others caught
]

esc = lambda s: html.escape(str(s), quote=True)
norm = lambda s: ' '.join(re.sub(r'[^a-z0-9 ]', ' ', str(s).lower()).split())


def slug(s):
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower())).strip('-')


def load(p):
    return json.load(open(p, encoding='utf-8'))


CHECK = '--check' in sys.argv     # compare with what is on disk, write nothing (tests/test-pcm-catalog.mjs)
STALE = []


def write(path, text):
    if CHECK:
        have = open(path, encoding='utf-8').read() if os.path.exists(path) else None   # any line ending
        if have != text:
            STALE.append(path)
        return
    with open(path, 'w', encoding='utf-8', newline='\r\n') as f:
        f.write(text)


# ---- Design Your Lettering ---------------------------------------------------------------
# Martice, 2026-10-27: every PCM lettering style in the catalog, with a box where a family
# types the name and dates and sees them in each one. Then, same day: "some will want to see
# dates in a certain font side by side, with the name in different fonts", and "they should
# be able to save or download it ... as an image". So the section is a MARKER LAYOUT BUILDER:
#   * a single or companion layout with the lines PCM's own proofs use (a phrase on top,
#     first names, the last or family name, dates, a line under each name, a center line),
#     each line with its own style and case;
#   * dates typed once and shown in the format the family picks (full, abbreviated, years;
#     one line, stacked, or Born/Died);
#   * a drawn marker preview (canvas), which is also what Download, Share and Print send, so
#     the image is exactly what they saw;
#   * the 62-style grid below compares ONE line (or all of them) across every style, with a
#     "Use for ..." button on each card;
#   * kept in this browser's localStorage only. A family's names never leave their screen and
#     never go in a link.
# PCM's fonts are commercial (Adobe, Linotype, ITC, Monotype, Bitstream, PCM's own) and the
# repo is public, so they are never shipped: each style is previewed in a freely licensed
# look-alike (fonts/lettering/, fetched by scripts/prep_pcm_lettering.py) picked by eye
# against PCM's own alphabet, and that alphabet sits under every card.
# How it draws lives in catalog/pcm-lettering.js, how it looks in catalog/pcm-lettering.css.
LETTERING = 'data/pcm-lettering.json'
LT_KINDS = [('roman', 'Classic serif'), ('script', 'Script'), ('sans', 'Sans serif'),
            ('caps', 'Capitals'), ('deco', 'Decorative')]
# Words the search box can find a style by, beyond its name.
LT_KIND_WORDS = {'roman': 'classic serif roman', 'script': 'script cursive handwriting',
                 'sans': 'sans plain modern', 'caps': 'capitals caps uppercase',
                 'deco': 'decorative'}
LT_MATCH = {'same': 'Same font', 'close': 'Very close', 'similar': 'Similar style',
            'none': 'No sample'}


def lt_face(font):
    fam, w, it = (font + [False])[:3]
    return fam, w, bool(it), f"{slug(fam)}-{w}{'i' if it else ''}"


def lettering_faces(styles):
    """One @font-face per look-alike face. 'L ' keeps them apart from the page's own faces
    (and from any font of the same name installed on the viewer's computer)."""
    seen, out = set(), []
    for st in styles:
        if not st['font']:
            continue
        fam, w, it, key = lt_face(st['font'])
        if key in seen:
            continue
        seen.add(key)
        if not os.path.exists(f'fonts/lettering/{key}.woff'):
            raise SystemExit(f'fonts/lettering/{key}.woff is missing; run scripts/prep_pcm_lettering.py')
        out.append(f"@font-face{{font-family:'L {fam}';font-style:{'italic' if it else 'normal'};"
                   f"font-weight:{w};font-display:swap;src:url('fonts/lettering/{key}.woff') format('woff');}}")
    return '\n'.join(out)


def lettering_data(styles):
    """The styles the builder's dropdowns and canvas need, as a JSON ARRAY (a bare array is
    also a valid JS expression, so the page's syntax check passes over this block)."""
    rows = []
    for st in styles:
        if not st['font']:
            continue
        fam, w, it, _ = lt_face(st['font'])
        rows.append({'s': slug(st['name']), 'n': st['name'], 'k': st['kind'], 'm': st['match'],
                     'ff': 'L ' + fam, 'w': w, 'i': 1 if it else 0, 'c': st.get('caps', '')})
    return json.dumps(rows, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def lettering_card(st):
    s = slug(st['name'])
    name = esc(norm(f"{st['name']} {LT_KIND_WORDS[st['kind']]} lettering letters font"))
    cls = 'lt-card' + (' lt-caps' if st.get('caps') == 'all' else '') + ('' if st['font'] else ' lt-none')
    attrs = f'class="{cls}" id="lt-{s}" data-slug="{s}" data-name="{name}" data-kind="{st["kind"]}"'
    if st['font']:
        fam, w, it, _ = lt_face(st['font'])
        attrs += f' data-ff="L {esc(fam)}" data-w="{w}" data-i="{1 if it else 0}"'
        if st.get('caps'):
            attrs += f' data-caps="{st["caps"]}"'
        stone = ('<div class="lt-preview"><span class="lt-line lt-l1"></span>'
                 '<span class="lt-line lt-l2"></span><span class="lt-line lt-l3"></span></div>')
        use = ('\n          <div class="lt-use-row"><button type="button" class="lt-use">Use this style</button>'
               '<button type="button" class="lt-star" aria-pressed="false" title="Keep on my short list">'
               '<span aria-hidden="true">&#9734;</span> Short list</button></div>')
    else:
        stone = f'<div class="lt-empty">{esc(st["note"])}</div>'
        use = ''
    notes = []
    if st.get('caps') == 'all':
        notes.append('Capitals only. PCM cuts this style in capital letters.')
    elif st.get('caps') == 'small':
        notes.append('All capitals. Small letters are cut as smaller capitals.')
    if st['font'] and st.get('note'):
        notes.append(st['note'])
    note = ''.join(f'\n          <div class="lt-note">{esc(n)}</div>' for n in notes)
    ref = ''
    if st['ref']:
        where = 'their design book' if st['ref'] == 'book' else 'their website'
        ref = (f'\n          <figure class="lt-ref"><img src="pcm-lettering-images/{s}.webp" loading="lazy" '
               f'alt="PCM\'s {esc(st["name"])} alphabet"><figcaption>PCM\'s own {esc(st["name"])}, '
               f'from {where}</figcaption></figure>')
    return (f'        <div {attrs}>\n'
            f'          <div class="lt-head"><span class="lt-name">{esc(st["name"])}</span>'
            f'<span class="lt-inuse" hidden>In use</span>'
            f'<span class="lt-match {st["match"]}">{LT_MATCH[st["match"]]}</span></div>\n'
            f'          <div class="lt-stone">{stone}</div>{use}{note}{ref}\n'
            f'        </div>')


# PCM granites offered in the builder (Martice, 2026-10-27: "barrell gray", "absolute black",
# "bahama blue", "sentinel red", and "no brown"). Each is PCM's own swatch photograph, from
# designmemorials.com's color pages via the granite booklet's swatch folder, saved by
# scripts/prep_pcm_lettering.py into pcm-granite-images/.
LT_STONES = [('barrell-gray', 'Barrell Gray'), ('absolute-black', 'Absolute Black'),
             ('bahama-blue', 'Bahama Blue'), ('sentinel-red', 'Sentinel Red')]
# The eight engraving styles on PCM's "Engraving Styles" pages (2020 design book pp 98-99),
# named exactly as the book names them. How each one is drawn lives in catalog/pcm-lettering.js (ENGRAVE).
LT_ENGRAVE = [
    ('cut-border', 'Cut-in lettering, single outlined border'),
    ('cut-panel', 'Cut-in lettering, single outlined frosted panel'),
    ('polish-outline-double', 'Raised polish outlined lettering, double outlined raised polish border'),
    ('polish-outline-panel', 'Raised polish outlined lettering, single outlined frosted panel'),
    ('polish-panel', 'Raised polish lettering, cut-in panel, no border'),
    ('cut-polish-outline', 'Cut-in lettering with raised polish outline, cut-in panel with raised polish outlined border'),
    ('frost-outline', 'Frosted outlined lettering, double outlined frosted border'),
    ('gold', 'Cut-in, gold leaf lettering'),
]


def lt_stone_buttons():
    for k, _ in LT_STONES:
        if not os.path.exists(f'pcm-granite-images/{k}.webp'):
            raise SystemExit(f'pcm-granite-images/{k}.webp is missing; run scripts/prep_pcm_lettering.py')
    return '\n'.join(
        f'            <button type="button" class="lt-stone-btn" data-stone="{k}" aria-pressed="false">'
        f'<span class="lt-sw" style="background-image:url(\'pcm-granite-images/{k}.webp\')"></span>{n}</button>'
        for k, n in LT_STONES)


def lt_engrave_options():
    return ''.join(f'<option value="{k}">{esc(n)}</option>' for k, n in LT_ENGRAVE)


def lettering_section(styles):
    counts = {k: sum(1 for s in styles if s['kind'] == k) for k, _ in LT_KINDS}
    chips = [f'<button type="button" class="lt-chip" data-kind="" aria-pressed="true">All<span class="n">{len(styles)}</span></button>']
    chips += [f'<button type="button" class="lt-chip" data-kind="{k}" aria-pressed="false">{label}'
              f'<span class="n">{counts[k]}</span></button>' for k, label in LT_KINDS]
    chips.append('<button type="button" class="lt-chip" data-kind="starred" aria-pressed="false">'
                 '&#9733; Short list<span class="n" id="ltStarCount">0</span></button>')
    return f"""  <div class="group" id="group-lettering">
    <script type="application/json" id="ltData">{lettering_data(styles)}</script>
    <div class="lt-builder" id="ltBuilder">
      <div class="lt-bar">
        <div class="lt-seg" role="radiogroup" aria-label="Marker">
          <button type="button" class="lt-seg-btn" data-layout="single" aria-pressed="true">One name</button>
          <button type="button" class="lt-seg-btn" data-layout="companion" aria-pressed="false">Two names (companion)</button>
        </div>
        <div class="lt-presets"><span>Start from</span>
          <button type="button" class="lt-preset" data-preset="classic">Classic</button>
          <button type="button" class="lt-preset" data-preset="script">Script names</button>
          <button type="button" class="lt-preset" data-preset="modern">Modern</button>
          <button type="button" class="lt-preset" data-preset="caps">All capitals</button>
          <button type="button" class="lt-preset" data-preset="oldworld">Old World</button>
        </div>
      </div>
      <div class="lt-main">
        <div class="lt-rows" id="ltRows"></div>
        <div class="lt-side">
          <div class="lt-canvas-wrap"><canvas id="ltCanvas" role="img" aria-label="Preview of the marker lettering"></canvas></div>
          <div class="lt-stone-pick" role="radiogroup" aria-label="Granite">
            <span>Granite</span>
{lt_stone_buttons()}
          </div>
          <label class="lt-eng"><span>Engraving</span>
            <select id="ltEngrave" aria-label="Engraving style">{lt_engrave_options()}</select></label>
          <p class="lt-eng-say" id="ltEngraveSay"></p>
          <div class="lt-actions">
            <button type="button" class="lt-act lt-act-main" id="ltDownload">Download picture</button>
            <button type="button" class="lt-act" id="ltShare" hidden>Share</button>
            <button type="button" class="lt-act" id="ltPrint">Print</button>
            <button type="button" class="lt-act lt-act-quiet" id="ltReset">Start over</button>
          </div>
          <p class="lt-keep">Kept on this device so you can come back to it. Nothing you type is sent
            anywhere. The granite is PCM&rsquo;s own photo of each stone, and the engraving styles are the
            ones in PCM&rsquo;s design book; every stone varies, and your proof shows the real thing.</p>
        </div>
      </div>
    </div>
    <div class="lt-gal-head">
      <div class="lt-gal-title"><span id="ltGalTitle">Every style, with your lettering</span>
        <label class="lt-gal-show">Compare <select id="ltTarget" aria-label="Which line to compare"></select></label></div>
      <div class="lt-chips" role="group" aria-label="Kind of lettering">{''.join(chips)}</div>
    </div>
    <div class="lt-grid" id="ltGrid">
{chr(10).join(lettering_card(s) for s in styles)}
    </div>
    <p class="lt-fine">&ldquo;Very close&rdquo; means you&rsquo;d have a hard time telling the two apart in a
      name and dates. &ldquo;Similar style&rdquo; means it&rsquo;s the same kind of lettering, but some
      letters are shaped differently, so look at PCM&rsquo;s alphabet under it. The size and spacing on
      your marker depend on the marker and the design; this preview only shows the style.</p>
  </div>
"""


# ---- the designs -------------------------------------------------------------------------
def designs(data, tagdata):
    """One record per PCM number, lowest number first. Every join is checked both ways: a
    proof with no words would ship a card with a blank title, and words with no proof are work
    nobody would ever see."""
    vocabulary = load(SUBJECTS)['vocabulary']
    by, seen = {}, set()
    for d in data['designs']:
        if d['id'] in seen:       # PCM 2271 is printed in two sections of the 2011 book; it is one design
            r = by[d['num']]
            r['page'] = f"{r['page']} and {d['page']}"
            r['theme'] = ' '.join(t for t in (r['theme'], d['theme']) if t and t != 'Misc')
            continue
        seen.add(d['id'])
        if d['num'] in by:
            raise SystemExit('PCM %d is a plate in both books; rule on it before building' % d['num'])
        if d['img'] != f"pcm-design-images/{d['book']}/{d['num']}.webp":
            raise SystemExit('unexpected plate path ' + d['img'])
        tags = tagdata['designTags'].get(d['id'])
        if not tags:
            raise SystemExit('%s has no subject tags; run scripts/pcm_tags.py' % d['id'])
        by[d['num']] = dict(n=d['num'], k=1 if d['family'] == 'single' else 2, title='', desc='', tags=list(tags),
                            book=d['book'], page=d['page'], color=d['color'] or '', ledger=d['fmt'] == 'ledger',
                            tall=False, proof='', plate=d['img'], lang='',
                            theme='' if d['theme'] == 'Misc' else d['theme'])
    n_plates = len(by)

    def words(kind, keys):
        doc = load(DESC[kind])['designs']
        gap = [k for k in keys if k not in doc] + [k for k in doc if k not in set(keys)]
        if gap:
            raise SystemExit('%s and the %s do not name the same designs: %s' % (DESC[kind], kind, ', '.join(gap[:8])))
        for k, m in doc.items():
            if not (m.get('title') or '').strip() or not (m.get('desc') or '').strip():
                raise SystemExit('%s: %s has an empty title or sentence' % (DESC[kind], k))
            stray = [t for t in m['tags'] if t not in vocabulary]
            if stray:
                raise SystemExit('%s: %s uses a tag outside %s: %s' % (DESC[kind], k, SUBJECTS, ', '.join(stray)))
        return doc

    n_both = 0
    for kind, rows, k, folder in (('single', data['singleProofs'], 1, 'pcm-single-images'),
                                  ('companion', data['proofs'], 2, 'pcm-companion-images')):
        doc = words(kind, [str(r.get('id', r['num'])) for r in rows])
        for p in rows:
            key = str(p.get('id', p['num']))
            m = doc[key]
            if p['img'] != f'{folder}/{key}.webp':
                raise SystemExit('unexpected proof path ' + p['img'])
            r = by.get(p['num'])
            if r and (r['proof'] or r['k'] != k or p['num'] in NOT_THE_SAME):
                raise SystemExit('PCM %d: its proof and its book drawing cannot share a card; rule on it' % p['num'])
            if r:
                n_both += 1
            else:
                r = by[p['num']] = dict(n=p['num'], k=k, book='', page=0, color='', ledger=False, plate='', tags=[], theme='')
            older = [t for t in r['tags'] if t not in NOT_IN_THE_PICTURE.get(p['num'], '').split()]
            r.update(title=m['title'], desc=m['desc'], lang=m.get('language') or '', proof=p['img'], key=key,
                     tags=list(dict.fromkeys(m['tags'] + older)), tall=p['px'][1] > p['px'][0])

    for n, twin in SAME_LEDGER.items():
        if open(by[n]['proof'], 'rb').read() != open(by[twin]['proof'], 'rb').read() or not by[twin]['ledger']:
            raise SystemExit(f'PCM {n} no longer matches the ledger {twin}; rule on it')
        by[n]['ledger'] = True

    titled = 0
    book_only = [r for r in by.values() if not r['proof']]
    if os.path.exists(DESC['books']):
        doc = words('books', [str(r['n']) for r in book_only])
        for r in book_only:
            m = doc[str(r['n'])]
            r.update(title=m['title'], desc=m['desc'], lang=m.get('language') or '', tags=list(m['tags']))
            titled += 1
    out = sorted(by.values(), key=lambda r: r['n'])
    for r in out:
        have = set(r['tags'])
        r['s'] = [i for i, (_, w) in enumerate(SUBJECT_GROUPS) if w and have & set(w.split())] or [len(SUBJECT_GROUPS) - 1]
        r['title'], r['desc'] = (x.replace('colour', 'color') for x in (r['title'], r['desc']))   # American spelling on the page
        if '\u2014' in r['title'] + r['desc']:
            raise SystemExit('PCM %d: em dash in its words' % r['n'])
    print(f'{len(out)} designs: {n_plates} book drawings, {len(out) - len(book_only)} color proofs, {n_both} with both; '
          f'{len(book_only)} book only, {titled} of those with a written title')
    return out


def designs_js(rows, synonyms):
    """catalog/data-pcm.js. Arrays, not objects, and tags by index: most marker pages read this
    file, so it is kept small. catalog/pcm.js names the columns."""
    tags = sorted({t for r in rows for t in r['tags']})
    ti = {t: i for i, t in enumerate(tags)}
    colors = sorted({r['color'] for r in rows if r['color']})
    books = ['2011', '2020']
    out = []
    for r in rows:
        # 1 = a ledger, because PCM's book says so. 2 = taller than wide with no word from PCM on
        # what it is: "Tall design", NEVER an upright. A guessed label could end up on an order.
        shape = 1 if r['ledger'] else 2 if r['tall'] else 0
        row = [r['n'], r['k'], r['title'], r['desc'], [ti[t] for t in r['tags']], r['s'],
               books.index(r['book']) + 1 if r['book'] else 0, r['page'], colors.index(r['color']) + 1 if r['color'] else 0,
               shape, 0 if not r['proof'] else 1 if r['key'] == str(r['n']) else r['key'], r['theme'], r['lang'], NAMES_SHOWN.get(r['n'], '')]
        while row[-1] in ('', 0):
            row.pop()
        out.append(json.dumps(row, ensure_ascii=False, separators=(',', ':')))
    j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    return ('/* GENERATED by scripts/build_pcm_catalog.py. Do not edit. */\nwindow.PCM_DATA={"s":' + j([s for s, _ in SUBJECT_GROUPS]) +
            ',\n"t":' + j(tags) + ',\n"c":' + j(colors) + ',\n"b":' + j(books) + ',\n"y":' + j(synonyms) + ',\n"d":[\n' + ',\n'.join(out) + '\n]};\n')


def elements_js(data, tagdata):
    """catalog/data-pcm-elements.js. Tags ride on the STEM (BASS 001 to 003 share one subject)."""
    stem_tags, stem_re = tagdata['elementStemTags'], re.compile(tagdata['stemRule'])
    cats = list(dict.fromkeys(e['cat'] for e in data['elements']))   # the element book's own order
    stems = sorted(stem_tags)
    si = {s: i for i, s in enumerate(stems)}
    out = []
    for e in data['elements']:
        st = stem_re.sub('', str(e['code'])).strip() or str(e['code']).strip()
        if st not in si:
            raise SystemExit('element %r has stem %r with no tags; run scripts/pcm_tags.py' % (e['code'], st))
        folder, name = f"pcm-element-images/{slug(e['cat'])}/", os.path.basename(e['img'])
        if e['img'] != folder + name or not name.endswith('.png'):
            raise SystemExit('unexpected element path ' + e['img'])
        out.append([e['code'], cats.index(e['cat']), si[st], name[:-4]])
    j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    return ('/* GENERATED by scripts/build_pcm_catalog.py. Do not edit. */\nwindow.PCM_ELEMENTS={"c":' + j([[c, slug(c)] for c in cats]) +
            ',\n"t":' + j([' '.join(stem_tags[s]) for s in stems]) + ',\n"y":' + j(tagdata['synonyms']) + ',\n"e":' + j(out) + '};\n')


# ---- the small card pictures ---------------------------------------------------------------
CARD_SETTINGS = {'designs': '340x194 box, WebP quality 48, method 6', 'photos': '520x520 box, WebP quality 56, method 6'}


def card_images(rows, photos):
    """pcm-card-images/<number>.webp and photos/<name>.webp. Made only when the source picture's
    bytes changed, so a rebuild on another machine or Pillow version never churns them."""
    want = {f"{r['n']}.webp": (r['proof'] or r['plate'], (340, 194), 48) for r in rows}
    want.update({'photos/' + os.path.basename(p['img']).rsplit('.', 1)[0] + '.webp': (p['img'], (520, 520), 56) for p in photos})
    have = load(CARD_MANIFEST) if os.path.exists(CARD_MANIFEST) else {'files': {}}
    if have.get('settings') != CARD_SETTINGS:
        have = {'files': {}}
    files, made = {}, 0
    if not CHECK:
        os.makedirs(CARDS + '/photos', exist_ok=True)
    for name, (src, box, q) in want.items():
        sha = hashlib.sha256(open(src, 'rb').read()).hexdigest()[:16]
        if have['files'].get(name) != [src, sha] or not os.path.exists(f'{CARDS}/{name}'):
            if CHECK:
                STALE.append(f'{CARDS}/{name}')
                continue
            from PIL import Image
            im = Image.open(src).convert('RGB')
            im.thumbnail(box, Image.LANCZOS)
            im.save(f'{CARDS}/{name}', 'WEBP', quality=q, method=6)
            made += 1
        files[name] = [src, sha]
    for folder, _, names in os.walk(CARDS):
        for f in names:
            rel = os.path.relpath(os.path.join(folder, f), CARDS).replace(os.sep, '/')
            if rel not in want:
                if CHECK:
                    STALE.append(f'{CARDS}/{rel}')
                else:
                    os.remove(os.path.join(folder, f))
    body = ',\n'.join(f'    {json.dumps(k)}: {json.dumps(v)}' for k, v in files.items())
    write(CARD_MANIFEST, '{\n  "_about": "Which published picture each small card picture was made from, and that picture\'s sha256 (first 16). Written by scripts/build_pcm_catalog.py.",\n'
          f'  "settings": {json.dumps(CARD_SETTINGS)},\n  "files": {{\n{body}\n  }}\n}}\n')
    size = sum(os.path.getsize(f'{CARDS}/{n}') for n in want if os.path.exists(f'{CARDS}/{n}'))
    print(f'{CARDS}/: {len(want)} pictures, {made} made now, {size / 1e6:.1f} MB')


# ---- the pages ---------------------------------------------------------------------------
NAV = [('all-caskets.html', 'Caskets'), ('urns-guide.html', 'Urns'), ('keepsake-urns-guide.html', 'Keepsakes'),
       ('cremation-containers-rental-caskets.html', 'Cremation &amp; Rental'), ('pcm-design-catalog.html', 'Markers'),
       ('sympathy-flowers.html', 'Flowers')]
svg = lambda d: f'<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{d}</svg>'
I_MENU = svg('<path d="M3 6h18M3 12h18M3 18h18"/>')
I_X = svg('<path d="M18 6 6 18M6 6l12 12"/>')
I_SEARCH = svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>')
I_FILTER = svg('<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>')
I_PRINT = svg('<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>')
I_BACK = svg('<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>')
I_CMP = svg('<rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/>')

# catalog.css and catalog.js are shared with the casket, urn, keepsake and flower catalogs and
# change on their own schedule; raise this only when a marker page needs a newer one.
SHARED_V = 'pcm1222'

# A link saved from the old one-page catalog lands on the part it meant. Runs before anything
# is drawn, on pcm-design-catalog.html only (the old page's address).
FORWARD = """<script>
(function () {
  var h = location.hash.slice(1), m, to = '';
  if (!h) return;
  if (/^(sec|group)-elements$/.test(h)) to = 'pcm-elements.html';
  else if (/^(sec|group|elcat|elbody)-examples$/.test(h)) to = 'pcm-photos.html';
  else if (/^(sec|group)-reference$/.test(h)) to = 'pcm-sizes.html';
  else if (/^(sec|group)-lettering$/.test(h)) to = 'pcm-lettering.html';
  else if (/^lt-/.test(h)) to = 'pcm-lettering.html#' + h;
  else if (/^(group|elcat|elbody)-singles$|^sec-single-proofs$/.test(h)) to = 'pcm-design-catalog.html?k=One+name&b=Full-color+proof';
  else if (/^(group|elcat|elbody)-proofs$|^sec-companion-proofs$/.test(h)) to = 'pcm-design-catalog.html?k=Two+names&b=Full-color+proof';
  else if ((m = h.match(/^(?:sec|group)-(single|companion)(?:-([a-z]+))?$/))) to = 'pcm-design-catalog.html?k=' + (m[1] === 'single' ? 'One+name' : 'Two+names') + (m[2] === 'ledgers' ? '&h=Ledger' : m[2] && m[2] !== 'misc' ? '&q=' + m[2] : '');
  else if ((m = h.match(/^(?:elcat|elbody|el)-([a-z-]+)$/))) to = 'pcm-elements.html?kind=' + m[1];
  if (!to) return;
  if (/[?&]family(=|&|$)/.test(location.search)) { var p = to.split('#'); to = p[0] + (p[0].indexOf('?') < 0 ? '?' : '&') + 'family' + (p[1] ? '#' + p[1] : ''); }
  location.replace(to);
})();
</script>
"""

LEGAL = ('<p class="pcm-legal">Designs and design elements &copy; Pacific Coast Memorials. Shown for selection purposes; '
         'artwork may be adapted to fit the marker size you choose.{more}</p>')


def ver(path):
    """Changes when the file does, so a phone never runs last week's script on today's page."""
    return hashlib.sha256(open(path, 'rb').read().replace(b'\r\n', b'\n')).hexdigest()[:8]


def page(file, title, body, *, cls='', head='', scripts=('catalog/data-pcm.js', 'catalog/pcm.js'), forward=False,
         tray=True, guide_nav=False, noindex=False, legal=True, sheet=False):
    def links():
        return ''.join(f'<a href="{h}"' + (' class="on" aria-current="page"' if h == 'pcm-design-catalog.html' else '') + f'>{l}</a>' for h, l in NAV)
    tray_html = f"""<div class="compare-tray no-print" id="compareTray" role="region" aria-label="Compare designs" data-store="pcm" data-root=""><div class="tray-in"><div class="tray-title">Compare designs<span><span id="compareCount">0</span> of 4 picked</span></div><div class="slots"><div class="slots-filled" id="compareTrayItems"></div><div class="slots-empty" id="compareTrayEmpty"></div></div><span class="compare-tray-msg" id="compareTrayMsg" role="status"></span><button class="btn btn-ghost" id="compareClearBtn" type="button">Clear</button><a class="btn btn-orange" id="compareOpenBtn" href="pcm-compare.html" target="_blank" rel="noopener">{I_CMP} <span id="compareOpenLabel">Compare</span><span class="sr-only"> (opens in a new tab)</span></a></div></div>
""" if tray else ''
    js = ''.join(f'<script src="{s}?v={ver(s)}" defer></script>\n' for s in scripts)
    write(file, f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
{'<meta name="robots" content="noindex">' + chr(10) if noindex else ''}<title>{title}</title>
<!-- GENERATED by scripts/build_pcm_catalog.py. Do not edit. -->
{FORWARD if forward else ''}<link rel="icon" type="image/svg+xml" href="favicon.svg">
<link rel="stylesheet" href="catalog/catalog.css?v={SHARED_V}">
<link rel="stylesheet" href="catalog/pcm.css?v={ver('catalog/pcm.css')}">
{head}<style>html.family-view .nav-back,html.family-view .site-footer,html.family-view .fam-hide{{display:none!important;}}</style>
<script>if(/[?&]family(=|&|$)/.test(location.search))document.documentElement.classList.add('family-view');</script>
</head>
<body class="cr-page{' ' + cls if cls else ''}" data-root="">
<a class="skip" href="#main">Skip to the page</a>
<header class="topbar no-print"><div class="topbar-in"><img class="topbar-logo" src="logo.svg" alt="Bonney Watson"><nav class="topnav fam-hide" aria-label="Catalogs">{links()}</nav><div class="sp"></div><a class="guides nav-back" href="guides.html">All Guides</a><details class="menu fam-hide"><summary aria-label="Menu">{I_MENU}</summary><nav class="menu-panel" aria-label="Catalogs">{links()}</nav></details></div></header>
{body}
{LEGAL.format(more=legal if isinstance(legal, str) else '') if legal else ''}
<footer class="site-footer no-print"><a href="guides.html">Back to Family Guides &amp; Resources</a></footer>
{tray_html}{'<div id="pcmSheet"></div>' + chr(10) if sheet else ''}<script src="catalog/catalog.js?v={SHARED_V}" defer></script>
{js}{'<script src="guide-nav.js" defer></script>' + chr(10) if guide_nav else ''}</body>
</html>
""")


def goto_box(codes=False):
    if codes:
        return ('<form class="goto" autocomplete="off"><label for="goto">Know the code? Go to it</label><div class="goto-box code"><input id="goto" data-codes placeholder="BASS 001"><button type="submit">Go</button></div><div class="goto-pop" id="gotoPop"></div></form>')
    return ('<form class="goto" autocomplete="off"><label for="goto">Know the number? Go to PCM #</label><div class="goto-box"><span class="pre">PCM</span><input id="goto" inputmode="numeric" placeholder="1183"><button type="submit">Go</button></div><div class="goto-pop" id="gotoPop"></div></form>')


def sidebar(placeholder, label, inner):
    return (f'<aside class="side no-print" id="catSide" aria-label="Filters"><div class="side-head"><b>Filters</b><button type="button" class="side-close" id="sideClose" aria-label="Close filters">{I_X}</button></div>'
            f'<div class="side-search">{I_SEARCH}<input type="search" id="searchInput" placeholder="{placeholder}" aria-label="{label}" autocomplete="off"></div>{inner}'
            '<div class="side-foot"><button type="button" class="btn btn-slate" id="sideDone">Show results</button></div></aside>')


FILTER_BTN = f'<div class="mbar"><button type="button" class="btn btn-line" id="mFilterBtn" aria-controls="catSide" aria-expanded="false">{I_FILTER} Search, filter <b id="mFilterN"></b></button></div>'


def build():
    data, tagdata = load(DATA), load(TAGS)
    rows = designs(data, tagdata)
    photos, refs = data['photos'], data['reference']
    styles = load(LETTERING)['styles']
    for st in styles:
        if st['ref'] and not os.path.exists(f"pcm-lettering-images/{slug(st['name'])}.webp"):
            raise SystemExit(f"pcm-lettering-images/{slug(st['name'])}.webp is missing; run scripts/prep_pcm_lettering.py")
    card_images(rows, photos)
    write('catalog/data-pcm.js', designs_js(rows, tagdata['synonyms']))
    write('catalog/data-pcm-elements.js', elements_js(data, tagdata))

    n, one, n_el = len(rows), sum(r['k'] == 1 for r in rows), len(data['elements'])
    tabs = [('pcm-design-catalog.html', 'Designs', n), ('pcm-elements.html', 'Design Elements', f'{n_el:,}'),
            ('pcm-lettering.html', 'Design Your Lettering', f'{len(styles)} styles'), ('pcm-photos.html', 'Marker Photos', len(photos)),
            ('pcm-sizes.html', 'Sizes, Colors &amp; Engraving', len(refs))]

    def phead(file, h1, lede, codes=False):
        t = ''.join(f'<a href="{f}"' + (' class="on" aria-current="page"' if f == file else '') + f'>{l}<span class="n">{c}</span></a>' for f, l, c in tabs)
        return (f'<section class="phead no-print"><div class="phead-in"><nav class="crumbs fam-hide" aria-label="Breadcrumb"><a href="guides.html">Guides</a><span class="sep">/</span><span>Catalogs</span><span class="sep">/</span><span>Markers</span></nav>'
                f'<div class="phead-row"><div><h1>{h1}</h1><p class="lede">{lede}</p></div>{goto_box(codes)}</div><nav class="cattabs" aria-label="Marker catalog">{t}</nav></div></section>\n')

    page('pcm-design-catalog.html', 'PCM Flat Marker Design Catalog &middot; Bonney Watson',
         phead('pcm-design-catalog.html', 'Flat Marker Designs',
               f'<b>{n} designs</b> from Pacific Coast Memorials: {one} for one name and {n - one} for two names. Click any design to open its own page in a new tab.') +
         '<div class="cat" data-store="pcm">' + sidebar('Roses, fishing, cross', 'Search designs', '<div class="facets" id="facets"></div>') +
         f'<main class="cat-results" id="main" tabindex="-1"><div class="filter-bar no-print">{FILTER_BTN}<span class="filter-count" id="filterCount" aria-live="polite">{n} designs</span><span class="sp"></span>'
         '<label class="sel"><span class="k">Sort</span><select id="sortSelect" aria-label="Sort"><option value="color">Color pictures first</option><option value="num">PCM number</option></select></label>'
         f'<button type="button" class="btn btn-slate filter-print" id="printThese">{I_PRINT} Print these <span id="pn"></span><span id="pp"></span></button></div>'
         '<div class="chips no-print" id="crChips"></div><div class="product-grid" id="pcmGrid"></div>'
         '<div class="cr-empty" id="crEmpty" hidden><p>No designs match all of that. Take off a filter, or try one plain word, like rose, mountain or cross.</p><button type="button" class="btn btn-line" id="crEmptyClear">Clear all</button></div>'
         '<div class="more no-print" id="more"></div></main></div>', forward=True, guide_nav=True, sheet=True)

    page('pcm-elements.html', 'PCM Design Elements &middot; Bonney Watson',
         phead('pcm-elements.html', 'Design Elements', f'<b>{n_el:,} pictures</b> PCM can add to a marker, by kind. Each one has its own code, like BASS 001.', codes=True) +
         '<div class="cat" data-store="pcm">' + sidebar('Bass, rose, BASS 001', 'Search design elements', '<div class="facets"><div class="facet"><div class="elhead" id="kindHead">Kind</div><div class="facet-panel" id="elKinds" role="group" aria-labelledby="kindHead"></div></div></div>') +
         f'<main class="cat-results" id="main" tabindex="-1"><div class="filter-bar no-print">{FILTER_BTN}<span class="filter-count" id="filterCount" aria-live="polite"></span><span class="sp"></span>'
         f'<button type="button" class="btn btn-slate filter-print" id="printThese">{I_PRINT} Print these <span id="pn"></span></button></div>'
         '<div class="chips no-print" id="crChips"></div><div class="elgrid" id="elGrid"></div>'
         '<div class="cr-empty" id="crEmpty" hidden><p id="crEmptyText"></p><button type="button" class="btn btn-line" id="crEmptyClear">Clear all</button></div>'
         '<div class="more no-print" id="more"></div></main></div>', cls='pcm-el',
         scripts=('catalog/data-pcm-elements.js', 'catalog/pcm.js'), sheet=True)

    page('pcm-lettering.html', 'Design Your Lettering &middot; Bonney Watson',
         phead('pcm-lettering.html', 'Design Your Lettering',
               'Type the names and dates, pick a style for each line, and see it on granite. PCM&rsquo;s own fonts are licensed to them, so each style is shown in a free font that looks like it.') +
         '<main class="wide-page" id="main" tabindex="-1"><div class="from" id="from"></div>\n' + lettering_section(styles) + '</main>',
         head=f'<link rel="stylesheet" href="catalog/pcm-lettering.css?v={ver("catalog/pcm-lettering.css")}">\n<style>\n/* Free look-alikes of PCM\'s lettering styles (fonts/lettering/LICENSES.md). */\n{lettering_faces(styles)}\n</style>\n',
         scripts=('catalog/data-pcm.js', 'catalog/pcm.js', 'catalog/pcm-lettering.js'),
         legal=' Lettering previews use free fonts that look like PCM&rsquo;s; your proof shows PCM&rsquo;s own lettering.')

    def figure(full, small, px, alt, cap, cap_html):
        return (f'<figure><button type="button" data-full="{esc(full)}" data-cap="{esc(cap)}" aria-label="Enlarge: {esc(alt)}"><img src="{esc(small)}" alt="{esc(alt)}" loading="lazy" width="{px[0]}" height="{px[1]}"></button>'
                f'<figcaption>{cap_html}</figcaption></figure>')
    page('pcm-photos.html', 'Marker Photos &middot; Bonney Watson',
         phead('pcm-photos.html', 'Marker Photos', f'<b>{len(photos)} photographs</b> of finished markers, so you can see how the designs look in stone.') +
         '<main class="wide-page" id="main" tabindex="-1"><div class="phgrid">' +
         '\n'.join(figure(p['img'], f"{CARDS}/photos/{os.path.basename(p['img']).rsplit('.', 1)[0]}.webp", p['px'], p['desc'], p['desc'], esc(p['desc'])) for p in photos) + '</div></main>')

    def ref_title(t):
        # the books' "Granite Colors - Group 1" and "Engraving Styles - 1", said without a dash
        return re.sub(r'\s*\u2014\s*', ', ', t)
    page('pcm-sizes.html', 'Sizes, Colors and Engraving &middot; Bonney Watson',
         phead('pcm-sizes.html', 'Sizes, Colors &amp; Engraving', 'PCM&rsquo;s own pages for marker sizes, granite colors, engraving styles, alphabets and glass inlays.') +
         '<main class="wide-page" id="main" tabindex="-1"><div class="phgrid three">' +
         '\n'.join(figure(r['img'], r['img'], r['px'], ref_title(r['title']), ref_title(r['title']), f"<b>{esc(ref_title(r['title']))}</b>{esc(r['desc'])}") for r in refs) + '</div></main>')

    def pp_top(now):
        return (f'<div class="pp-top no-print"><a class="back" id="backLink" href="pcm-design-catalog.html">{I_BACK} Back to designs</a>'
                f'<nav class="crumbs fam-hide" aria-label="Breadcrumb"><a href="pcm-design-catalog.html">Markers</a><span class="sep">/</span><a href="pcm-design-catalog.html">Designs</a><span class="sep">/</span><span id="bcNow">{now}</span></nav></div>')

    def mast(t):
        return f'<div class="ps-mast print-only"><img src="catalog/logo-slate.svg" alt="Bonney Watson"><div class="r"><b>{t}</b>16445 International Blvd, SeaTac WA 98188 &middot; 206-445-9794</div></div>'
    page('pcm-design.html', 'Design - Bonney Watson',
         f'<main class="pp" id="main" tabindex="-1">{mast("Marker Design")}{pp_top("Design")}<div id="design"></div></main>', noindex=True, legal=False)
    page('pcm-compare.html', 'Compare designs - Bonney Watson',
         f'<main class="pp" id="main" tabindex="-1">{mast("Marker Designs")}{pp_top("Compare")}'
         f'<div class="cmp-head no-print"><h1 id="cmpTitle" tabindex="-1">Compare designs</h1><span class="sp"></span><button type="button" class="btn btn-orange" id="cmpPrint">{I_PRINT} Print on one page</button></div>'
         '<div class="pcmp" id="pcmp" aria-live="polite"></div>'
         '<div class="ps-foot print-only"><div><b>Martice Morrison</b>Family Service Director &middot; Bonney Watson</div><div class="r">mmorrison@bonneywatson.com &middot; 206-445-9794<br><span class="print-date"></span></div></div></main>',
         cls='cmp-page-pcm', tray=False, noindex=True, legal=False)

    if CHECK:
        print('up to date' if not STALE else 'STALE, rerun scripts/build_pcm_catalog.py: ' + ', '.join(STALE[:12]))
        sys.exit(1 if STALE else 0)
    for f in ('pcm-design-catalog.html', 'pcm-design.html', 'pcm-compare.html', 'pcm-elements.html', 'pcm-lettering.html', 'pcm-photos.html', 'pcm-sizes.html', 'catalog/data-pcm.js', 'catalog/data-pcm-elements.js'):
        print(f'  {f}: {os.path.getsize(f) / 1024:.0f} KB')


if __name__ == '__main__':
    build()
