"""Rebuild everything on the site that shows Sympathy Flowers from scripts/flowers-data.json.

The arrangements are Love's Buds & Blooms' sympathy line (the florist on our grounds at 16445
International Blvd), read from seatacbudsandblooms.com, Sympathy menu, sorted into sections by
type; photos in flower-images/<SKU>.jpg. "captured" in the data file is the day the prices were
last checked, and the pages say "as of <month year>" from it.

One command, from the repo root, after any change to flowers-data.json:

    python scripts/build_flowers_catalog.py

  1. sympathy-flowers.html: rewrites the parts that come from the data (cover, florist note,
     contents, sections and cards, the page's own CSS, the filter list), in place.
  2. scripts/sync_flower_options.py: the quote tool's Flowers dropdown in index.html.
  3. scripts/build_catalog_refresh.py: the shared header, filter column, card links, the
     flowers/<SKU>.html product pages and the compare data (it leaves the casket and urn pages
     exactly as they are).

Then rebuild pdf-assets/Sympathy Flowers.pdf with the kit in scratch/flowers/pdf (local only).
Safe to rerun: a second run changes nothing.
"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
import build_catalog_refresh as refresh
import sync_flower_options

OUT = 'sympathy-flowers.html'
FLORIST = refresh.E(refresh.FLORIST)
D = refresh.FLOWERS
P = D['products']
ASOF = refresh.flowers_asof()
e = lambda s: html.escape(str(s), quote=True)
money = refresh.money


def card(p, sec_title):
    prices = [z['price'] for z in p['sizes']]
    price = money(prices[0]) if len(prices) == 1 else f'{money(min(prices))} to {money(max(prices))}'
    det = [f'<div class="product-detail">Type: {e(sec_title)}</div>']
    if p['colors']:
        det.append(f'<div class="product-detail">Colors: {e(", ".join(p["colors"]))}</div>')
    if len(p['sizes']) > 1:
        det.append('<div class="product-detail">Sizes: ' + e(' \u00b7 '.join(f"{z['size']} {money(z['price'])}" for z in p['sizes'])) + '</div>')
    det.append(f'<div class="product-detail fl-flowers">Flowers: {e(p["flowers"])}</div>')
    return f'''        <div class="product-card" data-name="{e(p['name'].lower())}" data-item="{e(p['sku'])}" data-price="{min(prices):g}" data-type="{e(sec_title)}" data-colors="{e('|'.join(p['colors']))}">
          <div class="product-img"><img src="flower-images/{e(p['sku'])}.jpg" alt="{e(p['name'])}" loading="lazy"></div>
          <div class="product-body">
            <div class="product-name">{e(p['name'])}</div>
            <div class="product-price">{price}</div>
            {chr(10).join('            ' + d for d in det).strip()}
            <div class="product-meta">#{e(p['sku'])}</div>
            <label class="compare-toggle">
              <input type="checkbox" class="compare-cb">
              <span>Compare</span>
            </label>
          </div>
        </div>'''


# ── pieces ──────────────────────────────────────────────────────────────────────────────
counts = {s['id']: sum(1 for p in P if p['section'] == s['id']) for s in D['sections']}
secs = [s for s in D['sections'] if counts[s['id']]]
lo, hi = min(p['price'] for p in P), max(z['price'] for p in P for z in p['sizes'])

cover = f'''<div class="cover">
    <img src="logo.svg" alt="Bonney Watson" class="cover-logo">
    <div class="cover-kicker">BONNEY WATSON FAMILY GUIDE</div>
    <h1>Sympathy Flowers</h1>
    <div class="cover-sub"></div>
    <div class="cover-rule"></div>
    <div class="cover-partner"><span>In partnership with</span><img src="flower-images/loves-logo-white.png" alt="{FLORIST}"></div>
    <div class="cover-footer">{len(P)} arrangements &middot; {money(lo)} to {money(hi)}</div>
  </div>'''

# printed copy only: on screen the shared page header carries the florist's credit and logo
partner = f'''<div class="partner-note">
    <img src="flower-images/loves-logo.png" alt="{FLORIST}" class="partner-logo">
    <div class="partner-text">
      <div class="partner-kicker">Flowers by {FLORIST}</div>
      <p>Every arrangement in this catalog is designed and made by {FLORIST}, the florist that shares our address at 16445 International Blvd. We offer their flowers on their behalf, and we work hand in hand with them for the families we serve.</p>
      <p class="partner-fine">Prices are {FLORIST}&rsquo; listed prices as of {ASOF} and may change. Arrangements with more than one size show each size and its price.</p>
    </div>
  </div>'''

contents = '''<div class="contents">
    <div class="contents-label">In This Guide</div>
    <div class="contents-grid">
''' + '\n'.join(
    f'      <div class="contents-item"><span class="contents-num">{i}</span><a href="#cat-{s["id"]}">{e(s["title"])} <span style="color:var(--text-muted);font-weight:400">({counts[s["id"]]})</span></a></div>'
    for i, s in enumerate(secs, 1)) + '''
    </div>
  </div>'''

sections = '\n\n'.join(
    f'''  <div class="section-wrap" id="cat-{s['id']}">
    <div class="section-kicker">SECTION {i}</div>
    <h2>{e(s['title'])}</h2>
    <div class="section-rule"></div>
    <p class="section-blurb">{e(s['blurb'])}</p>
    <div class="product-grid" id="grid-cat-{s['id']}">
''' + '\n'.join(card(p, s['title']) for p in P if p['section'] == s['id']) + '''
    </div>
  </div>''' for i, s in enumerate(secs, 1))

EXTRA_CSS = '''/* ── Sympathy Flowers additions ── */
.product-img{aspect-ratio:1/1;background:#fff;display:flex;align-items:center;justify-content:center;}
.product-img img{object-fit:contain!important;padding:12px;box-sizing:border-box;}
.product-card .fl-flowers{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}
.section-blurb{font-size:14px;color:var(--text-muted);margin:-12px 0 20px;max-width:760px;line-height:1.5;}
.cover-partner{display:flex;align-items:center;gap:14px;margin:4px 0 16px;}
.cover-partner span{font-family:'Source Sans 3',sans-serif;font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.75);}
.cover-partner img{width:190px;height:auto;display:block;}
.partner-note{display:flex;gap:26px;align-items:center;background:#fff;border:1px solid var(--rule);border-radius:8px;padding:18px 24px;margin:0 0 28px;}
.partner-logo{width:190px;height:auto;flex-shrink:0;}
.partner-kicker{font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--orange);margin-bottom:6px;}
.partner-text p{font-size:14.5px;line-height:1.55;color:var(--text);margin:0 0 6px;}
.partner-text p.partner-fine{font-size:12.5px;color:var(--text-muted);margin:0;}
@media print{
  .cover-partner img{width:150px;}.partner-note{break-inside:avoid;}.section-blurb{font-size:10px;margin:-8px 0 10px;}
  /* "Print these N": the florist's logo in every page's heading, beside her name */
  html body.filter-printing #filterSheet .fs-subhead{align-items:center;}
  html body.filter-printing #filterSheet .fs-subhead::before{content:'';flex:0 0 auto;width:74px;height:40px;background:url('flower-images/loves-logo.png') left center/contain no-repeat;}
  html body.filter-printing #filterSheet .fs-filters{margin-left:auto;}
  html body.filter-printing #filterSheet .fs-specs li{line-height:1.35;}   /* the longest flower lists still fit their quarter page */
}
'''

# ── put them in the page ────────────────────────────────────────────────────────────────
t = refresh.MARK_RE.sub('', refresh.read(OUT))


def rep_re(pat, b):
    global t
    t, k = re.subn(pat, lambda m: b, t, flags=re.S)
    if k != 1:
        raise SystemExit(f'{OUT}: found {k} times: {pat[:80]}')


rep_re(r'<div class="cover">.*?<div class="cover-footer">.*?</div>\n  </div>', cover)
rep_re(r'<div class="partner-note">.*?\n    </div>\n  </div>', partner)
rep_re(r'<div class="contents">.*?\n    </div>\n  </div>', contents)
rep_re(r'  <div class="section-wrap" id="cat-.*?(?=\n+  <div class="doc-footer">)', sections)
rep_re(r'/\* ── Sympathy Flowers additions ── \*/\n.*?(?=</style>)', EXTRA_CSS)
rep_re(r"    \{ key:'type', label:'Type', [^\n]*\n",
       "    { key:'type', label:'Type', value:function(card){ return card.getAttribute('data-type')||''; }, order:"
       + json.dumps([s['title'] for s in secs]) + " },\n")
rep_re(r'(?<=id="filterCount">)[^<]*', f'{len(P)} arrangements')
refresh.write(OUT, t)
print(f'{OUT}: {len(P)} arrangements in {len(secs)} sections')
for s in secs:
    print(f"  {counts[s['id']]:3d}  {s['title']}")

sync_flower_options.main()
refresh.main()
