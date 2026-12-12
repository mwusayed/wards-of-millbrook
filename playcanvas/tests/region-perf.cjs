// P21-P23 cost: the game's per-frame CPU update (the labelled `bench` hook: simulation, every life driver, every walker,
// regions, lights; no rendering), at the centre of each region and at three times of day, plus the first 30 frames after
// arriving in a region (where it loads). Run on the build under test and on a baseline with the same seed and page, and
// compare. This machine is a 2-core cloud VM without a GPU: the numbers are relative, never a frame budget.
// Run: node playcanvas/tests/region-perf.cjs [label]     (BUNDLE=… for another build; env PERF_OUT for the JSON)
const fs = require('fs');
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');
const LABEL = process.argv[2] || 'build';
const OUT = process.env.PERF_OUT || `/home/claude/evidence/p21/perf-${LABEL}.json`;
const PLACES = { millbrook: [2, 6], ashford: [258, 10], fernhollow: [-262, 10], gullhaven: [80, 338] };
const HOURS = [8, 13, 21];

(async () => {
  const b = await launch();
  const { p, errs } = await detPage(b, 61);
  await virtualStart(p);
  const out = await p.evaluate(async ([PLACES, HOURS]) => {
    const g = window.__game, res = {};
    window.__vclock.on = false;                         // the bench times real CPU work: performance.now must be the real clock
    g.s.nextDueDay = 999; g.s.gameover = null;
    const keep = () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; };
    for (const [place, [x, z]] of Object.entries(PLACES)) {
      keep(); g.s.minutes = 3 * 1440 + HOURS[0] * 60; g.teleport(x, z, 0);
      const arrive = g.bench(30);                       // the first frames after arriving (region load, drivers catch up)
      res[place] = { arrive };
      for (const h of HOURS) { keep(); g.s.minutes = 3 * 1440 + h * 60; g.teleport(x, z, 0); g.bench(60); res[place][`h${h}`] = g.bench(600); }
    }
    return res;
  }, [PLACES, HOURS]);
  fs.writeFileSync(OUT, JSON.stringify({ label: LABEL, out, errors: errs }, null, 1));
  for (const [place, r] of Object.entries(out)) console.log(LABEL, place, JSON.stringify(r));
  if (errs.length) console.log('page errors', errs);
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
