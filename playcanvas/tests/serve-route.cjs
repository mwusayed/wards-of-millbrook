// Serves the repo to a Playwright page or context through request routing, with no network listener.
//   http://wards.test/...  → files under the repo root (PlayCanvas build: /playcanvas/local/index.html)
//   http://orig.test/...   → the original Vite build (dist/), for the save-compatibility fixture
// `overrides` maps a URL path to another file on disk (used to run an older bundle under the same page).
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const ORIGINS = { 'wards.test': ROOT, 'orig.test': path.join(ROOT, 'dist') };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.cjs': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain' };

/** What Auto Play may decide for itself. Since 0.11.0 it stops and leaves the ward-stones and Fenn's lure to the player ('ask'). The older
 *  bots play whole stories with nobody there, so they are given the option the player can also turn on: 'story'. It is the ordinary saved
 *  option, set before the page opens; a page that has its own keeps it. */
async function serve(target, overrides = {}, choices = 'story') {
  if (choices === 'story') await target.addInitScript(() => { try { const k = 'wards-autoplay-options'; if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ choices: 'story' })); } catch { /* no storage: the game's own default */ } });
  for (const [host, root] of Object.entries(ORIGINS)) {
    await target.route(`http://${host}/**`, async r => {
      const u = new URL(r.request().url()), p = decodeURIComponent(u.pathname);
      let file = host === 'wards.test' && overrides[p] ? path.resolve(overrides[p]) : path.resolve(root, '.' + p);
      if (!(host === 'wards.test' && overrides[p]) && file !== root && !file.startsWith(root + path.sep)) return r.fulfill({ status: 403, body: 'outside the served folder' });
      try {
        if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        return r.fulfill({ status: 200, body: fs.readFileSync(file), contentType: TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      } catch { return r.fulfill({ status: 404, body: 'not found' }); }
    });
  }
}
/** BUNDLE=/path/game.js in the environment: serve that file as /playcanvas/dist/game.js (a candidate build).
 *  ENGINE=/path/playcanvas.js: draw with that engine instead of the pinned one (PlayCanvas publishes with its own choice of version). */
const envOverrides = () => ({ ...(process.env.BUNDLE ? { '/playcanvas/dist/game.js': path.resolve(process.env.BUNDLE) } : {}), ...(process.env.ENGINE ? { '/node_modules/playcanvas/build/playcanvas.js': path.resolve(process.env.ENGINE) } : {}) });
/** Wrap a Playwright module so every page and context it opens is served this way (for the game's own suites). */
function wrap(pw) {
  const launch = pw.chromium.launch.bind(pw.chromium);
  const chromium = Object.create(pw.chromium);
  chromium.launch = async (...a) => {
    const b = await launch(...a), np = b.newPage.bind(b), nc = b.newContext.bind(b);
    // SUITE_SEED (set by run-suites.cjs): each page draws Math.random from a fixed sequence, so a run repeats (the suites'
    // assertions are untouched; e.g. smoke7's pistoleer, whose aim spread is random, hits or misses the same way each run)
    const seeded = async t => { if (process.env.SUITE_SEED) await t.addInitScript(seed => { let a = seed >>> 0;
      Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, +process.env.SUITE_SEED); };
    b.newPage = async (...o) => { const p = await np(...o); await serve(p, envOverrides()); await seeded(p); return p; };
    b.newContext = async (...o) => { const c = await nc(...o); await serve(c, envOverrides()); await seeded(c); return c; };
    return b;
  };
  return { ...pw, chromium };
}
module.exports = { serve, wrap, envOverrides, ROOT, URL: 'http://wards.test/playcanvas/local/index.html', ORIG_URL: 'http://orig.test/index.html' };
