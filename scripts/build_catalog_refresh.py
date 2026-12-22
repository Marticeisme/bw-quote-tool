# -*- coding: utf-8 -*-
"""
Catalog refresh (Martice 12/21): the six casket/urn catalogs get the compact layout, and every
product gets its own page that opens in a new tab. Sympathy Flowers joined the same system on
12/22 (Martice): same header, filters, cards, product pages (flowers/<item>.html) and compare page.

What this script owns (and rewrites every run, so it is safe to rerun):

  1. The six catalog pages: all-caskets, metal-caskets, wood-caskets, urns-guide,
     keepsake-urns-guide, cremation-containers-rental-caskets, plus sympathy-flowers (its cards come
     from scripts/flowers-data.json through build_flowers_catalog.py, which runs this script when
     it is done). Everything it adds sits
     between <!--cr:NAME--> ... <!--/cr--> markers and is stripped and re-added each run.
     It also removes the old pop-up (product modal, single print sheet, in-page compare
     overlay and compare sheet) and their scripts. Cards keep their markup, so the older
     builders (build_metal_caskets, build_catalogs, build_sectioned_catalogs,
     build_cremation_rental, build_all_caskets, casket_facets, vendor_urn_cards,
     artful_ashes_gallery) still find what they look for. RUN THIS SCRIPT AFTER ANY OF THEM.
  2. One product page per item: caskets/<item>.html, cremation/<item>.html (containers and
     rental caskets), urns/<item>.html, keepsakes/<item>.html, flowers/<item>.html. All from one template here.
  3. catalog/data-<store>.js, the data the compare page (catalog/compare.html) reads.
  4. The "Sample engraving shown. Engraving is an additional cost." note under the photos that
     show Batesville's made-up engraving, and only those: the item list and the wording live in
     data/sample-engraving-skus.json. It goes on the catalog card, the product page (screen and
     print) and the compare page's Photos view.

Data rules: prices, names and item numbers are copied from the catalog cards exactly. Specs
are the card's own detail lines, labelled by what they ARE (never by position). Features are
Batesville's own list (data/batesville-index.json, extracted from INDEX.csv). Crematable follows
BW's cremation list (Martice 12/21): a casket is safe to cremate ONLY if it is one of the caskets in
the Cremation & Rental page's "Caskets Suitable for Cremation" section (the same 18 Batesville lists).
Those say "Burial or Cremation"; every other casket says "Burial", whatever its material or
Batesville's own suitable-for line. Material never decides it (some wood caskets cannot be cremated).

Run from the repo root:
    python scripts/build_catalog_refresh.py            # pages + product pages + compare data
    python scripts/build_catalog_refresh.py --index    # also re-read INDEX.csv from D: (read only)
    python scripts/build_catalog_refresh.py --images   # also export the 1000px urn/keepsake photos from D:
"""
import csv, html, io, json, os, re, sys

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
SRC = r'D:\Property Cards\Batesville Product Images'
INDEX_JSON = 'data/batesville-index.json'
ENGR_JSON = 'data/sample-engraving-skus.json'   # photos that show Batesville's sample engraving (Martice 12/21)
ENGR_NOTE = ''                                   # the note under them, read from ENGR_JSON in main()
E = lambda s: html.escape(s, quote=True)

ADVISOR = 'Martice Morrison'
ADVISOR_TITLE = 'Family Service Director'
EMAIL = 'mmorrison@bonneywatson.com'
PHONE = '206-445-9794'
ADDRESS = '16445 International Blvd, SeaTac WA 98188'


def read(p):
    return io.open(p, 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n')


def write(p, s):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    s = s.replace('\r\n', '\n')
    if os.path.exists(p) and read(p) == s:
        return False
    io.open(p, 'w', encoding='utf-8', newline='').write(s)
    return True


def money(v):
    return '${:,.2f}'.format(v)


# --------------------------------------------------------------------------- catalogs
CASKET_TABS = [('all-caskets.html', 'All caskets'), ('metal-caskets.html', 'Metal'),
               ('wood-caskets.html', 'Wood'), ('cremation-containers-rental-caskets.html', 'Cremation &amp; rental')]
URN_TABS = [('urns-guide.html', 'Urns'), ('keepsake-urns-guide.html', 'Keepsakes')]
FLOWER_TABS = [('sympathy-flowers.html', 'Sympathy flowers')]

CATALOGS = {
    'all-caskets.html': dict(store='caskets', dir='caskets', noun='casket', top='Caskets', h1='Caskets', crumb='Caskets', tabs=CASKET_TABS),
    'metal-caskets.html': dict(store='caskets', dir='caskets', noun='casket', top='Caskets', h1='Metal caskets', crumb='Metal caskets', tabs=CASKET_TABS),
    'wood-caskets.html': dict(store='caskets', dir='caskets', noun='casket', top='Caskets', h1='Wood caskets', crumb='Wood caskets', tabs=CASKET_TABS),
    'cremation-containers-rental-caskets.html': dict(store='caskets', dir='cremation', noun='product', top='Cremation &amp; Rental',
                                                     h1='Cremation containers &amp; rental caskets', crumb='Cremation &amp; rental', tabs=CASKET_TABS),
    'urns-guide.html': dict(store='urns', dir='urns', noun='urn', top='Urns', h1='Urns', crumb='Urns', tabs=URN_TABS),
    'keepsake-urns-guide.html': dict(store='keepsakes', dir='keepsakes', noun='keepsake', top='Keepsakes', h1='Keepsakes', crumb='Keepsakes', tabs=URN_TABS),
    'sympathy-flowers.html': dict(store='flowers', dir='flowers', noun='arrangement', top='Flowers', h1='Sympathy flowers', crumb='Sympathy flowers',
                                  tabs=FLOWER_TABS, search='Name, flower or color'),
}
ORDER = ['all-caskets.html', 'metal-caskets.html', 'wood-caskets.html', 'cremation-containers-rental-caskets.html',
         'urns-guide.html', 'keepsake-urns-guide.html', 'sympathy-flowers.html']
TOPNAV = [('all-caskets.html', 'Caskets'), ('urns-guide.html', 'Urns'), ('keepsake-urns-guide.html', 'Keepsakes'),
          ('cremation-containers-rental-caskets.html', 'Cremation &amp; Rental'), ('pcm-design-catalog.html', 'Markers'),
          ('sympathy-flowers.html', 'Flowers')]
STORE_NOUN = {'caskets': ('casket', 'caskets'), 'urns': ('urn', 'urns'), 'keepsakes': ('keepsake', 'keepsakes'),
              'flowers': ('arrangement', 'arrangements')}
STORE_HOME = {'caskets': 'all-caskets.html', 'urns': 'urns-guide.html', 'keepsakes': 'keepsake-urns-guide.html',
              'flowers': 'sympathy-flowers.html'}

SECTION_KICKER = {
    'cat-full-size': 'Full-size urn', 'cat-companion': 'Companion urn', 'cat-biodegradable': 'Biodegradable or water urn',
    'cat-scattering': 'Scattering urn', 'cat-artful-ashes': 'Artful Ashes glass memorial',
    'cat-keepsake': 'Keepsake urn', 'cat-miniature': 'Miniature urn', 'cat-pendants': 'Pendant or jewelry',
    'cat-cremation-containers': 'Cremation container', 'cat-rental-caskets': 'Rental casket',
}
VENDOR_NAMES = {'granville': 'Granville', 'oberg': 'Oberg', 'walters': 'Gerri Walters', 'matthews': 'Matthews',
                'artful-ashes': 'Artful Ashes'}

# ---- Sympathy Flowers: BW does not make these. The florist's name and logo go on every page and print.
FLOWERS_JSON = 'scripts/flowers-data.json'
FLORIST = 'Love\u2019s Buds & Blooms'
FLORIST_LOGO = 'flower-images/loves-logo.png'
FLOWERS = json.load(io.open(FLOWERS_JSON, encoding='utf-8'))
FLOWER_BY_SKU = {p['sku']: p for p in FLOWERS['products']}


def flowers_asof():
    y, m, _ = FLOWERS['captured'].split('-')
    return ('January February March April May June July August September October November December'.split()[int(m) - 1]) + ' ' + y


def florist_credit(root):
    """The credit block: catalog header, product pages (screen and print). The compare page builds the same one."""
    return (f'<div class="florist"><img src="{root}{FLORIST_LOGO}" alt="{E(FLORIST)}">'
            f'<p><b>Flowers by {E(FLORIST)}</b>{E(florist_text())}</p></div>')


def flowers_by_size(p):
    """[(sizes, flowers)]. One entry with no size names when every size lists the same flowers (nearly all do)."""
    groups = []
    for x in p['fl']['sizes']:
        t = fix_text(x['flowers'])
        if groups and groups[-1][1] == t:
            groups[-1][0].append(x['size'])
        else:
            groups.append(([x['size']], t))
    return [(' and '.join(names) if len(groups) > 1 else '', t) for names, t in groups]


def florist_text():
    """Follows the bold "Flowers by <florist>"."""
    return (', the florist that shares our address at 16445 International Blvd. They design and make every arrangement, and we offer '
            f'their flowers on their behalf. Prices are their listed prices as of {flowers_asof()} and may change.')


CARD_RE = re.compile(r'(<div class="product-card"([^>]*)>)([\s\S]*?</label>\s*</div>\s*</div>)')
SEC_RE = re.compile(r'<div class="section-wrap" id="(cat-[^"]+)">\s*<div class="section-kicker">[^<]*</div>\s*<h2>([^<]*)</h2>')


def attrs_of(open_tag):
    return {k: html.unescape(v) for k, v in re.findall(r'(data-[\w-]+)="([^"]*)"', open_tag)}


def text(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s)).strip()


def parse_cards(fn, s):
    secs = [(m.start(), m.group(1), html.unescape(m.group(2))) for m in SEC_RE.finditer(s)]
    out = []
    for m in CARD_RE.finditer(s):
        a = attrs_of(m.group(2))
        body = m.group(3)
        sec = [x for x in secs if x[0] < m.start()]
        sec = sec[-1] if sec else (0, '', '')
        img = re.search(r'<div class="product-img"><img src="([^"]+)"', body)
        nm = re.search(r'<div class="product-name">([\s\S]*?)</div>', body)
        pr = re.search(r'<div class="product-price">([\s\S]*?)</div>', body)
        meta = re.search(r'<div class="product-meta">([\s\S]*?)</div>', body)
        det = [re.sub(r'\s+', ' ', text(d)) for d in re.findall(r'<div class="product-detail">([\s\S]*?)</div>', body)]
        gal = []
        for part in a.get('data-gallery', '').split('|'):
            if part.strip():
                bits = (part.split('~') + ['', '', ''])[:3]
                gal.append(dict(full=bits[0], thumb=bits[1] or bits[0], label=bits[2]))
        out.append(dict(file=fn, key=a.get('data-item', ''), attrs=a, img=img.group(1) if img else '',
                        name=text(nm.group(1)) if nm else '', price_text=text(pr.group(1)) if pr else '',
                        price=float(a.get('data-price') or 0), meta=text(meta.group(1)) if meta else '',
                        details=det, sec_id=sec[1], sec_title=sec[2], gallery=gal, span=(m.start(), m.end())))
    return out


# --------------------------------------------------------------------------- detail classifier
def classify(details, casket):
    """Label each detail line by its CONTENT (the audit's #2/#4/#9: never by position)."""
    f = {}
    extra = []
    for d in details:
        if re.search(r'\d\s*lbs?$', d):
            f['weight'] = d
        elif re.search(r'\d.*\bin [LWH]\b', d):
            f['dims'] = d
        elif re.search(r'\bcu in\b', d):
            f['capacity'] = d
        elif casket and re.match(r'(Burial|Cremation)\b', d):
            f['suitable'] = d
        elif casket and d.endswith('Interior'):
            f['interior'] = re.sub(r'\s*Interior$', '', d)
        elif casket and d.endswith('Finish'):
            f['finish'] = d
        else:
            extra.append(d)
    if extra:
        f['material'] = extra[0]
    for d in extra[1:]:
        if re.search(r'\b(size|keepsake|token|mini|miniature)\b', d, re.I) and 'size' not in f:
            f['size_note'] = d
        else:
            f['details'] = (f.get('details', '') + '; ' + d).strip('; ')
    return f


def numeric_item(meta):
    m = re.fullmatch(r'#\s*(\d[\d-]*)', meta.strip())
    return m.group(1) if m else ''


def nice_dims(d):
    return d.replace(' x ', ' \u00d7 ')


def fix_text(t):
    t = t.replace('\ufffd', '\u00ae')
    t = re.sub(r'\s*[\u2014\u2013]\s*', ', ', t)  # no em/en dashes in what we print
    return re.sub(r'\s+', ' ', t).strip()


FEAT_SKIP = re.compile(r'^(Constructed of|Suitable for|Designed Specifically for Cremation$)|(Stain|Finish|Exterior Color|Interior|Exterior)$'
                       r'|Painted Finish|Warranty is valid|Due to hand|^Oversize Burial Vault Required$', re.I)


def features_for(p, index):
    row = index.get(p['key'])
    src = None
    feats = []
    if row:
        feats = row['features']
        src = 'Batesville'
    elif p['attrs'].get('data-bvf'):
        feats = p['attrs']['data-bvf'].split('|')
        src = 'Batesville'
    out = []
    for t in feats:
        t = fix_text(t)
        if not t or FEAT_SKIP.search(t):
            continue
        if t not in out:
            out.append(t)
    return out, (src if out else None)


# --------------------------------------------------------------------------- index + images
def load_index(refresh):
    if refresh or not os.path.exists(INDEX_JSON):
        rows = list(csv.DictReader(io.open(os.path.join(SRC, 'INDEX.csv'), encoding='utf-8')))
        idx = {}
        for r in rows:
            idx[r['sku'].strip()] = dict(name=r['product_name'].strip(), category=r['category'], filename=r['filename'],
                                         features=[x.strip() for x in r['features'].split(' ; ') if x.strip()])
        write(INDEX_JSON, json.dumps(idx, ensure_ascii=False, indent=0, sort_keys=True) + '\n')
        print('wrote', INDEX_JSON, len(idx), 'rows (read only from', SRC + ')')
    return json.load(io.open(INDEX_JSON, encoding='utf-8'))


def load_engraving():
    """{store: set of item keys} whose photo shows a sample engraving, and the note printed under them."""
    d = json.load(io.open(ENGR_JSON, encoding='utf-8'))
    return d['note'], {st: set(d.get(st, [])) for st in ('caskets', 'urns', 'keepsakes')}


def mark_engraving(prods, skus):
    """p['engr'] = True for the listed items only. A listed item that is in no catalog stops the build."""
    found = {st: set() for st in skus}
    for p in prods.values():
        p['engr'] = p['key'] in skus.get(p['store'], ())
        if p['engr']:
            found[p['store']].add(p['key'])
    for st, keys in skus.items():
        if keys - found[st]:
            raise SystemExit(f'{ENGR_JSON}: {st} not in the catalogs: {sorted(keys - found[st])}')
    return sum(len(v) for v in found.values())


LARGE_DIR = {'urns': 'urn-images/large', 'keepsakes': 'keepsake-images/large'}


def large_path(p):
    d = LARGE_DIR.get(p['store'])
    return f"{d}/{p['key']}.jpg" if d else ''


def export_images(products, index):
    from PIL import Image
    n = 0
    for p in products:
        dst = large_path(p)
        row = index.get(p['key'])
        if not dst or not row:
            continue
        srcimg = os.path.join(SRC, row['category'], row['filename'])
        if not os.path.exists(srcimg):
            print('  no original for', p['key'], row['filename'])
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        im = Image.open(srcimg).convert('RGB')
        im.thumbnail((1000, 1000), Image.LANCZOS)
        im.save(dst, 'JPEG', quality=80, optimize=True, progressive=True)
        n += 1
    print('exported', n, 'large photos (1000px) from the originals on D: (read only)')


# --------------------------------------------------------------------------- products
CREM_SECTION = 'cat-cremation-caskets'   # "Caskets Suitable for Cremation" on the Cremation & Rental page


def cremation_list(byfile):
    """Item keys of the caskets in the Cremation & Rental page's "Caskets Suitable for Cremation" section:
    BW's cremation list, the only caskets shown as safe to cremate (Martice 12/21)."""
    keys = [c['key'] for c in byfile['cremation-containers-rental-caskets.html'] if c['sec_id'] == CREM_SECTION]
    if not keys:
        raise SystemExit('cremation list: no "Caskets Suitable for Cremation" section found')
    missing = [k for k in keys if k not in {c['key'] for c in byfile['all-caskets.html']}]
    if missing:
        raise SystemExit(f'cremation list: not in All Caskets: {missing}')
    return set(keys)


def build_products(pages, index):
    """One record per product page. Caskets that sit in several catalogs share one page."""
    byfile = {fn: parse_cards(fn, s) for fn, s in pages.items()}
    allc = {c['key']: c for c in byfile['all-caskets.html']}
    crem_list = cremation_list(byfile)
    prods = {}
    pidmap = {}
    for fn in ORDER:
        cfg = CATALOGS[fn]
        for c in byfile[fn]:
            d = cfg['dir']
            kind = None
            if fn == 'cremation-containers-rental-caskets.html':
                if c['sec_id'] == 'cat-cremation-containers':
                    kind = 'container'
                elif c['sec_id'] == 'cat-rental-caskets':
                    kind = 'rental'
                else:
                    d = 'caskets'
            if d == 'caskets':
                src = allc.get(c['key'], c)
                cat = src['attrs'].get('data-cat') or ('metal' if fn == 'metal-caskets.html' else 'wood')
                kind = cat
            elif kind is None:
                kind = cfg['store'][:-1]
            pid = d + '/' + c['key']
            pidmap[(fn, c['key'])] = pid
            if pid in prods:
                prods[pid]['in'].append((fn, c['sec_id'], c['sec_title']))
                if prods[pid]['price_text'] != c['price_text']:
                    print('  !! price differs between catalogs for', pid, prods[pid]['price_text'], c['price_text'])
                continue
            base = allc.get(c['key'], c) if d == 'caskets' else c
            p = dict(base)
            p.update(pid=pid, dir=d, store=cfg['store'], kind=kind, home=fn if d != 'caskets' else 'all-caskets.html',
                     **{'in': [(fn, c['sec_id'], c['sec_title'])]})
            casket = d in ('caskets', 'cremation')
            if d == 'flowers':                       # facts come from flowers-data.json, never from the card's text
                p['fl'] = FLOWER_BY_SKU[p['key']]
                p['f'], p['item'] = {}, p['key']
            else:
                p['f'] = classify(p['details'], casket)
                p['item'] = numeric_item(p['meta'])
            # cremation list, never material (Martice 12/21); containers are made for cremation; rental: not asked
            p['crem'] = (p['key'] in crem_list) if kind in ('metal', 'wood') else {'container': True}.get(kind)
            p['features'], p['feat_src'] = features_for(p, index)
            if kind in ('metal', 'wood') and not p['crem']:   # off the cremation list: no Batesville cremation wording either
                p['features'] = [t for t in p['features'] if not re.search(r'cremat', t, re.I)]
                p['feat_src'] = p['feat_src'] if p['features'] else None
            prods[pid] = p
    return byfile, prods, pidmap


def kicker(p):
    k = p['kind']
    if k == 'flower':
        return p['in'][0][2]
    if k == 'metal':
        return 'Metal casket'
    if k == 'wood':
        return 'Cloth-covered casket' if 'Cloth' in p['f'].get('material', '') else 'Wood casket'
    sec = p['in'][0][1]
    return SECTION_KICKER.get(sec, p['in'][0][2] or p['store'][:-1].title())


def size_text(p):
    s = p['attrs'].get('data-size', '')
    if not s:
        return '', ''
    iw = p['attrs'].get('data-iw')
    if s.startswith('Oversize'):
        small = (f'{iw}-inch interior width. ' if iw else '') + \
                ('Needs an oversize burial vault.' if 'needs' in s else 'Fits a standard burial vault.')
        return 'Oversize', small
    return 'Standard', 'Fits a standard burial vault.'


def size_line(p):
    """One line: 'Standard, fits a standard burial vault' / 'Oversize, 28 in. interior width, needs an oversize burial vault'."""
    st, small = size_text(p)
    if not st:
        return ''
    bits = [b.strip().rstrip('.') for b in small.split('. ') if b.strip()]
    return ', '.join([st] + [b[0].lower() + b[1:] if not b[0].isdigit() else b for b in bits])


def finish_text(p):
    a = p['attrs']
    if p['kind'] == 'wood' and a.get('data-finish'):
        fin = ', '.join(x.lower() if i else x for i, x in enumerate(a['data-finish'].split('|')))
        return (a['data-stain'] + ' stain, ' + fin[0].lower() + fin[1:]) if a.get('data-stain') else fin
    return p['f'].get('finish', '')


def suitable_text(p):
    if p['kind'] in ('metal', 'wood'):          # caskets: the cremation list decides, never Batesville's line
        return 'Burial or cremation' if p['crem'] else 'Burial'
    return p['f'].get('suitable', '')


def suitable_card(p, d):
    """A casket card's own suitable-for line, rewritten to follow the cremation list."""
    if p['store'] == 'caskets' and p['kind'] in ('metal', 'wood') and re.fullmatch(r'Burial|Burial or Cremation|Cremation', d):
        return 'Burial or Cremation' if p['crem'] else 'Burial'
    return d


def crem_row(p):
    if p['crem'] is None:
        return None
    if p['crem']:
        why = 'Made for cremation.' if p['kind'] == 'container' else 'On our cremation list.'
        return ('Safe to cremate', 'Yes', why, 'yes')
    return ('Safe to cremate', 'No', 'Metal caskets are for burial.' if p['kind'] == 'metal' else 'For burial.', 'no')


def maker(p):
    m = p['meta'].strip()
    if not m or p['item'] or m.lower().startswith('ask to see'):
        return ''
    return m


def spec_rows(p):
    f = p['f']
    rows = []
    if p['item']:
        rows.append(('Item number', '#' + p['item']))
    if maker(p):
        rows.append(('Maker', maker(p)))
    if p['dir'] in ('caskets', 'cremation'):
        rows += [('Construction', f.get('material', '')), ('Interior', f.get('interior', ''))]
        if p['kind'] == 'wood' and p['attrs'].get('data-stain'):
            rows.append(('Stain', p['attrs']['data-stain'] + ' stain'))
            fin = p['attrs'].get('data-finish', '')
            rows.append(('Finish', ', '.join(fin.split('|')) if fin else f.get('finish', '')))
        else:
            rows.append(('Finish', f.get('finish', '')))
        rows.append(('Suitable for', suitable_text(p)))
        st, small = size_text(p)
        rows.append(('Size', size_line(p)))
        rows += [('Exterior dimensions', nice_dims(f.get('dims', ''))), ('Weight', f.get('weight', ''))]
    else:
        rows += [('Material', f.get('material', '')), ('Capacity', f.get('capacity', '')),
                 ('Dimensions', nice_dims(f.get('dims', ''))), ('Weight', f.get('weight', '')),
                 ('Size', f.get('size_note', '')), ('Details', f.get('details', ''))]
    return [(k, v) for k, v in rows if v]


def key_rows(p):
    """The 4 or 5 facts beside the photo (label, value, small note, css class)."""
    if p['kind'] == 'flower':
        z = p['fl']['sizes']
        rows = [(x['size'], money(x['price']), 'Item #' + x['sku'], 'size') for x in z] if len(z) > 1 else [('Size', 'One size', '', '')]
        return rows + [r for r in [('Type', p['in'][0][2], '', ''), ('Colors', ', '.join(p['fl']['colors']), '', '')] if r[1]]
    f = p['f']
    rows = []
    if p['dir'] in ('caskets', 'cremation'):
        rows.append(('Material', f.get('material', ''), '', ''))
        rows.append(('Interior', f.get('interior', ''), '', ''))
        if p['kind'] in ('metal', 'wood'):
            rows.append(('Finish', finish_text(p), '', ''))
        cr = crem_row(p)
        if cr:
            rows.append(cr)
        elif f.get('suitable'):
            rows.append(('Suitable for', f['suitable'], '', ''))
        st, small = size_text(p)
        if st:
            rows.append(('Size', st, small, ''))
        elif f.get('dims'):
            rows.append(('Dimensions', nice_dims(f['dims']), '', ''))
    else:
        rows += [('Material', f.get('material', ''), '', ''), ('Capacity', f.get('capacity', ''), '', ''),
                 ('Size', nice_dims(f.get('dims', '')) or f.get('size_note', ''), '', ''), ('Weight', f.get('weight', ''), '', '')]
        if f.get('details'):
            rows.append(('Details', f['details'], '', ''))
    return [r for r in rows if r[1]]


def card_sub(p_or_card, store):
    if store == 'flowers':
        n = len(p_or_card['fl']['sizes'])
        return ' \u00b7 '.join(b for b in [', '.join(p_or_card['fl']['colors']), f'{n} sizes' if n > 1 else ''] if b)
    f = p_or_card['f']
    if store == 'caskets':
        bits = [f.get('material', ''), (f.get('interior', '') + ' interior') if f.get('interior') else '']
    else:
        cap = re.sub(r'\s*\(.*\)$', '', f.get('capacity', ''))
        bits = [f.get('material', ''), cap or f.get('size_note', '')]
    return ' \u00b7 '.join(b for b in bits if b)


def doc_title(p):
    t = p['name'].replace('/', ' - ')
    return f"{t} #{p['item']} - Bonney Watson" if p['item'] else f'{t} - Bonney Watson'


def compare_groups(p):
    if p['kind'] == 'flower':
        return [
            ['Sizes and prices', [[z['size'], money(z['price'])] for z in p['fl']['sizes']]],
            ['Arrangement', [['Type', p['in'][0][2]], ['Colors', ', '.join(p['fl']['colors'])],
                             ['Flowers', ' '.join((names + ': ' if names else '') + t for names, t in flowers_by_size(p))]]],
        ]
    f = p['f']
    if p['store'] == 'caskets':
        st, small = size_text(p)
        typ = {'metal': 'Metal', 'wood': 'Wood', 'container': 'Cremation container', 'rental': 'Rental casket'}.get(p['kind'], '')
        cr = crem_row(p)
        return [
            ['Size and weight', [['Size', size_line(p)],
                                 ['Exterior dimensions', nice_dims(f.get('dims', ''))], ['Weight', f.get('weight', '')]]],
            ['Construction', [['Type', typ], ['Material', f.get('material', '')],
                              ['Stain', (p['attrs'].get('data-stain', '') + ' stain') if p['attrs'].get('data-stain') else ''],
                              ['Finish', finish_text(p) if p['kind'] != 'wood' else ', '.join(p['attrs'].get('data-finish', '').split('|')) or f.get('finish', '')]]],
            ['Interior', [['Interior', f.get('interior', '')]]],
            ['Burial or cremation', [['Suitable for', suitable_text(p)], ['Safe to cremate', cr[1] if cr else '']]],
        ]
    return [
        ['Size', [['Capacity', f.get('capacity', '')], ['Dimensions', nice_dims(f.get('dims', ''))],
                  ['Weight', f.get('weight', '')], ['Size', f.get('size_note', '')]]],
        ['Material', [['Material', f.get('material', '')], ['Details', f.get('details', '')]]],
    ]


# --------------------------------------------------------------------------- shared chrome
ICON = {
    'ext': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    'print': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    'cmp': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/></svg>',
    'back': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    'search': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    'zoom': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="7"/><path d="M21 21l-5.5-5.5M10.5 7.5v6M7.5 10.5h6"/></svg>',
    'grid': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
    'list': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    'filter': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>',
    'menu': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
    'check': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>',
    'x': '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>',
}
NEWTAB = '<span class="sr-only"> (opens in a new tab)</span>'


def topbar(root, on):
    links = ''.join(f'<a href="{root}{h}"{" class=on aria-current=page" if lbl == on else ""}>{lbl}</a>' for h, lbl in TOPNAV)
    return (f'<header class="topbar no-print"><div class="topbar-in">'
            f'<img class="topbar-logo" src="{root}logo.svg" alt="Bonney Watson">'
            f'<nav class="topnav fam-hide" aria-label="Catalogs">{links}</nav><div class="sp"></div>'
            f'<a class="guides nav-back" href="{root}guides.html">All Guides</a>'
            f'<details class="menu fam-hide"><summary aria-label="Menu">{ICON["menu"]}</summary>'
            f'<nav class="menu-panel" aria-label="Catalogs">{links}<a href="{root}guides.html">All Guides</a></nav></details>'
            f'</div></header>')


FAMILY_STYLE = '<style>html.family-view .nav-back,html.family-view .site-footer,html.family-view .fam-hide{display:none!important;}</style>'
FAMILY_SCRIPT = "<script>if(/[?&]family(=|&|$)/.test(location.search))document.documentElement.classList.add('family-view');</script>"


def tray(store, root, extra_cls=''):
    one, many = STORE_NOUN[store]
    return (f'<div class="compare-tray no-print{extra_cls}" id="compareTray" role="region" aria-label="Compare {many}" '
            f'data-store="{store}" data-root="{root}">'
            f'<div class="tray-in"><div class="tray-title">Compare {many}<span><span id="compareCount">0</span> of 4 picked</span></div>'
            f'<div class="slots"><div class="slots-filled" id="compareTrayItems"></div><div class="slots-empty" id="compareTrayEmpty"></div></div>'
            f'<span class="compare-tray-msg" id="compareTrayMsg" role="status"></span>'
            f'<button class="btn btn-ghost" id="compareClearBtn" type="button">Clear</button>'
            f'<a class="btn btn-orange" id="compareOpenBtn" href="{root}catalog/compare.html?type={store}" target="_blank" rel="noopener">'
            f'{ICON["cmp"]} <span id="compareOpenLabel">Compare</span>{NEWTAB}</a>'
            f'</div></div>')


# --------------------------------------------------------------------------- catalog page patch
MARK_RE = re.compile(r'<!--cr:[a-z-]+-->[\s\S]*?<!--/cr-->\n?')


def cr(name, body):
    return f'<!--cr:{name}-->{body}<!--/cr-->\n'


def div_span(s, start):
    """[start, end) of the balanced <div> that opens at s[start]."""
    depth = 0
    for m in re.compile(r'<div\b|</div>').finditer(s, start):
        depth += 1 if m.group(0) == '<div' else -1
        if depth == 0:
            return start, m.end()
    raise ValueError('unbalanced div at %d' % start)


def remove_div(s, marker):
    i = s.find(marker)
    if i < 0:
        return s
    a, b = div_span(s, i)
    a = s.rfind('\n', 0, a) + 1                       # whole line
    prev = s.rfind('\n', 0, a - 1) + 1
    if re.fullmatch(r'\s*<!--[^>]*-->\s*', s[prev:a - 1] or 'x'):
        a = prev                                       # and the old label comment above it
    if s[b:b + 1] == '\n':
        b += 1
    return s[:a] + s[b:]


def remove_script(s, signature):
    i = s.find(signature)
    if i < 0:
        return s
    a = s.rfind('<script>', 0, i)
    b = s.index('</script>', i) + len('</script>')
    tail = s[b:]
    m = re.match(r'\n?<!-- [a-z-]+:[a-z-]+-end -->', tail)
    if m:
        b += m.end()
    if s[b:b + 1] == '\n':
        b += 1
    return s[:a] + s[b:]


def patch_once(s, old, new, label, fn):
    if new in s:
        return s
    if s.count(old) != 1:
        raise SystemExit(f'{fn}: anchor for {label} found {s.count(old)} times')
    return s.replace(old, new, 1)


def patch_catalog(fn, s, prods, pidmap, counts):
    cfg = CATALOGS[fn]
    store = cfg['store']
    s = MARK_RE.sub('', s)

    # --- old pop-up, single print sheet, in-page compare: gone (the product page and compare page replace them)
    for marker in ['<div class="product-modal-overlay" id="productModal">', '<div id="printSheet">',
                   '<div class="compare-tray no-print" id="compareTray">', '<div class="compare-overlay no-print" id="compareOverlay">',
                   '<div class="photo-lightbox no-print" id="photoLightbox">', '<div id="compareSheet">']:
        s = remove_div(s, marker)
    for sig in ["var overlay = document.getElementById('productModal');", 'var ROW_LABELS = [',
                '/* casket-facets:modal', '/* aa-gallery:js']:
        s = remove_script(s, sig)

    # --- head: shared stylesheet + family switch that also hides the new catalog nav
    s = re.sub(r'<style>html\.family-view [^<]*</style>\n', FAMILY_STYLE + '\n', s, count=1)
    if FAMILY_STYLE not in s:
        raise SystemExit(fn + ': family-view style line not found')
    i = s.index('</head>')
    s = s[:i] + cr('head', '<link rel="stylesheet" href="catalog/catalog.css">') + s[i:]

    # --- nav -> topbar
    s = re.sub(r'<nav class="site-nav no-print">[\s\S]*?</nav>\n', '', s, count=1)
    i = s.index('<body>') + len('<body>\n')
    s = s[:i] + cr('topbar', f'<a class="skip" href="#results">Skip to the {cfg["noun"]}s</a>' + topbar('', cfg['top'])) + s[i:]

    # --- cards: link, sub line, search text, cremation from BW's cremation list
    cards = parse_cards(fn, s)
    out, last = [], 0
    for c in cards:
        a0, b0 = c['span']
        block = s[a0:b0]
        p = prods[pidmap[(fn, c['key'])]]
        op = block[:block.index('>') + 1]
        new_op = re.sub(r' data-(?:crem|search|href)="[^"]*"', '', op)
        add = f' data-href="{p["pid"]}.html"'
        if store == 'caskets' and p['crem'] is not None and p['kind'] in ('metal', 'wood'):
            add += ' data-crem="%s"' % ('Yes' if p['crem'] else 'No')
        sub = card_sub(p, store)
        dets = [suitable_card(p, d) for d in c['details']]
        a = c['attrs']
        fl = p.get('fl') or {}
        hay = ' '.join([' '.join(z['flowers'] + ' #' + z['sku'] for z in fl.get('sizes', [])), ' '.join(fl.get('colors', [])), c['meta'], ' '.join(dets), sub, p['f'].get('material', ''), kicker(p), a.get('data-size', ''), a.get('data-color', ''),
                        a.get('data-icol', ''), a.get('data-ifab', ''), a.get('data-stain', ''), a.get('data-tone', ''),
                        a.get('data-finish', '').replace('|', ' '), a.get('data-feat', '').replace('|', ' '),
                        'cremation crematable' if p['crem'] else '']).lower()
        add += ' data-search="%s"' % E(re.sub(r'\s+', ' ', hay).strip())
        new_op = new_op[:-1] + add + '>'
        block = new_op + block[len(op):]
        block = re.sub(r'\n?\s*<a class="card-link"[\s\S]*?</a>', '', block, count=1)
        block = re.sub(r'\n?\s*<div class="card-sub">[\s\S]*?</div>', '', block, count=1)
        link = (f'\n          <a class="card-link" href="{p["pid"]}.html" target="_blank" rel="noopener">'
                f'<h3 class="sr-only">{E(c["name"])}</h3><span class="sr-only">(opens in a new tab)</span></a>')
        block = block.replace(new_op, new_op + link, 1)
        if sub:
            block = re.sub(r'(<div class="product-name">[\s\S]*?</div>)',
                           lambda m: m.group(1) + f'\n            <div class="card-sub">{E(sub)}</div>', block, count=1)
        # Sample-engraving note right under the photo, only on the listed items (Martice 12/21). Prints too.
        block = re.sub(r'\n?[ \t]*<div class="card-engr">[^<]*</div>', '', block, count=1)
        if p.get('engr'):
            ia, ib = div_span(block, block.index('<div class="product-img"'))
            block = block[:ib] + f'\n          <div class="card-engr">{E(ENGR_NOTE)}</div>' + block[ib:]
        # Suitable-for line follows BW's cremation list (Martice 12/21): the listed caskets "Burial or Cremation",
        # every other casket "Burial", whatever the material or Batesville's own line.
        block = re.sub(r'<div class="product-detail">(Burial|Burial or Cremation|Cremation)</div>',
                       lambda m: f'<div class="product-detail">{suitable_card(p, m.group(1))}</div>', block)
        out.append(s[last:a0])
        out.append(block)
        last = b0
    out.append(s[last:])
    s = ''.join(out)

    # --- facet engine: expose state for catalog.js, search detail lines, "#" prefix, cremation-list facet
    s = re.sub(r'  window\.bwFacetApi = .*?/\*cr-api\*/\n', '', s)
    s = patch_once(s, "  window.filterCards = applyFilters;\n",
                   "  window.filterCards = applyFilters;\n  window.bwFacetApi = { facets: FACETS, selected: selected, cards: allCards, vals: (typeof facetVals === 'function') ? facetVals"
                   " : function(f, card){ var v = f.value(card); return Array.isArray(v) ? v.filter(Boolean) : (v ? [v] : []); } }; /*cr-api*/\n",
                   'facet api', fn)
    s = patch_once(s, "var q = document.getElementById('searchInput').value.trim().toLowerCase();",
                   "var q = document.getElementById('searchInput').value.trim().toLowerCase().replace(/^#\\s*/, ''); /*cr-q*/",
                   'search #', fn)
    s = patch_once(s, "if(q && name.indexOf(q)===-1 && item.indexOf(q)===-1) return false;",
                   "if(q && name.indexOf(q)===-1 && item.indexOf(q)===-1 && (card.getAttribute('data-search')||'').indexOf(q)===-1) return false; /*cr-search*/",
                   'search details', fn)
    s = s.replace("{ key:'cremation', label:'Cremation', value:function(card){ return card.getAttribute('data-cremation')||''; } },",
                  "{ key:'crem', label:'Safe to cremate', value:function(card){ return card.getAttribute('data-crem')||''; } },")

    # --- print sheet signature: Family Service Director (binding), same in all six pages
    s = s.replace("'Family Service Advisor \\u00b7 Bonney Watson'", "'%s \\u00b7 Bonney Watson'" % ADVISOR_TITLE)

    # --- cover (prints in the static PDF) + footer copy, counts from the data
    n = len(cards)
    lo, hi = min(c['price'] for c in cards), max(c['price'] for c in cards)
    if store == 'flowers':
        hi = max(z['price'] for p in FLOWERS['products'] for z in p['sizes'])
    lede_html, cover_sub = lede(fn, cards, prods, lo, hi)
    s = re.sub(r'(<div class="cover-sub">)[\s\S]*?(</div>)', lambda m: m.group(1) + cover_sub + m.group(2), s, count=1)
    s = re.sub(r'(<div class="footer-legal">[^<]*<br>)[^<]*(</div>)', lambda m: m.group(1) + footer_line(fn, cards) + m.group(2), s, count=1)
    secs = {}
    for c in cards:
        secs.setdefault(c['sec_id'], [c['sec_title'], 0])[1] += 1
    for sid, (title, k) in secs.items():
        if sid:
            s = re.sub(rf'(<a href="#{sid}">[^<]*<span[^>]*>\()\d+(\)</span>)', lambda m: m.group(1) + str(k) + m.group(2), s, count=1)

    # --- page header (screen) above the old cover (print only now)
    tabs = ''.join(f'<a href="{h}"{" class=on aria-current=page" if h == fn else ""}>{lbl}<span class="n">{counts[h]}</span></a>'
                   for h, lbl in cfg['tabs'])
    secnav = ''
    if len([k for k in secs if k]) > 1:
        secnav = '<nav class="secnav" aria-label="Sections">' + ''.join(
            f'<a href="#{sid}">{E(t)}<span class="n">{k}</span></a>' for sid, (t, k) in secs.items() if sid) + '</nav>'
    phead = (f'<section class="phead no-print"><div class="phead-in">'
             f'<nav class="crumbs fam-hide" aria-label="Breadcrumb"><a href="guides.html">Guides</a><span class="sep">/</span>'
             f'<span>Catalogs</span><span class="sep">/</span><span>{cfg["crumb"]}</span></nav>'
             f'<h1>{cfg["h1"]}</h1><p class="lede">{lede_html}</p>'
             + (florist_credit('') if store == 'flowers' else '') +
             f'<nav class="cattabs" aria-label="Catalogs">{tabs}</nav></div></section>')
    i = s.index('<div class="doc-sheet">')
    s = s[:i] + cr('phead', phead) + s[i:]

    # --- filter bar: search + facets move to the sidebar; results toolbar stays in .filter-bar
    fb_a = s.index('  <div class="filter-bar')
    fb_a, fb_b = div_span(s, fb_a)
    fb = s[fb_a:fb_b]
    sort = re.search(r'<select class="filter-sort" id="sortSelect"[^>]*>([\s\S]*?)</select>', fb).group(1)
    sort = re.sub(r'\s+', ' ', sort).strip()
    count_txt = re.search(r'<span class="filter-count" id="filterCount"[^>]*>([^<]*)</span>', fb).group(1)
    prt = re.search(r'<button type="button" class="filter-print"[\s\S]*?</button>', fb).group(0)
    one, many = cfg['noun'], cfg['noun'] + 's'
    newfb = ('  <div class="filter-bar no-print">\n'
             f'    <div class="mbar"><button type="button" class="btn btn-line" id="mFilterBtn" aria-controls="catSide" aria-expanded="false">{ICON["filter"]} Filter <b id="mFilterN"></b></button></div>\n'
             f'    <span class="filter-count" id="filterCount">{count_txt}</span>\n'
             '    <span class="sp"></span>\n'
             f'    <label class="sel"><span class="k">Sort</span><select class="filter-sort" id="sortSelect" onchange="filterCards()" aria-label="Sort">{sort}</select></label>\n'
             f'    <span class="viewtog" role="group" aria-label="Layout"><button type="button" class="on" data-view="grid" aria-pressed="true" aria-label="Grid">{ICON["grid"]}</button>'
             f'<button type="button" data-view="list" aria-pressed="false" aria-label="List">{ICON["list"]}</button></span>\n'
             '    <button type="button" class="facet-clear" id="facetClear" hidden onclick="clearFacets()">Clear filters</button>\n'
             f'    {prt}\n'
             '  </div>\n')
    s = s[:fb_a] + newfb + s[fb_b:].lstrip('\n')
    fb_a = s.index('  <div class="filter-bar')
    side = (f'<div class="cat" data-store="{store}" data-noun="{one}" data-nouns="{many}">'
            f'<aside class="side no-print" id="catSide" aria-label="Filters">'
            f'<div class="side-head"><b>Filters</b><button type="button" class="side-close" id="sideClose" aria-label="Close filters">{ICON["x"]}</button></div>'
            f'<div class="side-search">{ICON["search"]}<input type="search" id="searchInput" placeholder="{cfg.get("search", "Search name, item # or material")}" '
            f'aria-label="Search {many}" oninput="filterCards()" autocomplete="off"></div>'
            f'<div class="facets" id="facets"></div>'
            f'<div class="side-foot"><button type="button" class="btn btn-slate" id="sideDone">Show results</button></div>'
            f'</aside><div class="cat-results" id="results" tabindex="-1">\n')
    s = s[:fb_a] + cr('layout-open', side) + s[fb_a:]
    i = s.index('  <div class="filter-bar')
    j = div_span(s, i)[1] + 1
    extra = (f'<div class="chips no-print" id="crChips" aria-label="Filters in use"></div>'
             f'<div class="cr-empty no-print" id="crEmpty" hidden><p><b>No {many} match.</b> Try fewer filters or a different search.</p>'
             f'<button type="button" class="btn btn-line" id="crEmptyClear">Clear filters and search</button></div>'
             + secnav)
    s = s[:j] + cr('results-top', extra) + s[j:]
    i = s.index('  <div class="doc-footer">')
    s = s[:i] + cr('layout-close', '</div></div>') + s[i:]

    # --- tray + script
    i = s.index('<div id="filterSheet"></div>')
    s = s[:i] + cr('tray', tray(store, '')) + s[i:]
    i = s.rindex('</body>')
    s = s[:i] + cr('js', '<script src="catalog/catalog.js" defer></script>') + s[i:]
    return s


def lede(fn, cards, prods, lo, hi):
    n = len(cards)
    rng = f'{money(lo)} to {money(hi)}'
    store = CATALOGS[fn]['store']
    if fn == 'all-caskets.html':
        a, b = f'{n} metal and wood caskets', f' from Batesville, {rng}.'
    elif fn == 'metal-caskets.html':
        a, b = f'{n} metal caskets', f' from Batesville in steel, stainless steel, copper and bronze, {rng}. Metal caskets are for burial.'
    elif fn == 'wood-caskets.html':
        a, b = f'{n} wood caskets', f' from Batesville in solid wood, wood veneers and cloth-covered fiberboard, {rng}.'
    elif fn == 'cremation-containers-rental-caskets.html':
        a, b = f'{n} cremation containers, rental caskets and caskets that are safe to cremate', f', {rng}.'
    elif fn == 'sympathy-flowers.html':
        a, b = f'{n} arrangements', f' by {FLORIST}, {rng}.'
    else:
        makers = ['Batesville'] + [VENDOR_NAMES[v] for v in VENDOR_NAMES if any(c['attrs'].get('data-vendor') == v for c in cards)]
        mk = ', '.join(makers[:-1]) + ' and ' + makers[-1]
        noun = 'urns' if fn == 'urns-guide.html' else 'keepsakes, miniature urns and pendants'
        a, b = f'{n} {noun}', f' from {mk}, {rng}.'
    one = CATALOGS[fn]['noun']
    lede_html = f'<b>{a}</b>{E(b)} Click any {one} to open its own page in a new tab.'
    return lede_html, E(a + b)


def footer_line(fn, cards):
    if fn == 'sympathy-flowers.html':
        return f'Flowers designed and made by {E(FLORIST)}, 16445 International Blvd. Prices subject to change.'
    if fn == 'cremation-containers-rental-caskets.html':
        return 'All caskets and containers by Batesville. Prices subject to change.'
    if fn in ('urns-guide.html', 'keepsake-urns-guide.html'):
        makers = ['Batesville'] + [VENDOR_NAMES[v] for v in VENDOR_NAMES if any(c['attrs'].get('data-vendor') == v for c in cards)]
        return ('Urns' if fn == 'urns-guide.html' else 'Keepsakes') + ' by ' + ', '.join(makers[:-1]) + ' and ' + makers[-1] + '. Prices subject to change.'
    return 'All caskets by Batesville. Prices subject to change.'


# --------------------------------------------------------------------------- product page
def product_card(p, root):
    sub = card_sub(p, p['store'])
    item = f'#{p["item"]}' if p['item'] else E(maker(p))
    return (f'<article class="rcard"><a class="rcard-link" href="{root}{p["pid"]}.html" target="_blank" rel="noopener">'
            f'<div class="rcard-photo"><img src="{root}{p["img"]}" alt="" loading="lazy"></div>'
            f'<div class="rcard-body"><h3 class="rcard-name">{E(p["name"])}{ICON["ext"]}</h3>{NEWTAB}'
            f'<div class="rcard-sub">{E(sub)}</div>'
            f'<div class="rcard-row"><span class="rcard-price">{E(p["price_text"])}</span><span class="rcard-item">{item}</span></div></div></a></article>')


def related(p, prods):
    fn, sid, _ = p['in'][0]
    pool = [q for q in prods.values() if q['pid'] != p['pid'] and any(x[0] == fn and x[1] == sid for x in q['in'])
            and q['dir'] == p['dir'] and (p['kind'] not in ('metal', 'wood') or q['kind'] == p['kind'])]
    pool.sort(key=lambda q: (abs(q['price'] - p['price']), q['name']))
    return sorted(pool[:4], key=lambda q: q['price'])


def flower_panels(p):
    """Under the photo: the flowers in it, and about it."""
    body = ''.join('<p class="note-plain">' + (f'<b>{E(names)}:</b> ' if names else '') + E(t) + '</p>' for names, t in flowers_by_size(p))
    return (f'<section class="panel fl-list"><h2>Flowers in this arrangement</h2>{body}</section>\n'
            f'<section class="panel"><h2>About this arrangement</h2><p class="note-plain">{E(fix_text(p["fl"]["desc"]))}</p></section>\n'
            f'<section class="panel florist-panel">{florist_credit("../")}</section>')


def product_page(p, prods):
    root = '../'
    store = p['store']
    one, many = STORE_NOUN[store]
    home_fn = p['in'][0][0] if p['dir'] != 'caskets' else 'all-caskets.html'
    home_cfg = CATALOGS[home_fn]
    back_lbl = {'caskets': 'caskets', 'cremation': 'cremation &amp; rental', 'urns': 'urns', 'keepsakes': 'keepsakes',
                'flowers': 'sympathy flowers'}[p['dir']]
    big = large_path(p) if large_path(p) and os.path.exists(large_path(p)) else p['img']
    gal = p['gallery']
    main_label = ''
    thumbs = ''
    if gal:
        items = [dict(full=big, thumb=p['img'], label='')] + gal
        thumbs = '<div class="thumbs" role="group" aria-label="More photos">' + ''.join(
            f'<button type="button" class="thumb{" on" if i == 0 else ""}" data-full="{root}{E(g["full"])}" data-label="{E(g["label"])}" '
            f'aria-pressed="{"true" if i == 0 else "false"}" aria-label="{E(("Photo " + str(i + 1)) + (": " + g["label"] if g["label"] else ""))}">'
            f'<img src="{root}{E(g["thumb"])}" alt="" loading="lazy"></button>' for i, g in enumerate(items)) + '</div>'
    pending = p['attrs'].get('data-photo') == 'pending'
    keys = ''
    for k, v, small, cls in key_rows(p):
        val = E(v)
        if cls == 'yes':
            val = f'<span class="yes">{ICON["check"]} {val}</span>'
        keys += f'<li><span class="k">{k}</span><span class="v{" size" if cls == "size" else ""}">{val}{f"<small>{E(small)}</small>" if small else ""}</span></li>'
    spec = ''.join(f'<tr><th scope="row">{k}</th><td>{E(v)}</td></tr>' for k, v in ([] if store == 'flowers' else spec_rows(p)))
    feats = ''
    if p['features']:
        feats = ('<section class="panel"><h2>Features</h2><ul class="feats">' + ''.join(f'<li>{E(t)}</li>' for t in p['features'])
                 + '</ul>' + ('<p class="note">Features as listed by Batesville.</p>' if p['feat_src'] == 'Batesville' else '') + '</section>')
    elif pending:
        feats = '<section class="panel"><h2>About this one</h2><p class="note-plain">We do not have a photo of this one yet. Ask to see it in person.</p></section>'
    panels = flower_panels(p) if store == 'flowers' else f'<section class="panel"><h2>Specifications</h2><table class="spec">{spec}</table></section>\n{feats}'
    rel = related(p, prods)
    rel_html = ''
    if rel:
        rel_title = {'metal': 'Similar metal caskets', 'wood': 'Similar wood caskets'}.get(p['kind'], 'More like this')
        rel_html = (f'<section class="related no-print"><div class="related-h"><h2>{rel_title}</h2>'
                    f'<a href="{root}{home_fn}">See all {back_lbl}</a></div>'
                    f'<div class="rgrid">{"".join(product_card(q, root) for q in rel)}</div></section>')
    crumbs = (f'<a href="{root}{home_fn}">{home_cfg["crumb"]}</a><span class="sep">/</span>'
              + (f'<a href="{root}{"metal" if p["kind"] == "metal" else "wood"}-caskets.html">{"Metal" if p["kind"] == "metal" else "Wood"}</a><span class="sep">/</span>'
                 if p['kind'] in ('metal', 'wood') else (f'<span>{E(p["in"][0][2])}</span><span class="sep">/</span>' if p['in'][0][2] else ''))
              + f'<span aria-current="page">{E(p["name"])}</span>')
    sheet_title = {'metal': 'Casket Selection', 'wood': 'Casket Selection', 'container': 'Cremation Container Selection',
                   'rental': 'Rental Casket Selection', 'urn': 'Urn Selection', 'keepsake': 'Keepsake Selection',
                   'flower': 'Sympathy Flowers'}.get(p['kind'], 'Selection')
    item_line = f'<div class="pitem">Item #{E(p["item"])}</div>' if p['item'] else (f'<div class="pitem">{E(maker(p))}</div>' if maker(p) else '')
    data = dict(store=store, key=p['pid'], name=p['name'], price=p['price_text'], img=p['img'], href=p['pid'] + '.html',
                item=p['item'] or maker(p))
    foot_id = f'Item #{E(p["item"])} \u00b7 ' if p['item'] else ''
    pend_note = '<span class="pending-note">Photo coming soon</span>' if pending else ''
    engr_note = f'<p class="engr-note">{E(ENGR_NOTE)}</p>' if p.get('engr') else ''
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>{E(doc_title(p))}</title>
<link rel="icon" type="image/svg+xml" href="{root}favicon.svg">
<link rel="stylesheet" href="{root}catalog/catalog.css">
{FAMILY_STYLE}
{FAMILY_SCRIPT}
</head>
<body class="cr-page" data-root="{root}" data-product='{E(json.dumps(data, ensure_ascii=False))}'>
<a class="skip" href="#main">Skip to product</a>
{topbar(root, {"caskets": "Caskets", "cremation": "Cremation &amp; Rental", "urns": "Urns", "keepsakes": "Keepsakes", "flowers": "Flowers"}[p["dir"]])}
<main class="pp" id="main">
<div class="ps-mast print-only"><img src="{root}catalog/logo-slate.svg" alt="Bonney Watson"><div class="r"><b>{sheet_title}</b>{ADDRESS} \u00b7 {PHONE}</div></div>
<div class="pp-top no-print"><a class="back" id="backLink" href="{root}{home_fn}">{ICON["back"]} Back to {back_lbl}</a>
<nav class="crumbs" aria-label="Breadcrumb">{crumbs}</nav></div>
<section class="hero">
<div class="gallery"><button type="button" class="gallery-main{" urn" if store != "caskets" else ""}" id="galleryMain" aria-label="Enlarge photo of {E(p["name"])}">
<img id="mainImg" src="{root}{E(big)}" alt="{E(p["name"])}"><span class="zoom no-print">{ICON["zoom"]} <span class="zoom-t">Click to enlarge</span></span>{pend_note}</button>
{engr_note}<div class="gallery-label" id="galleryLabel" aria-live="polite">{E(main_label)}</div>{thumbs}</div>
<div class="summary">
<div class="kicker">{E(kicker(p))}</div>
<h1 class="pname">{E(p["name"])}</h1>
{item_line}
<div class="pprice">{E(p["price_text"])}</div>
<ul class="keys">{keys}</ul>
<div class="actions no-print"><button class="btn btn-slate" type="button" id="cmpToggle" aria-pressed="false">{ICON["cmp"]} <span>Add to compare</span></button>
<button class="btn btn-line" type="button" id="printBtn">{ICON["print"]} Print this page</button></div>
<p class="cmp-msg no-print" id="cmpMsg" role="status"></p>
<div class="ask no-print"><span>Questions? <b>{ADVISOR}</b>, {ADVISOR_TITLE}</span><span>{PHONE}</span></div>
</div>
</section>
<div class="sections">
{panels}
</div>
<div class="ps-foot print-only"><div><b>{ADVISOR}</b>{ADVISOR_TITLE} \u00b7 Bonney Watson</div><div class="r">{EMAIL} \u00b7 {PHONE}<br>{foot_id}<span class="print-date"></span></div></div>
{rel_html}
</main>
<footer class="site-footer no-print"><a href="{root}guides.html">Back to Family Guides &amp; Resources</a></footer>
{tray(store, root)}
<script src="{root}catalog/catalog.js" defer></script>
</body></html>
'''


# --------------------------------------------------------------------------- compare data
def compare_data(prods, store):
    out = {}
    for p in sorted(prods.values(), key=lambda q: q['price']):
        if p['store'] != store:
            continue
        big = large_path(p) if large_path(p) and os.path.exists(large_path(p)) else p['img']
        out[p['pid']] = dict(name=p['name'], price=p['price_text'], item=p['item'], maker=maker(p), img=p['img'], big=big,
                             href=p['pid'] + '.html', kind=p['kind'], kicker=kicker(p),
                             groups=[[g, [[k, v] for k, v in rows if v]] for g, rows in compare_groups(p)],
                             features=p['features'])
        if p.get('engr'):
            out[p['pid']]['engr'] = ENGR_NOTE     # compare Photos view prints it under the photo
    return ('/* Generated by scripts/build_catalog_refresh.py. Do not edit by hand. */\n'
            f'window.BW_COMPARE_DATA = window.BW_COMPARE_DATA || {{}};\nwindow.BW_COMPARE_DATA[{json.dumps(store)}] = '
            + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
            # the compare page shows this credit above the table, on screen and in print
            + (f'window.BW_COMPARE_CREDIT = {json.dumps(dict(logo=FLORIST_LOGO, name=FLORIST, text=florist_text()), ensure_ascii=False)};\n'
               if store == 'flowers' else ''))



# --------------------------------------------------------------------------- compare page
def compare_page():
    root = '../'
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Compare - Bonney Watson</title>
<link rel="icon" type="image/svg+xml" href="{root}favicon.svg">
<link rel="stylesheet" href="catalog.css">
{FAMILY_STYLE}
{FAMILY_SCRIPT}
</head>
<body class="cr-page cmp-page" data-root="{root}">
<a class="skip" href="#main">Skip to the comparison</a>
{topbar(root, '')}
<main class="pp" id="main">
<div class="cmp-print-mast print-only"><img src="logo-slate.svg" alt="Bonney Watson"><div class="r"><b id="cmpSheetTitle">Comparison</b>{ADDRESS} \u00b7 {PHONE}</div></div>
<div class="pp-top no-print"><a class="back" id="backLink" href="{root}all-caskets.html">{ICON["back"]} Back to the catalog</a></div>
<div class="cmp-head no-print"><h1 id="cmpTitle">Compare</h1><span class="sp"></span>
<div class="tabs" role="group" aria-label="View"><button type="button" data-view="specs" aria-selected="true">Specs &amp; differences</button><button type="button" data-view="photos" aria-selected="false">Photos</button></div>
<button type="button" class="toggle" id="diffToggle" role="switch" aria-checked="false"><span class="switch" aria-hidden="true"></span> Only show differences</button>
<button type="button" class="btn btn-orange" id="cmpPrint">{ICON["print"]} Print comparison</button></div>
<div class="legend no-print" id="cmpLegend"><i aria-hidden="true"></i> Highlighted rows are different. Bold features belong to only one of them.</div>
<div id="cmpMount" aria-live="polite"></div>
<div class="cmp-print-foot print-only"><div><b>{ADVISOR}</b>{ADVISOR_TITLE} \u00b7 Bonney Watson</div><div class="r">{EMAIL} \u00b7 {PHONE}<br><span class="print-date"></span></div></div>
</main>
<footer class="site-footer no-print"><a href="{root}guides.html">Back to Family Guides &amp; Resources</a></footer>
<script src="catalog.js" defer></script>
</body></html>
'''

# --------------------------------------------------------------------------- main
def main():
    args = sys.argv[1:]
    index = load_index('--index' in args)
    pages = {fn: read(fn) for fn in ORDER}
    # products are read from the pages BEFORE patching (the patch keeps every card's data)
    stripped = {fn: MARK_RE.sub('', s) for fn, s in pages.items()}
    byfile, prods, pidmap = build_products(stripped, index)
    global ENGR_NOTE
    ENGR_NOTE, engr_skus = load_engraving()
    n_engr = mark_engraving(prods, engr_skus)
    if '--images' in args:
        export_images(prods.values(), index)
    counts = {fn: len(byfile[fn]) for fn in ORDER}
    changed = 0
    for fn in ORDER:
        s = patch_catalog(fn, pages[fn], prods, pidmap, counts)
        changed += write(fn, s)
    # product pages: write every one, and remove pages for products no longer in any catalog
    want = set()
    for p in prods.values():
        path = p['pid'] + '.html'
        want.add(path.replace('\\', '/'))
        changed += write(path, product_page(p, prods))
    for d in ('caskets', 'cremation', 'urns', 'keepsakes', 'flowers'):
        if os.path.isdir(d):
            for f in os.listdir(d):
                if f.endswith('.html') and f'{d}/{f}' not in want:
                    os.remove(os.path.join(d, f))
                    print('  removed stale page', f'{d}/{f}')
    changed += write('catalog/compare.html', compare_page())
    for store in ('caskets', 'urns', 'keepsakes', 'flowers'):
        changed += write(f'catalog/data-{store}.js', compare_data(prods, store))
    per = {}
    for p in prods.values():
        per[p['dir']] = per.get(p['dir'], 0) + 1
    print('catalog cards:', counts)
    print('product pages:', per, 'total', len(prods), '| sample-engraving notes:', n_engr, '| files changed:', changed)


if __name__ == '__main__':
    main()
