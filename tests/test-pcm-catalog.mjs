// The PCM Flat Marker Design Catalog: Designs, one design, compare, elements, photos, sizes.
// (Design Your Lettering has its own suite, test-pcm-lettering.mjs.)
//
// The checks live in scripts/verify_pcm_catalog.mjs so the same gate can be run on its own
// against a page under construction; this suite is how it reaches `npm test`. Nothing here
// writes anything, anywhere.
//
// The one check that lives here: the pages in the repo are what the builder makes from the
// data today. Without it, an edit to the data (or to a page by hand) that nobody rebuilt
// would pass or fail for the wrong reason.
import { spawnSync } from 'node:child_process';
import { BASE } from './_base.mjs';
import { run } from '../scripts/verify_pcm_catalog.mjs';

let pass = 0, fail = 0;
const ck = (cond, msg) => {
  if (cond) { pass++; console.log('  PASS  ' + msg); }
  else { fail++; console.log('  FAIL  ' + msg); }
};

const py = ['python', 'python3', 'py'].map((p) => spawnSync(p, ['scripts/build_pcm_catalog.py', '--check'], { encoding: 'utf8', timeout: 120000 }))
  .find((r) => !r.error && r.stdout.includes('designs'));
if (py) ck(py.status === 0, 'every marker page is what scripts/build_pcm_catalog.py writes today: ' + py.stdout.trim().split('\n').pop());
else console.log('  ----  no Python here, so "the pages match their builder" was not checked');

await run(ck, BASE);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
