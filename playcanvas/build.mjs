// Builds the PlayCanvas bundle: the unchanged game (src/) with three.js's WebGLRenderer swapped for PCRenderer.
//   node playcanvas/build.mjs        -> playcanvas/dist/game.js, game.js.gz, manifest.json   (OUT_DIR=… to build elsewhere)
//   RENDERER=three node playcanvas/build.mjs the same page drawn by three.js's own renderer, as the Vite build is (for tests only)
//   LOWGLASS=1 node playcanvas/build.mjs   the same with the unfinished chapter switched on (a preview, never the public build)
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const git = c => { try { return execSync(c, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; } };
// npm rewrites node_modules/.package-lock.json on install; that alone does not make a build "dirty"
const DIRTY = git(`git status --porcelain -- . ":(exclude)node_modules/.package-lock.json"`) !== '';
const COMMIT = git('git rev-parse HEAD'), GAME = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
// OUT_DIR builds somewhere else (a candidate, or while a test run is still reading dist/)
const BRIDGE = path.join(HERE, 'bridge'), OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(HERE, 'dist');
mkdirSync(OUT, { recursive: true });
// every `import 'three'` outside the bridge resolves to the shim (which re-exports three with PCRenderer as WebGLRenderer)
const plugin = { name: 'pcport', setup(b) {
  b.onResolve({ filter: /^three$/ }, a => a.importer.startsWith(BRIDGE) ? undefined : { path: path.join(BRIDGE, 'three-shim.ts') });
} };
await esbuild.build({ entryPoints: [path.join(BRIDGE, 'entry.ts')], bundle: true, format: 'iife', minify: true, target: 'es2020',
  outfile: path.join(OUT, 'game.js'), plugins: process.env.RENDERER === 'three' ? [] : [plugin], nodePaths: [path.join(ROOT, 'node_modules')], logLevel: 'warning',
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.MODE': '"production"',
    // The Weight of Rain (src/sim/lowglass): the unfinished chapter is in the build only with LOWGLASS=1
    __WARDS_LOWGLASS__: process.env.LOWGLASS === '1' ? 'true' : 'false',
    // the build's identity, readable in the page as __autoplay.build (commit and clean/dirty only: same tree, same bytes)
    __WARDS_BUILD__: JSON.stringify({ commit: COMMIT ? COMMIT.slice(0, 12) : null, dirty: DIRTY, game: GAME }) } });

const js = readFileSync(path.join(OUT, 'game.js'));
const gz = gzipSync(js, { level: 9 });
if (!gunzipSync(gz).equals(js)) throw new Error('gzip round trip failed');
writeFileSync(path.join(OUT, 'game.js.gz'), gz);
const sha = b => createHash('sha256').update(b).digest('hex');
const pkg = n => JSON.parse(readFileSync(path.join(ROOT, 'node_modules', n, 'package.json'), 'utf8')).version;
const manifest = {
  built: new Date().toISOString(), commit: COMMIT, dirty: DIRTY, ...(process.env.LOWGLASS === '1' ? { preview: 'The Weight of Rain' } : {}),
  versions: { game: GAME, three: pkg('three'), playcanvas: pkg('playcanvas'), esbuild: esbuild.version, node: process.version },
  'game.js': { bytes: js.length, sha256: sha(js) }, 'game.js.gz': { bytes: gz.length, sha256: sha(gz) },
};
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`built game.js ${js.length} B sha256 ${manifest['game.js'].sha256.slice(0, 16)}; game.js.gz ${gz.length} B sha256 ${manifest['game.js.gz'].sha256.slice(0, 16)}`);
