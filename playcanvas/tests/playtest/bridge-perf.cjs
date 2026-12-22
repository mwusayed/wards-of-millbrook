// Fixed-scene CPU probe on a disposable save. The first draw is real. The following
// draws exercise the bridge without a GPU submission. Do not interpret these as FPS.
const { launch, openPost } = require('./session.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const b = await launch();
  try {
    const { p, errs } = await openPost(b, 201);
    const result = await p.evaluate(() => {
      const g = window.__game, r = g.renderer;
      g.sim.setExternalClock(true);
      const draw = () => r.render(g.world.scene, g.camera);
      draw();
      const calls = r.info.render.calls;
      const appRender = r.app.render;
      r.app.render = () => {};
      let writes = 0, count = 0;
      const restore = [];
      try {
        for (const e of r.entries.values()) {
          if (!e.enabled || e.kind !== 'mesh') continue;
          count++;
          const original = e.ent.setLocalPosition;
          e.ent.setLocalPosition = function (...args) { writes++; return original.apply(this, args); };
          restore.push(() => { e.ent.setLocalPosition = original; });
        }
        for (let i = 0; i < 10; i++) draw();
        const times = [];
        writes = 0;
        for (let i = 0; i < 60; i++) {
          const start = performance.now();
          draw();
          times.push(performance.now() - start);
        }
        times.sort((a, b) => a - b);
        return { calls, count, frames: times.length, writes, medianMs: times[30], p95Ms: times[56] };
      } finally { restore.forEach(fn => fn()); r.app.render = appRender; }
    });
    fs.writeFileSync(process.argv[2], JSON.stringify({ ...result, errors: errs }, null, 2));
    console.log(result);
    assert.deepEqual(errs, []);
    assert.ok(result.count > 0);
    assert.equal(result.writes, 0);
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
