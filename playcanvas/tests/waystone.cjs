// A dungeon waystone is not a death trap (22 Dec 2026: an idle player died there every few seconds, a day and a wound
// each time; a seeded campaign reached day 6,990). FIXTURE: the waystone is lit, health is 1 and one of the dungeon's
// enemies stands beside the player; nothing is pressed for two minutes.   Run: node playcanvas/tests/waystone.cjs
const { launch } = require('./browser.cjs'), { openPost, ev } = require('./playtest/session.cjs');
let bad = 0; const ok = (name, pass, info) => { console.log(pass ? 'ok  ' : 'FAIL', name, info ?? ''); if (!pass) bad++; };
(async () => {
  const b = await launch();
  for (const [d, flag, kind] of [['chapel', 'chapelCheckpoint', 'raider'], ['mill', 'millCheckpoint', 'raider'], ['mine', 'mineCheckpoint', 'raider']]) {
    const { p, errs } = await openPost(b, 900);
    const r = await ev(p, ([d, flag, kind]) => { const g = window.__game, w = g.world, s = g.s; g.sim.setExternalClock(true);
      if (d === 'mill') { s.flags.millCheckpoint = true; s.flags.millEntered = true; } else g.S.setFlag(s, flag, 1);
      w.setDungeon(d); const c = w[d].checkpoint; g.player.pos.set(c.x, 0, c.z); let e; for (const [x, z] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2], [0, 1.4], [0, -1.4]]) { e = g.enemies.spawn(kind, c.clone().add(new g.THREE_V(x, 0, z)), d); if (e.pos.distanceTo(g.player.pos) < 2) break; g.enemies.remove(e); }   // not behind a pillar
      e.state = 'chase'; s.hp = 1;
      const c0 = s.stats.collapses; let last = c0; const woke = [];
      for (let i = 0; i < 1200; i++) { g.step(0.1); if (s.stats.collapses !== last) { last = s.stats.collapses; let k = 0; while (g.sim.busyCollapse?.() && k++ < 60) { g.step(0.1); i++; } woke.push(w.dungeon ? 'waystone' : 'home'); } }
      return { collapses: s.stats.collapses - c0, woke, dungeon: w.dungeon, alive: s.hp > 0 }; }, [d, flag, kind]);
    ok(`${d}: the first fall wakes you at the waystone, a second one straight after at home, and it ends there`, r.woke[0] === 'waystone' && r.woke[1] === 'home' && r.collapses === 2 && r.dungeon === null, JSON.stringify(r));
    ok(`${d}: no page errors`, !errs.length); await p.close();
  }
  await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})();
