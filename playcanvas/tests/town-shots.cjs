// Stage B (P10) visuals: every new or opened home by day from its street, and at night inside with its residents in
// bed, rendered by the real game loop. FIXTURE SETUP: the clock is set, the player (camera) is placed and given a
// lantern for the night close-ups; residents are never moved by this script (their drivers rebuild from the clock).
// Cameras are placed from each home's own layout (door anchors and bed spots). Run: node playcanvas/tests/town-shots.cjs [outDir]
const fs = require('fs'), path = require('path');
const { launch, URL, newPage } = require('./browser.cjs');
const OUT = process.argv[2] || '/home/claude/evidence/p10/shots';
const HOMES = ['hh_cael', 'hh_store', 'hh_chapel_cell', 'hh_smith_cottage', 'hh_petch_cottage', 'hh_fenn_cottage', 'hh_herb_cottage', 'hh_watch_barracks'];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), p = await newPage(b, { viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.life, null, { timeout: 120000 });
  await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500));
    const st = document.createElement('style'); st.textContent = '.hud,#hud,.panel,#rightcol,#weapons,#log,#feed,#compass,#minimap,#crosshair,#autoplay-banner,.toast{display:none!important}'; document.head.appendChild(st);
    for (const L of g.life) L.env.pinned = () => false; });   // FIXTURE: quest pins off, an ordinary day for everyone
  const day = await p.evaluate(() => { for (let d = 2; d < 40; d++) { const w = window.__game.GS.today({ ...window.__game.s, minutes: d * 1440 + 600 }).weather; if (w === 'clear' || w === 'overcast') return d; } return 2; });
  // each home: [name, minute, camera from the layout: 'outside' (6 m out from the doorway, looking at it) or 'bed:<resident>'
  // (inside, by the doorway, looking at that bed), view, lantern]
  const shots = [];
  for (const h of HOMES) {
    shots.push([`${h}-1-street-1100`, day * 1440 + 660, h, 'outside', 'first', false]);
    shots.push([`${h}-2-night-0200`, (day + 1) * 1440 + 123, h, 'bed', 'first', true]);
  }
  shots.push(['hh_watch_barracks-3-vole-asleep-1400', (day + 1) * 1440 + 843, 'hh_watch_barracks', 'bed:vole', 'first', true]);
  const log = [];
  for (const [name, m, home, cam, view, lantern] of shots) {
    const info = await p.evaluate(async ([m, home, cam, view, lantern]) => {
      const g = window.__game, Ls = g.life.filter(L => L.home.id === home), H = Ls[0].home, d = H.door;
      const out = [d.approach[0] - d.exit[0], d.approach[1] - d.exit[1]], n = Math.hypot(...out), u = [out[0] / n, out[1] / n];
      let x, z, look;
      if (cam === 'outside') {   // up to 6 m out, nearer when a building stands closer than that (Dorran's faces the smithy)
        const grid = g.nav.grid('town'); let k = 6;
        while (k > 1.5 && !g.navLib.clearLine(grid, d.approach, [d.approach[0] + u[0] * k, d.approach[1] + u[1] * k])) k -= 0.5;
        x = d.approach[0] + u[0] * k; z = d.approach[1] + u[1] * k; look = d.threshold; }
      else { const who = cam.includes(':') ? cam.split(':')[1] : Ls[0].r.id, L = Ls.find(l => l.r.id === who) || Ls[0], bed = H.spots[L.r.anchors.bed]; x = d.exit[0]; z = d.exit[1]; look = [bed.x, bed.z]; }
      const yaw = Math.atan2(-(look[0] - x), -(look[1] - z));
      g.s.debt = 0; g.s.nextDueDay = 999; g.s.gameover = null; while (g.modalOpen()) g.closeModal();
      const nd = g.s.needs; nd.calories = 2500; nd.hydration = 2500; nd.fatigue = 10; nd.bladder = 0; nd.bowel = 0;
      g.s.minutes = m; g.teleport(x, z, yaw); g.player.pitch = cam === 'outside' ? -0.05 : -0.35; g.view(view);
      if (lantern) { g.s.gear.lantern = true; if (!g.player.lantern) g.toggleLantern(); } else if (g.player.lantern) g.toggleLantern();
      await new Promise(r => setTimeout(r, 2500));
      const clock = `${String(Math.floor((g.s.minutes % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(g.s.minutes % 60)).padStart(2, '0')}`;
      return { clock, camera: [+x.toFixed(2), +z.toFixed(2)], residents: Ls.map(L => ({ id: L.r.id, kind: L.block && L.block.kind, anchor: L.block && L.block.anchor, phase: L.phase, at: [+L.t.pos.x.toFixed(2), +L.t.pos.z.toFixed(2)], visible: L.t.root.visible })) };
    }, [m, home, cam, view, lantern]);
    await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    log.push({ name, ...info }); console.log(name, JSON.stringify(info));
  }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ day, log, errors: errs }, null, 1));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
