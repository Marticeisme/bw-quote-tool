// Rebuilt RIC — 2026-11-05.
//
// Martice's RIC tab makes the rebuilt RIC (pdf-templates/embedded/RIC_REBUILT_PDF.pdf: today's wording,
// redrawn, with real boxes for city/state/zip and the signing dates). Every other FSD keeps today's
// RIC until Ray approves the switch for everyone (Martice: "rays approval is to fully replace it with
// the current ric and all fsds not me"). This suite pins both halves:
//   1. martice: the switch shows, the rebuilt form is used and filled (dates, city/state/zip, "$" on
//      money boxes, Contract No left blank, conveyance name & address, O/C and recording descriptions)
//   2. martice with the switch unticked: today's form
//   3. another FSD: the switch is hidden and today's form comes out with today's values
//   4. an interest plan on the rebuilt form: finance charge and total sale price add up
// (2026-11-05 one-off proof, scratch/ric-adopt/cmp_old_path.py: another FSD's RIC from this code was
// identical to the same RIC from the previous commit, every page and all 146 boxes, in 3 cases.)
//
// 2026-12-05: the rebuilt template is now byte for byte the SSN fillable sent to Ray on 12/03 (letter
// size, ACH + Rules & Regs as pages 3-4 of the same form, its scripts kept live in the download). So the
// typed money boxes hold plain numbers (the form's own "$" Format script needs them; the printed
// appearance still shows "$"), the Control # is the form's 14.14 pt (18 pt at letter size), and the
// form's scripts, buttons and ACH / Rules boxes are checked here too.
//
// Drives the real UI, generates the real RIC PDF and reads the boxes out of the downloaded bytes.
// Fake Firebase only: production is never contacted, and nothing here writes.
import { chromium } from 'playwright';
import fs from 'fs';
import { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { BASE } from './_base.mjs';
const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

async function ric(browser, who, { untick = false, rate = 0 } = {}) {
  const ctx = await browser.newContext({ acceptDownloads: true });
  await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', async (d) => { errs.push('dialog: ' + d.message().slice(0, 140)); await d.accept(); });
  await page.addInitScript(FAKE);
  await page.addInitScript(`window.__fake.addAccount('${who}@bwquote.local','pw');`);
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate((w) => _fbAuth.signInWithEmailAndPassword(w + '@bwquote.local', 'pw'), who);
  await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });
  const switchShown = await page.evaluate(() => el('ricUseRebuiltRow').style.display !== 'none');
  const dl = page.waitForEvent('download', { timeout: 90000 });
  await page.evaluate(([untick, rate]) => {
    show('cem-quote', null);
    const g = el('qGarden');
    g.value = [...g.options].find((o) => (o.value || '').split('|').length >= 2 && parseFloat(o.value.split('|')[1]) > 0).value;
    el('qOCLawnSingle').checked = true; el('qRecGround').checked = true;
    cemUpdate();
    const total = _cemTotal, down = Math.round(total * 0.10 * 100) / 100, n = rate ? 72 : 60, r = rate / 100, P = total - down;
    const monthly = r ? Math.round(P * (r / 12) / (1 - Math.pow(1 + r / 12, -n)) * 100) / 100 : Math.round(P / n * 100) / 100;
    _finData = { downPct: 0.10, downAmt: down, months: n, rate: r, monthly };
    show('ric-contract', null);
    ricImportFromQuote();
    const set = (id, v) => { el(id).value = v; el(id).dispatchEvent(new Event('change')); };
    set('ricName', 'Avery Example'); set('ricStreet', '100 Example Way'); set('ricCity', 'SeaTac'); set('ricZip', '98188');
    set('ricControlNo', 'T-24680'); set('ricContractDate', '2026-11-05'); set('ricDayPhone', '2065550199');
    if (untick) el('ricUseRebuilt').checked = false;
    generateRICFromTab();
  }, [untick, rate]);
  const bytes = await (await dl).createReadStream().then((s) => new Promise((res) => { const b = []; s.on('data', (c) => b.push(c)); s.on('end', () => res(Buffer.concat(b))); }));
  await ctx.close();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const form = doc.getForm();
  const has = (n) => { try { form.getField(n); return true; } catch (e) { return false; } };
  const txt = (n) => { try { return form.getTextField(n).getText() || ''; } catch (e) { return null; } };
  const num = (n) => +String(txt(n) || '0').replace(/[$,]/g, '');
  const size = (n) => { try { const f = form.getTextField(n); const m = (f.acroField.getDefaultAppearance() || '').match(/([\d.]+)\s+Tf/);
    return { pt: m ? +m[1] : 0, h: f.acroField.getWidgets()[0].getRectangle().height }; } catch (e) { return null; } };
  const required = (n) => { try { return form.getTextField(n).isRequired(); } catch (e) { return null; } };
  const ons = (n) => { try { return form.getCheckBox(n).acroField.getWidgets().map((w) => String(w.getOnValue())); } catch (e) { return null; } };
  // the text drawn in a box's printed appearance (hex or literal Tj strings)
  const ap = (n) => { try { const st = doc.context.lookup(form.getTextField(n).acroField.getWidgets()[0].getNormalAppearance());
    const raw = st instanceof PDFRawStream ? Buffer.from(decodePDFRawStream(st).decode()).toString('latin1') : Buffer.from(st.getContents()).toString('latin1');
    return [...raw.matchAll(/<([0-9A-Fa-f]+)>\s*Tj|\((.*?)\)\s*Tj/g)].map((m) => m[1] ? Buffer.from(m[1], 'hex').toString('latin1') : m[2]).join(' ');
  } catch (e) { return null; } };
  const aa = (n, k) => { try { const d = doc.context.lookup(form.getField(n).acroField.dict.get(PDFName.of('AA'))); return !!(d && d.get(PDFName.of(k))); } catch (e) { return false; } };
  const docJs = (() => { try { return String(doc.catalog.lookup(PDFName.of('Names')).get(PDFName.of('JavaScript'))).length > 0 && /Payment Plan Minimums/.test(String(doc.context.lookup(doc.catalog.lookup(PDFName.of('Names')).get(PDFName.of('JavaScript'))))); } catch (e) { return false; } })();
  const info = { title: doc.getTitle(), producer: doc.getProducer() };
  return { switchShown, errs, has, txt, num, size, ons, required, ap, aa, docJs, info, pages: doc.getPageCount() };
}

const browser = await chromium.launch();

console.log('\n1. Martice: the rebuilt RIC, filled');
{
  const r = await ric(browser, 'martice');
  ok('the switch shows for Martice', r.switchShown);
  ok('the rebuilt form is used (it has a City box; today\'s form does not)', r.has('City') && r.has('Signed Day') && !r.has('Text3'));
  ok('6 pages: front, back, ACH, Rules, 2 consent (all one form)', r.pages === 6, r.pages);
  ok('City / State / Zip filled', r.txt('City') === 'SeaTac' && r.txt('State') === 'WA' && r.txt('Zip Code') === '98188', [r.txt('City'), r.txt('State'), r.txt('Zip Code')]);
  ok('Signed and Accepted dates filled', r.txt('Signed Day') === '5th' && r.txt('Month') === 'November' && r.txt('Signed Year') === '2026'
    && r.txt('Accepted Day') === '5th' && r.txt('Accepted Month') === 'November' && r.txt('Accepted Year') === '2026',
    ['Signed Day', 'Month', 'Signed Year', 'Accepted Day', 'Accepted Month', 'Accepted Year'].map(r.txt));
  ok('calculated money boxes carry "$" (what their own scripts write)', /^\$[\d,]+\.\d\d$/.test(r.txt('TotalCP')) && /^\$[\d,]+\.\d\d$/.test(r.txt('PaymentAmount1')), [r.txt('TotalCP'), r.txt('PaymentAmount1')]);
  ok('typed money boxes: plain-number value, "$" in the printed appearance', /^\d+\.\d\d$/.test(r.txt('NonTax1')) && /^\$[\d,]+\.\d\d$/.test(r.ap('NonTax1') || ''), [r.txt('NonTax1'), r.ap('NonTax1')]);
  ok('the form\'s own scripts stay: calculations, Format, Check Contract, Start Signing, doc script',
    r.aa('TotalCP', 'C') && r.aa('NonTax1', 'F') && r.has('CheckBtn') && r.has('StartSignBtn') && r.docJs, [r.aa('TotalCP', 'C'), r.aa('NonTax1', 'F'), r.has('CheckBtn'), r.has('StartSignBtn'), r.docJs]);
  ok('document info stays the form\'s own', r.info.title === 'Retail Installment Contract' && r.info.producer === 'Bonney Watson', r.info);
  ok('ACH page (in the form): amount, control #, holder filled', r.txt('ACH Charge Amount') === '$ ' + r.txt('PaymentAmount1').slice(1)
    && r.txt('ACH Contract or Control #') === 'T-24680' && r.txt('ACH Account Holder Name') === 'Avery Example' && r.txt('ACH Signature Date 1') === '11/05/2026',
    ['ACH Charge Amount', 'ACH Contract or Control #', 'ACH Account Holder Name', 'ACH Signature Date 1'].map(r.txt));
  ok('Rules page (in the form): purchaser, address, dates filled', r.txt('Rules Purchaser') === 'Avery Example' && r.txt('Rules Address') === '100 Example Way'
    && r.txt('Rules City') === 'SeaTac' && r.txt('Rules Zip') === '98188' && r.txt('Rules Date') === '11/05/2026' && r.txt('Rules FSD Date') === '11/05/2026',
    ['Rules Purchaser', 'Rules Address', 'Rules City', 'Rules Zip', 'Rules Date', 'Rules FSD Date'].map(r.txt));
  // Martice 11/27: "control # and contract number are different" -> Contract No stays blank;
  // "the ric control# font should be a lot bigger" -> 18 pt (the old RIC's size) in a 24 pt box
  ok('Control # filled', r.txt('Control #') === 'T-24680', r.txt('Control #'));
  ok('Contract No left blank (it is not the Control #)', r.txt('Contract No') === '', r.txt('Contract No'));
  ok('Control # prints at 18 pt in the taller box (14.14 pt in an 18.86 pt box at letter size)', r.size('Control #') && Math.abs(r.size('Control #').pt - 14.14) < 0.01 && Math.abs(r.size('Control #').h - 18.857) < 0.01, r.size('Control #'));
  ok('conveyance name and address', r.txt('Name & Address') === 'Avery Example, 100 Example Way, SeaTac, WA 98188', r.txt('Name & Address'));
  ok('O/C and recording descriptions', /Lawn Interment/.test(r.txt('Opening/Closing Description')) && r.txt('Recording Fee Description') === 'Interment',
    [r.txt('Opening/Closing Description'), r.txt('Recording Fee Description')]);
  ok('day phone formatted', r.txt('Day Telephone No') === '(206) 555-0199', r.txt('Day Telephone No'));
  // Martice 11/27: I Agree and I Decline were one box (both on-state Yes): checking one checked both
  // Martice 11/27: "dont make it required" (Acrobat drew a red required outline around the Control #)
  ok('Control # is not a required field', r.required('Control #') === false, r.required('Control #'));
  ok('consent I Agree / I Decline are separate boxes', JSON.stringify([r.ons('Insured AgreeDisagree'), r.ons('Owner AgreeDisagree')])
    === JSON.stringify([['/Agree', '/Decline'], ['/Agree', '/Decline']]), [r.ons('Insured AgreeDisagree'), r.ons('Owner AgreeDisagree')]);
  ok('no page errors', r.errs.length === 0, r.errs);
}

console.log('\n2. Martice with the switch unticked: today\'s form');
{
  const r = await ric(browser, 'martice', { untick: true });
  ok('today\'s form is used', !r.has('City') && r.has('Text3'));
  ok('no "$" written (today\'s form prints its own)', /^[\d,]+\.\d\d$/.test(r.txt('TotalCP')), r.txt('TotalCP'));
  // Martice 11/27: I Agree and I Decline were one box (both on-state Yes): checking one checked both
  // Martice 11/27: "dont make it required" (Acrobat drew a red required outline around the Control #)
  ok('Control # is not a required field', r.required('Control #') === false, r.required('Control #'));
  ok('consent I Agree / I Decline are separate boxes', JSON.stringify([r.ons('Insured AgreeDisagree'), r.ons('Owner AgreeDisagree')])
    === JSON.stringify([['/Agree', '/Decline'], ['/Agree', '/Decline']]), [r.ons('Insured AgreeDisagree'), r.ons('Owner AgreeDisagree')]);
  ok('no page errors', r.errs.length === 0, r.errs);
}

console.log('\n3. Another FSD: today\'s RIC, unchanged');
{
  const r = await ric(browser, 'randy');
  ok('the switch is hidden', !r.switchShown);
  ok('today\'s form is used', !r.has('City') && r.has('Text3'));
  // 0% plan here. The TIL finance charge reads 0.00 like (d); it was a bare "0" until 2026-12-02, when
  // the old form started printing the real finance charge on interest plans (section 5).
  ok('today\'s values: FCAmount_TIL "0.00", no "$", day phone as typed', r.txt('FCAmount_TIL') === '0.00' && !/\$/.test(r.txt('TotalCP')) && r.txt('Day Telephone No') === '2065550199',
    [r.txt('FCAmount_TIL'), r.txt('TotalCP'), r.txt('Day Telephone No')]);
  ok('no page errors', r.errs.length === 0, r.errs);
}

console.log('\n4. Martice, 10% interest plan: the disclosure box adds up');
{
  const r = await ric(browser, 'martice', { rate: 10 });
  const fc = r.num('FCAmount'), tp = r.num('TotalPayments'), up = r.num('UnpaidBalance'), cp = r.num('TotalCP'), tsp = r.num('Total Sales Price');
  ok('finance charge = total of payments - amount financed (> 0)', fc > 0 && Math.abs(fc - (tp - up)) < 0.005, { fc, tp, up });
  ok('total sale price = cash price + finance charge', Math.abs(tsp - (cp + fc)) < 0.005, { tsp, cp, fc });
  ok('the TIL copies match', r.num('FCAmount_TIL') === fc && r.num('TotalSalesPrice_TIL') === tsp);
  ok('no page errors', r.errs.length === 0, r.errs);
}

console.log('\n5. Another FSD (today\'s form), 10% interest plan: the disclosure box adds up too (2026-12-02)');
{
  const r = await ric(browser, 'randy', { rate: 10 });
  ok('today\'s form is used', !r.has('City') && r.has('Text3'));
  const fc = r.num('FCAmount'), tp = r.num('TotalPayments'), up = r.num('UnpaidBalance'), cp = r.num('TotalCP'), tsp = r.num('Total Sales Price');
  ok('finance charge = total of payments - amount financed (> 0)', fc > 0 && Math.abs(fc - (tp - up)) < 0.005, { fc, tp, up });
  ok('total sale price = cash price + finance charge', Math.abs(tsp - (cp + fc)) < 0.005, { tsp, cp, fc });
  ok('the TIL copies match', r.num('FCAmount_TIL') === fc && r.num('TotalSalesPrice_TIL') === tsp, [r.txt('FCAmount_TIL'), r.txt('TotalSalesPrice_TIL')]);
  ok('no page errors', r.errs.length === 0, r.errs);
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
