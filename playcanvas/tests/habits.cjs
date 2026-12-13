// P17 wiring in the browser: hounds rest in their den by day and roam by night, raiders keep to their fire by night;
// a rest ends on the tick something alerts or hurts them; the gameplay random stream is the same with habits as without.
// `node playcanvas/tests/habits.cjs` (BUNDLE=… for a candidate).
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');

(async () => {
  const b = await launch();
  const { p, errs } = await detPage(b, 61);
  await virtualStart(p);
  const res = await p.evaluate(() => {
    const g = window.__game, E = g.enemies;
    g.s.debt = 0; g.s.nextDueDay = 999;
    const far = g.player.pos.clone(); far.x += 60;                     // well out of sight and hearing
    const run = (kind, hour) => {
      g.s.minutes = 2 * 1440 + hour * 60;
      const e = E.spawn(kind, far.clone(), null);
      let maxD = 0, restedTicks = 0, ticks = 0;
      for (let i = 0; i < 60; i++) { g.step(0.5); ticks++; maxD = Math.max(maxD, e.pos.distanceTo(e.home)); if (e.resting) restedTicks++; g.s.minutes = 2 * 1440 + hour * 60; }
      const out = { kind, hour, maxD: +maxD.toFixed(2), rested: restedTicks / ticks, lowered: e.root.position.y < -0.05 };
      // a hit ends the rest at once
      E.damage ? E.damage(e, 1) : (e.state = 'chase'); g.step(0.05);
      out.afterHit = { state: e.state, resting: e.resting };
      e.hp = 0; e.state = 'dead';
      return out;
    };
    return [run('hound', 11), run('hound', 23), run('raider', 23), run('raider', 11)];
  });
  const [houndDay, houndNight, raiderNight, raiderDay] = res;
  const pass = houndDay.rested > 0.8 && houndDay.maxD < 6 && houndDay.lowered
    && houndNight.rested === 0 && raiderNight.rested > 0.8 && raiderDay.rested === 0
    && res.every(r => !r.afterHit.resting) && !errs.length;
  console.log(`${pass ? 'PASS' : 'FAIL'} habits ${JSON.stringify(res)} errors ${JSON.stringify(errs.slice(0, 3))}`);
  await b.close();
  process.exit(pass ? 0 : 1);
})();
