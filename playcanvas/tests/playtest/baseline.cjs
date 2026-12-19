// Playtest pass, step 1: capture the bot's behaviour from the post-ending save before anything changes.
//   node playcanvas/tests/playtest/baseline.cjs <outDir> [gameHours=36]
// Part A (played, no assistance): the save is opened with Continue, auto play is switched on with the real "]" key in
// Story mode, and the game's clock is stepped with the bot ticking on it. Every 10 game minutes the trace records
// position, time, the bot's layer, task and pending step, navigation failures and stuck events, and the Charter's
// active stages. Part B (ASSIST: a teleport, labelled): the same save with the player placed on Ashford's high street,
// to see what the bot does outside its walk grids.
const fs = require('fs'), path = require('path');
const { launch, openPost, ev, snap, run, press } = require('./session.cjs');
const OUT = process.argv[2] || '/tmp/pt-baseline'; fs.mkdirSync(OUT, { recursive: true });
const HOURS = Number(process.argv[3] || 36);

(async () => {
  const b = await launch(); const out = { revision: null, A: [], B: [] };
  try {
    const { p, errs, cont } = await openPost(b, 201);
    out.continue = cont.trim(); out.revision = await ev(p, () => window.__autoplay.build);
    await press(p, 'BracketRight'); await run(p, 1);
    out.modeAtStart = await ev(p, () => window.__autoplay.mode);
    for (let m = 0; m < HOURS * 60; m += 10) { await run(p, 10 * 60 / 60 * 1); out.A.push(await snap(p)); }
    // NB: game time vs __game.step: step(seconds) advances the game by its own minutes-per-second rate
    out.A_history = await ev(p, () => window.__autoplay.diag.history);
    out.A_log = (await ev(p, () => window.__autoplay.log)).slice(-40);
    out.A_errors = errs;
    await p.screenshot({ path: path.join(OUT, 'A-end.png') });
    await p.close();
    // Part B
    const q = await openPost(b, 202);
    await ev(q.p, () => { const g = window.__game; g.teleport(262, 8, 0); });   // ASSIST: placed on Ashford's high street
    await press(q.p, 'BracketRight'); await run(q.p, 1);
    for (let i = 0; i < 30; i++) { await run(q.p, 10); out.B.push(await snap(q.p)); }
    out.B_log = (await ev(q.p, () => window.__autoplay.log)).slice(-20);
    out.B_errors = q.errs;
    await q.p.screenshot({ path: path.join(OUT, 'B-end.png') });
  } finally { fs.writeFileSync(path.join(OUT, 'baseline.json'), JSON.stringify(out, null, 1)); await b.close(); }
})();
