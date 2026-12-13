// QoL 4 in the browser: an urgent need shows its severity and points to the nearest relief place.
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');
(async () => {
  const b = await launch();
  const { p, errs } = await detPage(b, 61);
  await virtualStart(p);
  const r = await p.evaluate(async () => {
    const g = window.__game; g.s.debt = 0; g.s.nextDueDay = 999;
    g.s.needs.bladder = 440; g.step(0.2); g.hud.relief = { x: g.player.pos.x, z: g.player.pos.z, pts: g.reliefPts() }; g.hud.update(g.s, 'gun', 'first', null, { shield: 0 });   // the HUD draws in the render loop: once by hand
    const txt = () => g.hud.el.warn.textContent || '';
    return { warn: txt().slice(0, 200), pts: g.hud.relief ? g.hud.relief.pts.length : 0 };
  });
  const pass = /!! You need the privy \(privy \d+ m [NSEW]{1,2}\)/.test(r.warn) && r.pts > 0 && !errs.length;
  console.log(`${pass ? 'PASS' : 'FAIL'} urgency ${JSON.stringify(r)} errors ${JSON.stringify(errs.slice(0, 2))}`);
  await b.close(); process.exit(pass ? 0 : 1);
})();
