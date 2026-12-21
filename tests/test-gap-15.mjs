// Gap list #15 (12/21): a second, DIFFERENT vault on the same quote gets its own setting.
// The setting follows the vault, one per vault (price list; app Guide p.36 "+ Add another vault").
// The website used the HIGHEST quantity of any one vault instead of the sum, so Monticello x1 +
// Venetian x1 billed ONE Burial Vault Setting. Fake Firebase only; nothing here saves.
import { openCem } from './_gapcem.mjs';
const { page, ok, done, near } = await openCem();

const run = (steps) => page.evaluate((steps) => {
  __G.fresh();
  steps.forEach(([re, q]) => __G.vault(new RegExp(re), q));
  const r = __G.read();
  return {
    burial: r.lines.filter((l) => /^Burial Vault Setting/.test(l.label)),
    crem: r.lines.filter((l) => /^Cremation Vault Setting/.test(l.label)),
    pB: bwSettingPrice('burial'), pC: bwSettingPrice('crem'),
  };
}, steps);

console.log('\n1. Two different burial vaults, qty 1 each = two settings');
{
  const r = await run([['^Monticello Burial Vault', 1], ['^Venetian Burial Vault', 1]]);
  ok('one Burial Vault Setting line', r.burial.length === 1, r.burial);
  ok('it bills two settings (2 x setting price)', r.burial[0] && near(r.burial[0].amount, 2 * r.pB), r);
  ok('label shows x2', r.burial[0] && /×\s*2/.test(r.burial[0].label), r.burial);
}

console.log('\n2. Monticello x2 + Venetian x1 = three settings');
{
  const r = await run([['^Monticello Burial Vault', 2], ['^Venetian Burial Vault', 1]]);
  ok('three settings', r.burial[0] && near(r.burial[0].amount, 3 * r.pB), r);
}

console.log('\n3. Two different urn vaults = two cremation settings; burial unaffected');
{
  const r = await run([['^Monticello Urn Vault', 1], ['^Venetian Urn Vault', 1]]);
  ok('two cremation settings', r.crem[0] && near(r.crem[0].amount, 2 * r.pC), r);
  ok('no burial setting', r.burial.length === 0, r.burial);
}

console.log('\n4. One vault, qty 1 = one setting (unchanged)');
{
  const r = await run([['^Monticello Burial Vault', 1]]);
  ok('one setting', r.burial[0] && near(r.burial[0].amount, r.pB) && !/×/.test(r.burial[0].label), r);
}

console.log('\n5. A list vault changed to qty 0 bills no vault and no setting for it (#13)');
{
  const r = await page.evaluate(() => {
    __G.fresh();
    __G.vault(/^Monticello Burial Vault/, 1);
    __G.vault(/^Venetian Burial Vault/, 1);
    vaultQtyChange(1, '0');
    const x = __G.read();
    return { lines: x.lines, pB: bwSettingPrice('burial') };
  });
  ok('no Venetian line', !r.lines.some((l) => /Venetian/.test(l.label)), r.lines);
  ok('one setting left', r.lines.filter((l) => /^Burial Vault Setting/.test(l.label)).reduce((a, l) => a + l.amount, 0) === r.pB, r.lines);
}

await done();
