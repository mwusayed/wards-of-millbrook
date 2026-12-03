// Stage B pilot (P09) visuals: Bram's day at the moments his own plan names, rendered by the real game loop.
// FIXTURE SETUP: the clock is set and the player (camera) is placed through test hooks; Bram is never moved by this
// script (the driver rebuilds his position from the clock). Run: node playcanvas/tests/life-shots.cjs [outDir]
const fs = require('fs'), path = require('path');
const { launch, URL, newPage } = require('./browser.cjs');
const OUT = process.argv[2] || '/home/claude/evidence/p09';
// name, block kind (+ anchor test), position of the camera (player) and its yaw/pitch, view
const SHOTS = [
  ['01-exterior-doorway', { at: 'stall', hour: 10 }, [5.5, 11.5], -1.25, -0.08, 'first'],
  ['02-dough-before-dawn', { kind: 'homework' }, [13.6, 10.4], -0.55, -0.25, 'first'],
  ['03-stall-midmorning', { at: 'stall', hour: 10 }, [-5.2, 9.6], 0.45, -0.12, 'first'],
  ['04-stall-noon-meal', { kind: 'meal', anchor: 'market.stall.bram' }, [-5.2, 9.6], 0.45, -0.12, 'first'],
  ['05-walk-home', { kind: 'walk', anchor: 'hh_bakery.door', frac: 0.5 }, [3.5, 12.5], 0.3, -0.1, 'third'],
  ['06-supper', { kind: 'meal', anchor: 'hh_bakery.seat.bram', evening: true }, [14.6, 9.4], -2.2, -0.3, 'first'],
  ['07-evening-moment', { kind: 'moment' }, [7.6, 11.0], -1.0, -0.12, 'first'],
  ['08-privy-door-shut', { kind: 'privy', evening: true }, [16.2, 9.6], -2.05, -0.2, 'first'],
  ['09-asleep-0200', { hour: 2 }, [16.4, 9.8], -0.92, -0.35, 'first'],
  ['10-asleep-third-person', { hour: 2 }, [16.4, 9.8], -0.92, -0.35, 'third'],
  // close-ups lit by the player's lantern (FIXTURE: the lantern is given for visibility only)
  ['11-bed-closeup-lantern', { hour: 2, lantern: true }, [17.7, 8.6], -1.05, -0.55, 'first'],
  ['12-supper-closeup-lantern', { kind: 'meal', anchor: 'hh_bakery.seat.bram', evening: true, lantern: true }, [15.4, 10.0], -2.35, -0.35, 'first'],
  ['13-wash-closeup-lantern', { kind: 'wash', lantern: true }, [17.4, 9.2], -1.75, -0.3, 'first'],
  ['14-privy-closeup-lantern', { kind: 'privy', evening: true, lantern: true }, [18.3, 9.4], -2.6, -0.15, 'first'],
  ['15-dough-closeup-lantern', { kind: 'homework', lantern: true }, [14.6, 9.4], -0.6, -0.35, 'first'],
];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), p = await newPage(b, { viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.life, null, { timeout: 120000 });
  await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500));
    const st = document.createElement('style'); st.textContent = '.hud,#hud,.panel,#rightcol,#weapons,#log,#feed,#compass,#minimap,#crosshair,#autoplay-banner,.toast{display:none!important}'; document.head.appendChild(st); });
  // a dry day for the doorstep moment, so the same day serves every shot
  const day = await p.evaluate(() => { for (let d = 2; d < 40; d++) { const w = window.__game.GS.today({ ...window.__game.s, minutes: d * 1440 + 600 }).weather; if (w === 'clear' || w === 'overcast') return d; } return 2; });
  const log = [];
  for (const [name, want, [x, z], yaw, pitch, view] of SHOTS) {
    const info = await p.evaluate(async ([day, want, x, z, yaw, pitch, view]) => {
      const g = window.__game, L = g.life[0], plan = [...L.plan(day - 1), ...L.plan(day)];
      let m;
      if (want.hour !== undefined) m = (want.hour < 5 ? day + 1 : day) * 1440 + want.hour * 60 + 3;
      else { const blk = plan.find(b => b.kind === want.kind && (!want.anchor || b.anchor === want.anchor) && (!want.evening || b.start % 1440 >= 1200) && Math.floor(b.start / 1440) === day);
        if (!blk) return { missing: want }; m = blk.start + Math.floor((blk.end - blk.start) * (want.frac ?? 0.6)); }
      g.s.debt = 0; g.s.nextDueDay = 999; g.s.gameover = null; while (g.modalOpen()) g.closeModal();
      const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0;
      g.s.minutes = m; g.teleport(x, z, yaw); g.player.pitch = pitch; g.view(view);
      if (want.lantern) { g.s.gear.lantern = true; if (!g.player.lantern) g.toggleLantern(); } else if (g.player.lantern) g.toggleLantern();
      await new Promise(r => setTimeout(r, 2500));
      const t = g.folk.find(f => f.def.id === 'bram');
      return { clock: `${String(Math.floor((g.s.minutes % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(g.s.minutes % 60)).padStart(2, '0')}`, kind: L.block && L.block.kind, anchor: L.block && L.block.anchor, phase: L.phase, bram: [+t.pos.x.toFixed(2), +t.pos.z.toFixed(2)], hidden: t.hidden, door: g.world.bakery.privyDoor.closed, weather: g.world.weather };
    }, [day, want, x, z, yaw, pitch, view]);
    await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    log.push({ name, ...info }); console.log(name, JSON.stringify(info));
  }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ day, log, errors: errs }, null, 1));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
