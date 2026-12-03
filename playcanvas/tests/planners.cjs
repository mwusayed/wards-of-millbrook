// Mode planner acceptance runs (P05: Self-care and Explore; P06/P07 add theirs). Fair play from a fresh game: the
// only set-up is choosing the mode before starting (and, where labelled, a fixture that forces a situation).
// Deterministic (det.cjs). Seeds are fixed per test and printed.
//   node playcanvas/tests/planners.cjs [name ...]      (BUNDLE=… to test a candidate build)
const { launch } = require('./browser.cjs');
const { detPage, virtualStart, drive } = require('./det.cjs');

// the game's own red ("critical") bands, from src/sim/balance.ts needBand()
const RED = "({ calories: v => v < 500, hydration: v => v < 375, bladder: v => v > 400, bowel: v => v > 320, hygiene: v => v < 25, comfort: v => v < 20, fatigue: v => v > 85, stress: v => v > 80 })";

// run the bot until game day `untilDay` begins, watching needs, place and danger every tick
const watchRun = (p, untilDay) => p.evaluate(([untilDay, redSrc]) => {
  const g = window.__game, A = window.__autoplay, RED = new Function('return ' + redSrc)(), w = window.__watch ??= { red: {}, firstRed: null, maxZ: -1e9, dungeon: null, ticks: 0, lowHp: 101, storyClicks: 0, worst: {} };
  const RT = window.__vclock.RT, end = RT.now() + 20000;         // a slice of real time; called again until done
  while (g.GS.day(g.s) < untilDay && A.on && RT.now() < end) {
    window.__one(); w.ticks++;
    const s = g.s, n = s.needs;
    for (const k in RED) { if (RED[k](n[k])) { w.red[k] = (w.red[k] ?? 0) + 1; w.firstRed ??= { need: k, day: g.GS.day(s), clock: g.GS.clock(s), value: Math.round(n[k]) }; } }
    for (const k of ['calories', 'hydration', 'hygiene', 'comfort']) w.worst[k] = Math.min(w.worst[k] ?? 1e9, Math.round(n[k]));
    for (const k of ['bladder', 'bowel', 'fatigue', 'stress']) w.worst[k] = Math.max(w.worst[k] ?? -1e9, Math.round(n[k]));
    if (g.player.pos.z > w.maxZ) w.maxZ = Math.round(g.player.pos.z);
    if (g.world.dungeon) w.dungeon ??= g.world.dungeon;
    w.lowHp = Math.min(w.lowHp, Math.round(s.hp));
  }
  const s = g.s;
  return { done: g.GS.day(s) >= untilDay || !A.on, day: g.GS.day(s), clock: g.GS.clock(s), on: A.on, w };
}, [untilDay, RED]);
async function runDays(p, days) { let r; const start = await p.evaluate(() => window.__game.GS.day(window.__game.s)); do r = await watchRun(p, start + days); while (!r.done); return r; }
const summary = p => p.evaluate(() => { const g = window.__game, s = g.s, A = window.__autoplay;
  return { day: g.GS.day(s), crowns: s.crowns, debt: s.debt, paidThisCycle: s.paidThisCycle, missed: s.missed, collapses: s.stats.collapses, gameover: s.gameover, active: s.active ? s.active.title : null,
    millEntered: !!s.flags.millEntered, chapelEntered: !!s.story.flags.chapelEntered, storyClicks: A.log.filter(l => / → .*(◆|Give the)/.test(l)).length,
    lessons: A.lessons(A.mode), shifts: A.log.filter(l => /^Working a ledger shift/.test(l)).length, mode: A.mode, log: A.log.slice(-5) }; });

const T = {
  // seven game days of Self-care from a fresh game: no need in the red, no collapse, the instalment paid, never in the Vale
  async selfcare7(b) {
    const seed = 51, { p, errs } = await detPage(b, seed); await virtualStart(p);
    await p.evaluate(() => { window.__autoplay.mode = 'selfcare'; window.__autoplay.start(); });
    const r = await runDays(p, 7); const s = await summary(p); await p.close();
    const ok = s.mode === 'selfcare' && !Object.keys(r.w.red).length && s.collapses === 0 && !s.missed && s.debt <= 240 && s.gameover !== 'debt' && r.w.maxZ < 32 && !r.w.dungeon;
    return { pass: ok, detail: { seed, ...s, red: r.w.red, firstRed: r.w.firstRed, worst: r.w.worst, maxZ: r.w.maxZ, lowHp: r.w.lowHp, ticks: r.w.ticks }, errors: errs };
  },
  // five game days of Explore: the whole accessible town/Vale list seen, no dungeon, no boss, no story choice, no notice
  async explore5(b) {
    const seed = 52, { p, errs } = await detPage(b, seed); await virtualStart(p);
    await p.evaluate(() => { window.__autoplay.mode = 'explore'; window.__autoplay.start(); });
    const r = await runDays(p, 5); const s = await summary(p);
    const cov = await p.evaluate(() => window.__autoplay.exploreCoverage());
    const days = await p.evaluate(() => window.__autoplay.memory.modes.explore.data.visited);
    await p.close();
    const ok = !cov.missing.length && !cov.unreachable.length && !r.w.dungeon && !s.millEntered && !s.chapelEntered && !s.storyClicks && !s.active && s.gameover !== 'debt';
    return { pass: ok, detail: { seed, coverage: { seen: cov.seen.length, missing: cov.missing, unreachable: cov.unreachable, talked: cov.talked.length }, lastVisitDay: Math.max(...Object.values(days ?? { x: 0 })), ...s, red: r.w.red, lowHp: r.w.lowHp, collapses: s.collapses }, errors: errs };
  },
  // fixture: a need forced into the red while in Self-care; the first failing need's threshold moves one step, then
  // stops at its cap however often it fails; the lesson is Self-care's own
  async selfcareLearns(b) {
    const { p, errs } = await detPage(b, 53); await virtualStart(p);
    await p.evaluate(() => { window.__autoplay.mode = 'selfcare'; window.__autoplay.start(); });
    await p.evaluate(() => { for (let i = 0; i < 20; i++) window.__one(); window.__game.s.needs.hydration = 300; for (let i = 0; i < 20; i++) window.__one(); });
    const once = await p.evaluate(() => ({ th: window.__autoplay.memory.modes.selfcare.data.th, lessons: window.__autoplay.memory.modes.selfcare.lessons.slice(), shared: window.__autoplay.memory.lessons.length }));
    const capped = await p.evaluate(() => { const g = window.__game; for (let k = 0; k < 8; k++) { g.s.needs.hydration = 3000; for (let i = 0; i < 25; i++) window.__one(); g.s.needs.hydration = 300; for (let i = 0; i < 25; i++) window.__one(); } return window.__autoplay.memory.modes.selfcare.data.th; });
    await p.close();
    return { pass: once.th?.hydration === 2000 && once.lessons.length === 1 && once.shared === 0 && capped.hydration === 2600, detail: { once, capped }, errors: errs };
  },
  // mode and bot memory live in the browser, not in the game save: saving, reloading the page and loading an older
  // save leave both as they were
  async saveReload(b) {
    const { p, errs } = await detPage(b, 54); await virtualStart(p);
    await p.evaluate(() => { window.__autoplay.mode = 'explore'; window.__autoplay.start(); window.__game.save(); });
    await drive(p, '(g, A) => Object.keys(A.memory.modes.explore.data.visited ?? {}).length >= 3', 6000);
    const before = await p.evaluate(() => { window.__autoplay.stop(); return { mode: window.__autoplay.mode, visited: Object.keys(window.__autoplay.memory.modes.explore.data.visited).sort().join() }; });
    await p.evaluate(() => sessionStorage.setItem('det-keep', '1'));
    await p.reload(); await p.waitForFunction(() => window.__game && window.__autoplay, null, { timeout: 90000 });
    await virtualStart(p);
    const after = await p.evaluate(async () => { const g = window.__game; g.load(); for (let i = 0; i < 10; i++) window.__one(); return { mode: window.__autoplay.mode, on: window.__autoplay.on, visited: Object.keys(window.__autoplay.memory.modes.explore.data.visited ?? {}).sort().join(), day: g.GS.day(g.s) }; });
    await p.evaluate(() => sessionStorage.removeItem('det-keep'));
    await p.close();
    return { pass: before.visited.split(',').length >= 3 && after.mode === 'explore' && !after.on && after.visited === before.visited, detail: { before, after }, errors: errs };
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await T[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 400), errors: [] }; }
    if (!r.pass || r.errors?.length) bad++;
    console.log(`${r.pass && !r.errors?.length ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail)}${r.errors?.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`);
  }
  await b.close();
  console.log(`${names.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
