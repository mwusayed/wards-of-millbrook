// Playtest pass: representative NPC routes. For each place, the post-ending save is opened, the observer is placed in
// the place's centre (ASSIST: teleport, and needs kept up so the observer survives a day standing still; this is a
// measurement of the townsfolk, not a played route), and one game day runs. Recorded per walker: seconds spent passing
// through walls in view (Townsfolk.ghost: the F5 walk-through, or walk() giving up), the first places it happened, and
// the time of day and stop involved.
//   node playcanvas/tests/playtest/npc-routes.cjs <outFile> [hours=24]
const fs = require('fs');
const { launch, openPost, ev, run } = require('./session.cjs');
const OUT = process.argv[2] || '/tmp/pt-npc.json', HOURS = Number(process.argv[3] || 24);
const PLACES = { millbrook: [2, 6], ashford: [258, 10], fernhollow: [-262, 16], gullhaven: [80, 340] };

(async () => {
  // Resume a timed-out observation by repeating only unfinished towns on fresh pages.
  const out = process.env.PT_RESUME === '1' && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  const b = await launch();
  try {
    for (const [name, [x, z]] of Object.entries(PLACES)) {
      if (out[name]?.hours === HOURS && out[name]?.errors?.length === 0) continue;
      const { p, errs } = await openPost(b, 301);
      await ev(p, ([x, z]) => window.__game.teleport(x, z, 0), [x, z]);           // ASSIST (observer placement)
      for (let h = 0; h < HOURS; h++) {
        await ev(p, ([x, z]) => { const g = window.__game, n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; g.s.hp = 100; g.teleport(x, z, 0); }, [x, z]);   // ASSIST
        await run(p, 60);
      }
      const ghosts = await ev(p, () => window.__game.ghosts());
      const total = Object.values(ghosts).reduce((a, r) => a + r.s, 0);
      out[name] = { observer: [x, z], hours: HOURS, walkersGhosting: Object.keys(ghosts).length, ghostSeconds: +total.toFixed(1), ghosts, errors: errs };
      fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
      console.log(name, Object.keys(ghosts).length, 'walkers', total.toFixed(1), 's in walls');
      await p.close();
    }
  } finally { fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); await b.close(); }
})();
