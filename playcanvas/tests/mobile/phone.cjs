// A phone, emulated: Chromium with a phone's screen, pixel density and touch input, its fingers real touch events (sent through
// the browser's own input pipe, so pointer events, cancels and several fingers at once arrive as they do on glass). BROWSER
// EMULATION, not a phone: it says nothing about a real device's speed, heat, Safari, or how a hand finds it.
// The page's frame loop stands aside and the test runs the clock (kit.cjs does the same), unless `live` is asked for.
const fs = require('fs'), path = require('path');
const { launch } = require('../browser.cjs');
const route = require('../serve-route.cjs');
const ROOT = route.ROOT, KEY = 'wards-of-millbrook-save-v1', SKEY = 'wards-of-millbrook-settings';
const FIX = { free: JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/charter-post-v5.json'), 'utf8')).free, ...JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/lowglass-fixtures.json'), 'utf8')) };
const SIZES = [[360, 640], [375, 667], [390, 844], [412, 915], [430, 932], [768, 1024], [820, 1180]];
const ALL = SIZES.flatMap(([w, h]) => [[h, w], [w, h]]);
const notch = (w, h) => Math.max(w, h) < 800 || Math.min(w, h) > 600 ? null : w > h ? { left: 47, right: 47, top: 0, bottom: 21 } : { left: 0, right: 0, top: 47, bottom: 34 };

async function phone(b, { size = [844, 390], dpr = 2, save = FIX.free, settings = null, seed = 910, live = false, start = true, safe = undefined, url = route.URL, ctxOpts = {}, watch = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', ...ctxOpts });
  await route.serve(ctx, route.envOverrides(), 'ask'); const p = await ctx.newPage(), errs = [], warns = []; p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') warns.push(m.text().slice(0, 200)); });
  await p.addInitScript(([sd, save, set, key, skey]) => {
    let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { if (!sessionStorage.getItem('pt-loaded')) { if (save) localStorage.setItem(key, save); if (set) localStorage.setItem(skey, set); sessionStorage.setItem('pt-loaded', '1'); } } catch { }
  }, [seed, save ? JSON.stringify(save) : null, settings ? JSON.stringify({ touchFull: false, ...settings }) : JSON.stringify({ touchFull: false }), KEY, SKEY]);
  if (watch) await p.addInitScript(() => { window.__watchMerge = true; });
  const cdp = await ctx.newCDPSession(p); const s = safe === undefined ? notch(...size) : safe; let insets = !!s;
  if (s) try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: s }); } catch { insets = false; }
  await p.goto(url); await p.waitForFunction(() => window.__game && window.__game.S && document.querySelector('#go'), null, { timeout: 120000 });
  const ev = (f, a) => p.evaluate(f, a), on = new Map(), pts = () => [...on].map(([id, q]) => ({ id, x: q[0], y: q[1], radiusX: 8, radiusY: 8, force: 1 }));
  const K = { p, ctx, cdp, errs, warns, insets, ev,
    /** fingers */
    down: async (id, x, y) => { on.set(id, [x, y]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts() }); },
    move: async (id, x, y) => { on.set(id, [x, y]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts() }); },
    /** one finger lifts (the event names the one that goes; the others stay down) */
    up: async id => { const q = on.get(id); on.delete(id); if (q) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: on.size ? [{ id, x: q[0], y: q[1] }] : [] }); },
    cancel: async () => { on.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await p.waitForTimeout(60); },   // the browser answers before the page has had the event
    tap: async (x, y, n = 2) => { await K.down(9, x, y); await K.ticks(n); await K.up(9); await K.ticks(1); },
    /** the middle of a button, by its name */
    at: async id => { const r = await ev(id => { const e = document.querySelector(`#touch [data-pad="${id}"]`); if (!e || !e.offsetWidth) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id); if (!r) throw new Error('no button ' + id + ' on the screen'); return r; },
    pad: async (id, n = 2) => { await K.tap(...await K.at(id), n); },
    ticks: (n, draw = false) => live ? p.waitForTimeout(n * 34) : ev(([n, d]) => window.__frames(n, d), [n, draw]),
    shot: async f => { await K.ticks(2, true); fs.mkdirSync(path.dirname(f), { recursive: true }); await p.screenshot({ path: f }); },
    touch: () => ev(() => window.__game.touch.state), me: () => ev(() => { const g = window.__game, b = g.player; return { x: b.pos.x, z: b.pos.z, y: b.pos.y, yaw: b.yaw, pitch: b.pitch, run: b.sprinting, moving: b.moving, slot: b.slot, holstered: g.holstered(), keys: g.touch.held() }; }),
    /** FIXTURE: set the player down somewhere, looking along yaw. */
    put: (x, z, yaw = 0) => ev(([x, z, y]) => { const b = window.__game.player; b.pos.set(x, 0, z); b.vy = 0; b.yaw = y; b.pitch = 0; b.onGround = true; }, [x, z, yaw]),
    tapOn: async sel => { const r = await ev(s => { const e = [...document.querySelectorAll(s)].filter(q => q.offsetWidth).pop(); if (!e) return null; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel); if (!r) throw new Error('nothing to tap: ' + sel); await K.down(9, ...r); await p.waitForTimeout(30); await K.up(9); await p.waitForTimeout(80); },
    close: () => ctx.close(),
  };
  if (!live) await ev(() => { const g = window.__game; g.sim.setExternalClock(true); window.__ts = 0; g.sim.frameAt(0, false); window.__frames = (n, draw) => { for (let i = 0; i < n; i++) { window.__ts += 1000 / 30; g.sim.frameAt(window.__ts, draw && i === n - 1); window.__autoplay?.tick(1 / 30); } }; if (window.__autoplay) window.__autoplay.fast = true; });
  if (start) { await K.tapOn('#go'); await p.waitForTimeout(300); await K.ticks(4); }
  return K;
}
module.exports = { launch, phone, FIX, SIZES, ALL, notch, ROOT, KEY, SKEY };
