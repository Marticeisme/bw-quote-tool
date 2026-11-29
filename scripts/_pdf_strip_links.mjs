// No clickable links in the PDFs we hand families. Martice, 2026-11-28: "our pdf guides
// should not have clickable links." Chromium turns every <a href> on a printed page into a
// /Link annotation (web pages, RCW citations, an enrollment address, in-document jumps). The
// words stay on the page exactly as printed; only the click target goes.
//
// Every PDF builder in scripts/ runs its output through this after Ghostscript, so no
// rebuild can bring a link back. The removed annotations and their actions are deleted from
// the file, not just unhooked: pdf-lib writes every object it holds, referenced or not, so an
// unhooked link would still carry its URL in the bytes.
import fs from 'fs';
import { PDFDocument, PDFName, PDFArray, PDFRef, PDFDict } from 'pdf-lib';

/** Remove every /Link annotation from a loaded pdf-lib document. Returns how many. */
export function stripLinkAnnotations(doc) {
  const ctx = doc.context;
  let removed = 0;
  for (const page of doc.getPages()) {
    const annotsRaw = page.node.get(PDFName.of('Annots'));
    if (!annotsRaw) continue;
    const annots = ctx.lookup(annotsRaw, PDFArray);
    const keep = [];
    for (let i = 0; i < annots.size(); i++) {
      const entry = annots.get(i);
      const dict = ctx.lookupMaybe(entry, PDFDict);
      if (dict && dict.get(PDFName.of('Subtype')) === PDFName.of('Link')) {
        removed++;
        const action = dict.get(PDFName.of('A'));
        if (action instanceof PDFRef) ctx.delete(action);
        if (entry instanceof PDFRef) ctx.delete(entry);
        continue;
      }
      keep.push(entry);
    }
    if (keep.length === annots.size()) continue;
    if (annotsRaw instanceof PDFRef) ctx.delete(annotsRaw);
    if (keep.length) page.node.set(PDFName.of('Annots'), ctx.obj(keep));
    else page.node.delete(PDFName.of('Annots'));
  }
  return removed;
}

/** Load a PDF file, strip its links, and write it back only if something changed. */
export async function stripLinksInFile(file, { metadata } = {}) {
  const doc = await PDFDocument.load(fs.readFileSync(file), { updateMetadata: false });
  const removed = stripLinkAnnotations(doc);
  if (metadata) metadata(doc);
  if (removed || metadata) fs.writeFileSync(file, await doc.save({ useObjectStreams: true }));
  return removed;
}
