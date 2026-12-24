# Bonney Watson — Brand Reference & Build Log

Running record of what's built, what it's built from, and the conventions to follow.
**Read this first when picking up catalog or guide work.** Add an entry every time
something is pushed.

> **VOICE RULES — binding for ALL family-facing guide prose:** see
> [`GUIDES_VOICE_DEBRIEF_2026-08.md`](GUIDES_VOICE_DEBRIEF_2026-08.md) (Martice's
> 2026-08 voice review). The short of it: write like Martice talking across a table —
> contractions, short plain sentences, first person ("I", never "your counselor";
> title is "Family Service & Advanced Planning Director"), explain WHY not just what.
> NEVER: em dashes, the word "inventory", "Dear", stacked adjectives, marketing/
> brochure copy, corporate jargon. Gold-standard tone models: the Medicaid Family,
> Who Decides, Cremation-or-Burial, Cemetery Property and Veterans guides. GPL and
> the product catalogs are exempt. The debrief also carries a per-guide punch list
> (4 full rewrites + global fixes) that is still OPEN WORK as of 2026-08-04.

---

## 1. Brand tokens

Authoritative palette, taken from the catalog/guide CSS `:root` (see `metal-caskets.html`).
Use these exact values — don't invent near-misses.

| Token | Hex | Use |
|---|---|---|
| `--navy` | `#3d5a7a` | Nav bar, cover, product price |
| `--navy-dark` | `#2c445e` | Product names |
| `--navy-deep` | `#1e3a55` | Deep accents |
| `--orange` | `#c8540a` | Kickers, rules, footer URL |
| `--orange-dark` | `#a5450a` | Hover |
| `--orange-soft` | `#dda06e` | Soft accent |
| `--cream` | `#f8f6f2` | Doc sheet background |
| `--offwhite` | `#f4f6f8` | Page background |
| `--warm-border` | `#e6e1d7` | Card borders |
| `--rule` | `#ddd6c8` | Dividers, input underlines |
| `--text` | `#3a4453` | Body |
| `--text-muted` | `#6a7686` | Labels, meta |
| `--sidebar-bg` | `#f9f8f5` | Filter bar, image wells |

Fonts: **Cormorant Garamond** (serif display) + **Source Sans 3** (UI/body), via Google Fonts.
Logos: `logo.svg` (white, for navy backgrounds), `logo-navy.svg` (navy, for light backgrounds).

> Note: an older PDF-generation palette uses navy `#466e86` / orange `#e84610`
> (`GPL-April-2026.pdf` house style, used by the print catalogs and
> `vital-worksheet.html`'s PDF). The HTML catalogs use the `#3d5a7a` / `#c8540a` set above.
> Match whichever surface you're editing rather than unifying them blindly.

---

## 2. The product catalogs

Four live catalogs, all HTML pages in the repo root that also print/download as PDF.
Published via GitHub Pages at `https://marticeisme.github.io/bw-quote-tool/<file>`.

| Catalog | File | Cards | Keyed by | Images |
|---|---|---|---|---|
| Metal Caskets | `metal-caskets.html` | 27 | `data-item` = Batesville SKU | `casket-images/metal/<SKU>.jpg` @800×800 |
| Wood Caskets | `wood-caskets.html` | 21 | `data-item` = Batesville SKU | `casket-images/wood/<SKU>.jpg` @800×800 |
| Urns | `urns-guide.html` | 113 | `data-item` = Batesville SKU | `urn-images/<SKU>.jpeg` @400×400 |
| Keepsakes | `keepsake-urns-guide.html` | 91 | `data-item` = **name slug**, not SKU | `keepsake-images/<Slug>.jpeg` @400×400 |

### Card markup contract

```html
<div class="product-card" data-name="virgo silver" data-item="279131" data-price="1470.0" data-color="silver">
  <div class="product-img"><img src="casket-images/metal/279131.jpg" alt="Virgo Silver" loading="lazy"></div>
  <div class="product-body">
    <div class="product-name">Virgo Silver</div>
    <div class="product-price">$1,470.00</div>
    <div class="product-detail">…</div>   <!-- repeatable -->
    <div class="product-meta">#279131</div>
  </div>
</div>
```

- `data-name` / `data-price` / `data-color` drive the search + sort + filter bar. Keep them in sync.
- `data-color` is metal caskets only.
- **Caskets** use `specLabels = ['Construction','Interior','Finish','Suitable for']` — four
  `product-detail` lines in that order.
- **Urns / keepsakes** use free-form detail lines: material, then
  `NNN cu in (~N.N cups)`, then `H x L x W`.

### Cup conversion (urns & keepsakes only)

`cups = volume_in3 / 14.4`, rendered as `225 cu in (~15.6 cups)`.
Verified against four shipped products; matches the print catalog exactly.
Never show cups for caskets or cremation containers.

---

## 3. Product data source

`D:\Property Cards\Batesville Product Images\` — 510 products, 7 categories.

- `INDEX.csv` is the master file. Join key is `sku`. **UTF-8** — read/write with
  `encoding='utf-8'` explicitly or Windows cp1252 will crash on the `®` characters.
- Images are 1500×1500 JPEG q92 on white. Resolve via the `filename` column, never by
  reconstructing names. Downscale to the per-catalog sizes in the table above.
- Full schema and caveats: `HANDOFF.md` in that folder.

Known characteristics:
- `price_usd` is **Batesville's catalog price**, not BW retail. Martice's decision
  (2026-07-22): publish as-is.
- Stock engraving mockups appear on some photos (a placeholder name/dates). Martice
  confirmed these are fine to ship as examples.
- Caskets have no `volume_in3`. Misc is sparse — only 7/47 have weight. Omit blank
  fields entirely; never render `0` or an empty measurement.
- One known gap: SKU `285967` Denton Rustic Urn has no features/specs at source.

---

## 4. Build log

### 2026-10-20 — Quote tool: Taxable/Exempt on every FH package line

Martice: a line added to a funeral package was never taxed, which threw off the tax total. Package rows (Plan Line Items) had no tax setting, so the tool guessed from the name, and anything not named like merchandise came out exempt. `makePlanRow` in `index.html` now gives every row a Taxable/Exempt dropdown. Package items start from FH_PLANS, "+ Add Item" rows start Taxable, and the counselor can change any row. Saves write `tax` per plan item. Saves from before this have no `tax` field and keep the old name guess, so they reload unchanged. Test: `tests/test-fh-plan-tax.mjs` (10/10). Also passing: saved-lines, discount-buckets, combined-totals, family-quote-subtotal, compare-print, 3p-tax-combined-split.

### 2026-10-12 — Terramation guide: soil amount now matches Return Home's website

Martice: use whatever Return Home's site says. RH soil FAQ: "approximately 1-1.5 cubic yards, or typically about 250 pounds of soil", in breathable burlap bags, no bag count. `terramation-guide.html`: three spots changed from "roughly one cubic yard, about 250 pounds, in 10 to 15 burlap bags" to "about 1 to 1.5 cubic yards, typically about 250 pounds, in breathable burlap bags". PDF rebuilt: `node scripts/build_guide_pdfs.mjs terramation-guide`. Bag sizes (large about 20 lb down to mini) unchanged; they come from BW's own info booklet.

### 2026-10-08 — County fee at death: Pierce $115 in the guides (death certificates + cremation)

Martice: the Pierce charge is the $100 medical examiner fee plus the required $15 burial-transit permit = $115. The old "$4.00 shipping + $10.00 review fee" lines were TPCHD's death-certificate ORDER fees misread as a per-death charge (official-source check 2026-10-08, quotes in scratch/church-preplanning/research.md). `death-certificates-guide.html` Section 3 table now lists the county fee at the time of death: King $100, Pierce $115, Snohomish none; prose matches. `cremation-guide.html` "Cost in Washington" matches. Family-facing copy leaves out the Pierce prepaid-before-2026 exemption (his call: no family planning now can qualify); the quote tool keeps its $15 option for staff. PDFs rebuilt: `node scripts/build_guide_pdfs.mjs death-certificates-guide cremation-guide`. verify_guide_pages: both pass; the 6 FAILs are pre-existing stale catalog PDFs (unchanged by this push). Quote tool County Fee box went live separately in 18e1d4bf.

### 2026-08-10 — Sprint-22: Travel Plan by Inman + Bronze Marker guides
Pushed (this entry written at push time). Two new family guides.
- `inman-travel-plan-guide.html` + `pdf-assets/Travel Plan by Inman.pdf` (4pp, cap 4) + Getting Started card. Enrollment link (MAMOWEST1) on page and PDF per Martice. Prices from the live enrollment page ($499/$974, 3/12-mo plans). Region-price graphic generated by `scripts/build_inman_region_map.mjs` (Inman source map PDF is off-brand and prints below the type floor; never ship it).
- `bronze-markers-guide.html` + `pdf-assets/Bronze Markers.pdf` (5pp, cap 5) + Markers & Memorials card. All figures tax-included (10.4% folded in per Martice 2026-08-10), verified against CEMETERY MERCH & SERVICES PRICE LIST EFF-03.01.2026. Half ledger = 24x30 on 28x34. Vase cores include only the fitting; vases sold separately. Images: `bronze-images/` (Matthews x4, Coldspring x1, credited).
- Print-system scars: data-pdf="summary" on a wrapper hides the wrapper own h3/p (annotate the paragraph); summary-block kickers need hand numbers; break-after:avoid loses to unbreakable next blocks (use keep-together).

### 2026-07-22 — Vital Information Worksheet, fillable PDF rebuild
Pushed `7205a3b`. `vital-worksheet.html`.
- At-need PDF rebuilt as a **two-column single Letter page** (77 AcroForm fields);
  pre-need stays roomy single-column with auto-pagination (2 pages, 81 fields).
- Bonney Watson wordmark embedded as base64 so it survives being emailed standalone.
- PDF palette pulled from the page's own CSS (`#466e86` header + 3px `#c8540a` rule,
  `#e6e1d7` dividers, `#ddd6c8` field underlines, navy circle section badges, cream footer).
- Text fields filled `#f8f6f2` so printed blank forms show where to write.
- Added "How Many Certified Death Certificates?" + note that most families order 4–8.
- Pre-fill maps on/screen inputs by **stable key**, not DOM order, so mode-specific
  hidden inputs can't shift values into the wrong fields.
- Verified by rendering the PDF to image (PyMuPDF) and inspecting before pushing.

### 2026-07-22 — Batesville catalog expansion (complete)
Scope agreed with Martice: add missing Batesville products to the four existing
catalogs **and** enrich existing entries from `INDEX.csv`; build one new combined
Cremation Containers + Rental Caskets catalog. Colour-split casket catalogs and the
Misc category (47 items) deliberately left alone.

Result — 220 products added across five catalogs:

| Catalog | Before | After | Notes |
|---|---|---|---|
| `metal-caskets.html` | 27 | **142** | commit `0878f0a` |
| `wood-caskets.html` | 21 | **62** | |
| `urns-guide.html` | 115 | **154** | full-size 116 / companion 18 / bio 13 / scattering 7 |
| `keepsake-urns-guide.html` | 91 | **102** | keepsake 65 / miniature 34 / pendants 2 / accessories 1 |
| `cremation-containers-rental-caskets.html` | — | **11** | new page, 8 containers + 3 rental caskets |

Enrichment: caskets gained exterior dimensions + weight; urns gained weight; keepsakes
gained dimensions, weight, and a visible item number. `specLabels` extended on every
page to keep the modal and print sheet labels aligned.

Build scripts (repeatable, idempotent):
- `scripts/build_metal_caskets.py` — flat grid + colour filter
- `scripts/build_catalogs.py` — wood (flat grid + wood-type filter)
- `scripts/build_sectioned_catalogs.py` — urns, keepsakes (multi-section)
- `scripts/build_cremation_rental.py` — the new page, templated from `urns-guide.html`
- `scripts/verify_catalogs.mjs` — headless checks; `scripts/shot.mjs` — screenshots

Decisions worth remembering:
- **Existing cards keep the section they're already in.** The live grouping encodes
  human judgement the data can't reproduce — "Silver Steel Chest Urn" sits in Full-Size
  while other chest urns sit in Companion. Only genuinely new products are classified,
  and each assignment is printed for review. A classifier validated at only 106/115
  against the existing page, which is why it must not overwrite placements.
- New-urn rules: name→scattering; name/features→biodegradable; volume ≥350 cu in OR
  name matching `companion|dual|memento chest`→companion; else full-size. "Memento
  Chest" is explicit because every one already on the page is filed under Companion
  regardless of capacity; plain "Chest Urn" is NOT a reliable signal.
- **Cards with no CSV row are preserved verbatim.** Seven $49 keepsakes (Comet/Tempest/
  Ellipse minis, engraving pendants) aren't in the Batesville data at all — no CSV
  keepsake is priced under $59 — so they are BW additions, not renames. They keep their
  slug keys and show no item number, which is correct: they have no Batesville SKU.
- Keepsake cards matched to the CSV are re-keyed to the real SKU while keeping their
  existing image filename, so joins are exact without churning 84 images.
- SKU `269150` (Lyra Natural) is filed under Metal Caskets in the CSV but ships in
  `wood-caskets.html`; excluded from metal so families don't see it twice.
  SKU `264754` is a Misc item deliberately placed in the urn catalog. Both preserved.
- DOM card order follows each page's default sort dropdown (metal/wood ascending,
  urns/keepsakes/cremation descending) so a page never loads showing "High to Low"
  over a low-to-high list.
- New page uses `casket-images/cremation/` at 800×800, NOT the existing
  `cremation-images/` — those are 298px, built for a different layout, and owned by
  `cremation-guide.html`.

`guides.html` updated: all four counts refreshed and a card added for the new catalog
(20 cards total).

Verified headless with Playwright — all five pages: 0 JS errors, 0 broken images,
0 duplicate SKUs, search by name and item number, colour/wood filters, both sorts,
and the detail modal.

### 2026-07-22 — Catalog PDFs regenerated from the pages

The `PDF ↓` buttons on `guides.html` point at **static files in `pdf-assets/`** — they
are not generated on the fly. Expanding the catalogs left them stale (Metal Caskets.pdf
was still 6pp / 27 products against a 142-product page). **Any time a catalog's contents
change, rerun `scripts/build_catalog_pdfs.mjs`** or the download and the page disagree.

| PDF | Was | Now |
|---|---|---|
| Metal Caskets.pdf | 6pp (27 products) | **25pp** (142) |
| Wood Caskets.pdf | 5pp (21) | **11pp** (62) |
| Urn Catalog.pdf | 14pp (115) | **15pp** (154) |
| Keepsake Urn Catalog.pdf | 11pp (92) | **11pp** (102) |
| Cremation Containers and Rental Caskets.pdf | — | **2pp** (11) — new |

`scripts/build_catalog_pdfs.mjs` renders each page with Playwright using its own print
stylesheet (`preferCSSPageSize` honours `@page{size:letter;margin:0}`) and
`printBackground` so the navy/cream brand colours survive. Lazy images are forced to
load first, otherwise blank tiles print.

Chromium embeds the full 800px source images even though print shows them ~200pt wide,
so the script then downsamples to 170dpi with Ghostscript. Metal Caskets went 6311 KB →
1884 KB with no visible quality loss. The step is skipped gracefully if Ghostscript
isn't installed. Urn/keepsake PDFs barely shrink because those images are already 400px.

Filename note: the new PDF is "Cremation Containers **and** Rental Caskets.pdf" — an
ampersand in a filename has to be `%26`-encoded in the href and is easy to break.

Print behaviour, consistent across all five pages (inherited by the new page from the
urns template):
- `@page{size:letter;margin:0}` — edge-to-edge, no browser margins
- `print-color-adjust:exact` — brand colours survive "Save as PDF"
- `.no-print` hides the filter bar; `.product-card{break-inside:avoid}` stops cards
  splitting across pages
- every page also has a **per-product print sheet**: click a card → modal → print, which
  renders that single product via `#printSheet` / `#psSpecs`

Sort options are identical on all five (Price Low→High, Price High→Low, Name A→Z), and
**all five now default to Price: Low to High** — urns/keepsakes/cremation previously
defaulted to High→Low. Filters: metal has Colour (12 buckets), wood has Wood Type (4),
the sectioned catalogs rely on their sections instead.

Changing a default sort means **reordering the DOM too** — the build scripts read the
first `<option>` in `#sortSelect` and lay the cards out to match, so a page never loads
showing one order while the dropdown claims another. After changing it, rerun the
relevant build script *and* `build_catalog_pdfs.mjs`, since card order is baked into the
PDF.

---

### 2026-07-22 — guides.html redesigned ("Warm Library")

Rebuilt from the Claude Design handoff (`Bw Quote Tool Guides Redesign.zip`, Option 1a),
treated as a **reference point rather than a literal spec**.

`scripts/build_guides_page.py` reads the categories and cards **out of the existing
page** and re-emits them in the new design, rather than retyping content. This is the
important part: the mock predates the catalog expansion — it still says "27 products" and
omits the Vital Information Worksheet card entirely. Regenerating from the live page means
counts and cards can't regress. Rerun it after adding a guide, or hand-edit the output;
both are fine since it round-trips.

Taken from the mock: warm paper background `#f4efe6`, serif-led type, 3-up card grid with
`flex:1` descriptions so actions bottom-align, gradient section rules
(`linear-gradient(90deg,#d9cdb6,transparent)`), count pills, prominent search with
magnifier, orange primary + ghost PDF buttons, and the meta line as an uppercase rule.

Deliberate departures:
- **Fonts stay Cormorant Garamond + Source Sans 3**, not the mock's Newsreader/Figtree.
  This page is the hub linking to the five catalogs and shouldn't read as a different site.
- **Navy/orange come from the catalog palette** (`#3d5a7a` / `#c8540a`) rather than the
  mock's `#3e6274`, for the same reason.
- Search matches title + description + **category name**, hides empty categories, shows an
  "N of 20 guides" count, and keeps the existing empty state.
- Added print CSS (hides chrome, avoids breaking cards across pages) — the mock had none.

Verified headless: 7 categories, 20 cards, all 34 links resolve to files that exist,
search/empty-state/clear all correct, 0 JS errors.

### 2026-07-23 — guides.html: browser Back button fix

Pushed `442945e`. Martice reported that after opening a guide, the browser Back
button didn't return to the main guides screen — only the in-page "All Guides"
link worked.

Root cause: all 20 internal guide/tool/map card links (`.guide-cta`) had
`target="_blank" rel="noopener"`, so each guide opened in a **new tab** with an
empty history stack. Back had nothing to go back to in that tab; the guide's own
"← All Guides" link was the only way out.

Fix: removed `target="_blank" rel="noopener"` from all 20 internal links so they
navigate in the same tab and build normal history. The external
`bonneywatson.com` footer link keeps `target="_blank"` — that one's correctly a
new-tab case.

Verified: syntax check (0 errors), and a Playwright check from the repo root —
clicked the Metal Caskets card, confirmed navigation stayed in the same tab
(no second page opened), then `page.goBack()` landed back on `guides.html`.

No catalog content changed, so `build_catalog_pdfs.mjs` did not need a rerun.

---

### 2026-07-23 — Single-item print sheet: knock out the white product-photo background

Martice reported the per-product print view (click a card → modal → "Print This
Product") shows the casket/urn photo sitting on a visible white box, since the
product photos are studio cutouts shot on pure white (`255,255,255`, confirmed
by pixel-sampling a metal casket, wood casket, urn, keepsake, and cremation
container — all identical convention, no gradient/shadow).

Fix: added `mix-blend-mode:multiply` to `.ps-photo-wrap img` inside the existing
`@media print{}` block, in all five catalogs — `metal-caskets.html`,
`wood-caskets.html`, `urns-guide.html`, `keepsake-urns-guide.html`,
`cremation-containers-rental-caskets.html`. One line each; verified first that
all five share byte-identical `#printSheet`/`.ps-photo-wrap` markup and CSS
before assuming the rule would drop in everywhere.

Why multiply works cleanly here: the print sheet's page background is already
`#F6F2E9` (near-white, set at `#printSheet` with `print-color-adjust:exact`).
Multiplying a pure-white image pixel against a near-white backdrop resolves to
the backdrop color almost exactly, so the knockout is visually seamless with
no per-image editing. Since the source photos have no soft shadow/vignette,
the technique's usual weakness (muddying shadows) doesn't apply. Non-white
casket/urn colors darken by a negligible ~3-5% (backdrop is a few units short
of pure white), invisible on paper.

Scoped inside `@media print`, targeting only `#psImg` — on-screen catalog grid
thumbnails and the modal preview are untouched. Verified with Playwright across
all five pages: `mix-blend-mode` on `#psImg` is `normal` on screen and
`multiply` under emulated print media; grid thumbnails stay `normal` in both.
Rendered an actual print screenshot (Apollo Silver) to confirm the knockout
looks right, not just that the CSS property is set.

`scripts/build_catalog_pdfs.mjs` does not reference `#printSheet` at all — it
only renders each page's full product grid for the multi-page catalog PDF, a
separate code path from the single-item print sheet. **No PDF rebuild needed**
for this change.

Note for later: the same white-box pattern exists on the on-screen grid
thumbnails and the small thumbnail images inside the full multi-page catalog
PDFs — out of scope here since the ask was specifically the single-item print
view, but the identical technique would apply if that's wanted too.

---

### 2026-07-23 — Grid thumbnails + catalog PDFs: same white-box knockout

Follow-up to the print-sheet fix above. The same white studio background was
visible on (1) the on-screen product-grid thumbnails on all five catalogs, and
(2) the small thumbnail images inside the downloadable multi-page catalog PDFs
(same grid, rendered by `build_catalog_pdfs.mjs`) — both flagged as out of
scope in the print-sheet fix and now addressed.

Fix: added `mix-blend-mode:multiply` to `.product-img img` (the grid card
image rule) in all five catalogs. One line each, same technique as the print
sheet, but a different backdrop: the grid card's own background is
`var(--sidebar-bg)` = `#f9f8f5`, even closer to pure white than the print
sheet's `#F6F2E9`, so the knockout is effectively invisible on screen too.

Did not assume the print-sheet result would transfer — tested in place first
(edited `metal-caskets.html`, screenshotted before/after, reverted if it had
looked wrong). Also stress-tested against the lightest product in the catalog
("Apollo White/Pink," a white-painted casket with a pale pink interior) since
that's the case most likely to show multiply's darkening side effect — no
visible seam or muddying.

Because `.product-img` styling isn't overridden inside either page's
`@media print` block, this single rule automatically carries through into the
catalog PDF render too (same DOM, same CSS) — no separate PDF-specific
change needed.

**Reran `scripts/build_catalog_pdfs.mjs` per the standing gotcha** (this is the
one case above where a catalog's print appearance changed, so the static PDFs
would otherwise go stale). Rendered a regenerated Metal Caskets.pdf page with
PyMuPDF and confirmed the knockout shows there too, including on white and
black caskets.

Verified with Playwright across all five pages: grid thumbnail
`mix-blend-mode` is `multiply`, the print-sheet fix from the previous entry is
still intact and unregressed, and all images load without errors (forced lazy
images to `eager` first — `loading="lazy"` meant most weren't loaded yet at
check time, a test-harness detail, not a product bug).

Remaining out-of-scope spot, noted for later if wanted: the enlarged product
image in the on-click modal (`.product-modal-img`) still shows the white
background — same technique would apply if that's ever requested.

---

### 2026-07-23 — burial-guide.html: drop grave liners, vaults only

Martice: Bonney Watson only offers burial **vaults** at Washington Memorial Park,
not grave liners — the "Outer Burial Containers" card in Section 6 ("Caskets,
Vaults & Markers") listed both as options, which is wrong.

Changes in `burial-guide.html`:
- Removed the `<li><strong>Grave liner</strong> — concrete, most affordable</li>`
  bullet from the Section 6 Outer Burial Containers card, keeping "Burial vault"
  and "Required by cemetery, not by state law."
- Reworded the card's intro sentence from "requires a concrete outer burial
  container (vault or liner)" to "(vault)".
- Found and fixed a second, same-fact dangling reference while checking for
  orphaned liner mentions: Section 2 ("Burial vs. Entombment") described
  ground burial as "sealed with a concrete vault or liner" — dropped "or
  liner" there too, for consistency with Section 6's now vault-only framing.
- No other liner references in the file. (Repo-wide "liner" hits elsewhere —
  vault-guide.html's *interior* liner material call-outs, and an unrelated
  urn accessory literally named "Brass Liner For Cocoa Clock/Symphony Chest"
  — are different things and untouched.)

Didn't add a new link to `vault-guide.html` from this card — the Caskets card
already links out to the casket guides, and that was judged sufficient; no new
cross-references were invented.

**PDF note:** `burial-guide.html` is not part of the `build_catalog_pdfs.mjs`
pipeline (that script only covers the five product catalogs) and no other
script builds `pdf-assets/Burial Guide.pdf` from this page — it appears to be
a one-off/manual export. So there's no rebuild gotcha to satisfy here, but as
of this edit **`Burial Guide.pdf` (dated 2026-07-17) no longer matches the
page** for this specific change. Flagging rather than silently regenerating it
with an improvised process — no established script exists to do it safely.

Verified with Playwright: 0 console errors, Section 6 renders cleanly with two
balanced cards, screenshot checked for a stray bullet/spacing artifact (none).

**Deferred, documented not done:** `pdf-assets/Burial Guide.pdf` (dated
2026-07-17) is being left stale for now — intentional, per Martice. Beyond the
grave-liner wording above, the PDF also has an older content gap: it used to
include a **caskets section explaining wood vs. metal differences**, which the
current `burial-guide.html` page no longer covers the same way (caskets are
now a brief pointer to the separate Metal/Wood Casket Guides, not an
in-page wood-vs-metal comparison). **When the Burial Guide PDF is eventually
regenerated, that caskets / wood-vs-metal content needs to be reconciled
against the current page, not just the liner wording.** No script currently
builds this PDF from the page (see above) — that gap needs solving too before
a rebuild is possible.

---

### 2026-07-23 — Compare feature, all five catalogs

Pushed `adb1490`. New feature, built iteratively on `metal-caskets.html` first and
approved before replicating to `wood-caskets.html`, `urns-guide.html`,
`keepsake-urns-guide.html`, `cremation-containers-rental-caskets.html`.

**What it is:** a "Compare" checkbox on every product card (max 4 selected) feeds a
sticky bottom tray (chips with thumbnail/name/remove, a live count, a disabled-state
+ message once the cap is hit) → "Compare (N)" opens a **full-screen** view with two
tabs:
- **Specs & Differences** — label column + up to 4 item columns; rows that differ
  across the selected items are highlighted (warm tan background, bold text); rows
  that match stay plain. Item # is excluded from diff-highlighting since it's always
  unique and not an interesting distinction.
- **Photos** — large images, sized to fill the full viewport height, not just a
  single width-limited row: 2 items and 3 items each get one full-height row (so all
  panels end up the *same* size); 4 items get a 2x2 quadrant grid. (A 2-on-top/1-hero
  arrangement for 3 items was tried and rejected — splitting into two rows halves
  everyone's height budget, making all three smaller than a single row of 3 does.)
  Clicking any photo (Specs or Photos tab) opens a full lightbox.

**Print, tied to whichever tab is active:** Specs mode prints the diff-highlighted
table; Photos mode prints a 2-column wrapping photo grid (2x2 for 3-4 items, one row
for 2) that fills the page — reusing the exact `mix-blend-mode:multiply` white-knockout
from the earlier print-sheet/grid-thumbnail fix, and the same `body.xxx-printing`
blanket-hide-then-reveal pattern already used by the single-item print sheet.

**Bugs found and fixed during the metal-caskets.html build** (all present in the
replicated files too, fixed from the start there):
- `mix-blend-mode` blends an element's **own** background too — a light background
  set on the same element that has the blend mode never shields it, once
  `object-fit` leaves no gap for that background to show through. Broke the photo
  lightbox (rendered solid black against the dark backdrop) and the tray chips
  (rendered muddy/dark against the navy tray). Fixed both with a separate opaque
  ancestor behind the blended image — the same structural fix the print sheet
  already relied on, just not recognized as the same pattern until it broke twice.
- A `display:block!important` blanket reset (used to force-hide/reveal the whole
  print sheet by body class) has higher specificity than a bare class selector
  since the reset selector carries an ID — any `display:flex/grid!important` meant
  to override it needs the same `body.xxx-printing #sheetId .class` prefix or it
  silently loses. This is also a **pre-existing, unfixed issue in the single-item
  print sheet** (`.ps-masthead`, `.ps-specs li` never actually get their intended
  flex layout in real print output) — flagged, not fixed, since it's out of scope
  for this feature.
- Lightbox image overflowed its own stage: percentage `max-height` doesn't resolve
  against a parent with no explicit height (the stage shrink-wraps its content).
  Fixed by sizing the image in `vw`/`vh` directly instead of `%`.

**Per-catalog field adaptation** — `ROW_LABELS` / `getCardData` are the only
catalog-specific parts, matching each catalog's own existing `specLabels`:

| Catalog | Compare title | Spec fields |
|---|---|---|
| `metal-caskets.html` | Compare Caskets | Construction, Interior, Finish, Suitable for, Dimensions, Weight |
| `wood-caskets.html` | Compare Wood Caskets | (same 6, see below) |
| `urns-guide.html` | Compare Urns | Material, Capacity, Dimensions, Weight |
| `keepsake-urns-guide.html` | Compare Keepsakes | Material, Capacity, Dimensions, Weight |
| `cremation-containers-rental-caskets.html` | Compare Cremation & Rental | Construction, Interior, Suitable For, Dimensions, Weight (no Finish) |

**The variable-detail-count trap:** `metal-caskets.html`'s cards are all uniformly
6 details, so simple positional indexing (`details[i] ↔ specLabels[i]`) works. The
other four catalogs are **not** uniform — and critically, the missing field isn't
always trailing:
- `wood-caskets.html`: 7 cards (cloth-covered/unfinished items) omit **Finish**,
  a *middle* field — positional indexing shifted every field after the gap into
  the wrong labeled row (e.g. Dimensions value showing under "Suitable for").
- `urns-guide.html`: some short cards omit **Capacity** (middle), others omit
  **Weight** (trailing) — inconsistent even within the same detail-count group,
  so there's no single fixed omission pattern to hardcode against.
- `keepsake-urns-guide.html`'s short cards (Miniature Urns, Pendants & Jewelry
  sections) are the safe case — always exactly `[Material, Capacity]`, trailing
  omission only, consistent within each section.
- `cremation-containers-rental-caskets.html` has zero gaps (11/11 uniform).

Fixed for `wood-caskets.html` and `urns-guide.html` with a **content classifier**
instead of positional indexing: each detail string is matched against a pattern
(`lbs$` → Weight, digit+`in`+L/W/H → Dimensions, `cu in` → Capacity, starts with
`burial`/`cremation` → Suitable for, contains `interior`/`finish` → Interior/Finish),
and whichever single detail matches nothing is Construction/Material — verified
(every card has exactly one such value, checked programmatically across all 62 and
all 154 cards, zero collisions). `keepsake-urns-guide.html` and
`cremation-containers-rental-caskets.html` didn't need this — their gaps are clean.

**No `build_catalog_pdfs.mjs` rerun needed** for any of the five files — the compare
UI (`.compare-tray`, `.compare-overlay`, `.compare-toggle`, `.photo-lightbox`) is in
each page's print-hide list, so it can't leak into the multi-page catalog PDF, and
that script doesn't reference the compare feature at all.

Verified per catalog: `scripts/verify_catalogs.mjs`, plus Playwright covering
selection → tray → 4-item cap, both tabs, diff highlighting against that catalog's
real fields (including the previously-broken cards, checked by exact expected
value), photo layouts at 2/3/4 items (equal-size assertion at 3), lightbox, both
print modes, and regression checks against the grid white-knockout, the single-item
print sheet, and search/sort/filter.

### 2026-07-23 — Compare feature: bigger product photo in Specs & Differences

Pushed `b716e68`. Martice reviewed the compare feature's Specs & Differences tab (all five
catalogs) and found the per-column product photo too small relative to the
available room — noticeable empty space below/around the table.

Fix, applied identically to all five catalogs:
- `.compare-col-img` max-width: `130px` → `320px`.
- `.compare-table` max-width: `1300px` → `1500px` (a little extra room per
  column so the bigger image has space to grow into, especially at 4 columns).

`width:100%` was already on `.compare-col-img`, so the image was always bounded
by *whichever is smaller* of the column's own width or the max-width cap — at 4
columns the column width itself is now the binding constraint (photo lands
around 277px, up from the old 130px cap), and at 2-3 columns the new 320px cap
is what's reached (up from the same 130px). Net effect: roughly 2x bigger at
every item count, and the specs table now fills a normal window with no
scrolling needed (verified: `compare-body` `scrollHeight === clientHeight` at
1440x900 with 4 items selected, all five catalogs).

This is a **screen-only** change — `.compare-col-img` is a different class from
the print sheet's `.cmp-col-img` (kept at its existing, already page-fit-tuned
110px), so print output for both modes is untouched. Verified no regression to
the Photos tab (still 2-column grid at 4 items, still equal-size panels at 2-3),
the lightbox (still opens from a Specs-view photo click), the 4-item cap, diff
highlighting, or the grid/print white-knockout, across all five catalogs.
**No `build_catalog_pdfs.mjs` rerun needed** — same reasoning as before, the
compare UI is print-hidden in the main grid stylesheet and untouched here
regardless.

---

### 2026-07-23 — Veterans + Cemetery Property guides added

Two new reference guides drafted elsewhere (approved content, approximated tokens)
integrated onto the house style. `veterans-guide.html`, `cemetery-property-guide.html`,
plus `pdf-assets/Veterans Guide.pdf` (11pp) and `pdf-assets/Cemetery Property Guide.pdf`
(9pp), and two cards in `guides.html` under Getting Started (count 2 → 4, now 22 cards).

Reskin via `scripts/reskin_guides.py` — a **chrome swap + component retokenize**, chosen
over hand-editing 1200 lines so no word of approved content changes. It rebuilds the nav
(→`.site-nav`), hero (→ navy `.cover` inside a `.doc-sheet`), TOC (→`.contents`), and
footer (→`.doc-footer`/`.site-footer`) from pieces extracted out of each source file, then
restyles the body components (`.section`/`.band`/`.note`/`.card`/`.compare`/`.costs`/
`.faq`/`.cta`) to house tokens in place. Verified 0 words lost by word-set diff, 8 sections
each, 0 broken anchors.
- The draft's dark `#1a2744` navy + Lato are gone; house `#3d5a7a`/`#c8540a` + Source Sans 3.
- Full house match (Martice's call) fixed a real bug: the white `logo.svg` was invisible on
  the draft's light topbar/hero.
- Veteran flourishes kept: tricolor stripe now at the base of the navy cover; gold
  benefit-card stars; slate callouts became the house navy `.band`.
- **Watch the regex anchors when reskinning:** the first pass lost content because the TOC
  block ends `</ol></div>`, and a `</div></div>` anchor overshot into Section 1. Anchor on
  `</ol>\s*</div>`.

PDFs print from the pages via `scripts/build_guide_pdfs.mjs` (same engine as
`build_catalog_pdfs.mjs`: `preferCSSPageSize`, `printBackground`, Ghostscript downsample).
Navy cover and `.band` survive print via `print-color-adjust:exact`; the 7-row comparison
table is kept whole and, if it ever splits, `thead{display:table-header-group}` repeats the
header. **Rerun `build_guide_pdfs.mjs` after editing either guide** — same static-PDF trap
as the catalogs.

Content decisions from Martice (these guides name charges, never dollar prices — verified
0 `$` in both HTML and PDF; percentages are rates, allowed):
- Veterans: ECF applies to the half-cost second right of interment; pre-arranging the space
  together protects the half-cost pricing whoever is laid to rest first; the veteran gift is
  a **flat credit** (pay the difference on a higher-priced section) covering ground burial
  and mausoleum spaces. Columbarium niches carry a dollar threshold Martice described that
  the no-dollar rule bars, so the copy says "handled a little differently, so ask us" — his
  approved wording.
- Cemetery Property: ECF rate is **15% ground / 10% niche or crypt**, framed as meeting or
  exceeding the state minimum (not "state-mandated 15%", per the draft's precision rule).
  Section 5 now states the statutory reason — WA endowment-care law ties the deposit to the
  property's **value, not the price paid**, which is why it's owed on a gifted space — with
  no numbered RCW citation (Martice to confirm the exact section before any is cited).

Reciprocal cross-links added: Vault, Marker, and Urn-Placement guides each link back to the
Cemetery Property Guide (which already links out to them). **Those three sibling PDFs were
NOT regenerated** — the link is a relative `.html` href that only works on-screen (dead in a
downloaded PDF), and those pages have complex layouts with no verified PDF builder, so
regenerating risks the live files for a sentence that wouldn't function in PDF form.

### 2026-07-23 — Cremation or Burial guide (third in the batch)

Same drafted template, same reskin path. `cremation-or-burial-guide.html` +
`pdf-assets/Cremation or Burial.pdf` (8pp), card added **first** in Burial & Cremation on
`guides.html` (2 → 3, now 23 cards). It's the decision page that routes to the detailed
Burial Guide and Cremation Guide — deliberately not a condensed version of either.

`scripts/reskin_guides.py` gained a guard (skip if no `.topbar` — i.e. already reskinned)
so re-running it only touches new files, and `.compare .same` (green "identical in both
columns" highlight, this page's convention) is folded into the shared stylesheet next to
`.yes`/`.no`. Verified 0 words lost, 7 sections, 0 broken anchors, all 5 cross-links
resolve, **0 `$`**, **US spelling clean** (draft had had "jewellery"; none now). The
7-row comparison table renders whole in the PDF.

Content is neutral by mandate (Martice serves as many families choosing one as the other) —
the reskin changed no words, so nothing tilts. Four debrief "open items" were delegated to
me (2026-07-23) and I kept everything as approved: Section 6's "…and it is not empty" stays
(deliberate, and the content rules bar softening Section 6), all 9 FAQ entries stay, and the
softer cremation-company survey stats stay (attributed, directional). Martice will review in
detail over the next few days and bring changes if needed.

Reciprocal links: Burial Guide and Cremation Guide each now link to this page near their top
(a family reading either may not have chosen yet). Same on-screen-only reasoning as the
Cemetery Property reciprocals — **`Burial Guide.pdf` and `Cremation Guide.pdf` not
regenerated** (Burial Guide.pdf is intentionally stale already; the link is dead in PDF form
anyway).

### 2026-07-23 — Marker guide True Size Photo Guide printed at 68%

`markers-guide.html`. The ceramic-steel-portrait true-size outlines did not measure true
to life in print, and the 8-inch sizes were missing entirely.

**Root cause (one bug broke everything):** the Marker Size Scale Guide's print rule
`.scale-markers{transform:scale(1.6)}` sat on a full-content-width flex box; scaled, it
became **1152px wide** against an 816px Letter page. That overflow forced the browser/PDF
to shrink the *entire page* by 816/1152 = **0.68** to fit — so every true-size portrait
printed at 68%. Fix: `display:inline-flex` (box hugs its markers) + scale 1.5, so nothing
overflows the page. Confirmed by measuring the rendered PDF: 5×7 oval now 360×504pt =
exactly 5in×7in, 6×6 circle 432×432pt = 6in×6in.

**Belt-and-suspenders:** per-SVG print rules pin each portrait to exact inches
(`#true-size .tsg-diagram svg[width="5in"]{width:5in!important;height:7in!important}`, etc.).

**Missing sizes added:** cross-checked the quote tool's `PORTRAIT_DATA` (index.html) — the
orderable sizes absent from the true-size diagrams were the 8-inch ones. Added **8×10 oval,
8×10 rectangle, 8×8 circle**, each on its own full-bleed page (`.tsg-full` cancels the
doc-sheet's 0.5in padding so an 8in outline fits inside 8.5in with ~0.25in each side, no
re-overflow). Measured true: 8×10 = 576×720pt = 8in×10in, 8×8 = 576×576pt = 8in×8in.
(18×12 rectangle panel can't be shown true-size on Letter — 18in wide. Heart/Square exist
in the guide but not in the quote tool's PORTRAIT_DATA.)

The downloadable `pdf-assets/Granite Marker Guide.pdf` was regenerated from the fixed page
(was 21pp with the bug → 20pp true-size; content identical, only pagination differs).
`markers-guide.html` is now registered in `scripts/build_guide_pdfs.mjs`. To print true to
life the family still must choose **100% / Actual Size**, not Fit to Page — the guide says so.

### 2026-07-23 — Ceramic portrait prices reconciled to the PCM sheet

Martice supplied the authoritative PCM Bronze Portrait price sheet. The **marker guide was
already correct** (all Section 5 + true-size prices match). The **quote tool's
`PORTRAIT_DATA` (index.html) had 5 wrong prices** and was missing two shapes.

Fixed in `PORTRAIT_DATA`:
- rectangle 8×10 color $1,375 → **$2,200**
- rectangle 4×5 B&W $640 → **$646**
- circle 4×4 $965/$520 → **$1,130/$635**
- circle 5×5 color $1,540 → **$1,140**
- circle 8×8 B&W $960 → **$965**

Added shapes (with the `qPortraitShape` dropdown options): **Heart** (4×4 $965/$525, 6×6
$1,375/$745, 8×8 $1,885/$1,320) and **Square** (4×4 $990/$495). Verified headless: the
picker populates the new sizes and returns the right prices; index.html syntax-check clean
(9 blocks, 0 errors). Left OUT of the picker: the **18×12 rectangle panel** — it's a
"Large Portraits, uprights only, please call" item (color-only, B&W N/A), not a standard
flush-marker pick; it stays in the marker guide's table for reference.

One self-inflicted fix: my new 8×8-circle true-size label had B&W $960 (copied from the
stale quote-tool value); corrected to $965 and the marker PDF regenerated.

### 2026-07-23 — Medicaid spend-down guides (family + professional)

Two more drafted guides on Medicaid spend-down / burial exclusions, reskinned onto the
house style. `medicaid-family-guide.html` + `pdf-assets/Medicaid and Planning Ahead.pdf`
(9pp); `medicaid-professional-reference.html` + `pdf-assets/Medicaid Professional
Reference.pdf` (8pp).

**NOT carded on `guides.html`.** Unlike every other guide, these two are deliberately kept
off the family-browsable hub. Martice uses the HTML pages only to show on-screen during
appointments (he navigates to them directly), and hands out the **PDFs**, which he controls
— they are what gets emailed/printed to families. The category was briefly added then
removed at his direction. The pages + PDFs stay live and reachable by direct URL; they just
aren't surfaced anywhere a family would browse. **Do not add guides.html cards for these.**

**Legal-sensitivity note:** these make actionable statements about WA law and Medicaid
eligibility — a reader can be financially harmed by an error. The debrief recommended
legal review *before* going live; **Martice chose to publish both now** (2026-07-23) and
will have them reviewed. The reskin changed **no content** (chrome swap + retokenize only),
so every legally-verified word is intact — confirmed 0 words lost by set diff. Do not
"simplify" any passage in either file; the debrief section 7 lists corrections already made
(state estate-recovery claim on leftover funds; premiums only continue on a payment plan;
ECF is a 10% statutory *minimum* per RCW 68.40.010, never "state-mandated 15%").

Only dollar figure permitted is the **$1,500** statutory revocable-burial-fund cap —
verified: family guide has 1, professional reference has 3, all `$1,500`, no BW pricing.

`scripts/reskin_guides.py` gained: an eyebrow→cover-kicker extraction, a guard for pages
with no TOC (the professional reference has none), and hero-`.cite`→light-band handling.
Its shared stylesheet now also styles `.disclaimer`, `.audience`, `.callout` (=house band),
statute `<table>`s, `.itemlist` (=charge-list), `code`/`a.lawlink`, `.cite`, `.sources`,
and `.contact` (=cta). Professional-reference specifics preserved and verified: the
**audience bar prints as the first line** (dark-on-white in print), all **9 `a.lawlink`
statute citations** and the **7-entry Sources block** intact, both statute comparison
tables render and repeat their header if split. Both disclaimers kept in full.

---

### 2026-07-23 — Compare view: Bonney Watson branding + larger prices

Pushed `1b048a8`. Martice: the on-screen compare view had no BW chrome (plain
white header) and prices too small. All five catalogs, screen-only:
- **Header** now navy (`var(--navy)`) with a 3px `var(--orange)` bottom rule,
  the white `logo.svg`, white title, an **orange** Print Comparison button
  (was navy — invisible on the new navy header), a translucent-white close
  button, and the tab pill group flipped to a light-on-navy segmented control
  (`rgba(255,255,255,.14)` track, white active pill). Mirrors the site nav and
  the print masthead so it reads as Bonney Watson.
- **Prices bigger:** Specs & Differences Price row → 19px navy bold via
  `.compare-table > .compare-table-row:nth-child(2) .compare-value-cell`
  (Price is always `ROW_LABELS[0]`, so header row is child 1, Price is child 2).
  Scoped to `.compare-table` (screen `#compareTable`) — the print table is
  `.cmp-table`, so **print is untouched** (verified: print price cell stays
  11px). Photos-tab price → 23px (was 16px).

Verified across all five: header navy `rgb(61,90,122)` + orange rule + logo +
orange print btn; specs price 19px / photos price 23px; and **no regression** to
either print mode (print price 11px, table still grid), the Photos 2/3/4-item
layouts, the lightbox, the tray/4-item cap, diff highlighting, or the
white-knockout. **No PDF rebuild needed** — screen-only, and the compare UI is
print-hidden regardless.

### 2026-07-23 — Vital worksheet: new 2024 death-certificate fields

`vital-worksheet.html`. WA DOH 422-259 (July 2024) added required fields; added the three
Martice flagged:
- **Sex (M/F/X)** — replaced the old Male/Female "Gender" with Male / Female / Unknown /
  **X (non-binary)**, matching the form.
- **Aliases** — the single "Any Aliases" line became three: **First / Second / Third AKA**.
- **Homelessness** — new question "Did they experience homelessness at the time of, or in
  the month before, death?" with Yes / Probably / No / Unknown, in the residence section.

Touched three things that must stay in lockstep: the on-screen form, and BOTH fillable-PDF
engines (at-need two-column, pre-need single-column). The **key-based prefill** relies on
`TEXT_KEYS`/`CHECK_KEYS` being in exact DOM order — updated both (`aliases`→`alias_1/2/3`;
`gender_*`→`SEX_K` 4 options; `HL_K` inserted after tribal). Verified counts match (37 text
/ 53 checks) and prefill round-trips: filled AKA/DOB/sex_x/homelessness on screen → landed
in the right PDF fields (only sex_x and hl_prob checked, confirmed by reading widget state).

**At-need still prints on ONE page** (85 AcroForm fields, up from 77); pre-need 3 pages
(89). The worksheet generates its fillable PDFs client-side via the "Save Fillable PDF"
button, so there is no static pdf-assets file to rebuild — only the page.

---

### 2026-07-24 — Faceted filters, All Caskets catalog, photo enlarge, Fireside fix, wider layout

From Martice's `Resources Additions 07.24.26.docx`. Five changes; verified headless
(Playwright), all pages 0 JS errors.

**Multi-select checkbox facets on every catalog** (Batesville-style, the doc's motivation).
One **unified inline engine** — auto-detects flat `#productGrid` vs sectioned
`.section-wrap[id]` layouts, and **derives facet values from the cards already in the DOM at
load** (Construction line = Material, `… Interior` line = Fabric, `data-color` = Color), so
**no product-card markup and no build-script regen were needed**. Multi-select = OR within a
facet, AND across facets, with live counts that match Batesville's exactly (Steel 20 ga. =
54, etc.). UI is top-bar dropdown popovers, not a left sidebar — keeps the existing sticky
filter-bar layout. Per-catalog facets: metal = Gauge/Material · Interior Fabric · Color;
wood = Wood Type · Interior Fabric (replaced the old Wood Type `<select>`); urns / keepsakes
/ cremation = Material; all-caskets = Casket Type · Material · Interior Fabric · Color. The
`.filter-bar` CSS + engine are byte-identical across pages (metal is the reference; the rest
were script-replicated). **Facets are in every page's print-hide list, so no PDF rebuild.**

**Click-to-enlarge on the single-product modal** — clicking `#modalImg` opens the existing
Compare `.photo-lightbox` (its z-index bumped 9998 → 10000 so it sits above the modal's
9999). A "Click to enlarge" hint pill sits on the modal image; Escape closes the lightbox
first, the modal second. Only the enlarged lightbox view gets the multiply white-knockout;
the modal thumbnail itself still shows the studio-white bg (unchanged). Supersedes the
earlier "modal-img still white, not yet touched" note.

**`all-caskets.html` — new combined catalog** (204 = 141 metal + 63 wood) so families can
browse and compare across both types on one page. Built by `scripts/build_all_caskets.py`
**from the live `wood-caskets.html`**, deliberately not metal — wood carries the
content-classifier version of Compare, which correctly handles wood's cloth-covered cards
that omit a Finish line (metal's positional Compare would mislabel them). Verified: a
metal-vs-wood-cloth comparison shows Finish "—" for the wood card, not a shifted value. Each
card tagged `data-cat="metal|wood"` to drive the Casket Type facet; image paths
(`casket-images/metal|wood/…`) resolve unchanged since the page is at repo root. Own PDF
(`pdf-assets/All Caskets.pdf`, 35pp; JOBS entry added to `build_catalog_pdfs.mjs`, which now
also accepts filename-substring args e.g. `node scripts/build_catalog_pdfs.mjs all-caskets`)
+ a guides.html card (caskets cat-count 6 → 7).

**Fireside (SKU 269166) miscategorization fix.** It's an **Oak Solid wood casket** that
Batesville's CSV files under "Metal Caskets" (same pattern as Lyra 269150), so it had shipped
in `metal-caskets.html`. Moved to wood: card + image (`casket-images/wood/269166.jpg`), price
placement ($6,385, between Hartfield and Woodhaven Pecan), counts, and both PDFs. Durable:
`build_metal_caskets.py` EXCLUDE is now `{'269150','269166'}`; `build_catalogs.py` wood config
gained `extra_skus={'269166'}`. Metal 142 → **141**, wood 62 → **63**; the metal Material
facet is now cleanly all-metal (the stray "Oak Solid" value is gone).

**Wider layout** — `.doc-sheet` / `.nav-inner` / `.compare-tray-inner` max-width 960/1100 →
**1600px** on all catalogs (Martice: "closer to full width"). Screen-only; the print CSS sets
`max-width:none`, so PDFs are unaffected.

**EOL note:** the catalog HTML files are **LF** (generated by the Python build scripts; git
`core.autocrlf=true`, HEAD blobs are LF — the CRLF rule in CLAUDE.md is about `index.html`).
The Edit tool can flip an edited catalog to CRLF; convert back to LF so the diff stays
content-only. Build scripts that read these files normalize CRLF → LF and write LF.

---

### 2026-07-24 — Who Decides guide (right of disposition) added

Drafted guide + debrief (`who-decides-guide.html`, `who-decides-debrief.md`), integrated the
same way as the earlier drafted guides — `scripts/reskin_guides.py` chrome-swap + retokenize
onto the house style, changing no approved content (verified 0 words lost by multiset diff;
8 sections, 8 TOC items, 0 broken anchors, **$0** — this guide names no pricing). Explains
who can authorize a cremation in WA under **RCW 68.50.160**, deadlocks, deciding in advance,
and what signing commits an authorizing agent to.

- **Two new shared classes** folded into `reskin_guides.py`'s stylesheet in house tokens:
  `.ladder` (the Section 1 priority list — kept a semantic `<ol>` with gold CSS-counter
  numerals; the order is the point) and `.lawcite` (the seven muted statute citations, with a
  `.band .lawcite` light variant for citations inside dark callouts). Print rule tuned so
  `.ladder li` / `.charge-list li` break between rows rather than forcing the whole block
  onto the next page (the debrief's page-break-gap risk) — verified in the rendered PDF: the
  7-row ladder splits cleanly across pages 1–2 and the 9-item Section 7 list across 7–8, each
  row intact.
- **Reskin script bug fixed:** a draft `<link rel="preconnect" href="…fonts.googleapis…">`
  sits before the stylesheet and was the first googleapis match, so the font-swap replaced
  the *preconnect* and left the draft's Lato stylesheet link behind. Reordered to strip
  preconnects first, then target the `…/css2…` stylesheet specifically. (Earlier guides
  predate this because their drafts lacked that preconnect.)
- `pdf-assets/Who Decides.pdf` (10pp) via `scripts/build_guide_pdfs.mjs` — registered there,
  and that script now takes filename-substring args too (`node scripts/build_guide_pdfs.mjs
  who-decides`). guides.html card added under **Getting Started** beside Pre-Planning
  (cat-count 4 → 5).
- **Open items from debrief §8 — all five now closed.** Section 5 citations and the executor
  FAQ were done (see below). Martice answered the other three on 2026-07-24: the
  **designated-agent form** is signed on a separate sheet and he does not want it surfaced in
  the guide, so Section 3's "give us a copy" stands as written; **"reverse side"** on the
  paper authorization is simply page 2, since the form prints front-to-back, so the reference
  is already correct; and the **witness-cremation** wording is handled in the entry below.

**Follow-up — Section 5 timing citations verified and added.** The debrief's content rule 4
said not to cite that section until the statutes were checked. Checked against the RCW text:

| Section 5 claim | Statute |
|---|---|
| Report of death filed and registered; medical certifier completes their portion | **RCW 70.58A.200** "Reports of death—Filing and registration requirements" — filed with the local registrar within 5 calendar days; §(4) the medical certifier attests to cause/date/time and returns it within 2 calendar days |
| Permit authorizing final disposition, issued once the report is registered | **RCW 70.58A.210** — "A person may not provide for final disposition of human remains until: (a) The report of death has been registered in accordance with RCW 70.58A.200; and (b) …has obtained a burial-transit permit" |
| ME/coroner has released the case | **RCW 68.50.010** (jurisdiction) + **70.58A.200(6)(b)** |

Every Section 5 claim held up; **no prose changed**, one `.lawcite` added after the list.

**The nuance that matters: there is no cremation-release statute in Washington.** Looked
specifically for a cremation-specific ME pre-authorization (many states have one) — it does
not exist here; the WAC that mentions coroner authority (`WAC 246-500-030`) is about
refrigeration and embalming. The hold is real but *indirect*: where the coroner or ME has
jurisdiction under 68.50.010 they become the certifier on the report of death, and
70.58A.200(6)(b) lets them record the cause as pending investigation — an unfinished report
cannot be registered, so no permit issues and no disposition can occur. The citation is
worded to say exactly that. **Citing 68.50.010 on its own would overstate it**, since that
section only defines jurisdiction and says nothing about cremation or releasing remains.

`Who Decides.pdf` rebuilt (203 KB). Still 8 sections, 8 `.lawcite`, 0 `$`.

**Follow-up — witness-cremation entry now names the charge.** Checking the Section 7 line
against practice turned up an omission: it read only *"Witnessing is available — Families may
be present to see the container placed into the chamber if they wish,"* while
`cremation-guide.html` lists **Family witness of the cremation** under Additional Services at
a real price. Two things made the silence misleading — the line sits in *"Before You Sign,
Know This,"* the one section whose job is spelling out what signing commits you to, and the
guide says some version of "costs nothing" **four** times (filing wishes, asking the ME on
your behalf, recording wishes, putting wishes on file), so a family could fairly read
"available" as one more thing included. Now ends: *"There is a charge for it, so ask us when
you arrange."* Follows the house rule for these guides — **name the charge, never the dollar
figure** — so the file stays at 0 `$`. Martice approved the wording. PDF rebuilt, 11pp.

**Follow-up — witnessing confirmed against practice, and the detail Martice volunteered.**
He confirmed families do see the container go into the chamber, so the existing description
is accurate (debrief §8 item 4 fully closed). He also mentioned something the guides did not
say: **once the chamber is closed, the family may press the button to start the cremation
themselves.** Added in both places, in each file's own register — `who-decides-guide.html`
("Once the chamber is closed, you may press the button to begin the cremation yourself", no
contractions, matching that guide) and `cremation-guide.html`, which had priced *Family
witness of the cremation* under Additional Services while saying nothing about what
witnessing actually is. It now carries a short `.prose` note under that table using the
guide's existing **bold lead-in** pattern and its `&rsquo;` contractions, and tells families
to say so ahead of time so it can be scheduled. Both PDFs rebuilt; Who Decides still 0 `$`.

**Register note:** the earlier contraction audit undercounted files that write apostrophes as
`&rsquo;` — `cremation-guide.html` does use contractions, so a plain `it's|you'll` regex
reports zero. Check for the entity too before concluding a guide's register.

**Follow-up, same day — executor-authority FAQ added** (debrief §8 item 2, at Martice's
request). New ninth FAQ entry, "Does being the executor of the estate let me decide?", placed
directly after the power-of-attorney one since they are the same class of misconception. Says
that being named executor does not by itself put you on the RCW 68.50.160 priority list — the
executor settles the estate, and that authority generally does not begin until the will is
filed with the court, usually after the funeral — and routes the reader to the designated
agent in Section 3. Often the executor *is* the spouse or an adult child, in which case the
right comes through that relationship rather than the title; the entry says so explicitly.
**This copy was written here, not carried over from the approved draft** — unlike the rest of
the guide, which the reskin preserved verbatim. `Who Decides.pdf` regenerated (still 10pp,
still $0). Note that the `E:\Downloads` draft does not contain this entry, so re-running
`reskin_guides.py` against that draft would drop it.

---

### 2026-07-24 — Guide voice pass + five guide PDFs brought into the build

Acting on a voice review (`guides-voice-review-debrief.md`, Claude/Cowork against Martice's
voice profile). Reworked five guides, then discovered the downloadable PDFs had three
separate defects and fixed those too.

**Voice edits** (content only; no layout or structure changes):
- `burial-guide.html` — cut "When a loved one passes, it's natural to feel overwhelmed" for
  "Here's what needs to happen, and the order it happens in"; "Meet with Your Counselor" →
  "Meet with Us"; services subtitle dropped "honor their loved one"; added a plain "when
  families choose this" line to each service card.
- `pre-planning-guide.html` — cover and Section 1 subtitle de-brochured; **the three family
  quotes were cut — Martice confirmed they were invented**, and the same-category claim that
  families "consistently say it was the most meaningful gift" went with them. Removing the
  quote sidebar left `.prose-sidebar` a 2-col grid with one child, so the wrapper and its
  now-dead CSS were removed and the prose runs full width. "The 3-Step Process" → "How It
  Works".
- `cremation-guide.html` — killed "deeply personal decision" and the "designed to honor your
  loved one" brochure line. Both replacement claims were checked against the page first:
  there really are four plans, and all four really do include director services, transfer
  into care, and the cremation.
- `scattering-guide.html`, `urn-placement-guide.html` — formal/stacked phrasing plainened.
- "counselor" → "us/we" across all five (Martice's title is Family Service Director; in
  writing he says "us").

**Judgment calls, recorded because they push back on the review:**
- **The review's rule 6, "use contractions throughout", was NOT applied.** Measured first:
  the four guides it praises as gold standard (Cemetery Property, Veterans, Cremation or
  Burial, Who Decides) use **zero** contractions and 35–57 expanded forms; the two it calls
  weakest are the only ones using contractions. The voice profile appears to come from
  Martice's *email* register, not the published-guide register. Applying rule 6 would have
  rewritten the best guides. Each guide was kept in its own register instead.
- **`cremation-or-burial-guide.html` was left alone.** The review promised suggestions for it
  and never listed any; its only flagged hits were Section 6 (which the review itself calls
  outstanding) and a correct endowment-care "in perpetuity".
- **"in perpetuity" (endowment care) and "gift of" (the veteran gift) are real terms, not
  filler** — left in place wherever they carry that meaning.

**PDF defects found and fixed** (all five guides had never been in a build script; their
`pdf-assets` files were one-off exports from July 17–18):
1. **Browser margins.** Every one had been exported with default margins — ~0.6in of white
   frame on all four edges, despite the pages' own `@page{size:letter;margin:0}`. Measured by
   sampling corner pixels: the old files start white, the rebuilt ones start navy `#3d5a7a`
   with a 0px white border on all sides. This is most of why page counts fall so far with no
   content lost (Pre-Planning 7→4, Urn Placement 8→4) — the rest is the on-screen TOC, which
   print CSS hides by design.
2. **Ghostscript was corrupting text.** `shrink()` rebuilds embedded fonts and mangles the
   ToUnicode mapping for the `fi`/`fl` ligatures — "dignified" extracts, Ctrl-Fs and
   copy-pastes as "digni**º**ed" (U+00BA). Chromium's own output is clean; the damage is
   entirely from the downsample, and no font flag prevents it (`-dSubsetFonts=false` and
   `-dEmbedAllFonts=true` both tested). `build_guide_pdfs.mjs` gained a per-job
   `{ noShrink: true }`; text-heavy guides use it, since they have few images and searchable
   text matters more than a couple hundred KB. **Image-heavy catalogs keep the shrink** —
   `All Caskets.pdf` would go 2.8 MB → 9 MB, not worth it for one broken word in a subtitle.
   This defect was already live in `Who Decides.pdf` (3 hits) and `All Caskets.pdf` (1).
   **→ Superseded the same day by the ligature-suppression fix in the next entry; `noShrink`
   was removed and every PDF now keeps the downsample.**
3. **Missing contact details.** These older guides hide `.doc-footer` in print, so a
   downloaded PDF carried no address or phone. Un-hidden for print in all five. The Cremation
   Guide was worse — a *pricing* document whose address lives only in `.site-footer` (site
   chrome, correctly print-hidden), so it had never had contact details in PDF form; its
   `.doc-footer` now carries the standard address / phone / Martice's direct line above the
   existing "prices subject to change" disclaimer.

| PDF | Pages | Size |
|---|---|---|
| Pre-Planning Guide | 7 → 4 | 1451 → 400 KB |
| Burial Guide | 10 → 5 | 878 → 459 KB |
| Cremation Guide | 20 → 14 | 682 → 652 KB |
| Scattering Garden Pricing | 7 → 5 | 355 → 330 KB |
| Urn Placement Options | 8 → 4 | 700 → 382 KB |
| Who Decides | 10 → 10 | 209 → 476 KB (ligature fix) |

**Regenerating `Burial Guide.pdf` finally retires a live factual error**: it still contained
the grave-liner content removed from the page on 2026-07-23 (BW offers vaults only). The
wood-vs-metal casket gap flagged as a blocker in that entry turned out **not** to exist —
checked, the file has no hardwood/veneer/gauge content — so that concern is closed.

All six verified: exactly Letter 612x792, 0px white border, contact footer present, no
U+00BA corruption, and all pages render with 0 JS errors.

**Filter gotcha:** `build_guide_pdfs.mjs`/`build_catalog_pdfs.mjs` args are plain substring
matches, so `burial-guide` also matches `cremation-or-burial-guide.html` and silently
rebuilds it. It was restored from git here. Pass the full filename when a name is a substring
of another.

---

### 2026-07-24 — Ligature suppression: searchable PDFs *and* the image downsample

Follow-up that supersedes the `noShrink` workaround from the entry above. Martice asked to
reword the All Caskets subtitle so the corrupted "filter" wouldn't force us to drop
Ghostscript. Checking first showed the problem was much larger than one word.

**`.product-name` renders in Cormorant Garamond, which forms `fi`/`ft` ligatures**, and
Ghostscript corrupts their ToUnicode mapping — so those product names were **unfindable** in
the built PDFs. Ctrl-F for "Hartfield" in the casket catalog returned nothing.

| PDF | Names missing before |
|---|---|
| All Caskets | 5 — Hartfield, Mansfield, Clifton, Clifton - 28, Unfinished 041M Narrow |
| Wood Caskets | 5 — same |
| Cremation Containers & Rental | 1 — Standard Alternative Container |

Rewording can't fix product names, so the fix is to stop the ligature forming at all:
`*{font-variant-ligatures:none;-webkit-font-variant-ligatures:none}` inside each page's
`@media print` block. With no ligature glyph there is nothing for Ghostscript to corrupt, so
**text stays searchable and the image downsample is kept** — `All Caskets.pdf` is still
2805 KB, not 9 MB. No copy was changed; the subtitle keeps the word "filter".

Applied to all five catalogs (Wood had the same five broken names, not just All Caskets), to
the six guides, and to `reskin_guides.py`'s shared STYLE so future guides inherit it.
`build_all_caskets.py` picks it up automatically since it templates from `wood-caskets.html`
— `all-caskets.html` was regenerated from the script to confirm it round-trips.

**`noShrink` removed from `build_guide_pdfs.mjs`.** With ligatures suppressed the workaround
is unnecessary, so the guides get correct text *and* the downsample — roughly half the size:
Who Decides 476→202 KB, Burial 459→203, Cremation 652→283, Pre-Planning 400→162, Urn
Placement 382→163, Scattering 330→150.

Verified: all six catalogs 0 missing product names and 0 U+00BA; all six guides still
edge-to-edge with the contact footer; `verify_catalogs.mjs` all pages OK; guide pages 0 JS
errors. The rule is print-scoped, so on-screen rendering is untouched.

**Measurement caveat worth keeping:** a naive `name in pdf_text` check reports false missing
names, because long names wrap across lines in the PDF. Normalize whitespace
(`re.sub(r'\s+',' ',...)`) on both sides before comparing — that turned an alarming "63
missing" into a true 0.

**Process note (my error):** running `node scripts/build_guide_pdfs.mjs` with no filter
rebuilt **all twelve** guide PDFs, including the parallel session's two in-flight files
(Cemetery Property, Veterans) and four others out of scope. All six were restored with
`git checkout --`. No content was lost — those guides' HTML is unmodified at HEAD, so their
PDFs were rebuilds of identical source — but **always pass a filter when the working tree has
another session's files in it.**

### 2026-07-24 — Quote tool (index.html): Batesville catalog, CIRGAS IOA, tax footnote

Not guides/catalog work — these are `index.html` (the quoting + contract app) pushes,
logged here because everything that ships gets an entry. Verified with Playwright + xlsx/
pdf inspection, syntax-checked before each push.

**Batesville merchandise — all 510 SKUs into the FH quote tool + search** (commit `278dada`).
Same set as the catalog PDFs (`INDEX.csv`). 68 were missing: 13 urns/keepsakes → `URN_DATA`,
2 cremation containers, 3 rental caskets (new Rental Casket panel), 42 Misc → the Memorial
Merchandise dropdown. Prices matched the CSV to the cent (0 mismatches). Key fix:
`buildPriceIndex()` only scanned DOM `<option>`s, so all 452 caskets/urns — which render into
JS type-ahead dropdowns — were invisible to search and the Price List; fed `CASKET_DATA`/
`URN_DATA` in directly (index 348 → 841). SKU collision guard: #145232 and Standard Brown
share $880 and the container `<select>`'s value IS its saved state, so #145232 carries
`value="880|145232"`.

**Repo-level `CLAUDE.md` added** (commit `41670f5`) so dispatched/cloud sessions inherit the
non-negotiables (syntax check, never commit `wmp-cemetery-map/`, saved quotes are live
Firebase, Acrobat only for the RIC, the two-session rules).

**CIRGAS At-Need fixes** (commit `a077805`):
- Interment Order & Authorization now has **Double Depth + Oversize Vault** (IOA sheet `M29` /
  `P29` checkbox cells, row 29 beside the 1st-Right/Addl-Right boxes). Two Yes/No selects,
  auto-detected on import (double-depth O&C line, oversize vault), written as `X`. Oversize
  also needs the on-form `A88` approval signature (left for the FD).
- CIRGAS commission worksheet **auto-fills Total Payment Received** (`F6`) = the sale total —
  at-need is paid in full, so no field to type. Uses the sale sum, **not** `r.total` (which is
  the commission total).
- **Tax footnote reworded.** Installation/setting of tangible personal property is taxable
  under WA law, so "Services & transportation are exempt" contradicted the taxed vault-setting
  and marker-install. Cemetery/combined now read *"Tax applies to merchandise and its
  installation. Interment and recording services are exempt."*; FH keeps its own wording via a
  new `_taxNoteText(isFH)` helper (`renderSummary`, `_fqRenderHTML`, `_fqBuildPDFBytes`).

**Dead code removed** (commit `4b27adb`): `_buildQuotePDF` (472 lines) — no callers, superseded
by `_fqBuildPDFBytes`. All three download buttons already route through the latter.

Ceramic portrait pricing was verified from this session too (see the "Ceramic portrait prices
reconciled to the PCM sheet" entry above) — all five shapes match the sheet; no change needed.

---

### 2026-07-24 — guides.html: each catalog count lives in exactly one place

Verification pass over `guides.html` (all 25 cards) came back clean — pills match card
counts in all 7 categories, every "Open Guide" and `PDF ↓` target resolves on disk
(including the `viewer.html?file=…` parameter), search and empty state work, cards are a
uniform 241px so the actions bottom-align, 0 broken images, 0 JS errors.

The one thing worth changing was a maintenance hazard rather than a rendering fault: every
catalog card stated its product count **twice** — once in the description and again in the
meta line — and Cremation Containers stated it as a **split** ("8 cremation containers and 3
rental caskets" plus "11 products"), so a catalog change meant editing three numbers that
could silently disagree.

Counts now live **only in the meta line** (`Interactive · N products · printable`) on all six
catalog cards; the descriptions carry prose only. A count-free description was already normal
on this page (the Burial Vault Guide card), so nothing looks out of place. Verified each of
the six counts appears exactly once per card and still matches the live catalog page:
metal 141, wood 63, all-caskets 204, urns 154, keepsakes 102, cremation/rental 11.

Two other cards contain multiple numbers and were deliberately left alone — the niche map
("14 walls (7 letters…)") and the sample-quote card's dollar figure. Neither is a product
count that has to track a catalog.

**`scripts/verify_guides_page.mjs`** is the check, now a permanent script alongside
`verify_catalogs.mjs`. Run from the repo root; **exits non-zero on failure so it can gate a
push**:

```
node scripts/verify_guides_page.mjs
```

It compares each category pill against its card count, resolves every `guide-cta` and
`guide-pdf` href on disk (including the `file=` parameter inside `viewer.html?file=…`),
diffs each catalog card's advertised count against `product-card` occurrences in the real
catalog file, exercises search/no-match/clear, and checks for broken images and JS errors.

**Verified it actually fails** — a checker that only ever prints OK is worthless. Injected
four faults and confirmed each is caught: a wrong count pill, a dead CTA target, a
reintroduced duplicate count, and a stale count (meta saying 140 where the page has 141).

One trap found while testing: the first version matched *number-then-noun*
(`/(\d+)\s*(?:products|caskets)/`) and **silently missed "63 wood caskets"**, because the
adjective sits between the number and the noun — i.e. it missed the duplicate it existed to
catch. It now counts occurrences of the catalog's real number in the card text instead, and
separately looks for any stale `N products`. When adding a check here, break the page on
purpose and confirm it goes red before trusting it.

---

### 2026-07-24 — verify_catalogs.mjs: cover the features that had no tests

Running the catalog checker after the guides one surfaced two holes.

**The default page list was stale.** It named only the original four catalogs, so
`cremation-containers-rental-caskets.html` and the new `all-caskets.html` were never checked
unless passed explicitly — the failure mode where a script prints "ALL PAGES OK" while
skipping the page you most wanted verified. Now lists all six, with a comment to keep it
complete.

**Three features had zero coverage.** The script tested only search and sort, so the facet
filters (now the primary filter UI on all six catalogs), click-to-enlarge, and compare could
all break silently. Added:

- **Facets** — an option's stated count must equal what it actually filters to; OR within a
  facet must equal the sum of the two options' counts; adding a second facet may only narrow;
  Clear restores every card. Driven by dispatching `change` on the checkbox rather than
  clicking, because **the facet panels overlap each other and a real click on a second
  facet's button lands on the first panel in headless.**
- **Click-to-enlarge** — lightbox `src` matches the modal image, its z-index really is above
  the modal, and the first Escape closes the lightbox while leaving the modal open (the
  second closes the modal).
- **Compare** — two cards select into the tray, the overlay opens, the table renders rows.

**Fault-injected to prove the checks fail.** Disabled facet filtering in the engine and
dropped the lightbox z-index back below the modal, then confirmed the output went red:
`"Steel 20 ga." states 54 but filters to 141`, `OR within facet: expected 102, got 141`, and
`above modal false`, exit 1. Restored with `git checkout --` and re-verified clean. (The
AND-across-facets assertion did *not* fire on that particular fault — with filtering disabled
nothing can widen — so it is the weakest of the four; the count assertions are what actually
catch a broken facet.)

Both verify scripts now gate on exit code:

```
node scripts/verify_catalogs.mjs        # all six catalogs
node scripts/verify_guides_page.mjs     # the hub
```

---

### 2026-07-24 — pre-git-guard: verify pages before a push deploys them

`.claude/hooks/pre-git-guard.js` gained **rule 4**: a `git push` is blocked when a page it
would publish fails the repo's own verify scripts. This repo deploys to GitHub Pages on push,
so a broken facet filter or a guides card pointing at a missing file is live for families
immediately — the same reasoning behind the existing index.html syntax gate.

- **Only the touched surfaces are checked.** It diffs `@{upstream}..HEAD` (falling back to
  `origin/main..HEAD`) and runs `verify_catalogs.mjs` only if a catalog page is in the push,
  `verify_guides_page.mjs` only if `guides.html` is. An index.html-only push — the other
  session's normal case — pays nothing.
- **Fails open on infrastructure.** Undeterminable range, missing script, spawn failure, or
  the 4-minute timeout all allow the push. This is a quality gate, not the PII rule; it must
  never make pushing impossible.
- **Escape hatch:** `BW_SKIP_PAGE_VERIFY=1` skips *this rule only* — the PII and
  `git add -A` rules still apply. Used by the hook's own tests, and available when Playwright
  itself is what's broken.

**Fixed a latent bug while in there:** rule 1 called `allow()` (which exits) when index.html
was unreadable, so *any* rule added after it would have been silently skipped in that case.
It now just skips its own check and falls through.

**Proved both halves block, by fault injection rather than assertion.** Committed a catalog
with facet filtering disabled → `Blocking git push: catalog pages failed verification …
metal-caskets.html FAIL`, exit 2. Committed `guides.html` with a wrong category pill →
`Blocking git push: the guides hub failed verification … pill says 9, found 7 cards`, exit 2.
Confirmed the escape hatch returns exit 0 with the break still in place, then restored with
`git reset --soft HEAD~1` + `git checkout HEAD -- <file>` and verified by md5 that HEAD, the
catalog, and the other session's in-flight `index.html` were all byte-identical afterwards.

**Rule 2 had the same false-positive bug rule 3 was already fixed for — and it bit
immediately.** The commit for this very change was blocked, because its message contains the
words *"git add -A"* while describing the escape hatch: rule 2 tested the raw command, and a
heredoc line beginning `git add -A rules still apply` sits right after a newline, so it is
indistinguishable from an invocation. Rule 2 now tests `withoutMessageText(cmd)` like rule 3.
Safe because git never takes pathspecs from `-m`/`--message` or heredoc bodies, so stripping
them cannot hide a real `git add -A` — and a case asserting that a real invocation alongside
such a message *still* blocks is in the suite.

Hook tests: 29 passing (`node .claude/hooks/pre-git-guard.test.js`). The new cases pin the
plumbing, the escape hatch, and the message-vs-invocation distinction; the blocking path is
proved by the injection above, since asserting it in the suite would run Playwright over
every catalog on every test run.

---

### 2026-07-24 — Quote tool (index.html): Family 45-Day Certificate discount

Cemetery discount, from certificate #1390: **15% off all pre-need property within 45 days of a
family member's death** (excludes ECF, 2nd/3rd rights, property exchanges, private estates,
group sales). Added to both cemetery surfaces, verified in Playwright, syntax-checked before
the push. Commit `b3fee97`.

- **Main quote** — new `promo_family45` mode in the Add Discount dropdown ("🎟️ Family
  Certificate" optgroup) and the `isPromo` calc block. Reuses the July-incentive property
  machinery but sets `propPct = 0.15` and **skips the 2nd/3rd-rights fold-in** (July includes
  rights; the cert excludes them). ECF never enters the property base, so it's excluded on both.
- **Cemetery Compare tool** — added `promo_family45`, plus `promo_property` (10% property-only)
  which the compare had been **missing entirely**; its promo set had drifted stale vs the main
  quote. Now synced. July incentives kept in both (Martice's call — keep both, add Family 45).
  The FH compare (`calcFhBTotal`) intentionally has no property promos.

Verified: 15% of a $14,995 space = $2,249.25 with the $2,250 ECF untouched, in both the main
quote and the compare total delta; all promo deltas correct; 0 console errors. The certificate's
"minimum 10% down" is a payment-plan rule, deliberately **not** enforced in the discount math.

---

### 2026-07-27 — Guides audit: 21-item punch list (sprint-04 Track D)

Worked from the punch list Martice supplied on 2026-07-27. Branch `s04/guides-audit`, in a
worktree. **`index.html` was never edited** — Track A held it — only read, twice, to check
marker prices.

**Table alignment (item 1) — the class of bug, not the instance.** `.price-table th` was
`text-align:left` while `td:not(:first-child)` was `text-align:right`, so in the marker guide
"$2,200" sat two inches from the "Color" it belonged under. One rule added
(`th:not(:first-child){text-align:right}`) and **66 misaligned cells across all 10 marker-guide
tables went to 0**. New permanent check: `scripts/verify_table_alignment.mjs` renders every
guide at Letter width in print media and measures real text boxes — 21 tables, 292 cells across
20 pages. Two assertions per cell: the cell's text centre inside its header's column bounds, and
the cell's text sharing an anchor edge (left / right / centre) with its header's text. Proved by
reverting the CSS: 66 failures, exit 1.

**Print headers (item 20).** Print-only override appended to 15 guides and 5 catalogs; the
on-screen cover is untouched, and `scripts/verify_print_header.mjs` reports the print and screen
heights side by side so a regression that shrank the web page instead would be visible. The
printed masthead went from **52.8–87.7 mm to 24.2–36.2 mm**, 28.6–51.5 mm reclaimed per guide,
capped at 40 mm.

**Page shape (items 2, 3, 21).** Burial Vault Guide 12 → 10 pages: all seven urn vaults now on
one page (4 print columns instead of 3, 4:3 card images), and "Complete Pricing at a Glance" on
one. The Service Fees section was removed from the vault guide at his instruction — presentation
only; the $685 / $575 setting fees remain live in the tool, which was not touched. Direct
Cremation 4 → 2 pages: page 1 the quote and the explanation, page 2 the container. Pinned by
`scripts/verify_guide_pages.mjs` (built-PDF page counts via pdf-lib plus print-layout geometry).

**Cremation container photos (item 12) — 11 of 22 were the wrong product.** `cremation-images/`
held a 298 px copy of the catalog photos with the item numbers shuffled: 242414↔279183 and
279179↔177129 were straight swaps, plus seven more. Verified perceptually — each file scored
0.4–0.8 mean absolute difference against a *different* catalog item and 16–30 against the one it
was named for. All 22 references in `cremation-guide.html` and `direct-cremation.html` now point
at `casket-images/*` / `urn-images/*`, which are keyed by item number and covered by
`verify_catalogs.mjs`. Cremation Guide PDF: 56 of 56 product photos embedded, no lazy-load
blanks. **`cremation-images/` is now referenced by nothing — do not source a page from it.**

**Catalog facets (items 4, 13).** `wood-caskets` and `all-caskets` gained a **Cremation** facet
("Cremated in full", 18/18 matched); `urns-guide` gained **Placement** (Ground burial 8/8,
Scattering 10/10). Membership is read out of `cremation-guide.html` §5 / §7 / §9 **by item
number**, taken from each card's image filename — no fuzzy name matching, nothing unmatched.
`cremation-containers-rental-caskets.html` gained a third section carrying the same 18 caskets,
11 → 29 products, and its builder now reads that list out of the cremation guide at build time so
the two cannot drift.

**`build_cremation_rental.py` was stale, and a rebuild silently regressed the page.** It never
emitted the per-card compare toggle (added to the catalogs after the builder was written), and it
reverted the compare tray's labels to "Compare Urns" and its comparison rows to the urn set. All
three are produced by the builder now, plus a build-time assertion that every product has exactly
five details — the positional spec rows mislabel silently otherwise.

**Content corrections** (his words; prose only). *Veterans guide* — a placement-speed row
replaces distance-from-Seattle; "we", not "I"; two sets of paperwork completed in one sitting;
even-handed about Tahoma; Tahoma's headstone is free including its setting; the
VA-medallion-on-granite passage removed; pre-planning and payment plans mentioned. *Who decides*
— the medical certifier's signature promoted over the medical examiner; "the right to decide
comes with the bill" removed; the urn is needed before **release**, not before cremation; and the
note that we usually only do this paperwork for families who have arranged with us.
*Urn placement* — rewritten: an urn may go in a standard grave space anywhere in the cemetery (up
to three, with extra cost for the second and third); the sections built for urn burial are the
**Lake Urn Garden**, one urn per space, **not** section 18; and ground placement needs an urn
vault *or* a burial-rated marble urn. *Vital worksheet* gained a discreet "Sex at birth"
sub-field. *Pre-planning* now says plainly that filing wishes costs nothing and prepaying is
optional.

**Two live price disagreements, escalated and NOT changed** — see
`tests/test-marker-guide-prices.mjs`, which reconciles 14 of 18 marker price cells exactly and
records these four as named exceptions:

1. **32″ × 20″ G1 Tariffed.** The vendor price book cell reads **32610**. On the other 13 rows of
   that sheet Tariffed is Non-Tariffed × 1.20, and 2175 × 1.20 = **2610** exactly. The guide
   prints $4,146.62, which is the typo divided by ten. Three different numbers; needs a ruling.
2. **28″ × 34″, all colour groups.** `index.html` carries the 32 × 20 prices verbatim on the
   28 × 34 row. The price book and the guide agree against it, so **the tool under-quotes a
   28 × 34 marker**. Fixing that means editing `index.html`, which this track could not touch.

**`outside-marker-rules.html` finally has a PDF** (item 11): it was simply never registered in
`build_guide_pdfs.mjs`. Registered, built (4 pages), and linked from `guides.html`.

---

### 2026-07-28 — Terramation guide added (sprint-06 Track G)

New family guide `terramation-guide.html`, written from BW's own on-hand materials rather
than uploading them: the Terramation Description sheet, the 12-page BW/Return Home family
booklet and the Return Home partner training guide, all of which live in gitignored
`reference-docs/internal/` and stay there. Structure and CSS are the `scattering-guide.html`
house pattern (doc-sheet / cover / contents / `.section-wrap` / `.sidebar` / `.doc-footer`)
plus the `.faq` `<details>` component from `who-decides-guide.html`. Eight sections: what it
is, the process, the laying-in ceremony, receiving the soil, where the soil may go, cost,
practical matters, FAQ. Card added to `guides.html` under **Burial & Cremation** (pill 3 → 4).

**Photos: `terramation-images/`, seven JPEGs, 794 KB total.** The booklet has no separately
embedded photographs — every page is one flattened 1650×2550 image — so the usable
photographs were located by bounding-box detection against each page's flat background and
cropped out of the 300 dpi page bitmaps, then inset 22 px to drop the source cards' rounded
corners. The laying-in vessel is a **two-page spread**, reassembled from page 2's right
column and page 3's left column (both y 438–2111, seam invisible). Resized to 1200 px wide
for full-width figures, 1000 for the burlap bags, 720 for the tall vessel, 382 for the
organics trio; JPEG q82 progressive. The "Anatomy of a Wisp" garment photo was **rejected** —
its dotted callout leaders run into the garment and no crop removes them without clipping it;
the Wisp is described in prose instead.

**Pricing is the two GPL figures and nothing else** — Terramation $7,795.00 and Laying in
Ceremony $895.00, with the GPL's own inclusion sentences reproduced verbatim, re-verified
against `pdf-assets/General Price List.pdf` page index 12 with PyMuPDF. No other dollar
amount appears anywhere on the page, deliberately: the guide names the categories that are
priced separately (cemetery property, placement, marker, death certificates, shipping) and
sends the family to a written quote.

**What was deliberately left out**, because a family guide is not a sales document and a
wrong sentence here is one a counselor has to walk back in a living room:

- Everything from the partner training guide's Section 5 — the "Terramation Affinity Test",
  the prospect archetypes, the scripted opening question, all five quizzes. Its *facts* were
  used; none of its sales apparatus was.
- The internal "roughly 60% of families take the full amount" figure.
- Return Home's own published $5,950 direct price. Real, but it measures a different thing
  than BW's $7,795 and printing them together shows a markup with no explanation.
- "Burns no green-house gasses" (terramation is aerobic decomposition — it produces CO₂ by
  definition) and the 87% / 0.84–1.4 t CO₂ figures (provider-commissioned LCA, not confirmed
  peer-reviewed). Replaced with a directional claim the page can defend.
- "First place in the world" → **"the first state in the United States"**, which is verified
  against the Legislature's own SB 5001 page. The booklet's 2017/2018 chronology is wrong and
  was replaced with signed May 2019, effective May 1, 2020.
- The "Funeral Home of the Year / Best of the Best" award (no awarding body or year nameable)
  and "fastest-growing new disposition option in America" (no source).
- The eligibility **list**, including the 500 lb limit no independent source corroborates and
  which omits active TB. Replaced with "a few situations rule it out, we confirm with Return
  Home before anything is arranged."
- The 10 lb medium burlap bag — the booklet says 10, the training guide says 5. The page
  prints only the numbers every source agrees on (≈20 lb large, ≈2 lb small, mini = a large
  handful, 10–15 bags, ~1 cubic yard).
- Soos Creek as a place to sit near the Woodland — single-sourced to the internal doc.
- Religious perspectives, entirely, per Martice's ruling of 2026-07-28.

**Three operator rulings are baked in** (2026-07-28): soil weight prints as **~250 lb** (the
description sheet's 500 lb is superseded and does not appear); terramated remains **can be
placed at WMP in a standard-size plot**, with the family sent to a family service director for
specifics and no gardens/fees/container rules printed; religious perspectives omitted.

**The Woodland is stated as not open for visits.** Return Home's public page calls it a
peaceful resting place and never mentions this; a family that chooses Woodland donation
believing they can visit has been misled about the only thing that matters to them.

Registered in `scripts/build_guide_pdfs.mjs` (→ `pdf-assets/Terramation Guide.pdf`, **9 pages,
795 KB**) and added to `scripts/verify_print_header.mjs` so the 40 mm cap covers it — it
measures **31.3 mm print / 104.9 mm screen**. Verified by looking: all 9 PDF pages rendered
and read, Letter 612×792 with navy to the paper edge, contact footer present, all FAQ answers
printed open, zero U+00BA ligature corruption, all 7 photos embedded and none blank. Page and
card also checked in the browser at 1280 px and 390 px. `verify_guides_page.mjs` green,
26 cards; `npm run check` 8 blocks 0 errors; `npm test` 1300/0 across 26 suites.

---

**MVC New Glass Front Niche Map — 3D rebuild (sprint-06, Track M3).**
`MAPS/MVC_NewGlassFront_NicheMap_1.html` now renders a CSS-3D model of the columbarium island
(orbit, clamped zoom, face-on wall buttons, per-niche detail card) at the same URL;
`guides.html`'s link is unchanged. Printing still yields the four flat per-wall grids, one page
each, and now needs no JavaScript — they are static HTML. The page is generated by
`scripts/build_mvc_map.mjs` from `scripts/mvc-niche-data.mjs`; run
`node scripts/verify_mvc_map.mjs` after any change. Prices/refs/rights are unchanged from the
June 2026 verification (145 openings, 48/51/23/23, $1,870,000). Physical dimensions now come
from Matthews Gibraltar drawing K25-377 (local-only in `reference-docs/internal/`; copyrighted
— never commit or reproduce its imagery) and match its per-unit tables exactly; 30 dimension
strings corrected on the operator's 2026-07-28 approval. Brand tokens unchanged (navy
`#1a2744`, gold `#c8a96e`, Cormorant Garamond + Jost).

---

**Medicaid guides linked from guides.html (2026-07-29).**
The two Medicaid spend-down guides (`medicaid-family-guide.html`,
`medicaid-professional-reference.html`, pushed 2026-07-27 in `8da2240`) were live but
unlinked — nothing on the site pointed at them. Added both as cards in guides.html's
**Getting Started** category (now 7 cards) with their `pdf-assets/` downloads. Search
keywords deliberately include "medicare" — that's the word people reach for.

---

**Print-This-Product sheet fixed on all 7 catalog pages (2026-07-29).**
The single-product print sheet (metal/wood/all caskets, cremation containers, urns,
keepsake urns, vaults) printed the product image tiny and left-pinned — smaller than the
product-name font. Root cause: the show-the-sheet rule
`body.modal-printing #printSheet *{display:block!important}` contains an ID, so it
out-ranked every component layout rule (`.ps-photo-wrap{display:flex!important}` etc.),
un-centering the photo and stacking the masthead/specs/footer tall. Fix: hide everything
*except* the sheet (`body.modal-printing > :not(#printSheet){display:none!important}`)
instead of force-reblocking its contents, and let the image fill its box
(`width/height:100%` + `object-fit:contain` — max-width/max-height never scale UP).
Casket now prints ~62% larger and centered. Verified by Playwright print-to-PDF →
PyMuPDF → look at it, all 7 pages. **Harness scar:** `page.pdf()` fires `afterprint`,
which the pages use to remove `modal-printing` — block that in the proof script or the
sheet vanishes mid-render. Also: fixed-position sheets clip to the *screen viewport*
height in headless PDFs — match the Playwright viewport to the paper size (816×1056)
before judging a "clipped" print; real print dialogs re-lay out and are unaffected.

### 2026-07-29 — Family guide PDFs condensed to a 4-page leave-behind (sprint-07 Track G)
Branch `s07/guide-pdf-condense`. Operator decision: the downloadable guides were prints
of the whole web page — up to 20 pages — and they are emailed and printed **for
families**. Every family guide whose PDF exceeded 4 pages now has a compact print layout
capped at 4. Product catalogs are explicitly out of scope; a catalog is as long as its
catalog.

| Guide | before | after | | Guide | before | after |
|---|---|---|---|---|---|---|
| Granite Marker Guide | 20 | **4** | | Medicaid and Planning Ahead | 8 | **3** |
| Cremation Guide | 14 | **4** | | Medicaid Professional Reference | 8 | **3** |
| Veterans Guide | 12 | **4** | | Cremation or Burial | 8 | **3** |
| Who Decides | 11 | **4** | | Urn Placement Options | 5 | **2** |
| Burial Vault Guide | 10 | **4** | | Scattering Garden Pricing | 5 | **1** |
| Terramation Guide | 9 | **3** | | Burial Guide | 5 | **3** |
| Cemetery Property Guide | 9 | **3** | | | | |

**How, and the conventions to keep.** Each guide gained ONE new `@media print` block at
the end of its `<style>`, fenced by `/* === PRINT CONDENSE (sprint-07 Track G) === */`
… `/* === END PRINT CONDENSE === */`. Screen CSS was not touched: before/after full-page
screenshots of all thirteen at 1280px diffed to **0 differing pixels**.

- **The big lever is one document-wide two-column flow**, not a multicol per section:
  `.doc-sheet{column-count:2}` with only the cover, the wide comparison tables and the
  footer at `column-span:all`. A per-section multicol has to balance its own columns, and
  eight ragged column bottoms cost about a page on their own.
- **`column-span:all` is expensive.** Every spanning element forces the columns above it
  to balance and end early. On the marker and cremation guides, letting the price tables
  and product grids ride *inside* a column was worth a page each.
- Print type is 8pt/1.32 with the existing navy `#3d5a7a` / orange `#c8540a` chrome, the
  fleur footer logo and the ≤40 mm masthead all unchanged.
- **Nothing priced was removed.** Measured, not eyeballed: every `$n,nnn` string and every
  RCW citation extracted from each OLD PDF must appear in the new one — 301 price tokens
  and 29 citations across the set, **0 lost**. Where art had to go (the marker guide's
  five true-size portrait templates, pinned to 8in × 10in and costing a page each; the
  terramation process photography), the prices in their legends stayed and now read as a
  compact list.
- `scripts/verify_guide_pages.mjs` now asserts the 4-page cap on the built PDFs
  (`CAPPED_GUIDES`), so a future edit that re-inflates a guide fails the gate.

**Two Chromium print scars worth remembering.** (1) A multi-column container preceded by
block content starts on a *fresh page* — `medicaid-professional-reference.html` has an
audience bar outside `.doc-sheet`, and page 1 came out holding nothing but that bar until
`.doc-sheet{break-before:avoid}`. (2) Grid rows fragment across pages unpredictably; on
`vault-guide.html` a 4-column product grid stranded half a page, and making each
`.products-wrap` atomic (`break-inside:avoid`) at 5 columns packed it properly.

---

### 2026-07-29 — Granite Niches family guide (sprint-08 Track P)
Branch `s08/roac-guide`. New `granite-niches-guide.html` covers **all three of WMP's
granite-front niche locations in one place** — Rock of Ages Columbarium, the Garden of
Meditation wall, and the brand-new Terrace Garden Memorial Path (the TGN bank plus the nine
other placements along the path). It is the counterpart of the glass-front material: a short
paragraph in Section 1 says the glass-front locations exist and links their maps rather than
duplicating them. PDF `pdf-assets/Granite Niches Guide.pdf`, **2 pages, 149 KB**. Card in
guides.html → **Getting Started** (now 8), beside the Cemetery Property Guide.

**No figure on the page was typed from memory.** `scripts/verify_granite_niche_ranges.mjs`
recomputes every printed range and every fee from `scripts/roac-niche-data.mjs`,
`scripts/gomn-niche-data.mjs` and `scripts/tgmp-data.mjs` and compares them string for
string; the page tags each one (`data-range`, `data-fee`, `data-rights`) so the check is an
equality, not a regex hunt. Current values: ROAC **$7,995–$17,595** (304 of 350 available),
GOMN **$4,995–$8,995** (37 sellable), TGN **$12,000–$16,000** (40 niches), other Terrace
Garden placements **$8,000–$52,000 with 1–4 rights**. A range moves as spaces sell — rerun
the script rather than editing the number.

**The Terrace Garden carries no fees, and the check enforces that.** Its pricing sheet prints
a sales price and a rights count and nothing else, so the guide shows no E.C.F., no O&C, no
recording and no inscription for it. The verifier fails on any `data-fee="tgmp.*"` *and* on
any MVC/ROAC amount ($875 / $235 / $660 / 10.4%) appearing inside the Terrace Garden section
— that exact borrowing is the bug the TGMP map track had to undo.

**Photographs: six ship, and the Garden of Meditation ships none.** `granite-niche-images/`
holds three Rock of Ages and three Terrace Garden photos, resized to ≤1400 px and 116–305 KB.
Every one was chosen or cropped so no plate, ground marker or portrait is legible: two ROAC
frames were rejected outright for readable ground markers, one for a readable plate, and the
Terrace Garden crops all cut the mausoleum wall out of frame. **All three Garden of Meditation
photographs show readable surnames across the whole wall and cannot be cropped clear**, which
is what `gomn-niche-data.mjs` already recorded; the guide therefore says in print why no
picture of that wall appears rather than leaving a silent gap. Photography is `display:none`
in print, so the built PDF embeds **zero raster images** — confirmed with PyMuPDF, not assumed.

**Two print-layout scars.** (1) `overflow:hidden` on a table clips its `<caption>`, which
lives outside the table box — it ate the first character of both fee-table captions in the
two-column print flow; round the edge cells instead. (2) `.prose .footnote` (0,2,0) out-ranks
the condense block's `.prose p` (0,1,1), so screen's 13px survived into print and the
footnotes set *larger* than the body copy. Both are worth checking on any future condense.

Gates: `verify_granite_niche_ranges.mjs` all green; `verify_guide_pages.mjs` green including
the new ≤2 cap; `verify_print_header.mjs` 23 pages, 0 over cap (this one 24.6 mm print /
104.9 mm screen); `verify_guides_page.mjs` ALL OK, 33 cards; `npm run check` 8 blocks 0 errors.

---

### 2026-07-29 — Granite Niches guide: Terrace fees restored, GOMN photographed (sprint-08 Track P2)
Branch `s08/roac-guide`, fast-forwarded onto `main` first — Track P was already merged, and
`main` carried the `FEES`/`FEE_SOURCE` exports in `scripts/tgmp-data.mjs` that this work
reconciles against. Two operator rulings, both reversing something the entry above records
as settled. PDF rebuilt: **still 2 pages, 150 KB**.

**1. The Terrace Garden does have a fee schedule after all.** The ruling is "MVC schedule
applies" to the whole Terrace Garden Memorial Path. The section now carries the same
*Charges in addition to the price* table as Rock of Ages and the Garden of Meditation —
O&C **$875**, recording **$235**, inscription **$660**, E.C.F. **10%**, sales tax **10.4%**
*on the inscription charge only* — and the at-a-glance row prints the same list instead of
"None printed on the price sheet".

**Borrowed numbers need borrowed-number provenance, and the gate now enforces that too.**
These fees are not printed on the Terrace Garden sheet; they are the Mountain View
Columbarium June-2026 schedule applied by operator ruling. So the page says so in as many
words, and `verify_granite_niche_ranges.mjs` asserts the page repeats
`TGMP.FEE_SOURCE.schedule` and `.confirmedOn` **verbatim** and states that the sheet prints
none. The two old "fee abstinence" assertions are gone, replaced by: every non-`QTY_MAX` key
of `tgmp-data`'s `FEES` is printed in the Terrace section and equal to the module, and no fee
is tagged that the module has no key for. All three failure modes were negative-tested
(wrong amount, missing row, altered provenance string) rather than assumed to bite.

**2. Legible names in property photos are fine to publish**, so the Garden of Meditation is
no longer the one section without a picture. `granite-niche-images/gomn-wall.jpg`
(1400×546, 154 KB) is the overcast front elevation, cropped to drop the neighbouring wall and
most of the road. It was picked over the two sunlit frames on merit: they are backlit and
flare-hazed, the wall reads as a dark mass and the right wing is lost in shrubs, whereas the
flat light shows exactly what the prose claims — low wings stepping up to a taller centre
section, bronze plates and vase holders throughout. The paragraph explaining the absence is
deleted. No other photo changed: none of Track P's six was cropped to hide a name (Rock of
Ages and the Terrace Garden are uninscribed), so there was nothing to un-crop.

**The 2-page cap was never at risk, for a reason worth writing down:** the condense block
sets `.figure,.figure-pair{display:none!important}` in print, so *adding a photograph cannot
cost a printed page*. What moved the print flow here was text — a five-row table in, a
two-paragraph sidebar and a footnote out. Both PDF pages were rendered and looked at.

Gates: `verify_granite_niche_ranges.mjs` all green (now 15 tagged fees + 5 Terrace-scoped
+ provenance); `verify_guide_pages.mjs` green, Granite Niches 2 pages against its cap of 2;
`verify_guides_page.mjs` ALL OK, 33 cards; `verify_print_header.mjs` 23 pages, 0 over cap;
`npm run check` 8 blocks, 0 errors.
### 2026-07-29 — Glass-Front Niches infographic (sprint-08 Track Q)
Branch `s08/glass-infographic`. New `glass-front-niches-guide.html` is the counterpart to
Track P's granite guide and covers **all four glass-front locations**: the Eternal Light
Columbarium, the new Mountain View island, and the Radiance and Serenity walls in the
Chapel of Memories. Each guide links the other. PDF `pdf-assets/Glass-Front Niche
Guide.pdf`, **exactly 4 pages, 572 KB**. Card in guides.html → **Getting Started** (now 9),
beside the Granite Niches card.

**Four pages is a requirement, not an outcome.** The operator asked for exactly four
printed pages. At the granite guide's condense settings the content came to three pages
plus a lone-footer fourth, so the print type scale here is deliberately **larger** (body
9 pt vs the granite guide's 8 pt, tables 8.5 pt, photographs 2.3–2.7 in tall) and the
photography **prints** instead of being `display:none`. `verify_guide_pages.mjs` asserts
`== 4` in `PDF_PAGES`, not just the ≤4 family cap: shrink the condense and it fails.

**Every figure is computed.** `scripts/verify_glass_niche_ranges.mjs` mirrors Track P's
verifier and reconciles ranges, fees, availability counts, the rights band and both size
tables against `ecl-niche-data.mjs`, `mvc-niche-data.mjs` and the RAD/SER data in
`com-crypt-data.mjs`. Current values: ECL **$10,995–$82,500** (28 of 85 available), MVC
**$7,000–$48,000** (145 openings, 2–4 rights), Radiance **$5,495–$12,095** (17 of 74),
Serenity **$2,195–$16,495** (10 of 48). The MVC range is the **145-opening island only** —
the Terrace Garden left that module this sprint.

**Fees are never carried across, and the check enforces it.** These four locations have
three different fee boxes (ECL $835/$225 + optional scroll $785 and vase $370; MVC
$875/$235/$660 + 10.4 % tax; RAD/SER $835/$225). The verifier fails if an MVC-only amount
appears in the ECL or Chapel of Memories section, if the ECL vase escapes its section, or
if the **Chapel of Memories CRYPT vase ($415)** appears anywhere on a niche page.

**Photographs: seven, `glass-niche-images/` (six new) plus one reused granite frame.**
All ≤1400 px, 173–296 KB, re-encoded so no EXIF/GPS travels with them. Per the operator's
2026-07-29 ruling, legible names and dates on memorial plates are fine to publish; frames
with a **living person** in them are not, which is why the sharpest ECL elevation was
dropped (the photographer is reflected in the glass, face recognisable) and a second was
cropped to its lower bank to lose a fainter reflection. The glass-vs-granite pair reuses
Track P's `granite-niche-images/tgn-niche-bank.jpg` — at thumbnail size a blank granite
bank reads as "granite front" and a close-up of polished stone does not.

**Radiance vs Serenity was identified by column count**, not by filename: Radiance is 8
spaces across and Serenity 6, and the double-height Family openings visible mid-wall
confirm the Radiance frame. Worth re-checking with the operator.

Gates: `verify_glass_niche_ranges.mjs` all green; `verify_guide_pages.mjs` all green
(Glass-Front 4 pages, exact); `verify_print_header.mjs` 24 pages, 0 over cap (this one
24.6 mm print / 104.9 mm screen); `verify_guides_page.mjs` ALL OK, 34 cards; `npm run
check` 8 blocks 0 errors.

---

### 2026-07-29 — Urn Gardens one-page infographic (sprint-08 Track U)
Branch `s08/urn-gardens`. New `urn-gardens-guide.html` covers the **Lake Urn Garden** and
the **Rose Urn Garden**, built from the operator's own slide
(`Urn Garden 1 Page Infographic Use Photos.png`). PDF
`pdf-assets/Urn Gardens at Washington Memorial Park.pdf`, **exactly 1 page, 724 KB**.
Card in guides.html → **Getting Started** (now 10), after Track Q's.

**The map-repo price exception was exercised and came back empty — write that down rather
than repeat it.** Track U was authorised to read price aggregates out of the gitignored
`wmp-cemetery-map/` because `data/prices.json` carries no urn-garden prices. It was read:
the ONLY two files under `wmp-cemetery-map/data/` with a `price` field are
`garden19/columbarium.json` and `mausolea/MVCN.json` — Rock of Ages and the Mountain View
island. Neither garden is priced there, so **no map data crossed into this repo at all**.
The figures instead come from sources already public here: `index.html`'s own `qGarden`
option `lake_urn|5495|825` for the space and its endowment care, its `qBronze` options for
the five urn-garden memorials, and `data/prices.json` for the O&C and recording fees.
`scripts/verify_urn_garden_ranges.mjs` reconciles all of it, and its **map probe re-checks
the map repo at gate time and FAILS if urn-garden prices ever appear there** — at that
point the page would have a better source than the one it uses. The probe skips with an
explicit NOTE when the folder is absent, which it is in every worktree and fresh clone.

**The Rose Urn Garden has no published price anywhere, and the gate enforces the silence.**
Not in `data/prices.json`, not in the map repo, not in `index.html`, not in `MAPS/` or
`reference-docs/`. So the page prints *"Ask us today's price"* and the verifier **fails if
anybody types a number into it**. Escalated to the operator rather than guessed.

**Rights: the slide and `index.html` disagree, and the slide is newer.** The operator's
slide says *"1 OR 2 Rights Per Space"*; `index.html`'s `SECTION_SHAPES` records the Lake
Urn Garden as `capacity: 1` ("holds ONE urn", Martice 2026-07-27). The page follows the
slide, `index.html` was **not** touched (scope discipline), and the verifier pins the
string verbatim so the disagreement surfaces if either side moves. **Operator question.**

**Three print-layout scars, all measured rather than guessed.** (1) `break-inside:avoid`
on the charge table forced all ten rows into one column, 375 px tall, and that alone cost
a second sheet; letting it break across the two columns halved it, and Chrome repeats the
`<thead>` on the continuation. (2) `break-after:avoid` on a heading is **not** honoured in
a Chrome multicol flow — Section 3's heading stranded itself at the foot of column one
with its cards at the head of column two; wrapping heading+cards in one `break-inside:avoid`
block fixed it. (3) Chrome **balances** columns, so trimming one column's content buys you
only about half of it back — the reliable levers were the full-width bands and the
photograph heights. Final print height 1031 px of a 1056 px page: 25 px of headroom.

**Photographs: three, `urn-garden-images/`, all cut from the one slide** (595×661, 591×661,
1220×656; 150–275 KB), re-encoded so no EXIF/GPS travels with them. Per the operator's
2026-07-29 ruling, legible names on memorial plaques are fine to publish; no frame contains
a recognisable face. Two of the three are **portrait**, which mattered twice: uncapped they
made the screen page a five-screen scroll, and a centred crop of the marker-row frame kept
the trees and threw away the memorials its own caption points at. Both are fixed with
height caps plus per-filename `object-position` overrides that apply on screen **and** in
print.

Gates: `verify_urn_garden_ranges.mjs` all green, and all five of its failure modes
(wrong space price, wrong fee, stale range, a price typed into the Rose Urn Garden, an
altered rights band) were negative-tested rather than assumed to bite;
`verify_guide_pages.mjs` all green with Urn Gardens at 1 page, exact;
`verify_guides_page.mjs` ALL OK, 35 cards; `verify_print_header.mjs` 25 pages, 0 over cap
(this one 23.4 mm print / 76.8 mm screen); `npm run check` 8 blocks, 0 errors. The built
page was rendered and looked at.

---

### 2026-07-31 — Compare view: the photos now carry the sheet (all six catalogs)

Operator, with a screenshot of the Cremation & Rental "Side-by-Side Comparison" print
view: *"Side by side comparison casket photos needs to be much larger. look how much
empty space is being left on this page. how is a family going to be able to decide on a
casket like this?"* Three caskets across at a fixed **110 px** thumbnail, the table done
by mid-page, and the **bottom 40% of the sheet blank** — measured, not eyeballed: the
advisor footer sat at y=636 of a 1056 px Letter page.

**Six pages, not five.** The track brief named `all-caskets`, `wood-caskets`,
`metal-caskets`, `cremation-containers-rental-caskets` and `keepsake-urns-guide`.
**`urns-guide.html` carries the identical block too** — the compare CSS block is
byte-identical across all six (same md5, 5,535 bytes) — so it was fixed with them;
leaving it behind would have made the one page a family compares urns on the odd one out.

**Generated vs hand-edited — investigated, not assumed.** The compare markup lives **only
in the emitted pages**; no build script mentions `cmp-` or `compare-` at all. But the
pages are still the layer that survives a rebuild: `build_catalogs.py`,
`build_sectioned_catalogs.py` and `build_metal_caskets.py` each *read the live page,
regex-patch the product cards, and write it back*, so anything they do not target is
preserved. Verified by actually running `build_all_caskets.py` after the change — the
rebuilt page came back **byte-identical**, cmp block and the new `cmp-cols-` classes
intact. The hazard worth writing down: `build_all_caskets.py` templates from
**`wood-caskets.html`** and `build_cremation_rental.py` from **`urns-guide.html`**, so a
compare change applied to only *some* pages would later be silently overwritten on those
two by a rebuild. All six were changed together, which is what makes it safe here.

**What changed** (the identical 49-line diff in each of the six):

- `.cmp-col-img` is no longer a fixed 110 px square — `width:100%` with a per-count cap
  (`.cmp-cols-2` 334 px · `.cmp-cols-3` 220 px · `.cmp-cols-4` 163 px). Rendered:
  **110 → 334 px at 2 items (3.0x), 218 px at 3 (2.0x), 161 px at 4 (1.5x)** — 4 items
  shrinks back down gracefully rather than overflowing.
- The item count reaches CSS as a class on the table (`cmp-cols-N`, set in
  `renderSpecsTable`), because CSS cannot count siblings across a `display:contents`
  grid. The one call renders both the screen and the print table, so the two cannot drift.
- Width is the binding dimension, so width was bought back: print table margin `0 36px` →
  `0 16px`, print label column `100px` → `88px`, header-cell padding `12px` → `10px 6px`.
- The sheet fills the page: `.cmp-table` gets `flex:1;align-content:stretch` in specs mode
  and `.cmp-footer` gets `margin-top:auto`. **Footer bottom moved 636 → 1056 px** at every
  item count, with `scrollHeight - clientHeight = 0`. That zero matters: the sheet is
  `position:fixed;height:100%`, so overflow is *clipped, not paginated* — a row pushed off
  the page would simply vanish, silently.
- Print type scales with the room: label 8.5 → 9.5 px, value 11 → 12.5 px at 2–3 items,
  column name 13 → 17/15 px. At 4 items everything keeps its original size.
- **Screen overlay:** per-count caps 320 → 460 px (2 items) / 400 px (3), plus
  `max-height:42vh` so a photo can never push the table off a short screen, and cell
  padding 12 → 9 px to pay for it. Rendered 320 → **378 px** at 1440x900, with the
  compare body's overflow unchanged (a pre-existing 21 px on the 8-row casket pages,
  23 px after; the shorter urn/keepsake/cremation tables now fit where they did not).
  `object-fit` went `cover` → **`contain`**: every catalog photo is square today so the
  two render identically, but `cover` would silently crop a non-square photo, and a crop
  that clips the end of a casket is exactly what must not happen on a comparison sheet.

**Why 110 px looked even worse than 110 px sounds:** the source files are square, with a
wide, short casket floating in white space, so the *rendered casket* was only about half
the box height. Width is the only real lever — which is why the margins and the label
column were worth the 30 px they gave back.

**No `build_catalog_pdfs.mjs` rerun** — proven this time rather than argued. All six pages
were rendered under emulated print media with no compare sheet active, HEAD vs working
tree: **page 1 byte-identical on all six**, with `#compareSheet`, `#compareOverlay` and
`#compareTray` all computing `display:none`. The multi-page catalog PDFs cannot see this
change.

Verified: `verify_catalogs.mjs` ALL PAGES OK · `verify_guides_page.mjs` ALL OK ·
`verify_print_header.mjs` 25 pages, 0 over the 40 mm cap · `verify_table_alignment.mjs`
21 tables / 292 cells, 0 failed · `npm run check` 8 blocks, 0 errors · `npm test` 1465
passed, 0 failed across 29 suites. 28 Playwright renders (2/3/4 caskets, 2 and 4 urns and
keepsakes, both tabs, screen and print) were **looked at**, not merely measured — the
complaint was visual, so the evidence had to be.

### 2026-08-01 — Chapel of Memory: photoreal walkthrough (gaussian splat)
Sprint-10 Track Y. New surface: `MAPS/COM_Walkthrough.html` + `MAPS/COM_Walkthrough.splat`,
built from Martice's own 2:08 phone walk-through of the building
(`20260729_124129.mp4`, 1080x1920 after rotation, HEVC, 30 fps).

**Pipeline, all local, all reproducible.** 386 frames at 3 fps → Laplacian-variance blur
score → 340 kept (drop below the 15th percentile, never more than two in a row, so the
trajectory stays continuous) → COLMAP 4.1.1 structure-from-motion → Brush 0.3.0 gaussian
splat training on the 3090 → `scripts/build_com_splat.mjs` → a 32-byte-per-splat `.splat`
→ `scripts/build_com_walkthrough.mjs` inlines the viewer and writes the page.

**Sequential matching is what fragments an indoor walk; exhaustive matching is what fixes
it.** The first SfM pass used `sequential_matcher` with overlap 20 and quadratic overlap —
the obvious choice for a continuous walk — and produced **four disconnected models of
14 / 112 / 85 / 65 images**, i.e. four buildings that share no coordinate frame. Re-running
`exhaustive_matcher` over the *same* extracted features (the database is reusable; only the
matching is redone, about 90 s on the 3090) closed the loops and produced **one model of
279 of 340 images**, spanning frame 1 to frame 375 — effectively the whole walk. The lesson
is not "always exhaustive"; it is that a corridor building revisits the same walls from
opposite directions, and only a matcher that compares non-adjacent frames can notice.

**The floaters are big, not faint.** An indoor reconstruction hangs translucent grey veils
in front of the camera. They survive an importance ranking (volume x opacity) because their
volume is enormous: measured on the trained model, the largest gaussian's longest axis was
**388 world units against a p90 of 0.17**. `build_com_splat.mjs` therefore filters on
`--max-scale` before ranking, plus `--min-alpha` for the near-invisible ones that only cost
fill rate. Spherical-harmonic bands 1-3 are dropped entirely — the single biggest size win,
and view-dependent shading is not missed on stone.

**Viewer.** antimatter15/splat (MIT, Kevin Kwok), vendored *unmodified* at
`scripts/vendor/antimatter15-splat.js` with its licence beside it, inlined by the builder
under an assert-or-fail patch list so a future refresh of the vendored file cannot silently
no-op a patch. Two patches are bug fixes worth knowing about:

- Upstream sizes its receive buffer straight from `Content-Length`. A chunked response has
  none, `new Uint8Array(null)` is zero-length, and the first `.set()` throws
  `RangeError: offset is out of bounds` — the page shows a stack trace instead of the
  building. Now grows on demand and trims at the end.
- The error/status overlays had no `pointer-events:none`, so an error banner sitting across
  the middle of the screen swallowed every `mousedown` and froze the view.

The page opens standing where Martice actually stood: the default pose is one of the
reconstruction's own camera matrices, read from `scripts/com-walkthrough-views.json`, which
also drives the verifier's named viewpoints — page and screenshots cannot drift apart.
No external URL appears in the page at all (checked, not asserted): no CDN fonts, no CDN
scripts, nothing but the same-origin asset.

**`scripts/verify_com_walkthrough.mjs` reads real framebuffer pixels**, not the DOM — a
splat page can have perfect markup and draw a black rectangle. It forces
`preserveDrawingBuffer` via an init script and calls `gl.readPixels`. Two traps it now
avoids, both found by it failing honestly first:

- The viewer auto-orbits on load, so "the pixels changed after I dragged" proves nothing.
  The drag test asserts against the live camera matrix the page exposes as
  `window.bwWalkthrough.view`.
- Headless WebGL2 runs on SwiftShader, one to two orders of magnitude slower than a real
  GPU. A first pass waited a fixed 6 s per viewpoint and **two different viewpoints returned
  byte-identical pixel statistics** — it was screenshotting a stale frame and passing. It now
  waits on ten real `requestAnimationFrame` ticks.

**Numbers.** SfM: features 340 images in ~10 s (GPU SIFT, `--max-image-size 1600`),
exhaustive matching ~90 s, mapper ~30 min, one model of 279 images / 1.04 px mean
reprojection error. Training: Brush 0.3.0, 30,000 steps, `--max-splats 1200000`,
`--max-resolution 1600`, **20 min 29 s wall** on the 3090 (12:02:16 → 12:22:45). Export
283 MB `.ply` (1.2 M splats with SH3) → `--max-scale 0.5 --min-alpha 0.02
--max-splats 750000` → **22.89 MB `.splat`, 750,000 splats**, comfortably under the 60 MB
cap. `verify_com_walkthrough.mjs`: PASS, 0 mismatches, four viewpoints all rendering
(lit 99.8–100 %, 237–747 distinct colours), zero page errors.

**What it does not reconstruct.** Quality falls off over the last third of the clip. The
**glass-front niche walls at the very end are unusable** — a brown-and-blue smear, kept as
evidence at `scratch/splat/shots/EVIDENCE-glassfront-fails.png`. Two reasons, both
structural: those frames are at the end of the walk so nothing revisits them from a second
angle, and glass-front niches are reflective, which violates the constant-radiance
assumption every splat trainer makes. The chapel, the stained glass and the marble crypt
banks — the parts a family looks at — are sharp. Fixing the niche walls needs a new capture
that circles back, not more training steps.

**Postshot was the planned trainer and could not be used.** Jawset Postshot 1.1.0 is
installed at `C:\Program Files\Jawset Postshot`; its CLI exists and its `train --export-splat`
would have replaced both COLMAP and Brush in one command. Every invocation printed
`License activation required. Please enter your Jawset login below.` and stopped at an
`Email:` prompt, before and after Martice signed in to the desktop app. No credential is
stored anywhere an agent can find (`HKCU\Software\Jawset\Postshot` holds only `shortcut=1`;
`%LOCALAPPDATA%\Postshot\settings.json` still carries `"warn_free_project": true`). Entering
his credentials is not something an agent may do, so the open-source path shipped instead —
and it is the better outcome for the repo: COLMAP and Brush are free, scriptable and leave a
reproducible command line in this log.

### 2026-08-01 — Garden of Meditation: availability from MIS, not from the sheet (sprint-10 Track G2)
Branch `s10/gomn-update`, committed locally — **not pushed**. Files: `scripts/gomn-niche-data.mjs`,
`scripts/build_gomn_map.mjs`, `scripts/verify_gomn_map.mjs`, `MAPS/GOMN_NicheMap.html`
(regenerated), `granite-niches-guide.html`, `pdf-assets/Granite Niches Guide.pdf`.

The operator supplied an MIS-style availability export for the GOM-1-1 wall. It is now the
**availability** authority; the Jan-30-2025 price sheet remains the **price** authority, and
every surviving figure is unchanged. Treated as the complete available set, so a level absent
from it has sold out.

- **37 available → 18.** Nineteen of the sheet's priced niches are gone, read as sold and
  recorded in the new `SOLD_SINCE_SHEET` export rather than deleted: B ×9 @$4,995 (level B
  sold out), C ×3 @$5,995, D ×1 @$6,995, F ×3 @$7,995 (level F sold out), G ×3 @$8,995.
  Available at list **$241,815 → $120,910**; $120,905 sold.
- **$0 is not a price.** MIS lists B-10 and D-18 available at $0. Per the operator's standing
  Columbarium rule — available only when a price greater than zero is attached — both render
  unavailable ("confirm in MIS") and live in a new `LISTED_NO_PRICE` export so they are
  findable the day he issues figures. The wall stayed two-status; the page names both
  references in prose, without a dollar figure, and the gate asserts `$0` appears nowhere.
- **Unreconciled, flagged not forced:** the export's summary says Level C has 12 available;
  its detail lists 11. The detail is the per-space authority, so 11 ship — the gap is stated
  in the data module, on the page, and asserted by the gate (a later edit that quietly makes
  the two agree turns it red).
- **Tiers 4995 and 7995 removed** with their bands — the gate refuses a colour tier no niche
  carries, and a legend swatch for a price nobody can buy is a promise the wall can't keep.
  Surviving class names unchanged (t1/t2/t4); old values recorded in the module for restore.
- **Ripple:** level B selling out moved the guide's GOMN floor. `granite-niches-guide.html`
  now prints **$5,995–$8,995** in the `data-range="gomn"` band and the at-a-glance row, and
  its "only some of the wall is priced" prose now points at MIS rather than the sheet. PDF
  rebuilt, still 2 pages (TIGHT_CAPS). ROAC and TGN reconciled unchanged — no sibling data moved.
- `verify_gomn_map.mjs` gained a `--sabotage` mode (25 mutations, all exit 1), including a
  $0-listed space rendered with a price, a sold niche resurrected, a "reconciled" summary
  count, and a generator that stops naming where availability came from.

Gates: gate PASS 0 mismatches; `--sabotage` 25/25; `verify_granite_niche_ranges.mjs` all
reconcile; `verify_guide_pages.mjs` + `verify_guides_page.mjs` green; `npm run check`
`index.html: 8 blocks, 0 errors`; `npm test` **1536 passed, 0 failed across 31 suites**
(main's 1538 minus the 2 that need `wmp-cemetery-map/`, absent from a worktree).

---

### 2026-08-03 — A PAGE PER LOCATION, and the end of object-fit in the niche guides (sprint-13 Track A)
Branch `s13/granite-niches-photos`, committed locally — **not pushed**. Files:
`granite-niches-guide.html`, `glass-front-niches-guide.html`, `guide-print.css`,
`scripts/verify_guide_pages.mjs`, `scripts/cut_granite_niche_photos.py`,
`scripts/cut_glass_niche_photos.py`, `granite-niche-images/`, `glass-niche-images/`,
all 20 guide PDFs rebuilt.

**Operator, 2026-08-03:** *"the crops on the granite niches guide cut off a lot of the
photos. This guide can be longer if we can have better quality photos for each section.
maybe a page per columbarium or nich section each."* And, mid-sprint: *"same with glass
front niches as well."*

**1. THE CROPPING WAS THE PRINT CSS, NOT THE IMAGE FILES.** Both guides printed in a
`column-count:2` flow, and both bounded photographs with a FIXED height plus
`object-fit:cover` — granite at `max-height:1.25in`, glass at `height:2.7in`. That pair is
a crop by construction: the box is chosen first and the picture is cut to fit it. On a 4:3
frame in a 3.3in column it keeps a band across the middle and throws the rest away. The
files were only half the story, and re-cutting them alone would have fixed nothing.

**The rule to copy into the next guide:** bound a printed photograph with `max-width` and
`max-height` and leave `width:auto;height:auto`. The picture is then chosen first and the
box follows it. **There is no `object-fit` left in either niche guide.** A frame can be
too small now; it cannot be cut.

**2. One column, one page per location.** Granite prints Rock of Ages, the Garden of
Meditation, the Terrace Garden niches and the Memorial Path as four separate sheets (the
Terrace Garden section SPLIT in two — the niche bank and the path placements are different
products at different prices). Glass prints Eternal Light, the Mountain View island and
the Radiance/Serenity walls as three. In both, the two closing sections ("at a glance" +
"talking it over") share the last sheet rather than taking two nearly-empty ones. Six
printed pages each, against a raised cap of eight.

**3. `TIGHT_CAPS` became `PER_GUIDE_CAPS`, a two-way map.** It only ever held guides that
had to be SHORTER; it now holds any guide whose own requirement differs. Granite Niches
2 -> 8, Glass-Front Niche 3 (an equality, deleted) -> 8. **`GUIDE_MAX_PAGES` is still six
and is now ASSERTED to be six**, so raising the shared cap instead of naming an exception
fails the gate — and a cap naming a PDF that is not in `CAPPED_GUIDES` fails too, because
an exception that is checked against nothing is how an exception rots.

**4. Type size for these two lives in `guide-print.css`, not in the guides.** §7's geometry
compensation flattens the estate to 7.7pt for a six-page budget, the shared sheet is linked
AFTER each guide's own `<style>`, and `.prose p` there has exactly the same specificity as
`.prose p` in a guide — so the guide loses every time. The eight-page pair set their type
from the shared sheet's PER-GUIDE OVERRIDES block, keyed on `<body data-guide="...">`.
That attribute is the mechanism to reuse; nothing else about these guides is special-cased.

**5. Photographs re-cut at native aspect from the operator's own originals.**
`scripts/cut_granite_niche_photos.py` and `scripts/cut_glass_niche_photos.py` record the
source frame, the crop fractions and the reason each frame was chosen **or rejected** —
the rejections are the part that otherwise gets lost. Two shipped files were letterboxes:
`gomn-wall.jpg` was 1400x546 out of a 4:3 photograph (both wings of the wall gone) and
`tgmp-path-placements.jpg` was 1400x420, which cut the bowl off the birdbath it existed to
show. granite-niche-images 2,108 KB / 9 files -> 2,499 KB / 11; glass-niche-images
2,078 KB / 8 -> 1,684 KB / 8.

**Curation rules applied, beyond the standing PII one** (legible memorial names and dates
on our own property photos are fine, operator 2026-07-29):
- **A living person in the frame is a rejection, including in reflection.** The glass-front
  locations are indoor rooms, so half that folder carries a visitor walking through or the
  photographer reflected full-length in the glass. Seven frames went for this.
- **Staff markings are a rejection**: a blue work X taped across a niche front, a blue tape
  label reading "1003-9", a "WATCH YOUR STEP" floor sign.
- **Wrong product is a rejection even when the folder name suggests otherwise.**
  `Cremation Posts\` is a pond-side cremation garden, not the Terrace Garden path's
  blank-shutter posts; `Garden Court and Terrace Garden Maus\` and `Chapel of Memories\`
  are mausoleum CRYPT fronts. A picture of something a family cannot buy, next to the price
  of something else, is worse than no picture.
- **`rad-wall.jpg` / `ser-wall.jpg` were deliberately NOT regenerated.** They are already
  full-frame 3:4 so the complaint does not touch them, and the source folder holds three
  near-identical frames of two walls that look alike — re-cutting means guessing which is
  Radiance. Showing a family the wrong wall beside the right price is the worse error.

**6. Six checks that had been RED on main since 2026-08-02 are fixed.**
`verify_granite_niche_ranges.mjs` requires the GOMN and Terrace Garden sections to carry
their fee schedule's provenance verbatim; the s11 family-register sweep (`a93301f`) removed
the sentences and left the assertions. The gate is standalone, not in `npm test`, so nobody
saw it. The schedule name and confirmation date are back, in family register — neither was
ever internal jargon.

Gates: `verify_guide_pages` ALL page-shape checks passed (both new caps sabotage-proven in
both directions, plus the shared-cap and orphan-cap guards); `verify_photo_first` 13 cards;
`verify_guides_page` ALL OK; `verify_granite_niche_ranges` and `verify_glass_niche_ranges`
reconcile; `verify_urn_garden_ranges` reconciles; `verify_print_header` 25 pages 0 over cap;
`npm run check` `index.html: 8 blocks, 0 errors`; `npm test` 2083/0 across 36 suites in the
worktree (2085 on main — the 2-assertion delta is `test-contact-csv.mjs`'s documented
map-repo cross-check, which cannot run where `wmp-cemetery-map/` is absent).

---

### 2026-08-02 — Covers off, MIS never named, and the PHOTO-FIRST CARD template (sprint-11 Track D)
Branch `s11/guides-photo-first`, committed locally — **not pushed**.

**Three operator rulings of 2026-08-02 drove all of it**, near-verbatim:

- *"I don't like the idea of a cover page and I don't like any of the PDF versions right now."*
- *"Families don't want to be reading paragraphs... they prefer stuff emailed to them to be explained concisely and plainly."*
- *"When it comes to property they would be interested in purchasing, **photos are key**. They want to SEE what they would be buying and then be given a price range of it. They don't want to read how much it is and then not come away with an idea of what it looks like."*
- *"**Never mention the word MIS** on any guide to a family or any live niche maps etc — that information does not need to be disclosed to families."*

**1. The s10 cover is gone from all nineteen guides.** `scripts/build_guide_print_system.mjs`
no longer emits cover markup, and because the block it writes is marked and rewritten in
full on every run, re-running the generator is also what deleted the covers already in the
files. `guide-print.css` lost `@page:first{margin:0}` and the whole `.print-cover` section,
so page 1 is content and carries the same margins and running footer as every other page.
Every guide lost exactly one page. The rest of the s10 system stands: running footer, real
margins, range-only pricing rule. `verify_guide_pages.mjs` now asserts the INVERSE of its
old gate — **no page of any guide PDF is full-bleed** — so a cover cannot come back
unnoticed, and the page budget is counted in TOTAL pages again (cap 6, the only unit the
operator ever stated it in).

The masthead keeps s10's cream plate and its hidden logo. Restoring the logo was tried (a
print-only `content:url("logo-navy.svg")` swap) and reverted: measured, it cost Glass-Front
Niche a 4th page and Urn Gardens a 2nd, and the page already carries the mark in the
kicker, the `@top-right` box and the footer.

**2. MIS is never named on a family-facing surface.** Rendered occurrences before → after:
granite-niches 8→0, glass-front-niches 3→0, GOMN 22→0, ROAC 8→0, MVC 6→0, TGMP 5→0, ECL
4→0. The maps are generated, so every edit is in a data module or a builder. **Wording
only — no inventory, status or price anchor moved.** New `scripts/_no_mis_assert.mjs` is
wired into all five map gates: it strips comments and then looks for the word, so
provenance notes in the source keep it (they are how the next person knows where a price
came from) while nothing rendered can. ECL, ROAC and GOMN each gained a sabotage entry
that puts a rendered "MIS" back; all three exit 1.

**3. THE PHOTO-FIRST CARD — the template the next guides should follow.**

One card is a **photograph**, a name, a one-line kind, **one or two plain sentences**, and
a **price range**. Never a paragraph, never a bullet list of features nobody asked for.

```html
<div class="pf-card">
  <div class="pf-photo"><img src="…" alt="…" loading="lazy"></div>
  <div class="pf-body">
    <h3>Garden of Meditation</h3>
    <div class="pf-kind">Outdoor &middot; granite front</div>
    <p>One or two plain sentences. Nothing a counselor would say in person anyway.</p>
    <div class="pf-price">
      <span class="pf-price-label">Niche price range</span>
      <span class="pf-range" data-range="gomn">$5,995&ndash;$8,995</span>
    </div>
  </div>
</div>
```

Rules, all of them enforced by `scripts/verify_photo_first.mjs`:

- **The screen CSS is injected per guide** inside a `BW:PHOTO-FIRST-CSS` marked block, and
  it must sit **BEFORE** the generated `<link href="guide-print.css">`. Its rules are
  unconditional, so a copy after the print sheet overrides the print sheet's own
  `@media print` rules at equal specificity — that shipped once and the printed price
  ranges stayed clipped mid-number after the fix meant to unclip them.
- **The print CSS lives once in `guide-print.css` §3b**, never per guide. In print the
  price block STACKS (label over range): side by side it fits on screen and does not fit in
  a 3.3in print column, and four of six cards printed `$7,000–$48,00`.
- **The range is computed, never typed.** `data-range="<key>"` / `data-price="<key>"` is
  recomputed from the live data module and compared string-for-string. It also exempts the
  figure from the print pricing rule, which suppresses exact per-item chips but keeps ranges.
- **Where no verified source exists, the card says so** — `pf-ask` renders "Ask us for
  today's figures". Inventing a plausible range is the exact failure the range verifiers
  exist to prevent.
- **Budget: 2 sentences and 240 characters** per description, both asserted.
- Every `<img>` must exist on disk and carry real alt text.

Wave 1: `urn-placement-guide.html` and `cemetery-property-guide.html` rebuilt on the
template (14 cards); `granite-niches-guide.html` had `.figure,.figure-pair{display:none}`
in its print CSS with the comment *"the photography is the screen page's hero art, not the
leave-behind's"* — so the emailed PDF was three walls of prose and a price with no picture
of anything. The figures now print, height-capped, and section 1's prose was cut from six
paragraphs to four so the guide holds its 2-page requirement.
`glass-front-niches-guide.html` and `urn-gardens-guide.html` were audited against the
template and already satisfied it.

Two new photographs at `property-images/` (880x660, q72), cropped from
`D:\Cemetery Photos Misc\`: ground-burial-space and mausoleum-crypt-fronts.
**Lawn crypts get no photo** and are a text line instead: at the surface a lawn crypt looks
like any other lawn space, and the crypt-plaza shot first used for it read as a mausoleum
floor. A mislabelled photograph is worse than none on a page a family buys from.
Legible memorial plate names are fine per the operator's relaxed
photo rule; no living people are in frame. **`Traditional Cemetery Options\` is unusable** —
it is photographs of a printed brochure, and one frame carries a real recipient's mailing
address.

**Ghostscript was making photo-heavy PDFs BIGGER** and `shrink()` kept the result anyway
(its test was "the temp file exists and is over 1 KB"). Cemetery Property went 1,937 KB in
and 2,248 KB out. It now keeps the rewrite only if it is actually smaller.

Gates: `verify_guide_pages.mjs` all page-shape checks passed; `verify_photo_first.mjs`
14 cards; the three range verifiers reconcile; all five map gates PASS 0 mismatches with
`--sabotage` green; `verify_guides_page` ALL OK; `verify_print_header` 25 pages, 0 over cap;
`verify_catalogs` ALL PAGES OK; `npm run check` `index.html: 8 blocks, 0 errors`.

---

### 2026-08-02 — The marker guide splits in two, and the price moves inside the marker (sprint-11 Track B)
Branch `s11/marker-guides`, committed locally — **not pushed**. Files: `markers-guide.html`,
`guides.html`, `scripts/build_guide_pdfs.mjs`, `scripts/verify_guide_pages.mjs`,
`tests/test-marker-guide-prices.mjs`, `pdf-assets/Granite Marker Sizes and Colors.pdf` (new),
`pdf-assets/Marker Photos and Etching.pdf` (new), `pdf-assets/Granite Marker Guide.pdf` (deleted).

**Operator, 2026-08-02, near-verbatim:** *"The granite marker guide still does not look
great... separate the PDF version entirely. One of the marker guides will focus on the marker
sizes and colors while the other focuses just on the photos, diamond etching, and the sizes of
photos."* And: *"I want to very clearly mark the total price of Group 1, Group 2 and Group 1
Non-Tariffed markers. The prices should display directly on the marker scale guide INSIDE the
marker to save room."*

**1. ONE page, TWO PDFs — `?part=`, not a second HTML file.** `markers-guide.html?part=sizes`
and `?part=photos`. A five-line script at the foot of the page copies the parameter onto
`<html data-print-part>`; the guide's own `@media print` block then drops `.part-photos` or
`.part-sizes`. `build_guide_pdfs.mjs` prints the same page twice. **Copying the guide into two
files was the obvious move and is the wrong one**: the eighteen marker prices, the colour
groups and the portrait tables would then exist in two places that nothing forces to agree,
and this repo already has a suite whose whole job is stopping the guide from disagreeing with
the tool. One source page cannot drift from itself.

Consequences worth knowing:
- **With no `?part=` the page is whole**, on screen and in print. That is asserted, because a
  split that could take half the guide off the live site is a worse bug than the layout it fixes.
- `_pdf_manifest.mjs` records FILES, so the builder strips the query before recording. Left in,
  `fs.existsSync('markers-guide.html?part=sizes')` is false, the page silently drops out of the
  job's sources, and **the staleness gate stops watching the guide entirely** while still
  reporting green.
- The manifest is now **26 jobs**, not 25 (19 guides + 6 catalogs + the marker guide's second PDF).

**2. The all-in total lives inside the marker outline.** Each of the six flush sizes now carries
three labelled figures — G1 NT / G1 T / G2 — inside its own to-scale rectangle, and the two
price TABLES stay suppressed in print by the range-only rule. That is the room-saving the
operator asked for: the same eighteen numbers, on the diagram, instead of in a grid beside it.

**ALL-IN means marker + standard engraving + setting/foundation + 10.4% WA sales tax**, i.e.
`(FLUSH_SIZES[row][colour] + FLUSH_SIZES[row][7]) × 1.104`. The stone figure already carries the
standard engraving (the guide's own footnote and the tool's "All-Inclusive Pricing" card both
say so) and index.html's `install` column IS the setting/foundation fee. `markerAdd()` charges
`price + install` and the cemetery summary taxes it at `0.104`, so **a figure printed inside a
marker is exactly what a counselor's quote line would say.** The guide states the composition
in a footnote under the diagram, in the words a family needs: nothing further to add for the
marker itself.

The scale is **4.6px per inch of stone**, up from 3.47 — chosen as the smallest scale at which
three price rows are legible inside the smallest marker (28″×16″ → 129×74px) while the widest
row still fits the 6.7in print column without a transform. Rasterised and looked at, which is
the only way to judge this.

**3. Page budgets, and what did not fit.** Sizes = **3 pages**, Photos = **5**, both under the
six-page cap; the combined guide was 4.
- The **true-size portrait outlines now print** in the photos guide. They had been hidden in
  every printed copy since the sprint-07 condense — a page each is unaffordable when eight
  sections share a 4-page budget, and *"the sizes of photos"* is precisely what the operator
  asked this PDF to be. Only the four multi-size shapes print (oval, circle, rectangle, heart).
  **Square prints its price in the legend and no outline**: it has exactly one size, so its
  sheet was a 4in box and nothing else — a stranded page by any reasonable reading.
  The three 8in-wide outlines stay screen-only: 8in cannot be drawn true to size in a 6.7in
  column, and an outline that is not true to size is worse than none. The on-page instruction
  used to promise a full-scale page for them and now says what actually happens.
- **Design Inspiration moved to the SIZES guide.** Left in the photos guide it trailed the
  outlines; in the sizes guide it fills the sheet that Group 2's swatches would otherwise have
  left two-thirds empty.
- The Section 3 sidebar *"WHAT THE COLOR GROUPS MEAN"* is hidden in the printed sizes guide: the
  scale guide's own key now says the same three lines on the same sheet. It stays on screen,
  where it sits with the tables instead.
- Fixed in passing: that sidebar pointed at *"see Section 5"* for the Group 2 colours; they are
  Section 4.

**4. The verifier.** `tests/test-marker-guide-prices.mjs` grew from 20 assertions to **78**. It
already reconciled the guide's tables against index.html; it now also
- recomputes all **eighteen in-marker totals** from index.html's own bytes (proved live by
  sabotage: `$2,804.16` → `$2,804.17` fails that one cell and nothing else),
- asserts the tables and the outlines price **the same set of sizes**,
- measures **both parts in print layout** — each part's sections have height, the other part's
  are zero, the download block never prints, and with no `?part=` everything still prints,
- asserts **zero rendered "MIS"** in either printed part,
- and asserts the range-only rule from the other side: **every money token on the printed sizes
  guide is one of the eighteen all-in totals or an endpoint of the generated range invitation.**
  The eighteen are the operator's one ordered exception; a per-item marker price creeping back
  in anywhere else fails here.

**5. `guides.html`** now shows two cards under Markers & Memorials (pill 2 → 3), one per PDF,
both opening the same web guide — so `verify_guides_page.mjs` checks both download targets. The
web page itself opens with a screen-only two-card download block.

Gates: `npm run check` `index.html: 8 blocks, 0 errors`; `verify_guide_pages.mjs` all page-shape
checks passed (26 built PDFs match their sources); `verify_guides_page.mjs` ALL OK, 38 cards;
`verify_print_header.mjs` 25 pages, 0 over cap; `verify_catalogs.mjs` ALL PAGES OK.
Renders of every page of both PDFs under `scratch/s11b-renders/`.
### 2026-08-02 — THE TYPICAL BAND: a wide price range may no longer lead alone (sprint-11 Track D2)
Branch `s11/guides-photo-first`, committed locally — **not pushed**.

**Operator ruling, 2026-08-02**, on the all-glass-front span of $2,195–$82,500: *"a very
wide price range — also give a median price range on the glass front niches."*

**The glass-front typical band is $8,000–$16,000** — the middle 50% of the 193 glass-front
niches currently for sale (Eternal Light 21, the Mountain View island 145, Radiance 17,
Serenity 10). Per location: ECL $17,595–$29,695, MVC $8,000–$16,000, Radiance
$7,695–$10,995, Serenity $3,850–$9,895. Granite fronts are a different product and are
out of the population.

**The method lives once, in `scripts/_typical_band.mjs`,** so the two verifiers cannot
compute the same band two different ways. **Nearest-rank, deliberately** — both endpoints
are prices a real available niche carries. Linear interpolation is equally defensible and
would have printed $3,986 and $7,145 for the Serenity and Radiance+Serenity populations,
figures no niche in the park is priced at, on a page a family buys from.

**On-page pattern.** The band leads with plain wording — "Most niches here" — and the full
span becomes a quiet secondary line: "Full range currently available $10,995–$82,500".
Applied to the four plan cards and the at-a-glance table of `glass-front-niches-guide.html`,
the three glass-front photo-first cards of `urn-placement-guide.html`, and the columbarium
card of `cemetery-property-guide.html`. **No percentile / quartile / median jargon reaches a
page** — a gate asserts that on the rendered text.

**Rules, all enforced and all computed rather than listed:**

- Every `data-typical="<key>"` is recomputed from the live module and compared
  string-for-string, exactly as `data-range` already was.
- An unknown `data-typical` key **fails** — a band nobody can recompute looks authoritative
  and is not.
- A band must be **tighter** than the span it leads, and must appear **before** it in the
  source. Which number a family reads first is the whole point of the ruling.
- A range wider than **4x** must carry a band — **unless its own middle 50% would not narrow
  it by half.** That exempts `tgmp` (nine path placements, $8,000–$52,000, middle 50%
  $8,000–$42,000): same floor, 5.3x instead of 6.5x. Printing that under "Most of these"
  would put a second near-identical range on the card and tell a family nothing. Both
  conditions come off the modules, so there is no per-key allow-list to rot.

**`data-typical` had to join `data-range` in `suppressChips`'s skip list.** The band sits on
a `.plan-price` element, which is a chip class, so without the change all four bands were
stripped from the **printed** guide and the leave-behind kept only the wide span — the exact
complaint, printed. Measured: 4 chips suppressed before the fix, 0 after.

**The glass guide went to 4 pages with a stranded 9-line sheet.** The closing note's recital
of $875 / $235 / 10% — already in the fee tables directly above it — was cut and the
section-6 lead tightened. Back to 3 pages. All nineteen guide PDFs were rebuilt, because
`guide-print.css` is a shared source hash in `pdf-assets/.build-manifest.json` and a
manifest recording the new CSS over seventeen PDFs built against the old one is a green
staleness gate over stale files.

**Sabotage, both directions.** Hand-typing a band on the page fails:
`FAIL data-typical="ser": page prints "$3,900–$9,900", module says "$3,850–$9,895"`. And
changing ONE price in the module — Serenity J-4, $3,850 → $15,000 — moves the band while
leaving the full range untouched: `ok data-range="ser" $2,195–$16,495` beside
`FAIL data-typical="ser": page prints "$3,850–$9,895", module says "$4,395–$9,895"`. That
pair is the proof the band is independently recomputed and not derived from min/max.

Gates: `npm run check` `index.html: 8 blocks, 0 errors`; `npm test` `1536 passed, 0 failed
across 31 suites`; `verify_photo_first` 13 cards; `verify_guide_pages` all page-shape checks
passed; `verify_guides_page` ALL OK; `verify_glass_niche_ranges` and
`verify_granite_niche_ranges` reconcile. Renders under `scratch/s11d2-renders/`.

### 2026-08-02 — Price-band facet + "Print these N": the filtered print sheet

Sprint-11 Track C, all six catalogs. Martice: *"I want to be able to put filters on the
casket and urn catalogs and then print everything that is filtered. It should work similar
to how the compare function works but limit the amount of caskets to 3 or 4 per page."*

**Filters were already there** (faceted multi-select, 2026-07-24), so the filter half of
the request is one new facet: **Price**, on every catalog, derived from `data-price`
against a single shared ten-step ladder (`Under $100` … `$10,000 and up`). Empty bands
never render because facet values come from the cards present, so a keepsake page shows the
bottom three bands and a casket page the top six — one ladder, no per-catalog tuning.
The facet engine gained an optional `f.order`: its default sort is count-descending, which
is right for materials and colours and **wrong for prices**, where the largest band would
otherwise head the list.

**Per page: 3 caskets, 4 urns/keepsakes** (`metal`, `wood`, `all-caskets` and
`cremation-containers-rental` = 3; `urns-guide`, `keepsake-urns-guide` = 4). Photo-first:
at 3-up a casket photo is 3.1 in wide, which is the whole point of printing it.

**The sheet paginates; the compare sheet does not — and that is the whole design.**
`#compareSheet` is `position:fixed;height:100%`, so overflow is *clipped, not paginated*
(s09 Track K had to prove `scrollHeight - clientHeight === 0` for exactly this reason).
A filtered print is inherently multi-page, so `#filterSheet` is instead a static-flow stack
of `.fs-page` blocks at a fixed `10.92in` with `break-after:page`. Item height is fixed at
1/N of the item area rather than `flex:1` — with `flex:1` the last page, which usually holds
fewer than N, stretched **one** casket over a full sheet (photographed before/after).

Each page carries the masthead, the catalog eyebrow, **the filter it was printed from**
("Price: $1,000 - $1,999"), and an advisor footer with `Page k of n`.

**Two of the six are generated, and both builders needed the change.**
`build_all_caskets.py` templates from `wood-caskets.html`, `build_cremation_rental.py` from
`urns-guide.html` — the hazard recorded here on 2026-07-30. Both now patch the new config
(`build_cremation_rental` flips `PER_PAGE` 4 → 3 and re-titles the sheet, with an
anchor-uniqueness assert), and both were **run**: output byte-identical to the hand-patched
page. **`build_all_caskets.py` was already broken before this track** — its facet anchor
still expected `key:'wood'` to lead the FACETS array, which stopped being true when the
Cremation facet landed on 2026-07-30, so it exited 1 on every run. It now anchors on the
block, not on whichever facet happens to be first.

**md5 across the six:** the four new sub-blocks are byte-identical on all six pages —
CSS 5,541 B `ca331331…`, filter-bar button 403 B `92b3bf31…`, price ladder 1,097 B
`1de7956e…`, sheet builder 5,687 B `08d11cd4…` — and a suite assertion holds that contract.

**No `build_catalog_pdfs.mjs` rerun** — proven, not argued: page 1 under emulated print
media, HEAD vs working tree, is byte-identical on all six, with `#filterSheet` computing
`display:none` (the sheet only exists under `body.filter-printing`, and the new button
lives in the already-print-hidden `.filter-bar`).

**Sabotage.** Reverting `.fs-page` to the compare sheet's `position:fixed;inset:0`
collapses a 4-page print to one page, and the new suite fails on exactly that:
`FAIL metal-caskets.html: printed PDF really has 4 pages` and `FAIL … pages stack`.
A CSS-presence check would have passed.

Gates: `npm run check` `index.html: 8 blocks, 0 errors`; `npm test` `1688 passed, 0 failed
across 32 suites`; `verify_catalogs` ALL PAGES OK; `verify_guides_page` ALL OK;
`verify_print_header` 25 pages, 0 over cap; `verify_table_alignment` 21 tables / 292 cells,
0 failed. Renders under `scratch/s11c-renders/`.

---

### 2026-08-04 — Urn-placement Section 4 table was clipped in the printed PDF; WIDTH gate added

Pushed live as `35f5ffc`. The Section 4 comparison table (Consideration / Columbarium
Niche / Ground Burial / Scattering) rendered fine on screen but the printed PDF lost the
whole Scattering column and cut Ground Burial at the print-column boundary — the screen
rules force `min-width:500px` and nowrap headers, and the sprint-07 print-condense flow
puts it in a ~400px column. Pre-existing (identical clip at `73825fa`); sprint-14 Track H
was prose-only and left it alone.

**Fix is print-media-only** in the guide's own condense block: `min-width:0`,
`table-layout:fixed`, wrapped 6.5/7pt cells, so the table fits whatever column it lands
in. Screen untouched. **`column-span:all` (the price-table treatment) was tried first and
rejected**: pre-spanner column balancing across the page break stranded a near-empty
page 4, which `verify_guide_pages` caught as a stranded sheet. PDF rebuilt, still 3 pages
(cap 6). Verified by rendering page 3 at 300dpi and looking.

**New gate:** `verify_table_alignment.mjs` check C (WIDTH) — every table's rendered box
must fit its parent's box under print emulation; a wider table is clipped on paper (the
screen wrapper scrolls, paper doesn't). Checks A/B passed on the broken table because the
grid was internally consistent — just cut off. Proven by sabotage: the pre-fix page fails
`WIDTH table renders 500px wide in a 401.5px box`; full 20-page sweep has no false
positives.

Gates: syntax `8 blocks, 0 errors`; `verify_guide_pages` 184 ok / 0 failed;
`verify_table_alignment` 21 tables / 292 cells, 0 failed; `verify_photo_first` 23 cards
ok. Live PDF byte-identical to the local build after deploy.

---

### 2026-08-04 — COM niche walls go MIS-backed (Radiance + Serenity statuses)

Martice ran the MIS Lot Inquiry List for sections RAD (88 rows) and SER (62 rows) —
the two sections the 8/1 COM-only list couldn't cover. Every niche in
`scripts/com-crypt-data.mjs` now carries an explicit status (`NICHE_MIS` block),
retiring the sheet's printed-price-means-available rule, same supersession the crypts
got on 8/1.

- **Availability: RAD 15/74 (was 17), SER 8/48 (was 10).** Four sheet-priced niches are
  reserved/occupied in MIS; prices withheld and recorded in `NICHE_MIS.withheldPrices`
  (RAD H-1 $10,995, RAD H-8 $9,895, SER K-5 $2,195, SER A-2 $9,895).
- **The RAD E/D numbering mapping**, decided and documented in the module: MIS prints
  Lvl-E Sp-1..4 / Lvl-D Sp-1..6 against the sheet grid's E-1..6 over D-1/3/4/6. Row
  counts pin it — MIS files the two double-height Family cells under **D** (MIS D-2/D-5
  = sheet E-2/E-5), in column order.
- Map rebuilt: reserved/occupied niches get real Reserved/Occupied badges and
  crypt-style card notes instead of "Confirm in MIS"; footer now 23 niches available,
  $200,095 listed.
- **Price-floor ripple:** SER K-5 was the $2,195 minimum, so the floor is now $3,850 —
  updated `data-range`/`data-count` figures on `glass-front-niches-guide.html`,
  `urn-placement-guide.html`, `cemetery-property-guide.html`, and rebuilt their three
  download PDFs (`build_guide_pdfs.mjs`).
- `verify_com_map.mjs` re-anchored (hand-checked against the CSVs before copying
  computed values): nichesAvail 23, nicheValue $200,095, per-row maps + positional
  checksums; old values kept in comments.

Gates: syntax `8 blocks, 0 errors`; verify_com_map PASS 0 mismatches;
verify_glass_niche_ranges / verify_photo_first / verify_area_guide_ranges /
verify_urn_garden_ranges / verify_guide_pages / verify_table_alignment /
verify_print_header all green. Renders spot-checked by eye (flat grids under print
media, both walls) against the CSVs.

---

### 2026-08-04 — Three operator rulings on the niche guides (rights, buildings, inside/outside)

Follow-up to the MIS-status push, all three from Martice the same afternoon:

1. **RAD/SER capacity ruled.** "The radiance and serenity niche walls both come with the
   rights for two urns placed inside. every niche in our cemetery for that matter comes
   with the rights for two urns." The glass guide's footnote hedge ("Neither niche sheet
   states how many people…") is replaced with a stated `data-rights="radser"` figure of
   2 rights of interment, Family niches included. `verify_glass_niche_ranges` had
   asserted that silence so no one could generalise ECL's ruling; the assertion now
   INVERTS — it requires the tag and fails if the old hedge sentence returns.
2. **Which building is which.** ECL is inside the Eternal Light Mausoleum, attached to
   the Chapel of Memories; MVC is a separate building entirely. Fixed the glass guide's
   "Where they are" paragraph and named the ELM in `ecl-guide.html`.
3. **Inside/outside leads both comparisons.** Glass column now opens "Always inside a
   building", granite column "Always outside"; `granite-niches-guide.html` Section 1
   opens with the same fact.

The longer footnote stranded the Chapel-map link on a near-empty page 6 of the PDF
(`verify_guide_pages` caught it, 799 bytes); tightened the footnote wording rather than
fighting the balancer — back to 6 pages. Rebuilt Glass-Front, Granite, ECL PDFs; pages
2/5 of glass and page 1 of granite rendered and eyeballed. All guide gates green.

---

## 5. Working rules that keep biting us

- **Never** `git add -A` / `git add .` — stage explicit paths.
- **Never** push `pdf-assets/Needs Bonney Watson Branding/`,
  `pdf-assets/Urn Options Quote 06.25.26/`, or `wmp-cemetery-map/` (real burial PII;
  this repo is public).
- Run a syntax check before every push — these are single-file apps, one JS error
  breaks the page for everyone.
- Verify generated PDFs by actually rendering them (PyMuPDF → PNG → look at it) before
  claiming a fix works.
- The repo is public and served from GitHub Pages. Anything pushed is live immediately.

### 2026-08-05 — THE CONDENSED FAMILY PDFs: every guide's download is now the emailed cut (sprint-16)

The design review's finding, one line: nothing in the print pipeline ever condensed,
it only shrank — 7.7pt type, two-column flow, nothing dropped. Sprint-16 built the
selection half and rolled it across all 25 guide PDFs. The rules live in
docs/PDF_DEBRIEF.md and the per-guide targets in docs/PDF_AUDIT.md; the reference
build is reference-docs/cemetery-property-condensed.pdf.

- **Mechanism**: `?print=family` sets `data-print-mode` on `<html>` (same generated
  script as `?part=`, they compose); `data-pdf="keep|drop|summary"` annotations +
  `.pdf-summary` blocks select IN THE MARKUP, next to the long version, so the short
  cut cannot drift. guide-print.css §8 holds the family type/geometry ONCE: 10.5pt/1.5
  body, ONE column, big 16:9 photographs, the .fam-next close.
- **Every card carries a number**: gardens $4,995–$18,995 (most $6,995–$9,995), COM
  crypts $9,895–$61,990 (most $15,995–$28,995), computed from the tool's own price
  data and gate-pinned (verify_photo_first two-copy reconciliation). The one ask-card
  left (ECL larger units) is a named exemption, not a default.
- **The lock-in**: scripts/verify_family_type.mjs (suite #37, 111 asserts) — ≥10pt
  prose, no sheet column flow, no column-span, mode live, ask-cards exactly per the
  exemption table. Sabotage-proven all three classes.
- **Scars for the next reader**: `.pdf-summary` needs `!important` on screen
  (`.charge-list span{display:block}` outranks a bare class); a `display:none` family
  element still breaks `:last-child` and `p + p` on screen — summaries go LAST among
  siblings, and the 0-pixel screen diff is the only thing that catches it;
  `column-span:all` fragments a one-column flow into whole-page jumps; §7's 7.7pt
  `li` leaks into any family guide whose vocabulary §8b doesn't reach; and a sabotage
  needle must hit the rule that APPLIES (the family `p` rule, not `body`).
- Full contract after the rollout: **2425 passed, 0 failed across 37 suites**.

### 2026-08-05 — FAMILY QUOTE: pre-tax subtotals, and Print prints again

Two bugs in the family-quote path (`index.html`), both customer-facing, fixed together.

**Bug A — every "subtotal" was the tax-inclusive grand total.** `_fqBuildModel()` set each
surface's `subtotal` to the `total` handed in by its caller — and that value
(`_cemTotal` / `_fhTotal` / `_combCemTotal` / `_combFhTotal`, all straight out of
`renderSummary()`) is the POST-tax grand total. So the printed line "Cemetery subtotal
$9,856.00" repeated the grand total, the item rows above it added up to $9,700 and never
reconciled, and the totals block then disclosed the same $156 of tax a second time. It fed
the cemetery, funeral-home and combined quotes, on both the PDF and the print path.

- New `_fqNetOf(lines)` returns the pre-tax net — exactly the rows the quote prints: every
  non-tax, non-discount item, less every discount. `subtotal` is now that; the tax-inclusive
  figure moved to a new `total` field on the surface.
- `pay.cemBase` / `pay.fhBase` were reading `subtotal`, so they now read `total` — the value
  they were getting before. **No financing or insurance figure moves.** A tracked assertion
  pins that (`…financing base is still the POST-tax total`).
- The on-screen Combined panel (`combUpdate()`) had the same fault plus the footnote "Tax
  included in each subtotal where applicable." It now shows pre-tax subtotals, one
  `Sales tax (10.4% · merchandise only)` line, then the Combined Total — matching the
  printed quote — and custom-line tax rolls into that one line instead of a row per item.

**Bug B — the Print button downloaded a PDF.** `_fqPrint()` aliased `_fqOpenForPrint()`,
which builds the pdf-lib artifact, wraps it in a `blob:` URL and `window.open()`s it. Browsers
DOWNLOAD a `blob:` application/pdf; they don't display it. So Print behaved like Download and
the real HTML print page sat dormant. `_fqPrint()` now writes `_fqRenderHTML(model)` into a
new window and calls `print()` on it. The 📥 PDF button is untouched.

- **Full payment parity first.** The dormant page rendered `_fqPayTiers()` — a simplified
  10/20/25% × 36/48/60 grid hard-coded to 0% — which disagreed with the PDF the moment a term
  carried an APR. Page 2 was rebuilt on the same data the PDF uses: the real `FIN_TIERS` table
  (24–72 mo, 0–10%), the WA Maxima insurance plans, the combined monthly-budget grid, the same
  headline/intro/disclaimer strings. `_fqPayTiers()` and the model's `payTiers` field are gone.
  Verified by extracting every money token from the real pdf-lib bytes (PyMuPDF) and diffing it
  against the real rendered page: **35/35, 11/11, 61/61 figures identical** across
  cemetery-only, FH-only and combined.
- **Fit-to-page.** The sheets are drawn at a fixed 850px design width and run taller than a
  Letter page box, so printing 1:1 pushed the "A note" block and the footer onto a sheet of
  their own. `_fqFitForPrint(doc)` measures each sheet and injects an `@media print` zoom rule
  — quote sheet floor 0.55 (the one-page rule wins, as in the PDF), payment sheet floor 0.68
  (allowed to run onto a second page rather than shrink). Printed sheet counts now match the
  pdf-lib page counts exactly: 2/2, 2/2, 3/3.
- **The scar:** a `<script>` written into a `document.write()`'d print window **never
  executes** — the tag lands in the DOM and that is all. The fit has to run from the opener
  against the child document. A `beforeprint` handler is no good either: Chromium's
  `printToPDF` doesn't fire it, so it can't be tested headless.
- The HTML footer's "Page N of 2" was dropped: the payment sheet can run past one page, and
  the pdf-lib footer carries no page number either.

New tracked suite `tests/test-family-quote-subtotal.mjs` (31 asserts) covers both bugs:
subtotal ≠ total, subtotal + tax = total, rows − discount = subtotal, payment bases unchanged,
the panel's own arithmetic, Print yielding text/html with no download and a raised dialog, and
every page-2 payment figure. Contract after the fix: **2492 passed, 0 failed across 38 suites**.

**Addendum, same day — the parity check now reads the PDF instead of re-deriving it.** The
suite's original parity section recomputes each payment figure in JS the way the pdf-lib
page-2 code does and then looks for it on the printed page — both sides of that comparison
are the test's own arithmetic, so it would stay green if the *pdf-lib* renderer drifted,
which is the direction the parity rule exists to catch. Section 5 compares artifact to
artifact: it wraps `PDFPage.drawText`, records every string a real `_fqBuildPDFBytes()` run
draws (tagged by page), and diffs the money tokens against the real `_fqRenderHTML()` output
— page 1 and the payment pages, both directions, nothing computed in between. Current
agreement: 35/35, 11/11, 61/61 payment figures and 9/8/14 page-1 figures. Letter-spaced caps
are drawn glyph-by-glyph by the PDF renderer but carry no digits, so they can't collide with
the money match. **Proven to have teeth** by a negative control (`scratch/`, untracked):
moving one `FIN_TIERS` rate *after* the PDF capture makes it name exactly the two figures
that changed ($202.03/$8,034.17 → $217.61/$8,594.80); restoring the rate clears it. Suite
31 → 40 asserts, contract **2501 passed, 0 failed across 38 suites**.

## 2026-08-15 — Sprint-23 pushed live (fbeefab7..ff22cf6c, 14 commits)

The operator's nine-issue round, wire-verified 7/7 byte-identical sha256 vs the HEAD
blobs after 2 deploy-lag rounds (scratch/s23-live-verify.mjs) plus 5 content probes.
Guide-side surfaces in this push: **vital-worksheet.html** (PDF pre-fill keyed by
data-key — the scattered-checkbox off-by-two is dead; phone/date/SSN input masks;
direct Ctrl+P print rebuilt as pure @media print, ONE page in both modes),
**guides.html** (sticky one-row quick-jump pill nav, category ids, print-hidden;
verify_guides_page.mjs +8 asserts), **pcm-design-catalog.html** (rebuilt: TWO
family-facing sections, Single Marker Designs / Companion Designs, proofs first in
each, themes as groups, book demoted to filter + detail row; 2020 book's 354 plates
hand-classified by looking in the new checked-in data/pcm-2020-family.json, 241
single / 113 companion; PCM 2271 deduped to Outdoors — 699 cards from 700 rows;
verify_pcm_catalog.mjs re-pinned 398/0, sabotage-proven 3×). Quote-tool side:
RIC qty labels, CIRGAS IOA tab order, commission-worksheet print path,
multi-contact linking, sidebar wrap, cem/FH/grand payment split. Suite pin now
**3063 passed, 0 failed across 46 suites**.

## 2026-08-19 — PCM catalog: `?family` view (e4830b35)

One-commit push. The catalog now supports a family-safe link —
`https://bwquotetool.com/pcm-design-catalog.html?family` — for the operator to text or
email to a family who wants to browse designs. A head script (emitted by
build_pcm_catalog.py, so it survives rebuilds) adds `family-view` on `<html>` when the
`family` query param is present; CSS hides the two and only two links out of the page
(header "All Guides" + footer "Back to all guides"). No other anchors or JS navigation
exist on the page — grep-verified. Hidden navigation only, NOT access control: the rest
of the public site is still URL-reachable. Verified headless (normal / ?family /
?family=1 / lookalike ?familyx=1) and again on the wire post-deploy; tracked gate
verify_pcm_catalog.mjs still 398/0.

## 2026-08-20 — Sprint-24 pushed live (08fdfb27..377b562e): guide voice & style round

Operator-directed style round, wire-verified 27/27 HTML files byte-identical sha256 vs
the HEAD blobs (one deploy-lag round) plus content probes. What changed:

- **New style reference `docs/GUIDE_STYLE_2026-08.md`** — 15 published death-care pieces
  sampled (12 consumer-facing, 3 trade), distilled into opening moves / cadence / trust
  techniques, every technique reconciled against the binding voice debrief (voice rules
  win each conflict). Carries the BANNED-OPENER class with a mechanical test: delete the
  first sentence; if the guide is unharmed, the sentence was banned.
- **26 prose guides rewritten at openings + weak passages** (Track A: 12 decision
  guides; Track B: 14 location/marker guides). The operator's named example is dead:
  cemetery-property §1 now opens "When you buy cemetery property, you're not buying
  land." Burial guide opens on the call-first action. flush-markers.html (orphaned, in
  no prior review) got a full 22-passage debrochure pass. All PDFs rebuilt, every page
  count unchanged and inside its cap; index.html byte-identical through the sprint.
- **payment-options-letter.html**: the cem/FH split block now always shows BOTH lines
  once either amount is filled (empty side $0.00), prose smoothed, deadline headers
  use parentheses instead of em dashes; test-combined-totals re-pinned to the new
  contract (50/0).
- Fixes riding along: terrace-garden stray-word footnote (+ gate needle), style-doc
  scattering example corrected (examples are style models, never fact sources).

**Scars for the next round:** (1) `verify_photo_first.mjs` runs in the PUSH GUARD but
was in nobody's gate list — it blocked the push when a colon-split rewrite put a
photo-first card at 3 sentences against a 2-sentence budget; colons are legal, so the
fix was restoring the two-sentence shape. Add it to every guide-track brief. (2)
`PORT=<n> npm test` with nothing listening EXITS 0 HAVING RUN NOTHING — start the
server first, judge by assertion count. (3) The voice debrief's per-guide verdicts are
stale both directions: Tier-1 offenders were already clean, "gold standard"
markers-guide still carried banned phrases. No guide is clean by reputation.

**Still open with the operator:** who-decides §2 says "two ways" (body) vs "three
ways" (PDF sidebar) with three cards shown; flush-markers.html is orphaned and its
Download button points at a nonexistent PDF (link it / retire it / repoint); optional
one-liner in scripts/guide-price-rule.mjs would give the generated invitation blocks
contractions site-wide. Suite pin unchanged: 3063/46.

## 2026-08-20 — Sprint-25 pushed live (31a4a3bb..c3f3d19d): guides-site sidebar

Wire-verified 35/35 public files byte-identical sha256 vs HEAD blobs (2 deploy-lag
rounds) + probes: guide-nav.js serving, exactly one tag per page, who-decides live at
"two ways" (the operator's ruling — signed authorization folded into the written-wishes
card; RCW 68.50.160(1)/(2) are the two mechanisms).

- **`guide-nav.js`** — ONE shared file injects the whole sidebar (model, style, nav,
  phone drawer) on 34 guide/catalog pages via a single script tag. `gnav-` namespace
  (`.sidebar` is taken by the prose guides' pull-out boxes); brand values hardcoded
  (pages don't share token names); drawer button bottom-left (top-left hits sticky
  headers, bottom-right hits flush-markers' action bar). `?family` suppresses the nav
  on EVERY page (regex identical to build_pcm_catalog.py's) — any guide is now a
  family-safe navigation-free link.
- Generated catalog pages carry the tag via their GENERATORS (hand-editing generated
  HTML is dropped at rebuild). build_urn_options.py emits no catalog HTML.
- PDFs untouched: print renders proven identical 33/33 nav-on/nav-off; manifest
  re-recorded, not rebuilt (the PDF builder is not byte-reproducible).
- New tracked gate `tests/test-guide-nav.mjs` (421 asserts, sabotage-proven 2×) —
  **suite pin is now 3484/47**, re-pinned in the three governing docs.
- CONFIRMED DEAD: build_guides_page.py aborts parsing 0/47 cards on pristine main;
  guides.html is hand-kept (repair chip spawned).

Open with the operator: Letters & Forms in the sidebar for counselors?; keep or narrow
the every-page ?family bail-out; flush-markers Download still points at a nonexistent
PDF.

## 2026-08-20 — s25 operator round pushed live (91b20303..38db8ae9): hub-only sidebar, redesigned

Wire-verified 4/4 byte-identical (3 deploy-lag rounds). The sidebar now renders ONLY on
guides.html (decided inside guide-nav.js — tags and generator wiring untouched, so
re-enabling site-wide is a one-line ruling) and was redesigned as the hub's own left
cap: navy #1c2c36 masthead at the header's 74px carrying the real logo.svg lockup +
Est. 1868 (sticky, optically aligned), paper surface with the card keyline, Cormorant
category heads over fading rules, orange hover + active-card treatment, 264px. Per the
operator's follow-up ruling the hub header's own logo copy is HIDDEN while the sidebar
masthead shows (html.gnav-on + desktop only — the phone drawer breakpoint and ?family
keep the header logo, so no state shows zero marks). Gate re-pinned to the hub-only
intent: test-guide-nav 421→273, suite pin now **3336/47** (re-pinned in the three
governing docs). Track-fixed-by-looking: count pills contradicting the page's card
counts (dropped), inset-shadow orange bar clipping at rounded corners (real border),
outset focus ring clipping (inset). Still open: Letters & Forms in the sidebar?;
flush-markers dead Download target; build_guides_page.py repair chip.

## 2026-09-25 — 3rd-party fee tax, Rose Scattering ECF, combined-quote tax split

Accounting email (9/25): the 3rd Party Inspection & Review fee is a cemetery
service and is NOT taxable; only Installation stays in Merchandise with tax. Quote line
flipped to non-taxable; CIRGAS now puts Admin on Other 1 and Inspection on Other 2 with
their names in C27/C28, install on the Installation row (uprights no longer land on
Memorial Base). outside-marker-rules.html tax note corrected ($1,693.60 flat / $2,816.40
upright) and its PDF rebuilt. Rose Scattering Garden ECF $80 → $85 (quote tool,
deed-transfer letter, scattering-guide + Scattering Garden Pricing.pdf, now $1,532.92).
Combined family quote (Print + PDF): each half closes on its own subtotal / sales tax /
total, band shows "Cemetery $X + Funeral Home $Y". Page 1 kept to one sheet: print row
line-height pinned, zoom fallback given 2% headroom and a 0.66 floor, pdf-lib page 1 gets a
scale-to-fit fallback (both previously overflowed on heavy combined quotes). New gate
tests/test-3p-tax-combined-split.mjs (34). Known RIC gap: non-taxable "other" cemetery
lines have no RIC row.

## 2026-09-30 — `?family` view on the six product catalogs

Same switch as pcm-design-catalog.html (e4830b35): two lines before `</head>` hide
`.nav-back` and `.site-footer` when the URL carries `?family`, so a family sent the link
can't navigate to the other guides. Pages: all-caskets, metal-caskets, wood-caskets,
urns-guide, keepsake-urns-guide, cremation-containers-rental-caskets. Family links
(operator-sanctioned): `all-caskets.html?family`, `urns-guide.html?family`,
`cremation-containers-rental-caskets.html?family`. The doc-footer bonneywatson.com link
stays (public site, not a guide). Build scripts read the live pages, so it survives
rebuilds. Print/PDF untouched, no PDF rebuild. Playwright 18/18 (plain, ?family,
?familyx=1 lookalike).

## 2026-10-01: Gray zinc vase $315, and four family information worksheets

Gray zinc vase $205 to $315 per Dawn's 9/15 price list update (892a1565): both Gray Zinc
options in index.html, bronze-markers-guide.html's with-tax figure ($226 to $348, at 10.4%)
and Bronze Markers.pdf rebuilt, price-index golden fixture. Syntax 8/0, golden 6/6.

Letters & Forms on guides.html gains four fillable PDFs (4 to 8 cards, quick-jump pill
matched): Cemetery Arrangement Information (after a death), Next of Kin Information (when
more than one person is next of kin), Cemetery Property Information and Funeral Plan
Information. Built in scratch/family-worksheets (worksheets.mjs) on the quote/packet
layout; fields follow the real CIRGAS, RIC, GA and ClearPoint forms. No vendor names, no
"at need"/"pre need" on the sheets. Social Security numbers are hand-written only (printed
box, no form field). Cards open the PDF in the browser viewer (fillable) and download as
"Bonney Watson - <name>.pdf". verify_guides_page ALL OK, verify_guide_nav 285/0.
Known, not from this change: six catalog PDFs read stale in verify_guide_pages since the
9/30 ?family commit.

## 2026-10-01: GPL gaps in the FH quote: packages, add-ons, contract mapping

Full GPL audit vs the FH quote (49 lines checked OK). New PACKAGES in Price Plans, itemized
like Direct Cremation, each its own dropdown (fhPlanChange generalized via FH_PLAN_SELECTS):
Direct Burial (customer casket / BW casket billed separately) $3,780 with $65 savings;
Terramation $7,795 (NOR line is the remainder, GPL prices only the package); Forwarding $4,290;
Receiving $3,165 (basic + hearse = $3,130, the $35 balance is its own line: GPL gap, flagged);
Disinterment $3,540. Add-ons panel: international processing $1,465, combination shipping
container $445 and air tray $345 (taxable), Laying in Ceremony $895. Also: FD hourly $205,
additional mileage $3.75/mi, additional time $155/hr, mailing certified death certificates
$15/$20/$25 by count. GA + ClearPoint statements map all of it (Forwarding/Receiving row,
Other rows, shipping containers as merchandise, terramation ticks DISPOSITION Other and skips
CP's cremation authorization); shipping containers no longer read as the cremation container,
and the death-certificate line no longer matches the mailing line. Five package scenarios
generate GA + CP PDFs whose totals reconcile to the quote (no mismatch). run-all 4129/3; the
3 failures (compare-print, family-quote-subtotal, september-promo) fail identically on 7cbbdfdc.

## 2026-10-01: Vases & Vase Blocks guide (new)

vase-guide.html + pdf-assets/Vases and Vase Blocks.pdf (4 pp), Markers & Memorials (5 -> 6,
quick-jump matched), sidebar after Bronze Markers. The four vases (Gray Zinc $315, Bronze
Grecian/Veterans $1,340, Doric Hammered/Grecian $1,405, Doric Floral Innocence $1,445), the
12x12x4 PCM block by color group ($525-$1,450), install $175, all taxable: all-in totals
$1,120.56 to $3,389.28 computed from the quote tool's numbers. "Why they cost what they do"
(copper record high Sept 2026, granite tariffs) and the cemetery's flower rules, quoted from
the Rules & Regulations. Photos from Martice's vase options sheets (vase-images/); the 2026
sheet's "Grecian Floral Ring" photo shows a smooth vase, so Floral Innocence uses the 2020
sheet's hammered-Doric photo. Exempt from the range-only print rule (cost is the guide's
point; every option is the same block). verify_guides_page ALL OK, guide_nav 291/0,
family_type 136/0, guide_pages only the 6 known stale catalog PDFs.

## 2026-10-08: Monobar label reads "Monobar Indoor Crypt"

Quote lines, the indoor-mausoleum dropdown option and its fee help line said "Monobar Court
O/Crypt" (or "Monobar Court"); Martice: "just say monobar indoor crypt". Labels only: prices
($1,445 memorial + $225 install), tax and totals unchanged. Tests updated to the new label;
niche-maus-type 89/0, prices-source 58/0.

## 2026-10-08: Travel Plan by Inman family PDF redesigned

Martice: the guide "looks very sloppy compared to our other guides", "colors are very off".
The family PDF is now four designed sheets (a .fam-pdf .pdf-summary block, the What to Do
First .fam-sheet pattern) in the GPL brand pair (navy #466e86, orange #e84610, ink #1c2c36)
with logo-brand.svg (logo-navy recoloured). Same copy as before, re-flowed so no page is half
empty: p1 lead, what the plan is, Call Inman First; p2 what one call covers, costs by region,
$499 next to that; p3 plan costs, payment forgiveness, worth it, not travel insurance, who can
enroll; p4 details, sign up, two questions, close with the enrollment link. Web: the brown
.warn box is navy with an orange top rule. Design drafted on a /design canvas first.
family_type 136/0, print_header 0 over, guide_nav 291/0, family_register 191/0, guide_pages
only the 6 known stale catalog PDFs.

## 2026-10-08: One number for Martice, (206) 445-9794

Every guide that said 206-277-5417 for Martice now says 206-445-9794 (footers, "reach me
directly" lines, tel: links, the flush-markers print header; 32 places in 16 pages plus the
reskin_guides.py template). Left alone on purpose: what-to-do-first-guide.html (families call
Bonney Watson there, not Martice) and deed-transfer-letter.html (lists both numbers). The 15
affected guide PDFs were rebuilt; only Medicaid Professional Reference prints the number,
the other 14 are text-identical to before.

## 2026-10-11: Sympathy Flowers catalog (new)

Martice: all of Love's Buds & Blooms' sympathy flowers organized by type, Deal of the Day out,
a live catalog with compare like the casket and urn catalogs, plus a PDF like the flower sheets,
credited to the florist with her logo (she shares our address; we offer her flowers on her
behalf). sympathy-flowers.html: 159 arrangements in 13 types, built by
scripts/build_flowers_catalog.py from scripts/flowers-data.json, templated off the live
urns-guide.html so it carries the same facets, compare, enlarge, single-item print and
Print-these engines (facets Type, Color, Price; Color is multi-valued). Photos in
flower-images/<SKU>.jpg, logo flower-images/loves-logo*.png. PDF pdf-assets/Sympathy Flowers.pdf
(59 pp, three per page, built in scratch/flowers/pdf). guides.html gains a Flowers category.
guide_nav 291/0; catalog print test run with the flower page added 148/149 (the one is the
cross-catalog block hash: this page prints "Family Service Director", the six older catalogs
still say "Family Service Advisor").

## 2026-10-11: Sympathy Flowers photo crops

Martice: the crops on a lot of the photos were off. The florist photos are 4:5 frames with wide
white padding and the cards used object-fit:cover, so wide casket-spray and collection photos lost
their ends. All 159 re-fetched full size, white padding trimmed (scratch/flowers/trim_images.py),
and the cards now show the whole photo (square box, object-fit:contain, 12px inset). Checked by
Playwright screenshots of every section; scratch/flowers/verify.mjs 10/0.
## 2026-10-12: Quote tool sidebar, color-banded sections

Martice: the sidebar sections were hard to tell apart. Picked option E of five rendered side by
side (scratch/sidebar-options/). Each section heading is now a solid color band (Overview gray-blue,
Cemetery green, Funeral Home amber, Combined purple, Checklist teal, Resources coral), icons take
their section color, the selected item gets a left bar in that color, and every "Saved ..." list is
indented under the builder that makes it. Accents live on data-g attributes and are sidebar-only;
page chrome stays navy + orange. Items stay flat siblings, so the breadcrumb lookup still works.
Checked by Playwright screenshots (Cemetery, Funeral Home, Checklist active), syntax 8/0.
## 2026-10-12: Discounts, Archive + Recently deleted, deed letter design, green suite

Discounts: a discount bigger than its own side of the quote used to be clamped and lost (merchandise-only
quote + flat $500 printed the line but kept the total). Overflow now comes off the other side; quotes whose
discount fits are unchanged (Martice ruled: services first stays). One helper, _bwNetBuckets, feeds the
summary, compare builders, family quote, Copy text, combined quote and the RIC/GA/ClearPoint contracts.
Saved lists: Archive on all seven; Delete stamps deletedAt and moves the record to Recently deleted
(Restore / Delete forever), overwrite-by-name keeps the replaced version there too.
Deed transfer letter: print/Save as PDF now uses the family quote design (masthead, keyline, value band,
footer), wording unchanged; fonts/SourceSerif4-600/700.woff added. Comparison print title fit from the
other session included. Full suite 4218 passed / 0 failed across 54 suites.

## 2026-10-12: Phone view, Send quote, Family Packet, family search, price flag, deed letter fill-in

- Phone view: "Phone view" / "Desktop" switch in the top bar (per device; phones start in it). Drawer menu,
  one-column builders, bottom total bar. PDF/Print give way to Send quote: a short editable message (items,
  tax, total, pre-need payment estimate, counselor and number) to Text, Email ("Family: Cemetery Quote") or Copy.
- Family Packet (Resources): quote PDF + any of the 42 family PDFs in pdf-assets as one file, optional cover in
  the quote design with page numbers; worksheets stay fillable. A new guide PDF must be added to
  BW_PACKET_GROUPS (tests/test-family-packet.mjs fails until it is). Medicaid Professional Reference excluded.
- Family search: the top-bar search lists contacts and saved records by name above prices.
- Saved quotes: "Today $X (+$Y)" / "N items to re-pick" when today's prices differ (rebuilds only while the
  builder is empty and untouched).
- Deed Transfer: "Deed Letter" opens deed-transfer-letter.html filled in (localStorage hand-off, never the URL).
- dev-server.mjs decodes %20 like Pages. Full suite 4330 passed / 0 failed across 59 suites.

## 2026-10-12: Guides cleanup (audit of 44 pages, 11 maps, 45 PDFs)

- Prices to the tool (his ruling): Eternal Rest plaque $625, Terrace ossuary engraving $715, ECL vase $375.
- Binding rules applied: no "no cost to file your wishes" (Pre-Planning, Who Decides); the crematory /
  transfers / family-owned paragraph next to cremation prices (one-line PDF version where pages are capped);
  21 third-person "family service director" lines now first person; hub blurbs without em dashes.
- guides.html?family hides the Quote Tool link and the three letter tools. "Chapel of Memories" everywhere
  family-facing. WTDF footer shows the BW line (families call BW there, not Martice).
- Phone fit for six pages; vault guide photos 14.1 MB -> 1.0 MB; 125 dead files removed (list in 36e16f9b).
- NOTE: build_guides_page.py is stale (aborts on the current hub markup); guides.html is hand-maintained now.
- NOTE: verify_walkthrough.mjs COM crashes in headless (window.bwWalkthrough) on main too; not from this change.
- Open: vault-guide.html still on the old template (full move needs a design preview first).

## 2026-10-15/16: Second Right labels, worksheets, ACH typos, deed letter, GA flowers

- Cemetery Quote: Second/Third Right lines no longer print "(½ space)" / "(½ ECF)" (the PDF font has no ½,
  so it printed as a gap). They read "Second Right – Garden 21 – Garden of Prayer" / "Second Right – ECF". (16bee666)
- Cemetery Property worksheet: the two "who is it for" sections merged into one with room for two people;
  bank info is asked for after the DocuSign goes out. Clear form button on all four worksheets.
- RIC ACH form: six template typos fixed (Routing, may be, once, default, month, card sentence order).
- Deed transfer letter: "Value per Space" next to the combined value when more than one space is picked.
- GA import: custom line items can be routed to Page 3 Flowers (pre-selected for flower/floral lines).
- Full suite 4340 passed / 0 failed across 59 suites.

## 2026-10-22/26: Ground inurnment O&C by placement and container

- Ground inurnment O&C is no longer one $875 fee (his rule, 10/22). Urn garden (Lake, Rose, Court of Honor,
  Garden of Verses): $875 with or without an urn vault. Lawn space with a separate urn vault or a cremation
  vault setting: $985, new key OC:ground_inurnment_vault (price list eff. 09/08/2026, "Placement of Urn in
  Lawn Space"). Lawn space with a combination urn vault: $875 (his practice; no printed price).
- Why: the 2026-07-31 change (290ece8f) set every ground inurnment to $875, so lawn spaces with a separate
  urn vault were quoted $110 low. A read-only scan of saved quotes and contracts since 7/31 found 12.
- Cemetery Quote: two O&C boxes; the quote corrects a wrong pairing itself and says why. Standard Urn
  bundle $2,730 in a lawn space, $2,620 in an urn garden; comparison panel follows the garden.
- At-Need: quick-fill offers both rates, and warns on an urn vault with $875 outside an urn garden.
- The $985 line reads "Ground Inurnment – Lawn Space": a label with "vault" in it is sorted as a vault.
- prices.json regenerated (build-prices.py + sync-prices); only the new key moved. (b1b090e7)
- New tests/test-ground-inurnment-oc.mjs. Full suite 61/61 suites green.

## 2026-10-26: Passare + Batesville price sync, catalogs, Artful Ashes

- Read Passare's funeral price list (319 items, read only, nothing saved) and Batesville's showroom
  catalog with BW retail prices, and checked both against GPL-April-2026.
- Quote tool: Virgo caskets $1,470/$1,555 -> $1,995 (Batesville). New: 6 Scorpio caskets $1,695,
  Trayview 27 $680 and Trayview 20 $610. Engraving to Passare: Options Custom $95, Non Options
  Standard $165. 21 caskets + 5 urns no longer in Batesville's catalog carry a red "no longer in
  Batesville catalog" tag in search (still pickable for old quotes).
- Quote tool: 38 non-Batesville urns/keepsakes from Passare (Granville, Halo, Interlude, Raku, ...) show
  "Passare price list" in place of an item #. Memorial Merchandise gained Keepsakes & Jewelry
  (Artful Ashes), Catering per guest, Rosary/Crucifix, Stationery extras, and White Dove Release
  (tax-exempt, as in Passare). Every existing urn matched Batesville to the cent.
- Receiving of Remains stays $3,130. Passare and the GPL both say $3,165; Martice re-confirmed
  "gpl is wrong" 10/26. Passare's entry is the one to fix.
- Catalogs: Scorpio + Trayview cards with Batesville photos (in D:\Property Cards\Batesville Product
  Images and INDEX.csv); Virgo at $1,995. The 26 discontinued SKUs are marked data_status=discontinued
  in INDEX.csv and every builder now skips them (wood/urn builders also drop the preserved card).
  Counts: metal 127, wood 62, all 189, urns 154, keepsakes 104, cremation 31. Keepsakes lost its
  one-item Wind Chimes section.
- Artful Ashes Heart/Orb/Star ($275) in Keepsakes and a new urn-catalog Section 5 "Artful Ashes Glass
  Memorials" with the Orb Urn ($285), photos from Martice's E:\Downloads\ArtfulAshes (skipped the
  engraved-name and certificate shots). Cards carry data-vendor="artful-ashes"; verify_catalogs accepts
  that in place of a SKU. Urn/keepsake footer: "Urns by Batesville and Artful Ashes."
- Builder fixes: build_metal_caskets.py emits the Compare toggle (a rebuild used to strip it);
  build_all_caskets.py matches the wood count by pattern (it hard-coded "63 caskets").
- All six catalog PDFs rebuilt. price-index golden regenerated: 7 prices moved (5 Virgo, 2 engraving),
  74 items added, nothing else. Full suite green apart from that fixture before regeneration.

## 2026-10-27: PCM catalog "Design Your Lettering"

- New section in pcm-design-catalog.html (also in ?family view): a marker layout builder. One-name
  or companion layout with the lines PCM's proofs use (top line, first names, last/family name,
  dates, a line under each name, center line); every line gets its own style (62) and case (as
  typed, ALL CAPS, Small Caps). Dates are typed once (6/21/1938, June 21 1938, 1938...) and shown
  full, abbreviated (Sept., Jan.) or years only, on one line, stacked, or Born/Died; a blank date of
  death (pre-arrangement) ends the line on the dash. Five starting points (Classic, Script names,
  Modern, All capitals, Old World). Gentle notes for script on dates, script in capitals, long script.
- The marker is drawn on a canvas at 24x12 or 44x14 proportions on black, gray, red or brown granite.
  Download gives a 2400 px PNG of that drawing plus a key (each line's style, case, date format, how
  close the look-alike is); Share uses the phone's share sheet; Print puts the same picture on a sheet
  of its own (Save as PDF named after the family). Kept in this browser's localStorage only; nothing
  is sent anywhere or put in a link. "Start over" clears it.
- The 62-style grid compares any one line ("Compare styles" on a line, or the Compare dropdown): every
  card shows that line in its style, with "Use for dates" etc., an "In use" tag and a short list.
  Kind chips (classic serif, script, sans, capitals, decorative, short list); page search finds styles
  by name ("trajan").
- Research behind it: 48 of PCM's own full-colour proofs nearly all mix styles (capitals surname,
  script or roman first names, plain dates, small italic phrase); consumer headstone designers mostly
  allow one font for the whole inscription. Legibility guidance (block/roman for names and dates on
  flat markers, script for a short line) is what the notes say.
- Styles: the 50 in PCM's 2011 book (Font Styles pp 109-113, E:\Downloads\Fonts.pdf) plus 12 only on
  designmemorials.com/fonts-lettering (Berling, Brassboard, Brighton, Century Schoolbook, Hebrew,
  Michelangelo, Nanum Brush Script, New Cicle, Not Mary Kate, Nunito Sans, Ornamental, Zurich).
  Michelangelo has no sample anywhere (PCM's own site shows a stand-in), so its card says to ask.
- PCM's fonts are commercial and the repo is public, so they are NOT here. Each style previews in a
  free look-alike (58 families, OFL / Apache / GUST, fonts/lettering/LICENSES.md), picked by eye on
  side-by-side sheets against PCM's alphabet. Every card says "Same font" (2), "Very close" (14) or
  "Similar style" and shows PCM's real alphabet under the preview (pcm-lettering-images/).
- PCM's own sampler is partly broken: Accolade, Bible Script, Eras, Tiffany fall back to a stand-in,
  Michelangelo is Andale Mono, Century/Corsiva/Phyllis/Zurich Calligraphic show another font. The book
  is the reference wherever it has the style.
- Data: data/pcm-lettering.json. Fonts + images: scripts/prep_pcm_lettering.py (alphabet strips cut by
  scratch/pcm-fonts/crop_book.py, site samples by scratch/pcm-fonts/site_peek.mjs). Page:
  scripts/build_pcm_catalog.py. Grid fonts load per card as it scrolls in; an ordinary print of the
  catalog leaves the section out.
- New tests/test-pcm-lettering.mjs (70). verify_pcm_catalog section order now includes sec-lettering.

### Same day, round 2: PCM granites and engraving styles

- Stone choices are now Martice's four PCM granites, drawn from PCM's own swatch photos
  (pcm-granite-images/, from the granite booklet's designmemorials.com swatches): Barrell Gray
  (the default), Absolute Black, Bahama Blue, Sentinel Red. No brown, per Martice.
- New Engraving picker with the eight styles on PCM's "Engraving Styles" pages (2020 book pp 98-99),
  named as the book names them: cut-in with an outlined border; cut-in on a frosted panel; raised
  polish outlined with a double border; raised polish outlined on a frosted panel; raised polish on
  a cut-in panel; cut-in with a raised polish outline; frosted outlined with a double border; gold
  leaf. Each has a one-line plain explanation.
- Lettering color now follows granite + engraving, the way PCM's own examples look: removing polish
  lightens granite (PCM glossary: frosted panel = "removing polish to produce a contrasting
  surface"), so frosted panels and frosted letters read lighter; cut letters on Barrell Gray are
  filled black (the book's Barrell Gray example); raised polish letters keep the stone's own
  polished face; gold is gold. Gentle notes for gold leaf and a polished outline on light granite.
  The comparison cards follow the same colors, with the busy granite softened behind the letters.
- The downloaded picture's key now names the granite and the engraving style.
- Old saved visits (black/gray/red/brown) open on the nearest PCM granite.
- tests/test-pcm-lettering.mjs now 82 (granites offered, engraving names, color per stone and style,
  all eight draw differently, key, gold note).

## 2026-10-31: Vital worksheet prints without on-screen hints

- Browser print of vital-worksheet.html (both "For a Loved One" and "For Myself") no longer carries the
  italic guidance: the certified-copies advice and the keepsake line are now .no-print, and placeholder
  examples ("e.g. 12 years", "Or leave blank", "MM/DD/YYYY") print transparent instead of looking like answers.
  The old #keepsakeNote print sizing rule went with it. Screen view and the fillable PDF are unchanged.
- Verified by printing both modes blank and filled under Playwright: one page each, typed answers still print.

## 2026-11-04: ClearPoint contract rebuilt, cremation authorization + ClearPoint ACH, rental caskets

- ClearPoint contract (CP_PDF_B64.pdf): printed pages byte-identical; every fillable field re-seated on
  its own printed line or box (one Helvetica size per row, amounts right-aligned, no shading or border).
  Junk template defaults removed: Non-Guaranteed was pre-checked, so guaranteed contracts printed BOTH
  boxes; also a stray "30" miles, "Qty - 1" and -3,550.80. New Seller's Number box. BW's page-3 labels
  (URN ALLOWANCE, Motorcycle Escort) kept, per Martice; the Downloads copy is the older ClearPoint form.
- Generator: every box fits (shrinks, then wraps to two lines); Single Payment Amount is positive; the
  cremation fee now prints in the (Specify) rows (it was in TOTAL SERVICES but on no line); the 3-page
  Bonney Watson Crematory Cremation Authorization attaches on cremations with Container and Urn from the
  quote (blank when none); ClearPoint's own ACH form (T6017-05, new CP_ACH_PDF_B64.pdf) is attached and
  filled (name, contract #, phone, date, New, and the monthly debit on a payment plan).
- Rental caskets now go on the Casket row of both the ClearPoint and GA contracts (they were dropped).
- Verified: 50 real FH quotes through the tool, 100/100 ClearPoint and 50/50 GA contracts match the
  quote total to the cent; 15 real ClearPoint contracts re-filled on the new form, every box fits; new
  tests test-clearpoint-fields (72) and test-ga-rental-casket (7), red on the old code; full suite
  4572/0; live files byte-checked on bwquotetool.com and both tests re-run against the live site.

## 2026-11-05: CIRGAS Rev 11/2026 workbook, 11/04/2026 price list items, quote fixes

- CIRGAS: the tool's template is now Martice's CIRGAS_AT_NEED_CEMETERY_CONTRACT_PACKET_REV_11_2026.xlsx.
  New memorial-event questions on both memorial order forms (Anniversary Event Planned? / Unveiling? /
  Witnessed Installation? Yes/No/Maybe + Requested event date) are on the CIRGAS tab and fill in; the
  upright form's Inscription / Special / Installation boxes moved (F19 / F25 / F29). Rev 11 bug fixed in
  the tool's copy AND the master in Downloads: inserting the rows shifted the Flat form's Property Location
  and FSD formulas onto empty cells (G45 / Y9 -> G42 / Y6). Typo "an Witnessed" -> "a Witnessed".
- CIRGAS fixes found while testing: the memorial order's PHONE line printed the purchaser's email and the
  flat form's EMAIL line printed the FSD (template formulas were crossed); the Flat/Upright choice was not
  saved, so a saved Upright contract reloaded as Flat.
- Cemetery quote, from the Cemetery Merchandise & Services Price List eff. 11/04/2026: Specialty Witness
  Placement $650/$775 (replaces the standard witness fee that day), Memorial Unveiling $250/$350,
  Anniversary Gathering $395/$495, Mausoleum Inurnment $985 (new OC:mausoleum_inurnment in prices.json,
  sync-prices and the map's build-prices.py), cemetery disinterment/disinurnment ($4,625 / $3,525 /
  $3,525 / $1,645 / $1,045, CIRGAS "Other" line), Wilbert Way set-up + $575 oversized fee, #2/#3 Oversize
  Monarch vaults, Gorham scroll $925, Rose Urn Garden scroll #952 $745, install-only flat bronze $495,
  monobars #5015/#5103/#6031 $1,760 and the Court O niche monobars, bronze per-character/word/line
  charges, renamed bronze and vase lines, Garden of Verses scroll $355 -> $335, VA Match 1 Space 2 Bronze
  $3,985 (Martice: $495 install). Tax treatment confirmed by Martice.
- Two dead controls fixed: Bronze Add-Ons (emblems, proof revision, extra words) were never billed; the
  3rd-party witness amount row never appeared. 3rd party now takes a second piece and vase blocks
  ($350 + $175), one combined inspection line and one $250 admin per order, and $650/$775 witness buttons.
- NOT changed, pending management: the granite-base totals (2nd Right, Single 28x16, Expressions 28x16)
  and the five discontinued vaults still printed on the price list (kept out of the tool).
- Verified: CIRGAS packets recalculated and rendered in Excel; new-item suite 64/64, CIRGAS UI 11/11;
  tests updated: prices-source (10th O&C label), discontinued-vaults (23 vault options), price-index
  golden (950 items).

## 2026-11-05: Rebuilt RIC (SSN version) in the quote tool, for Martice only

- Martice's RIC tab now makes the rebuilt RIC: today's wording, redrawn clean, with real boxes for
  city/state/zip and the signing dates (new template pdf-templates/embedded/RIC_REBUILT_PDF.pdf = the
  SSN version reviewed in October). Every other FSD keeps today's RIC until Ray approves the switch
  for everyone ("rays approval is to fully replace it with the current ric and all fsds not me").
  Gate: bwRicUseRebuilt() = signed in as martice + a RIC-tab switch only he sees (on by default).
- On the rebuilt form the tool fills the City/State/Zip and Signed/Accepted day-month-year boxes
  instead of drawing text on the page, writes "$" on the 31 money boxes (the form prints none), fits
  each box to its text, fills the O/C and Recording descriptions, and carries the RIC fixes that were
  on hold: real finance charge and total sale price on interest plans, the ACH note only on payment
  plans, Contract No, the conveyance name and address, phone format, remarks/email fitted by width.
- Other FSDs: proven unchanged. The same three RICs (0% plan, interest plan, paid in full) made by
  another FSD on this code and on the previous commit were identical, every page and all 146 boxes.
- Verified: rendered and looked at all three; real Acrobat read every box; tests/test-ric-rebuilt.mjs
  (22) new, test-ric-remarks-fit.mjs (28) now signs in as Martice; full suite 4634/0 across 67.

## 2026-11-06: Niche and crypt spaces picked from MIS availability

- Quote tool, Burial Space panel: under Columbarium and Mausoleum a new Space / Crypt dropdown lists
  every open space in the chosen building with its MIS price (Property Cards session's live pull of
  11/06/2026: every Available / Un-Sold space). Picking one fills Price, Qty 1 and Location; a typed
  price still works. 1,088 spaces; $0 MIS rows left out (the note counts them).
- Rulings 11/06: the 26 cents-priced rows (COH B/C/D, COM A-183/184, GCM 2R D-7/8) are half-price
  entries, listed with "verify price in MIS"; Garden of Verses niches are children's spaces, left out;
  MVC E-INT Level ED 2/3 and the island D/E doubles carry 4 rights (shown on the quote); ROAC D-INT D-5
  stays $14,995 (8/1 ruling reaffirmed; MIS still says $16,495, kept as a reported override); tool's
  rounded-up ECF is right. Added Lake Cremation Garden and Lake Urn Boulder Garden niches.
- Refresh: re-pull MIS, then node scripts/build-space-inventory.mjs <csv folder> <date>.
- Verified: tests/test-space-dropdowns.mjs (70) new, test-niche-maus-type 89/0 and eight related
  suites green; panel screenshot looked at.

## 2026-11-07: Cremation authorization signatures box

- "Number of Signatures Required ___ of ___" on the Cremation Authorization and Disposition Form (GA template
  pages 9-11, also attached to ClearPoint cremation contracts) now prints both numbers at 9 pt, centered. The second
  box was 12 pt, left-aligned. Template-only change (incremental update); the fill code is unchanged.
- Verified: rendered "2 of 3" through pdf-lib and in a real ClearPoint cremation contract; test-clearpoint-fields 72,
  test-clearpoint-nojs 27, test-ga-rental-casket 7, all passing.

## 2026-11-09: Accented letters in quote PDFs

- The brand fonts embedded in the family quote PDF and the Family Packet cover are subsets that leave out some
  accented letters (Ñ, ú and similar). Those letters used to print blank: "José Ñúñez" came out "José  ñez". They now
  print as the plain letter (Ñ -> N, ú -> u) via `_fqGlyphFitter`; letters the fonts have (é, ñ) are unchanged, and
  only characters with no plain form (emoji) are dropped. The Print view was never affected.
- Verified: rendered a quote PDF and a Family Packet cover for "José Ñúñez-O'Brien · Nguyễn Văn" (reads "José
  Nuñez-O'Brien · Nguyen Van", no blanks); test-fq-pdf-vs-print builds all three quote types. test-fq-subtotal-print
  has 3 failures on the Combined summary panel that fail identically without this change.

## 2026-11-11: Burial Vault Guide rebuilt as a presentation

- vault-guide.html is now a slide-style presentation shown to families on a screen: What happens over
  time (three drawn graves, nothing / plain concrete box / lined sealed vault, with Play and a burial-day
  to many-years slider), Three Levels, Compare the Vaults (grid, filters, side by side, detail view),
  Personalized Lids, Urn Vaults, At the Graveside (four real service photos, step through or Play), All
  Prices. Slide dots, PageDown/PageUp, Full screen button; slides scale to large monitors. ?family hides
  All Guides and the footer. The long text stays in the page for print only.
- Vault facts from wilbert.com product pages: reinforcement and liner per vault; levels renamed to
  Wilbert's Premium / Standard / Basic. Monticello is lined (HIPS) and has no nameplate; Salute is the
  Monticello's veterans' version. Warranty years from Wilbert licensee sites (wilbert.com no longer lists
  them): Wilbert Bronze 100, Triunes 75, Venetian 65, Continental 55, Monticello / Tribute / Salute 50
  (last two per Martice). Urn vaults: none shown.
- Wording rule (FTC Funeral Rule 16 CFR 453.4(e)(2)): vaults "resist water", never "keep water out",
  "watertight" or "no change". Old "keeps water out" and "as much as you can do to protect a casket"
  lines removed.
- Prices unchanged; all 20 checked against the 11/04/2026 price list and the tool's qVault list.
- Photos: Wilbert's (cleared for use by Martice) from wilbert.com and wilbertprecast.com, names printed on
  two lids painted out; two of ours from D:\Cemetery Photos Misc, cropped below the marker rows.
- Family PDF (Burial Vault Guide.pdf) is now a photo + price sheet, four vaults to a page, 5 pages, exact
  prices (this guide only); verify_guide_pages cap 5 and a new price-sheet check.
- Verified: 200-check Playwright run (laptop + phone, every control, ?family, print), verify_guide_pages,
  verify_family_type, verify_print_header, verify_table_alignment, verify_photo_first all passing; slide
  fit checked at 1024x768 to 2560x1440.

## 2026-11-12: Batesville price check (Grey Doeskin $1,610)

- Checked Batesville_Prices_2026-11-12.csv (694 items) against all 500 Batesville item prices in the quote tool
  (caskets, urns, rental caskets, cremation and alternative containers, tribute panels, kits, LifeStories, flag
  cases). Only one had changed: Grey Doeskin Oval Cut Top #147970, $1,600 -> $1,610. Missing items were not added,
  per Martice.
- Changed in `index.html` (CASKET_DATA + `#fhCremContainer`), the golden price index, `all-caskets.html`,
  `wood-caskets.html`, `cremation-containers-rental-caskets.html` and `cremation-guide.html`; rebuilt All Caskets,
  Wood Caskets and Cremation Containers and Rental Caskets PDFs. INDEX.csv on D: updated too so catalog rebuilds
  keep $1,610. Commit f99b6109.
- Verified: syntax check clean, test-price-index-golden 6/6, in-page read shows $1,610 in all three places,
  verify_catalogs ALL PAGES OK, rebuilt PDFs read $1,610.00.

## 2026-11-13: RIC + GA contract fixes (Woicik, Binder)

- From Martice's ops session after hand-patching the Woicik RIC and the Binder GA. Commit 9a7ac715.
- RIC Rules page printed the address, city, state, zip and phone BLANK in his viewer: the Rules and ACH forms were
  drawn with the main contract's embedded Helvetica, which left a font with no name. Each attached form now
  embeds its own font (Rules = Times-Roman, like the purchaser line). Affected every counselor's RIC.
- Paid-in-full RIC: method defaults to Check, a leftover ACH prints as Check, ACH page left off ("we don't do
  ACH for full payments on RICs"). Old and rebuilt forms.
- Other Merchandise: final-date inscription prints "Final Inscription"; an alert before the download names any
  description still too long for its box. Marker row keeps "Group 1 Non-Tariffed" (was a bare "Non-Tariffed").
- Rebuilt RIC remarks: "For the benefit of <name>." + "Marker color: <color>." (new Marker Color field) + typed
  remarks. Old form remarks unchanged.
- GA: custom lines the mapper already places are no longer offered for assignment (Binder's FD time was counted
  twice, +$205). New disposition "Other (body donation)" ticks Check Box45. Shelter of Remains still folds into
  Other Preparations per the 2026-06-22 addendum, pending his ruling.
- Contract Date on the RIC tab already drives every RIC date; redate by regenerating.
- Verified: syntax check clean; test-ric-woicik-round 35/35, test-ga-custom-autoplaced 8/8 (fails on the old
  code), test-ga-rental-casket, test-ric-line-qty, test-ric-rebuilt, test-ric-remarks-fit all passing; rendered
  pages checked. NOT checked in Acrobat yet.

## 2026-11-14: RIC long lines, ACH day box, ACH remark rule, ClearPoint double count

- Acrobat check of the 11/13 round: the Rules page now shows the address, city, state, zip, phone and dates.
- RIC long descriptions: no longer cut off (or an empty box with an overflow "+" in Acrobat). A description too
  long for one line prints whole on two lines in its row; that row is printed onto the page because Acrobat
  redraws text boxes itself and cannot fit two lines in an ~11 pt row. Still too long at 4.5 pt: warned.
- ACH page "20th of the month" box printed unchecked in Acrobat on every financed RIC set to the 20th (all
  counselors): it shared the field name "Check Box8" with RIC page 1. Renamed on the ACH copy.
- Ruling (Martice): "ACH bank withdrawals required..." prints when a 0% plan is selected or any discount is on
  the contract; not on an interest plan or paid in full without a discount. Both forms.
- ClearPoint custom-item review had the same double count as GA ($205 over on a test quote). Fixed the same way.
- Randy on the old RIC is intended: the rebuilt RIC stays Martice-only until Ray approves it.
- Verified: syntax check clean; test-ric-woicik-round 53/53, test-ga-custom-autoplaced 11/11 (CP case fails on the
  old code), test-ric-remarks-fit 28/28, test-ric-rebuilt, test-ric-line-qty, test-ga-rental-casket,
  test-clearpoint-fields, test-clearpoint-nojs all passing; Acrobat checked by eye.
- Open: paid-in-full + discount prints the ACH line but still defaults to Check with no ACH page; Martice to say
  which. GA Shelter of Remains still folds into Other Preparations (2026-06-22 addendum) pending his ruling.

## 2026-11-18: Catalogs: every Passare-priced urn, Artful Ashes galleries, casket filters

- Rule (Martice): a urn gets a catalog card only if we price it in Passare; photos when we have them. Passare's urn
  list (read 11/18, read-only) matches the quote tool exactly.
- Added Granville Signature (Horizontal, Vertical, Memento Keepsake, Memento Frame) and Classic (Horizontal,
  Keepsake) with design galleries, plus Oberg American Pride / Grecian Blue Brass / Blue Loving Doves urns, hearts,
  token and keepsake. Photos from the vendor PDFs in Downloads (Granville brochures; Raj catalog = Oberg's product
  numbers). Signature Vertical holds 165 cu in. American Pride Keepsake = the small urn, not the heart (his ruling).
- 21 priced urns with no photo show a "Photo coming soon" tile (data-photo="pending"). Martice photographs them
  11/19; drop <item>.jpg in scratch/urn-photos/ and rerun `python scripts/vendor_urn_cards.py` +
  `node scripts/build_catalog_pdfs.mjs urns-guide keepsake-urns-guide`.
- Shipped with it: the 11/16 Artful Ashes color galleries and the casket filters (Size, Finish, Wood Tone, Stain,
  Interior, Features, oversize tags).
- Counts: 180 urns, 112 keepsakes. All five catalog PDFs rebuilt.
- Verified: verify_catalogs 6/6 OK, test-catalog-filter-print 124/124, syntax check clean, screenshots checked.
- Not in this push: the quote tool's oversize casket line, the "more than 70 acres" guide edits and the Planning
  Ahead presentation (all still uncommitted in worktree elegant-ramanujan-d1be89). Cremation Guide.pdf is stale
  against its page on main (pre-existing).

## 2026-11-20: Garden of Meditation niche bundle: Interlude Urn $665

- The Meditation-only Interlude Urn row in the Granite Front Niche Arrangement billed $655. Passare, Ray's price
  list and the funeral-side urn list all say $665 (Martice, relayed 11/18 from the Property Cards session). The
  label, the calc and the comment now say $665.
- Verified: syntax check clean; read-only Playwright quote for 2 Meditation niches billed "Interlude Urn x2"
  $1,330, taxable; test-niche-maus-type, test-prices-source, test-september-promo, test-space-dropdowns all pass.

## 2026-11-21: RIC financing fixes (Ray: "could not get the financing portion to work")

- Ray texted 11/20 that Laura approved the new forms but the RIC financing would not work. Stress test: 31 tool cases
  plus the fillable filled by hand in real Acrobat. Commit fdc723ef.
- Root cause on the forms: the Number of Payments and APR dropdowns did not commit on pick. Picking 60 months or 6%
  recalculated nothing until you clicked elsewhere. Fixed (Ff CommitOnSelChange) in both tool RIC templates
  (RIC_REBUILT_PDF, RIC_PDF_B64; manifest updated) and in fixed copies of the fillable RICs (scratch, local; Downloads
  not replaced yet). The fillable build (scratch/ric-rebuild/fillable.py) now sets it.
- Tool RIC: APR box prints 4.50 (was 5.00); down = total no longer prints "24 x $0.00"; a cleared Number of Payments
  no longer falls back to the quote's plan; a 0% plan typed on the RIC tab defaults to ACH; first-payment month-end
  rollover (Dec 30 gave Mar 10); imported down payment rounded to the cent.
- Total of Payments = exact payment x months, per Accounting's FINANCING CALCULATOR.xlsx and PHX - FINANCING TERMS
  (no rounding). Rulings: keep the exact formula (not the 7-place factors, 0-4 cents apart); APR stays the plan
  rate even with the first payment about two months out.
- Verified: syntax check clean; test-ric-financing 31/31 (5 break on the old code), test-ric-remarks-fit 28,
  test-ric-woicik-round 53, test-ric-rebuilt 22, test-ric-line-qty 26; Acrobat by hand on the fillable (before and
  after); generated RIC carries the commit flag.

## 2026-11-21: Bronze Markers guide: base sizes match the 11/04 price list

- Found by the Memorial Designer session (the designer already follows the price list). Every change below is
  against scratch/review-1104/pricelist.txt.
- 56x16 bronze companion: base is 60x20, not 64x20 (B181/B182; Martice confirmed 11/21). Fixed in the scale-guide
  tile label, its drawn base (295px to 276px wide, same 4.6px/inch as the rest) and the two-graves rules paragraph.
- Two 24x12 government bronzes on one base across two graves: 54x16 no vase / 62x16 with a vase core (B168/B169),
  was 60x16 / 64x20 with a 6" vase hole. Martice ruled: follow the price list.
- Two 24x12 government bronzes on one base in one grave (two rights): now 28x30 no vase or 28x38 with a vase core
  (B165/B166), was 28x38 only. Martice ruled: list both.
- 60x20 bronze companion on a 64x24 base (B183/B184) added to the two-graves rules. It was priced in the table but
  missing from the sizes; Martice: it's a companion, too big for one grave.
- Bronze Markers.pdf rebuilt (5pp, unchanged length). Verified: verify_guides_page ALL OK; page and PDF pages 2-3
  rendered and checked by eye; old sizes (64x20, 60x16) gone from the PDF text.

## 2026-11-21: Memorial Designer merged (staff only)

- Branch upright-visualizer (9f5551db..8a71ec2b) merged to main. memorial-designer.html: 3D upright headstones and
  flat granite and bronze markers with full installed price, import to the cemetery quote (sidebar item in
  index.html). three.js 0.160 vendored in vendor/three/; textures and photos in upright-images/.
- Staff only: gated by the quote tool sign-in, no guides.html card, no family link.
- Verified on the merged tree: syntax check clean (index.html, designer module, import map), test-memorial-designer
  239/239, verify_guides_page ALL OK, designer rendered and looked at; signed out it shows only the Staff only gate.

## 2026-11-21: Planning Ahead presentation (unlinked, laptop on a TV)

- New page planning-ahead.html + planning-ahead-images/ (66 photos). Martice's on-screen pre-need presentation,
  funeral and cemetery. Opened by URL only: no guides.html card, no family link. No prices, no PDF.
- Opening: "What brings you in today?" picks a track (already have a place here, family already resting here,
  planning for Mom or Dad, just the funeral side, starting from scratch, just looking at one thing), then "Have you
  done this before?". Keys 1-6 on Home pick a track; Change keeps every answer. Cemetery first, then the funeral side.
- Picture questions feed the Circle of Protection wheel and a results screen: the plan in plain words per person,
  Faith and tradition (17 tradition guides, each partner their own), Still to decide, and the matching reading guides
  opened on screen. Owners get "Already yours"; family pins and a tour pause on the 2025 King County aerial.
- Explainers: How planning ahead works (funeral home vs cemetery; GA guaranteed, cash advances at the time, ClearPoint
  doesn't lock prices, cemetery purchases ahead of time are always locked, pay both together), a full Inman section,
  side by sides (ground vs mausoleum, estate vs single space, urn garden vs full space, flat vs upright, glass vs
  granite), Flowers at the grave (Love's Buds & Blooms floral placement), Tahoma National.
- Photo rules held: real photos for cemetery property (the lawn crypt cutaway is the one drawing he asked for), real
  markers only (Moon, Dydasco, Baker, uprights), no flag leads. Outside photos: Return Home (terramation partner),
  the Lee upright from designmemorials.com, three Buds & Blooms bouquets from her site. Martice OK'd all for the site.
- Guide edits: "more than 70 acres" in cemetery-property-guide and terramation-guide; markers-guide benches line now
  "Sections 6 and 23, select areas of Section 20, and family estates" (Rose Urn Garden benches are a different type).
  Their four PDFs rebuilt (text and page counts unchanged; the edits sit in web-only sections).
- Verified: syntax check clean; 13 Playwright scripts, 170 checks, all pass; crop audit of all 157 photo boxes,
  flagged ones looked at and fixed; screens checked by eye at 1920x1080.

## 2026-11-22: Planning Ahead: photo library, real markers, 25 family scenarios

- Photos from the office photo library and Martice's marker photos (D:\Cemetery Photos Misc\Markers): pro shots
  for the SeaTac chapel, stained glass and the park's big trees; the new Mountain View island; a row of uprights
  in the gardens; a memorial bench. Every marker is now a real one installed at the park: bronze on granite
  (2026 photo), flat granite, companion, side by side (PCM example set). No catalog, digital or proof markers.
  Moon/Baker/Dydasco/Eshete packet photos removed (quality; the Dydasco "bronze" was granite with a photo).
- Added "Sharing a family grave" (an urn as an added right in Mom's or Dad's grave: casket + up to two urns, each with its own
  opening and closing, recording and usually an urn vault) as a place card, an owner card and a guide.
- Walked 26 real, anonymized family scenarios (from the Property Cards logs) through the presentation. Fixes:
  the Mom or Dad track asks what they already have here; "already in the family" when it isn't theirs;
  "The marker that's already there, add the final date"; niche rights (most hold two, the Mountain View island
  family niches four, Veterans Court of Honor one); "Plan for someone else too" keeps the first plan on screen;
  a family can have more than one service; a rental casket goes with an urn (not "pick one"); nothing kept at
  home says "here at the park"; "What matters most to them" grammar.
- Verified: syntax check clean; 13 Playwright scripts, 170 checks; both scenario walks (8 + 18) clean; crop
  audit; screens checked by eye at 1920x1080.

## 2026-11-22: Quote tool sidebar: Planning Ahead link

- Resources group: new "Planning Ahead" item under Family Guides & Resources, opens planning-ahead.html in a new
  tab (shield icon, for the Circle of Protection). The presentation itself stays unlinked from family-facing pages.
- Verified: syntax check clean (9 blocks); link present under Resources with its icon drawn; no page errors.

## 2026-11-22: Memorial Designer: compare sizes, quote tool colors and print, sidebar

- Compare sizes rebuilt (Martice: the old cards "doesn't actually help compare at all"). Side by side: every size
  in one drawing at one scale, sized to fill the pane (uprights on a shared ground with 1/2/3 ft lines; flats with
  a 1 foot scale bar), price under each, tap to pick. Overlay: every outline stacked on the current pick, which
  always stays in. Bronze opens on the pick's own group; VA sizes say which one they are. Scrolls on a phone.
- Chrome moved off BW navy #466e86 onto the quote tool's slate ramp (#1c2c36 / #273d4a, index.html :root).
- Print is now the quote tool's own quote sheet (_fqSheetCSS look): slate masthead, orange keyline, estimated-total
  band, the 3D still and measured drawing, line items, tax and total, the same note, advisor footer (from the quote
  tool that opened the designer). Local woff fonts preloaded (no Type3), fitted to one Letter page.
- Sidebar: Memorial Designer moved from Cemetery to the end of Resources (after Planning Ahead, rebased on 9aead866).
- Verified: syntax clean (index.html 9 blocks, designer module), test-memorial-designer 248/248 (worktree copy
  scratch/bronze-fix, the main checkout copy is the old 239), every compare state at 1400 and 390 wide, print PDFs
  for upright/granite/bronze all one page, sidebar rendered.

## 2026-11-25: Planning Ahead: a clear end to the visit, on-screen Back, photos that fit

- New end of the visit (his framing: "a visual ice breaker and to make sure we're covering everything fully"):
  "Let's go over your plan" lists every piece of the Circle of Protection, cemetery first, the family's picks
  highlighted; each row gets Covered / Still thinking / Not for us (brand navy / orange / gray) and the wheel shows
  the marks with "N of M talked through". Then "Did we miss anything?" (five open questions) and "Here's what we'll
  do next" (see it in person, the quote, who decides, signing). The 14-guide walk-through is gone from the screen.
- "Print my sheet": an FSD-only sheet (print stylesheet, never shown on the TV): talking points, what's often
  missed and what to pull up next for each piece, paying rules, and an "About your family" fill-in. No prices,
  no links. Talking points drawn only from the guides and his rulings; he approved them.
- On-screen Back beside Next on every question, guide, the plan, the wheel, the library and the end screens.
- Photos that didn't fit: Pacific Islander guide now shows the Garden of Prayer (Garden 21) and an empty graveside
  set-up instead of a graveside crowd; Korean guide shows the Korean community monument in Gethsemane; the
  private family burial no longer leads with a flag-draped vault. All from the office photo library's By Garden set.
- Verified: syntax check clean; 13 Playwright scripts (170 checks) + ending.mjs (31) + back checks (15), all pass,
  no console errors; crop audit; screens and the printed sheet checked by eye.

## 2026-11-26: Contract fixes from the 40 conversion tests (SharePoint app work)

- 40 real saved contracts / FH quotes (names stripped) run through the tool on fake Firebase and compared with the
  Power App's written maps. Each bug was proven on a saved record before fixing (Martice: "make sure the 535 is
  actually a double charge"). Commit 6ba9c829.
- GA + ClearPoint: "Limited Preparation for Viewing Un-Embalmed" (one $535 GPL line) was counted as prep and again as
  visitation: contracts $535 over the quote. Visitation now skips it. No saved GA/CP contract had it; 4 saved FH
  quotes did, none contracted.
- GA + ClearPoint: urns a package named by product ("Grecian Blue", "... Heart", "... Token") were dropped ($435
  short, tax still charged). New bwIsUrnLine (urn / keepsake words / URN_DATA product). ClearPoint Keepsake Transfer
  looks up the transfer service only.
- RIC: "(Uprights)" tripped the /Right/ test, so row 1 printed blank while its money stayed in the total. Martice:
  Uprights on quotes only, contracts show the location. The real 11/24 contracted RIC with this label printed row 1
  blank: flagged to Martice, not touched.
- CIRGAS import: Open/Close pre-fill no longer picks "Recording Fee – Inurnment" on niche quotes (two saved at-need
  records have it; flagged, not touched).
- Ruling: GA cremation authorization (pp 9-11) only on a Cremation disposition, like ClearPoint; burial GA = 8 pages.
- Not fixed (no record uses it): GA looks for "Transfer of Remains to Keepsakes"; the builder writes "Transfer to
  Keepsakes (×n)".
- Verified: syntax check clean; conversion compares RIC 10/10, CIRGAS 10/10 + 3, ClearPoint 12/12, GA 11/11 on the
  fixed tool; suites test-ric-rebuilt 22, test-ric-line-qty 26, test-ric-financing 31, test-ric-remarks-fit 28,
  test-ric-woicik-round 53, test-clearpoint-fields 72, test-clearpoint-nojs 27, test-ga-custom-autoplaced 11,
  test-ga-rental-casket 7, test-fh-plan-tax 10, test-ground-inurnment-oc 46, test-atneed-commission 57, all pass.


## 2026-11-27: RIC: Contract No left blank, Control # printed larger

- From a real printed RIC (no customer details recorded here). Martice: "Contract number should be blank, control #
  and contract number are different. The ric control# font should be a lot bigger." Commit 882a69c3.
- Quote tool (rebuilt RIC): no longer copies the Control # into Contract No. This reverses the 10/18 choice that
  they were the same number.
- RIC_REBUILT_PDF.pdf: the Control # box went from 14 pt to 24 pt tall with 18 pt red type, the old RIC's size. The
  tool used to print it at 9 pt. Its built-in script no longer copies into Contract No; the copy into the ACH form's
  "Contract or Control #" box stays. Manifest bytes and sha updated.
- The same Control # fix went into the four RIC fillables in Downloads (Rebuilt, No SSN, both E-Sign). Those files
  are not in the repo. Earlier 11/27 the Rules & Regulations page in those four went from 13.3 x 17.2 in to Letter,
  and the E-Sign pair got the Topaz signing flow (purchaser, co-purchaser, FSD; Start Signing button; I Agree checks
  itself; I Agree/I Decline no longer linked).
- Verified: syntax check clean; a RIC downloaded from the tool shows the Control # at 18 pt and Contract No blank;
  suites test-ric-rebuilt 24, test-ric-remarks-fit 28, test-ric-line-qty 26, test-ric-financing 31,
  test-ric-woicik-round 53, all pass. Not opened in Acrobat itself.

## 2026-11-27: RIC consent page: I Agree and I Decline are separate boxes

- Martice: "fix the i agree box". On the Electronic Document Consent page, each buyer's I Agree and I Decline were
  one check box (same on-state "Yes"), so checking one checked both. Commit e1921ef5.
- Quote tool: both RIC templates (RIC_REBUILT_PDF and today's RIC_PDF_B64) now use the on-states "Agree" and
  "Decline". The fields keep no value. If a value is set, the generator's propagateChildValues strips the boxes'
  appearances and pdf-lib redraws them as "Yes", which brings the bug back (caught by a tool download in testing).
- The four RIC fillables in Downloads got the same fix (not in the repo).
- Verified: test-ric-rebuilt checks separate Agree/Decline boxes on a downloaded RIC for both forms. It fails on
  the old templates and passes now (26). test-ric-remarks-fit 28, test-ric-line-qty 26, test-ric-financing 31,
  test-ric-woicik-round 53 pass. Syntax check clean. Not clicked in Acrobat itself.

## 2026-11-27: Planning Ahead: ideas from a competitor audit, built our way

Audited another company's cemetery selection deck (kept out of the repo) and built the ideas worth having, with
our own words, real WMP photos and facts from our guides only. Nothing copied.
- "When you need it, or before you need it": a side by side now opens "why plan ahead".
- "Everything it takes" on 8 place guides: round real photos of what each choice needs (space, opening and
  closing, vault or "no vault needed", marker or the name on the front), each opening its guide, plus a plain
  comparison line (a condo, a house on a street, your own home, moving in with family).
- "On the day": opening and closing now walks the whole day at the grave (gathering, signing the lid, the
  lowering, helping shovel, closing); new crypt and urn-in-the-ground versions; an "On the day" button on each place.
- Marker sizes drawn to scale (granite, and bronze on its base) with what comes with each kind; a guide for the
  name on a niche or crypt (glass, granite, Garden of Meditation bronze plates, crypt fronts). No prices.
- A 2x2 shortcut on All guides: burial or cremation, in the ground or above it.
- Underground cutaways for a burial vault (now the vault guide's lead picture) and an urn vault, in the same style
  as the lawn crypt drawing. A real family estate photo from the office photo library.
- Verified: syntax check clean; 19 Playwright scripts, 245 checks, no console errors; crop audit; every new
  screen checked by eye at 1920x1080.

## 2026-11-27: Planning Ahead: his live review, round 3

- More than one plan in a visit: tap everyone in the plan (me, a spouse or partner, Mom, Dad, someone else) and it
  runs one plan per couple, Mom and Dad first, with "Next: ..." between them; "Mom and Dad, and us too" on the parents
  track. The two of us now says it works even if the spouse isn't there.
- The tour moved to the end of the questions, with "Go see it now" on the cemetery bridge. Back from a tour of more
  than one place: "Which are still in the running?" to rule some out.
- Plan screen: the wheel starts dim and fills as each piece is talked through; the next row is tagged Up next. The
  wheel names its halves (CEMETERY, FUNERAL HOME) on every screen.
- Memorial choices follow where they rest: benches and uprights only on ground spaces and family estates; flat
  granite only on lawn crypts (his ruling: no bronze there); niche name plates and inscriptions; crypt lettering and
  the bronze name bar. Keepsakes add No and Let the family decide; caskets and urns add Not sure yet.
- Fuller side by sides: burial, cremation or terramation (eight rows incl. timing and the cost, honestly, no numbers)
  and the kinds of services (five rows each). Faith and tradition as plain name tiles. "Keeping it simple" renamed
  "Small and quiet". Value tags on photos bigger and readable.
- Garden of Meditation niches get their own guide from pin 8; Gardens 14 and 15 named on the park map; the
  repeating why-plan screens folded into one side by side with the RCW 68.50.160 line.
- Receptions are in our chapel at cloth-covered tables (his word): reception room wording and photo replaced.
- Photos: Garden 21 first on lawn crypts (cutaway inside), travel icons, a real keepsake table, register book, the
  remodeled chapel, our obituaries page, Legacy Touch pendants (partner), Love's Buds & Blooms arrangements with
  their logo on both flower guides, a real open crypt and engraved crypt front.
- Verified: syntax check clean; 21 Playwright scripts, 293 checks, no console errors; crop audit; screens by eye.
## 2026-11-28: RIC: Control # is not a required field

- Martice 11/27: "dont make it required". Acrobat drew a red required outline around Control # on the RIC the
  tool downloads. Commit 5474ffa7.
- Quote tool: the Required flag is cleared on Control # in both RIC templates (RIC_REBUILT_PDF and today's
  RIC_PDF_B64); manifest re-recorded. The four RIC fillables in Downloads got the same fix earlier (not in the repo).
- Verified: test-ric-rebuilt asserts Control # is not required on a downloaded RIC for both forms (28 pass).
  test-ric-remarks-fit 28, test-ric-line-qty 26, test-ric-financing 31, test-ric-woicik-round 53 pass. Syntax
  check clean. Not opened in Acrobat itself.

## 2026-11-28: Vital Information Worksheet rebuilt from a Passare audit

- Martice 11/27: audit the worksheet with real Passare cases (read only, no notes in Passare, no SSNs), make the
  PDFs and prints one page and easier for FSDs and families; "For Myself" page 2 only for things that aren't on the
  death certificate. 11/28: "get vital information live".
- Audit: 66 recent cases read from Passare's Decedent screen, 16 used as test fills (kept outside the repo). The
  old sheet had no residence county (needed in 14 of 16), no box for the person's own last name at birth (12 of
  66 differed), the spouse on one line (13 of 66 had a birth surname), no "which" for Hispanic Other; the PDF cut
  off long names, address and email, and the For Myself PDF ran 3 pages.
- `vital-worksheet.html`: one design for screen, print and PDF in the family-sheet house look. Each sheet is exactly
  Letter and Ctrl+P prints it as shown. For a Loved One: 1 page. For Myself: page 1 the same in "my" words, page 2
  wishes, where papers are kept, and people to call. Adds county, last name at birth, spouse in parts with birth
  surname, "Other, which?"; order follows Passare's Decedent screen; pick-one rows are radio buttons; long answers
  shrink to fit. SSN box stays typeable (his ruling).
- `scripts/build_vital_worksheets.mjs` prints the page to `pdf-assets/Vital Information - Loved One.pdf` and
  `- Myself.pdf` with a form field over every box (named by data-key); it stops on page-count, footer, cut-off
  label, wrapped choices, em dash or off-limits wording. Save Fillable PDF fills those PDFs from the screen.
- `guides.html`: the card reads in plain words (no at-need/pre-need on screen) with Loved One and Myself downloads.
- Email templates for both versions are in Downloads (not the repo).
- Verified: 16 cases x both versions, every value has a box, nothing lost screen to PDF, 1 and 2 pages every time;
  the only flag is Passare's 38-character formal country name (the box now says "Common country name is fine").
  Syntax check clean; test-family-register 191 pass; verify_guides_page ALL OK; verify_table_alignment clean;
  every PDF and print looked at by eye.

## 2026-11-28: Quote tool: benches, Family Estates and Cascade Court; Eternal Rest ECF $70

- Martice asked for the price-list items the tool couldn't quote (SharePoint mapping): granite benches in the quote
  tool and the Memorial Designer, and the Family Estates and Cascade Court lots. Left out on purpose (his ruling):
  infant Loved and Cherished vaults, oversize vaults and rough box, slants and pillows.
- Benches (price list 11-18-2026, Section 9; PCM 2026 book): pedestal (4 sizes), straight leg (3), curved seat with
  harp legs (3) in Groups 1-4, and the 4-piece garden bench by color (36" and 48"). In the PCM Granite Marker panel
  and Compare panel B; bench line plus its own "- Install" line ($795), both taxable; a note that every bench needs a
  foundation and the Superintendent's OK. 60" pedestal Group 3 is $11,690: PCM prints $1,690, a typo (Martice 11/28,
  "probably a typo fix please"); Group 4 NT runs 1.07x Group 3 at every other size, and 12,515 / 1.0707 = 11,689.
- Family Estates (MIS, Martice 11/28): every space double depth, $15,000 per right top and bottom. 4-Space Lot,
  8 Rights $120,000; 2-Space Lot, 4 Rights $60,000; ECF 15% on top as its own line, like every other garden (one
  switch, FAM_ECF_ON_TOP). The lot letter doesn't set the size; the staff note says to check MIS.
- Cascade Court: estate lot $96,000 + $14,400 ECF = 4 rights, one per plot, plus 0-4 second rights at the standard
  rule (half a plot $12,000 + half its ECF $1,800); single-depth F-C lot $48,000 + $7,200, no second rights.
  Estates never get the half-price 2nd/3rd right rows; the qty row reads "Qty (lots)".
- Memorial Designer: a Bench type (style, size, granite, foundation) with 3D, measured view, compare sizes, print
  sheet, and import into a cemetery quote (At-Need import leaves the Memorial Order alone). Foundation is the
  smallest listed size at least 4" longer and 6" deeper than the seat (no objection from him).
- Eternal Rest Scattering Garden ECF $65 -> $70 (Martice: "70 for quote tool"): quote tool, deed letter, scattering
  guide ($1,430.00 package) and its rebuilt PDF.
- Verified: bench/estate suite 79 pass (all 66 bench rows against the workbook, add/price/remove, PDF, print sheet,
  save and reload on fake Firebase, compare panel, designer import); designer suite 248; deed-transfer 412,
  family-quote-subtotal 41, quote-store 26, price-flag 15, discount-buckets 35, compare-print 112, family-register
  191. test-deed-letter 15/16: its DEED_NICHES miss (Lake niches) is already on main. Syntax check clean.

## 2026-11-28: GA: urns counted once, and no GA on the last family's pricing

- The 10/28 GA fix (left uncommitted in an old worktree) re-applied to today's tool. Commit 0c7faa97.
- Urns: a custom line for an urn the catalog doesn't carry was counted twice (urn row and the custom-item review;
  one real GA came out $1,295 over its quote). Caskets named Auburn / Burnished / Saturn and the Vanderbur Urn Vault
  plate were also read as urns. Now the urn row takes the picker's "Urn:" lines and urns a package names by product
  (the 11/26 rule, kept); "urn" inside another word counts only when the urn catalog names it (Cooper Burnished
  Gold). Custom lines go through the review only, which gets a "Page 1 - Urn" choice, picked first for a custom urn
  or keepsake. Custom engraving and urn allowance lines are no longer counted twice either. Tax still comes from
  every line.
- Changed from the 10/28 version: custom lines the mapper already places by keyword (the 11/13 Funeral Director Time
  fix) still go there, not to the review.
- Wrong family: on 10/20 a GA went out with one family's name on the previous family's imported pricing. The
  snapshot now remembers whose quote it is. Generate asks first when the funeral quote open now has changed since
  Import (OK re-imports and keeps the name typed on the GA tab; Cancel makes nothing), or when the Funeral
  Recipient's last name isn't the imported or loaded client's. With a snapshot, the GA no longer reads the live urn
  picker.
- Not fixed (not asked): ClearPoint (_cpPricing) and RIC (_ricPricing) still have the same stale-snapshot pattern.
- Verified: syntax check clean; new test-ga-urn-totals 26 pass (14 of them fail on the old code);
  test-ga-custom-autoplaced 11, test-ga-rental-casket 7, test-advisor-identity 73, test-link-all-modules 34,
  test-saved-status 79 pass. Full run 4789 pass, 1 fail across 71 suites: test-deed-letter (Lake niches, already on main) and
  test-ric-financing (prints no pass count); neither touches GA. One GA PDF made through the tool, page 1
  rasterized: urn row $2,370 (Milan + the custom urn), total $7,923.72 = the quote. Not opened in Acrobat; not
  tried on a real saved contract.

## 2026-11-28: ClearPoint + RIC: no contract on the last family's pricing

- The GA wrong-family guard (0c7faa97) now covers ClearPoint and RIC, which had the same hole: _cpPricing only
  changes on Import, Load or Clear and its totals check compares the snapshot with itself; _ricPricing kept the
  client's name but nothing looked at it.
- Both snapshots now remember whose quote they came from. Generate asks first when the quote open now has changed
  since Import (funeral quote for ClearPoint, cemetery quote for RIC). OK re-imports from the open quote and keeps
  the names typed on the contract tab (RIC also keeps the property-type boxes); Cancel makes nothing and, on the
  RIC, stamps nothing Contracted. It also asks when nobody on the contract shares a last name with the quote's
  client: Funeral Recipient or purchaser on ClearPoint, purchaser or co-purchaser on the RIC. A parent's plan
  quoted under the child buying it is not asked about. A loaded saved contract is not asked about the open quote.
- Paths: generateClearPointContract (the Generate button), generateRICFromTab (both RIC forms, rebuilt and today's,
  go through it), cpImportFromFH, ricImportFromQuote, loadSavedCpContract, loadSavedRicContract.
  generateRICContract (no button calls it) reads the live cemetery quote, not a snapshot, so it has nothing to guard.
- Nothing inside the PDFs changed: no template, field map or fill code touched. GA, CIRGAS and the customer quote
  PDFs untouched.
- Verified: syntax check clean; new test-cp-ric-pricing-guard 39 pass (18 of them fail on the old code), covering
  ClearPoint and both RIC forms. test-ric-rebuilt 28, test-ric-remarks-fit 28, test-ric-line-qty 26,
  test-ric-financing (31 cases add up), test-ric-woicik-round 53, test-clearpoint-fields 72, test-clearpoint-nojs 27,
  test-ga-urn-totals 26, test-ga-custom-autoplaced 11, test-saved-status 79, test-contact-autofill 41 pass. One
  rebuilt RIC, one today's-form RIC and one ClearPoint made through the tool from a matching quote: every field
  value and every page's rendering identical to the same downloads from the code before this change; page 1 of
  each looked at. Not opened in Acrobat; not tried on a real saved contract.

## 2026-11-28: Family PDFs audit fixes: Vital Information, What to Do First, Death Certificates

- Audit before Ray sees them (scratch/orchestrator/audit-family/AUDIT.md). Commit dd5d18f9. Not pushed.
- Death Certificates: the PDF carried a clickable link to the worksheet on the public tool host (the print server
  points page links at GitHub Pages). The link is gone in both guides; the worksheet is named instead ("the Vital
  Information worksheet, which we can give you"), and it no longer claims to list everything the state asks.
  "The price is the same either way" is gone: ordering on your own costs more than $25 a copy once county
  processing, online ordering and other charges are added, so we order them with the filing. Error box matches
  DOH's Changing Death Certificates page: amendments take 4 to 6 weeks, copies issued within the last year are
  exchanged free. Copies come from DOH or a county health department. Cost table adds our mailing charge
  ($15 / $20 / $25 by count, GPL p9, the tool's fhDCMail). The where-needed list prints in two columns: 2 pages, not 3.
  List bullets are dots, not em-dash glyphs.
- What to Do First: information list adds county of residence, birthplace country, race and Hispanic origin; "for
  VA benefits"; the phone in the closing band no longer splits. Still one page.
- Vital worksheet: each one-line box's /DA is size 0 (the viewer shrinks the answer to fit), multi-line boxes 10pt,
  and the form has a /DR. The old DA (13pt one-line, up to 98pt in the big boxes) clipped most answers typed into
  the emailed PDF. The auditor's long case now clips nothing on either path; smallest auto size is 5.4pt (a
  39-character name in a people-to-call box). Added a second "other name" box and the reservation name (DOH
  422-259); birthplace folded into section 1 to make room, sections renumbered, education moved left and race
  right. Not added: residence country, disposition (the funeral home fills it), homelessness type, tribe names.
  Copies note 8 to 12 to match the guides (the 4 to 8 dated from 07-22). Terramation is a final-arrangement choice
  on For Myself; its closing line is in "my" voice. Phone mask keeps "+502 2345 6789" whole. Placeholders are no
  longer hidden text in the PDF. Footer address ends WA 98188.
- All four: local static fonts (fonts/), so no Type3; Title, Author, Creator and Producer read Bonney Watson
  (build_guide_pdfs.mjs now stamps this on every guide it builds); text at least 0.25in from the paper edge.
- Verified: syntax check clean on the three pages and index.html; every page rendered at 150 dpi and looked at;
  the auditor's long fill on the staff path (Save Fillable PDF) and the typed-into-PDF path; pdffonts / PyMuPDF
  show no Type3, no links, no URI objects; verify_guide_pages (one FAIL: Cremation Guide stale, already on main),
  verify_print_header, verify_guide_nav 291, verify_table_alignment, verify_guides_page ALL OK,
  test-family-register 191. Not opened in Acrobat; not printed on paper.

## 2026-11-28: No clickable links in any PDF

- Martice: "our pdf guides should not have clickable links." A scan of pdf-assets found link annotations in 6 of
  44 PDFs. Every PDF builder now removes them: new scripts/_pdf_strip_links.mjs deletes each /Link annotation and
  its action from the file (not just unhooked, so no URL is left in the bytes). build_guide_pdfs.mjs runs it with
  the metadata stamp, build_catalog_pdfs.mjs after Ghostscript, build_vital_worksheets.mjs before saving. The
  words stay printed exactly as before; only the click target goes.
- Rebuilt through build_guide_pdfs.mjs, links before -> after: Medicaid Professional Reference 29 -> 0 (RCW
  citations), Who Decides 6 -> 0 (RCW 68.50.160), Travel Plan by Inman 2 -> 0 (his enrollment page), Glass-Front
  Niche Guide 1 -> 0 and Granite Niches Guide 1 -> 0 (each other's github.io page), Death Certificates 1 -> 0
  (earlier entry). What to Do First and the Vital PDFs rebuilt too (builder changed); they had none.
- OPEN for Martice: the Inman PDF's two "Enroll online" buttons now go nowhere, and no enrollment address is
  printed anywhere in it; page 4 still says "the enrollment link is right here". It needs a printed address,
  or wording that sends families to him for the link.
- Verified: PyMuPDF get_links() is 0 for all 44 PDFs in pdf-assets and none has a /Link object; the five changed
  guides render pixel-identical to their old copies at 60 dpi, the same text and page counts; Inman p4 and
  Who Decides p1 looked at at 150 dpi. verify_guide_pages: only the Cremation Guide stale FAIL already on main.

## 2026-11-28: Who Decides: only a paid pre-arrangement

- Binding rule (feedback_no_planning_without_paying): a Bonney Watson pre-arrangement is paid when it's made; no
  copy may offer planning that's only "filed with us" or costs nothing. Who Decides still said it in six places.
- who-decides-guide.html: "Make an arrangement and file it with us" (card and PDF summary) is now "Make a prepaid
  arrangement with us"; "a prearrangement that is prepaid, or simply filed with us" is now "a prepaid arrangement"
  (card: "an arrangement you've paid for with a licensed funeral home or cemetery, in full or on a payment plan");
  the band says survivors can't cancel or substantially revise a prepaid arrangement, and its practical note says
  an arrangement is paid for when it's made; the overrule FAQ says "a prepaid arrangement with us"; "Recording
  your wishes and filing them costs nothing and commits you to nothing" and both closes ("Putting your wishes on
  file ... costs nothing, commits you to nothing") now say the first conversation is free with no obligation, and
  the arrangement is paid for when it's made, in full or on a payment plan.
- planning-ahead.html: two answers said "prepaid or filed with us"; now "prepaid".
- Reviewed and left alone: veterans-guide keeping a DD-214 "on file with the arrangement" (a paper, not a plan);
  every "no obligation" on a conversation, quote or visit (allowed by the rule).
- Who Decides PDF rebuilt (2 pages, 0 links); both pages looked at. All 44 PDFs still have 0 links.
  verify_guide_pages: only the Cremation Guide stale FAIL already on main; test-family-register 191; syntax clean.

## 2026-11-29: Deed Change Fee is now Deed Transfer Fee

- Martice approved: the $325 cemetery fee reads "Deed Transfer Fee" in the quote tool (429b1b2f). Two visible
  strings in index.html: the checkbox ("Deed Transfer Fee — $325") and the quote line label. Ids and keys
  (qDeedChange, qDeedChangeQty) are unchanged, so saved quotes still load; the search terms already included
  "deed transfer" and keep "deed change".
- Repo-wide search (html, js, mjs, json; scratch, node_modules and the map folder excluded): no guide, price list
  or PDF source names this fee, so no PDF rebuilt. Tests followed the label: price-index golden regenerated (only
  that item renamed), test-garden-arrangements sentinel updated.
- Verified: syntax 9 blocks 0 errors; Playwright (fake Firebase) shows the new checkbox and a $325 tax-exempt
  "Deed Transfer Fee" line, no old text on the page; test-garden-arrangements 58/0, test-price-index-golden 6/0.

## 2026-11-29: Q4 cremation placements at 20%, one vault setting, payment page gates, no payment options at-need

- Q4 incentive (Martice: "any cremation placement would be fully discounted by 20% through the end of the year").
  An urn-only ground space took the 10% burial rate on the Q4 Burial and Property Only rows (audit CEM13: Lake Urn
  Garden at 10%). New `bwIsCremGroundKey()` (urn gardens: Lake, Rose, Court of Honor cremorial, Garden of Verses
  burial and niches; plus the three scattering gardens) makes them cremation property at 20% on every Q4 row;
  niches/columbaria were already 20%; a lawn space under the Cremation row keeps 20%. Full-body property (lawn,
  lawn crypt, Veterans gardens, estates) stays 10%; Rows E/F/G stay 25%. An urn garden on the Burial row now earns
  the $500 cremation O&C credit for its inurnment, never the $1,000 burial one. Compare Option B follows suit.
  Mode ids unchanged.
- COMB1: Standard Burial Arrangement with its Monticello unticked + a Venetian from the vault list billed the
  setting twice ($685 x2). `vaultAdd()` / `syncSettingQty()` no longer auto-tick a standalone setting the
  package's own setting already covers; a hand tick still works.
- Printed WA Maxima page (`_fqMaximaPlans`) now uses the screen's gates: nothing under age 18, nothing when the
  initial payment covers the total.
- Martice: "should never show payment options on at need quotes." FH and combined prints now pass at-need into
  `_fqBuildModel` (cemetery already did): no payment page on an at-need FH quote (audit FH17) or an all-at-need
  combined quote (COMB4); a combined quote with one side at-need prints only the other side's options; the
  cemetery Est. payment hint and the combined on-screen grid are withheld at-need.
- Investigated, not changed: CEM15 (Family 45-Day on an owned space), see the report.
- Tests: test-september-promo 196/0 (44 new), new test-payment-page-gates 30/0.

## 2026-11-29: Promos on new property only; O&C credit needs a matching new space; one vault setting either click order

- Martice: the Family 45-Day discount is a family member pre-arranging a NEW space within 45 days of an at-need
  passing; Ray's Q4 memo gives the incentives on new property only. `cemUpdate()` took the Family 45-Day and Q4
  property base from spacePrice x qty and niche price x qty without checking "already owned" (audit CEM15: owned
  Garden 23 with only 2nd/3rd rights took 15% = $1,049.25). Owned ground spaces and owned niches are now out of
  the base, as the Veteran credit already did; 2nd/3rd rights were never in it.
- Q4 O&C credit ($1,000 burial / $500 cremation) had a floor of one credit, so an interment or inurnment with no
  new space (or on an owned space) still earned it. Now one credit per O&C purchased, capped at the matching NEW
  spaces: new lawn space or crypt for the burial credit, new urn-garden space or niche (or a lawn space on the
  Cremation row) for the cremation credit. No new space, no credit.
- Compare Option B follows both rules (owned space worth $0, O&C credit only with a new space; its cremation
  O&C sum no longer counts the inurnment recording fee).
- Vault setting: 4d47e324 fixed "package vault unticked, then a list vault added". The other order (list vault
  added, then the package vault unticked) kept the auto-ticked standalone setting: two $685 lines. A setting the
  vault list ticks is now marked auto and re-derived on every `cemUpdate()` from the list vaults minus the
  package's spare settings, so either order bills one setting per vault; re-ticking the package vault adds the
  list vault's setting back, removing the list vault drops it. A hand tick or hand quantity is never touched;
  reset and saved-quote restore clear the auto mark, so saved quotes load as saved.
- Tests: test-september-promo 224/0 (28 new: CEM15, owned space/niche on every promo, O&C with no new space,
  crypt + entombment, 1 vs 2 openings on 2 spaces, Compare B, four vault click orders); 15 of them fail on the
  previous index.html. test-payment-page-gates 30/0: its hand-tick case now clicks the box (a real click fires
  change, which marks the setting as the counselor's) instead of setting .checked silently.

## 2026-11-29: At-need prints: "Paying for these arrangements" note

- Martice approved the at-need payment note word for word ("Yes add and push live"; text in
  scratch/atneed-pay-note/APPROVED.md, in index.html as _FQ_ATNEED_PAY_TEXT) (f0a2c4cf). It prints under "A note"
  with an orange rule and the orange small-caps kicker "Paying for these arrangements" on the cemetery, funeral
  home and combined at-need prints (once on combined), in both the Print page and the Download PDF / packet.
- At-need "A note" drops "nothing here requires a decision today" and never says payment details follow on the
  next page. A combined quote with only one side at-need keeps the pre-need wording (page 2 still carries the
  other side's options). Pre-need prints unchanged. Phone/text quote has no note area, so unchanged.
- Funeral home print title is "Funeral Home At-Need Quote" on at-need. It overflowed the Print masthead, so
  _fqFitForPrint now shrinks an overflowing masthead title to fit (as the comparison print does).
- Tests: new test-atneed-pay-note 49/0. payment-page-gates 30/0, family-quote-subtotal 41/0, september-promo
  224/0, combined-totals 50/0, xlsx-print-path 51/0, compare-print 112/0, phone-view 48/0, 3p-tax-split 34/0.
  family-packet 19/1: the Vital Information PDFs not in the picker, already failing on main. Rendered the three
  at-need prints (Print + Download PDF) and looked at page 1 of each; syntax 9 blocks 0 errors.

## 2026-11-29: Family Packet offers both Vital Information worksheets

- Martice: the two Vital Information worksheets "should be in there yes" (3c98d4e2). Guides group of the
  Family Packet picker: "Vital Information Worksheet: for yourself" right after Pre-Planning Guide, and
  "Vital Information Worksheet: for a loved one" right after Death Certificates. The same names print on the
  packet cover. BW_PACKET_LABELS maps the file name to the family name; the checkbox value is still the
  pdf-assets file name, so nothing else changes.
- Both stay fillable in the packet through _bwPacketKeepFields (the two sheets share field names, so the second
  gets the " (n)" suffix as the other worksheets do). Optional SSN box left as is. No link annotations in either.
- Tests: family-packet 20/0 (was 19/1 on main), catalog-filter-print 124/0, compare-print 112/0,
  xlsx-print-path 51/0. Built a packet (cover + What to Do First + both sheets + Cemetery Arrangement) in
  headless Playwright: 8 pages, 260 fields = 71 + 107 + 82, 0 links, 0 writes; filled first name on each sheet
  separately and looked at the cover and all three worksheet pages. Syntax 9 blocks 0 errors.

## 2026-11-30: Financing grid dated: Q4 0% special through 12/31, PHX sheet from 1/1/2027

- Martice: the Q4 promo is "0% for anything over 10% down and up to 60 months" through 12/31/2026; after that the
  PHX Financing Terms sheet (eff 1/1/2024): 10% down 60 mo = 8%, 25% down 60 mo = 4% ("probably 4%", may change
  with the new year's promotions). Pushed on his "Push live" (f802dbb0).
- FIN_TIERS was a fixed table with the Q4 0% baked in and no end date. Now FIN_TIERS_STANDARD (the PHX sheet) plus one
  dated rule in FIN_SPECIALS {through 2026-12-31, rate 0, maxMonths 60, minDown 10%}: the one place to edit for a
  new promotion. FIN_TIERS keeps its name and returns the grid in force today, so every reader picks it up (payment
  panel, all-tiers print, family quote PDF cards + budget grid, combined budget, RIC tab reference table). Hard-coded
  "10% down, 60 mo, 0%" estimates (summary hint, cem + FH compare, compare print, plain-text quote, Sheets row) now
  read the grid. Date = today (saved quotes store no rates). Q4 Special banner hides after 12/31.
- Changes on today's quotes: 10% down 36/48 mo and 20% down 48/60 mo go from 4%/6%/4%/6% to 0%. 72 mo unchanged.
- Tests: new test-fin-dated-special 33/0 (clock frozen 11/30, 12/31 23:59:59, 1/1/2027). Same before/after:
  family-quote-subtotal 41, compare-print 112, payment-page-gates 30, combined-totals 50, niche-maus-type 89,
  phone-view 48, ric-woicik-round 53, september-promo 224, atneed-pay-note 49, panel-summaries 18, discount-buckets 35,
  cp-ric-pricing-guard 39, ui-flow 15, ric-financing 31 cases. Syntax 9 blocks 0 errors.
- Open: on-screen Q4 wording still says "0% for 60 months with 10% down"; Q4 property discounts are not dated;
  test-compare-print expects 60 mo at 0% and will fail on/after 1/1/2027 unless its clock is frozen.

## 2026-11-30: Q4 financing wording matches the 0% rule

- Closes the first "Open" item above. The Payment Options note now reads Martice's approved text: "Q4 Special: 0%
  financing for up to 60 months with 10% or more down and ACH when a qualifying property is purchased · Through
  December 31, 2026". Same id (#finSpecialNote), emoji and styling; still hides after 12/31 (17ec3798).
- Q4 incentives banner bullet: "0% Financing for up to 60 Months with 10% or More Down (ACH required)".
- Compare print note (0% branch, only while the special is on): "other terms are available and carry a finance
  charge" now reads "terms over 60 months are available and carry a finance charge", since every term up to 60
  months at 10% or more down is 0% too.
- Left alone: the estimates that state their own assumption (summary hint, compare panels and print, plain-text
  quote, all "10% down, 60 mo, 0% ACH"), the Quick Reference "0% Financing: ACH required", the FIN_SPECIALS comment
  quoting Ray's memo, the contract generators and the property-discount text. Not pushed.
- Tests: september-promo 225/0 (new note-text check), fin-dated-special 34/0 (new compare-footnote check),
  compare-print 112/0, payment-page-gates 30/0, family-quote-subtotal 41/0. Syntax 9 blocks 0 errors.

## 2026-11-30: 20% down gets 24 months at 0%; custom terms 1 to 72, errors only for minimums

- Martice: "20% down should also offer a 24-month plan at 0%". FIN_TIERS_STANDARD 0.20 is now 24 0%, 36 0%,
  48 4%, 60 6%, 72 8%. Every grid surface picks it up (payment panel, all-tiers print, family quote cards and
  budget grid, combined grid, RIC tab reference table): 15 terms, 5 per tier. During Q4 the 20% row reads
  24/36/48/60 at 0%, 72 at 8% (28f41f6a).
- Martice: "the ric should just let the user fill in the payment terms and only spit an error back at them if it
  doesnt meet a payment plan minimum" (RIC, SharePoint and the quote tool; this entry is the quote tool only).
  The cemetery Payment Options panel has a new Term (months) box beside Down Payment Amount. Any whole term 1 to
  72 is allowed and priced "up to": the rate of the smallest listed term at or above it in its down tier, from the
  dated grid, so the Q4 rule still applies (2027: 10% up to 24 0%, 36 4%, 48 6%, 60 8%, 72 10%; 20% up to 36 0%,
  48 4%, 60 6%, 72 8%; 25% up to 48 0%, 60 4%, 72 6%). One lookup, finBracketUpTo/finRateUpTo, next to
  finRateFor; finCustomPlan checks the minimums. The panel shows one "Custom plan" line above the tier table.
- Errors only for the PHX minimums, in plain words: "Minimum down payment is 10% ($X).", "Term must be a whole
  number of months, 1 to 72.", "Longest term is 72 months.", "Minimum monthly payment is $50 (this plan is
  $X/mo)." Nothing else is refused.
- Family quote payment page: a valid plan prints first as a one-strip "Your plan" card (term, rate, down, monthly,
  total) ahead of the three standard cards, in both the pdf-lib PDF and the HTML print; the intro says so. Without
  a plan the intro now says the cards are the standard terms and other terms up to 72 months are available.
  At-need never gets a plan card. Combined and compare prints are unchanged (no plan).
- Layout: the 15th row pushed the HTML print's payment-page footer onto a third sheet. HTML rows now use the PDF's
  14.5pt pitch, and a small page-2 overflow (up to 10%) is zoomed to fit like page 1 (plan case: zoom 0.94). The
  PDF stays 2 pages with or without the plan. Looked at the PDF page 2 (plain, plan at 30 mo 0%, plan at 66 mo 8%
  in 2027), the HTML print page 2, and the panel with a plan and with an error.
- Not touched: the RIC generator still reads its own Months/Rate fields (the quote's custom term is not passed to
  the RIC), the contract generators, and SharePoint. Not pushed.
- Tests: fin-dated-special 43/0 (20%/24 cell and the 15-term surfaces both sides of 1/1/2027), new
  fin-custom-term 74/0 (every term 1 to 72 at seven down percentages both sides of 1/1/2027, 30/42/54 at each tier
  with independent amortization, each minimum, the panel, the print and PDF). Same before/after: compare-print 112,
  payment-page-gates 30, september-promo 225, family-quote-subtotal 41, combined-totals 50, phone-view 48,
  ric-woicik-round 53, 3p-tax-combined-split 34, atneed-pay-note 49, family-packet 20, ui-flow 15, ric-financing
  31 cases. Syntax 9 blocks 0 errors.

## 2026-11-30: Vase block lines say "Group 1 Non-Tariffed", not "G1NT"

- Martice: "this should say group 1 no tariff not g1nt thats too confusing". The cemetery quote's vase block line
  printed the option value in capitals ('Vase Block 12"x12"x4" G1NT'). It now reads 'Vase Block 12"x12"x4" — Group 1
  Non-Tariffed', matching the Group dropdown and the SharePoint price list app, for all three sizes and all six
  groups (G1NT, G1T, G2, G3, G4NT, G4T become Group 1 Non-Tariffed, Group 1 Tariffed, Group 2, Group 3, Group 4
  Non-Tariffed, Group 4 Tariffed). A quantity still follows the name (" ×2") (2f5e6cd7).
- One map, MARKER_GROUP_NAMES / markerGroupName(), next to MARKER_COLOR_IDX. That one line feeds the summary panel,
  plain-text quote, Sheets row, family quote PDF and print, combined and Compare Option A. Compare
  Option B's vase block line had no group at all; it now carries the same wording.
- Display only: option values (g1nt ... g4t) are unchanged, so saved quotes restore. Reopening a quote saved with the
  old "... G1NT" line no longer reports the vase block as a line that "could not be rebuilt" (the vintage check keys
  the old wording as the new).
- Already in words, left alone: granite marker and bench lines ("— Group 2", from the dropdown text). Not touched:
  the contract generators. RIC folds vase lines into "Vase + Block + Install" and CIRGAS buckets them by amount, so
  neither prints the group. Not pushed.
- Follow-up, Martice: "Fix". The Memorial Designer's at-need flat import fills the CIRGAS Memorial Order Granite
  Color with markerGroupName() too: "Cloud White (Group 1 Non-Tariffed)" (was "Group 1"; g1t/g2 unchanged; any
  other group was the raw code, "(g3)", now "(Group 3)"). "Group 1" came from the designer's short names, not the
  form. Filled value only, no CIRGAS wording or layout touched. Fit: C13:D13 is about 245 px (Cambria 11); the longest
  value the designer can send, Cloud White at 227 px, fits; looked at it on a generated packet rendered by
  LibreOffice. A Group 4 Non-Tariffed name ("American Bouquet (Group 4 Non-Tariffed)", 266 px) would clip, but the
  designer only offers Groups 1, 1T and 2 (4e0e3263).
  Tests: vase-block-group-labels now 74/0 (adds the field for all six groups), atneed-commission 57/0, atneed-pay-note
  49/0. Designer import cases in scratch/test-memorial-designer.mjs all pass; that scratch suite's UI and
  qBronze/qFoundation source-parse checks fail on parts this change does not touch.
- Looked at: a family cemetery quote PDF with a Group 4 Tariffed flush marker and two 36x12x4 Group 4 Non-Tariffed
  vase blocks. The line fits on one row with room to spare (the PDF draws its dashes as "-", as for every line).
- Tests: new vase-block-group-labels 62/0. Same before/after: family-quote-subtotal 41, compare-print 112,
  catalog-filter-print 124, saved-lines 20, panel-summaries 18, marker-guide-prices 89, ric-woicik-round 53,
  ric-line-qty 26, combined-totals 50, family-packet 20, pcm-catalog 409, phone-view 48. Every other suite passes
  except deed-letter (15/1, DEED_NICHES vs qNicheName; this change does not touch either). Syntax 9 blocks 0 errors.

## 2026-11-30: Vital Information worksheets: darker fill-in boxes

- Martice: "When printed on the pdf the boxes to fill in need to be a little darker." / "Right now they are hard
  to see." The fill-in boxes on vital-worksheet.html (.u, the --box token) went from a 1px #c9d3da outline to a
  1.5px #46525e outline: a darker shade of the sheet's muted slate #5d6b78, still lighter than the ink #1c2c36.
  Interiors unchanged (#fcfcfb), so there's room to write by hand. The pick-one circles and check squares were
  already 1.4px navy and are unchanged (e6ab650c).
- Measured at 150 dpi grayscale (a black and white office print): box edges went from gray 209 of 255 to 80
  (median over all 43 + 73 text boxes; 90% of edges at 110 or darker, was 216). Interiors stay 251.
- One design: the screen and Ctrl+P prints get the same outline; on screen they read as plain form boxes beside the
  navy check circles. Box styling only, no wording, layout or field changes. border-box keeps every box's outer
  size, so the rebuilt PDFs have the same field names, rects, types and flags (94 and 139 widgets), Loved One 1
  page, Myself 2 pages, 0 link annotations, fonts embedded, no Type3, SSN box still typeable.
- Tests: family-packet 20/0; a packet with both Vital worksheets: 4 pages (cover + 1 + 2), all 178 fields, wrote
  nothing; family-register 191/0. index.html not touched. Not pushed.

## 2026-11-30: Family quote note says "a price quote, not a contract"

- Martice: "Yes change it in both." The family quote "A note" said "an estimate prepared for your planning - not
  a contract". It now says "a price quote, not a contract": no "planning" (a family can't plan without paying) and
  no dash. Pre-need: "This is a price quote, not a contract, and nothing here requires a decision today. ...";
  at-need: "This is a price quote, not a contract. Prices are valid for 30 days ...". Both live in _fqNoteText,
  which feeds the Print page, the Download PDF, combined and the Family Packet. The comparison print now reads
  "This comparison is a price quote, not a contract, and nothing here requires a decision today." (eae65f26).
- Not touched: the Maxima "These estimates are for illustration only..." disclaimers, the contract generators,
  and the plain-text/phone quote line "This is an estimate, not a contract." (no "planning" in it).
- Memorial Designer: its printed price quote note (memorial-designer.html, pqNote) had the same old wording and now
  starts "This is a price quote, not a contract, and nothing here requires a decision today."; the rest of the
  sentence and the foundation-size line are unchanged (5461ff9a). Checked in headless Chromium: the note reads right
  after beforeprint, no page errors; module script parses (node --check). The old scratch designer suite times out on
  its compare-card UI step, which this change does not touch.
- Looked at: pre-need and at-need cemetery family quote PDFs; the note reads as above and fits as before.
- Tests: atneed-pay-note 55/0 (new: the note says "price quote" in print and PDF, never "planning"),
  compare-print 112/0 (note assertion now checks the new sentence), family-quote-subtotal 41, combined-totals 50,
  3p-tax-combined-split 34, payment-page-gates 30, phone-view 48, family-packet 20, all 0 failed. Syntax 9 blocks
  0 errors. Not pushed.

## 2026-12-01: FH package savings follow the slot rule; live streaming is not taxed

- Martice (12/01): "package discounts require some nuance because if things are added or changed slightly they
  usually dont fall off"; removing a line with nothing in its place takes "all of" the savings off; a graveside plan
  where the family adds a funeral service and the graveside becomes the secondary graveside price keeps them. Rule
  drawn from 488 Passare package cases from 2026 and the GPL's "no deletions will be allowed".
- Each package line has a slot (the job it does). Savings stay, in full, while every slot is filled: adding items
  keeps them; swapping a line for another item in the same slot keeps them (the new item at its own price); taking a
  line out, or setting it to $0 or less, removes all of them. Weekend/evening/holiday fees, extra hours, chapel
  rental and the flower vehicle never count as a swap. "+ Add Item" rows get an "Add-on / Replaces: ..." picker;
  saves keep each row's slot; older saves get slots from their line names. A note under the plan totals names a
  missing slot (7ed6d97b).
- Gather Live Streaming Package ($205) is exempt from tax (Martice: "if passare doesnt tax it we shouldnt tax it"),
  flagged like the dove release; older saved quotes reload untaxed (0ccf7c5a).
- Tests: fh-package-slot-rule 32/0 (new; fails on main as expected), live-stream-exempt 6/0 (new),
  3p-tax-combined-split 34, combined-totals 50, discount-buckets 35, fh-plan-tax 10, all 0 failed. Syntax 9 blocks
  0 errors. Untouched and add-only package setups (64) total the same as before.
- Not checked: GA/ClearPoint contract PDFs opened by eye (they read the same per-line tax flag).

## 2026-12-01: FH courtesy, infant and clergy discounts replace the package savings

- Martice (12/01): a courtesy, infant or clergy discount and the package savings do not stack, "its one or the
  other"; the courtesy discount always wins, "always courtesy it will be larger".
- The FH Discounts panel has no discount kinds (free-text label only), so a row counts when its label contains
  courtesy, infant or clergy and it is given (Applies To chosen, amount above 0). The package savings line then
  drops and the plan totals say "Courtesy (Infant, Clergy) discount replaces the package savings." Taking the
  discount off, or relabeling it, brings the savings back if the slot rule allows. Promotions, manager
  adjustments, write-offs and other discounts still stack. The label box suggests the three names (16939237).
- Combined quote, print/export, GA and ClearPoint read the same quote lines and follow.
- Tests: fh-courtesy-replaces-package 24/0 (new; 17 fail on main as expected, GA PDF read back),
  fh-package-slot-rule 32, fh-plan-tax 10, combined-totals 50, discount-buckets 35, 3p-tax-combined-split 34,
  live-stream-exempt 6, all 0 failed. Syntax 9 blocks 0 errors. Not pushed.
- Found, not fixed (contract code): GA counts only the FIRST discount line, so package savings plus any other
  discount (e.g. a $200 manager adjustment on V&F burial) prints a GA total $200 over the quote.
- Not checked: ClearPoint PDF opened (import snapshot checked); a counselor label without one of the three words
  (e.g. "Pastor discount") is not treated as clergy.

## 2026-12-01: GA and ClearPoint combine all FH discounts onto one discount row

- Bug (found 12/01 testing 16939237): the GA contract read only the FIRST FH discount line, so package savings
  plus a promotion discount printed the GA total too high by the promotion (+$200 for a $200 promotion).
- Martice (12/01): "the discounts would have to be combined onto one line for it to register correctly, that
  should be the rule." GA and ClearPoint now put every FH discount on ONE left "Other (specify)" row: the
  quote's own labels joined " + " (e.g. "Viewing & Funeral Plan (Burial) Discount + Holiday Promotion") and
  one negative amount, their sum. Other left-side items keep the other row. One discount, or none, prints as
  before. ClearPoint already summed the amounts into its total but named only the first discount; same row now
  (b4eaf5fd, shared helper bwDiscountRows).
- Tests: ga-cp-multi-discount 24/0 (new; 8 fail on main as expected: GA totals and the combined labels),
  fh-package-slot-rule 32, fh-courtesy-replaces-package 24, combined-totals 50, ga-urn-totals 26,
  ga-custom-autoplaced 11, ga-rental-casket 7, clearpoint-fields 72, clearpoint-nojs 27, cp-ric-pricing-guard 39,
  discount-buckets 35, live-stream-exempt 6, fh-plan-tax 10, all 0 failed. Syntax 9 blocks 0 errors.
- Looked at: GA page 1 and ClearPoint page 3 rasterized (PyMuPDF) for package + promotion, two discounts + a
  left item, and package only. GA total $7,263.64 = quote. The combined label prints small on one line on GA
  and wraps to two small lines on ClearPoint, inside the box. Not pushed.

## 2026-12-01: Combined quote payment options redesigned; at-need fixes on combined quotes

- Martice's rulings 12/01 (scratch/orchestrator/payment_rules_1201.txt, Q1-Q7) on the proposal "Combined Quote
  Payment Options". Quote tool only; contract generators (RIC, GA, ClearPoint, CIRGAS) untouched.
- Combined quote screen: the "Combined Monthly Payment Estimate" (75 crossed rows at age 72, a budget box, a dead
  "include as page 2" checkbox) is replaced by one Payment Options panel: a funeral home card (Global Atlantic
  pre-need insurance, age and down payment shared with the FH tab, click a plan to choose it) and a cemetery card
  (dated Q4 banner, down chips 10/20/25% / pay in full / other $, month chips or 1-72 typed, red only for the
  minimums), then Together, then live PDF checkboxes (funeral home / cemetery / Together / chosen plans).
- Q1: every down tier shows; a down payment the counselor picks or types shows only that one. Q2: the first FH
  premium is due at signing; an FH down payment is $500 or more, and the family picks down + first payment or
  down only; "due today" follows, plus the cemetery down payment. Q3: the banner prints "Q4 2026 special, through
  December 31, 2026 ... After that date, honoring this quote needs management approval." from FIN_SPECIALS, so it
  goes away by itself on 1/1/2027. Q5: the two-year guarantee note, no other GA fine print. Q7: larger total first.
- Together pairs only matching lengths (24 months + 2 Pay, 36 + 3 Pay, 60 + 5 Pay) with monthly, due today and
  total paid; chosen plans of different lengths print in words ("$394.23 a month for months 1 to 48, then $148.31
  a month for months 49 to 60."). Every monthly is rounded to the cent once (fixes the $437.16 / $437.17 drift).
- Combined family PDF page 2: one Letter page always (PDF scales the body to fit if needed; Print zooms it), the
  same blocks drawn by the PDF and the Print page (combPayModel -> _fqPay2Blocks). Header "Payment options".
- At need: #combInsSection is hidden when every side is at-need (T1). Q4 mixed (one side at-need, switches
  independent): page 1 prints the approved "Paying for these arrangements" text once, the note drops "nothing here
  requires a decision today" and points to the pre-need side's options; page 2 holds only the pre-need side, no
  Together (T2). Emails: "Pre-need contracts lock in today's prices..." only when nothing is at-need (T3); any
  at-need side sends the approved short at-need email (Q6), with the cemetery line for an at-need funeral home
  beside a pre-need cemetery placement (bwQuoteEmailBody).
- tests/test-atneed-pay-note.mjs: the one-side-at-need assertion is updated to the 12/01 ruling (was "no at-need
  note"; now "the approved note once").
- Tests: combined-payment 90/0 (new: tiers vs typed down, $500 FH minimum + signing choice, due today, Together
  only matching lengths with hand-checked math, larger-total-first, mixed both ways, all at-need, emails, print vs
  PDF figures, one page); combined-totals 50, fh-package-slot-rule 32, fh-courtesy-replaces-package 24,
  ga-cp-multi-discount 24, atneed-pay-note 55, compare-print 112, family-quote-subtotal 41, payment-page-gates 30,
  phone-view 48, family-packet 20, all 0 failed. Full run 5353 passed / 1 failed: deed-letter (niche list vs
  deed-transfer-letter.html, files this branch does not touch) and ric-financing (prints no pass/fail line), both
  outside this change. Syntax 9 blocks 0 errors. Samples: scratch/payment1202/tool_samples (4 cases, PNG). Not pushed.

## 2026-12-02: Q4 0% special note drops "when a qualifying property is purchased"

- Martice 12/02: the Q4 0% financing special does not require new property. The Payment Options panel note
  (finSpecialNote) now reads "Q4 Special: 0% financing for up to 60 months with 10% or more down and ACH ·
  Through December 31, 2026". No property check added; the O&C credit wording ("qualifying new ... property") is a
  different rule and is unchanged.
- tests/test-september-promo.mjs: expected note text updated. 225 passed, 0 failed. Syntax 9 blocks 0 errors.

## 2026-12-02: Full test suite green (deed letter niche list, RIC financing summary line)

- deed-transfer-letter.html: DEED_NICHES gains Lake Cremation Garden and Lake Urn Boulder Garden, copied from
  index.html qNicheName (added there 11/06 in 3c305eef); the letter's copy had not followed. No other list changed.
- tests/test-ric-financing.mjs: it ended with "31 cases, all add up", not "N passed, M failed", so run-all
  counted it as no assertion output. It now also prints "N passed, M failed" (one per case; APR-only BREAKs stay
  Martice's call, as before) and fails if the checker reports fewer cases than ran. Tool code untouched.
- tests/_ric-fin-check.mjs: a case that crashed (setup or PDF error) printed as "ok"; it is now a BREAK.
- Full run 5385 passed, 0 failed across 83 suites (was 5353 / 1 failed). Syntax 9 blocks 0 errors. Not pushed.
## 2026-12-02: 3rd-party half ledger 28x34 is $900; one inspection fee per outside order

- Martice 12/02 ruling, source the price list "CEMETERY MERCH & SERVICES PRICE LIST EFF. 11.5.26" Table 1 rows
  224-227: an outside-vendor HALF LEDGER (granite flat marker only, 28x34) is install $900 / inspection $450 / admin
  $250, not $1,600 / $800. The 3rd Party panel's 28x34 option sat in the $1,600 group. It is now "Half Ledger
  28″×34″×4″ (granite flat marker only)" in the $900 group, in both the main size and second-piece selects. Group
  labels: "Flats / Foundations 32×20 or smaller + Half Ledger 28×34 — $900" and "Uprights + Flats / Foundations
  larger than 32×20 (incl. full ledger) — $1,600".
- Outside-memorial rules of 11/11/2026 (3rd Party Memorial SOP 11.11.26, price list EFF. 11.11.26 row 223): ONE
  inspection/design review per order, 50% of the most expensive piece's installation (was charged per piece).
  Installation still on each piece, admin once per order. Half ledger + vase block = 900 + 350 install (taxed),
  inspection 450, admin 250. Multi-piece inspection line reads "3rd Party — Inspection/Design Review (one per
  order)"; CIRGAS Other 1 / Other 2 mapping unchanged and still reads it. Panel help text and the breakdown label
  say the new rule, plus the SOP's "measure a base with an attached upright as one whole item".
- Saved quotes: reopening reprices at today's figures (the tool's rule). The old value
  "1600|800|250|28″×34″×4″" maps to the half ledger option (BW_SELECT_VALUE_ALIASES in restoreFieldState), so the
  selection survives instead of turning into a "No longer offered" placeholder at the old $1,600. The quoted-then
  banner keys old 28x34 and "(N pieces)" inspection labels as the new ones, so they show as repriced
  (1,600 → 900, 800 → 450), not "could not be rebuilt". The 11/26 test export (218 cem + 35 FH, no names) has no
  3rd-party selections at all.
- Not changed: outside-marker-rules.html and its PDF (family guide, needs Martice's review first). It still says
  ledgers are $1,600 / $800, flats are "under 32x20", and inspection is half "the installation fee".
- Tests: 3p-tax-combined-split 64/0 (new section 2b: half ledger options and groups, alone, + vase block, flat +
  upright = 800 inspection, vase blocks alone, CIRGAS multi-piece, old saved value restore + banner). Full run
  5383 passed / 1 failed: deed-letter and ric-financing, the same two as the 12/01 run, outside this change.
  Syntax 9 blocks 0 errors. Panel screenshot checked. Not pushed.

## 2026-12-02: Combined quote is one need type (mixed at-need / pre-need dropped)

- Martice 12/02 ruling (final, supersedes 12/01 "mixed can happen"): a combined quote is always ONE need type,
  both sides pre-need or both at-need. "Drop mixed cases." No new UI and no notice.
- The cemetery and funeral home Pre-Need / At-Need switches now move together: switching either switches both
  (bwNeedToggle, the four radios' onchange; both radios are set before either side recomputes). A standalone
  cemetery or FH quote prints and emails exactly as before; only its own switch matters to it.
- Old saved pairs (there is no saved combined record; a mixed pair can only arise by opening a saved cemetery
  quote and a saved FH quote of different types into one session): once both are pulled into the Combined Quote,
  combUpdate -> _bwCombNeedReconcile() opens the pair at-need (at-need if either side was at-need). The pre-need
  side's switch goes to At-Need, so a pre-need cemetery quote loses its Q4 incentive rows and the combined total is
  the at-need total. Opening a saved quote by itself does not touch the other side.
- The combined print, PDF, payment panel and email read one need (_bwCombAtNeed). Retired mixed-only paths: the
  page-1 line "A summary of payment options for the cemetery / funeral home follows on the next page.", the
  one-side page-2 subtitle and intro, the at-need email's cemetery line ("The cemetery placement can be paid over
  time..."), the one-side grid error, the per-side at-need notes in the combined Payment Options cards
  (#combPayFhAtNeed, #combPayCemAtNeed) and model.anyAtNeed / preNeedSide.
- Real data (scratch/test-quotes/quotes_for_testing.json, read only): 218 cemetery quotes (30 at-need) and 35 FH
  quotes (9 at-need), saved separately; 0 combined records, so 0 saved mixed combined quotes.
- Contract generators (RIC, GA, ClearPoint, CIRGAS) untouched.
- Tests: combined-payment 95 (section 7 rewritten: either switch switches both, old pairs open at-need both ways
  with all-at-need totals, Q4 incentive comes off, prints/emails like all at-need), atneed-pay-note 57,
  payment-page-gates 31 (mixed cases now expect at-need), combined-totals 50, compare-print 112,
  family-quote-subtotal 41, phone-view 48, family-packet 20, all 0 failed. Full run 5423 passed, 0 failed across
  83 suites. Syntax 9 blocks 0 errors. Not pushed.

## 2026-12-02: Niche rulings: Memorial Path posts/benches with 10% ECF, additional niche/crypt rights, Family 45 + Q4 O&C stack

- R1 (Martice 12/02: "any niche in the cemetery has ECF added to it and it's 10% of whatever the property value is").
  The Terrace Garden Memorial Path Paradiso posts, pedestal benches, birdbath and companion columbarium were not in
  the tool at all (only reachable as a typed Custom / Other niche). New Columbarium choice "Terrace Garden Memorial
  Path (posts & benches)" with its 26 open MIS spaces (MIS 11/06, Urn_Gardens_Other CSV, read by
  scripts/build-space-inventory.mjs): 19 cremation posts $8,000 (1 right), 3 double posts $16,000, benches $24,000 and
  $42,000 (4 rights), birdbath and companion columbarium $52,000 (4 rights). Rights from MAPS/TGMP_Map.html. They take
  the 10% niche ECF (WMP202650180: 3 posts $24,000 + $2,400 = $26,400) and the granite arrangement (recording, niche
  inurnment O&C, shutter inscription). Space labels read "Cremation post, Space 1 (1 right)"; the list groups by kind.
  Every other niche/crypt space is byte-identical in the regenerated inventory. Deed-transfer letter niche list
  mirrors the new choice.
- R2: niche and crypt ECF stay exact (nicheP x 10%, $999.50 not $1,000); garden ECF unchanged (whole dollars in the
  price table). No code change needed; now asserted.
- R3 (niches and crypts come with two rights; each additional right = half today's price). New "Additional rights
  (3rd, 4th...)" count under Niche Space and Mausoleum Crypt: each right = half the niche/crypt price + half its ECF,
  following the garden 2nd/3rd-right pattern, ECF exact ($5,995 niche: $2,997.50 + $299.75 = $3,297.25, the 2026
  sale). Lines "Additional Right - <niche>" / "Additional Right - Niche ECF" (Mausoleum the same), isSecondRight, so
  no Q4 property discount touches them. Owned niche: the right is still priced from today's price.
- Contracts (required by R3, additive regex only): RIC puts "Additional Right" ECF on row 2 (secECF) and never takes
  it for row 1 (mainECF); CIRGAS puts an Additional Right on Addendum A. No existing label matches "Additional
  Right", so old quotes print exactly as before.
- R4 (Family 45-Day Certificate + Q4 O&C credit stack "typically allowed", WMP202650124 / 50175). Before: a Q4 row
  beside the certificate took its own 10%/20% off the same property too (Garden 8 + O&C: $2,748.75 off instead of
  $2,049.25), no note. Now property is discounted once (15%) and the Q4 row is its O&C credit only ("-$1,000 Burial
  O&C", no property rate so the RIC does not print "0% Prop Disc"); staff note says so. Compare Options (single
  discount picker) unchanged.
- Tests: new test-rulings-1202.mjs 61; test-space-dropdowns 72 (1,114 spaces; 4-rights check scoped to MVC);
  test-deed-letter 16. Full run 5485 passed, 1 failed (deed letter list, then fixed and rerun 16/0) across 84
  suites; deed-transfer 412. Syntax 9 blocks 0 errors. Not pushed.

## 2026-12-02: RIC fixes from the Acrobat check of d9654d67 (rulings1202, round 2)

- Memorial Path post RIC rows 1-2 printed blank while the subtotal showed $26,400: the space's location ends
  "(1 right)" and the RIC's row-1 test /\bRight\b/ excluded it. The "(N right/rights)" suffix is now stripped before
  that test, like "(uprights)". Other label tests checked: secRight / secECF (need "2nd/Second/Additional Right"),
  CIRGAS addendum split (isSecondRight only), commission bucket (isSecondRight / "niche"), line categories: none
  match "(1 right)".
- RIC rights quantity: a space picked from the MIS list now carries rightsPerUnit (u[5] or 2), and the RIC prints
  qty x that: post 1, double post 2, $24,000 bench 2, $42,000 bench / birdbath / companion columbarium 4. The MVC
  two-tier niches (4 rights) now print 4 too. Typed prices, custom names and quotes saved before today keep niche x 2.
- Discount Notes: a Q4 row stacked with the Family 45-Day Certificate (O&C credit only) uses the structured token:
  "15% Prop Disc + $1k O/C Disc" (was "15% Prop Disc + -$1,000 Burial O&C").
- No-SSN RIC (old form, everyone but Martice): an interest plan now prints the finance charge (d), the TIL finance
  charge and Total Sale Price = (a) + (d), exactly like the rebuilt form. It printed 0.00 / "0" and the cash price.
  0% plans still print 0.00 and the cash price.
- RIC tab property-type boxes on import: Developed + the box for the property on the quote. Niche (any Columbarium
  choice, Memorial Path included) ticks Niche, a crypt ticks Mausoleum; a garden space, or nothing else, ticks Lawn
  Space as before. It always ticked Lawn Space.
- Not changed (needs a decision): row 2's printed caption "2nd Right of Interment" for a niche's 3rd right. Row 2 has
  no text field of its own (Qty 2, ECF 2, NonTax2 only, on both forms); options in the orchestrator report.
- FH quote (Martice 12/02): a staff-only note under the plan totals when a burial or cremation plan carries
  savings and no Bonney Watson casket or cremation container is on the quote (a purchased casket, a cremation
  container, or a priced container row inside the plan; a rental casket or a $0 "customer-provided" / "billed
  separately" row does not count): "Plan savings apply only when the casket (or cremation container) is bought from
  Bonney Watson. If the family provides their own casket, remove the plan savings." The savings are not removed
  automatically. Exceptions (Martice 12/02): the GPL packages Direct Burial (Customer-Provided Casket) and Direct
  Cremation (Customer-Provided Container) keep their savings and never show it. Not on family outputs (the family quote is built from the lines). Terramation, shipping and
  disinterment plans never show it.
- Tests: test-rulings-1202 103 (adds the 3-post RIC with rows filled and Qty 3, the 4-right bench Qty 4, every TGMP
  kind, Crystal / typed / MVC controls, the stacked note, No-SSN finance charge at 4% and 0%, property boxes, the FH
  note); test-ric-rebuilt 33 (old form TIL now "0.00" on a 0% plan; new section 5: interest plan on the old form adds
  up). Full run 5533 passed, 0 failed across 84 suites. Syntax 9 blocks 0 errors. Not pushed.

## 2026-12-02: RIC row-2 note for a niche/crypt additional right; Garden 21 lawn crypt ticks Lawn Crypt

- Row 2's printed caption stays "2nd Right of Interment" (template text untouched; row 2 has only Qty 2, ECF 2 and
  NonTax2). When row 2 holds a niche's or crypt's ADDITIONAL right (3rd+), the Remarks get "Row 2: additional right(s)
  of interment in the niche." ("...in the crypt." for a crypt) on the first empty Remarks line: after the ACH sentence,
  the benefit line and anything typed, never inside them and never over typed text (a forced line break in both
  wrappers, old form and rebuilt). A garden's 2nd right gets no note.
- RIC import: Garden 21 Lawn Crypt ticks Lawn Crypt (Check Box11), the exact box, not Lawn Space.
- Tests: test-rulings-1202 116 (No-SSN and rebuilt forms: note whole on one line, first empty line, ACH and benefit
  intact above it; typed remarks kept before it; crypt wording; no note without an additional right or for a garden
  2nd right; lawn crypt box). Full run 5546 passed, 0 failed across 84 suites. Syntax 9 blocks 0 errors. Not
  pushed.

## 2026-12-02: Receiving of Remains matches Passare ($3,165)

- Ruling (Martice 12/02): Receiving of Remains from Another Funeral Home = Basic Services of Funeral Director
  & Staff $2,425 + Use of Hearse $705 + Use of Utility Vehicle $205 = $3,335, less a $170 package savings =
  $3,165 (8 of 10 2026 Passare invoices; the GPL p13 figure). Was $3,130 (basic services + hearse, no
  savings, per the 10/01 and 10/26 "gpl is wrong" rulings, now replaced).
- FH_PLANS.ship key '3130' -> '3165'; the utility vehicle is a VEHICLE slot (not taxable, like the other two),
  so the slot rule and the courtesy rule work as on every other plan. Savings line prints as "Receiving of
  Remains from Another Funeral Home Discount" -$170. Dropdowns (FH builder, Option B compare) read $3,165.
- Old saves: BW_SELECT_VALUE_ALIASES maps fhShipPlan '3130' -> '3165' and fhCmpB_plan
  'ship|3130|Receiving of Remains' -> 'ship|3165|...'. A saved $3,130 quote reopens on the new plan with its
  saved two rows, so it still totals $3,130 and the savings note says the vehicle slot is short; ticking Use
  of Utility Vehicle makes it the $3,165 package.
- GA and ClearPoint read the lines unchanged: hearse 705.00, utility vehicle 205.00 on Other Services /
  Vehicle, the savings on the Other (specify) row -170.00, contract totals = quote total $3,165.
- Tests: new test-fh-receiving-remains 19; price-index golden updated (two entries 3130 -> 3165). Full run
  5565 passed, 0 failed across 85 suites. Syntax 9 blocks 0 errors. Not pushed.

## 2026-12-02: Family-quote disclosures (Funeral Rule check S1, S2, S4, S6)

- Wording set by the orchestrator (Martice left it to the orchestrator); source
  scratch/orchestrator/research/funeral-rule-check-1202.md. No em dashes. Print page, PDF and the Family Packet's
  quote pages all read the one model, so each note shows in every family output. Emails carry no quote note, so
  no email changed. S3 (single-price display) not done, as instructed.
- S1, funeral home and combined quotes, pre-need and at-need: "A note" ends with "You'll receive our General
  Price List to keep, and an itemized statement of the goods and services you select when you make
  arrangements. You may choose only the items you want." Also on the funeral home comparison sheet. Not on
  cemetery-only quotes.
- S2, an embalming line on the funeral home side: a fine-print line under it, "Embalming is not required by law
  except in certain special cases. It is included because of the arrangements selected, such as a viewing."
- S4, funeral home plan savings print (burial, cremation, direct cremation, immediate burial plans; not the two
  customer-provided plans, and not terramation, forwarding, receiving or disinterment, which have no casket or
  container): a fine-print line under the savings, "Plan savings apply when the casket or cremation container
  is purchased from Bonney Watson and no plan items are removed. The plan price includes our full basic
  services fee." No savings line (slot rule, courtesy discount): no note.
- S6, cemetery or combined quote with a casket burial vault or its setting (by name, so a picked Stainless Steel
  Triune counts; urn and cremation vaults do not): a fine-print line under that group, "Washington Memorial Park
  requires an outer burial container for casket burials in the ground. This is a cemetery rule; state law does
  not require one."
- The approved at-need payment paragraph is untouched (test compares it to main byte for byte). Page 1 stays one
  page: the PDF height estimate counts the fine lines; the heaviest sample (Garden 18 burial + Viewing & Funeral
  combined) was already shrunk to fit on main and now shrinks a little more; the payment page is still one page.
- Tests: new test-fq-disclosures 32 (each note present and absent by condition, HTML and PDF, at-need, combined,
  print fit, comparison). Full run 5596 passed, 1 failed across 86 suites: test-pcm-catalog "pressing Print ..."
  failed once and passed alone 409/0 (passed in the run before too). Syntax 9 blocks 0 errors. Not pushed.

## 2026-12-02: Family Packet ticks the General Price List with any funeral home quote

- Ask (Martice 12/02): families get the GPL with funeral home quotes. The Email button is a mailto and cannot
  attach, so the Family Packet carries it. The packet already offered "General Price List" (Price list group,
  pdf-assets/General Price List.pdf). That file is byte-identical to E:/Downloads/GPL-April-2026.pdf (same
  2,836,271 bytes, same SHA-256), so no file was added or changed.
- Quotes are never pre-ticked in the packet; staff tick them. Ticking the Funeral home or Combined quote now
  ticks the GPL. A cemetery-only packet leaves it off. Unticking the last funeral home side takes the GPL back
  off only if the tool ticked it. A staff untick sticks (through re-renders and further quote ticks), and a GPL
  staff ticked by hand is never unticked by the tool.
- Nothing else changed: picker order, labels, cover and packet build are as before.
- Tests: test-family-packet section 6 (+11: nothing, cemetery only, FH, back to cemetery, combined, staff untick
  sticks, hand tick kept). Red on the old code (3 fail), green on the new. Full run 5608 passed, 0 failed across
  86 suites. Syntax 9 blocks 0 errors. Not pushed.

## 2026-12-02: FH courtesy, infant and clergy discounts stack with the package savings (reverses 12/01)

- Martice (12/02, FINAL, reverses his 12/01 rule and 16939237): on funeral home quotes a courtesy, infant or
  clergy discount is ADDED ON TOP of the plan (package) savings. They stack, always. Both lines apply.
- fhUpdate: the courtesy detector (_fhCourtesyDiscKind) is gone; only the slot rule removes the savings, with
  its same "Package savings removed: nothing on the quote covers ..." note. The "<Kind> discount replaces the
  package savings." note is gone. The label box still suggests Courtesy / Infant / Clergy Discount; its hint
  now says the discount is added on top of the package savings.
- Example: Graveside Service Plan, $480 savings, $4,931.20 total. Add a $250 courtesy: both lines (-$480 plan
  savings, -$250 courtesy), total $4,681.20. GA and ClearPoint print both on their one combined discount row
  ("Graveside Service Plan (Burial) Discount + Courtesy Discount", -730.00), contract total = quote total.
  Family quote: one "Discounts" credit of $730 with the S4 plan-savings note under it.
- Tests: test-fh-courtesy-replaces-package renamed to test-fh-courtesy-stacks-package and rewritten, 24/0
  (17 fail on main as expected): both lines, totals, infant/clergy/wording, two people, slot rule with a
  courtesy, state round trip, family model S4, combined, export text, ClearPoint import, GA and ClearPoint
  PDFs read back. test-ga-cp-multi-discount section 6 now expects the package + courtesy combined row, 24/0.
  Full run 5608 passed, 0 failed across 86 suites. Syntax 9 blocks 0 errors.
- Looked at: GA page 1 and ClearPoint page 3 rasterized (PyMuPDF), V&F + $1,000 courtesy: the combined label
  prints small on one line on GA and wraps to two small lines on ClearPoint, inside the box, -1,715.00.
  Not pushed.

## 2026-12-02: PCM Markers Price Book UPDATED 12/2/2026 + Garden 23 at $7,995 (pcm1202)

- Source: PCM_Markers_Price_Book_UPDATED_12.2.2026.xlsx (Vanessa, on Core 12/2), diffed cell by cell
  against the tool (329 marker-table cells + foundations, garden bench, ceramic steel portraits) and
  against the 3/1/2026 book. Full table: scratch/pcm1202/DIFF.md.
- Pillows, Group 4 Tariffed: 24x12x6/4 $3,055 -> $4,820 (Pillows!I8); 28x16x6/4 $4,045 -> $5,775
  (Pillows!I12). Everything else in the marker tables already matched.
- Slant base 28x16x4 G1 Tariffed $485 -> $1,485 (Slants!E18): the tool has no slant/pillow base rows,
  so only the app changes (Prices ID 746).
- Porcelain portraits, no frame (uprights, crypt fronts, shutters; ordered through Paradise): the
  Portraits panel (was "Ceramic Steel Portrait") gets five porcelain shapes, 31 sizes at the book's
  Color / B&W prices (Photos!A61:O84), and a "Set into granite (sandblast) +$450" box. Staff note:
  not for flat markers or monobars; indoor COM crypts need a frame and PCM has not released framed
  pricing, so no framed prices were added. Rectangle labels from p11x15rm on follow the part number
  and actual size (the book's Sizes column there repeats the oval list). Ceramic steel unchanged.
- Garden 23 (Ray, 11/18, eff. 12/1): $6,995 + $1,050 ECF -> $7,995 + $1,200 (15% rounded up to the
  next $5, the pattern every garden option follows). Quote, Compare B, deed transfer letter. A save
  holding 23|6995|1050 reopens on the new option (BW_SELECT_VALUE_ALIASES). Uprights $11,995 unchanged.
- Not changed, needs Martice: Misty Pink. Vanessa's 12/1 email says it is tariffed, but the updated
  book still lists it under Group 1 Non-Tariffed on all six tabs. Morning Rose is now Group 4
  Non-Tariffed only (the tool never names it).
- Tests: new test-pcm1202-prices (22/0): pillow and slant tables vs the book, pillow G4T lines, every
  porcelain size/finish/recess price, line label, show/hide and reset, ceramic unchanged, Garden 23
  options, ECF rule on every lawn garden, second right, old-value restore, deed letter.
  test-september-promo: Garden 23 expectations to $7,995. Golden price index unchanged (portrait
  sizes are built on pick, like the ceramic ones). Full run 5608 passed, 0 failed across 86 suites (run before the new suite existed; it ran on its own, 22/0). Syntax 9 blocks 0 errors. Not pushed.

## 2026-12-03: RIC template: no rate grid in the form scripts (open financing)
- Martice 12/03: the RIC no longer holds promotion rate tables; the FSD types the term and APR and the
  form calculates. The fillables in Downloads were rebuilt the same day (Payment Plan Minimums, APR
  warning over 12%, plan reminder on Check Contract; Acrobat e2e 86/86 each).
- Tool: pdf-templates/embedded/RIC_REBUILT_PDF.pdf had an older grid in 16 field scripts (10% down,
  60 months = 0% with no end date) that refused off-grid Terms picks in Acrobat and overwrote the APR
  the tool filled in. Grid removed, scripts only: no field, text or render changes. manifest.json sha
  updated (90e43512). The tool still pre-fills months and APR from its own settings (FIN_SPECIALS).
- Tests (served from the branch): ric-rebuilt 33/0, ric-financing 31/0, remarks-fit 28/0, line-qty
  26/0, woicik-round 53/0, cp-ric-pricing-guard 39/0. Syntax 9 blocks 0 errors. Pushed live.

## 2026-12-03: Dashboard: Homes tab (private, Martice + Chloe move)
- New sidebar tab Homes in dashboard.html: places for the move grouped Tier 1 (townhome with attached
  garage) / Tier 2 (townhome without, or apartment with garage) / Tier 3 (rest); 2+ bd, $1,800-2,800,
  within 15 mi of BW SeaTac. Big number = est. total per month (rent + fees, breakdown), est. move-in,
  Over budget over $2,800 total. Gym tag (garage / fits a rack / complex gym with a full squat rack /
  rack unknown). Votes with reasons, Removed list + Restore, add/edit form, filters, phone layout.
- Data in its own Firebase node 'apartments' (one write per listing, never set() on the node);
  'dashboard' untouched. New rules published 12/03 (apartments, apartments_meta, apartments_test).
- Tests: tests/test-dashboard-homes.mjs 86/0 (74 fake-Firebase + 12 real apartments_test, 0 dashboard
  writes). Syntax 2 blocks 0 errors. Daily 10 AM listing check = local scheduled task (not in repo).

## 2026-12-03: Dashboard: Casket Ordered/Delivered moves to Preproom
- Chloe checklists (Cremation + Burial): 'Casket Ordered/Delivered' moved from Service Details to the end of
  Preproom for new cases. migrateCasketItem() moves it on existing cases at load (keeps done / N/A / date),
  idempotent; it is saved back on the next normal save. Martice's request.
- Tests: test-dashboard-homes 74/0 (fake Firebase, all tabs render), migration unit check; syntax 2 blocks 0 errors.

## 2026-12-03: Dashboard Homes: layout + per-person votes
- Compact summary line + 'Voting as' (Martice / Chloe), one sticky filter bar (tier switch, Gym / Garage /
  Distance 5-10-15 mi / Votes, New only, Sort: Closest to BW / Lowest total / Best match / Newest / Both like
  first), Cards/List toggle (sortable list columns). Uniform cards: photo or placeholder, big total, miles pill,
  specs, tags, highlights, move-in, both people's votes, actions pinned.
- Votes per person in feedback/martice and feedback/chloe; Both like / Split / One passed / Both passed (to
  Removed); old shared vote moved to its person on load (unnamed kept as 'earlier').
- Tests: test-dashboard-homes 156/0 (143 fake + 13 live apartments_test round trips); syntax 2 blocks 0 errors.

## 2026-12-04: Discounts: no "All Items"; every discount is taxable or exempt
- Martice ruling 12/04: a discount must come off taxable merchandise or tax-exempt services, never all items.
  Cemetery + FH discount rows, Compare Option B and Combined discount no longer offer All Items (Compare B
  and Combined got taxable/exempt % and $ math). New rows default to Exempt; a blank row with an amount shows
  "Pick what it's taken off" (fixes the FH row that silently subtracted nothing). Saved quotes with old
  All Items values load and total exactly as before (hidden "(old)" options).
- Tests: test-no-all-items-discount 41/0; 11 discount/payment suites pass (atneed-commission, clearpoint,
  combined-payment, compare-print, discount-buckets, family-quote-subtotal, fh courtesy/slot/plan-tax/receiving,
  fin-custom-term); 13/13 sample saved quotes same totals old vs new; syntax 9 blocks 0 errors.

## 2026-12-04: Cemetery bundles read their prices from the item rows
- Standard burial / urn / niche bundles no longer hard-code $2,305 / $935 (Monticello burial/urn vault), $685 / $575
  (burial/cremation vault setting) or $665 (Interlude Urn). They read the same #qVault options, setting rows
  and URN_DATA the rest of the tool uses, so the 1/1/2027 price list carries through. A missing item shows the
  price banner instead of quoting $0. Left as is: monobar install constant ($225; prices.json says $215, to settle),
  scattering plaque table, compare-panel Additional Vault list, At-Need CIRGAS quick-fill.
- Tests: test-bundle-prices-from-data 43/0 (420 quotes + 70 comparisons identical to the old code, 60 saved
  quotes reload with the same money, a source price change flows through); discount/compare/combined suites pass;
  syntax 9 blocks 0 errors.

## 2026-12-04: Indoor crypt arrangement priced by crypt kind; crypt vase $195
- From the official crypt sheet (E.C.F. 10%, Recording $235, O&C $1,205, Monobar #6031 Single & Tandem
  Companion $1,535, Deluxe Companion #6033 + #6239 $1,445, install $225 each, Vase incl. installation $195)
  and Ray's list 3A package rows. Staff pick the crypt kind; bars + installs fill per crypt, count editable:
  Single (row 30) 1 x #6031 = $3,200; Tandem (row 33) 2 x #6031 = $6,400; Deluxe companion (row 24)
  #6033 + 2 x #6239 = $7,890; Hidden companion (row 29) 2 bars @ $1,535 = $6,400 (memorial + O&C/recording,
  before ECF; match Ray to the cent; ECF exact per the 11/07 rule). No silent default: printing blocked until
  picked. Old saved indoor quotes reopen asking for the kind. Was: always one deluxe bar ($90 short for #6031,
  ~$3,340 short for deluxe companion). prices.json: monobar install 225 (was 215), crypt vase 195 (was 415),
  MONOBAR split by type. Not changed: MAPS/COM_CryptMap.html; the map's build-prices.py needs these records.
- Tests: test-crypt-monobar-vase 65/0; bundle-prices 43/0, niche-maus-type 89/0, compare-print 112/0,
  discount-buckets 35/0; syntax 9 blocks 0 errors.

## 2026-12-04: Customer quotes: ACH sentence on discounted pre-need; plans under $50/mo flagged
- Binding rule (discount and 0% require ACH): pre-need quotes with a cemetery discount now print the RIC's exact
  sentence "ACH bank withdrawals required to receive 0 percent financing and discount if applicable." in A note
  (cemetery print/PDF, combined print/PDF, Family Packet, compare sheet). At-need and FH-only discounts: no.
  RIC and contract code untouched.
- $50 minimum: on-screen tables, the Est. payment hint and Compare panels strike plans under $50/mo with "Below
  $50 minimum"; customer PDFs leave them out of the tier cards (one line says so; no payment page if none
  qualify); typed terms under $50 get the min-only error and never print; the text-message quote drops the
  payment line under $50. Financing math unchanged.
- Tests: test-ach-and-min50 36/0; fin-custom-term 74/0, combined-payment 95/0, family-quote-subtotal 41/0 + 10
  more suites; syntax 9 blocks 0 errors.

## 2026-12-05: Standard Urn Burial follows the section (Martice's binding rulings 12/05)
- Was: the package added the Monticello urn vault $935 + $575 setting in every non-scatter garden. Now
  (bwUrnBurialMode): lawn gardens unchanged (Monticello + setting + recording + $985; combination urn $875);
  Lake Urn Garden single (granite, bronze, Williamsburg) = ONE Batesville cultured marble single urn $395 (read
  from URN_DATA, all "Synthetic Marble Urn" singles) + setting + recording + $875, never a Monticello; companion
  cremorial units (Rose Urn Garden, Court of Honor, Lake Urn Garden Together Forever) = recording + $875 only;
  Garden of Verses = the space only (no vault, setting, O&C or recording). Scattering and boulders unchanged.
- The Lake Urn Garden option is split into "Single (Granite, Bronze or Williamsburg)" (old value, so saved
  quotes keep it) and "Together Forever Companion Cremorial" (new lake_urn_tf). Package item boxes hide /
  relabel per garden with a one-line note; ticks are kept across garden switches. Compare panel Option B: same
  rule in manual and mirror mode (B rebuilds A's package for B's garden); B list gained LUG Together Forever,
  Court of Honor and Garden of Verses; deed-transfer-letter.html's garden list mirrors the split. Old saved quotes reopen at today's rule; the vintage banner lists the
  lines the section rule took off with their quoted amounts (not "could not be rebuilt").
- Cross-check: Rose Urn Garden companion cremorial, one urn = $6,165.00, no tax (SharePoint r42 U1); an old Rose
  quote reopens $7,832.04 -> $6,165.00. Contract generators and the At-Need tab (no urn package) untouched.
- Tests: new test-urn-burial-by-section 75/0; bundle-prices 46/0 (LUG cases amended: Monticello -> $395 urn),
  ground-inurnment-oc 46/0 (LUG package $2,080), price-index golden regenerated (LUG option split) 6/0, plus 20
  related suites green; syntax 9 blocks 0 errors.

## 2026-12-05: RIC (rebuilt, Martice's tab) is now the exact SSN fillable sent to Ray 12/03
- pdf-templates/embedded/RIC_REBUILT_PDF.pdf = byte for byte E:\Downloads\RIC Contract - Fillable (Rebuilt).pdf
  (MD5 0f2e5739, sha256 88ff08fa..., 1,507,861 bytes; manifest updated). Was 90e43512 (12/03 tool variant: legal
  size, Terms/APR combo boxes, no doc script, no APR warning, no Check Contract plan line, no e-sign).
- Template differences: letter size (page 1 scaled 792/1008, box sizes 9 -> 7.07 pt); 6 pages = front, back, ACH,
  Rules & Regs, consent x2 (ACH + Rules were separate files); 184 fields (was 122): +27 ACH, +30 Rules, 9 /Sig
  boxes, Start Signing button, Form Revision note; Terms and APR are typed text boxes (were combo boxes); doc
  script "Payment Plan Minimums" (12% APR warning, plan line, $50 / 10% / 72-month minimums); Notes 5
  calculation lays out the remarks + ACH sentence; ~70 tooltips; consent "Insured/Owner Signature X" text boxes
  replaced by signature boxes. Every value the tool filled before still has a box of the same name.
- Tool (rebuilt path only; other FSDs' RIC proven unchanged, 7 cases, pages + every box): the form's own scripts,
  buttons and document info are kept (no /C /F /CO strip, no button drop); typed money boxes hold plain numbers
  for the form's "$" Format (printed "$1,234.50" unchanged), calculated boxes hold what their scripts write;
  remarks laid out exactly as the form's Notes 5 calculation (7.07 pt down to 4.71; the row-2 note follows the
  remarks on the same flow, no forced line break); text sizes from each box's own fit script; Auto boxes and
  untouched boxes keep their own /DA; ACH page (unless paid in full) and Rules page filled in the form with
  what its own scripts copy (ACH holders = first buyer / second buyer / whole name line; ACH "$ 74.93"); paid in
  full keeps the ACH page, blank; size floors scaled to letter (5.5 -> 4.32, 4.5 -> 3.54).
- Proof: on 7 sample RICs (cash+marker, 0%, 10% interest, discount+ACH+co-buyer, niche, TGMP x3 at 6%,
  niche + 2 additional rights) the form's own calculations change nothing (Node stand-in) and Check Contract
  passes; real Acrobat (COM, own copies) 49/49: not dirty on open, every box reads back (172 per
  file), calculateNow changes no value or text size, Check Contract passes, a down-payment edit recalculates
  the plan and the ACH amount; printed through Acrobat (Adobe PDF printer) all 8 incl. blank, 6 letter pages,
  buttons and the screen-only note do not print; on-screen open of blank + filled copy: not dirty after paging
  every page. Not done: a Topaz pad signature on a tool-filled RIC.
- Tests: test-ric-rebuilt 38/0, ric-remarks-fit 29/0, ric-woicik-round 53/0, rulings-1202 114/0 (amended, see
  commit), ric-financing 31/0, ric-line-qty 26/0, cp-ric-pricing-guard 39/0, fin-dated-special 43/0,
  fin-custom-term 74/0, saved-status 79/0, september-promo 225/0; syntax 9 blocks 0 errors.

## 2026-12-05: Owned space prints on the family quote (Martice 12/05)
- With "Space already owned?" ticked the space and its ECF stay off the bill, but the family outputs now name
  the space on one row, no price, first under Cemetery Property: "Space already owned: Garden 6 – Sunrise ·
  Block 12, Lot 4, Space 2" (garden without its price tier (Good/Better/Best/Reserved), xN for qty > 1, then the
  location the counselor typed). Before, the quote listed a vault, setting and interment under no space at all.
- Where: family quote print page + PDF (cemetery-only, combined, Family Packet via bwCemQuoteModel /
  bwCombQuoteModel), the compare sheet (Option A, and Option B when its own "owned" box is ticked), copy/email
  text, the combined copy text and the short text quote. Owned-space checkbox hint now reads "No charge for space
  & ECF; quote lists it as owned".
- How: the row is NOT a quote line. _cemOwnedSpace is rebuilt by cemUpdate() (so a reloaded saved quote gets it
  back from its restored fields) and copied to _combCemOwned at the combined pull; _fqSurfaceGroups takes it as a
  noPrice row, and the HTML, PDF and compare renderers leave the amount cell empty. _cemLines, every total, the
  saved-quote lines and vintage check, and the contracts (RIC, CIRGAS, GA, At-Need) are unchanged.
- Not changed: owned niche / crypt (qNicheOwned) still prints no row; the on-screen summary panels; the legacy
  Google Sheets cloud print.
- Tests: new test-owned-space-prints 39/0 (PNGs in scratch/owned1205); family-quote-subtotal 41/0,
  combined-totals 50/0, combined-payment 95/0, compare-print 112/0, ric-financing 31/0, ric-line-qty 26/0,
  ric-rebuilt 38/0, ric-remarks-fit 29/0, ric-woicik-round 53/0, urn-burial-by-section 75/0, saved-lines 20/0,
  fq-disclosures 32/0, price-vintage exit 0; syntax 9 blocks 0 errors.

## 2026-12-06: Dashboard type, Option C (Martice picked it 12/06)
- dashboard.html only. Source Sans 3 alone, self-hosted from fonts/ (400, 400 italic, 600, 700 static files);
  the Google Fonts Plus Jakarta Sans link is gone. Every size one step up (body 16.5 px, case names 17, page
  titles 33, smallest text 14 px; was 10.5 to 13.5). Weights mapped to the files that exist (500 to 400, 800 to
  700), so nothing is faked. Greys raised in both themes (dark text-2/3 #D2D2E2/#B8B8CC, light #454559/#5A5A70),
  table headers and eyebrows use text-2, tabular lining figures everywhere, data cells semibold.
- Layout that had to follow: taller Cases rows, 40 px avatars, 256 px sidebar; Cases columns retuned per view
  (Martice, Chloe and All each get their own) so "Clearpoint · Confirmed", the location line and every status
  pill stay on one line at 1536 px; status column has a minimum so the nowrap pill never spills at narrower
  widths. Homes cards min 330 px; Homes Cards/List toggle moved up beside the tier tabs (keeps the first home
  above the fold at 1280x720); Homes action buttons line-height 1.25 so action rows line up.
- New: under 560 px the Cases table stacks into cards (labels move into each card). Before, the desktop table
  just overlapped itself on a phone.
- Print sheet: same layout, Source Sans 3, sizes +0.5 px. PDF fonts are TrueType (Type0), no Type3.
- Not changed: colours other than the greys, the due-banner title stays warn-coloured, no JS behaviour apart
  from the Chloe row class. Mockups: scratch/dash1206. Checks: scratch/dash_c (Firebase cut off, sample data).
- Tests: test-dashboard-homes 143/0 (fake Firebase phase only); Playwright sweep of Cases (3 views), detail,
  Tasks, Meals, Calendar, School, Homes, dark + light at 1536, plus 1280, 1180 and 390: 0 JS errors, no page
  overflow, no clipped text, min font 14 px; syntax 2 blocks 0 errors.

## 2026-12-06: GA contract page 1 adds up (Martice 12/06)
- index.html printGAContract only: page 1 "Total Allowance for Cash Advance Items" (Text12) now prints the sales
  tax + the cash-advance subtotal. Page 1 lists Sales Tax inside the cash-advance section and has no separate tax
  amount, so before this the page-1 boxes fell short of the grand total by exactly the tax (e.g. burial test
  $9,925.00 + $1,275.50 vs $11,594.71). Now $9,925.00 + $1,669.71 = $11,594.71.
- Not changed: what is taxed (florist flowers still taxed; open question for Martice), prices, page 3 (0 px
  change), ClearPoint/RIC/CIRGAS, quote PDFs. Found by a real-Acrobat calc check (scratch/calc1206).
- Tests: new test-ga-page1-total 37/0 (9 red on the old code); test-ga-urn-totals 26/0, test-ga-cp-multi-discount
  24/0, test-fh-courtesy-stacks-package 24/0 (their page-1 sum now = guaranteed + Text12), test-ga-custom-autoplaced
  11/0, test-ga-rental-casket 7/0, test-fh-receiving-remains 19/0. Field maps on 4 cases: Text12 is the only
  field that differs. Syntax 9 blocks 0 errors.

## 2026-12-07: "Pre-need funeral" label (Martice 12/07)
- index.html: the combined quote's payment page and print call the funeral home plan "Pre-need funeral" instead of
  "Pre-need insurance" (3 spots: on-screen title, printed section title, payment title). Wording only, no money.
- Tests: test-combined-payment 95/0 (expectations updated to the new label). Syntax 9 blocks 0 errors.

## 2026-12-07: WA Maxima rates under age 40 (Martice 12/07)
- Checked the Maxima table against GA Rates2Go (signed in, WA Maxima Revised, Preneed Life, Standard, Underwritten, monthly,
  $10,000): ages 18-90, every plan. Ages 36-90 already matched to the cent, including the round-up-to-5 bands and plan cutoffs.
  Ages 18-35 did not: the tool used the age-40 row. Added GA's bands 18-25, 26-30, 31-35 (rows 20/25/30/35); the floor moves
  to 20. Example, age 30 on $10,000: 8-Pay $171.43 -> $208.24 (GA), 10-Pay $148.21 -> $180.04 (GA).
- Proof: node check of getMaximaRates vs 26 GA ages x 5 plans = 130/130 match (30 mismatches before). Record:
  scratch/orchestrator/maxima_rates2go_check_1207.md. Syntax 9 blocks 0 errors.

## 2026-12-07: Inscription names follow the price list (Martice 12/07, r57)
- index.html Inscriptions card: groups and options now use the official price list's names (Ray's 11/18 list, tab
  11 = PCM book eff. 11/04/2026). The seven $660-$1,790 rows were filed as "Crypt/Niche Shutter"; they are FLUSH
  MARKER inscriptions: "Final Inscription: Flush Marker – In-shop, regular delivery" ($660), "... – On-site at
  cemetery (weather permitting)" ($745), "... – PCM pulls, engraves and re-sets" ($950), "Lettering & Design: Blank
  Flush Marker (up to 44 x 20)" ($1,180), "PCM Pick Up & Re-set: Flush Memorial" ($400), "Lettering & Design: Non-PCM
  Granite Flush Marker" ($1,790), "Final Inscription: Flush Companion Marker – both names at once" ($1,140). Uprights:
  "Final Inscription: Upright / Slant / Bench – ..." ($1,045/$1,070/$1,250/$1,445), "Lettering on Blank Monument –
  Inscription / Lettering Only (up to 36x24)" ($2,505/$1,620). Groups: Flush Marker & Pillow Inscriptions; Monument,
  Slant & Bench Inscriptions; Mausoleum & Columbarium Shutter Inscriptions (mausoleum rows unchanged). These lines no
  longer get an "Inscription: " prefix; a quote saved with an old name shows and prints the new one (same price).
- Granite front niche package (builder + Compare option B): "Shutter Inscription – In-shop" -> "Name and dates on the
  niche front" (Martice's wording, Adriano packet). Prices unchanged everywhere.
- Not changed: contract generators (RIC, CIRGAS, GA, ClearPoint). Their label matching sees the new names; see the r57
  report before pushing. Checked flags: no $715 default for crypt inscriptions, no pre-need certificate ($1,030/$1,470)
  and no $275 epitaph used as a final inscription on the website.
- Tests: price-index golden regenerated (13 names moved, 951 items, no price change; four moved out of "Plots & Spaces"
  / "Upright & Granite Monuments" into "Inscriptions & Services"); test-niche-maus-type 89/0, test-prices-source 66/0,
  test-bundle-prices-from-data 46/0 (fixture label), test-discontinued-vaults 37/0, test-discount-buckets 35/0,
  test-no-all-items-discount 41/0, test-rulings-1202 114/0, test-september-promo 225/0, test-space-dropdowns 72/0,
  test-family-quote-subtotal 41/0, test-family-packet 31/0, test-price-index-golden 6/0. Syntax 9 blocks 0 errors.

## 2026-12-07: Contracts unchanged by the inscription rename (Martice 12/07 "Yes do all", r57 guard)
- The rename above changed what the contracts' label matching saw. Before/after proof (origin/main 85c26e79 vs this
  branch, fake Firebase, every inscription option alone and with a flush marker, the granite niche package, a saved
  old label; real RIC PDF fields, standard and rebuilt form, and the CIRGAS Cemetery Contract sheet) found: RIC put
  the three flush final inscriptions (993-995, $660/$745/$950) on the Memorialization Type row instead of Other
  Merchandise, and the at-need import could prefill Memorial with an inscription line.
- index.html RIC: isMarker skips "Final Inscription: Flush Marker ..." (the old "Crypt/Niche Shutter" names never
  matched it). Every other option already matched the marker words before (Flush / Upright / Granite / Companion)
  and stays where it was. CIRGAS: lines starting "Lettering" / "PCM Pick Up" and "niche front" stay Other
  Merchandise. At-need import: no inscription / lettering / pick-up / niche-front line is used for Memorial,
  Vault or Open/Close (before, the PCM pick-up and companion inscriptions could land in Memorial; now blank).
- Result: 36 cases x 2 RIC forms, 0 row changes, 0 amount changes, CIRGAS cells identical; only description text
  differs. Acrobat (hidden COM copy): standard RIC with lawn space + flush marker + niche package + $660 final
  inscription: "Name and dates on the niche front" and "Final Inscription" in Other Merchandise at $660 each,
  Calculate changed 0 fields, totals $16,742.52, no overflow. Syntax 9 blocks 0 errors.

## 2026-12-08 - Guides: endowment care wording, not "in perpetuity"
- Washington RCW 68.40.085 makes it a misdemeanor for cemetery staff or salespeople to represent that an endowment
  care fund (or any care fund) is perpetual. Martice 12/08: remove it. The older note in this log that "in perpetuity"
  is correct wording is superseded.
- burial-guide, cemetery-property-guide, cremation-or-burial-guide (2 spots), urn-placement-guide (2 spots) now say
  endowment care funds or helps pay for ongoing care. PDFs rebuilt with scripts/build_guide_pdfs.mjs: Burial Guide p1
  and Cremation or Burial p2 changed only; links 0. Veterans guide 'perpetual care' (Tahoma national cemetery) kept.

## 2026-12-09 - Family quote PDF logo no longer squashed (quote tool)
- Martice 12/09: the Bonney Watson logo in the blue header of website quote PDFs looked wrong. His 12/09 FH quote PDF had the
  orange ring at 227x84 px instead of a 226x226 circle (letters stretched). Cause: _fqLogoPngBytes drew the viewBox-only logo SVG
  into a canvas; in his browser the image's default 300x150 box got stretched. Fix: give the SVG its real width/height before
  drawing. Same helper serves the family packet cover. Contract generators untouched.

## 2026-12-09 - FH builder: Shipping and Terramation are separate panels (quote tool)
- Martice 12/09: 'Shipping & Terramation Add-Ons' are not the same things. FH builder now has a 'Shipping Add-Ons' panel
  (International Processing, Combination Shipping Container, Air Tray) and a 'Terramation Add-Ons' panel (Laying in Ceremony),
  same items/prices/ids; price-list category rules split the same way. Verified headless: both panels render, items in the
  right panel, 0 page errors; syntax 9 blocks 0 errors.

## 2026-12-09 - Court of Honor niches carry the price-list bronze scrolls (quote tool)
- Martice 12/09 ('Yes fix those'): per the official price list (11.11.2026 rows 211-213), a Veterans Court of Honor single niche
  defaults to Bronze Scroll #5108 ($785); a companion niche to Surname Scroll #5702 ($915) + First Name/Date Scroll #5702DS
  ($415 per name, new Single/Companion picker). All other granite-front niches keep the $660 name-and-dates line. Old saved COH
  quotes reopen as saved. Verified headless (fake Firebase): COH single $5,601.14, companion Qty 2 $10,190.98, Terrace $6,238.64
  unchanged; niche suites pass. Tests updated for the 12/09 Shipping/Terramation split: panel count 40->41, price-index golden
  regenerated (only the 4 FH items' category name changed).

- 12/10 (Martice 12/09 "Correct"): companion cremorial units (452 Williamsburg, 453 Together Forever, 456 Court of Honor urn
  garden, 457 Rose Urn Garden) charge the space + endowment care once for a couple; recording, O&C and Williamsburg urn/setting
  stay per person. New option "Lake Urn Garden - Williamsburg Companion Cremorial"; single renamed "(Granite or Bronze)".
  Old saved quotes reopen as saved (hidden qCompanionOnce). 2 people: 452 $10,681.76, 453 $8,540, 456/457 $7,275 (match tour
  app). Full suite 6128 pass; only the known test-price-update-path line-ending failure. 3+ people = ceil(n/2) units (open).

- 12/10 (Martice 12/09 + 12/10): lawn crypts (Garden 21, 2 rights + 2 vaults included) offer no Second right; the one extra right
  is "Additional right" priced like a standard Garden 21 2nd right: $3,497.50 + $525.00 ECF = $4,022.50 (read from the G21
  option, follows price changes). Staff-only tooltip "Confirm pricing with a manager before selling."; family PDF shows
  "Additional Right" / "Additional Right - ECF". Compare builder (Option B) same. RIC Remarks now say "additional right(s) of
  interment in the lawn crypt" for this case (Martice "Yes, fix and push"); other RIC output byte-identical, checked in Acrobat.
  Syntax 9/0; suite 6,153 pass, only the known test-price-update-path line-ending failure. Desktop app 1.0.0.65 matches.

- 2026-12-11 Marker Photos and Etching guide: true-size photo outlines + tax-included prices (Martice "one to one photos
  are important", OK to go live). Every portrait, etching and litho price now x1.104 (e.g. 3.75x5 oval B&W $525 -> $579.60;
  diamond etch $2,035 -> $2,246.64), matching the Granite Markers booklet pp15-16 and the quote tool. PDF 2 -> 10 pages:
  every shape prints at actual size, 18/18 measured within 0.5 pt (8in shapes had been squeezed to 93.75%; both hearts
  redrawn to fill their square). Print at 100% / Actual size. Gates: PER_GUIDE_CAPS photos 10, true-size sheets exempt
  from the stranded-sheet check, manifest re-recorded for both marker PDFs (sizes PDF unaffected: all CSS scoped to
  ?part=photos). test-marker-guide-prices 89/0; verify_guide_pages only the 3 pre-existing stale guides (Cemetery
  Property, Cremation, Urn Placement). Syntax 9/0.

- 2026-12-12 Recording fee label (fc762cf3): when the quote's O&C is a ground inurnment ($985 urn vault or $875 urn
  garden) and there is no casket O&C, the ground recording line reads "Recording Fee – Inurnment" (casket stays
  "– Interment"; $235 unchanged). Saved quotes rebuild with the new label; saved RICs keep what they stored. Playwright
  21/21, full suite 6,154/0, syntax 9/0. RIC checked in Acrobat 12/12: "Inurnment" fits its box, no stray text.
- 2026-12-12 reference-docs/Marker_Sizes_Pricing_2026.pdf: 32x20 G1 Tariffed row corrected to $3,427.92 (was
  $4,146.62) in the 12/11 tax-label sweep. Martice approved the 12/11 guide tax fixes without further review.
- 2026-12-12 Browser tab icon (8bb27b2e): favicon.svg / favicon-32.png / favicon-180.png = the orange BW fleur-in-ring
  (#e84610, from the logo mark) linked in index.html head; replaces the browser's default globe (Martice).
- 2026-12-12 FH cremation caskets (071fa4fc): Grey Doeskin (#147970) and Clifton (#263630) in the cremation list read
  "Casket:" on a burial plan and "Cremation casket:" on a cremation plan / no plan; true containers keep "Cremation
  Container". Display only (stored line unchanged; saved quotes relabel on open). Same rule as desktop app 1.0.0.71.
  New suite 24/0; npm test 6,178/0; syntax 9/0; GA + ClearPoint field dumps 2,825 fields, 0 diffs. Not changed: GA/CP
  "Model # and Name" still says "Cremation Container: ..." (contract side, awaiting Martice).
- 2026-12-12 GA + ClearPoint "Model # and Name" (c5df350e): cremation-list items print "#<item #> <name>" with no
  "Cremation Container:" prefix on any plan, e.g. "#147970 Grey Doeskin Oval – Cloth, Crepe" (Martice: a cremation casket
  only means safe to cremate; copy the Batesville name with the item number). Field dumps 10 cases / 4,827 fields: only
  that field changed (18); regular casket 0 diffs. Rental combos unchanged in format. npm test 6,183/0; syntax 9/0.
- 2026-12-12 FH staff warnings (03755ae3, Martice): screen-only, never on family output. (1) A plan with savings and no
  qualifying item from BW: burial plans need a casket (rental or cremation-safe casket counts); cremation plans need a
  rental casket, cremation-safe casket or container ("This plan's savings apply only when ... is bought from Bonney
  Watson..."). Nothing is removed automatically (family may not have decided). (2) Cremation without a plan (or savings
  off) and no container: "No cremation container on this quote. Add one (Trayview from $480)...". Lines/totals/family
  models/text/saved state identical on 14 quotes; contracts untouched. npm test 6,223/0 (98 suites); syntax 9/0.
- 2026-12-12 FH "Remove plan savings" / "Restore plan savings" (a76db0d4, Martice): staff-only button in Plan Line Items
  (same as desktop app btnFhNoSave) for packages with savings; takes the package discount to 0 via a flag (no line
  prices edited), saved as noPlanSavings only when on; plan warnings now say "use Remove plan savings" and hide once
  removed. Flag off: quotes + GA/CP contracts identical (6,740 fields, 0 diffs); flag on: total up by exactly the
  savings, no savings line on family output; GA/CP 9 fields each (discount row, totals, CP trusted). npm 6,263/0.
- 2026-12-15 GA Single Pay to age 99 (c845efa2, Martice "Yes, raise to 99"): GA's live e-app issues WA Maxima Revised
  Single Pay up to age 99 (100 is invalid). WA_MAXIMA_PLANS Single Pay maxAge 90 -> 99; FH tab and Combined age boxes
  max 90 -> 99. Ages 91-99 rate off the 90 row (Single factor 1, pay once at the full price). Multi-pay cutoffs unchanged
  (2-Pay 85, 3-Pay 80, 5/8-Pay 75, 10-Pay 65). Contracts untouched (GA contract age box already allowed 120). Playwright
  on $3,784.92 at 85/90/91/95/99/100: Single Pay at 85-99 only, 2-Pay at 85 only, age 100 reads "(up to age 99)"; 70/0.
  test-combined-payment 95/0, test-payment-page-gates 31/0, test-fq-disclosures 32/0; syntax 9/0.
- 2026-12-17 ClearPoint keeps the math (6857bc55, Martice "keep the math so totals update"): generateClearPointContract now keeps the
  form's calculation order + number formats (fill_60, FP, CATotal, FPTotal, Amount Trusted), reversing the 7/29 strip; Tax's own
  calc (10.4% of casket/urn/merch rows only) stays removed so tax = the quote, and the Cremation Authorization / ACH pages stay
  script-free. 38 AFNumber money fields now store plain numbers (7725.00), pages look identical. Other Prep already on Additional
  Staff Services (comment added). Acrobat recalc S1-S5 (+$100 Embalming): every total +$100, no 1.#R. nojs 50/0 (rewritten),
  clearpoint-fields 72/0, cp-ric-pricing-guard 39/0, ga-cp-multi-discount 24/0, link-all-modules 34/0; syntax 9/0.
- 2026-12-17 Promotions extended through January 31, 2027 (f6d350c9, Martice "yes move the dates to january 31"): Q4 cemetery
  incentives + 0% financing special now end 1/31/2027 (FIN_SPECIALS through 2027-01-31; banner, valid-through, Payment Options
  note, dropdown label). PHX grid from 2/1/2027 (10%/60 = 8%, 25%/60 = 4%). Q4 names, mode ids, rates, rules unchanged.
  Mocked clock: 12/17 + 1/15 = 0% "through January 31, 2027" (screen, print, PDF); 2/1 = PHX, no banner. combined-payment
  109/0, september-promo 226/0, fin-dated-special 44/0, fin-custom-term 74/0, ric-financing 31/0, link-all 34/0; syntax 9/0.
  Desktop app: Settings "Q4 end date" + Promotions 1-4 EndDate moved to 2027-01-31 the same day.
- 2026-12-17 Promotion note, discounts only (2fc312fd, Martice "yes add it to the tool too"): cemetery Discounts staff line now adds "Only these
  discounts are guaranteed through January 31; all other prices follow the current price list and can change before then."
  september-promo 227/0 (new check), link-all 34/0; syntax 9/0. App tooltip gets the same rule next app round.
- 2026-12-17 Lawn space O&C always $985 (a2c0cad9, Martice ruling "985 for any lawn space, lets make it that simple"): bwGroundIsLawn (garden,
  then typed location, then separate urn vault) drives bwResolveGroundOC / bwGroundOCLow; lawn + combination urn now $985 (was $875 per
  10/22); urn gardens (Lake/Rest Haven, Rose, Court of Honor) $875, niches unchanged, Garden of Verses no O&C. Labels "Ground Inurnment,
  Lawn Space" / "Urn Garden"; At-Need warns on $875 for any lawn ground inurnment; old saved lawn quotes reprice +$110 on reopen.
  ground-inurnment-oc 82/0 (rewritten), urn-burial-by-section 75/0, prices-source 66/0, price-index-golden 6/0, link-all 34/0,
  cp-ric-pricing-guard 39/0, september-promo 227/0; syntax 9/0. data/prices.json notes + docs/PRICE_UPDATE.md still describe 10/22.
- 2026-12-17 Price rebuild fixed (2a684c72, Martice "Fix the script"): the map's build-prices.py had stopped since 12/07 (inscription menu
  renamed, c00b11ce) and did not know the 11/04 + 12/04 records (would have put MONOBAR:crypt 1,445 and the $415 crypt vase back).
  Now: inscription scrape matches "Final Inscription: Flush Marker" (old names as fallbacks), 4 records in CORRECTIONS, MONOBAR:crypt
  retired. Full rebuild = same current/rates/inventory as the committed file; sync-prices date only. prices-source 66/0,
  price-index-golden 6/0, ground-inurnment-oc 82/0, crypt-monobar-vase 65/0, link-all 34/0; syntax 9/0.
- 2026-12-21 App gap list, batch 1: wrong-money fixes (00903939 cemetery + merge c4e3b6c4 FH/payment/saved; Martice "put those other fixes
  in place"). Cemetery: Exempt-only discounts skip ECF + 2nd/3rd rights and stop at the exempt items (his ruling: cap, no spill); Family
  45-Day needs a date of passing day 1-45, private estates out; at-need gives $0 for Q4 + 45-Day (Veteran unchanged); qty 0 = none,
  typed amounts to the cent, manual % <= 100; Wilbert Bronze no double Wilbert Way set-up; 2nd different vault gets its own setting.
  FH/payment: every reset/load clears Maxima + combined picks; negative down = $0 with a staff note; cemetery "Nothing to finance";
  at-need locked to 1 person; casket replaces casket on 1 person; FH qty 0 = none, cents, % <= 100; Infant/Clergy suggestions removed
  (his ruling, Courtesy stays); unsaved-work question before Open/PDF/Send/Print; saved-list Print prints the real family quote.
  Full suite 6537/0 across 113 suites; syntax 9/0.
- 2026-12-21 App gap list, batch 2: Martice's 12/18 rulings on the website (93085407 cemetery + bb9140f1 FH, merged). Cemetery: Q4 Cremation
  20% only on cremation placements (crypts $0, lawn only with an urn; G19 + urn burial -2,299.00); Garden 21 lawn crypt 1st/2nd
  placements (double-depth O&C + recording, no vault/setting); two urns in one lawn space (one $985 O&C + 2 recordings); "Credit
  from an old contract" after tax ("Balance after credit", combined "Total after cemetery credit", non-blocking no-other-discounts
  warning); Existing Plans 15% (owned space/niche, markers, vault + setting, O&C + recording, tax split, never the $325 deed fee,
  1/31/2027 label only); nonprofit donation = no deed fee (quote + Deed Transfer tab); Option B gets the batch-1 discount rules.
  FH: urn allowance is a floor ("Urn allowance balance"); allowance + urn staff note; secondary graveside staff warning (chapel =
  rows 10/13, pkg items 7/27); Maxima per person on 2-person quotes; picked plan "Plan we talked about" + "Monthly from" on FH and
  combined PDFs (wording OK by Martice 12/21); plan item twice note; FH $500-or-$0 down. Full suite 6783/0 across 127; syntax 9/0.
- 2026-12-21 App gap list, batches 3 + 4 (277641e2 family outputs + 1ada342f items/rules, merged; deed letter garden list follows).
  Family outputs: FH-only quotes + FH comparison say "Bonney Watson Funeral Home" (12/14 ruling); owned space never prints (12/15);
  no tan fills on any family output (12/12); FH "Total paid" includes the down + "Due at signing" line; combined picks saved with the
  quote, cemetery typed plan reaches combined; Pierce label without "(Prepaid in Full...)"; combined prints notes; no "Your Family"
  when no name; Scattering Service Fee prints "No charge"; FH compare screen drops the cemetery estimate; "Family Service Director".
  Items/rules: Garden 7 Lakeside $6,995 + $1,050; Gethsemane / Veterans North / Lake Urn Garden boulders + Boulder Inurnment
  package; Paradiso bench $795 install + "on concrete" switch; marker/vase staff guidance by garden; owned crypt; Q4 % steppers
  (max, lower only); optional Approved by; both receptions; ECF quick reference; portrait labels (porcelain = niche fronts).
  Held: 5 discontinued vaults (asked), bronze cylinder urn + LUG sets (not on an official list), two lawn spaces (contracts).
  Full suite 7020/0 across 142; syntax 9/0.
- 2026-12-21 Catalog refresh (a9cbe301, Martice "yes I like this direction, go ahead"): six catalogs (all/metal/wood caskets,
  cremation & rental, urns, keepsakes) get a slim header + tabs, left filter column with live counts + chips + "No caskets match",
  4-up cards that are real links opening a FULL product page in a new tab (popup removed), "Print these N" kept on white, palette
  #466e86/#e84610. 494 generated product pages (caskets/ 189, cremation/ 13, urns/ 180, keepsakes/ 112): own title, noindex,
  ?family, enlarge, specs labeled by what they are, crematable by material (12/12), Family Service Director, one-page print with no
  links. Compare page catalog/compare.html (localStorage picks across tabs, Only show differences, phone scroll, one-page print).
  1000px urn/keepsake photos from the D: originals. Generator scripts/build_catalog_refresh.py (rerun after the old builders).
  Peer audit fixes folded in (close button, print labels, phone compare, keyboard, headings, Item # only when real, counts, contrast).
  Full suite 10498/0 across 143; family checker ALL PASS; syntax 9/0.
- 2026-12-21 Catalogs: CORRECTION to the refresh entry above: crematable is NOT by material. Martice: only the 18 caskets on BW's
  cremation list (= Batesville's list) can be cremated. Generator now reads the 18 from the Cremation & Rental page's "Caskets
  Suitable for Cremation" section: those say Yes / Burial or Cremation ("On our cremation list."); every other casket says No /
  Burial (44 wood caskets corrected). Also: "Sample engraving shown. Engraving is an additional cost." under the 68 sample-
  engraving urn/keepsake photos (cards, product pages, compare photos, print, catalog PDFs). 5934fa4e. Full suite 10530/0 (145).
- 2026-12-22 Sympathy Flowers: prices + new catalog layout (Martice: "our flowers need to be updated I think prices have changed as well and the
  catalog should work similarly to the new urn and casket catalogs"). Prices read from the florist's own site 12/22: one change (Red Rose
  Sanctuary Casket Spray T230-3A $275 -> $325) and two arrangements gone (Strength & Solace Spray T261-2A, Basket Full of Wishes T27-2A), so
  157 arrangements, 265 sizes. One price file now, scripts/flowers-data.json: the quote tool's Flowers dropdown is generated from it
  (scripts/sync_flower_options.py, between marker comments, one option per arrangement and size, value "price|item #"); it replaces the
  old hand-typed list (about 40 wrong prices, shared names, 4 items the florist does not sell). Old saved quotes keep their own flower names
  and prices; the picker is no longer restored with a quote (it would have come back as "No longer offered"). In the Price List every flower
  files under Flowers. sympathy-flowers.html joined the 12/21 catalog system: slim header, left filters (type, color, price) with live counts,
  search inside each arrangement's flowers, 4-up link cards, 157 product pages in flowers/, picks to catalog/compare.html, "Print these",
  phone layout. Florist's name and logo on the catalog, product pages, compare page and every print. The six casket/urn catalogs and their
  494 product pages are byte-identical. PDF rebuilt (59 pp, 0 links). guides.html count 157. After any flower price change: edit
  flowers-data.json, run python scripts/build_flowers_catalog.py (does the page, product pages, compare data and dropdown), then the PDF kit.
  New suite test-flowers.mjs (27/0); full suite 11694/0 (147); syntax 9/0.
- 2026-12-22 Catalogs: the BW logo is back at the top of "Print these" on every casket, urn, keepsake and flower catalog. It was only
  requested once the print had started, so it could come out blank (8 of 8 headless prints); catalog/catalog.js now loads it with the page (0 of 24).
- 2026-12-22 PCM Flat Marker Design Catalog, rebuilt (Martice: "yes build the PCM catalog like the pictures"; pictures in
  scratch/catalog-refresh/pcm1222/final). One card per PCM number: 988 (619 color proofs, 699 book drawings, 330 with both; all 330 pairs
  compared by eye, all the same artwork). The proof is the main picture and the book drawing the second one. Five tabs, each its own page:
  pcm-design-catalog.html (same address), pcm-elements.html, pcm-lettering.html, pcm-photos.html, pcm-sizes.html. One design page that reads the
  number from the address (pcm-design.html?n=1183), and pcm-compare.html (up to 4, big pictures, never a spec table, one printed page). Go to
  PCM #, left filters with live counts (names, 30 subjects, picture, shape, granite last and closed), search, sort, chips, "Print these" 12 to
  a page, phone filter sheet. Picks use the shared tray in catalog/catalog.js under their own name (pcm). Old links to parts of the old
  page (#sec-elements, #elcat-animals, #lt-trajan ...) forward to the right tab. Search matches whole words first ("car" never brings cardinals).
  Titles for the 369 book-only designs: data/pcm-desc-books.json (new), and those 369 use its tags ALONE (about 60 of the older tags named
  things not in the picture); 21 older tags on paired designs dropped too (NOT_IN_THE_PICTURE in the builder). PCM 867 moved to one name;
  961 (four names) is found under Two names and says Four names. Nothing is called an upright unless PCM says so (a wrong label could
  end up on an order): 26 ledgers (1004 to 1021, 2454 to 2459, and 245 and 258, which are the same pictures as 2457 and 2458) and 9 other tall
  ones PCM gives no label, badged Tall design with "Check with PCM before ordering." Their sentences say "A tall stone". All 35 sort last. Small card pictures in pcm-card-images/ (13.8 MB, made from the published, masked ones).
  Builder: python scripts/build_pcm_catalog.py (rewritten; writes all seven pages, the two data files and the card pictures; --check compares only).
  Hand-edited: catalog/pcm.js, pcm.css, pcm-lettering.js, pcm-lettering.css. The saved lettering picture now ends in the phone number, not a
  website. First load on a phone (10 Mb, slowed): 1.0 s, was 3.5 s; 592 page elements, was 23,712. verify_pcm_catalog.mjs rewritten for the new pages.
- 2026-12-23 Quote tool look-and-feel polish (Martice approved the round, then "fix the remaining layout bugs"). index.html only: layout and look,
  plus the saved-list search fix; no change to prices, saving, contracts at rest, PDFs, printouts or spreadsheets. Saved lists: search keeps spaces
  and capitals; on a laptop names show in full (status under the name, compare difference under the date) and comparing moves nothing. Compare
  panels: Option B stays inside; the two options stack under 1240px. Phone and tablet: plan rows and custom lines stack so amounts and x buttons
  stay on screen. Also Home addresses under their location names, no empty gap above the + Add buttons, matching heights beside the 36px boxes,
  readable Contacts headings, one focus ring, 120ms button hovers, dialogs ease in (off for reduced motion).
  New suites test-saved-search.mjs and test-layout-fit.mjs.
- 2026-12-24 Discount rows can be read (Martice: the promotion rate was "barely legible"). The rate is dark and bold in a wider box with no browser arrows
  over it, with full-size - and + buttons; Amount and Old contract # show in full, laptop and phone. Look only, no math change. test-layout-fit.mjs covers it.
