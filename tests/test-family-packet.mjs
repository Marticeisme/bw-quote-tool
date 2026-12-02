// Family Packet: quote + guides/catalogs/worksheets merged into one PDF.
//
// Fake Firebase only (gstatic SDK aborted); production is never contacted. Packets are built with
// bwPacketBytes() directly, so no download prompt and no export stamping happens in this suite.
import { chromium } from 'playwright';
import fs from 'fs';
import { BASE } from './_base.mjs';

const FAKE = fs.readFileSync('tests/fake-firebase.js', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '\n        ' + JSON.stringify(x) : '')); } };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.route(/gstatic\.com\/firebasejs/, r => r.abort());
const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
await page.addInitScript(FAKE);
await page.addInitScript(`window.__fake.addAccount('martice@bwquote.local', 'pw');`);
await page.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => _fbAuth.signInWithEmailAndPassword('martice@bwquote.local', 'pw'));
await page.waitForFunction(() => window._fbQuotesReady === true, { timeout: 20000 });

console.log('\n1. Every listed file exists, and every family PDF is listed');
{
  const listed = await page.evaluate(() => BW_PACKET_GROUPS.flatMap(g => g[1]));
  const onDisk = fs.readdirSync('pdf-assets').filter(f => f.endsWith('.pdf')).map(f => f.replace(/\.pdf$/, ''));
  const missing = listed.filter(n => !onDisk.includes(n));
  ok('all ' + listed.length + ' listed guides are in pdf-assets/', missing.length === 0, missing);
  // Professional-only material stays out of a family packet on purpose.
  // 'Marker Sizes and Pricing' is a stale June sheet retired from family use (2026-10-12 audit).
  const EXCLUDED = ['Medicaid Professional Reference', 'Marker Sizes and Pricing'];
  const unlisted = onDisk.filter(n => !listed.includes(n) && !EXCLUDED.includes(n));
  ok('no family PDF in pdf-assets/ is left off the picker (add new guides to BW_PACKET_GROUPS)', unlisted.length === 0, unlisted);
  ok('the professional reference is not offered', !listed.includes('Medicaid Professional Reference'));
}

console.log('\n2. The page: quotes appear only once built');
{
  await page.evaluate(() => show('packet', document.querySelector(`.nav-item[onclick^="show('packet'"]`)));
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => ({
    disabled: [...document.querySelectorAll('#pkQuotes input')].map(i => i.disabled),
    guides: document.querySelectorAll('#pkGuides input[type=checkbox]').length,
    goDisabled: document.getElementById('pkGo').disabled,
  }));
  ok('with nothing built, all three quote boxes are disabled', r.disabled.join() === 'true,true,true', r.disabled);
  ok('the guide picker is filled', r.guides >= 40, r.guides);
  ok('Download packet is disabled until something is picked', r.goDisabled === true);
  await page.evaluate(() => {
    show('cem-quote', null);
    const g = document.getElementById('qGarden');
    g.value = [...g.options].find(o => (o.value || '').split('|').length >= 2 && parseFloat(o.value.split('|')[1]) > 0).value;
    document.getElementById('qGardenQty').value = '2';
    document.getElementById('qSettingBurial').checked = true;
    document.getElementById('cemClientName').value = 'Avery Family';
    cemUpdate();
    show('packet', null);
  });
  await page.waitForTimeout(150);
  const r2 = await page.evaluate(() => ({
    cemEnabled: !document.getElementById('pkq-cem').disabled,
    family: document.getElementById('pkFamily').value,
  }));
  ok('a built cemetery quote can be picked', r2.cemEnabled);
  ok('the family name carries over from the builder', r2.family === 'Avery Family', r2.family);
}

console.log('\n3. A packet: cover, quote, guide and two worksheets that share field names');
{
  const before = await page.evaluate(() => window.__fake.log().filter(l => ['set', 'update', 'remove'].includes(l.op)).length);
  const r = await page.evaluate(async () => {
    const picks = { quotes: ['cem'], files: ['Cremation Guide', 'Cemetery Arrangement Information', 'Cemetery Property Information'], cover: true, family: 'Avery Family' };
    const res = await bwPacketBytes(picks);
    const doc = await PDFLib.PDFDocument.load(res.bytes);
    const quoteAlone = await PDFLib.PDFDocument.load(await _fqBuildPDFBytes(bwCemQuoteModel()));
    const counts = {};
    for (const n of picks.files) counts[n] = (await PDFLib.PDFDocument.load(await (await fetch('pdf-assets/' + encodeURIComponent(n) + '.pdf')).arrayBuffer())).getPageCount();
    const fieldsIn = async n => (await PDFLib.PDFDocument.load(await (await fetch('pdf-assets/' + encodeURIComponent(n) + '.pdf')).arrayBuffer())).getForm().getFields().length;
    const fields = doc.getForm().getFields();
    const names = fields.map(f => f.getName());
    return {
      pages: doc.getPageCount(), contents: res.contents, quotePages: quoteAlone.getPageCount(), counts,
      fieldCount: fields.length,
      expectFields: (await fieldsIn('Cemetery Arrangement Information')) + (await fieldsIn('Cemetery Property Information')),
      uniqueNames: new Set(names).size, title: doc.getTitle(),
    };
  });
  const expectPages = 1 + r.quotePages + r.counts['Cremation Guide'] + r.counts['Cemetery Arrangement Information'] + r.counts['Cemetery Property Information'];
  ok('page count = cover + quote + every guide', r.pages === expectPages, { got: r.pages, expectPages });
  ok('cover lists the quote first, on page 2', r.contents[0].title === 'Cemetery Quote' && r.contents[0].page === 2, r.contents);
  ok('cover page numbers run on from each part', r.contents[1].page === 2 + r.quotePages && r.contents[2].page === r.contents[1].page + r.counts['Cremation Guide'], r.contents);
  ok('both worksheets keep every field', r.fieldCount === r.expectFields, { got: r.fieldCount, want: r.expectFields });
  ok('no two fields from different worksheets share a name', r.uniqueNames === r.fieldCount, { unique: r.uniqueNames, all: r.fieldCount });
  ok('the PDF is titled for the family', r.title === 'Avery Family - Bonney Watson Family Packet', r.title);
  ok('building a packet wrote nothing', (await page.evaluate(() => window.__fake.log().filter(l => ['set', 'update', 'remove'].includes(l.op)).length)) === before);
}

console.log('\n4. Without a cover, and guides only');
{
  const r = await page.evaluate(async () => {
    const res = await bwPacketBytes({ quotes: [], files: ['Who Decides'], cover: false, family: '' });
    return { pages: res.pages, first: res.contents[0] };
  });
  ok('no cover: the first part starts on page 1', r.first.page === 1 && r.first.title === 'Who Decides', r);
}

console.log('\n5. The quote Download PDF uses the same model as the packet');
{
  const r = await page.evaluate(() => [downloadCemQuotePDF, downloadFhQuotePDF, downloadCombQuotePDF].map(f => String(f)));
  ok('cemetery Download PDF builds through bwCemQuoteModel', /bwCemQuoteModel\(\)/.test(r[0]));
  ok('funeral home Download PDF builds through bwFhQuoteModel', /bwFhQuoteModel\(\)/.test(r[1]));
  ok('combined Download PDF builds through bwCombQuoteModel', /bwCombQuoteModel\(\)/.test(r[2]));
}

console.log('\n6. The General Price List comes with any funeral home quote, never with cemetery only');
{
  // Funeral home and combined builders filled directly (as test-family-quote-subtotal does);
  // the cemetery quote is the one section 2 built through the builder.
  await page.evaluate(() => {
    _fhLines = [{ label: 'Basic Services of Funeral Director & Staff', amount: 2425, taxable: false },
                { label: 'Transfer of Deceased to Funeral Home', amount: 715, taxable: false }];
    _fhTotal = 3140;
    _combCemLines = _cemLines.slice(); _combCemTotal = _cemTotal;
    _combFhLines = _fhLines.slice();   _combFhTotal = _fhTotal;
    show('packet', null);
  });
  await page.waitForTimeout(150);
  const GPL = '#pkGuides input[value="General Price List"]';
  const st = () => page.evaluate(g => ({
    gpl: document.querySelector(g).checked,
    quotes: [...document.querySelectorAll('#pkQuotes input:checked')].map(c => c.value),
    files: _bwPacketPicks().files,
  }), GPL);
  const set = async (key, on) => { await page[on ? 'check' : 'uncheck']('#pkq-' + key); await page.waitForTimeout(30); };

  ok('the GPL in the picker is the shipped pdf-assets file', fs.existsSync('pdf-assets/General Price List.pdf'));
  let r = await st();
  ok('all three quotes can be picked', await page.evaluate(() => ['cem', 'fh', 'comb'].every(k => !document.getElementById('pkq-' + k).disabled)));
  ok('nothing picked yet: GPL not ticked', r.gpl === false && r.quotes.length === 0, r);

  await set('cem', true); r = await st();
  ok('cemetery-only packet: GPL NOT ticked', r.gpl === false && r.quotes.join() === 'cem', r);

  await set('fh', true); r = await st();
  ok('funeral home quote ticked: GPL ticked', r.gpl === true, r);
  ok('...and the GPL goes into the packet', r.files.includes('General Price List'), r.files);

  await set('fh', false); r = await st();
  ok('back to cemetery only: the automatic GPL tick comes off', r.gpl === false && r.quotes.join() === 'cem', r);

  await set('cem', false); await set('comb', true); r = await st();
  ok('combined quote ticked: GPL ticked', r.gpl === true && r.quotes.join() === 'comb', r);

  // Staff can untick it, and their choice holds through a re-render and another FH pick.
  await page.uncheck(GPL); await page.waitForTimeout(30);
  await page.evaluate(() => { show('cem-quote', null); show('packet', null); });
  await page.waitForTimeout(150);
  await set('fh', true); r = await st();
  ok('staff untick sticks (re-render, then FH also ticked)', r.gpl === false && r.quotes.join() === 'fh,comb', r);
  ok('...and the GPL stays out of the packet', !r.files.includes('General Price List'), r.files);

  // Staff ticking it themselves for a cemetery-only packet is also left alone.
  await set('fh', false); await set('comb', false);
  await page.check(GPL); await page.waitForTimeout(30);
  await set('cem', true); await set('fh', true); await set('fh', false); r = await st();
  ok('a GPL staff ticked by hand is not unticked automatically', r.gpl === true, r);
  await page.uncheck(GPL);
}

ok('no page errors', errs.length === 0, errs);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
