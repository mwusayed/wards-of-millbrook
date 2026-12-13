// Runs the game's own browser suites (scripts/smoke.cjs … smoke7.cjs) against the PlayCanvas build.
//   node playcanvas/tests/run-suites.cjs [smoke smoke2 …]
// The suites are copied to a temp folder with two mechanical changes only: Playwright is loaded from PLAYWRIGHT_PATH
// (if set) and wrapped so pages are served from the repo by request routing, and Chrome uses software GL (plus
// CHROME_PATH if set). Assertions are untouched. Math.random is seeded (SUITE_SEED, default 20261213) so runs repeat.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { URL } = require('./browser.cjs');
const SCRIPTS = path.join(__dirname, '..', '..', 'scripts');
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['smoke', 'smoke2', 'smoke3', 'smoke4', 'smoke5', 'smoke6', 'smoke7'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wards-suites-'));
const pw = process.env.PLAYWRIGHT_PATH ? JSON.stringify(process.env.PLAYWRIGHT_PATH) : "'playwright'";
const chrome = process.env.CHROME_PATH ? `executablePath: ${JSON.stringify(process.env.CHROME_PATH)}, ` : '';
let total = { pass: 0, fail: 0 }, bad = [];
for (const n of names) {
  let src = fs.readFileSync(path.join(SCRIPTS, n + '.cjs'), 'utf8');
  src = src.replace("require('playwright')", `require(${JSON.stringify(path.join(__dirname, 'serve-route.cjs'))}).wrap(require(${pw}))`).replace('chromium.launch({ args: [', `chromium.launch({ ${chrome}args: ['--use-angle=swiftshader', `);
  const f = path.join(tmp, n + '.cjs'); fs.writeFileSync(f, src);
  const r = spawnSync('node', [f, URL], { cwd: tmp, encoding: 'utf8', timeout: 15 * 60000, env: { ...process.env, SUITE_SEED: process.env.SUITE_SEED ?? '20261213' } });
  const out = (r.stdout || '') + (r.stderr || ''), m = out.match(/(\d+) passed, (\d+) failed/);
  if (m) { total.pass += +m[1]; total.fail += +m[2]; }
  const ok = r.status === 0 && m && +m[2] === 0;
  if (!ok) bad.push(n);
  console.log(`${n}: ${m ? `${m[1]} passed, ${m[2]} failed` : 'NO RESULT LINE'} (exit ${r.status})`);
  if (!ok) console.log(out.split('\n').filter(l => /FAIL|Error|error/.test(l)).slice(0, 10).join('\n'));
}
console.log(`TOTAL ${total.pass} passed, ${total.fail} failed${bad.length ? '; problems in ' + bad.join(', ') : ''}`);
process.exit(bad.length ? 1 : 0);
