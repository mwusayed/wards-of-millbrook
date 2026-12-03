// Sped-up auto-play runs to the true ending, recorded with their seeds.
//   node playcanvas/tests/story-runs.cjs [seed ...]      (default seeds 101 102 103 104)
// Each run gets its own browser page. Math.random is replaced by a seeded generator before the game loads, so the
// game's new-game seed and the bot's random picks come from the run seed. Real-time timers (key-up after a tap) still
// interleave with the fast loop, so a replay is close to, not guaranteed identical to, the original run.
// Env: MINUTES (wall-clock cap per run, default 25), URL, PLAYWRIGHT_PATH, CHROME_PATH, OUT (JSON results file).
const { launch, URL } = require('./browser.cjs');
const fs = require('fs');
const seeds = process.argv.slice(2).map(Number).filter(Boolean);
if (!seeds.length) seeds.push(101, 102, 103, 104);
const MIN = Number(process.env.MINUTES || 25);

async function run(browser, seed) {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.addInitScript(sd => {
    let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { localStorage.removeItem('wards-autoplay-memory'); localStorage.removeItem('wards-of-millbrook-save-v1'); } catch { }
  }, seed);
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__autoplay, null, { timeout: 60000 });
  const gameSeed = await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); window.__autoplay.start(); window.__autoplay.fast = true; return g.s.seed; });
  const t0 = Date.now(); let r = null; const trail = [];
  while (Date.now() - t0 < MIN * 60000) {
    r = await p.evaluate(async () => {
      const g = window.__game, A = window.__autoplay, end = performance.now() + 1500;
      while (performance.now() < end && A.on) { g.step(0.1); A.tick(0.1); await null; }
      await new Promise(res => setTimeout(res, 30));
      const s = g.s, q = Object.entries(s.quests).filter(([k]) => k.startsWith('mq')).map(([k, v]) => k + ':' + (v.state === 'done' ? 'D' : v.stage)).join(' ');
      return { on: A.on, day: g.GS.day(s), q, debt: s.debt, crowns: s.crowns, missed: s.missed, collapses: s.stats.collapses, gameover: s.gameover, wardsDone: !!s.story.wardsDone, debtCleared: !!s.story.debtCleared, lessons: A.memory.lessons.length, last: A.log.slice(-3) };
    });
    const line = `d${r.day} ${r.q} debt${r.debt} col${r.collapses}`;
    if (trail[trail.length - 1] !== line) trail.push(line);
    if (!r.on) break;
  }
  await p.close();
  const trueEnding = r && r.gameover === 'won' && r.wardsDone && r.debtCleared;
  return { seed, gameSeed, trueEnding, day: r?.day, collapses: r?.collapses, missed: r?.missed, gameover: r?.gameover, lessons: r?.lessons, last: r?.last, pageErrors: errs, wallMinutes: +((Date.now() - t0) / 60000).toFixed(1), trail: trail.slice(-12) };
}

(async () => {
  const browser = await launch();
  const results = await Promise.all(seeds.map(sd => run(browser, sd)));
  await browser.close();
  for (const x of results) console.log(`seed ${x.seed} (game seed ${x.gameSeed}): ${x.trueEnding ? 'TRUE ENDING' : 'NOT FINISHED'} day ${x.day}, collapses ${x.collapses}, missed ${x.missed}, page errors ${x.pageErrors.length}, ${x.wallMinutes} min`);
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(results, null, 2));
  process.exit(results.every(x => x.trueEnding && !x.pageErrors.length) ? 0 : 1);
})();
