# Changing a cemetery fee

Fifteen cemetery service fees have exactly one source: **`data/prices.json`**. This page is how
you change one, what is *not* covered, and the one thing that still has to be fixed before the
path works end to end for opening & closing.

## The fifteen

| Key in `prices.json` | Today | Where it shows up in the tool |
|---|---|---|
| `OC:lawn_single` | 1,535 | O&C checkbox, Standard Burial bundle, comparison panel |
| `OC:lawn_double_1st` | 2,085 | O&C checkbox |
| `OC:lawn_double_2nd` | 1,535 | O&C checkbox |
| `OC:mausoleum_entombment` | 1,205 | O&C checkbox, both mausoleum bundles, comparison panel |
| `OC:mausoleum_inurnment` | 985 | O&C checkbox (urn in a crypt) |
| `OC:ground_inurnment` | 875 | Urn garden only (Lake/Rest Haven, Rose, Court of Honor): O&C checkbox, Standard Urn bundle in an urn garden, comparison panel, At-Need quick-fill |
| `OC:ground_inurnment_vault` | 985 | Any lawn space, urn vault or combination urn (Martice 12/17/2026): O&C checkbox, Standard Urn bundle in a lawn space, comparison panel, At-Need quick-fill |
| `OC:boulder_inurnment` | 1,425 | O&C checkbox |
| `OC:niche_inurnment` | 875 | O&C checkbox, both niche bundles, comparison panel |
| `OC:niche_non_inurnment` | 375 | O&C checkbox |
| `RECORDING:all` | 235 | recording checkboxes, every bundle, scattering package, comparison panel |
| `INSCRIPTION:all` | 660 | granite-niche and outdoor-mausoleum bundles, comparison panel |
| `MONOBAR:crypt_single_tandem` | 1,535 | indoor-mausoleum bundle and comparison panel: the bar for a Single, Tandem or Hidden companion crypt |
| `MONOBAR:crypt_deluxe` | 1,445 | the same, for a Deluxe companion crypt (3 bars: #6033 + 2 × #6239) |
| `MONOBAR_INSTALL:crypt` | 225 | every monobar install line (indoor-mausoleum bundle, comparison panel) |

Everything else the tool prices — caskets, urns, vaults, markers, funeral-home packages, the
inscription and vase menus, garden space prices — is still typed into `index.html` and is out
of scope here. `prices.json` has no schema for them and no source behind them.

**The bundles follow the item rows (2026-12-04).** The Standard Burial / Urn Burial bundles,
the standalone setting rows, the Garden of Meditation Interlude Urn and the comparison panel's
quick arrangements no longer carry their own copies of these prices. Change the item where it
is sold on its own and every bundle follows:

| Item | Change it here |
|---|---|
| Monticello Burial Vault, Monticello Urn Vault | the `#qVault` `<option>` (value and text) |
| Burial / Cremation Vault Setting | the `<label for="qSettingBurial">` / `qSettingCrem` text |
| Interlude Urn | its `URN_DATA` entry |

Still separate copies, update them by hand: the comparison panel's "Additional Vault" list
(`cmpB_vault`) and the At-Need CIRGAS quick-fill vault list. The $225 monobar install is read
from `MONOBAR_INSTALL:crypt` since 2026-12-04. `tests/test-bundle-prices-from-data.mjs`
holds today's bundle money to a recorded baseline; on a real price change it goes red by design.

**The indoor-crypt arrangement follows the crypt kind (2026-12-04).** The price list wins: the
counts are Ray's packages (Cemetery Price List for review 11-18-2026, sheet 3A, columns E / I / J):
Single 1 entombment + 1 bar #6031; Tandem 2 + 2 × #6031; Deluxe companion 2 + 3 bars at $1,445
(#6033 surname + 2 × #6239); Hidden companion 2 + 2 bars at $1,535. Each bar carries the $225
install; recording and O&C are once per entombment. The counselor picks the kind on the Indoor
Mausoleum Arrangement (its qty is CRYPTS) and on the comparison's Indoor Mausoleum; the monobar
count fills from the kind and stays editable for an exception. The tool cannot tell the kind (MIS's
space list carries none), so there is no default: no kind = no arrangement lines, the row asks, and
the cemetery, combined and comparison prints refuse. Until 12/04 every crypt was 1 entombment + 1
deluxe $1,445 bar per qty. A quote saved before then reopens asking for the kind, and the "quoted
then vs today" banner lists the four saved arrangement lines with their amounts. Ray's ECF column
is 10% rounded to the nearest $10; the tool's is exactly 10%, so a package can differ from Ray's
total by up to $5 per crypt there (50c-$1 on the rows tested). `tests/test-crypt-monobar-vase.mjs`.

## The update path

**Step 1 — change the price at the source and rebuild.**

```
cd wmp-cemetery-map
python scripts/build-prices.py
```

`build-prices.py` writes **both** `wmp-cemetery-map/data/prices.json` and
`bw-quote-tool/data/prices.json` in one run, which is what makes "single source" true rather
than aspirational: two files that are never written separately cannot drift.

Prices are **appended, never edited** — an increase is a new record with a later `effective`,
and the newest wins. `current` is resolved at build time so neither app implements the rule.
**Never hand-edit either copy of `prices.json`.**

**Step 2 — sync the tool.**

```
cd bw-quote-tool
npm run sync-prices
```

It rewrites the `BW_FEES` block in `index.html` and the nine O&C label amounts, prints every
amount that moved, and names any `prices.json` key the tool does not read.
`npm run sync-prices -- --check` reports without writing.

**Step 3 — verify, then deploy.**

```
npm run check     # index.html: 8 blocks, 0 errors
npm test          # the price suites are part of this
```

`npm test` includes three suites that exist for exactly this change:

- `test-prices-source.mjs` — every price the page quotes equals `prices.json`, read off the
  rendered quote lines rather than off a constant.
- `test-price-index-golden.mjs` — the 838 items the Price List and top-bar search can find.
  **A price change moves this fixture.** Regenerate it deliberately, and say why in the commit:
  `node scripts/price-index-snapshot.mjs --golden`
- `test-price-update-path.mjs` — runs this whole path against scratch copies.

The generator baseline (`scripts/baseline-capture.mjs` + `baseline-sign.mjs`) will also go red,
because contracts print dollar amounts. **On a real price change that is correct** — read the
diff, confirm only the intended amounts moved, then re-record the reference. On a refactor it
is a bug.

## MIS is the source of truth

Never load a price out of a printed or PDF sheet (Martice, 2026-07-26). A Serenity wall sheet
priced 5 of 48 niches and called three MIS-live spaces `reserved`. Claude cannot reach MIS —
every route failed on 2026-07-18 — so step 1 is always operator-driven.

## The loop, and the fix that closes it

`build-prices.py` produces the **O&C half of `prices.json` by scraping `index.html`**:

```python
rx = re.compile(r'<label for="qOC(?P<id>\w+)">(?P<label>[^<]*?)\s*[-—]+\s*\$(?P<amt>[\d,]+)</label>')
```

That is why those eight labels are literal text while every other displayed fee in the tool is
a `<span data-fee>` filled at boot. Making them spans returns **zero** matches — measured — and
the next rebuild would drop all eight O&C fees out of the file both apps read, with no error,
because the function returns an empty list rather than failing.

`sync-prices` therefore regenerates those eight amounts as text, and
`test-prices-source.mjs` section 8 runs the same regex over `index.html` so a tidy-up cannot
re-break it.

**Worked example, 2026-07-31 (sprint-09 Track S).** Urn-garden O&C moved 985 → 875 on the
operator's ruling against the 06/2026 packages sheet. Because of the loop, step 1 is the
`qOCGround` label in `index.html`, not the file: change the label, then
`python scripts/build-prices.py` in the map, then `npm run sync-prices` here. The dated
record in `CORRECTIONS` carries the provenance — it cannot carry the *value*, because
`current_of()` prefers a live-quote-tool record over a dated one and the scrape would win.

**Worked example, 2026-10-22: one fee became two.** The July ruling moved *every* ground
inurnment to $875, so every urn in a lawn space with a separate urn vault was quoted $110 low
(caught at contracts on a lawn-space RIC with a Monticello urn vault). Martice's rule: urn
gardens $875 with or without a vault (08-2026 urn-garden packages sheet); lawn space with a
separate urn vault or vault setting **$985** (Cemetery Merchandise & Services Price List, eff.
09/08/2026); lawn space with a combination urn vault $875 (Martice's practice, 10/22/2026;
the price list prints no combination-urn O&C, only that the Marbleon combination urn/vault
takes no setting fee). A new label `qOCGroundVault`
(`Ground Inurnment, Lawn Space with Separate Urn Vault — $985`) went into `index.html`, then
`GroundVault: ground_inurnment_vault` into the map's `OC_PRODUCTS` (with a dated `CORRECTIONS`
record), `build-prices.py`, `sync-prices`. `sync-prices` now expects as many labels as
`OC_LABEL_KEY` has keys instead of a literal 8. The quote picks the fee itself
(`bwResolveGroundOC`): the wrong pairing is corrected, not just flagged, and
`tests/test-ground-inurnment-oc.mjs` fails if it ever comes back.

### The other scrape, and why it now fails loudly

Two figures used to be read out of `MAPS/MVC_NewGlassFront_NicheMap_1.html`, which had since
been reworked: it now says glass-front niches carry **no** inscription fee and no longer
defines a `TAX` constant. Both true for that page — but `quote_tool_fees()` returned quietly
with fewer records, so the first rebuild after the rework would have shipped
`INSCRIPTION:all` at **$605** (the Jan-2025 workbook) and **no tax rate at all**, to both
apps, with a green run. Caught on 2026-07-31 by diffing the rebuild against the previous file.

Fixed map-side: inscription now comes from the tool's own `<select id="qInscType">`, the tax
rate from `index.html`'s `const TAX`, and **every scrape in `quote_tool_fees()` is required —
a pattern that stops matching calls `sys.exit`** instead of falling back to an older source.
`quote_tool_garden_ecf()` already worked that way; now they all do.

**If you rebuild `prices.json`, diff `current.fees` against the previous copy before you
commit it.** One intended amount should move and nothing else.

**The consequence, stated plainly: an O&C price cannot yet be changed from the file end.**
Step 1 would rebuild `prices.json` by reading the old amount straight back out of `index.html`.
The other three (`RECORDING`, `INSCRIPTION`, `MONOBAR`) come from workbooks and
`MAPS/MVC_NewGlassFront_NicheMap_1.html` and are unaffected.

**Open map-side, 2026-12-04.** This repo's `prices.json` was edited directly for the crypt
sheet: `MONOBAR:crypt` became `MONOBAR:crypt_single_tandem` (1,535) and
`MONOBAR:crypt_deluxe` (1,445), and `VASE:crypt` went 415 → 195, each as an appended dated
record. (Done 12/17/2026: the map's `build-prices.py` now carries these records and retires `MONOBAR:crypt`.) Before 12/17 the instruction was: add the
three records to its `CORRECTIONS` (copy them from this file's `fees` list) and stop it
emitting the old `MONOBAR:crypt` key, or the rebuild puts 1,445 for every crypt and the $415
vase back and `sync-prices` will refuse (the tool asks for the two new keys).

**The fix** is about twenty lines, map-side, in `build-prices.py`: replace `quote_tool_oc()`'s
scrape with an explicit table of the eight amounts, keeping the same `label`, `product`,
`effective: null` and `source` strings so the emitted file stays byte-identical. `prices.json`
then becomes genuinely upstream and the eight labels can become `data-fee` spans like the
rest. It was deliberately not done in this sprint: different repo, and verifying it properly
means running the full price build, which writes both copies of `prices.json` and reads
workbooks from `E:/Documents/CEMETERY MAPS`.

## Known gaps — open questions for MIS, not oversights

| Key | Situation |
|---|---|
| `VASE:crypt` (195), `VASE:niche` (260) | The file carries one vase per structure. The tool sells three distinct vase SKUs — Niche Vase w/ Ring $375, Niche Vase (ROAC) $275, Crypt Vase #5516 $195. `VASE:crypt` is $195 since 2026-12-04 (the crypt sheet's "Vase (includes installation)"), the same as the tool's option, and a test holds them equal; the option is still a literal. `VASE:niche` is not the tool's $275 ROAC vase. |
| `ROAC:*` — 70 niche prices | The tool has **no per-niche price at all**: the counselor types the niche price into the Price/Niche box. There is nothing to reconcile yet; wiring these up would be a new feature (pick a wall and level, get a price), not a de-duplication. |
| `ECF` 10%, `TAX` 10.4% | The file says ECF is 10% of "all property". The tool uses 10% for niches and crypts and **15% for garden spaces**, baked into each garden `<option>`, and its own reference card says 15%. The file cannot express that, so the rates are not sourced. |

## How the tool holds it

- `BW_FEES` in `index.html` is a **generated mirror** of `current.fees`, written by
  `scripts/sync-prices.mjs`. Never edit it by hand.
- It is inline rather than fetched because pricing has to be synchronous — `cemUpdate()` runs
  on every keystroke, and "not here yet" would be a `$0` line on a quote in front of a family.
- `bwFee(key)` is the only way a fee reaches a quote line. A missing key throws rather than
  returning 0: silently under-quoting is the one outcome worse than a visible error.
- `bwVerifyPriceFile()` re-checks the page against the **deployed** `data/prices.json` after
  load and shows a banner on a mismatch — that is what catches a deploy that shipped one file
  without the other. A fetch failure is a console error only, because nothing the counselor is
  about to do depends on that file arriving.
- Displayed amounts are `<span data-fee="KEY">`, filled synchronously at the end of the app
  script block. The Price List and top-bar search **regex-scrape those labels**
  (`buildPriceIndex`), so an item enters search only if its label reads `Name — $1,234`. Change
  the dash or the spacing and it vanishes with no error. That is why the format is asserted,
  with a negative control.

**Update, 2026-12-17: lawn is always $985.** Martice's ruling: "985 for any lawn space, lets make it that simple". The 10/22 lawn + combination urn $875 is gone: `bwGroundIsLawn` (garden, then typed location, then a separate urn vault) sends every lawn space to `OC:ground_inurnment_vault` $985; `OC:ground_inurnment` $875 is urn gardens only; niches unchanged. Labels became `Ground Inurnment, Lawn Space — $985` and `Ground Inurnment, Urn Garden — $875`. Amounts in `prices.json` did not change (only the two provenance notes). Note: `build-prices.py` currently stops on the inscription scrape (the `qInscType` wording changed 12/07, c00b11ce), so the notes were first updated by hand in both `prices.json` copies. **Fixed the same day:** the inscription scrape now reads the new `Final Inscription: Flush Marker – In-shop, regular delivery` name (old names kept as fallbacks); the 11/04 `OC:mausoleum_inurnment` and the 12/04 crypt records (`MONOBAR:crypt_single_tandem` / `crypt_deluxe`, `VASE:crypt` $195) are now in `CORRECTIONS`; and `MONOBAR:crypt` is a retired key that never resolves into `current`. A full rebuild now reproduces the committed file exactly (same `current`, rates and inventory; only the generated date and the inscription source text change).
