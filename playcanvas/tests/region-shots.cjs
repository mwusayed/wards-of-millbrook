// P21-P23 visuals: every regional home, rendered by the real game loop, (a) from inside its doorway at its first
// resident's breakfast (always at home), lantern lit, and (b) from the street at 10:00, so the house is seen unchanged
// from outside. FIXTURE SETUP (labelled): the clock is set and the player (camera) is placed through test hooks; residents
// are never moved (the life driver rebuilds their position from the clock).
// Run: node playcanvas/tests/region-shots.cjs [outDir]     (BUNDLE=… for another build)
const fs = require('fs'), path = require('path');
// POSES=<shots.json of an earlier run>: replay its cameras exactly (to shoot a baseline build that lacks the homes)
const POSES = process.env.POSES ? JSON.parse(require('fs').readFileSync(process.env.POSES, 'utf8')).log : null;
const { launch, URL, newPage } = require('./browser.cjs');
const OUT = process.argv[2] || '/home/claude/evidence/p21/shots';
const HOMES = ['hh_varley', 'hh_woodcutters', 'hh_garrow', 'hh_ilse', 'hh_hale', 'hh_brask', 'hh_quill', 'hh_crake', 'hh_calloway', 'hh_vosper', 'hh_kitto', 'hh_marrow', 'hh_polgreen'];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), p = await newPage(b, { viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.life, null, { timeout: 120000 });
  await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500));
    const st = document.createElement('style'); st.textContent = '.hud,#hud,.panel,#rightcol,#weapons,#log,#feed,#compass,#minimap,#crosshair,#autoplay-banner,.toast,#hitarc{display:none!important}'; document.head.appendChild(st); });
  const day = await p.evaluate(() => { for (let d = 3; d < 40; d++) { const w = window.__game.GS.today({ ...window.__game.s, minutes: d * 1440 + 600 }).weather; if (w === 'clear' || w === 'overcast') return d; } return 3; });
  const log = [];
  for (const id of HOMES) for (const shot of ['inside', 'street']) {
    const pose = POSES && POSES.find(e => e.home === id && e.shot === shot);
    const info = await p.evaluate(async ([day, id, shot, pose]) => {
      const g = window.__game, L = g.life.find(l => l.home.id === id);
      if (pose) {                                         // replay a recorded camera (any build, with or without the home)
        g.s.debt = 0; g.s.nextDueDay = 999; g.s.gameover = null; while (g.modalOpen()) g.closeModal();
        const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0;
        g.s.minutes = pose.cam.m; g.teleport(pose.cam.x, pose.cam.z, pose.cam.yaw); g.player.pitch = pose.cam.pitch; g.view('first');
        if (shot === 'inside') { g.s.gear.lantern = true; if (!g.player.lantern) g.toggleLantern(); } else if (g.player.lantern) g.toggleLantern();
        await new Promise(r => setTimeout(r, 2500));
        return { home: id, shot, replayed: true, cam: pose.cam };
      }
      if (!L) return { missing: id };
      const H = L.home, plan = L.plan(day);
      const first = plan.find(b => b.kind === 'meal' && b.anchor === L.r.anchors.seat && Math.floor(b.start / 1440) === day);
      const m = shot === 'inside' && first ? first.start + Math.floor((first.end - first.start) * 0.6) : day * 1440 + 600;
      g.s.debt = 0; g.s.nextDueDay = 999; g.s.gameover = null; while (g.modalOpen()) g.closeModal();
      const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0;
      // inside: just within the doorway, looking at the middle of the room; street: 6 m out from the door, looking at it
      const [ex, ez] = H.door.exit, [ax, az] = H.door.approach, [hx, hz] = H.hub;
      const ox = ax - ex, oz = az - ez, ol = Math.hypot(ox, oz) || 1;
      // street: the first of 6, 5, 4, 3 m out whose view of the door crosses no tall box (a hedge or the next house)
      const blocked = (x0, z0, x1, z1) => g.world.colliders.some(b => (b.h ?? 3) > 1.6 && [...Array(20)].some((_, i) => {
        const t = (i + 1) / 21, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; return x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ; }));
      const outAt = [6, 5, 4, 3].find(d => !blocked(ax + ox / ol * d, az + oz / ol * d, ax, az)) ?? 3;
      const [cx, cz] = shot === 'inside' ? [ex, ez] : [ax + ox / ol * outAt, az + oz / ol * outAt];
      const [tx, tz] = shot === 'inside' ? [hx, hz] : [ex, ez];
      const cam = { x: cx, z: cz, yaw: Math.atan2(-(tx - cx), -(tz - cz)), pitch: shot === 'inside' ? -0.3 : -0.05, m };
      g.s.minutes = m; g.teleport(cam.x, cam.z, cam.yaw); g.player.pitch = cam.pitch; g.view('first');
      if (shot === 'inside') { g.s.gear.lantern = true; if (!g.player.lantern) g.toggleLantern(); } else if (g.player.lantern) g.toggleLantern();
      await new Promise(r => setTimeout(r, 2500));
      const hh = mm => `${String(Math.floor((mm % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(mm % 60)).padStart(2, '0')}`;
      return { home: id, shot, cam, clock: hh(g.s.minutes), who: L.r.id, kind: L.block && L.block.kind, anchor: L.block && L.block.anchor, phase: L.phase,
        others: g.life.filter(o => o.home.id === id && o !== L).map(o => ({ who: o.r.id, kind: o.block && o.block.kind, phase: o.phase })) };
    }, [day, id, shot, pose]);
    await p.screenshot({ path: path.join(OUT, `${id}-${shot}.png`) });
    log.push(info); console.log(JSON.stringify(info));
  }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ day, log, errors: errs }, null, 1));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
