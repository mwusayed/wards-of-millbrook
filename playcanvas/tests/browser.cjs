// Shared browser launcher for the PlayCanvas-build harness. Override with PLAYWRIGHT_PATH / CHROME_PATH.
// Pages are served from the repo through request routing (serve-route.cjs) unless URL points at a real server.
const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const route = require('./serve-route.cjs');
const CHROME = process.env.CHROME_PATH;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
exports.launch = () => pw.chromium.launch({ ...(CHROME ? { executablePath: CHROME } : {}), args: ARGS });
exports.URL = process.env.URL || route.URL;
exports.ORIG_URL = process.env.ORIG_URL || route.ORIG_URL;
/** A page with the repo routed in; `overrides` swaps URL paths for other files (e.g. an older game.js; env BUNDLE
 *  does the same for game.js). */
exports.newPage = async (browser, opts = { viewport: { width: 960, height: 540 } }, overrides = route.envOverrides()) => {
  const p = await browser.newPage(opts); await route.serve(p, overrides); return p;
};
