// Builds the two fillable Vital Information PDFs from vital-worksheet.html itself, so the PDF,
// the printed page and the screen are one drawing:
//   pdf-assets/Vital Information - Loved One.pdf   1 page
//   pdf-assets/Vital Information - Myself.pdf      2 pages (page 2: wishes, papers, people)
// Each box on the page gets a form field laid exactly over it, named by its data-key; each
// pick-one row is a radio group named by the inputs' name, its options by data-key. The page's
// "Save Fillable PDF" button fills these same PDFs from the screen.
//
// Checks before writing (any failure stops the build):
//   - the page count is exactly right
//   - nothing runs into the footer, and no label is cut short
//   - no pick-one or check row wraps onto a second line by accident
//   - no em dash and no off-limits wording on the sheet
//
// Run from the repo root:  node scripts/build_vital_worksheets.mjs
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { startPrintServer, ROOT } from './_print-server.mjs';
import { record } from './_pdf_manifest.mjs';
import { stripLinkAnnotations } from './_pdf_strip_links.mjs';

const JOBS = [
  { mode: 'ln', out: 'pdf-assets/Vital Information - Loved One.pdf', pages: 1, title: 'Vital Information About My Loved One' },
  { mode: 'me', out: 'pdf-assets/Vital Information - Myself.pdf', pages: 2, title: 'Vital Information About Me' },
];
const BANNED = /\b(at[- ]need|pre[- ]?need|ClearPoint|Global Atlantic|Forethought|Inman)\b/i;

const srv = await startPrintServer();
const browser = await chromium.launch();
let failed = false;
try {
  for (const job of JOBS) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 1200 } });
    await page.goto(`${srv.base}/vital-worksheet.html`, { waitUntil: 'networkidle' });
    await page.evaluate(m => setMode(m), job.mode);
    // Placeholders print transparent but still land in the PDF as invisible text (copy/paste,
    // screen readers). The PDF gets none.
    await page.evaluate(() => document.querySelectorAll('[placeholder]').forEach(e => e.removeAttribute('placeholder')));
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);

    const check = await page.evaluate((bannedSrc) => {
      const banned = new RegExp(bannedSrc, 'i');
      const vis = e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed';
      const pages = [...document.querySelectorAll('section.page')].filter(p => getComputedStyle(p).display !== 'none');
      const problems = [];
      pages.forEach((pg, i) => {
        const foot = pg.querySelector('.foot').getBoundingClientRect().top;
        let low = 0;
        pg.querySelectorAll('.body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.height && vis(e)) low = Math.max(low, r.bottom); });
        if (low > foot - 2) problems.push(`page ${i + 1}: content runs into the footer by ${Math.round(low - foot + 2)}px`);
        pg.querySelectorAll('.lb, .ck, .sh h3, .sub').forEach(e => { if (vis(e) && e.scrollWidth > e.clientWidth + 1) problems.push(`page ${i + 1}: cut short "${e.textContent.trim()}"`); });
        pg.querySelectorAll('.cks:not(.grid2):not(.grid3)').forEach(c => {
          if (!vis(c)) return;
          const rows = new Set([...c.querySelectorAll('.ck')].map(k => Math.round(k.getBoundingClientRect().top)));
          if (rows.size > 1) problems.push(`page ${i + 1}: choices wrap: "${c.textContent.trim().slice(0, 40)}"`);
        });
        const text = pg.innerText;
        if (/[—]/.test(text)) problems.push(`page ${i + 1}: em dash`);
        const b = text.match(banned); if (b) problems.push(`page ${i + 1}: off-limits wording "${b[0]}"`);
      });
      return { pages: pages.length, problems, spare: pages.map(pg => Math.round(pg.querySelector('.foot').getBoundingClientRect().top - Math.max(...[...pg.querySelectorAll('.body *')].filter(vis).map(e => e.getBoundingClientRect().bottom)))) };
    }, BANNED.source);
    if (check.pages !== job.pages) check.problems.push(`${check.pages} sheets, expected ${job.pages}`);
    console.log(`${job.title}: ${check.pages} page(s), room left above the footer ${check.spare.join(' / ')}px`);
    check.problems.forEach(p => console.log('  PROBLEM ' + p));
    if (check.problems.length) { failed = true; await page.close(); continue; }

    // where every box sits on its sheet, in CSS px from the sheet's top-left corner
    const fields = await page.evaluate(() => {
      const out = [];
      [...document.querySelectorAll('section.page')].filter(p => getComputedStyle(p).display !== 'none').forEach((pg, i) => {
        const pr = pg.getBoundingClientRect();
        pg.querySelectorAll('input[data-key], textarea[data-key]').forEach(el => {
          if (el.offsetParent === null) return;
          const r = el.getBoundingClientRect();
          out.push({ page: i, key: el.dataset.key, kind: el.type === 'radio' ? 'radio' : el.type === 'checkbox' ? 'check' : 'text',
            group: el.name || '', multiline: el.tagName === 'TEXTAREA', x: r.left - pr.left, y: r.top - pr.top, w: r.width, h: r.height });
        });
      });
      return out;
    });

    const out = path.join(ROOT, job.out);
    await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true });
    await addFormFields(out, fields, job);
    record(job.out, ['vital-worksheet.html', 'scripts/build_vital_worksheets.mjs']);
    console.log(`  -> ${job.out} (${fields.length} fields)`);
    await page.close();
  }
} finally {
  await browser.close();
  srv.stop();
}
if (failed) { console.error('BUILD STOPPED: fix the problems above'); process.exit(1); }

async function addFormFields(pdfPath, fields, job) {
  const { PDFDocument, StandardFonts, rgb, PDFName, PDFBool, PDFString, PDFTextField } = await import('pdf-lib');
  const doc = await PDFDocument.load(fs.readFileSync(pdfPath), { updateMetadata: false });
  doc.setTitle(job.title + ' - Bonney Watson');
  doc.setAuthor('Bonney Watson');
  doc.setSubject('The details for the death certificate' + (job.mode === 'me' ? ', with my wishes and where my papers are' : ''));
  const form = doc.getForm();
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const S = 0.75;                                   // CSS px -> PDF points
  const ink = rgb(0x1c / 255, 0x2c / 255, 0x36 / 255), navy = rgb(0x46 / 255, 0x6e / 255, 0x86 / 255), white = rgb(1, 1, 1);
  const groups = new Map();
  for (const fl of fields) {
    const pg = pages[fl.page], H = pg.getSize().height;
    if (fl.kind === 'text') {
      const inset = 2;                              // typed text stays inside the drawn box
      const tf = form.createTextField(fl.key);
      if (fl.multiline) tf.enableMultiline();
      tf.addToPage(pg, { x: (fl.x + inset) * S, y: H - (fl.y + fl.h - 1) * S, width: (fl.w - inset * 2) * S, height: (fl.h - 2) * S,
        borderWidth: 0, backgroundColor: undefined, borderColor: undefined, textColor: ink, font: helv });
      // the size is set below, after the appearances are drawn (pdf-lib writes its own)
    } else if (fl.kind === 'check') {
      const cb = form.createCheckBox(fl.key);
      cb.addToPage(pg, { x: fl.x * S, y: H - (fl.y + fl.h) * S, width: fl.w * S, height: fl.h * S, borderWidth: 1, borderColor: navy, backgroundColor: white, textColor: navy });
    } else {
      let rg = groups.get(fl.group);
      if (!rg) { rg = form.createRadioGroup(fl.group); rg.enableOffToggling(); groups.set(fl.group, rg); }
      rg.addOptionToPage(fl.key, pg, { x: fl.x * S, y: H - (fl.y + fl.h) * S, width: fl.w * S, height: fl.h * S, borderWidth: 1, borderColor: navy, backgroundColor: white, textColor: navy });
    }
  }
  form.updateFieldAppearances(helv);
  // Typing into the emailed blank PDF uses each field's /DA. pdf-lib writes the size it drew
  // the empty box at (13pt one-line, 27 to 98pt in the big boxes), which clips most answers.
  // One-line boxes get size 0 (the viewer shrinks the answer to fit); multi-line boxes 10pt,
  // wrapping. The font named in /DA has to be in the form's /DR for a viewer to find it.
  const DA = multi => `/Helvetica ${multi ? 10 : 0} Tf 0.110 0.173 0.212 rg`;
  for (const f of form.getFields()) {
    if (!(f instanceof PDFTextField)) continue;
    const da = PDFString.of(DA(f.isMultiline()));
    f.acroField.dict.set(PDFName.of('DA'), da);
    f.acroField.getWidgets().forEach(w => w.dict.delete(PDFName.of('DA')));
  }
  form.acroForm.dict.set(PDFName.of('DR'), doc.context.obj({ Font: { Helvetica: helv.ref } }));
  form.acroForm.dict.set(PDFName.of('DA'), PDFString.of(DA(false)));
  form.acroForm.dict.set(PDFName.of('NeedAppearances'), PDFBool.True);
  stripLinkAnnotations(doc);                        // no clickable links in a family PDF (2026-11-28)
  doc.setProducer('Bonney Watson');
  doc.setCreator('Bonney Watson');
  fs.writeFileSync(pdfPath, await doc.save({ updateFieldAppearances: false }));
}
