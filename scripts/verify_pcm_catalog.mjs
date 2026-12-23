// Gate for the PCM Flat Marker Design Catalog (rewritten 12/22/2026 for the new layout).
//
// The pages are GENERATED (scripts/pcm_extract.py -> data/pcm-catalog.json ->
// scripts/build_pcm_catalog.py), so the interesting failures are not typos: they are a
// silent drop in what got extracted, a number that lost its page or its picture, a filter
// whose count is not what it shows, and the "Go to PCM #" box, the one feature Martice
// asked for by name, quietly not finding a number any more.
//
// Sections 1 to 3 hold the data and the image files, as they always did. Section 4 on drives
// the pages. What a page should show is worked out here from the raw data files, never from
// catalog/data-pcm.js, so the gate cannot agree with the builder about a shared mistake.
//
//   node scripts/verify_pcm_catalog.mjs            # standalone, against localhost
//   BW_BASE=http://localhost:4040/ node scripts/...  # or a pinned server
//
// tests/test-pcm-catalog.mjs runs the same checks inside `npm test`.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { assertFamilyRegister } from './_no_mis_assert.mjs';
import { assertServesThisTree } from './served-tree-check.mjs';

export const PAGE = 'pcm-design-catalog.html';
export const PAGES = ['pcm-design-catalog.html', 'pcm-design.html', 'pcm-compare.html', 'pcm-elements.html',
                      'pcm-lettering.html', 'pcm-photos.html', 'pcm-sizes.html'];
export const DATA = 'data/pcm-catalog.json';
export const TAGS = 'data/pcm-catalog-tags.json';
export const SUBJECTS = 'data/pcm-subject-tags.json';
export const FAMILY_2020 = 'data/pcm-2020-family.json';

// ---- the two full-colour proof classes ----------------------------------------------
// Pacific Coast Memorials' own proofs: the artwork printed on the granite colour with
// sample lettering, rather than the design books' black-and-white plates. Two classes, one
// shape, so the checks are written once and run twice — a class that quietly loses a rule
// the other one keeps is exactly the failure a hand-copied second block produces.
//
// `idKeyed` is the difference that matters. A companion proof is keyed by its number. A
// SINGLE proof is keyed by a string id, because PCM's gallery serves "1148" and "1148-2"
// as different designs and on eight of the 372 the id and the number the gallery printed
// disagree. The join is on the id; the number is the only thing that may be shown.
export const PROOF_CLASSES = [
  { kind: 'single', key: 'singleProofs', sec: 'singles', idKeyed: true,
    dir: 'pcm-single-images', manifest: 'data/pcm-single-proofs.json',
    desc: 'data/pcm-desc-singles.json', heading: 'Single Marker Designs',
    option: 'single-proofs' },
  { kind: 'companion', key: 'proofs', sec: 'proofs', idKeyed: false,
    dir: 'pcm-companion-images', manifest: 'data/pcm-companion-proofs.json',
    desc: 'data/pcm-desc-companions.json', heading: 'Companion Designs',
    option: 'companion-proofs' },
];

// Eight single proofs carry a file id that is not their design number. This is the one
// that reads most like a typo and is not: the file is PCM1148.jpg, the gallery URL it came
// from is Headstone-Design-PCM-1448.jpg, and 1448 is the design. The card must PRINT 1448.
// Pinned by hand, because "the page agrees with the data" would pass just as happily on a
// page that printed the id — the whole point is which of the two fields reaches the family.
export const ID_NOT_NUM = { id: '1148', num: 1448 };

// The s17 PII hold, RELEASED by the operator 2026-08-07. Twelve companion proofs were held
// out of the public repo for carrying real identities. They now ship, and the manifest
// keeps each one's original reason under `released[].originalHoldReason` rather than
// deleting it. The numbers are pinned here on purpose: this is a decision about real
// people's names on a public site, and it must be a deliberate edit to this list — never a
// count that quietly follows whatever the manifest happens to say.
export const RELEASED = [2500, 2501, 2503, 2504, 2506, 2508, 2509, 2510,
                         2514, 2515, 2516, 2529];

// The flat-granite-only ruling, as numbers. Neither design book has an upright, slant,
// bench or bronze section — the only occurrences of those words are in the glossaries,
// which are outside every range below. "Silver Bronze" in the 2020 captions is a granite
// COLOR; 18 designs carry it and all 18 belong here.
// `single`/`companion` are pinned per book, not merely summed: the whole restructure turns
// on that split being right, and a total alone would pass a classification that moved a
// hundred plates across the line. The 2011 numbers are the BOOK's own printed sections and
// must never move (216 Individual + 130 Companion). The 2020 numbers are the sprint-23
// by-looking pass, recorded in data/pcm-2020-family.json; PCM 867 moved from two names to one
// on 12/22/2026 (one person, one pair of dates).
export const CENSUS = {
  '2020': { firstPage: 6, lastPage: 95, designs: 354, single: 242, companion: 112 },
  '2011': { firstPage: 6, lastPage: 94, designs: 346, single: 216, companion: 130 },
  elements: { firstPage: 10, lastPage: 297, cats: 18 },
};

// The two family-facing sections and the theme axis inside them, mirrored here rather than
// imported from the builder so the gate cannot agree with the builder about a shared
// mistake — the same reason FORMAT_PROBES computes its expectations off the data.
export const SECTIONS = [
  { family: 'single', label: 'Single Marker Designs', sec: 'sec-single', proof: 'singles' },
  { family: 'companion', label: 'Companion Designs', sec: 'sec-companion', proof: 'proofs' },
];
export const THEMES = ['Classic', 'Religious', 'Outdoors', 'Floral', 'Misc', 'Child',
                       'Ledgers'];

// PCM 2271 (GREENE) is printed under Companion/Religious on p.74 and again under
// Companion/Outdoors on p.82 of the 2011 book. The DATA carries both rows, because the book
// does. The catalog shows one card per number, so it is one card.
export const CROSS_LISTED = {
  '2011-2271': ['Companion Designs / Religious', 'Companion Designs / Outdoors'],
};

// ---- image headers, read from the bytes ----------------------------------------------
// Dimensions are asserted against the FILE, not against what the catalog claims and not
// against what a decoder library would hand back after it had already normalised things.
// A PNG's IHDR also carries the bit depth and colour type, which is how "the 1-bit output
// came back" is caught rather than merely "the file is still 300 px".
export function pngInfo(buf) {
  if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  if (buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  const out = { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20),
                depth: buf[24], colorType: buf[25], palette: 0 };
  let o = 8;
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o), id = buf.toString('ascii', o + 4, o + 8);
    if (id === 'PLTE') { out.palette = len / 3; break; }
    if (id === 'IDAT') break;
    o += 12 + len;
  }
  return out;
}

export function webpInfo(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  let o = 12;
  while (o + 8 <= buf.length) {
    const id = buf.toString('ascii', o, o + 4), len = buf.readUInt32LE(o + 4), d = o + 8;
    // VP8 (lossy) puts the size after a 3-byte frame tag AND a 3-byte sync code, and the
    // top two bits of each 16-bit field are a scale, not size — read either wrong and you
    // get five-digit garbage out of a 990 px image.
    if (id === 'VP8X') return { w: 1 + buf.readUIntLE(d + 4, 3), h: 1 + buf.readUIntLE(d + 7, 3) };
    if (id === 'VP8 ') return { w: buf.readUInt16LE(d + 6) & 0x3fff, h: buf.readUInt16LE(d + 8) & 0x3fff };
    if (id === 'VP8L') {
      const v = buf.readUInt32LE(d + 1);
      return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 };
    }
    o = d + len + (len & 1);
  }
  return null;
}

export function jpegInfo(buf) {
  if (buf.readUInt16BE(0) !== 0xffd8) return null;
  let o = 2;
  while (o + 9 < buf.length) {
    if (buf[o] !== 0xff) { o++; continue; }
    const m = buf[o + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { h: buf.readUInt16BE(o + 5), w: buf.readUInt16BE(o + 7) };
    }
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd9)) { o += 2; continue; }
    o += 2 + buf.readUInt16BE(o + 2);
  }
  return null;
}

export function imageInfo(rel) {
  const buf = fs.readFileSync(path.resolve(rel));
  if (/\.png$/i.test(rel)) return pngInfo(buf);
  if (/\.webp$/i.test(rel)) return webpInfo(buf);
  if (/\.jpe?g$/i.test(rel)) return jpegInfo(buf);
  return null;
}

export function dirBytes(dir) {
  let bytes = 0, files = 0;
  const walk = (p) => {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const q = path.join(p, e.name);
      if (e.isDirectory()) walk(q);
      else { files++; bytes += fs.statSync(q).size; }
    }
  };
  walk(path.resolve(dir));
  return { bytes, files };
}

export async function run(ck, base) {
  // REFUSE TO GRADE A PAGE WE ARE NOT READING FROM DISK. This gate reads the catalog, the
  // tags and the page source from cwd, but drives the RENDERED page over HTTP from `base`
  // — and dev-server.mjs serves the directory of the script that started it, so whichever
  // worktree got to port 3737 first answers for everybody. On 2026-08-03 that produced a
  // textbook false failure: this file at s12 HEAD, driven against a 3737 owned by main,
  // reported "144 passed, 10 failed" with every failure inside the new facet layer — the
  // data-driven half read the worktree and passed, the DOM-driven half read main's older
  // page and failed. Same commit on a correctly-served tree: 154/0.
  //
  // First statement in the function, before any ck(), so a wrong-tree run dies loudly
  // instead of emitting a hundred green checks and a plausible-looking cluster of reds.
  await assertServesThisTree(base, process.cwd(), 'the PCM catalog gate', [...PAGES, 'catalog/pcm.js', 'catalog/data-pcm.js', DATA, TAGS]);

  const data = JSON.parse(fs.readFileSync(path.resolve(DATA), 'utf8'));
  const tags = JSON.parse(fs.readFileSync(path.resolve(TAGS), 'utf8'));

  // ---- 1. the extraction census: flat granite only, from the pages we said ----
  for (const book of ['2020', '2011']) {
    const items = data.designs.filter((d) => d.book === book);
    const pages = items.map((d) => d.page);
    const c = CENSUS[book];
    ck(items.length === c.designs,
      `${book} book: ${items.length} designs (expected ${c.designs})`);
    ck(Math.min(...pages) >= c.firstPage && Math.max(...pages) <= c.lastPage,
      `${book} book: every design comes from pp. ${c.firstPage}-${c.lastPage} ` +
      `(saw ${Math.min(...pages)}-${Math.max(...pages)})`);
    for (const fam of ['single', 'companion']) {
      const n = items.filter((d) => d.family === fam).length;
      ck(n === c[fam], `${book} book: ${n} ${fam} designs (expected ${c[fam]})`);
    }
  }

  // ---- 1a. the family / theme axis the page groups on --------------------------------
  // Every design must land on it, exactly once, with a value from the closed set. A design
  // that lost its family would be dropped from BOTH sections and no count above would move
  // — the totals are per book, and a plate that is neither single nor companion is still a
  // plate in the 2020 book.
  const badFam = data.designs.filter((d) => !['single', 'companion'].includes(d.family));
  ck(badFam.length === 0,
    `every design carries family single|companion` +
    (badFam.length ? ` — ${badFam.length} do not, e.g. ${badFam[0].id} (${badFam[0].family})` : ''));
  const badTheme = data.designs.filter((d) => !THEMES.includes(d.theme));
  ck(badTheme.length === 0,
    `every design carries a theme from ${THEMES.join('/')}` +
    (badTheme.length ? ` — e.g. ${badTheme[0].id} (${badTheme[0].theme})` : ''));
  // A design id in two DIFFERENT sections would put the same marker in front of a family
  // twice under contradictory headings. The cross-listed plate repeats a section, never
  // crosses one.
  const famOf = new Map();
  const straddlers = [];
  for (const d of data.designs) {
    if (famOf.has(d.id) && famOf.get(d.id) !== d.family) straddlers.push(d.id);
    famOf.set(d.id, d.family);
  }
  ck(straddlers.length === 0,
    `no design belongs to both sections (${straddlers.join(', ') || 'none'})`);
  const secTotals = Object.fromEntries(SECTIONS.map((s) =>
    [s.family, data.designs.filter((d) => d.family === s.family).length]));
  ck(secTotals.single + secTotals.companion === data.designs.length,
    `the two sections account for every catalog row ` +
    `(${secTotals.single} + ${secTotals.companion} = ${data.designs.length})`);
  // The 130-companion ruling, preserved exactly across the restructure: the 2011 book's own
  // Companion section is 124 fmt=companion plus 6 companion LEDGERS, and every one of the
  // 130 must be in the Companion SECTION now that sections exist. This is the assertion the
  // restructure was most able to break silently.
  const c2011 = data.designs.filter((d) => d.book === '2011' && d.cat === 'Companion Designs');
  ck(c2011.length === 130 && c2011.every((d) => d.family === 'companion'),
    `all ${c2011.length} rows the 2011 book files under Companion Designs are in the ` +
    `Companion section (${c2011.filter((d) => d.fmt === 'companion').length} fmt=companion + ` +
    `${c2011.filter((d) => d.fmt === 'ledger').length} companion ledgers)`);

  // ---- 1a-ii. the 2020 override file is the source, and it covers the census ----------
  // scripts/pcm_extract.py cannot derive this from the PDF: the 2020 book prints no
  // Individual/Companion split at all. So the file is checked-in source, and "it exists and
  // matches the plates" is the only thing standing between a lost entry and 354 plates
  // quietly re-sorting themselves.
  const fam2020 = JSON.parse(fs.readFileSync(path.resolve(FAMILY_2020), 'utf8'));
  const nums2020 = new Set(data.designs.filter((d) => d.book === '2020')
    .map((d) => String(d.num)));
  const keys2020 = new Set(Object.keys(fam2020.family));
  const noCall = [...nums2020].filter((n) => !keys2020.has(n));
  const noPlate = [...keys2020].filter((n) => !nums2020.has(n));
  ck(noCall.length === 0 && noPlate.length === 0 && keys2020.size === CENSUS['2020'].designs,
    `${FAMILY_2020} covers exactly the ${CENSUS['2020'].designs} plates of the 2020 book ` +
    (noCall.length ? `— ${noCall.length} plate(s) with no call, e.g. ${noCall[0]} ` : '') +
    (noPlate.length ? `— ${noPlate.length} call(s) with no plate, e.g. ${noPlate[0]} ` : '') +
    `(${keys2020.size} entries)`);
  ck(Object.keys(fam2020.theme).length === keys2020.size,
    `${FAMILY_2020}: family and theme cover the same ${keys2020.size} numbers ` +
    `(theme has ${Object.keys(fam2020.theme).length})`);
  const drift2020 = data.designs.filter((d) => d.book === '2020' &&
    (d.family !== fam2020.family[String(d.num)] || d.theme !== fam2020.theme[String(d.num)]));
  ck(drift2020.length === 0,
    `every 2020 design's family and theme came from ${FAMILY_2020}` +
    (drift2020.length ? ` — ${drift2020.length} disagree, e.g. ${drift2020[0].id}` : ''));
  // The judgement calls are DECLARED, not buried. A pass that quietly emptied this list
  // would hide the fact that six of the 354 are arguable.
  ck(Object.keys(fam2020._ambiguous || {}).length > 0 &&
     Object.keys(fam2020._ambiguous).every((n) => keys2020.has(n)),
    `${FAMILY_2020} still declares its ${Object.keys(fam2020._ambiguous || {}).length} ` +
    `ambiguous plates, all of which are real numbers`);
  const ePages = data.elements.map((e) => e.page);
  ck(Math.min(...ePages) >= CENSUS.elements.firstPage &&
     Math.max(...ePages) <= CENSUS.elements.lastPage,
    `elements: every item comes from pp. ${CENSUS.elements.firstPage}-` +
    `${CENSUS.elements.lastPage} (saw ${Math.min(...ePages)}-${Math.max(...ePages)})`);
  ck(Object.keys(data.elementCats).length === CENSUS.elements.cats,
    `elements: ${Object.keys(data.elementCats).length} categories ` +
    `(expected ${CENSUS.elements.cats})`);
  ck(data.designs.every((d) => ['flat', 'ledger', 'individual', 'companion'].includes(d.fmt)),
    'every design is a flat marker, ledger or flat companion — no upright/slant/bench format');

  // Exactly one design is printed in two of the book's sections (see CROSS_LISTED). Any
  // OTHER repeat means the extractor matched one plate to two captions, so this asserts
  // the known set rather than merely tolerating duplicates.
  const cross = data.crossListed || {};
  ck(JSON.stringify(Object.keys(cross).sort()) === JSON.stringify(Object.keys(CROSS_LISTED).sort()),
    `only the documented cross-listings repeat a number (${Object.keys(cross).join(', ') || 'none'})`);
  for (const [id, groups] of Object.entries(CROSS_LISTED)) {
    ck(JSON.stringify((cross[id] || []).slice().sort()) === JSON.stringify(groups.slice().sort()),
      `${id} is listed in ${groups.join(' + ')}`);
    const imgs = new Set(data.designs.filter((d) => d.id === id).map((d) => d.img));
    ck(imgs.size === 1, `${id}'s two cards show the one design (${imgs.size} image path/s)`);
  }
  const inGroup = new Map();
  let groupDupes = 0;
  for (const d of data.designs) {
    const k = d.cat + '/' + d.sub + '/' + d.id;
    if (inGroup.has(k)) groupDupes++;
    inGroup.set(k, 1);
  }
  ck(groupDupes === 0, `no design appears twice inside one group (${groupDupes})`);
  const eDupes = data.elements.map((e) => e.code).filter((v, i, a) => a.indexOf(v) !== i);
  ck(eDupes.length === 0, `element codes are unique (${eDupes.slice(0, 4).join(', ') || 'none repeated'})`);

  // ---- 1b. the subject tagging: complete, in-vocabulary, and reaching the elements ----
  // Tagging 700 designs by eye is the kind of work that decays one forgotten design at a
  // time, so completeness is asserted rather than assumed.
  const untagged = data.designs.filter((d) => !(tags.designTags[d.id] || []).length);
  ck(untagged.length === 0,
    `every one of the ${data.designs.length} designs carries at least one subject tag` +
    (untagged.length ? ` — ${untagged.length} untagged, e.g. ${untagged[0].id}` : ''));
  const badTag = Object.entries(tags.designTags)
    .flatMap(([id, ts]) => ts.filter((t) => !tags.vocabulary[t]).map((t) => `${id}:${t}`));
  ck(badTag.length === 0,
    `every design tag is in the controlled vocabulary (${Object.keys(tags.vocabulary).length} terms)` +
    (badTag.length ? ` — stray ${badTag.slice(0, 3).join(', ')}` : ''));

  const stemRe = new RegExp(tags.stemRule);
  const stemOf = (code) => String(code).replace(stemRe, '').trim() || String(code).trim();
  const noStem = data.elements.filter((e) => !tags.elementStemTags[stemOf(e.code)]);
  ck(noStem.length === 0,
    `every one of the ${data.elements.length} elements resolves to a tagged stem` +
    (noStem.length ? ` — ${noStem.length} without, e.g. ${noStem[0].code}` : ''));

  const emptySyn = Object.entries(tags.synonyms).filter(([, v]) => !v.length).map(([k]) => k);
  ck(Object.keys(tags.synonyms).length >= 100 && emptySyn.length === 0,
    `${Object.keys(tags.synonyms).length} family words are wired to real tags` +
    (emptySyn.length ? ` — ${emptySyn.slice(0, 3).join(', ')} expand to nothing` : ''));

  // "flowers" must be a strictly wider net than "rose", or the synonym layer is doing
  // nothing and a family asking for flowers gets shown only roses.
  const taggedWith = (t) =>
    Object.entries(tags.designTags).filter(([, ts]) => ts.includes(t)).map(([id]) => id);
  const roseIds = new Set(taggedWith('rose'));
  const flowerIds = new Set(tags.synonyms.flowers.flatMap(taggedWith));
  ck(flowerIds.size > roseIds.size && [...roseIds].every((id) => flowerIds.has(id)),
    `"flowers" is a superset of "rose" in the data (${flowerIds.size} vs ${roseIds.size})`);

  // ---- 2. every referenced image is really on disk ----
  const all = [...data.designs, ...data.elements, ...data.photos, ...data.reference];
  const missing = all.map((x) => x.img).filter((p) => !fs.existsSync(path.resolve(p)));
  ck(missing.length === 0,
    `all ${all.length} referenced images exist on disk` +
    (missing.length ? ` — missing ${missing.length}, e.g. ${missing[0]}` : ''));

  // ---- 2b. resolution, encoding and the operator's size budgets ----
  // The catalog used to ship images far below what the books carry: 150 px 1-bit element
  // tiles off 270 px native art, 760 px photos off 4000 px frames. These checks assert the
  // *source's* resolution reached disk, that nothing was upscaled past it, and that the
  // three directories stay inside the budgets the operator set.
  const spec = data.imageSpec || {};
  ck(!!spec.elementDpi && !!spec.budgets,
    'the catalog records how its images were rendered (imageSpec)');
  ck(spec.elementDpi === spec.elementNativePpi,
    `elements are rendered at the book's own ${spec.elementNativePpi} ppi, not above it ` +
    `(elementDpi ${spec.elementDpi}) — anything higher would be invented detail`);

  const elInfo = data.elements.map((e) => ({ e, i: imageInfo(e.img) }));
  const badHeader = elInfo.filter(({ i }) => !i);
  ck(badHeader.length === 0,
    `every element image has a readable PNG header (${badHeader.length} unreadable)`);
  const drift = elInfo.filter(({ e, i }) => i && (i.w !== e.px[0] || i.h !== e.px[1]));
  ck(drift.length === 0,
    `every element file's real size matches the size the catalog records` +
    (drift.length ? ` — ${drift.length} disagree, e.g. ${drift[0].e.code}` : ''));
  const elLong = elInfo.filter(({ i }) => i).map(({ i }) => Math.max(i.w, i.h));
  const elMin = Math.min(...elLong), elMax = Math.max(...elLong);
  const elMed = elLong.slice().sort((a, b) => a - b)[elLong.length >> 1];
  // The floor is derived from what previously SHIPPED (elementPrevCapPx, 150) rather than
  // from a round number: the claim being gated is "no tile is worse than before", and a
  // flat ">= 280" would be a lie — the trimmed native tiles are 270-300 px, and 3,415 of
  // the 3,973 sit below 280 because the book's own art does.
  ck(elMin > spec.elementPrevCapPx,
    `every element tile beats the old ${spec.elementPrevCapPx} px ceiling ` +
    `(smallest long edge ${elMin})`);
  ck(elMed >= spec.elementPrevCapPx * 1.8,
    `the median element tile is ${elMed} px, ≥1.8x the old ${spec.elementPrevCapPx}`);
  ck(elMax <= spec.elementCapPx,
    `no element tile exceeds the ${spec.elementCapPx} px cap (largest ${elMax})`);
  const notPal = elInfo.filter(({ i }) => i && (i.colorType !== 3 || i.depth === 1));
  ck(notPal.length === 0,
    `every element tile is antialiased palette art, not 1-bit line art` +
    (notPal.length ? ` — ${notPal.length} are not, e.g. ${notPal[0].e.code}` : ''));
  const tooMany = elInfo.filter(({ i }) => i && i.palette > spec.elementGreyLevels);
  ck(tooMany.length === 0,
    `every element palette is within the ${spec.elementGreyLevels} grey levels the ` +
    `budget was measured on (${tooMany.length} over)`);

  const shot = data.photos.filter((p) => p.img.startsWith('pcm-example-images/'));
  const phInfo = shot.map((p) => ({ p, i: imageInfo(p.img) }));
  const phDrift = phInfo.filter(({ p, i }) => !i || i.w !== p.px[0] || i.h !== p.px[1]);
  ck(phDrift.length === 0,
    `every example photo's real size matches the catalog (${phDrift.length} disagree)`);
  const phLong = phInfo.map(({ i }) => Math.max(i.w, i.h));
  ck(Math.min(...phLong) > spec.photoPrevPx,
    `every one of the ${shot.length} example photos beats the old ${spec.photoPrevPx} px ` +
    `(smallest ${Math.min(...phLong)})`);
  ck(Math.max(...phLong) <= spec.photoPx,
    `no photo exceeds the ${spec.photoPx} px budget ceiling (largest ${Math.max(...phLong)})`);
  // Exactly one frame is source-limited: index 58's crop leaves 1060 px of original pixels,
  // and upscaling it to the cap would be inventing them. Asserted as "at most one" so a
  // second one appearing is a real finding.
  const belowCap = phLong.filter((v) => v < spec.photoPx).length;
  ck(belowCap <= 1,
    `${shot.length - belowCap} of ${shot.length} photos reach the ${spec.photoPx} px cap; ` +
    `${belowCap} is source-limited`);

  const refInfo = data.reference.map((r) => ({ r, i: imageInfo(r.img) }));
  const refDrift = refInfo.filter(({ r, i }) => !i || i.w !== r.px[0] || i.h !== r.px[1]);
  ck(refDrift.length === 0,
    `every reference plate's real size matches the catalog (${refDrift.length} disagree)`);
  // Sanity, not just equality: a WebP header read at the wrong offset yields five-digit
  // garbage, and a plate that "claims" 35124x42846 is a broken reader or a broken file.
  const insane = refInfo.filter(({ i }) =>
    !i || i.w < 200 || i.h < 200 || i.w > 8000 || i.h > 8000 || i.w < i.h);
  ck(insane.length === 0,
    `every reference plate reports a sane landscape page size ` +
    (insane.length ? `— ${insane[0].r.img} says ${insane[0].i.w}x${insane[0].i.h}` :
      `(all ${refInfo[0].i.w}x${refInfo[0].i.h})`));
  ck(Math.min(...refInfo.map(({ i }) => i.w)) >= spec.referencePrevPx * 1.4,
    `reference plates are at least 1.4x the old ${spec.referencePrevPx} px wide ` +
    `(${Math.min(...refInfo.map(({ i }) => i.w))} px, 2.1x the pixels)`);

  // ---- 2b. the COMPANION DESIGN PROOFS (sprint-17) --------------------------------
  // Pacific Coast Memorials' own full-colour proofs of the companion designs. They are a
  // separate SOURCE CLASS, not replacements: 119 of the numbers are also printed as book
  // plates and both ship, so a family can be shown the plate and the proof of one design.
  //
  // THE NO-MASKING RULING IS THE POINT OF HALF THESE CHECKS. Operator, 2026-08-05: these
  // ship with their artwork intact. The s15 photo-mask regime — 84 plates whose ceramic
  // portraits the Real-ESRGAN upscaler rebuilt wrong, blanked by scripts/pcm_photo_mask.py
  // — covers pcm-design-images/ and nothing else, because nothing in the proof class is
  // upscaled. Two rulings living in one catalog is exactly the arrangement that rots, so
  // the separation is asserted in BOTH directions: no proof may drift under the mask
  // regime, and no masked plate may drift out of pcm-design-images/. A future sprint that
  // "tidies up" by pointing the masker at every image directory fails here instead of
  // silently blanking 232 proofs the operator asked to keep whole.
  const UPSCALE_MANIFEST = 'data/pcm-upscale-manifest.json';
  const MASK_REGIONS = 'data/pcm-photo-masks.json';
  const vocabulary = JSON.parse(fs.readFileSync(path.resolve(SUBJECTS), 'utf8')).vocabulary;
  const plateNums = new Set(data.designs.map((d) => d.num));

  // Every class gets the same census, computed per class and carried into the DOM section
  // below. `cls.rows` / `cls.text` / `cls.proofOnly` are what the page-driving half asserts
  // against, so the two halves cannot disagree about what shipped.
  const CLASSES = [];
  for (const c of PROOF_CLASSES) {
    const rows = data[c.key] || [];
    const man = JSON.parse(fs.readFileSync(path.resolve(c.manifest), 'utf8'));
    const text = JSON.parse(fs.readFileSync(path.resolve(c.desc), 'utf8')).designs;
    const keyOf = (r) => String(c.idKeyed ? r.id : r.num);

    ck(rows.length > 0, `the catalog carries the ${c.kind} proof class (${rows.length})`);
    ck(man.count === rows.length && man.files.length === rows.length,
      `${c.manifest} and the catalog agree on the count ` +
      `(${man.count} / ${man.files.length} / ${rows.length})`);

    // Both directions across data <-> disk. A one-way check passes happily while half the
    // images are orphans nobody links to, or while the data names files that 404.
    const onDisk = new Set(fs.readdirSync(path.resolve(c.dir)));
    const named = new Set(rows.map((p) => path.basename(p.img)));
    const orphans = [...onDisk].filter((f) => !named.has(f));
    const absent = [...named].filter((f) => !onDisk.has(f));
    ck(orphans.length === 0,
      `no orphan file in ${c.dir}/ that the catalog never names` +
      (orphans.length ? ` — ${orphans.slice(0, 4).join(', ')}` : ''));
    ck(absent.length === 0,
      `every ${c.kind} proof the catalog names is on disk` +
      (absent.length ? ` — missing ${absent.slice(0, 4).join(', ')}` : ''));

    const info = rows.map((p) => ({ p, i: imageInfo(p.img) }));
    const drift = info.filter(({ p, i }) => !i || i.w !== p.px[0] || i.h !== p.px[1]);
    ck(drift.length === 0,
      `every ${c.kind} proof file's real size matches the catalog (${drift.length} disagree)`);
    const long = info.filter(({ i }) => i).map(({ i }) => Math.max(i.w, i.h));
    ck(Math.max(...long) <= spec.proofPx,
      `no ${c.kind} proof exceeds the ${spec.proofPx} px class (largest ${Math.max(...long)})`);
    ck(Math.min(...long) === spec.proofPx,
      `every ${c.kind} proof reaches the ${spec.proofPx} px class — the sources are ` +
      `720-800 px, so nothing here is enlarged and nothing is short ` +
      `(smallest ${Math.min(...long)})`);

    // Byte-determinism. The encode is pinned (LANCZOS -> WebP q70 method 6) and the
    // manifest carries a sha256 per file, so a re-run that lands different bytes — a
    // Pillow upgrade, a quality tweak someone made locally — fails here instead of
    // shipping a silent re-encode of hundreds of images.
    const hashDrift = man.files.filter((e) => {
      if (!fs.existsSync(path.resolve(e.img))) return true;
      const h = crypto.createHash('sha256')
        .update(fs.readFileSync(path.resolve(e.img))).digest('hex');
      return h !== e.sha256 || fs.statSync(path.resolve(e.img)).size !== e.bytes;
    });
    ck(hashDrift.length === 0,
      `every ${c.kind} proof's bytes still hash to the manifest — the encode is ` +
      `deterministic` +
      (hashDrift.length ? ` — ${hashDrift.length} drifted, e.g. ${hashDrift[0].img}` : ''));

    // A source that could not be downloaded is RECORDED, not rounded away. Each entry
    // carries a reason, and none of them may have quietly shipped anyway.
    const unavailable = man.unavailable || [];
    ck(unavailable.every((u) => typeof u.reason === 'string' && u.reason.length >= 20),
      `${c.manifest} says why each of its ${unavailable.length} unavailable source(s) is ` +
      `missing rather than dropping them from the count`);
    const ghostShipped = unavailable.filter((u) =>
      rows.some((r) => keyOf(r) === String(u.id ?? u.num)));
    ck(ghostShipped.length === 0,
      `no unavailable ${c.kind} source reached the catalog` +
      (ghostShipped.length ? ` — ${ghostShipped.map((u) => u.id ?? u.num).join(', ')}` : ''));

    // ---- the no-masking ruling, per class ----
    ck(man.settings && man.settings.masked === false &&
       typeof man.settings.maskingRuling === 'string' &&
       man.settings.maskingRuling.length >= 20,
      `${c.manifest} records the operator's no-masking ruling for this class`);

    // ---- the curated text, joined both ways ----
    // The join is the thing that breaks silently: a row with no description ships a card
    // with a blank title, and a description with no row is work nobody will ever see.
    const keys = rows.map(keyOf);
    const noText = keys.filter((k) => !text[k]);
    const orphanText = Object.keys(text).filter((k) => !keys.includes(k));
    ck(noText.length === 0 && orphanText.length === 0,
      `${c.desc} covers every one of the ${rows.length} ${c.kind} proofs and describes ` +
      `nothing that does not ship` +
      (noText.length ? ` — ${noText.length} undescribed, e.g. ${noText[0]}` : '') +
      (orphanText.length ? ` — ${orphanText.length} orphaned, e.g. ${orphanText[0]}` : ''));
    const blank = keys.filter((k) => text[k] &&
      (!String(text[k].title || '').trim() || !String(text[k].desc || '').trim()));
    ck(blank.length === 0,
      `every ${c.kind} proof carries a non-empty title AND a non-empty description` +
      (blank.length ? ` — ${blank.length} blank, e.g. ${blank[0]}` : ''));
    // The tags are the SAME slugs the book plates use. That is the point of the shared
    // vocabulary and the reason the chips are worth anything: one search reaches a plate
    // and a proof of the same subject, and explains both the same way.
    const strayTag = [...new Set(keys.flatMap((k) =>
      (text[k]?.tags || []).filter((t) => !vocabulary[t])))];
    ck(strayTag.length === 0,
      `every ${c.kind} proof tag is in the shared vocabulary of ${SUBJECTS} ` +
      `(${Object.keys(vocabulary).length} terms)` +
      (strayTag.length ? ` — stray ${strayTag.slice(0, 4).join(', ')}` : ''));
    ck(keys.every((k) => (text[k]?.tags || []).length > 0),
      `no ${c.kind} proof ships with an empty tag list`);

    // ---- the repeat rule and the overlap census ----
    const nums = new Set(rows.map((p) => p.num));
    const alsoPlate = [...nums].filter((n) => plateNums.has(n));
    const proofOnly = [...nums].filter((n) => !plateNums.has(n));
    ck(new Set(keys).size === rows.length &&
       new Set(rows.map((p) => p.img)).size === rows.length,
      `each shipped ${c.kind} proof key appears EXACTLY once and owns exactly one file ` +
      `(${new Set(keys).size} keys, ${rows.length} rows)`);
    ck(alsoPlate.length + proofOnly.length === nums.size && proofOnly.length > 0,
      `${alsoPlate.length} ${c.kind} proof numbers are also book plates (both ship, ` +
      `neither replaces the other) and ${proofOnly.length} are designs the books never ` +
      `printed`);

    CLASSES.push({ ...c, rows, man, text, keys, keyOf, nums, alsoPlate, proofOnly,
                   langs: keys.map((k) => text[k]?.language).filter(Boolean) });
  }
  const singleCls = CLASSES.find((c) => c.kind === 'single');
  const compCls = CLASSES.find((c) => c.kind === 'companion');
  const proofs = compCls.rows;
  const proofNums = compCls.nums;
  const alsoAPlate = compCls.alsoPlate;
  const proofOnly = compCls.proofOnly;

  // No number is both a single proof and a companion proof. The jump box relies on this —
  // it takes the first proof card matching a number, in page order — so it is asserted
  // rather than assumed. If it ever stops being true the jump has to become a choice, not
  // a first-match.
  const bothClasses = [...singleCls.nums].filter((n) => compCls.nums.has(n));
  ck(bothClasses.length === 0,
    `no design number is both a single and a companion proof, so a number resolves to ` +
    `one card` + (bothClasses.length ? ` — ${bothClasses.slice(0, 4).join(', ')}` : ''));

  // The id/number split, which exists on the singles alone. A card that printed its file
  // id would be showing a number PCM never used for that design.
  const idNum = singleCls.rows.filter((r) => String(r.id) !== String(r.num));
  const pinned = singleCls.rows.find((r) => String(r.id) === ID_NOT_NUM.id);
  ck(idNum.length > 0 && pinned && pinned.num === ID_NOT_NUM.num,
    `${idNum.length} single proofs carry a file id that is not their design number, ` +
    `including the pinned one: id ${ID_NOT_NUM.id} is design PCM ${pinned && pinned.num} ` +
    `(expected ${ID_NOT_NUM.num})`);

  // ---- the s17 PII hold, and its release -------------------------------------------
  // Twelve companion proofs were held out of this public repo for carrying real identities
  // (full names with a home town or in Vietnamese, exact dates, portrait photographs). The
  // operator released all twelve on 2026-08-07. The check did not go away with the hold —
  // it INVERTED, and it still has to name the same twelve numbers and still has to carry
  // each one's reason, because "these twelve were looked at and a decision was made about
  // them" is the fact worth keeping. `held` is now the empty set and must stay empty
  // unless somebody deliberately holds something again.
  const pman = compCls.man;
  const held = pman.held || [];
  const released = pman.released || [];
  ck(held.length === 0,
    `${compCls.manifest} holds nothing back today (${held.length} held) — the s17 hold was ` +
    `released by the operator on 2026-08-07`);
  ck(held.every((h) => typeof h.reason === 'string' && h.reason.length >= 12),
    `…and anything held again would still have to say why (${held.length} entries checked)`);
  const relNums = released.map((r) => r.num).sort((a, b) => a - b);
  ck(JSON.stringify(relNums) === JSON.stringify(RELEASED),
    `${compCls.manifest} records exactly the ${RELEASED.length} released numbers ` +
    `(${relNums.join(', ')})`);
  ck(released.every((r) => typeof r.originalHoldReason === 'string' &&
                           r.originalHoldReason.length >= 12),
    `every released proof keeps the reason it was originally held ` +
    `(e.g. "${(released[0] || {}).originalHoldReason || ''}")`);
  const relMissing = RELEASED.filter((n) => !proofNums.has(n));
  const relOffDisk = RELEASED.filter((n) =>
    !fs.existsSync(path.resolve(compCls.dir, `${n}.webp`)));
  ck(relMissing.length === 0 && relOffDisk.length === 0,
    `all ${RELEASED.length} released proofs really shipped — in the catalog and on disk` +
    (relMissing.length ? ` — not in the catalog: ${relMissing.join(', ')}` : '') +
    (relOffDisk.length ? ` — not on disk: ${relOffDisk.join(', ')}` : ''));
  const heldShipped = proofs.filter((p) => held.some((h) => h.num === p.num));
  ck(heldShipped.length === 0,
    `no held proof reached the catalog` +
    (heldShipped.length ? ` — ${heldShipped.map((p) => p.num).join(', ')}` : ''));

  // ---- the no-masking ruling, both directions ----
  const upman = JSON.parse(fs.readFileSync(path.resolve(UPSCALE_MANIFEST), 'utf8'));
  const proofDirs = PROOF_CLASSES.map((c) => c.dir);
  const proofUnderUpscale = upman.files.filter((f) =>
    proofDirs.some((d) => f.path.replace(/\\/g, '/').startsWith(d + '/')));
  ck(proofUnderUpscale.length === 0,
    `no proof of either class is listed in ${UPSCALE_MANIFEST} — the upscale/mask ` +
    `pipeline is the book plates' and does not reach these classes` +
    (proofUnderUpscale.length ? ` — ${proofUnderUpscale.map((f) => f.path).join(', ')}` : ''));
  const strayPlate = upman.files.filter((f) => !f.path.replace(/\\/g, '/').startsWith('pcm-design-images/'));
  ck(strayPlate.length === 0,
    `and the reverse: every masked/upscaled entry is still a book plate under ` +
    `pcm-design-images/ (${strayPlate.length} stray)`);
  const maskDoc = JSON.parse(fs.readFileSync(path.resolve(MASK_REGIONS), 'utf8'));
  const maskedProof = (maskDoc.plates || []).filter((pl) =>
    (pl.book || '').toLowerCase() === 'proof' || proofDirs.includes(pl.dir || '') ||
    proofDirs.some((d) => (pl.img || '').startsWith(d + '/')));
  ck(maskedProof.length === 0,
    `${MASK_REGIONS} names no proof of either class — the photographs on these stay` +
    (maskedProof.length ? ` — ${maskedProof.length} listed` : ''));
  ck((maskDoc.plates || []).every((pl) => pl.book === '2020' || pl.book === '2011'),
    `every photo-mask entry still belongs to a design BOOK, not to a proof or a photo`);

  for (const n of alsoAPlate.slice(0, 3)) {
    const plate = data.designs.find((d) => d.num === n);
    ck(/companion/i.test(plate.cat + ' ' + plate.fmt),
      `PCM ${n} overlaps a plate the book files as a companion design ` +
      `(${plate.cat} / ${plate.sub}) — the class is what it says it is`);
  }
  // …and the singles' overlaps land on plates the books file as INDIVIDUAL designs, which
  // is the reverse claim and the one that would catch the two classes being swapped.
  for (const n of singleCls.alsoPlate.slice(0, 3)) {
    const plate = data.designs.find((d) => d.num === n);
    ck(!/companion/i.test(plate.cat + ' ' + plate.fmt),
      `PCM ${n} overlaps a plate the books do NOT file as a companion ` +
      `(${plate.cat} / ${plate.sub}) — the single class is what it says it is`);
  }

  for (const [dir, cap] of Object.entries(spec.budgets || {})) {
    const { bytes, files } = dirBytes(dir);
    ck(bytes <= cap,
      `${dir}: ${files} files, ${(bytes / 1e6).toFixed(2)} MB ` +
      `within the ${(cap / 1e6).toFixed(0)} MB budget`);
  }

  // ---- 3. no prices, no em dashes, no record-keeping words, no website link in a print ----
  const texts = Object.fromEntries([...PAGES, 'catalog/pcm.js', 'catalog/pcm-lettering.js', 'catalog/pcm.css', 'catalog/pcm-lettering.css']
    .map((f) => [f, fs.readFileSync(path.resolve(f), 'utf8')]));
  for (const p of PAGES) {
    assertFamilyRegister(ck, p, texts[p]);
    const body = texts[p].replace(/<!--[\s\S]*?-->/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
    const money = body.match(/\$\s?[\d,]+(\.\d\d)?/g) || [];
    ck(money.length === 0, `${p}: no prices on a design-lookup page${money.length ? ' - found ' + money.slice(0, 3) : ''}`);
    ck(!/—|&mdash;/.test(body), `${p}: no em dashes`);
    ck(!/advis[eo]r/i.test(body), `${p}: nobody is called an advisor`);
  }
  ck(!/—/.test(texts['catalog/pcm.js'].replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')), 'catalog/pcm.js puts no em dash on a page');
  ck(!/bonneywatson\.com(?!\W*·)|bwquotetool/i.test((texts['catalog/pcm.js'] + texts['catalog/pcm-lettering.js']).replace(/mmorrison@bonneywatson\.com/g, '')),
    'no print or saved picture carries a website address');
  ck(!/\.save\(|persistSavedQuotes|firebase/i.test(PAGES.map((p) => texts[p]).join('') + texts['catalog/pcm.js']), 'the marker pages never touch saved quotes');

  // ---- 3b. the small card pictures ----
  // Each one is made from a picture that is already published. A photo-masked plate changes its
  // bytes when it is masked, so "made from the bytes on disk today" is what keeps every card
  // masked too.
  const cardMan = JSON.parse(fs.readFileSync(path.resolve('data/pcm-card-images.json'), 'utf8')).files;
  const sha16 = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.resolve(f))).digest('hex').slice(0, 16);
  const cardNames = Object.keys(cardMan);
  const staleCard = cardNames.filter((n) => sha16(cardMan[n][0]) !== cardMan[n][1]);
  ck(staleCard.length === 0, `all ${cardNames.length} card pictures were made from the pictures published today, masks included` +
    (staleCard.length ? ` - ${staleCard.length} stale, e.g. ${staleCard[0]}` : ''));
  const okDir = /^(pcm-design-images\/20(11|20)|pcm-single-images|pcm-companion-images|pcm-example-images)\/[^/]+$/;
  ck(cardNames.every((n) => okDir.test(cardMan[n][0])), 'and every one came from a published picture folder');
  const onDiskCards = [];
  (function walk(d, pre) { for (const e of fs.readdirSync(path.resolve(d), { withFileTypes: true })) e.isDirectory() ? walk(d + '/' + e.name, pre + e.name + '/') : onDiskCards.push(pre + e.name); })('pcm-card-images', '');
  ck(onDiskCards.length === cardNames.length && onDiskCards.every((n) => cardMan[n]), `pcm-card-images/ holds exactly those ${onDiskCards.length} files`);
  const cardSize = cardNames.map((n) => webpInfo(fs.readFileSync(path.resolve('pcm-card-images/' + n))));
  ck(cardSize.every((i, k) => i && (cardNames[k].startsWith('photos/') ? Math.max(i.w, i.h) === 520 : i.w <= 340 && i.h <= 195 && (i.w === 340 || i.h >= 194))),
    'every card picture has its card size');
  const cardBytes = dirBytes('pcm-card-images').bytes;
  ck(cardBytes < 15e6, `the small pictures weigh ${(cardBytes / 1e6).toFixed(1)} MB, under 15`);

  // ---- 3c. what the catalog must show, from the raw data ----
  const booksText = JSON.parse(fs.readFileSync(path.resolve('data/pcm-desc-books.json'), 'utf8')).designs;
  const want = new Map();
  for (const d of data.designs) {
    if (want.has(d.num)) { want.get(d.num).pages = `pages ${want.get(d.num).page} and ${d.page}`; continue; }   // 2271, printed twice
    want.set(d.num, { n: d.num, k: d.family, book: d.book, page: d.page, color: d.color || '', ledger: d.fmt === 'ledger',
      plate: d.img, old: tags.designTags[d.id], proof: '', tall: false });
  }
  for (const c of CLASSES) {
    for (const p of c.rows) {
      const m = c.text[c.keyOf(p)], w = want.get(p.num) || { n: p.num, k: c.kind, book: '', color: '', ledger: false, plate: '', old: [] };
      Object.assign(w, { proof: p.img, tall: p.px[1] > p.px[0], title: m.title, tags: m.tags, lang: m.language || '', famOk: w.k === c.kind });
      want.set(p.num, w);
    }
  }
  for (const n of [245, 258]) want.get(n).ledger = true;   // the same pictures as the ledgers 2457 and 2458
  for (const w of want.values()) w.unsure = w.tall && !w.ledger;
  const bookOnly = [...want.values()].filter((w) => !w.proof);
  for (const w of bookOnly) { const m = booksText[String(w.n)] || {}; Object.assign(w, { title: m.title, tags: m.tags || [], lang: m.language || '', famOk: true }); }
  const W = [...want.values()];
  const both = W.filter((w) => w.proof && w.plate);
  ck(W.length === 988 && both.length === 330 && bookOnly.length === 369, `${W.length} PCM numbers: ${both.length} with a proof and a book drawing, ${bookOnly.length} only in a book (988 / 330 / 369)`);
  ck(both.every((w) => w.famOk), 'on every one of the 330, the proof and the book agree on one name or two');
  ck(bookOnly.length === Object.keys(booksText).length && bookOnly.every((w) => w.title && w.tags.length),
    `data/pcm-desc-books.json titles exactly the ${bookOnly.length} book-only designs`);
  // PCM's own word only: a ledger is what its book lists as one; the other tall pictures have no label from PCM
  const LEDGERS = [245, 258, ...Array.from({ length: 18 }, (_, i) => 1004 + i), 2454, 2455, 2456, 2457, 2458, 2459];
  const TALL = [1530, 1531, 2514, 2515, 2516, 2529, 2646, 2647, 2648];
  ck(LEDGERS.length === 26 && W.filter((w) => w.ledger).map((w) => w.n).sort((a, b) => a - b).join() === LEDGERS.join(), 'the data has the 26 ledgers');
  ck(W.filter((w) => w.unsure).map((w) => w.n).sort((a, b) => a - b).join() === TALL.join(), 'and the 9 tall designs PCM gives no label');
  ck([...LEDGERS, ...TALL].every((n) => !/\bupright\b/i.test(JSON.stringify([want.get(n).title, (CLASSES.map((c) => c.rows.filter((r) => r.num === n).map((r) => c.text[c.keyOf(r)].desc)[0]).find(Boolean) || booksText[n].desc)]))),
    'no title or sentence of theirs says upright');
  ck(want.get(867).k === 'single', 'PCM 867 (one person, one pair of dates) is filed for one name');

  // ---- 4. drive the pages ----
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  const watch = (p, where) => {
    p.on('pageerror', (e) => errors.push(where + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(where + ': ' + m.text()); });
  };
  const noPrint = () => { window.print = () => { window.__printed = (window.__printed || 0) + 1; window.__title = document.title; }; };
  await ctx.addInitScript(noPrint);
  const page = await ctx.newPage();
  watch(page, 'designs');
  const open = (q = '') => page.goto(base + PAGE + q, { waitUntil: 'load' });
  const list = () => page.evaluate(() => window.bwPcm.list());
  const same = (a, b) => a.length === b.length && [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();
  const nums = (f) => W.filter(f).map((w) => w.n);
  const pdfPages = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  try {
    // ---- 4a. one card per number ----
    await open();
    const lazy = await page.evaluate(() => ({ cards: document.querySelectorAll('.product-card').length, dom: document.querySelectorAll('*').length }));
    ck(lazy.cards === 24 && lazy.dom < 1500, `the page opens with 24 cards and ${lazy.dom} elements, not a wall`);
    while (await page.$('#moreBtn')) await page.evaluate(() => document.getElementById('moreBtn').click());
    const cards = await page.evaluate(() => [...document.querySelectorAll('.product-card')].map((c) => ({
      n: +c.dataset.n, num: c.querySelector('.product-price').textContent, kind: c.querySelector('.product-meta').textContent, title: c.querySelector('.product-name').textContent,
      sub: c.querySelector('.card-sub').textContent, img: c.querySelector('.product-img img').getAttribute('src'), lazy: c.querySelector('.product-img img').loading,
      href: c.querySelector('.card-link').getAttribute('href'), blank: c.querySelector('.card-link').target, badge: (c.querySelector('.product-gallery-badge') || {}).textContent || '' })));
    ck(cards.length === 988 && new Set(cards.map((c) => c.n)).size === 988 && same(cards.map((c) => c.n), W.map((w) => w.n)),
      `"Show more" ends at ${cards.length} cards, one for each PCM number and no number twice`);
    ck(cards.every((c) => c.num === 'PCM ' + c.n && c.href === 'pcm-design.html?n=' + c.n && c.blank === '_blank'), 'every card shows its number and opens that number\'s page in a new tab');
    ck(cards.every((c) => c.img === `pcm-card-images/${c.n}.webp` && c.lazy === 'lazy' && cardMan[c.n + '.webp'][0] === (want.get(c.n).proof || want.get(c.n).plate)),
      'every card has its small picture, loaded as you scroll, made from the color proof where there is one');
    ck(cards.every((c) => c.title === want.get(c.n).title.replace('colour', 'color')), 'every card carries its written title');
    ck(cards.every((c) => c.kind === (c.n === 961 ? 'Four names' : want.get(c.n).k === 'single' ? 'One name' : 'Two names')), 'every card says one name or two (PCM 961 says four)');
    const ups = [...LEDGERS, ...TALL];
    ck(same(cards.filter((c) => c.badge === 'Ledger').map((c) => c.n), LEDGERS) && same(cards.filter((c) => c.badge === 'Talldesign').map((c) => c.n), TALL) && cards.filter((c) => c.badge).length === 35, 'the 26 ledgers say Ledger, the 9 others say Tall design, and nothing else has a badge');
    ck(same(cards.slice(-35).map((c) => c.n), ups), 'and those 35 come after everything else');
    const onArt = async (p) => p.evaluate(async () => { const o = []; for (const c of document.querySelectorAll('.product-card')) { const b = c.querySelector('.product-gallery-badge'), i = c.querySelector('.product-img img'); if (!b) continue; i.loading = 'eager'; await i.decode().catch(() => {});
      const r = i.getBoundingClientRect(), pad = parseFloat(getComputedStyle(i).paddingLeft), k = Math.min((r.width - 2 * pad) / i.naturalWidth, (r.height - 2 * pad) / i.naturalHeight), left = r.left + (r.width - i.naturalWidth * k) / 2, t = b.getBoundingClientRect(); if (!i.naturalWidth || t.right > left || t.left < r.left || k * i.naturalHeight > r.height) o.push(c.dataset.n + ':' + Math.round(t.right - left)); } return o; });
    let covered = await onArt(page);
    ck(covered.length === 0, 'no badge touches the artwork, and the whole picture shows' + (covered.length ? ' - ' + covered.slice(0, 5) : ''));
    const flat = cards.slice(0, -35), firstBook = flat.findIndex((c) => !want.get(c.n).proof);
    ck(flat.slice(firstBook).every((c) => !want.get(c.n).proof), 'color pictures come first, then the book drawings');
    await page.selectOption('#sortSelect', 'num');
    const byNum = (await list()).slice(0, -35);
    ck(byNum.every((n, i) => !i || n > byNum[i - 1]), 'sorted by PCM number, they run in number order');

    // ---- 4b. every filter's count is what it shows ----
    await open();
    const opts = await page.evaluate(() => {
      document.querySelectorAll('#facets [data-all]').forEach((b) => b.click());
      return [...document.querySelectorAll('#facets .facet')].map((f) => ({ k: f.dataset.key, open: !f.classList.contains('cr-closed'),
        o: [...f.querySelectorAll('.facet-opt')].map((l) => [l.querySelector('input').value, +l.querySelector('.facet-opt-count').textContent]) }));
    });
    ck(opts.map((f) => f.k).join() === 'k,s,b,h,c' && opts.find((f) => f.k === 'c').open === false, 'the groups run names, subject, picture, shape, granite, and granite starts closed at the bottom');
    ck(opts.find((f) => f.k === 's').o.length === 30, 'the subject list has its 30 subjects');
    const truth = {
      'One name': (w) => w.k === 'single', 'Two names': (w) => w.k === 'companion',
      'Full-color proof': (w) => w.proof, '2020 design book': (w) => w.book === '2020', '2011 design book': (w) => w.book === '2011',
      'Tall design': (w) => w.unsure, Ledger: (w) => w.ledger, 'Flat marker': (w) => !w.unsure && !w.ledger };
    ck(JSON.stringify(opts.find((f) => f.k === 'h').o) === '[["Flat marker",953],["Ledger",26],["Tall design",9]]', 'Shape offers Flat marker 953, Ledger 26, Tall design 9, and no Upright');
    let wrong = [], untrue = [], clicked = 0;
    for (const f of opts) for (const [v, n] of f.o) {
      const got = await page.evaluate(([k, v]) => {
        document.querySelectorAll('#facets [data-all][aria-expanded=false]').forEach((b) => b.click());
        const i = [...document.querySelectorAll(`#facets input[data-f="${k}"]`)].find((x) => x.value === v);
        i.click();
        const out = { list: window.bwPcm.list(), said: document.getElementById('filterCount').textContent, chip: document.getElementById('crChips').textContent, cards: document.querySelectorAll('.product-card').length, btn: document.getElementById('pn').textContent };
        document.querySelector('#crChips .clear').click();
        return out;
      }, [f.k, v]);
      clicked++;
      if (got.list.length !== n || !got.said.startsWith(n.toLocaleString('en-US') + ' ') || got.cards !== Math.min(24, n) || got.btn !== String(n) || !got.chip.includes(v)) wrong.push(`${v}: ${n} vs ${got.list.length}`);
      const t = truth[v] || (f.k === 'c' ? (w) => w.color === v : null);
      if (t && !same(got.list, nums(t))) untrue.push(v);
    }
    ck(wrong.length === 0, `all ${clicked} filters show exactly as many designs as they promise` + (wrong.length ? ' - ' + wrong.slice(0, 4).join('; ') : ''));
    ck(untrue.length === 0, 'and names, picture, shape and granite match the books and proofs' + (untrue.length ? ' - ' + untrue.join(', ') : ''));
    const combo = await page.evaluate(() => {
      const pick = (k, v) => [...document.querySelectorAll(`#facets input[data-f="${k}"]`)].find((x) => x.value === v).click();
      pick('k', 'Two names');
      const said = +[...document.querySelectorAll('#facets .facet-opt')].find((l) => l.querySelector('input').value === 'Roses').querySelector('.facet-opt-count').textContent;
      pick('s', 'Roses');
      return { said, got: window.bwPcm.list(), url: location.search };
    });
    ck(combo.said === combo.got.length && combo.got.every((n) => want.get(n).k === 'companion' && [...want.get(n).tags, ...want.get(n).old || []].includes('rose')),
      `two filters together: the count beside Roses was ${combo.said} and ${combo.got.length} two-name rose designs show`);
    await page.reload({ waitUntil: 'load' });
    ck(same(await list(), combo.got), 'a reload keeps the filters (they are in the address)');
    // the 369 use the new tags alone: these four were under the wrong subject with the old ones
    const subj = async (s) => { await open('?s=' + encodeURIComponent(s)); return list(); };
    ck(!(await subj('Children and babies')).includes(883) && !(await subj('Military and flags')).includes(883) && !(await subj('Asian designs')).includes(778) && !(await subj('Farming')).includes(921),
      'the old wrong tags are gone: 883 is not military, 778 is not a dragon, 921 is not wheat');

    // ---- 4c. search ----
    await open();
    const find = async (q) => { await page.fill('#searchInput', q); return list(); };
    const has = (w, t) => (w.tags || []).includes(t) || (w.old || []).includes(t);
    for (const [q, t, must] of [['rose', 'rose', [1182, 1317, 998]], ['roses', 'rose', [1182]], ['elk', 'elk', [716, 869]], ['bagpipes', 'bagpipes', [681]], ['praying hands', 'praying-hands', [1135, 2159]], ['mountains', 'mountain', [1444, 684]], ['fishing', 'fishing', [1123, 706]]]) {
      const got = await find(q), need = nums((w) => (w.tags || []).includes(t));
      ck(need.length > 0 && need.every((n) => got.includes(n)) && must.every((n) => got.includes(n)), `"${q}" finds all ${need.length} designs tagged ${t} (${got.length} in all)`);
    }
    const flowers = await find('flowers'), roses = await find('rose');
    ck(flowers.length > roses.length && nums((w) => (w.tags || []).includes('lily')).every((n) => flowers.includes(n)), `"flowers" is wider than "rose" (${flowers.length} and ${roses.length})`);
    const car = await find('car');
    ck(car.length > 0 && car.every((n) => { const w = want.get(n), m = (w.proof ? CLASSES.map((c) => c.rows.filter((r) => r.num === n).map((r) => c.text[c.keyOf(r)].desc)[0]).find(Boolean) : booksText[n].desc) || ''; return has(w, 'car') || has(w, 'hot-rod') || has(w, 'race-car') || /\bcars?\b/i.test(w.title + ' ' + m); }),
      `"car" brings back cars, never cardinals or cards (${car.length})`);
    ck(same(await find('companion'), nums((w) => w.k === 'companion')) && same(await find('companions'), nums((w) => w.k === 'companion')) && same(await find('two names'), nums((w) => w.k === 'companion')), '"companion", "companions" and "two names" find every two-name design and nothing else');
    ck(same(await find('single'), nums((w) => w.k === 'single')) && same(await find('one name'), nums((w) => w.k === 'single')), '"single" and "one name" find every one-name design, not "a single rose"');
    ck(same(await find('ledgers'), nums((w) => w.ledger)), '"ledgers" finds the 26 ledgers');
    ck(same(await find('upright'), TALL), '"upright" still finds the nine tall designs, and only those');
    const viet = await find('vietnamese');
    ck(nums((w) => w.lang === 'vietnamese').length > 0 && nums((w) => w.lang === 'vietnamese').every((n) => viet.includes(n)), '"vietnamese" finds every design with Vietnamese lettering');
    const cat = await find('cat');
    ck(cat.length > 0 && !cat.some((n) => /^Cat.s Eye$/.test(want.get(n).color) && !has(want.get(n), 'cat') && !/\bcat/i.test((booksText[n] || {}).desc || '')), `"cat" finds cats, not the granite called Cat's Eye (${cat.length})`);
    ck(same(await find("Cat's Eye"), nums((w) => /^Cat.s Eye$/.test(w.color))), 'a granite found by its whole name');
    const cr = await find('companion rose');
    ck(cr.length > 0 && cr.every((n) => want.get(n).k === 'companion' && roses.includes(n)), `two words narrow: "companion rose" (${cr.length})`);
    ck((await find('PCM 1183')).join() === '1183', 'a number works in the search box too');
    ck((await find('anglers')).length > 0, 'a family\'s own word ("anglers") reaches the fishing designs');
    ck((await find('zzqqxx')).length === 0 && await page.isVisible('#crEmpty') && await page.isDisabled('#printThese'), 'a search nothing answers says so and offers a way back');
    await page.click('#crEmptyClear');
    ck((await list()).length === 988 && await page.isHidden('#crEmpty'), '"Clear all" brings everything back');

    // ---- 4d. Go to PCM # ----
    for (const q of ['1183', 'PCM 1183', 'pcm1183', ' #1183 ']) {
      await open(); await page.fill('#goto', q);
      const pop = await page.textContent('#gotoPop');
      await Promise.all([page.waitForURL(/pcm-design\.html\?n=1183$/, { timeout: 15000 }), page.press('#goto', 'Enter')]);
      ck(/PCM 1183/.test(pop) && await page.textContent('h1') === 'PCM 1183', `"${q}" shows the design while typing and Enter opens it`);
    }
    await open(); await page.fill('#goto', '99999'); await page.click('.goto button');
    ck(/There is no PCM 99999/.test(await page.textContent('#gotoPop')) && page.url().endsWith(PAGE), 'a number that does not exist says so and stays put');
    await page.fill('#goto', '118');
    ck((await page.$$eval('#gotoPop b', (b) => b.map((x) => x.textContent))).every((t) => /^PCM 118\d$/.test(t)), 'half a number offers the ones that start with it');
    await page.fill('#goto', 'BASS 001');
    ck(await page.getAttribute('#gotoPop a.in', 'href') === 'pcm-elements.html?code=BASS%20001', 'an element code typed here points to Design Elements');

    // ---- 4e. compare: the cards, the tray, four at most, kept across tabs and reloads ----
    await open('?q=1379'); await page.check('.product-card[data-n="1379"] .compare-cb');
    await open('?q=2514'); await page.check('.product-card[data-n="2514"] .compare-cb');
    const tray = () => page.evaluate(() => ({ on: document.getElementById('compareTray').classList.contains('visible'), n: [...document.querySelectorAll('#compareTray .slot .nm')].map((e) => e.textContent), empty: document.querySelectorAll('#compareTray .slot.empty').length, label: document.getElementById('compareOpenLabel').textContent, href: document.getElementById('compareOpenBtn').getAttribute('href') }));
    await page.reload({ waitUntil: 'load' });
    let t = await tray();
    ck(t.on && t.n.join() === 'PCM 1379,PCM 2514' && t.empty === 2 && t.label === 'Compare 2' && t.href === 'pcm-compare.html?items=1379,2514', 'picks survive a new page and a reload, and the tray offers "Compare 2"');
    const tab2 = await ctx.newPage(); watch(tab2, 'second tab');
    await tab2.goto(base + 'pcm-design.html?n=1200', { waitUntil: 'load' });
    await tab2.click('#cmpToggle');
    ck(/Remove/.test(await tab2.textContent('#cmpToggle')) && await tab2.locator('#compareTray .slot .nm').count() === 3, 'the design page adds to the same picks');
    await page.waitForTimeout(300);
    ck((await tray()).n.length === 3, 'and the first tab\'s tray follows without a reload');
    await tab2.goto(base + 'pcm-design.html?n=1102', { waitUntil: 'load' }); await tab2.click('#cmpToggle');
    await open();
    const full = await page.evaluate(() => ({ off: [...document.querySelectorAll('.product-card')].filter((c) => !c.classList.contains('picked') && !c.querySelector('input').disabled).length, msg: document.getElementById('compareTrayMsg').textContent }));
    ck(full.off === 0 && /4 picked/.test(full.msg), 'with four picked, the rest cannot be ticked and the tray says why');
    ck(await page.evaluate(() => !localStorage.getItem('bw-compare-v1:caskets')), 'marker picks stay out of the casket and urn picks');

    // ---- 4f. the compare page: pictures, never a spec table ----
    await tab2.goto(base + 'pcm-compare.html', { waitUntil: 'load' });
    const cmp = () => tab2.evaluate(() => ({ h: document.getElementById('cmpTitle').textContent, n: [...document.querySelectorAll('#pcmp .nm')].map((e) => e.textContent), img: [...document.querySelectorAll('#pcmp img')].map((i) => i.getAttribute('src')), url: location.search,
      spec: document.querySelectorAll('table,.crow,.ctable,[data-view=specs]').length, w: document.querySelector('#pcmp img').getBoundingClientRect().width }));
    let c4 = await cmp();
    ck(c4.h === 'Compare 4 designs' && c4.n.join() === 'PCM 1379,PCM 2514,PCM 1200,PCM 1102' && c4.url === '?items=1379,2514,1200,1102', 'the compare page opens with the four picks, in the order they were picked');
    ck(c4.w > 600 && c4.img.every((s) => s.startsWith('pcm-single-images/') || s.startsWith('pcm-companion-images/')), `four big color pictures, ${Math.round(c4.w)} px wide each`);
    ck(c4.spec === 0 && !/spec|granite color|category/i.test(await tab2.textContent('#main')), 'and no spec table anywhere');
    await tab2.click('#pcmp figure[data-n="2514"] .big');
    ck(await tab2.isVisible('.cr-lightbox.open img'), 'a picture opens bigger'); await tab2.keyboard.press('Escape');
    await tab2.click('#pcmp figure[data-n="2514"] .rm');
    c4 = await cmp();
    ck(c4.h === 'Compare 3 designs' && !c4.n.includes('PCM 2514') && c4.url === '?items=1379,1200,1102', 'Remove takes one off the page, the address and the picks');
    await page.waitForTimeout(300); ck((await tray()).n.length === 3, 'and off the tray in the other tab');
    for (const [items, n] of [['1379,2514', 2], ['1379,1200,1102', 3], ['1379,2514,245,961', 4], ['2514,2515,2516,2529', 4]]) {
      await tab2.goto(base + 'pcm-compare.html?items=' + items, { waitUntil: 'load' });
      await tab2.evaluate(() => { window.__printed = 0; }); await tab2.click('#cmpPrint');
      await tab2.waitForFunction(() => window.__printed, null, { timeout: 30000 });
      const pdf = await tab2.pdf({ preferCSSPageSize: true, printBackground: true });
      const ti = await tab2.evaluate(() => window.__title);
      ck(pdfPages(pdf) === 1 && !/\/URI/.test(pdf.toString('latin1')), `${n} designs (${items}) print on one page with no links`);
      if (n === 3) ck(ti === 'PCM Compare 1379 vs 1200 vs 1102 - Bonney Watson', 'Save as PDF names the file after the designs');
      await tab2.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    }
    await tab2.goto(base + 'catalog/compare.html?type=pcm', { waitUntil: 'load' }); await tab2.waitForURL(/pcm-compare\.html/, { timeout: 15000 });
    ck(true, 'the casket and urn compare page sends marker picks to their own page');
    await tab2.evaluate(() => localStorage.clear()); await tab2.goto(base + 'pcm-compare.html', { waitUntil: 'load' });
    ck(/Nothing picked yet/.test(await tab2.textContent('#pcmp')) && await tab2.isDisabled('#cmpPrint'), 'with nothing picked it says what to do');

    // ---- 4g. every number opens its own page with its own picture ----
    {
      const todo = W.slice(), bad = [], tagless = [], simless = [];
      await Promise.all(Array.from({ length: 6 }, async (_, k) => {
        const p = await ctx.newPage(); watch(p, 'design page');
        await p.route(/pcm-card-images/, (r) => r.abort());   // the small pictures are checked above
        errors.length = errors.filter((e) => !/ERR_FAILED/.test(e)).length;
        for (let w; (w = todo.shift());) {
          await p.goto(`${base}pcm-design.html?n=${w.n}`, { waitUntil: 'domcontentloaded' });
          const g = await p.evaluate(async () => {
            const i = document.getElementById('mainImg');
            if (i && !i.complete) await new Promise((r) => { i.onload = i.onerror = r; });
            return { h: (document.querySelector('h1') || {}).textContent, src: i && i.getAttribute('src'), w: i && i.naturalWidth, t: (document.querySelector('.ptitle') || {}).textContent, thumbs: [...document.querySelectorAll('.thumb')].map((x) => x.dataset.full),
              keys: (document.querySelector('.keys') || {}).textContent || '', kick: (document.querySelector('.kicker') || {}).textContent, tags: document.querySelectorAll('.tagrow a').length, sim: [...document.querySelectorAll('.rcard-num')].map((x) => x.firstChild.textContent), title: document.title, all: document.querySelector('.hero').textContent };
          });
          const wantThumbs = w.proof && w.plate ? [w.proof, w.plate] : [];
          if (g.h !== 'PCM ' + w.n || g.src !== (w.proof || w.plate) || !(g.w >= 400) || g.t !== w.title.replace('colour', 'color') || g.thumbs.join() !== wantThumbs.join() || !g.title.startsWith('PCM ' + w.n + ' ') ||
              (w.book && !g.keys.includes(`${w.book} design book, ${w.pages || 'page ' + w.page}`)) || g.keys.includes('PCM full-color proof') !== !!w.proof || /upright/i.test(g.keys) !== w.unsure || !g.keys.includes(w.ledger ? ', ledger' : w.unsure ? ', tall designCould be a ledger or an upright. Check with PCM before ordering.' : ', flat marker') || (ups.includes(w.n) && /upright/i.test(g.all.replace('Could be a ledger or an upright.', ''))) ||
              (w.color && !g.keys.includes(w.color)) || g.kick !== 'Marker for ' + (w.n === 961 ? 'four names' : w.k === 'single' ? 'one name' : 'two names')) bad.push(w.n);
          if (!g.tags) tagless.push(w.n);
          if (g.sim.length !== 8 || new Set(g.sim).size !== 8 || g.sim.includes('PCM ' + w.n)) simless.push(w.n);
        }
        await p.close();
      }));
      for (let i = errors.length - 1; i >= 0; i--) if (/ERR_FAILED/.test(errors[i])) errors.splice(i, 1);
      ck(bad.length === 0, `all ${W.length} numbers open a page with their own picture, title, names, book and page` + (bad.length ? ` - ${bad.length} wrong, e.g. ${bad.slice(0, 6).join(', ')}` : ''));
      ck(tagless.length === 0 && simless.length === 0, 'each with tags to follow and eight similar designs');
    }
    // the file id is not the number: these three would be easy to get wrong
    for (const [n, f] of [[1148, '1148-2'], [1448, '1148'], [1651, '16521']]) {
      await page.goto(`${base}pcm-design.html?n=${n}`, { waitUntil: 'load' });
      ck(await page.getAttribute('#mainImg', 'src') === `pcm-single-images/${f}.webp` && !(await page.textContent('#main')).includes('16521'), `PCM ${n} shows file ${f} and prints only its number`);
    }
    await page.goto(base + 'pcm-design.html?n=1379', { waitUntil: 'load' });
    await page.click('.thumb:nth-child(2)');
    ck(await page.getAttribute('#mainImg', 'src') === 'pcm-design-images/2011/1379.webp', 'the book drawing is one click away');
    await page.click('#galleryMain');
    ck(await page.evaluate(() => document.querySelector('.cr-lightbox.open img').getAttribute('src')) === 'pcm-design-images/2011/1379.webp', 'and enlarges');
    await page.keyboard.press('Escape');
    ck(await page.evaluate(() => !document.querySelector('.cr-lightbox.open')), 'Escape closes it');
    const see = await page.evaluate(() => { const a = document.querySelector('.related-h a'); return { n: +a.textContent.match(/\d+/)[0], href: a.getAttribute('href') }; });
    await page.goto(base + see.href, { waitUntil: 'load' });
    ck((await list()).length === see.n, `"See all ${see.n}" opens ${see.n} designs`);
    await page.goto(base + 'pcm-design.html?n=1379', { waitUntil: 'load' });
    await page.click('.tagrow a:nth-child(2)'); await page.waitForURL(/q=vine/);
    ck((await list()).includes(1379) && (await list()).length > 5, 'a tag leads to the designs that share it, this one among them');
    await page.goto(base + PAGE + '?k=Two+names&s=Roses', { waitUntil: 'load' });
    await page.evaluate(() => { const a = document.querySelector('.card-link'); a.target = ''; a.rel = ''; a.click(); });
    await page.waitForURL(/pcm-design\.html/); await page.waitForSelector('h1');
    ck(/k=Two(%20|\+)names&s=Roses/.test(await page.getAttribute('#backLink', 'href')), '"Back to designs" goes back to the filters they had');
    for (const [q, re] of [['?n=9999', /There is no PCM 9999/], ['?n=abc', /There is no PCM abc/], ['', /Which design/]]) {
      await page.goto(base + 'pcm-design.html' + q, { waitUntil: 'load' });
      ck(re.test(await page.textContent('#design')) && await page.isVisible('#goto2'), `pcm-design.html${q}: a plain message and a box to try again`);
    }
    await page.fill('#goto2', 'pcm 728'); await page.press('#goto2', 'Enter'); await page.waitForURL(/n=728$/);
    ck(await page.textContent('h1') === 'PCM 728', 'which works');

    // ---- 4h. one design prints on one page, ledgers, tall designs and the wordiest ones included ----
    const wordy = W.slice().sort((a, b) => (b.title || '').length - (a.title || '').length).slice(0, 6).map((w) => w.n);
    const long = [];
    for (const n of [1379, 728, 961, ...ups, ...wordy]) {
      await page.goto(`${base}pcm-design.html?n=${n}`, { waitUntil: 'load' });
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      if (pdfPages(pdf) !== 1 || /\/URI/.test(pdf.toString('latin1'))) long.push(n);
    }
    ck(long.length === 0, `one design is one page, no links (${3 + ups.length + wordy.length} printed, every ledger and tall design among them)` + (long.length ? ' - not ' + long.join(', ') : ''));
    await page.goto(base + 'pcm-design.html?n=2514', { waitUntil: 'load' }); await page.emulateMedia({ media: 'print' });
    ck(await page.evaluate(() => { const s = document.querySelector('.keys small'); return s && s.getBoundingClientRect().height > 0 && s.parentNode.firstChild.textContent === 'Two names, tall design'; }), 'a tall design prints "Two names, tall design" and the note to check with PCM');
    await page.emulateMedia({ media: null });
    await page.goto(base + PAGE + '?h=Tall+design', { waitUntil: 'load' });
    const tallSheet = await page.evaluate(() => { window.bwPcm.buildSheet(); return document.getElementById('pcmSheet').textContent; });
    ck((tallSheet.match(/, tall design/g) || []).length === 9 && /check with PCM before ordering/i.test(tallSheet) && !/upright/i.test(tallSheet.replace('could be a ledger or an upright', '')), 'so does "Print these"');
    await page.goto(base + PAGE + '?h=Ledger', { waitUntil: 'load' });
    const ledSheet = await page.evaluate(() => { window.bwPcm.buildSheet(); return document.getElementById('pcmSheet').textContent; });
    ck((ledSheet.match(/, ledger/g) || []).length === 26 && !/upright|tall design/i.test(ledSheet), 'and the ledgers print as ledgers');
    await page.goto(base + 'pcm-compare.html?items=2514,2454', { waitUntil: 'load' });
    ck(/Two names, tall design/.test(await page.textContent('#pcmp')) && /Check with PCM/.test(await page.textContent('figure[data-n="2514"]')) && !/Check with PCM|upright/i.test(await page.textContent('figure[data-n="2454"]')), 'and the compare page says the same');
    await page.goto(base + 'pcm-design.html?n=1379', { waitUntil: 'load' });
    await page.click('#printBtn'); await page.waitForFunction(() => window.__printed, null, { timeout: 30000 });
    ck(await page.evaluate(() => window.__title) === 'PCM 1379 Oval wreathed in roses - Bonney Watson', 'the PDF is named after the design');
    await page.emulateMedia({ media: 'print' });
    ck(await page.evaluate(() => { const v = (s) => { const e = document.querySelector(s); return e && e.getBoundingClientRect().height > 0; }; return v('.ps-mast img') && v('#mainImg') && v('.ps-foot') && !v('.actions') && !v('.related') && !v('.tagrow') && !v('.topbar'); }), 'the sheet has the logo, the picture and who to ask, and no buttons');
    await page.emulateMedia({ media: null });
    ck(await page.evaluate(() => window.bwPrintLogo && window.bwPrintLogo.complete && window.bwPrintLogo.naturalWidth > 0), 'the print logo was loaded with the page');

    // ---- 4i. "Print these" prints what is on the screen ----
    await open('?k=Two+names&s=Roses');
    const shown = await list();
    await page.evaluate(() => { window.__printed = 0; }); await page.click('#printThese');
    await page.waitForFunction(() => window.__printed, null, { timeout: 60000 });
    await page.emulateMedia({ media: 'print' });
    const sh = await page.evaluate(() => ({ cls: document.body.classList.contains('pcm-printing'), title: window.__title, pages: [...document.querySelectorAll('.fp')].map((p) => ({ n: p.querySelectorAll('.fp-item').length, over: p.querySelector('.fp-grid').getBoundingClientRect().bottom > p.querySelector('.ps-foot').getBoundingClientRect().top + 1, foot: p.querySelector('.ps-foot').textContent, line: p.querySelector('.fp-line').textContent })),
      nums: [...document.querySelectorAll('.fp-item b')].map((b) => +b.textContent.slice(4)), broken: [...document.querySelectorAll('#pcmSheet img')].filter((i) => !i.naturalWidth).length, catalog: getComputedStyle(document.querySelector('.cat')).display }));
    await page.emulateMedia({ media: null });
    ck(sh.cls && sh.nums.join() === shown.join(), `"Print these" prints the ${shown.length} designs on the screen, in that order`);
    ck(sh.pages.length === Math.ceil(shown.length / 12) && sh.pages.every((p, i) => p.n === Math.min(12, shown.length - i * 12) && !p.over && p.line === 'Two names, Roses' && p.foot.includes(`Page ${i + 1} of ${sh.pages.length}`) && p.foot.includes('Family Service Director')), `twelve to a page on ${sh.pages.length} pages, nothing cut off, each page saying what it is`);
    ck(sh.broken === 0 && sh.catalog === 'none' && sh.title === `PCM Designs ${shown.length} - Two names, Roses - Bonney Watson`, 'every picture is in, the catalog itself is not, and the PDF has a proper name');
    const spdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    ck(pdfPages(spdf) === sh.pages.length && !/\/URI/.test(spdf.toString('latin1')), `it comes out as ${sh.pages.length} sheets of paper with no links`);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    ck(await page.evaluate(() => !document.body.classList.contains('pcm-printing')), 'and the page is itself again after');
    await open(); ck(await page.evaluate(() => window.bwPcm.buildSheet()) === 83, 'all 988 would be 83 pages, as the button says');

    // ---- 4j. Design Elements ----
    const el = await ctx.newPage(); watch(el, 'elements');
    await el.goto(base + 'pcm-elements.html', { waitUntil: 'load' });
    const kinds = await el.evaluate(() => [...document.querySelectorAll('#elKinds .facet-opt')].map((b) => [b.querySelector('.t').textContent, +b.querySelector('.facet-opt-count').textContent]));
    ck(JSON.stringify(Object.fromEntries(kinds)) === JSON.stringify(data.elementCats) || kinds.every(([k, n]) => data.elementCats[k] === n) && kinds.length === 18, `the 18 kinds and their counts match the element book (${kinds.reduce((a, k) => a + k[1], 0)} in all)`);
    let elBad = [], codes = new Set();
    for (let i = 0; i < 18; i++) {
      const got = await el.evaluate((i) => { document.querySelector(`#elKinds [data-kind="${i}"]`).click(); return { l: window.bwPcmElements.list(), c: document.getElementById('filterCount').textContent }; }, i);
      got.l.forEach((c) => codes.add(c));
      if (got.l.length !== kinds[i][1] || !got.c.startsWith(kinds[i][1] + ' ')) elBad.push(kinds[i][0]);
    }
    ck(elBad.length === 0 && codes.size === 3973 && data.elements.every((e) => codes.has(e.code)), `every kind shows as many as it says, and together they are all ${codes.size} elements`);
    const srcs = await el.evaluate(async () => { const o = {}; for (let i = 0; i < 18; i++) { document.querySelector(`#elKinds [data-kind="${i}"]`).click(); while (document.getElementById('moreBtn')) document.getElementById('moreBtn').click(); document.querySelectorAll('.elcard').forEach((c) => { o[c.dataset.code] = c.querySelector('img').getAttribute('src'); }); } return o; });
    ck(data.elements.every((e) => srcs[e.code] === e.img), 'each with its own picture');
    const efind = async (q) => { await el.fill('#searchInput', q); return el.evaluate(() => window.bwPcmElements.list()); };
    const salmon = await efind('salmon');
    ck(data.elements.filter((e) => /salmon/i.test(e.code)).every((e) => salmon.includes(e.code)), `searching "salmon" looks in every kind (${salmon.length})`);
    const rose = await efind('roses');
    const chipKinds = await el.evaluate(() => [...document.querySelectorAll('#elKinds .facet-opt')].reduce((a, b) => a + +b.querySelector('.facet-opt-count').textContent, 0));
    ck(rose.length > 20 && chipKinds === rose.length, `the kind counts follow the search and add up (${rose.length} for "roses")`);
    ck((await efind('zzqqxx')).length === 0 && await el.isVisible('#crEmpty'), 'a search nothing answers says so');
    await el.click('#crEmptyClear');
    for (const [q, code] of [['BASS 001', 'BASS 001'], ['dolphin 4', 'DOLPHIN 004'], ['praying hands 017', 'PRAYING HANDS 017']]) {
      await el.fill('#goto', q); await el.press('#goto', 'Enter');
      const hit = await el.evaluate(() => { const h = document.querySelector('.elcard.hit'), r = h && h.getBoundingClientRect(); return h && { c: h.dataset.code, seen: r.top >= 0 && r.bottom <= innerHeight }; });
      ck(hit && hit.c === code && hit.seen, `going to "${q}" lands on ${code}`);
    }
    await el.click('.elcard.hit'); ck(await el.isVisible('.cr-lightbox.open img'), 'an element opens bigger'); await el.keyboard.press('Escape');
    await el.fill('#goto', 'UNICYCLE 9'); await el.press('#goto', 'Enter');
    ck(/no design element called UNICYCLE 9/.test(await el.textContent('#gotoPop')), 'a code that does not exist says so');
    await efind('salmon'); await el.evaluate(() => { window.__printed = 0; }); await el.click('#printThese'); await el.waitForFunction(() => window.__printed, null, { timeout: 30000 });
    await el.emulateMedia({ media: 'print' });
    const es = await el.evaluate(() => ({ c: [...document.querySelectorAll('.fp-item b')].map((b) => b.textContent), t: window.__title, over: [...document.querySelectorAll('.fp')].some((p) => p.querySelector('.fp-grid').getBoundingClientRect().bottom > p.querySelector('.ps-foot').getBoundingClientRect().top + 1) }));
    ck(es.c.join() === salmon.join() && !es.over && /salmon/.test(es.t), `"Print these" prints those ${salmon.length} elements`);
    await el.evaluate(() => { document.querySelector('#elKinds [data-kind="0"]').click(); window.bwPcmElements.buildSheet(); });
    ck(await el.evaluate(() => [...document.querySelectorAll('.fp')].every((p) => p.querySelector('.fp-grid').getBoundingClientRect().bottom <= p.querySelector('.ps-foot').getBoundingClientRect().top + 1)), 'a full page of 30 elements is not cut off');
    await el.close();

    // ---- 4k. Marker Photos and Sizes, Colors & Engraving ----
    for (const [f, rows, lab] of [['pcm-photos.html', data.photos, 'photographs'], ['pcm-sizes.html', data.reference, 'pages from PCM']]) {
      await page.goto(base + f, { waitUntil: 'load' });
      const g = await page.evaluate(async () => { const o = []; for (const b of document.querySelectorAll('.phgrid button')) { const i = b.querySelector('img'); i.loading = 'eager'; await i.decode().catch(() => {}); o.push({ full: b.dataset.full, ok: i.naturalWidth > 0, alt: i.alt }); } return o; });
      ck(g.length === rows.length && g.every((x, i) => x.full === rows[i].img && x.ok && x.alt), `${f}: ${g.length} ${lab}, all loading, all described`);
      await page.click('.phgrid button'); ck(await page.getAttribute('.cr-lightbox.open img', 'src') === rows[0].img, 'and they open bigger'); await page.keyboard.press('Escape');
    }

    // ---- 4l. an old saved link lands somewhere sensible ----
    const elSlugs = Object.keys(data.elementCats).map((c) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
    const count = (f) => nums(f).length;
    const olds = [['sec-single', () => count((w) => w.k === 'single')], ['sec-companion', () => count((w) => w.k === 'companion')], ['sec-single-proofs', () => count((w) => w.k === 'single' && w.proof)], ['sec-companion-proofs', () => count((w) => w.k === 'companion' && w.proof)],
      ['group-singles', () => count((w) => w.k === 'single' && w.proof)], ['elcat-proofs', () => count((w) => w.k === 'companion' && w.proof)], ['group-companion-ledgers', () => count((w) => w.k === 'companion' && w.ledger)], ['group-single-misc', () => count((w) => w.k === 'single')]];
    const lost = [];
    for (const [h, n] of olds) {
      await page.goto('about:blank'); await page.goto(base + PAGE + '#' + h, { waitUntil: 'load' }); await page.waitForFunction(() => window.bwPcm && !location.hash);
      if ((await list()).length !== n()) lost.push(h);
    }
    for (const fam of ['single', 'companion']) for (const th of ['classic', 'religious', 'outdoors', 'floral', 'child']) {
      if (fam === 'companion' && th === 'child') continue;
      const own = nums((w) => w.k === fam && data.designs.some((d) => d.num === w.n && d.theme.toLowerCase() === th && !(d.id === '2011-2271' && th === 'religious')));
      await page.goto('about:blank'); await page.goto(`${base}${PAGE}#group-${fam}-${th}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.bwPcm && !location.hash);
      const l = await list();
      if (!own.every((n) => l.includes(n)) || !l.every((n) => want.get(n).k === fam)) lost.push(`group-${fam}-${th}`);
    }
    for (const [h, to] of [['sec-elements', 'pcm-elements.html'], ['group-elements', 'pcm-elements.html'], ['sec-examples', 'pcm-photos.html'], ['elcat-examples', 'pcm-photos.html'], ['sec-lettering', 'pcm-lettering.html'], ['lt-trajan', 'pcm-lettering.html#lt-trajan'], ['sec-reference', 'pcm-sizes.html'],
      ...elSlugs.map((s) => ['elcat-' + s, 'pcm-elements.html' + (s === elSlugs[0] ? '' : '?kind=' + s)])]) {
      await page.goto('about:blank'); await page.goto(base + PAGE + '#' + h, { waitUntil: 'load' });
      await page.waitForURL((u) => !u.pathname.endsWith(PAGE), { timeout: 15000 }).catch(() => {}); await page.waitForLoadState('load');
      if (page.url() !== base + to) lost.push(h + ' -> ' + page.url());
    }
    ck(lost.length === 0, `every old section link (${olds.length + 9 + 7 + elSlugs.length} tried) lands on the part it meant` + (lost.length ? ' - ' + lost.slice(0, 4).join('; ') : ''));

    // ---- 4m. the family link: no way out, and it carries over ----
    const famBad = [];
    for (const f of [PAGE, 'pcm-design.html?n=1379', 'pcm-compare.html?items=1379,1200', 'pcm-elements.html', 'pcm-lettering.html?from=1379', 'pcm-photos.html', 'pcm-sizes.html']) {
      await page.goto(base + f + (f.includes('?') ? '&' : '?') + 'family', { waitUntil: 'load' });
      const g = await page.evaluate(() => { const vis = (e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== 'none' && e.offsetParent !== null;
        return { nav: [...document.querySelectorAll('.topnav,.nav-back,.site-footer,.menu,.crumbs')].filter(vis).length, bare: [...document.querySelectorAll('a[href]')].filter((a) => vis(a) && !/^(#|javascript|blob)/.test(a.getAttribute('href')) && !/[?&]family/.test(a.getAttribute('href'))).map((a) => a.getAttribute('href')) }; });
      if (g.nav || g.bare.length) famBad.push(f + ' ' + g.nav + ' ' + g.bare.slice(0, 2));
    }
    ck(famBad.length === 0, 'with ?family every page hides the way out and every link keeps ?family' + (famBad.length ? ' - ' + famBad.join('; ') : ''));
    await page.goto(base + PAGE + '?family#sec-elements', { waitUntil: 'load' }); await page.waitForURL(/pcm-elements\.html\?family$/, { timeout: 15000 });
    ck(true, 'an old section link keeps ?family too');

    // ---- 4n. on a phone ----
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const ph = await pctx.newPage(); watch(ph, 'phone');
    const wide = [];
    for (const f of [PAGE, PAGE + '?k=Two+names&s=Roses&s=Hearts and wedding rings', PAGE + '?q=zzqqxx', 'pcm-design.html?n=1379', 'pcm-design.html?n=2514', 'pcm-design.html?n=9999', 'pcm-compare.html?items=1379,2514,1200,1102', 'pcm-elements.html', 'pcm-elements.html?q=roses', 'pcm-lettering.html?from=2142', 'pcm-photos.html', 'pcm-sizes.html']) {
      await ph.goto(base + f, { waitUntil: 'load' }); await ph.waitForTimeout(150);
      const g = await ph.evaluate(() => ({ w: document.documentElement.scrollWidth, out: [...document.querySelectorAll('#main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > 391 && !e.closest('.cattabs') && !e.closest('.sr-only') && e.offsetParent; }).length }));
      if (g.w > 390 || g.out) wide.push(`${f} ${g.w} ${g.out}`);
    }
    ck(wide.length === 0, 'no page is wider than a 390 px phone' + (wide.length ? ' - ' + wide.join('; ') : ''));
    for (const h of ['Ledger', 'Tall+design']) { await ph.goto(base + PAGE + '?h=' + h, { waitUntil: 'load' }); await ph.evaluate(() => { const m = document.getElementById('moreBtn'); if (m) m.click(); }); const c = await onArt(ph); ck(c.length === 0, `on a phone too, no ${h.replace('+', ' ')} badge touches the artwork` + (c.length ? ' - ' + c.slice(0, 5) : '')); }
    await ph.goto(base + PAGE, { waitUntil: 'load' });
    ck(await ph.isHidden('#facets') || await ph.evaluate(() => document.getElementById('catSide').getBoundingClientRect().top >= innerHeight), 'the filters stay out of the way until asked for');
    await ph.tap('#mFilterBtn'); await ph.waitForTimeout(350);
    await ph.tap('#facets label:has(input[value="Roses"])');
    const rn = nums((w) => 1).length && await ph.evaluate(() => window.bwPcm.list().length);
    ck(await ph.textContent('#sideDone') === `Show ${rn} designs` && rn < 988, `the sheet counts as they pick ("Show ${rn} designs")`);
    await ph.tap('#sideDone'); await ph.waitForTimeout(350);
    ck(await ph.evaluate(() => !document.body.classList.contains('cr-filters-open')) && /\(1\)/.test(await ph.textContent('#mFilterBtn')), 'and closes onto the results, with the number of filters on the button');
    await pctx.close();

    // ---- 5. page health ----
    ck(errors.length === 0, `no script errors on any page${errors.length ? ' - ' + errors.slice(0, 3).join(' | ') : ''}`);
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
    process.argv[1].endsWith('verify_pcm_catalog.mjs')) {
  let pass = 0, fail = 0;
  const ck = (cond, msg) => {
    if (cond) { pass++; console.log('  PASS  ' + msg); }
    else { fail++; console.log('  FAIL  ' + msg); }
  };
  const base = process.env.BW_BASE || 'http://localhost:3737/';
  await run(ck, base.endsWith('/') ? base : base + '/');
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
