// Three operator changes from 2026-09-25, held together:
//
// 1. Accounting email (3rd Party / outside-vendor memorials): the Inspection & Review fee is a
//    cemetery SERVICE and is not taxable. Only the Installation stays in Merchandise with tax.
//    On the CIRGAS, Other 1 = "3rd Party Administrative Fee", Other 2 = "3rd Party Inspection &
//    Review Fee", Installation on the merchandise Installation row. Accounting's worked example
//    (32x20 flat): services $700, merchandise $900 + $93.60 tax, total $1,693.60.
// 2. Rose Scattering Garden ECF went from $80 to $85.
// 3. A printed COMBINED quote shows each half with its own sales tax and its own total (they
//    are written on separate contracts), not one blended tax line. Page 1 stays one page.
//
// Fake Firebase only — production is never contacted, and nothing here writes.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };
const m2 = n => Math.round(n * 100) / 100;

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
await page.evaluate(() => show('cem-quote', null));

// ── 1. 3rd Party fees on the quote ───────────────────────────────────────────────
console.log('\n1. 3rd Party: inspection fee is not taxed');
const pick3p = (re) => page.evaluate((src) => {
  const s = document.getElementById('q3pSize');
  const o = [...s.options].find(o => new RegExp(src).test(o.value));
  s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true }));
  const l = _cemLines.filter(l => /^3rd Party/.test(l.label));
  return { lines: l.map(x => ({ label: x.label, amount: x.amount, taxable: !!x.taxable })),
           tax: _fqTaxOf(l), total: _cemTotal };
}, re.source);
{
  const r = await pick3p(/\|32″×20″×4″$/);
  const ins = r.lines.find(l => /Installation/.test(l.label));
  const insp = r.lines.find(l => /Inspection/.test(l.label));
  const adm = r.lines.find(l => /Admin/.test(l.label));
  ok('installation $900 stays taxable', ins && ins.amount === 900 && ins.taxable, ins);
  ok('inspection $450 is NOT taxable', insp && insp.amount === 450 && !insp.taxable, insp);
  ok('admin $250 is not taxable', adm && adm.amount === 250 && !adm.taxable, adm);
  ok('tax on the 3rd-party lines is $93.60 (900 x 10.4%), as Accounting shows', m2(r.tax) === 93.6, r.tax);
  ok('quote total is $1,693.60, matching Accounting\'s CIRGAS', m2(r.total) === 1693.6, r.total);
}

// ── 2. The same lines on a real generated CIRGAS ──────────────────────────────────
console.log('\n2. CIRGAS: services Other 1/2, installation in merchandise');
const cirgas = (re) => page.evaluate(async (src) => {
  const s = document.getElementById('q3pSize');
  const o = [...s.options].find(o => new RegExp(src).test(o.value));
  s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true }));
  const lines = _cemLines.map(l => Object.assign({}, l));
  const bytes = await _fillCirgasXlsx({ lines: lines, contractType: 'original' });
  const zip = await JSZip.loadAsync(bytes);
  const map = await _xlsxSheetPathMap(zip);
  const path = map['Cemetery Contract'];
  const xml = await zip.file(path).async('string');
  const cell = (c) => {
    const m = xml.match(new RegExp('<c r="' + c + '"[^>]*?(?:/>|>([\\s\\S]*?)</c>)'));
    if (!m || !m[1]) return null;
    const t = m[1].match(/<t[^>]*>([\s\S]*?)<\/t>/); if (t) return t[1].replace(/&amp;/g, '&');
    const v = m[1].match(/<v>([\s\S]*?)<\/v>/); return v ? v[1] : null;
  };
  const out = {};
  ['C27','I27','C28','I28','I39','I40','I41','I45','I46'].forEach(c => out[c] = cell(c));
  return out;
}, re.source);
{
  const r = await cirgas(/\|32″×20″×4″$/);
  ok('Other 1 reads "3rd Party Administrative Fee"', r.C27 === '3rd Party Administrative Fee', r);
  ok('Other 1 amount is 250', r.I27 === '250', r.I27);
  ok('Other 2 reads "3rd Party Inspection & Review Fee"', r.C28 === '3rd Party Inspection & Review Fee', r.C28);
  ok('Other 2 amount is 450', r.I28 === '450', r.I28);
  ok('Installation row (merchandise) is 900', r.I41 === '900', r.I41);
  ok('nothing lands on Memorial / Memorial Base / Other merch', ['I39','I40','I45','I46'].every(c => r[c] === 'N/A'), r);
}
{
  // An upright's size text carries "Base 26″×12″×6″" — it used to route all three fees onto
  // the Memorial Base row.
  const r = await cirgas(/Upright: 18″×6″×24″/);
  ok('upright: Other 1 admin 250 / Other 2 inspection 800', r.I27 === '250' && r.I28 === '800' && /Inspection/.test(r.C28), r);
  ok('upright: installation 1600 on the Installation row', r.I41 === '1600', r.I41);
  ok('upright: Memorial Base row stays N/A', r.I40 === 'N/A', r.I40);
}
await page.evaluate(() => { const s = document.getElementById('q3pSize'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); });

// ── 2b. Half ledger 28x34 + one inspection per order (12/02) ─────────────────────
// Price list EFF. 11.5.26 rows 224-227 / 11.11.26 + 3rd Party Memorial SOP 11.11.26:
// half ledger 28x34 (granite flat marker only) is install $900 / inspection $450 / admin $250.
// Installation on EACH piece; ONE inspection per order = 50% of the highest installation;
// ONE admin per order.
console.log('\n2b. Half ledger 28x34 at $900; one inspection + one admin per order');
const set3p = (o) => page.evaluate((o) => {
  const pick = (id, src) => { const s = document.getElementById(id);
    const opt = src ? [...s.options].find(x => new RegExp(src).test(x.value)) : null;
    s.value = opt ? opt.value : ''; };
  pick('q3pSize', o.a); pick('q3pSize2', o.b);
  document.getElementById('q3pVaseBlock').checked = !!o.vb;
  document.getElementById('q3pVaseBlockQty').value = String(o.vbq || 1);
  cem3pUpdate();
  const l = _cemLines.filter(l => /^3rd Party/.test(l.label));
  return { lines: l.map(x => ({ label: x.label, amount: x.amount, taxable: !!x.taxable })),
           tax: _fqTaxOf(l), total: _cemTotal,
           disp: { install: document.getElementById('disp_3p_install').textContent,
                   inspect: document.getElementById('disp_3p_inspect').textContent,
                   total: document.getElementById('disp_3p_total').textContent } };
}, o);
const sum = (ls, re) => ls.filter(l => re.test(l.label)).reduce((s, l) => s + l.amount, 0);
const count = (ls, re) => ls.filter(l => re.test(l.label)).length;
{
  const opts = await page.evaluate(() => ['q3pSize', 'q3pSize2'].map(id => {
    const s = document.getElementById(id);
    return [...s.options].filter(o => /28″×34/.test(o.value + o.textContent))
      .map(o => ({ v: o.value, t: o.textContent, g: o.parentNode.label || '' }));
  }));
  opts.forEach((list, i) => {
    const id = i ? 'q3pSize2' : 'q3pSize';
    ok(id + ': exactly one 28x34 option, priced 900|450|250', list.length === 1 && /^900\|450\|250\|/.test(list[0].v), list);
    ok(id + ': it is labelled as the half ledger, granite flat marker only', list[0] && /Half Ledger/.test(list[0].t) && /granite flat marker only/.test(list[0].t), list[0]);
    ok(id + ': it sits in the $900 group', list[0] && /\$900 install/.test(list[0].g) && /Half Ledger 28×34/.test(list[0].g), list[0] && list[0].g);
  });
  const groups = await page.evaluate(() => [...document.querySelectorAll('#q3pSize optgroup')].map(g => g.label));
  ok('$1,600 group names uprights and larger than 32x20', groups.some(g => /\$1,600/.test(g) && /Uprights/.test(g) && /larger than 32×20/.test(g)), groups);
}
{
  const r = await set3p({ a: 'Half Ledger 28″×34″' });
  const ins = r.lines.find(l => /Installation/.test(l.label));
  const insp = r.lines.find(l => /Inspection/.test(l.label));
  const adm = r.lines.find(l => /Admin/.test(l.label));
  ok('28x34 alone: installation $900, taxed', ins && ins.amount === 900 && ins.taxable, r.lines);
  ok('28x34 alone: inspection $450, not taxed', insp && insp.amount === 450 && !insp.taxable, insp);
  ok('28x34 alone: admin $250, not taxed', adm && adm.amount === 250 && !adm.taxable, adm);
  ok('28x34 alone: line labels name the half ledger', r.lines.length === 3 && r.lines.every(l => /^3rd Party — Half Ledger 28″×34″×4″ — /.test(l.label)), r.lines.map(l => l.label));
  ok('28x34 alone: tax $93.60, total $1,693.60', m2(r.tax) === 93.6 && m2(r.total) === 1693.6, [r.tax, r.total]);
}
{
  const r = await set3p({ a: 'Half Ledger 28″×34″', vb: true });
  ok('28x34 + vase block: installs 900 + 350, both taxed', sum(r.lines, /Installation/) === 1250 && r.lines.filter(l => /Installation/.test(l.label)).every(l => l.taxable), r.lines);
  ok('28x34 + vase block: ONE inspection line, $450 (50% of the highest install)', count(r.lines, /Inspection/) === 1 && sum(r.lines, /Inspection/) === 450, r.lines);
  ok('28x34 + vase block: inspection line says one per order', r.lines.some(l => l.label === '3rd Party — Inspection/Design Review (one per order)'), r.lines.map(l => l.label));
  ok('28x34 + vase block: ONE admin line, $250', count(r.lines, /Admin/) === 1 && sum(r.lines, /Admin/) === 250, r.lines);
  ok('28x34 + vase block: total $1,950 + $130.00 tax = $2,080.00', m2(r.tax) === 130 && m2(r.total) === 2080, [r.tax, r.total]);
  ok('28x34 + vase block: panel breakdown shows inspection $450, total $1,950', /450/.test(r.disp.inspect) && /1,950/.test(r.disp.total), r.disp);
}
{
  const r = await set3p({ a: '\\|32″×20″×4″$', b: 'Upright: 18″×6″×24″' });
  ok('$900 flat + $1,600 upright: inspection is $800 (highest install), once', count(r.lines, /Inspection/) === 1 && sum(r.lines, /Inspection/) === 800, r.lines);
  ok('$900 flat + $1,600 upright: installs 2,500, one admin 250', sum(r.lines, /Installation/) === 2500 && sum(r.lines, /Admin/) === 250, r.lines);
}
{
  const r = await set3p({ vb: true });
  ok('vase block alone: 350 install / 175 inspection / 250 admin', sum(r.lines, /Installation/) === 350 && sum(r.lines, /Inspection/) === 175 && sum(r.lines, /Admin/) === 250, r.lines);
  const r2 = await set3p({ vb: true, vbq: 2 });
  ok('two vase blocks: install 700, still one $175 inspection', sum(r2.lines, /Installation/) === 700 && count(r2.lines, /Inspection/) === 1 && sum(r2.lines, /Inspection/) === 175, r2.lines);
}
{
  // The multi-piece order on a real CIRGAS: one inspection on Other 2, one admin on Other 1.
  await set3p({ a: 'Half Ledger 28″×34″', vb: true });
  const r = await page.evaluate(async () => {
    const bytes = await _fillCirgasXlsx({ lines: _cemLines.map(l => Object.assign({}, l)), contractType: 'original' });
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file((await _xlsxSheetPathMap(zip))['Cemetery Contract']).async('string');
    const cell = (c) => { const m = xml.match(new RegExp('<c r="' + c + '"[^>]*?(?:/>|>([\\s\\S]*?)</c>)'));
      if (!m || !m[1]) return null; const t = m[1].match(/<t[^>]*>([\s\S]*?)<\/t>/); if (t) return t[1].replace(/&amp;/g, '&');
      const v = m[1].match(/<v>([\s\S]*?)<\/v>/); return v ? v[1] : null; };
    const out = {}; ['C27','I27','C28','I28','I41'].forEach(c => out[c] = cell(c)); return out;
  });
  ok('CIRGAS half ledger + vase block: Other 1 admin 250, Other 2 inspection 450', r.C27 === '3rd Party Administrative Fee' && r.I27 === '250' && r.C28 === '3rd Party Inspection & Review Fee' && r.I28 === '450', r);
  ok('CIRGAS half ledger + vase block: installation row 1250', r.I41 === '1250', r.I41);
}
{
  // A quote saved before 12/02 holds the old $1,600 value. Reopening keeps the 28x34 selection
  // and reprices it at today's figure; the quoted-then banner reports the change, not a lost line.
  // Builder restore only (no save/persist is called).
  const OLD = '1600|800|250|28″×34″×4″';
  const r = await page.evaluate((OLD) => {
    _bwRestoreCemState({ fields: { q3pSize: OLD, q3pSize2: OLD, q3pVaseBlock: false } });
    cemUpdate();
    const v1 = document.getElementById('q3pSize').value, v2 = document.getElementById('q3pSize2').value;
    const retired = document.querySelectorAll('#q3pSize option.' + BW_RETIRED_OPT_CLASS + ', #q3pSize2 option.' + BW_RETIRED_OPT_CLASS).length;
    // single-piece vintage check against the lines the old tool saved
    _bwRestoreCemState({ fields: { q3pSize: OLD, q3pSize2: '', q3pVaseBlock: false } }); cemUpdate();
    const saved = [
      { label: '3rd Party — 28″×34″×4″ — Installation', amount: 1600, taxable: true },
      { label: '3rd Party — 28″×34″×4″ — Inspection/Design Review', amount: 800, taxable: false },
      { label: '3rd Party — 28″×34″×4″ — Admin Processing', amount: 250, taxable: false } ];
    const cmp = bwCompareQuoteVintage(saved, 2816.4, _cemLines, _cemTotal);
    // multi-piece order saved under the old per-piece inspection label
    _bwRestoreCemState({ fields: { q3pSize: OLD, q3pSize2: '', q3pVaseBlock: true, q3pVaseBlockQty: '1' } }); cemUpdate();
    const savedMulti = [
      { label: '3rd Party — 28″×34″×4″ — Installation', amount: 1600, taxable: true },
      { label: '3rd Party — Vase Block 12″×12″ — Installation', amount: 350, taxable: true },
      { label: '3rd Party — Inspection/Design Review (2 pieces)', amount: 975, taxable: false },
      { label: '3rd Party — Admin Processing (one per order)', amount: 250, taxable: false } ];
    const cmpMulti = bwCompareQuoteVintage(savedMulti, 0, _cemLines, _cemTotal);
    return { v1, v2, retired, missing: cmp.missing.length,
             changed: cmp.changed.map(c => [c.was, c.now]),
             missingMulti: cmpMulti.missing.map(l => l.label), changedMulti: cmpMulti.changed.map(c => [c.label, c.was, c.now]) };
  }, OLD);
  ok('old saved value restores to the half ledger option (main + second piece)', r.v1 === '900|450|250|Half Ledger 28″×34″×4″' && r.v2 === r.v1, r);
  ok('no "No longer offered" placeholder is added', r.retired === 0, r.retired);
  ok('reopened old quote: no line "could not be rebuilt"', r.missing === 0, r);
  ok('reopened old quote: install 1600→900 and inspection 800→450 reported as price changes', JSON.stringify(r.changed) === JSON.stringify([[1600, 900], [800, 450]]), r.changed);
  ok('old multi-piece quote: every line rebuilds (old "(2 pieces)" label maps to one-per-order)', r.missingMulti.length === 0, r.missingMulti);
  ok('old multi-piece quote: inspection 975→450 reported', r.changedMulti.some(c => /Inspection/.test(c[0]) && c[1] === 975 && c[2] === 450), r.changedMulti);
}
await set3p({});

// ── 3. Rose Scattering Garden ECF ─────────────────────────────────────────────────
console.log('\n3. Rose Scattering Garden ECF is $85');
{
  const r = await page.evaluate(() => {
    const g = document.getElementById('qGarden');
    const o = [...g.options].find(o => /^scatter_rose\|/.test(o.value));
    g.value = o.value; cemUpdate();   // the select's own onchange is debounced
    const ecf = _cemLines.find(l => /ECF|Endowment/i.test(l.label));
    const out = { value: o.value, ecf: ecf ? ecf.amount : null };
    g.value = ''; cemUpdate();
    return out;
  });
  ok('option carries 545 space + 85 ECF', r.value === 'scatter_rose|545|85', r.value);
  ok('the quote prices the ECF line at $85', r.ecf === 85, r);
}

// ── 4. Combined print: separate taxes and totals ──────────────────────────────────
console.log('\n4. Combined quote: each half taxed and totalled on its own');
const CEM = [
  { label: 'Companion Lawn Crypt',  amount: 6500, taxable: false },
  { label: 'Endowment Care Fund',   amount: 650,  taxable: false },
  { label: 'Granite Flush Marker',  amount: 1000, taxable: true  },
];
const FH = [
  { label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
  { label: 'Casket: Wilbert Bronze',                     amount: 3200, taxable: true  },
];
const r4 = await page.evaluate(async ([cem, fh]) => {
  _cemLines = cem; _cemTotal = renderSummary('cemSummary', _cemLines, 0, '', '');
  _fhLines  = fh;  _fhTotal  = renderSummary('fhSummary',  _fhLines,  0, '', '');
  const base = { scopeLabel:'Cemetery & Funeral Home', clientName:'Test Family', notes:'', showPayment:true };
  const cb = _fqBuildModel({ ...base, typeLabel:'Combined Family Quote',
    surfaces:[{ kind:'cem', name:'Cemetery', tagline:'WMP', lines:_cemLines, total:_cemTotal },
              { kind:'fh',  name:'Funeral Home', tagline:'S', lines:_fhLines,  total:_fhTotal }] });
  const single = _fqBuildModel({ ...base, typeLabel:'Cemetery Quote',
    surfaces:[{ kind:'cem', name:'Cemetery', tagline:'WMP', lines:_cemLines, total:_cemTotal }] });
  const doc = new DOMParser().parseFromString(_fqRenderHTML(cb), 'text/html');
  // leaf text joined with spaces: label and figure sit in adjacent spans with no gap between them
  const txt = el => [...el.querySelectorAll('*')].filter(e => !e.children.length).map(e => e.textContent).join(' ').replace(/\s+/g, ' ');
  const p1 = txt(doc.querySelector('.sheet'));
  const sdoc = new DOMParser().parseFromString(_fqRenderHTML(single), 'text/html');
  const s1 = txt(sdoc.querySelector('.sheet'));
  // what the PDF draws on page 1
  const proto = PDFLib.PDFPage.prototype, realDraw = proto.drawText, pages = [], perPage = {};
  proto.drawText = function (t) { let i = pages.indexOf(this); if (i === -1) { pages.push(this); i = pages.length - 1; } perPage[i] = (perPage[i] || '') + String(t) + ' | '; return realDraw.apply(this, arguments); };
  let pdfBytes;
  try { pdfBytes = await _fqBuildPDFBytes(cb); } finally { proto.drawText = realDraw; }
  let b = ''; const u = new Uint8Array(pdfBytes); for (let i = 0; i < u.length; i++) b += String.fromCharCode(u[i]);
  return { sf: cb.surfaces.map(s => ({ name: s.name, subtotal: s.subtotal, tax: s.tax, total: s.total })),
           grand: cb.grandTotal, combined: cb.combined, singleCombined: single.combined,
           p1, s1, pdf1: perPage[0] || '', pdfB64: btoa(b) };
}, [CEM, FH]);
fs.mkdirSync('scratch', { recursive: true });
fs.writeFileSync('scratch/combined-split-check.pdf', Buffer.from(r4.pdfB64, 'base64'));
{
  const money = n => '$' + Math.abs(m2(n)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const [c, f] = r4.sf;
  ok('model flags combined; a single-surface quote is not', r4.combined === true && r4.singleCombined === false);
  ok('each half reconciles: subtotal + own tax = own total', r4.sf.every(s => m2(s.subtotal + s.tax) === m2(s.total)), r4.sf);
  ok('cemetery tax is on the cemetery marker only ($104.00)', m2(c.tax) === 104, c);
  ok('funeral-home tax is on the casket only ($332.80)', m2(f.tax) === 332.8, f);
  ok('printed: "Cemetery total" with its own figure', r4.p1.indexOf('Cemetery total ' + money(c.total)) > -1, money(c.total));
  ok('printed: "Funeral Home total" with its own figure', r4.p1.indexOf('Funeral Home total ' + money(f.total)) > -1, money(f.total));
  ok('printed: each half shows its own sales-tax line', (r4.p1.match(/Sales tax \(10\.4% · merchandise only\)/g) || []).length === 2, r4.p1.slice(0, 400));
  ok('printed: each tax figure appears', r4.p1.indexOf(money(c.tax)) > -1 && r4.p1.indexOf(money(f.tax)) > -1);
  ok('printed: no blended tax figure', r4.p1.indexOf(money(c.tax + f.tax)) === -1, money(c.tax + f.tax));
  ok('printed: band names both halves', r4.p1.indexOf('Cemetery ' + money(c.total) + ' + Funeral Home ' + money(f.total)) > -1);
  ok('printed: separate-contracts note', /separate contracts, each with its own sales tax/.test(r4.p1));
  ok('printed: grand total still shown', r4.p1.indexOf('Total ' + money(r4.grand)) > -1, money(r4.grand));
  ok('PDF page 1 draws both totals and both taxes', [c.total, f.total, c.tax, f.tax].every(v => r4.pdf1.indexOf(money(v)) > -1), r4.pdf1.slice(0, 300));
  ok('PDF page 1 draws no blended tax figure', r4.pdf1.indexOf(money(c.tax + f.tax)) === -1);
  ok('single-surface quote keeps its old one tax line + tax note', /Sales tax \(10\.4% · merchandise only\)/.test(r4.s1) && /Tax applies to merchandise and its installation/.test(r4.s1) && !/Cemetery total/.test(r4.s1));
}

// ── 5. Page 1 stays one page, printed and PDF, on a long combined quote ──────────
console.log('\n5. A long combined quote still fits page 1');
{
  const r = await page.evaluate(async () => {
    const cem = [], fh = [];
    for (let i = 0; i < 9; i++) cem.push({ label: 'Cemetery item ' + (i + 1) + (i % 2 ? ' Marker' : ' Interment'), amount: 300 + i * 10, taxable: i % 2 === 1 });
    for (let i = 0; i < 9; i++) fh.push({ label: 'Funeral item ' + (i + 1) + (i % 2 ? ' Casket' : ' Services'), amount: 400 + i * 10, taxable: i % 2 === 1 });
    const cemT = renderSummary('cemSummary', cem, 0, '', ''), fhT = renderSummary('fhSummary', fh, 0, '', '');
    const m = _fqBuildModel({ scopeLabel:'X', clientName:'Long Family', notes:'', showPayment:false, typeLabel:'Combined Family Quote',
      surfaces:[{ kind:'cem', name:'Cemetery', tagline:'WMP', lines:cem, total:cemT },
                { kind:'fh',  name:'Funeral Home', tagline:'S', lines:fh, total:fhT }] });
    const bytes = await _fqBuildPDFBytes(m);
    const doc = await PDFLib.PDFDocument.load(bytes);
    // printed page: render into a real window and run the same fit pass Print uses
    const w = window.open('', '_blank'); w.document.open(); w.document.write(_fqRenderHTML(m)); w.document.close();
    await new Promise(res => setTimeout(res, 600));
    const css = _fqFitForPrint(w.document);
    const sheet = w.document.querySelector('.sheet');
    const out = { pdfPages: doc.getPageCount(), fitCss: css, h: sheet.offsetHeight };
    w.close();
    return out;
  });
  ok('PDF with no payment page is exactly one page', r.pdfPages === 1, r);
  ok('printed page 1 fit pass ran without error', typeof r.fitCss === 'string', r);
}

ok('no page errors', errs.length === 0, errs.slice(0, 3));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
