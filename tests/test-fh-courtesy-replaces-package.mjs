// FH quote: a courtesy, infant or clergy discount REPLACES the package savings (Martice, ruled
// 12/01/2026: "its one or the other", "always courtesy it will be larger"). The FH Discounts panel
// has no kind picker, so a discount row counts when its label says courtesy, infant or clergy and
// it is actually given (Applies To chosen, amount above 0). Other discounts still stack with the
// package savings. Taking the courtesy discount off brings the savings back if the slot rule
// (tests/test-fh-package-slot-rule.mjs) allows. Combined quote, print text, GA and ClearPoint all
// read _fhLines, so they follow; the GA PDF is generated and read back here.
// Fake Firebase only: nothing is saved, no save/persist function is called.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const money = (s) => +String(s || '0').replace(/[$,\s]/g, '') || 0;
const same = (a, b) => Math.abs(a - b) < 0.005;

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('dialog', d => { errs.push('dialog: ' + d.message().slice(0, 160)); d.accept(); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw-test');`);
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.fill('#bwUser', 'martice');
await page.fill('#bwPass', 'pw-test');
await page.click('#bwGateBtn');
await page.waitForTimeout(600);

const r = await page.evaluate(async () => {
  const out = {};
  const SEL = { burial:'fhBurialPlan', crem:'fhCremPlan', direct:'fhDirectCremPlan', dburial:'fhDirectBurialPlan' };
  const rows = () => [...document.querySelectorAll('#fhPlanItems .plan-item-row')];
  const row = lbl => rows().find(x => x.querySelector('.pi-label').value === lbl);
  const plan = (type, key) => { resetFHQuote(); el(SEL[type]).value = key; fhPlanChange(type); };
  const pkgName = () => FH_PLANS[_activePlanType][_activePlanKey].name;
  // The package's own savings line, as a positive number
  const pkg = () => -((_fhLines || []).filter(l => l.isDiscount && l.label.indexOf(pkgName() + ' Discount') === 0).reduce((s, l) => s + l.amount, 0));
  const discs = () => (_fhLines || []).filter(l => l.isDiscount).map(l => l.label + ' = ' + l.amount);
  const note = () => { const n = el('fhPlanSavingsNote'); return n && n.style.display !== 'none' ? n.textContent : ''; };
  const preTax = () => (_fhLines || []).reduce((s, l) => s + l.amount, 0);
  // Add a discount row the way a counselor fills it in
  const addDisc = (label, amount, mode, applies) => {
    addFhDiscount();
    const d = [...document.querySelectorAll('#fhDiscountList .disc-row')].pop();
    d.querySelector('.disc-applies').value = applies === undefined ? 'all' : applies;
    d.querySelector('.disc-mode-fh').value = mode || 'flat';
    d.querySelector('.disc-amt').value = String(amount);
    d.querySelector('.disc-note').value = label;
    fhUpdate();
    return d;
  };
  const removeDisc = d => { d.querySelector('.cl-remove').click(); };
  show('fh-quote', null);

  // ── Baseline: no courtesy discount, package savings as before ──
  plan('burial', '7220');
  out.base = { pkg: pkg(), note: note(), preTax: preTax(), discs: discs() };

  // ── Courtesy + package -> only the courtesy discount ──
  let d = addDisc('Courtesy Discount', 1000);
  out.courtesy = { pkg: pkg(), note: note(), discs: discs(), preTax: preTax(), shown: el('fhPlanDiscount').textContent,
    planNet: el('fhPlanNet').textContent, planSub: el('fhPlanSubtotal').textContent };
  // ...and removing it restores the savings
  removeDisc(d);
  out.courtesyRemoved = { pkg: pkg(), note: note(), discs: discs(), preTax: preTax() };

  // ── Infant and clergy, same; label case and wording around the word do not matter ──
  plan('crem', '6725'); d = addDisc('infant discount', 10, 'percent');
  out.infant = { pkg: pkg(), note: note(), discs: discs() }; removeDisc(d); out.infantRemoved = pkg();
  plan('burial', '4900'); d = addDisc('Clergy Discount', 500, 'flat', 'exempt');
  out.clergy = { pkg: pkg(), note: note(), discs: discs() }; removeDisc(d); out.clergyRemoved = pkg();
  plan('direct', '3535'); d = addDisc('Professional courtesy', 250);
  out.courtesyWording = { pkg: pkg(), note: note() };

  // ── Not given yet: no Applies To, or amount 0/blank -> savings stay ──
  plan('burial', '7220'); d = addDisc('Courtesy Discount', 1000, 'flat', '');
  out.noApplies = pkg();
  d.querySelector('.disc-applies').value = 'all'; d.querySelector('.disc-amt').value = '0'; fhUpdate();
  out.zeroAmt = pkg();
  d.querySelector('.disc-amt').value = '300'; fhUpdate();
  out.thenGiven = pkg();
  // Editing the label away from courtesy brings the savings back
  d.querySelector('.disc-note').value = 'Discount'; fhUpdate();
  out.relabeled = { pkg: pkg(), discs: discs() };

  // ── Other discounts still stack with the package savings ──
  plan('burial', '7220');
  addDisc('Manager Adjustment', 200); addDisc('Promo', 5, 'percent'); addDisc('Pre-need write-off', 100);
  out.others = { pkg: pkg(), note: note(), discs: discs() };
  // ...until a courtesy discount joins them: only the package line drops, the others stay
  d = addDisc('Courtesy Discount', 900);
  out.othersPlusCourtesy = { pkg: pkg(), discs: discs() };

  // ── Two people: courtesy replaces both people's savings; removal restores x2 ──
  plan('burial', '4900'); el('fhPersonQty').value = 2; fhUpdate();
  out.twoBefore = pkg();
  d = addDisc('Courtesy Discount', 1200); out.twoWith = pkg(); removeDisc(d); out.twoAfter = pkg();

  // ── With the slot rule: courtesy on a short package; removing courtesy leaves the slot rule in charge ──
  plan('burial', '4900'); row('Flower Allowance').remove(); fhUpdate();
  d = addDisc('Courtesy Discount', 600);
  out.slotShortCourtesy = { pkg: pkg(), note: note() };
  removeDisc(d);
  out.slotShortAfter = { pkg: pkg(), note: note() };

  // ── Save -> reset -> restore keeps the courtesy replacing the savings (in memory only) ──
  plan('burial', '7220'); addDisc('Courtesy Discount', 1000);
  const st = captureFhState();
  const before = { total: _fhTotal, pkg: pkg() };
  resetFHQuote(); _bwRestoreFhState(st); fhUpdate();
  out.roundTrip = { before, after: { total: _fhTotal, pkg: pkg(), discs: discs(), note: note() } };

  // ── Downstream: combined quote, print/export text, quote print model, ClearPoint import ──
  _syncCombinedFuneral();
  out.combined = { discs: _combFhLines.filter(l => l.isDiscount).map(l => l.label), total: _combFhTotal, fhTotal: _fhTotal };
  out.exportText = buildExportText(_fhLines, _fhTotal, 'Test', 'Funeral Home Quote');
  out.pkgLabel = pkgName() + ' Discount';
  show('cp-contract', null); cpImportFromFH();
  out.cp = { discs: _cpPricing.lines.filter(l => l.isDiscount).map(l => l.label), total: _cpPricing.total, fhTotal: _fhTotal };

  // ── GA: generate the real PDF and read the totals back ──
  show('fh-quote', null);
  const quoteTotal = _fhTotal, quoteTax = _bwTaxOfLines(_fhLines);
  show('ga-contract', null); gaImportFromFH();
  el('gaInsuredName').value = 'Test Insured';
  let bytes = null;
  const realCreate = URL.createObjectURL;
  URL.createObjectURL = function (blob) { bytes = blob; return realCreate.call(URL, blob); };
  try { await printGAContract(); } finally { URL.createObjectURL = realCreate; }
  if (bytes) {
    const doc = await PDFLib.PDFDocument.load(new Uint8Array(await bytes.arrayBuffer()), { ignoreEncryption: true });
    const f = doc.getForm();
    const get = n => { try { return f.getTextField(n).getText() || ''; } catch (e) { return null; } };
    const all = f.getFields().map(x => { try { return x.getText ? (x.getText() || '') : ''; } catch (e) { return ''; } }).join(' | ');
    out.ga = { quoteTotal, quoteTax, grand: get('Text13'), guaranteed: get('1002-14 - Total Guaranteed Funeral Price'), cash: get('Text12'),
      hasCourtesy: /Courtesy Discount/.test(all), hasPkg: all.indexOf(out.pkgLabel) >= 0 };
  } else out.ga = { error: 'no PDF produced' };
  show('fh-quote', null);
  resetFHQuote();
  return out;
});

const b = r.base;
ok('no courtesy discount: package savings as before ($715 on V&F burial), no note', b.pkg === 715 && !b.note && b.discs.length === 1, b);
const c = r.courtesy;
ok('courtesy + package -> only the courtesy discount (package line gone)', c.pkg === 0 && c.discs.length === 1 && /^Courtesy Discount = -1000$/.test(c.discs[0]), c);
ok('note says "Courtesy discount replaces the package savings."', c.note === 'Courtesy discount replaces the package savings.', c.note);
ok('plan panel: Package Discount -$0.00 and Plan Price = items subtotal', c.shown === '-$0.00' && c.planNet === c.planSub, c);
ok('quote moves by exactly +$715 (savings off) - $1,000 (courtesy)', same(c.preTax - b.preTax, 715 - 1000), [b.preTax, c.preTax]);
const cr = r.courtesyRemoved;
ok('removing the courtesy discount restores the package savings and clears the note', cr.pkg === 715 && !cr.note && same(cr.preTax, b.preTax), cr);
ok('infant discount (10%) replaces the savings, note says Infant; removal restores $585',
  r.infant.pkg === 0 && r.infant.note === 'Infant discount replaces the package savings.' && r.infant.discs.length === 1 && r.infantRemoved === 585, r.infant);
ok('clergy discount (exempt only) replaces the savings, note says Clergy; removal restores $480',
  r.clergy.pkg === 0 && r.clergy.note === 'Clergy discount replaces the package savings.' && r.clergy.discs.length === 1 && r.clergyRemoved === 480, r.clergy);
ok('"Professional courtesy" on a direct cremation also replaces the $470', r.courtesyWording.pkg === 0 && /^Courtesy discount/.test(r.courtesyWording.note), r.courtesyWording);
ok('a courtesy row not given yet (no Applies To / $0) leaves the savings; giving it removes them',
  r.noApplies === 715 && r.zeroAmt === 715 && r.thenGiven === 0, [r.noApplies, r.zeroAmt, r.thenGiven]);
ok('relabeling the row away from courtesy brings the savings back (both lines show)', r.relabeled.pkg === 715 && r.relabeled.discs.length === 2, r.relabeled);
ok('other discounts (manager adjustment, promo %, write-off) still stack with the savings', r.others.pkg === 715 && r.others.discs.length === 4 && !r.others.note, r.others);
ok('adding a courtesy to those drops only the package line; the others stay', r.othersPlusCourtesy.pkg === 0 && r.othersPlusCourtesy.discs.length === 4, r.othersPlusCourtesy);
ok('two people: $960 -> 0 with courtesy -> $960 after removal', r.twoBefore === 960 && r.twoWith === 0 && r.twoAfter === 960, [r.twoBefore, r.twoWith, r.twoAfter]);
ok('short slot + courtesy: savings 0, courtesy note shown', r.slotShortCourtesy.pkg === 0 && /^Courtesy discount replaces/.test(r.slotShortCourtesy.note), r.slotShortCourtesy);
ok('short slot, courtesy removed: slot rule still holds the savings off and names Flowers', r.slotShortAfter.pkg === 0 && /Flowers/.test(r.slotShortAfter.note), r.slotShortAfter);
ok('save/restore round trip: same total, package savings still replaced', same(r.roundTrip.before.total, r.roundTrip.after.total) && r.roundTrip.after.pkg === 0 && r.roundTrip.after.discs.length === 1 && /^Courtesy/.test(r.roundTrip.after.note), r.roundTrip);
ok('combined quote: only the courtesy discount, same total as the FH quote', JSON.stringify(r.combined.discs) === '["Courtesy Discount"]' && same(r.combined.total, r.combined.fhTotal), r.combined);
ok('print/export text: courtesy line, no package discount line', /Courtesy Discount/.test(r.exportText) && r.exportText.indexOf(r.pkgLabel) < 0, r.exportText);
ok('ClearPoint import: only the courtesy discount, total = FH total', JSON.stringify(r.cp.discs) === '["Courtesy Discount"]' && same(r.cp.total, r.cp.fhTotal), r.cp);
ok('GA PDF: grand total equals the quote total', !r.ga.error && same(money(r.ga.grand), r.ga.quoteTotal), r.ga);
ok('GA PDF: guaranteed + tax + cash advance = grand total', !r.ga.error && same(money(r.ga.guaranteed) + r.ga.quoteTax + money(r.ga.cash), money(r.ga.grand)), r.ga);
ok('GA PDF: shows the courtesy discount, not the package discount', r.ga.hasCourtesy && !r.ga.hasPkg, r.ga);
ok('no page errors or dialogs', errs.length === 0, errs);

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
