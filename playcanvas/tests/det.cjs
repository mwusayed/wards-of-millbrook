// Deterministic pages for bot tests (P03). Math.random is seeded before the game loads; once `virtual()` is called the
// game runs on its external clock (its requestAnimationFrame loop stands aside) and setTimeout, requestAnimationFrame
// and performance.now follow a virtual clock that the test advances; pointer lock is never taken (losing it opens the
// pause menu on the browser's own schedule). Bot key events are recorded as [sim tick, 'd'|'u', code].
// Env BUNDLE: test another game.js (e.g. a candidate built with OUT_DIR) instead of playcanvas/dist/game.js.
// In the page: __drive(cond, maxTicks) runs bot tick → game step 0.1 s → clock +100 ms until cond() holds.
const { URL, newPage } = require('./browser.cjs');

const init = sd => {
  let a = sd >>> 0;
  // restart the stream from the seed (opt-in, before a new game): the game seed then no longer depends on how many
  // cosmetic draws world building made, which changes whenever geometry changes (P09: the bakery made 646 more)
  window.__reseed = () => { a = sd >>> 0; };
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // a fresh browser profile each time, unless a test asked to keep memory across a reload (sessionStorage det-keep)
  try { if (sessionStorage.getItem('det-keep') !== '1') { localStorage.removeItem('wards-autoplay-memory'); localStorage.removeItem('wards-autoplay-memory-unreadable'); localStorage.removeItem('wards-of-millbrook-save-v1'); } } catch { }
  const RT = { st: setTimeout.bind(window), ct: clearTimeout.bind(window), now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window) };
  const V = window.__vclock = { on: false, t: 0, base: 0, q: [], id: 1e9, RT, keys: [] };
  window.setTimeout = (fn, ms, ...x) => { if (!V.on) return RT.st(fn, ms, ...x); const id = V.id++; V.q.push({ id, at: V.t + (+ms || 0), fn, x }); return id; };
  window.clearTimeout = id => { if (id >= 1e9) V.q = V.q.filter(e => e.id !== id); else RT.ct(id); };
  performance.now = () => V.on ? V.base + V.t : RT.now();
  window.requestAnimationFrame = cb => V.on ? 0 : RT.raf(cb);
  V.advance = ms => { V.t += ms; for (;;) { V.q.sort((x, y) => x.at - y.at || x.id - y.id); const e = V.q[0]; if (!e || e.at > V.t) break; V.q.shift(); if (typeof e.fn === 'function') e.fn(...e.x); } };
  const rec = ty => e => { if (V.on && !e.isTrusted) V.keys.push([window.__game?.sim?.tick ?? -1, ty, e.code]); };
  addEventListener('keydown', rec('d'), true); addEventListener('keyup', rec('u'), true);
  Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
  /** one bot tick, one game step, the clock moved on (the bot ticks only while on) */
  window.__one = () => { const g = window.__game, A = window.__autoplay; if (A.on) A.tick(0.1); g.step(0.1); V.advance(100); };
  window.__drive = (cond, maxTicks) => {
    const g = window.__game, A = window.__autoplay;
    for (let i = 0; i < maxTicks; i++) { if (A.on) A.tick(0.1); if (cond(g, A)) return { ok: true, ticks: i }; g.step(0.1); V.advance(100); }
    return { ok: false, ticks: maxTicks };
  };
};

/** A page for `seed`, with the game loaded (not started). BUNDLE=/path/game.js runs another build in the same page. */
async function detPage(browser, seed, overrides = process.env.BUNDLE ? { '/playcanvas/dist/game.js': require('path').resolve(process.env.BUNDLE) } : {}) {
  const p = await newPage(browser, { viewport: { width: 640, height: 360 } }, overrides);
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.addInitScript(init, seed);
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__autoplay && window.__game.sim, null, { timeout: 90000 });
  return { p, errs };
}
/** Switch to the virtual clock, start a standard game and let it settle for 1.5 s of game time.
 *  opts.reseed: restart the seeded stream just before the game starts, so matched seeds give the same campaign on
 *  builds whose world building draws a different number of cosmetic randoms (off by default: existing records keep
 *  their mapping from harness seed to game seed). */
const virtualStart = (p, opts = {}) => p.evaluate(async reseed => {
  const V = window.__vclock, g = window.__game;
  g.sim.setExternalClock(true); V.base = V.RT.now(); V.on = true;
  await new Promise(r => V.RT.raf(() => V.RT.raf(r)));          // frames already queued run once, then freeze
  if (reseed) window.__reseed();
  g.start('standard'); for (let i = 0; i < 15; i++) { g.step(0.1); V.advance(100); }
  return g.s.seed;
}, !!opts.reseed);
/** Run cond (a function of g, A, given as source) in the page through __drive, in slices so the page stays responsive. */
async function drive(p, cond, maxTicks, slice = 3000) {
  const src = cond.toString();
  for (let done = 0; done < maxTicks; done += slice) {
    const r = await p.evaluate(([s, n]) => window.__drive(new Function('return (' + s + ')')(), n), [src, Math.min(slice, maxTicks - done)]);
    if (r.ok) return { ok: true, ticks: done + r.ticks };
    if (!(await p.evaluate(() => window.__autoplay.on))) return { ok: false, ticks: done + r.ticks, stopped: true };
  }
  return { ok: false, ticks: maxTicks };
}
module.exports = { detPage, virtualStart, drive, init };
