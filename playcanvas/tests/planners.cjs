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
  // seven game days of Fortune from a fresh game (target out of reach so it keeps earning): net wallet growth, rewards
  // and costs by activity, instalments paid, no collapse outside the fights it was paid for
  async fortune7(b) {
    const seed = 55, { p, errs } = await detPage(b, seed); await virtualStart(p);
    const start = await p.evaluate(() => { const A = window.__autoplay, s = window.__game.s; A.fortuneTarget = 100000; A.mode = 'fortune'; A.start(); window.__col = []; return { crowns: s.crowns, debt: s.debt }; });
    // watch collapses: which activity was under way
    let r, d0 = await p.evaluate(() => window.__game.GS.day(window.__game.s));
    do {
      r = await watchRun(p, d0 + 7);
      await p.evaluate(() => { const s = window.__game.s, A = window.__autoplay; window.__lastCol ??= 0; if (s.stats.collapses > window.__lastCol) { window.__lastCol = s.stats.collapses; window.__col.push({ day: window.__game.GS.day(s), active: s.active?.kind ?? null, task: A.diag.history.slice(-1)[0]?.label ?? '' }); } });
    } while (!r.done);
    const sum = await summary(p), rep = await p.evaluate(() => window.__autoplay.fortune()), col = await p.evaluate(() => window.__col);
    await p.close();
    const paid = start.debt - sum.debt, growth = sum.crowns - start.crowns, byAct = {};
    for (const x of rep.log) { const a = (byAct[x.act] ??= { runs: 0, net: 0, hours: 0 }); a.runs++; a.net += x.net; a.hours = +(a.hours + x.hours).toFixed(1); }
    const avoidable = col.filter(c => c.active !== 'sweep');
    return { pass: growth >= 300 && !sum.missed && paid >= 60 && !avoidable.length && sum.gameover !== 'debt', detail: { seed, start, end: { crowns: sum.crowns, debt: sum.debt, day: sum.day }, growth, instalmentsPaid: paid, growthPlusInstalments: growth + paid, byActivity: byAct, rates: Object.fromEntries(Object.entries(rep.rates).map(([k, v]) => [k, { perHour: +v.perHour.toFixed(1), n: v.n }])), collapses: sum.collapses, collapseContext: col, red: r.w.red, mode: sum.mode }, errors: errs };
  },
  // fixture: a low savings target. Fortune earns to it, says so and hands over to Self-care
  async fortuneTarget(b) {
    const { p, errs } = await detPage(b, 56); await virtualStart(p);
    await p.evaluate(() => { const A = window.__autoplay; A.fortuneTarget = 40; A.mode = 'fortune'; A.start(); });
    const r = await drive(p, "(g, A) => A.mode === 'selfcare'", 60000);
    const out = await p.evaluate(() => { const A = window.__autoplay, s = window.__game.s; return { mode: A.mode, crowns: s.crowns, owed: Math.max(0, 60 - s.paidThisCycle), said: A.log.filter(l => /target/.test(l)), target: A.fortuneTarget }; });
    await p.close();
    return { pass: r.ok && out.mode === 'selfcare' && out.crowns - (s => s)(out.owed) >= 40 && out.said.length > 0, detail: { r, ...out }, errors: errs };
  },
  // fixture: no coin, no rounds, no bandages. Work that needs nothing comes first; a fight notice only once equipped
  // (18+ rounds, a bandage, 70+ health); nothing is bought with the instalment's coin (except bread when starving: the
  // safety layer's rule)
  async fortuneNoCapital(b) {
    const { p, errs } = await detPage(b, 57); await virtualStart(p);
    await p.evaluate(() => { const s = window.__game.s; s.crowns = 0; s.ammo.mag = 0; s.ammo.reserve = 0; s.inventory.ammo = 0; s.inventory.bandage = 0; const A = window.__autoplay; A.fortuneTarget = 100000; A.mode = 'fortune'; A.start(); window.__buys = []; window.__takes = []; window.__lastActive = null; });
    const d0 = await p.evaluate(() => window.__game.GS.day(window.__game.s));
    let r; do { r = await p.evaluate(d0 => { const g = window.__game, A = window.__autoplay, RT = window.__vclock.RT, end = RT.now() + 15000;
      while (g.GS.day(g.s) < d0 + 2 && RT.now() < end) { const before = g.s.crowns, owed = Math.max(0, 60 - g.s.paidThisCycle); window.__one(); const t = document.querySelector('.modal-wrap:last-child h2')?.textContent ?? '';
        if (g.s.crowns < before && /Market/.test(t)) window.__buys.push({ before, after: g.s.crowns, owed, label: A.diag.pending?.label ?? A.diag.task?.label ?? '' });
        const id = g.s.active?.id ?? null; if (id && id !== window.__lastActive) { const s = g.s; window.__takes.push({ kind: s.active.elite ? 'bounty' : s.active.kind, rounds: s.ammo.mag + s.ammo.reserve + 6 * ((s.inventory.ammo ?? 0) + (s.inventory.silverammo ?? 0)), bandage: s.inventory.bandage ?? 0, hp: Math.round(s.hp), crowns: s.crowns }); } window.__lastActive = id; }
      return { done: g.GS.day(g.s) >= d0 + 2 }; }, d0); } while (!r.done);
    const out = await p.evaluate(() => { const A = window.__autoplay; return { buys: window.__buys, takes: window.__takes, fortune: A.fortune().log, crowns: window.__game.s.crowns }; });
    await p.close();
    const badBuys = out.buys.filter(x => x.after < x.owed && !/Starving/.test(x.label)), unequipped = out.takes.filter(x => x.kind !== 'courier' && (x.rounds < 18 || x.bandage < 1 || x.hp < 70));
    return { pass: !badBuys.length && !unequipped.length && out.takes.length > 0 && out.takes[0].kind === 'courier', detail: { takes: out.takes, purchases: out.buys.length, badBuys, unequipped, fortune: out.fortune, crowns: out.crowns }, errors: errs };
  },
  // forget('fortune') clears only Fortune's samples and target; shared lessons and other modes stay
  async fortuneForget(b) {
    const { p, errs } = await detPage(b, 58); await virtualStart(p);
    const out = await p.evaluate(() => { const A = window.__autoplay, m = A.memory; A.fortuneTarget = 123; m.modes.fortune.data.samples = { ledger: { n: 4, sum: 200, sum2: 10000, hours: 19 } }; m.lessons.push('shared'); m.modes.explore.data.visited = { well: 1 };
      const before = { target: A.fortuneTarget, ledgerN: A.fortune().rates.ledger.n }; A.forget('fortune');
      return { before, after: { target: A.fortuneTarget, ledgerN: A.fortune().rates.ledger.n, shared: A.memory.lessons.length, explore: Object.keys(A.memory.modes.explore.data.visited ?? {}).length } }; });
    await p.close();
    return { pass: out.before.target === 123 && out.before.ledgerN === 4 && out.after.target === 300 && out.after.ledgerN === 0 && out.after.shared === 1 && out.after.explore === 1, detail: out, errors: errs };
  },
  // ten game days of Side Stories from a fresh game: at least three of the eight Millbrook/Vale side quests done; no
  // dungeon, no ward-stone, no audit decision, no main-quest button, no kept lure (the proposed policy returns it)
  async side10(b) {
    const seed = 59, { p, errs } = await detPage(b, seed); await virtualStart(p);
    await p.evaluate(() => { window.__autoplay.mode = 'side'; window.__autoplay.start(); });
    const r = await runDays(p, 10); const sum = await summary(p);
    const out = await p.evaluate(() => { const g = window.__game, s = g.s, A = window.__autoplay;
      return { report: A.side(), stones: [s.story.ember, s.story.censer], audit: g.S.flag(s, 'audit'), lureKept: g.S.flag(s, 'lureKept'), lureGiven: g.S.flag(s, 'lureGiven'),
        mainButtons: A.log.filter(l => / → /.test(l) && /Tower|Chapel|ward-stone|Master Voss|Hold the South Gate/.test(l)).length,
        main: ['mq0', 'mq1', 'mq2', 'mq3', 'mq4'].map(id => s.quests[id] ? `${id}:${s.quests[id].state}:${s.quests[id].stage}` : id + ':-').join(' '), lessons: A.lessons('side') }; });
    await p.close();
    const ok = out.report.done.length >= 3 && !r.w.dungeon && !sum.millEntered && !sum.chapelEntered && !out.stones[0] && !out.stones[1] && !out.audit && !out.lureKept && !out.mainButtons && sum.gameover !== 'debt' && !sum.missed;
    return { pass: ok, detail: { seed, done: out.report.done, active: out.report.active, why: out.report.why, stalls: out.report.stalls, day: sum.day, collapses: sum.collapses, crowns: sum.crowns, debt: sum.debt, lureGiven: out.lureGiven, main: out.main, lessons: out.lessons, red: r.w.red }, errors: errs };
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
