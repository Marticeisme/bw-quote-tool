// Three 2026-11-29 fixes from the SharePoint-app audit, plus Martice's at-need ruling:
//
//  1. COMB1: a Standard Burial Arrangement with its Monticello vault UNTICKED, then a Venetian
//     vault added from the vault list, billed the vault setting twice (the package's own setting
//     line + the standalone setting vaultAdd() auto-ticked). One vault, one setting.
//  2. The printed WA Maxima page (_fqMaximaPlans) printed plans for an age under 18 and a column
//     of $0.00 plans when the initial payment covered the total, while the screen (fhInsCalc)
//     showed none. The print now uses the screen's gates.
//  3. Martice: "should never show payment options on at need quotes." Cemetery, funeral home
//     and combined: no payment page, no Maxima table, no est. monthly payment on at-need.
//
// Fake Firebase only. Production is never contacted, and nothing here saves or persists.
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
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('t@bwquote.local','pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('t@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
await page.waitForTimeout(250);

await page.evaluate(() => {
  window.__V = {
    // Fresh cemetery builder on Garden 18, then the COMB1 steps in the order the audit drove them.
    build(s) {
      show('cem-quote', null);
      const pn = document.getElementById('cemTypePN'); if (pn && !pn.checked) { pn.checked = true; cemQuoteTypeChange(); }
      vaultItems = []; vaultRender();
      ['qBurialArrange', 'qUrnArrange', 'qSettingBurial', 'qSettingCrem'].forEach(id => { const e = document.getElementById(id); if (e) e.checked = false; });
      ['qBAItemVault', 'qBAItemSetting', 'qBAItemRecording', 'qBAItemOC'].forEach(id => { const e = document.getElementById(id); if (e) e.checked = true; });
      ['qSettingBurialQty', 'qSettingCremQty', 'qVaultQty', 'qBurialArrangeQty'].forEach(id => { const e = document.getElementById(id); if (e) e.value = '1'; });
      document.getElementById('cemDiscountList').innerHTML = '';
      const g = document.getElementById('qGarden');
      g.value = [...g.options].find(o => o.value.split('|')[0] === '18').value;
      if (s.pkg) document.getElementById('qBurialArrange').checked = true;
      if (s.pkg && s.noPkgVault) document.getElementById('qBAItemVault').checked = false;
      cemUpdate();
      if (s.vault) {
        const v = document.getElementById('qVault');
        v.value = [...v.options].find(o => /Venetian/.test(o.text) && !/Urn/.test(o.text)).value;
        vaultAdd();
      }
      cemUpdate();
      const lines = (window._cemLines || []).map(l => ({ label: l.label, amount: l.amount }));
      return {
        lines,
        settings: lines.filter(l => /Burial Vault Setting/.test(l.label)),
        settingSum: lines.filter(l => /Burial Vault Setting/.test(l.label)).reduce((a, l) => a + l.amount, 0),
        vaults: lines.filter(l => /Burial Vault$|Burial Vault ×/.test(l.label)).map(l => l.label),
        standaloneTicked: document.getElementById('qSettingBurial').checked,
      };
    },
  };
});

// ── 1. COMB1: the vault setting is billed once ─────────────────────────────────────
console.log('\n1. COMB1 — package vault unticked + Venetian added: one setting');
{
  const r = await page.evaluate(() => __V.build({ pkg: true, noPkgVault: true, vault: true }));
  ok('the Venetian vault is on the quote and the Monticello is not', r.vaults.length === 1 && /Venetian/.test(r.vaults[0]), r.vaults);
  ok('exactly ONE Burial Vault Setting line', r.settings.length === 1, r.settings);
  ok('billed once: $685', r.settingSum === 685, r.settingSum);
  ok('the standalone setting was not auto-ticked', r.standaloneTicked === false, r.standaloneTicked);

  const noPkg = await page.evaluate(() => __V.build({ vault: true }));
  ok('no package: adding a vault still auto-adds its setting', noPkg.settings.length === 1 && noPkg.standaloneTicked === true, noPkg.settings);

  const full = await page.evaluate(() => __V.build({ pkg: true, vault: true }));
  ok('full package (Monticello kept) + Venetian: two vaults, two settings', full.vaults.length === 2 && full.settings.length === 2 && full.settingSum === 1370, { v: full.vaults, s: full.settings });

  const manual = await page.evaluate(() => {
    const r0 = __V.build({ pkg: true, noPkgVault: true, vault: true });
    // A real click: the change event marks the box as the counselor's, so cemUpdate() keeps it.
    document.getElementById('qSettingBurial').click(); cemUpdate();
    return (window._cemLines || []).filter(l => /Burial Vault Setting/.test(l.label)).length;
  });
  ok('a counselor can still tick a second setting by hand', manual === 2, manual);
}

// ── 2. Printed Maxima plans use the screen's gates ─────────────────────────────────
console.log('\n2. Printed WA Maxima page matches the screen');
{
  const r = await page.evaluate(() => ({
    age17: _fqMaximaPlans(17, 0, 6631.36),
    age18: _fqMaximaPlans(18, 0, 6631.36),
    covered: _fqMaximaPlans(55, 7000, 6631.36),
    exact: _fqMaximaPlans(55, 6631.36, 6631.36),
    partial: _fqMaximaPlans(72, 500, 3584.92),
  }));
  ok('age 17: no printed plans (was rated at the age-40 band)', r.age17 === null, r.age17);
  ok('age 18: plans print', !!r.age18 && r.age18.plans.length === 6, r.age18 && r.age18.plans.length);
  ok('initial payment over the total: no printed plans (was a column of $0.00)', r.covered === null, r.covered);
  ok('initial payment exactly the total: no printed plans', r.exact === null, r.exact);
  ok('a partial initial payment still prints, on the balance', !!r.partial && Math.abs(r.partial.net - 3084.92) < 0.005 && r.partial.plans[0].monthly === 3084.92, r.partial);

  const fh = await page.evaluate(() => {
    const fhT = document.getElementById('fhTypePN'); if (fhT && !fhT.checked) { fhT.checked = true; fhQuoteTypeChange(); }
    _fhLines = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false }, { label: 'Casket: Test', amount: 3200, taxable: true }];
    _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', '');
    const out = {};
    for (const [age, down] of [[17, 0], [70, 0], [70, 99999]]) {
      document.getElementById('fhInsAge').value = String(age);
      document.getElementById('fhInsDown').value = String(down);
      fhInsCalc();
      const m = bwFhQuoteModel();
      out[age + '/' + down] = { page2: !!m.hasPage2, screen: document.getElementById('fhInsTable').textContent.slice(0, 80), html: /Payment Options/.test(_fqRenderHTML(m)) };
    }
    document.getElementById('fhInsDown').value = '0';
    return out;
  });
  ok('FH print, age 17: no payment page; screen shows none', fh['17/0'].page2 === false && fh['17/0'].html === false && /Enter age/.test(fh['17/0'].screen), fh['17/0']);
  ok('FH print, age 70: payment page prints', fh['70/0'].page2 === true && fh['70/0'].html === true, fh['70/0']);
  ok('FH print, initial payment covers it: no payment page; screen says so', fh['70/99999'].page2 === false && fh['70/99999'].html === false && /covers the full/.test(fh['70/99999'].screen), fh['70/99999']);
}

// ── 3. At-need quotes never show payment options ───────────────────────────────────
console.log('\n3. At-need: no payment options, on screen or in print');
{
  const r = await page.evaluate(() => {
    const setCem = an => { document.getElementById(an ? 'cemTypeAN' : 'cemTypePN').checked = true; cemQuoteTypeChange(); };
    // fhQuoteTypeChange() re-runs fhUpdate(), which rebuilds _fhLines from the (empty) FH builder,
    // so the test lines are put back after every switch.
    const FHL = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false }, { label: 'Casket: Test', amount: 3200, taxable: true }];
    const setFh  = an => { document.getElementById(an ? 'fhTypeAN' : 'fhTypePN').checked = true; fhQuoteTypeChange(); _fhLines = FHL.slice(); _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', ''); };
    const out = {};
    // Cemetery side: Garden 18 + burial package.
    __V.build({ pkg: true });
    setCem(false); cemUpdate();
    out.cemPreHint = !!document.getElementById('estPaymentHint');
    out.cemPrePage2 = bwCemQuoteModel().hasPage2 === true;
    setCem(true); cemUpdate();
    out.cemAnHint = !!document.getElementById('estPaymentHint');
    const cm = bwCemQuoteModel();
    out.cemAnPage2 = cm.hasPage2 === true;
    out.cemAnHtml = /Payment Options|Ways to plan for this/.test(_fqRenderHTML(cm));
    out.cemAnNote = _fqNoteText(cm);
    // Funeral home side.
    _fhLines = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false }, { label: 'Casket: Test', amount: 3200, taxable: true }];
    _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', '');
    document.getElementById('fhInsAge').value = '75'; document.getElementById('fhInsDown').value = '0';
    setFh(false);
    out.fhPrePage2 = bwFhQuoteModel().hasPage2 === true;
    setFh(true);
    const fm = bwFhQuoteModel();
    out.fhAnPage2 = fm.hasPage2 === true; out.fhAnMaxima = fm.pay.maxima;
    out.fhAnHtml = /Payment Options|Ways to plan for this/.test(_fqRenderHTML(fm));
    out.fhAnNote = _fqNoteText(fm);
    out.fhInsHidden = document.getElementById('fhInsSection').style.display === 'none';
    // Combined: pull both sides. A combined quote is one need type (Martice 2026-12-02), so both
    // switches are set before either side recomputes, as the real switch (bwNeedToggle) does.
    const setBoth = an => { document.getElementById(an ? 'cemTypeAN' : 'cemTypePN').checked = true;
                            document.getElementById(an ? 'fhTypeAN' : 'fhTypePN').checked = true; cemQuoteTypeChange(); setFh(an); };
    _syncCombinedCemetery(); _syncCombinedFuneral();
    const comb = () => { const m = bwCombQuoteModel(); return { page2: !!m.hasPage2, scope: m.pay.scope, cemBase: m.pay.cemBase, fhBase: m.pay.fhBase, mx: !!m.pay.maxima, html: /Payment Options/.test(_fqRenderHTML(m)), grid: _computeCombinedPaymentGrid().error || 'grid' }; };
    setBoth(false); _syncCombinedCemetery(); _syncCombinedFuneral(); out.combPre = comb();
    setBoth(true);  _syncCombinedCemetery(); _syncCombinedFuneral(); out.combBoth = comb();
    // An old mixed pair (one saved side at-need) opens at-need: exactly the all-at-need case.
    setBoth(false); setCem(true); _fhLines = FHL.slice(); _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', ''); _syncCombinedCemetery(); _syncCombinedFuneral();
    // the reconcile switched the FH side, whose fhUpdate() rebuilt from the empty FH form: lines back
    _fhLines = FHL.slice(); _fhTotal = renderSummary('fhSummary', _fhLines, 0, '', ''); _syncCombinedFuneral(); out.combCemAn = comb();
    setBoth(false); setFh(true);  _syncCombinedCemetery(); _syncCombinedFuneral(); out.combFhAn = comb();
    setBoth(false);
    return out;
  });
  ok('cemetery pre-need still shows the Est. payment hint and page 2', r.cemPreHint === true && r.cemPrePage2 === true, r);
  ok('cemetery at-need: no Est. payment hint on screen', r.cemAnHint === false, r.cemAnHint);
  ok('cemetery at-need: no payment page in print', r.cemAnPage2 === false && r.cemAnHtml === false, r);
  ok('cemetery at-need note does not promise a payment page', !/next page/.test(r.cemAnNote), r.cemAnNote);
  ok('FH pre-need with an age still prints the Maxima page', r.fhPrePage2 === true, r.fhPrePage2);
  ok('FH at-need (age 75 entered, audit FH17): no payment page, no Maxima', r.fhAnPage2 === false && r.fhAnMaxima === null && r.fhAnHtml === false, r);
  ok('FH at-need note does not promise a payment page', !/next page/.test(r.fhAnNote), r.fhAnNote);
  ok('FH at-need: the Maxima panel is hidden on screen', r.fhInsHidden === true, r.fhInsHidden);
  ok('combined pre-need: both sides on page 2', r.combPre.page2 && r.combPre.scope === 'combined' && r.combPre.cemBase > 0 && r.combPre.mx && r.combPre.grid === 'grid', r.combPre);
  ok('combined, both at-need (audit COMB4): no payment page at all', r.combBoth.page2 === false && r.combBoth.html === false && r.combBoth.cemBase === 0 && !r.combBoth.mx, r.combBoth);
  ok('combined, both at-need: the on-screen combined grid is withheld', /At-need/.test(r.combBoth.grid), r.combBoth.grid);
  // One need type per combined quote (Martice 2026-12-02, supersedes the one-side page 2 of 12-01).
  for (const [k, name] of [['combCemAn', 'cemetery'], ['combFhAn', 'funeral home']]) {
    const q = r[k];
    ok('combined, old pair with only the ' + name + ' at-need: opens at-need, no payment page at all', q.page2 === false && q.html === false && q.cemBase === 0 && q.fhBase === 0 && !q.mx && q.scope === 'combined', q);
    ok('combined, old pair with only the ' + name + ' at-need: the crossed grid is withheld', /At-need/.test(q.grid), q.grid);
  }
}

ok('no page errors', errs.length === 0, errs);
await ctx.close();
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
