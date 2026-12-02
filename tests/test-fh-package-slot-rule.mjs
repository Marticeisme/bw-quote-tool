// FH package savings rule (Martice, approved 12/01/2026): the savings are one fixed amount per
// plan, all or nothing. Adding anything keeps them; swapping a package line for another item
// that does the same job (same slot) keeps them and charges the new item its own price; a line
// taken out (or set to $0) with nothing in its slot removes ALL of them. Fake Firebase only:
// nothing is saved, no save/persist function is called.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });

const r = await page.evaluate(() => {
  const out = {};
  const SEL = { burial:'fhBurialPlan', crem:'fhCremPlan', direct:'fhDirectCremPlan', dburial:'fhDirectBurialPlan',
                terra:'fhTerraPlan', ship:'fhShipPlan', disinter:'fhDisinterPlan' };
  const rows = () => [...document.querySelectorAll('#fhPlanItems .plan-item-row')];
  const row = lbl => rows().find(x => x.querySelector('.pi-label').value === lbl);
  const line = lbl => (_fhLines || []).find(l => l.label === lbl);
  const plan = (type, key) => { resetFHQuote(); el(SEL[type]).value = key; fhPlanChange(type); };
  // The package's own savings line (not other discounts), as a positive number
  const disc = () => { const p = FH_PLANS[_activePlanType] && FH_PLANS[_activePlanType][_activePlanKey];
    if (!p) return 'no active plan (' + _activePlanType + '/' + _activePlanKey + ')';
    return -((_fhLines || []).filter(l => l.isDiscount && l.label.indexOf(p.name + ' Discount') === 0).reduce((s, l) => s + l.amount, 0)); };
  const full = (type, key) => { const p = FH_PLANS[type][key];
    return p.items.reduce((s, it) => s + (it[1] > 0 ? it[1] : 0), 0) - p.price; };
  const drop = lbl => { const x = row(lbl); if (!x) throw new Error('no row ' + lbl); x.remove(); fhUpdate(); };
  const setAmt = (lbl, v) => { row(lbl).querySelector('.pi-amount').value = String(v); fhUpdate(); };
  const tick = id => { el(id).checked = true; fhUpdate(); };
  const pickOpt = (selId, re) => { const s = el(selId); const o = [...s.options].find(o => o.value && re.test(o.text)); s.value = o.value; return o; };
  const note = () => { const n = el('fhPlanSavingsNote'); return n && n.style.display !== 'none' ? n.textContent : ''; };
  show('fh-quote', null);

  // ── Untouched packages: full savings, plan price exactly the package price ──
  out.untouched = [];
  Object.keys(FH_PLANS).forEach(t => Object.keys(FH_PLANS[t]).forEach(k => {
    plan(t, k);
    const p = FH_PLANS[t][k];
    out.untouched.push({ t, k, disc: disc(), want: Math.max(0, full(t, k)), net: el('fhPlanNet').textContent,
      price: fmt(p.price), note: note() });
  }));
  // Two people: savings and need both scale
  plan('burial', '4900'); el('fhPersonQty').value = 2; fhUpdate();
  out.twoPeople = disc();
  drop('Flower Allowance'); out.twoPeopleDrop = disc();

  // ── a. Additions keep the savings ──
  plan('burial', '7220');
  ['fhFriSatSun', 'fhEvening', 'fhCeremonyHr', 'fhSvcChapel', 'fhFlowerVeh', 'fhSvcCeremony', 'fhEmbalming'].forEach(tick);
  pickOpt('fhFlowerPick', /./); fhFlowerAdd();
  pickOpt('fhMemPkg', /Prayer Cards/); fhMemPkgAdd();
  fhAddPlanItem(); { const a = rows().at(-1); a.querySelector('.pi-label').value = 'Crucifix'; a.querySelector('.pi-amount').value = '100'; fhUpdate(); }
  out.addOnly = disc();
  plan('direct', '3535'); tick('fhSvcCeremony'); tick('fhWitnessCrem'); out.addCeremonyDirect = disc();
  plan('dburial', '3780c'); tick('fhSvcGraveside'); out.addGravesideDirectBurial = disc();

  // ── b. Swaps keep the savings; the new item is charged its own price ──
  const sw = {};
  // Flower allowance -> any flowers
  plan('burial', '4900'); drop('Flower Allowance');
  { const o = pickOpt('fhFlowerPick', /./); fhFlowerAdd(); const f = fhFlowers[0];
    sw.flowers = { disc: disc(), charged: (line('Flowers: ' + f.name) || {}).amount, price: f.price }; }
  // Urn allowance -> any urn (a cheaper one too)
  plan('crem', '6725'); drop('Urn Allowance');
  { // the urn picker is a search box; push what it produces (a $145 urn, as in WM-2026-0591)
    fhUrns.push({ name: 'Test Urn', price: 145, qty: 1 }); fhUrnRender(); fhUpdate(); const u = fhUrns[0];
    sw.urn = { disc: disc(), charged: (line('Urn: ' + u.name) || {}).amount, price: u.price }; }
  // Simply Treasured memorial package -> box set
  plan('crem', '4995'); drop('Simply Treasured Memorial Package');
  pickOpt('fhMemPkg', /Simply Treasured Boxset/); fhMemPkgAdd();
  sw.boxset = { disc: disc(), charged: (line('Simply Treasured Boxset') || {}).amount };
  // Chapel ceremony -> ceremony at another local site, and -> limited memorial service
  plan('burial', '7220'); drop('Funeral Ceremony / Use of Facilities'); tick('fhSvcCeremony'); sw.offsite = disc();
  plan('crem', '4995'); drop('Use of Facilities for Memorial Service'); tick('fhSvcMemorial'); sw.limitedMemorial = disc();
  // Preparation for another
  plan('burial', '4075'); drop('Limited Preparation of Un-Embalmed Remains'); tick('fhEmbalming'); sw.prepEmbalm = disc();
  plan('crem', '6725'); drop('Other Preparation of Deceased'); tick('fhLimitedPrep'); sw.prepLimited = disc();
  // Hearse <-> utility vehicle, and horse-drawn hearse
  plan('burial', '4900'); drop('Use of Hearse'); tick('fhUtilityVeh'); sw.hearseUtility = disc();
  plan('burial', '4075'); drop('Use of Hearse (delivery to cemetery)'); tick('fhHorseHearse'); sw.horseHearse = disc();
  // One cremation container for another
  plan('direct', '3535'); drop('Trayview Cremation Container (#242414)');
  { pickOpt('fhCremContainer', /./); fhUpdate(); sw.container = disc(); }
  // Swap typed in the package itself: "+ Add Item" with its slot picker set
  plan('burial', '4900'); drop('Flower Allowance');
  fhAddPlanItem();
  { const a = rows().at(-1); a.querySelector('.pi-label').value = 'Casket Spray'; a.querySelector('.pi-amount').value = '400'; fhUpdate();
    sw.typedAsAddon = disc();                                   // still an add-on: nothing fills Flowers
    const ps = a.querySelector('.pi-slot'); ps.value = 'FLOWERS'; ps.dispatchEvent(new Event('change'));
    sw.typedWithSlot = disc(); sw.typedCharged = (line('Casket Spray') || {}).amount; }
  // Editing a package line in place (label and price) keeps its slot
  plan('crem', '6725'); { const x = row('Urn Allowance'); x.querySelector('.pi-label').value = 'Urn: Cherry Wood'; x.querySelector('.pi-amount').value = '795'; fhUpdate(); }
  sw.editInPlace = disc();
  out.swaps = sw;

  // ── His example: graveside package, family adds a funeral service, graveside line changes
  //    to the secondary graveside price ──
  plan('burial', '4900');
  { const g = row('Graveside Service (within 30 mi)'); g.querySelector('.pi-label').value = 'Graveside Service — Secondary'; g.querySelector('.pi-amount').value = '425'; }
  tick('fhSvcFuneral');
  out.graveside = { disc: disc(), want: full('burial', '4900'), sec: (line('Graveside Service — Secondary') || {}).amount,
    funeral: (line('Funeral / Memorial / Reception Mon–Thu') || {}).amount };
  // Same, built from the catalog: graveside line taken out, secondary graveside + funeral ticked
  plan('burial', '4900'); drop('Graveside Service (within 30 mi)'); tick('fhSvcGravesideSec'); tick('fhSvcFuneral');
  out.gravesideCatalog = disc();

  // ── c. A line taken out with nothing in its slot removes ALL the savings ──
  const rm = {};
  plan('burial', '4900'); const t0 = _fhTotal; drop('Flower Allowance');
  rm.flowers = disc(); rm.flowersNote = note(); rm.flowersTotalDelta = +(_fhTotal - t0).toFixed(2);
  plan('crem', '6725'); drop('Viewing — Sunday–Thursday (up to 3 hrs)'); rm.viewing = disc();
  plan('crem', '4995'); drop('Simply Treasured Memorial Package'); pickOpt('fhMemPkg', /Prayer Cards/); fhMemPkgAdd(); rm.memPkgForStationery = disc();
  plan('burial', '4900'); drop('Use of Hearse'); rm.hearse = disc();
  plan('crem', '4040'); drop('Urn Allowance'); rm.urn = disc();
  plan('dburial', '3780b'); drop('Use of Hearse (delivery to cemetery)'); rm.directBurialHearse = disc();
  // Add-on fees never fill a slot
  plan('burial', '7220'); drop('Funeral Ceremony / Use of Facilities'); ['fhFriSatSun', 'fhEvening', 'fhCeremonyHr', 'fhSvcChapel'].forEach(tick); rm.ceremonyForFees = disc();
  plan('burial', '7220'); drop('Use of Hearse'); tick('fhFlowerVeh'); rm.hearseForFlowerVeh = disc();
  // ...and the savings come back when the slot is filled again
  tick('fhHearse'); rm.hearseBack = disc();
  out.removals = rm;

  // ── $0 loophole: a package row set to $0 is a line taken out ──
  const z = {};
  plan('burial', '4900'); setAmt('Flower Allowance', 0); z.zeroed = disc(); z.note = note();
  setAmt('Flower Allowance', 300); z.restored = disc();
  setAmt('Use of Hearse', -5); z.negative = disc();
  // $0 placeholders and the "Service Savings" line are not slots
  plan('direct', '3055c'); drop('Container (customer-provided)'); z.placeholderRemoved = disc();
  plan('direct', '3055c'); drop('Service Savings'); z.savingsLineRemoved = disc();
  // The old loophole: a typed add-on line no longer stands in for a removed package line
  plan('crem', '6725'); drop('Simply Treasured Memorial Package'); fhAddPlanItem();
  { const a = rows().at(-1); a.querySelector('.pi-label').value = 'Anything'; a.querySelector('.pi-amount').value = '1'; fhUpdate(); }
  z.rowCountRestored = disc();
  out.zero = z;

  // ── Save -> reset -> restore keeps slots and the picker ──
  plan('burial', '4900'); drop('Flower Allowance'); fhAddPlanItem();
  { const a = rows().at(-1); a.querySelector('.pi-label').value = 'Casket Spray'; a.querySelector('.pi-amount').value = '400';
    const ps = a.querySelector('.pi-slot'); ps.value = 'FLOWERS'; ps.dispatchEvent(new Event('change')); }
  const st = captureFhState();
  out.savedSlots = st.planItems.map(i => i.slot + (i.slotPick ? '*' : ''));
  const before = { total: _fhTotal, disc: disc() };
  resetFHQuote(); _bwRestoreFhState(st); fhUpdate();
  const spray = row('Casket Spray');
  out.roundTrip = { before, after: { total: _fhTotal, disc: disc() }, picker: spray && spray.querySelector('.pi-slot') ? spray.querySelector('.pi-slot').value : null };
  // Old saves (no slot field): slots come from the package's own line names, else a name guess
  resetFHQuote();
  _bwRestoreFhState({ fields: { fhBurialPlan: '4900' }, activePlanKey: '4900', activePlanType: 'burial', lockedPlanDiscount: 480, planItems: [
    { label: 'Basic Services of Funeral Director & Staff', amount: '2425', tax: 'exempt' },
    { label: 'Other Preparation of Deceased', amount: '375', tax: 'exempt' },
    { label: 'Graveside Service — Secondary', amount: '425', tax: 'exempt' },
    { label: 'Transfer of Deceased to Funeral Home', amount: '715', tax: 'exempt' },
    { label: 'Use of Hearse', amount: '705', tax: 'exempt' },
    { label: 'Use of Utility Vehicle', amount: '205', tax: 'exempt' },
    { label: 'Flower Allowance', amount: '300', tax: 'taxable' } ] });
  fhUpdate();
  out.legacySlots = rows().map(x => x.getAttribute('data-slot'));
  out.legacyDisc = disc();
  resetFHQuote();
  return out;
});

const bad = r.untouched.filter(u => u.disc !== u.want || u.net !== u.price || u.note);
ok('untouched packages (all ' + r.untouched.length + '): full savings, plan price = package price', bad.length === 0 && r.untouched.length === 16, bad);
ok('untouched V&F burial / graveside / direct cremation carry $715 / $480 / $470',
  ['7220:715', '4900:480', '3535:470'].every(s => { const [k, v] = s.split(':'); return r.untouched.find(u => u.k === k).disc === +v; }), r.untouched);
ok('two people: savings x2, and a removal still takes all of it', r.twoPeople === 960 && r.twoPeopleDrop === 0, [r.twoPeople, r.twoPeopleDrop]);

ok('add-ons (weekend, evening, extra hour, chapel, flower vehicle, ceremony, flowers, stationery, typed line) keep full savings', r.addOnly === 715, r.addOnly);
ok('ceremony added to a direct cremation keeps full savings', r.addCeremonyDirect === 470, r.addCeremonyDirect);
ok('graveside added to an immediate burial keeps full savings', r.addGravesideDirectBurial === 65, r.addGravesideDirectBurial);

const sw = r.swaps;
ok('swap: flower allowance -> flowers keeps savings, flowers at their own price', sw.flowers.disc === 480 && sw.flowers.charged === sw.flowers.price, sw.flowers);
ok('swap: urn allowance -> a cheaper urn keeps savings, urn at its own price', sw.urn.disc === 585 && sw.urn.charged === sw.urn.price && sw.urn.price < 325, sw.urn);
ok('swap: Simply Treasured package -> box set keeps savings, box set $205', sw.boxset.disc === 430 && sw.boxset.charged === 205, sw.boxset);
ok('swap: chapel ceremony -> off-site ceremony keeps savings', sw.offsite === 715, sw.offsite);
ok('swap: memorial service -> limited memorial service keeps savings', sw.limitedMemorial === 430, sw.limitedMemorial);
ok('swap: limited prep -> embalming keeps savings', sw.prepEmbalm === 305, sw.prepEmbalm);
ok('swap: other prep -> limited prep keeps savings', sw.prepLimited === 585, sw.prepLimited);
ok('swap: hearse -> utility vehicle keeps savings', sw.hearseUtility === 480, sw.hearseUtility);
ok('swap: hearse -> horse-drawn hearse keeps savings', sw.horseHearse === 305, sw.horseHearse);
ok('swap: Trayview -> another cremation container keeps savings', sw.container === 470, sw.container);
ok('swap typed in the package: "Add-on" does not fill the slot, "Replaces: Flowers" does', sw.typedAsAddon === 0 && sw.typedWithSlot === 480 && sw.typedCharged === 400, sw);
ok('package line edited in place (new item, new price) keeps savings', sw.editInPlace === 585, sw.editInPlace);

ok('HIS EXAMPLE: graveside plan + funeral service, graveside line at the secondary price, keeps full savings',
  r.graveside.disc === 480 && r.graveside.want === 480 && r.graveside.sec === 425 && r.graveside.funeral === 965, r.graveside);
ok('same example built from the catalog (secondary graveside + funeral ticked) keeps full savings', r.gravesideCatalog === 480, r.gravesideCatalog);

const rm = r.removals;
ok('removal: flower allowance taken out -> ALL savings off (never reduced), note names Flowers, total goes up',
  rm.flowers === 0 && /Flowers/.test(rm.flowersNote) && rm.flowersTotalDelta > 0, rm);
ok('removal: viewing, memorial package (stationery is not a swap), hearse, urn, immediate-burial hearse -> 0',
  [rm.viewing, rm.memPkgForStationery, rm.hearse, rm.urn, rm.directBurialHearse].every(v => v === 0), rm);
ok('removal: weekend/evening/extra hour/chapel rental never fill the ceremony slot', rm.ceremonyForFees === 0, rm.ceremonyForFees);
ok('removal: flower vehicle never fills the hearse slot; a hearse brings the savings back', rm.hearseForFlowerVeh === 0 && rm.hearseBack === 715, rm);

const z = r.zero;
ok('$0 loophole: package row set to $0 removes all savings and says why', z.zeroed === 0 && /Flowers/.test(z.note), z);
ok('$0 loophole: back to its price restores them; a negative amount also counts as removed', z.restored === 480 && z.negative === 0, z);
ok('$0 placeholder and "Service Savings" rows are not slots', z.placeholderRemoved === 470 && z.savingsLineRemoved === 470, z);
ok('old row-count loophole closed: a typed add-on line does not replace a removed package line', z.rowCountRestored === 0, z.rowCountRestored);

ok('saves write each row\'s slot (and mark the picker row)', JSON.stringify(r.savedSlots) === JSON.stringify(['BASIC', 'PREP', 'EVENT', 'TRANSFER', 'VEHICLE', 'VEHICLE', 'FLOWERS*']), r.savedSlots);
ok('save/restore round trip keeps total, savings and the picker', r.roundTrip.before.total === r.roundTrip.after.total && r.roundTrip.after.disc === 480 && r.roundTrip.picker === 'FLOWERS', r.roundTrip);
ok('old saves (no slot) restore with slots from line names and keep savings', JSON.stringify(r.legacySlots) === JSON.stringify(['BASIC', 'PREP', 'EVENT', 'TRANSFER', 'VEHICLE', 'VEHICLE', 'FLOWERS']) && r.legacyDisc === 480, r);
ok('no page errors', errs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
