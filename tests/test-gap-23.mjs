// Gap list #23 (12/21): "Donated to a nonprofit: no deed transfer fee" (Martice 12/17 ruling; app
// r94m fx94b). A switch beside the $325 Deed Transfer Fee on the cemetery quote, and one on the
// Deed Transfer tab:
//   quote: ON = the deed transfer fee is $0 and not printed (it is untaxed, so tax is unchanged);
//          kept when the quote is saved and reopened; OFF = $325 again. App cases DON 2,887.04 /
//          3,212.04 and DXD (with the Existing Plans Promotion) 2,453.98.
//   Deed Transfer tab: ON = the statement page no longer charges the $325 (every printed 325 on
//          the statement is covered and reads 0, with "Donated to a nonprofit: no transfer fee").
// Fake Firebase only; nothing here saves (reopen restores the captured state in memory).
import { openCem } from './_gapcem.mjs';
import zlib from 'zlib';
import { PDFDocument, PDFName, PDFArray } from 'pdf-lib';
const { page, ok, done, near, printText } = await openCem();

const build = (o) => page.evaluate((o) => {
  __G.fresh();
  __G.garden(/^Garden 19 – Rock of Ages/);
  document.getElementById('qSpaceOwned').checked = true;
  document.getElementById('qUrnArrange').checked = true;
  if (o.deed !== false) document.getElementById('qDeedChange').checked = true;
  const sw = document.getElementById('qDeedDonated');
  if (sw) sw.checked = !!o.donated;
  if (o.xp) __G.addDisc('promo_existing');
  const r = __G.read();
  r.swShown = !!sw && sw.offsetParent !== null;
  r.deedLines = r.lines.filter((l) => /Deed Transfer/i.test(l.label));
  return r;
}, o);

console.log('\n1. Cemetery quote switch (app DON)');
{
  const off = await build({ donated: false });
  ok('switch shown when the deed fee is ticked', off.swShown === true);
  ok('OFF: $325 charged, total $3,212.04', off.deedLines.length === 1 && near(off.total, 3212.04), { total: off.total, d: off.deedLines });
  const on = await build({ donated: true });
  ok('ON: no deed transfer line, total $2,887.04', on.deedLines.length === 0 && near(on.total, 2887.04), { total: on.total, d: on.deedLines });
  ok('ON: tax unchanged $157.04', near(on.tax, 157.04), on.tax);
  const none = await build({ deed: false });
  ok('switch hidden without the deed fee', none.swShown === false);
  const t = await (async () => { await build({ donated: true }); return printText(); })();
  ok('family quote prints no deed transfer fee', !/Deed Transfer/i.test(t), t.slice(0, 600));
}

console.log('\n2. With the Existing Plans Promotion (app DXD)');
{
  const r = await build({ donated: true, xp: true });
  ok('total $2,453.98', near(r.total, 2453.98), r.total);
}

console.log('\n3. Kept with the saved quote (in memory, nothing written)');
{
  await build({ donated: true });
  const r = await page.evaluate(() => {
    const st = captureCemState(); __G.fresh();
    _bwRestoreCemState(st); cemUpdate();
    return { on: document.getElementById('qDeedDonated').checked, total: _cemTotal };
  });
  ok('reopened: switch still on, total $2,887.04', r.on === true && near(r.total, 2887.04), r);
}

console.log('\n4. Deed Transfer tab: the statement page drops the $325');
{
  const gen = async (donated) => {
    const dl = page.waitForEvent('download', { timeout: 30000 });
    await page.evaluate(async (d) => {
      show('dt-transfer', null);
      dtClearAll();
      const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
      set('dtGrantorName', 'Wendell Ashgrove'); set('dtNewOwnerName', 'Hollow Pine Mission');
      set('dtSection', 'GOM'); set('dtLot', '112'); set('dtCounselor', 'Test Counselor');
      const sw = document.getElementById('dtDonated'); if (sw) sw.checked = d;
      dtUpdateDocs();
      await window.generateDeedTransferPDF();
    }, donated);
    const d = await dl;
    const chunks = []; for await (const c of await d.createReadStream()) chunks.push(c);
    const doc = await PDFDocument.load(Buffer.concat(chunks), { ignoreEncryption: true });
    // The statement page is the one carrying the "Purch Name Printed" field's widget.
    const pages = doc.getPages();
    const form = doc.getForm();
    let sIdx = -1;
    try {
      const w = form.getField('Purch Name Printed').acroField.getWidgets()[0];
      const pref = w.P();
      sIdx = pages.findIndex((p) => p.ref === pref);
    } catch (e) {}
    if (sIdx < 0) sIdx = pages.length - 2;   // statement, then terms
    const st = pages[sIdx];
    const streams = [];
    const push = (obj) => { const o = doc.context.lookup(obj); if (!o) return; if (o instanceof PDFArray) { for (let i = 0; i < o.size(); i++) push(o.get(i)); return; } if (o.getContents) streams.push(o); };
    push(st.node.get(PDFName.of('Contents')));
    let out = '';
    for (const s of streams) { let b = Buffer.from(s.getContents()); if (/FlateDecode/.test(String(s.dict.get(PDFName.of('Filter')) || ''))) { try { b = zlib.inflateSync(b); } catch (e) { continue; } } out += b.toString('latin1'); }
    return out;
  };
  const drawn = (c, t) => c.includes('<' + Buffer.from(t, 'latin1').toString('hex').toUpperCase() + '>');
  const switchShown = await page.evaluate(() => { show('dt-transfer', null); const e = document.getElementById('dtDonated'); return !!e && e.offsetParent !== null; });
  ok('Deed Transfer tab has the donated switch', switchShown === true);
  const off = await gen(false);
  ok('OFF: statement keeps the template $325 (no overlay)', !drawn(off, 'Donated to a nonprofit: no transfer fee'));
  const on = await gen(true);
  ok('ON: statement says "Donated to a nonprofit: no transfer fee"', drawn(on, 'Donated to a nonprofit: no transfer fee'));
  ok('ON: the totals read 0.00', drawn(on, '0.00'));
  const list = await page.evaluate(() => dtDocList().map((d) => d.name).join(' | '));
  ok('document list no longer says "$325 transfer fee"', !/\$325/.test(list) && /donated/i.test(list), list);
}

await done();
