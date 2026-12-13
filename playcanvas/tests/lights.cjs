// P18 wiring in the browser: a home's window panes glow (shared lit material) while someone is home and awake, and are
// dark while everyone in it sleeps or is out. `node playcanvas/tests/lights.cjs` (BUNDLE=… for a candidate).
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');

(async () => {
  const b = await launch();
  const { p, errs } = await detPage(b, 61);
  await virtualStart(p);
  const at = async minute => p.evaluate(async m => {
    const g = window.__game, w = g.world; g.s.debt = 0; g.s.nextDueDay = 999;
    g.s.minutes = m; g.step(20);
    const rows = [];
    for (const [id, panes] of w.homeWindows) {
      const ls = g.life.filter(l => l.home.id === id);
      const home = ls.some(l => l.block && l.block.anchor.startsWith(id + '.') && !l.asleep);
      rows.push({ id, panes: panes.length, lit: panes.every(x => x.material === w.winLit), dark: panes.every(x => x.material === w.winDark), home });
    }
    return rows;
  }, minute);
  const D = 2 * 1440, evening = await at(D + 20 * 60 + 30), night = await at(D + 1440 + 2 * 60 + 30);
  const agrees = rows => rows.every(r => r.home ? r.lit : r.dark);
  const res = {
    evening: { lit: evening.filter(r => r.lit).length, homes: evening.length, agrees: agrees(evening) },
    night: { lit: night.filter(r => r.lit).length, agrees: agrees(night) },
  };
  const pass = res.evening.agrees && res.night.agrees && res.evening.lit > res.night.lit && res.evening.lit >= 3 && !errs.length;
  console.log(`${pass ? 'PASS' : 'FAIL'} windowGlow ${JSON.stringify(res)} errors ${JSON.stringify(errs.slice(0, 3))}`);
  await b.close();
  process.exit(pass ? 0 : 1);
})();
