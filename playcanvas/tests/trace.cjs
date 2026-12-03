// Deterministic action traces of the Story bot, for matched-seed comparison between two builds (P03).
//   node playcanvas/tests/trace.cjs [seed ...]                 run the current build (playcanvas/dist/game.js)
//   BUNDLE=/path/to/old/game.js node playcanvas/tests/trace.cjs 101   run another bundle in the same page
//   node playcanvas/tests/trace.cjs --compare a.json b.json      first divergence between two trace files
// What makes it repeatable: Math.random is seeded before the game loads; the game runs on its external clock (the
// requestAnimationFrame loop stands aside) and is stepped here; setTimeout, requestAnimationFrame and performance.now
// run on a virtual clock that advances 100 ms per bot tick; pointer lock is never taken (its loss opens the pause
// menu on the browser's schedule). Order per tick: bot tick, game step 0.1 s, clock +100 ms.
// Recorded: every bot log line (with sim tick), every bot key event, a full state hash each game hour, the outcome.
// Env: DAYS (stop after this many game days, default 90), MINUTES (wall cap, default 40), OUT (folder for JSON).
const fs = require('fs'), path = require('path');
const { launch, URL, newPage } = require('./browser.cjs');

function compare(a, b) {
  const out = { same: true, seeds: [a.seed, b.seed] };
  for (const k of ['lines', 'keys', 'hashes']) {
    const A = a[k], B = b[k], n = Math.min(A.length, B.length); let i = 0;
    while (i < n && JSON.stringify(A[i]) === JSON.stringify(B[i])) i++;
    const same = i === A.length && i === B.length;
    out[k] = same ? { same, count: A.length } : { same, index: i, a: A.slice(i, i + 3), b: B.slice(i, i + 3), counts: [A.length, B.length] };
    if (!same) out.same = false;
  }
  out.outcome = [a.outcome, b.outcome];
  return out;
}

async function run(browser, seed, bundle) {
  const p = await newPage(browser, { viewport: { width: 640, height: 360 } }, bundle ? { '/playcanvas/dist/game.js': bundle } : {});
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.addInitScript(sd => {
    let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { localStorage.removeItem('wards-autoplay-memory'); localStorage.removeItem('wards-of-millbrook-save-v1'); } catch { }
    const RT = { st: setTimeout.bind(window), ct: clearTimeout.bind(window), now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window) };
    const V = window.__vclock = { on: false, t: 0, base: 0, q: [], id: 1e9, RT, keys: [] };
    window.setTimeout = (fn, ms, ...x) => { if (!V.on) return RT.st(fn, ms, ...x); const id = V.id++; V.q.push({ id, at: V.t + (+ms || 0), fn, x }); return id; };
    window.clearTimeout = id => { if (id >= 1e9) V.q = V.q.filter(e => e.id !== id); else RT.ct(id); };
    performance.now = () => V.on ? V.base + V.t : RT.now();
    window.requestAnimationFrame = cb => V.on ? 0 : RT.raf(cb);     // frozen while virtual: the harness steps the game
    V.advance = ms => { V.t += ms; for (;;) { V.q.sort((x, y) => x.at - y.at || x.id - y.id); const e = V.q[0]; if (!e || e.at > V.t) break; V.q.shift(); if (typeof e.fn === 'function') e.fn(...e.x); } };
    const rec = ty => e => { if (V.on && !e.isTrusted) V.keys.push([window.__game?.sim?.tick ?? -1, ty, e.code]); };
    addEventListener('keydown', rec('d'), true); addEventListener('keyup', rec('u'), true);
    // pointer lock comes and goes on the browser's own schedule (and opens the pause menu when lost): never lock here
    Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
  }, seed);
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__autoplay && window.__game.sim, null, { timeout: 90000 });
  const gameSeed = await p.evaluate(async () => {
    const V = window.__vclock, g = window.__game, A = window.__autoplay;
    g.sim.setExternalClock(true); V.base = V.RT.now(); V.on = true;
    await new Promise(r => V.RT.raf(() => V.RT.raf(r)));          // let frames already queued run once and freeze
    g.start('standard'); for (let i = 0; i < 15; i++) { g.step(0.1); V.advance(100); }
    A.fast = true; A.start();
    window.__tr = { lines: [], prev: [], hashes: [] };
    return g.s.seed;
  });
  const DAYS = Number(process.env.DAYS || 90), MIN = Number(process.env.MINUTES || 40), t0 = Date.now();
  let r = null;
  while (Date.now() - t0 < MIN * 60000) {
    r = await p.evaluate(async days => {
      const V = window.__vclock, g = window.__game, A = window.__autoplay, T = window.__tr, end = V.RT.now() + 1500;
      const grab = () => {
        const cur = A.log; if (cur.length === T.prev.length && cur[cur.length - 1] === T.prev[T.prev.length - 1]) return;
        let k = 0;                                                        // how many of cur's first lines were seen before
        for (let n = Math.min(cur.length, T.prev.length); n > 0; n--) { let ok = true; for (let i = 0; i < n; i++) if (cur[i] !== T.prev[T.prev.length - n + i]) { ok = false; break; } if (ok) { k = n; break; } }
        for (let i = k; i < cur.length; i++) T.lines.push([g.sim.tick, cur[i]]);
        T.prev = cur;
      };
      while (V.RT.now() < end && A.on && g.GS.day(g.s) <= days) {
        A.tick(0.1); g.step(0.1); V.advance(100); grab();
        const hb = Math.floor(g.sim.tick / 1800); if (hb !== T.hb) { T.hb = hb; T.hashes.push([g.sim.tick, g.sim.hash(true)]); }   // every 60 s of simulation time
      }
      const s = g.s;
      return { on: A.on, day: g.GS.day(s), tick: g.sim.tick, gameover: s.gameover, wardsDone: !!s.story.wardsDone, debtCleared: !!s.story.debtCleared, collapses: s.stats.collapses, missed: s.missed, crowns: s.crowns, debt: s.debt };
    }, DAYS);
    if (!r.on || r.day > DAYS) break;
  }
  const data = await p.evaluate(() => { const V = window.__vclock, T = window.__tr; return { lines: T.lines, keys: V.keys, hashes: T.hashes, held: window.__autoplay.diag?.held ?? null }; });
  await p.close();
  const trueEnding = r.gameover === 'won' && r.wardsDone && r.debtCleared;
  return { seed, gameSeed, bundle: bundle || 'playcanvas/dist/game.js', outcome: { trueEnding, ...r }, wallMinutes: +((Date.now() - t0) / 60000).toFixed(1), pageErrors: errs, ...data };
}

(async () => {
  const argv = process.argv.slice(2);
  if (argv[0] === '--compare') { const [a, b] = argv.slice(1).map(f => JSON.parse(fs.readFileSync(f, 'utf8'))); const c = compare(a, b); console.log(JSON.stringify(c, null, 2)); process.exit(c.same ? 0 : 1); }
  const seeds = argv.map(Number).filter(Boolean); if (!seeds.length) seeds.push(101, 102, 103, 104);
  const bundle = process.env.BUNDLE ? path.resolve(process.env.BUNDLE) : '';
  const browser = await launch();
  const res = await Promise.all(seeds.map(sd => run(browser, sd, bundle)));
  await browser.close();
  for (const x of res) {
    console.log(`seed ${x.seed} (game seed ${x.gameSeed}): ${x.outcome.trueEnding ? 'TRUE ENDING' : 'stopped'} day ${x.outcome.day}, tick ${x.outcome.tick}, collapses ${x.outcome.collapses}, missed ${x.outcome.missed}, lines ${x.lines.length}, key events ${x.keys.length}, hashes ${x.hashes.length}, page errors ${x.pageErrors.length}, ${x.wallMinutes} min`);
    if (process.env.OUT) { fs.mkdirSync(process.env.OUT, { recursive: true }); fs.writeFileSync(path.join(process.env.OUT, `trace-${x.seed}.json`), JSON.stringify(x)); }
  }
})();
