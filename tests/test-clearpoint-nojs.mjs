// The downloaded ClearPoint contract: plain-number money values, and Acrobat's math kept.
//
// History. `pdf-templates/embedded/CP_PDF_B64.pdf` ships a live calculation chain: an
// AcroForm /CO (fill_60 = TOTAL SERVICES, FP, CATotal, FPTotal, `Amount Trusted` =
// AFSimple_Calculate("PRD", ["90%","FPTotal"]), Tax) plus AF number-format (/F) and keystroke
// (/K) scripts on the money fields. The tool used to fill values like "1,234.56"; the moment
// Martice edited ANY field in Acrobat the chain re-fired, could not parse the state, warned
// "The value entered does not match the format of the field [FPTotal]" and collapsed PLAN
// TOTAL to $1.#R. Operator decision 2026-07-29 stripped ALL field JavaScript from the
// download (hence this file's name), so totals never recalculated in Acrobat.
//
// 12/17 (Martice: "keep the math so totals update"): the 38 AFNumber money fields now store
// plain numbers ("7725.00": no comma, no $); only their drawn appearance shows "7,725.00". So
// the ClearPoint form's own pages KEEP their number formats and calculation order and the
// totals update when an FSD types. Still removed from the download:
//   - Tax's own calculation (10.4% of the casket/urn/merchandise rows only; the quote also
//     taxes flowers and nets taxable discounts, so it would change the tax on the first keystroke)
//   - every script on the attached pages (Cremation Authorization, ClearPoint ACH)
//   - document-level JavaScript and a JS /OpenAction.
//
// The negative control (section 3) asserts the TEMPLATE on the wire still has the /AA, the /CO
// and Tax's own /C, so "kept" and "removed" above are measured against something real.
//
// Fake Firebase only — production is never contacted, and nothing is ever written.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
const IDENT = 'martice@bwquote.local';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

// Every field in the template carrying AFNumber_Format (checked against the template in section 3).
const MONEY = ['Staff Services', 'Additional Staff Services', 'Embalming',
  'undefined_4', 'undefined_5', 'undefined_6', 'undefined_7', 'undefined_9', 'undefined_10',
  'undefined_11', 'undefined_12', 'undefined_13', 'undefined_14', 'undefined_15', 'fill_60',
  'fill_57', 'fill_58', 'fill_59', 'FP', 'Ack', 'Obit', 'DC', 'Flowers', 'Clergy', 'Mus',
  'ShipC', 'O&C', 'Tax', 'OtherAmt', 'OtherAmt2', 'CATotal', 'FPTotal', 'Amount Trusted',
  'SinglePaymentAmount', 'FPTotal2', 'DP', 'FPBal',
  'The Funeral Plan Payment equals the Funeral Plan Balance divided by the'];
const CO_KEPT = ['CATotal', 'FPTotal', 'Amount Trusted', 'fill_60', 'FP'];

// Runs inside the page. Reports every trace of Acrobat JS in a pdf-lib document, the /CO
// order by field name, each field's /AA keys and /F script, and each money field's stored
// value plus the text its appearance draws.
const AUDIT = `(function(bytesB64, ownPages){
  return (async function(){
    var raw = atob(bytesB64), arr = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    var doc = await PDFLib.PDFDocument.load(arr, { ignoreEncryption: true });
    var PN = PDFLib.PDFName, form = doc.getForm();
    function jsOf(action){
      try {
        var s = action && action.lookup(PN.of('JS'));
        if (!s) return '';
        if (s instanceof PDFLib.PDFRawStream) { var b = PDFLib.decodePDFRawStream(s).decode(), t = ''; for (var k = 0; k < b.length; k++) t += String.fromCharCode(b[k]); return t; }
        return s.decodeText ? s.decodeText() : String(s);
      } catch(e) { return ''; }
    }
    function aaOf(dict){
      var aa = dict.lookup(PN.of('AA')); if (!(aa instanceof PDFLib.PDFDict)) return null;
      var o = {}; aa.entries().forEach(function(e){ o[String(e[0]).replace('/', '')] = jsOf(aa.lookup(e[0])); });
      return o;
    }
    function drawn(w){
      try {
        var ap = w.dict.lookup(PN.of('AP')), n = ap && ap.lookup(PN.of('N'));
        if (!(n instanceof PDFLib.PDFRawStream)) return '';
        var b = PDFLib.decodePDFRawStream(n).decode(), s = ''; for (var k = 0; k < b.length; k++) s += String.fromCharCode(b[k]);
        var out = [], re = /<([0-9A-Fa-f]+)>\\s*Tj|\\(((?:[^()\\\\]|\\\\.)*)\\)\\s*Tj/g, m;
        while ((m = re.exec(s))) {
          if (m[1]) { var h = m[1], t = ''; for (var q = 0; q < h.length; q += 2) t += String.fromCharCode(parseInt(h.substr(q, 2), 16)); out.push(t); }
          else out.push(m[2]);
        }
        return out.join(' ');
      } catch(e) { return ''; }
    }
    var aa = {}, fields = 0, fieldNames = [], values = {}, ap = {}, byRef = {};
    form.getFields().forEach(function(f){
      fields++;
      var n = f.getName(); fieldNames.push(n); byRef[String(f.ref)] = n;
      var a = aaOf(f.acroField.dict);
      f.acroField.getWidgets().forEach(function(w){ var wa = aaOf(w.dict); if (wa) { a = a || {}; Object.keys(wa).forEach(function(k){ a[k] = wa[k]; }); } });
      if (a) aa[n] = a;
      try { if (f.getText) { var t = f.getText(); if (t) { values[n] = t; ap[n] = f.acroField.getWidgets().map(drawn).join(' | '); } } } catch(e) {}
    });
    // Annotations on the attached pages (their widgets are not in /Fields).
    var aaAttached = 0, attachedWidgets = 0;
    doc.getPages().forEach(function(pg, pi){
      if (pi < ownPages) return;
      var an = pg.node.Annots(); if (!an) return;
      for (var j = 0; j < an.size(); j++) {
        try {
          var d = an.lookup(j, PDFLib.PDFDict); if (!d) continue;
          attachedWidgets++;
          var par = d.lookup(PN.of('Parent'));
          if (d.get(PN.of('AA')) || (par instanceof PDFLib.PDFDict && par.get(PN.of('AA')))) aaAttached++;
        } catch(e) {}
      }
    });
    var acro = doc.catalog.lookup(PN.of('AcroForm'));
    var co = acro && acro.lookup(PN.of('CO')), coNames = null;
    if (co instanceof PDFLib.PDFArray) { coNames = []; for (var c = 0; c < co.size(); c++) coNames.push(byRef[String(co.get(c))] || String(co.get(c))); }
    var names = doc.catalog.lookup(PN.of('Names'));
    var oa = doc.catalog.lookup(PN.of('OpenAction'));
    return {
      pages: doc.getPageCount(), fields: fields, aa: aa, coNames: coNames,
      aaAttached: aaAttached, attachedWidgets: attachedWidgets,
      hasDocJS: !!(names && names.get && names.get(PN.of('JavaScript'))),
      hasJsOpenAction: !!(oa && oa.get && oa.get(PN.of('S')) === PN.of('JavaScript')),
      names: fieldNames, values: values, ap: ap
    };
  })();
})`;

async function open(browser) {
  const ctx = await browser.newContext({ acceptDownloads: true });
  await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', async d => { errs.push('dialog: ' + d.message().slice(0, 120)); await d.accept(); });
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount(${JSON.stringify(IDENT)},'pw');`);
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(id => _fbAuth.signInWithEmailAndPassword(id, 'pw'), IDENT);
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  await page.waitForTimeout(300);
  return { ctx, page, errs };
}

// Synthetic fixture — invented name, 555-range phone, priced so the totals run past $1,000
// (the comma case) and the plan has a down payment and monthly payments. Never a real record.
const FIX = { first: 'Aaron', last: 'Prescott' };
const LINES = {
  burial: [
    { label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
    { label: 'Embalming', amount: 945, taxable: false },
    { label: 'Other Preparation of Deceased', amount: 375, taxable: false },
    { label: 'Use of Hearse', amount: 705, taxable: false },
    { label: 'Casket: Lyra Brown (#269152)', amount: 1540, taxable: true },
    { label: 'Certified Death Certificates (×2)', amount: 50, taxable: false },
  ],
  cremation: [
    { label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
    { label: 'Other Preparation of Deceased', amount: 375, taxable: false },
    { label: 'Cremation & Processing', amount: 385, taxable: false },
    { label: 'Transfer of Deceased to Funeral Home', amount: 715, taxable: false },
    { label: 'Urn: Nantucket Linen Portrait Urn (#282769)', amount: 375, taxable: true },
    { label: 'Flowers: Greatest Love Casket Spray', amount: 500, taxable: true },
    { label: 'King County – Medical Examiner Review', amount: 100, taxable: false },
    { label: 'Viewing & Funeral Plan (Cremation) Discount', amount: -585, isDiscount: true },
  ],
};

async function generate(page, mode) {
  await page.evaluate(({ fx, lines, cremation }) => {
    show('cp-contract', null);
    cpClearAll();
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    set('cpFirstName', fx.first); set('cpLastName', fx.last); set('cpPhone', '(206) 555-0142');
    set('cpContractDate', '2026-12-17'); set('cpContractNum', '7712045');
    set('cpDownPayment', '1200'); set('cpNumPayments', '12');
    if (cremation) {
      const r = document.querySelector('input[name="cpDisposition"][value="Cremation"]');
      if (r) r.checked = true;
    }
    const total = lines.reduce((t, l) => t + l.amount, 0) + _bwTaxOfLines(lines);
    window._cpPricing = { lines: JSON.parse(JSON.stringify(lines)), total: total };
  }, { fx: FIX, lines: LINES[mode], cremation: mode === 'cremation' });
  const dl = page.waitForEvent('download', { timeout: 60000 });
  const called = await page.evaluate(async () => {
    try { await window.generateClearPointContract(); return 'ok'; } catch (e) { return 'threw: ' + (e && e.message); }
  });
  if (called !== 'ok') throw new Error('generateClearPointContract ' + called);
  const d = await dl;
  const stream = await d.createReadStream();
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks).toString('base64');
}

const browser = await chromium.launch();
const OWN = 3;   // the ClearPoint form's own pages; the attachments follow

for (const mode of ['burial', 'cremation']) {
  console.log('\n' + (pass + fail === 0 ? '1' : '2') + '. Downloaded ClearPoint contract (' + mode + ')');
  const { ctx, page, errs } = await open(browser);
  const b64 = await generate(page, mode);
  const r = await page.evaluate(`(${AUDIT})(${JSON.stringify(b64)}, ${OWN})`);

  ok(mode + ': the contract generated and has fields', r.fields > 0, r.fields);
  // contract 3 + ClearPoint ACH 1, plus the 3-page cremation authorization on a cremation
  ok(mode + ': page count is ' + (mode === 'cremation' ? 7 : 4),
    r.pages === (mode === 'cremation' ? 7 : 4), r.pages);

  // ── Kept: the ClearPoint form's own math ──
  ok(mode + ': the AcroForm /CO keeps fill_60, FP, CATotal, FPTotal and Amount Trusted',
    Array.isArray(r.coNames) && CO_KEPT.every(n => r.coNames.indexOf(n) >= 0), r.coNames);
  ok(mode + ': every money field keeps its AFNumber_Format (/F) script',
    MONEY.every(n => r.aa[n] && /AFNumber_Format/.test(r.aa[n].F || '')), MONEY.filter(n => !(r.aa[n] && /AFNumber_Format/.test(r.aa[n].F || ''))));
  ok(mode + ': the five totals keep their calculate (/C) actions',
    CO_KEPT.every(n => r.aa[n] && /AFSimple_Calculate/.test(r.aa[n].C || '')), CO_KEPT.filter(n => !(r.aa[n] && r.aa[n].C)));
  ok(mode + ': Amount Trusted is still 90% of FPTotal', /PRD.*90%.*FPTotal/.test((r.aa['Amount Trusted'] || {}).C || ''), r.aa['Amount Trusted']);

  // ── Removed: Tax's own calculation, the attached pages' scripts, document JS ──
  ok(mode + ': Tax is NOT in the /CO calculation order', Array.isArray(r.coNames) && r.coNames.indexOf('Tax') < 0, r.coNames);
  ok(mode + ': Tax has no calculate (/C) action', !(r.aa.Tax && 'C' in r.aa.Tax), r.aa.Tax);
  ok(mode + ': Tax keeps its number format, so a typed tax still reads as a number', /AFNumber_Format/.test((r.aa.Tax || {}).F || ''), r.aa.Tax);
  ok(mode + ': the attached pages have widgets (so the next check can see them)', r.attachedWidgets > 0, r.attachedWidgets);
  ok(mode + ': ZERO annotations on the attached pages carry an /AA action dictionary', r.aaAttached === 0, r.aaAttached);
  ok(mode + ': no document-level /Names /JavaScript', r.hasDocJS === false);
  ok(mode + ': no JavaScript /OpenAction', r.hasJsOpenAction === false);

  // ── Values: plain numbers stored, commas only drawn ──
  const filled = MONEY.filter(n => r.values[n]);
  ok(mode + ': the totals are filled', ['fill_60', 'FP', 'FPTotal', 'Amount Trusted', 'DP', 'FPBal'].every(n => r.values[n]), filled);
  const bad = filled.filter(n => /[,$]/.test(r.values[n]));
  ok(mode + ': no comma or $ in any of the 38 money fields', bad.length === 0, bad.map(n => n + '=' + r.values[n]));
  ok(mode + ': every filled money value parses as a plain number',
    filled.every(n => /^-?\d+\.\d{2}$/.test(r.values[n])), filled.filter(n => !/^-?\d+\.\d{2}$/.test(r.values[n])).map(n => n + '=' + r.values[n]));
  const big = filled.filter(n => Math.abs(parseFloat(r.values[n])) >= 1000);
  ok(mode + ': amounts of $1,000+ still DRAW with the comma (appearance unchanged)',
    big.length > 0 && big.every(n => /\d,\d{3}\.\d{2}/.test(r.ap[n] || '')), big.map(n => n + ': ' + r.ap[n]));
  const v = n => parseFloat(r.values[n] || '0');
  ok(mode + ': FPTotal = FP + CATotal, and Amount Trusted = 90% of it (what Acrobat recalculates)',
    Math.abs(v('FP') + v('CATotal') - v('FPTotal')) < 0.005 && Math.abs(Math.round(v('FPTotal') * 90) / 100 - v('Amount Trusted')) < 0.005,
    { FP: r.values.FP, CATotal: r.values.CATotal, FPTotal: r.values.FPTotal, AT: r.values['Amount Trusted'] });
  ok(mode + ': Other Preparation of Deceased is on Additional Staff Services, not a Specify line',
    r.values['Additional Staff Services'] === '375.00' && !/prep/i.test((r.values['Specify 1'] || '') + (r.values['Specify 2'] || '')),
    { addl: r.values['Additional Staff Services'], s1: r.values['Specify 1'], s2: r.values['Specify 2'] });

  // Not a flatten in disguise, and the fill survives.
  ok(mode + ': the form is still editable (fields survive)', r.fields >= 100, r.fields);
  ok(mode + ': filled values survive — LAST NAME is the fixture surname',
    r.values['LAST NAME'] === FIX.last, r.values['LAST NAME']);
  // The five fields Acrobat named in the old warnings must still be present and addressable.
  const WARNED = ['FPTotal', 'Amount Trusted', 'fill_60', 'Tax', 'FP'];
  ok(mode + ': the five warned-about money fields still exist on the form',
    WARNED.every(n => r.names.indexOf(n) >= 0), WARNED.filter(n => r.names.indexOf(n) < 0));
  ok(mode + ': no page errors while generating', errs.length === 0, errs.slice(0, 3));
  await ctx.close();
}

// ── 3. Negative control: the TEMPLATE as fetched ─────────────────────────────────────
// If this fails, either the template on disk was edited (out of scope for this change) or
// the audit above cannot actually see /AA and /CO — in which case its results prove nothing.
console.log('\n3. Negative control — the CP_PDF_B64 template as fetched');
{
  const { ctx, page } = await open(browser);
  const t = await page.evaluate(`(async function(){
    var bytes = await bwTemplate('CP_PDF_B64');
    var b64 = '', chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) b64 += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return (${AUDIT})(btoa(b64), ${OWN});
  })()`);
  ok('the template DOES carry /AA on its fields (so the check can detect it)',
    Object.keys(t.aa).length > 0, Object.keys(t.aa).length);
  ok('the template DOES carry an AcroForm /CO with Tax in it (so its removal means something)',
    Array.isArray(t.coNames) && t.coNames.indexOf('Tax') >= 0, t.coNames);
  ok('the template\'s Tax DOES carry its own calculate (/C) action', !!(t.aa.Tax && t.aa.Tax.C), t.aa.Tax);
  const tplMoney = Object.keys(t.aa).filter(n => /AFNumber_Format/.test(t.aa[n].F || '')).sort();
  ok('the 38-field money list is exactly the template\'s AFNumber fields',
    JSON.stringify(tplMoney) === JSON.stringify(MONEY.slice().sort()),
    { missing: tplMoney.filter(n => MONEY.indexOf(n) < 0), extra: MONEY.filter(n => tplMoney.indexOf(n) < 0) });
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
