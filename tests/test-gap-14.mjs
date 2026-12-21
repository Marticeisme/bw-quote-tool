// Gap list #14 (12/21): the Wilbert Bronze Burial Vault already includes its Wilbert Way set-up
// (price list; app Guide p.36 warns when both are on). Picking both billed the set-up twice.
// Now a burial-vault set-up is not charged while every burial vault on the quote is a Wilbert
// Bronze, with a staff note; beside another burial vault it is charged and the note asks to check.
// Urn-vault set-ups are always charged. The note never prints on the family quote.
// Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near, printText } = await openCem();

const build = (vaults, ww) => page.evaluate(({ vaults, ww }) => {
  __G.fresh();
  vaults.forEach((v) => __G.vault(new RegExp(v), 1));
  const s = document.getElementById('qWWSetup');
  s.selectedIndex = [...s.options].findIndex((o) => o.text.indexOf(ww) === 0);
  const r = __G.read();
  r.ww = r.lines.filter((l) => /^Wilbert Way Set-Up/.test(l.label));
  const n = document.getElementById('qWWNote');
  r.note = n && n.style.display !== 'none' ? n.textContent : '';
  return r;
}, { vaults, ww });

console.log('\n1. Wilbert Bronze + burial-vault Wilbert Way set-up: set-up not charged');
{
  const r = await build(['^Wilbert Bronze Burial Vault'], 'Burial Vault – Mon');
  ok('no Wilbert Way Set-Up line', r.ww.length === 0, r.ww);
  ok('vault still charged', r.lines.some((l) => /^Wilbert Bronze Burial Vault/.test(l.label) && l.amount === 29815), r.lines);
  ok('staff note says it is included', /already includes/i.test(r.note), r.note);
  const t = await printText();
  ok('family print: no Wilbert Way line, no staff note', !/Wilbert Way/i.test(t) && !/not charged|already includes/i.test(t), t.slice(0, 300));
}

console.log('\n2. Without a Wilbert Bronze the set-up is charged (unchanged)');
{
  const r = await build(['^Venetian Burial Vault'], 'Burial Vault – Sat');
  ok('set-up charged $2,095', r.ww.length === 1 && near(r.ww[0].amount, 2095), r.ww);
  ok('no note', r.note === '', r.note);
}

console.log('\n3. Wilbert Bronze + another burial vault: charged, staff note asks to check');
{
  const r = await build(['^Wilbert Bronze Burial Vault', '^Venetian Burial Vault'], 'Burial Vault – Mon');
  ok('set-up charged $1,045', r.ww.length === 1 && near(r.ww[0].amount, 1045), r.ww);
  ok('note asks to check', /check/i.test(r.note), r.note);
}

console.log('\n4. Urn-vault set-up beside a Wilbert Bronze is charged');
{
  const r = await build(['^Wilbert Bronze Burial Vault', '^Monticello Urn Vault'], 'Urn Vault – Mon');
  ok('urn set-up charged $725', r.ww.length === 1 && near(r.ww[0].amount, 725), r.ww);
}

await done();
