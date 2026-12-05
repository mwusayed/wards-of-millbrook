// Stage B (P11) visuals: seven activity sequences as frame strips (bed in, bed out, spoon meal, privy, wash, bench nap,
// neighbour chat), and day and night interiors, rendered by the real game loop at normal speed (1 game minute per real
// second, so a 2 s sequence plays over 2 real seconds). FIXTURE SETUP: the clock is set, quest pins are off, and the
// player (camera) is placed, with a lantern for the night close-ups. Residents are never moved by this script: their
// drivers rebuild from the clock and walk on from there. Frames are written to <out>/<sequence>/ with a log of the
// resident's phase and step at each one; compose-strips.py turns them into strips.
// Run: node playcanvas/tests/act-shots.cjs [outDir]
const fs = require('fs'), path = require('path');
const { launch, URL, newPage } = require('./browser.cjs');
const OUT = process.argv[2] || '/home/claude/evidence/p11/shots';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), p = await newPage(b, { viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.life, null, { timeout: 120000 });
  await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500));
    const st = document.createElement('style'); st.textContent = '.hud,#hud,.panel,#rightcol,#weapons,#log,#feed,#compass,#minimap,#crosshair,#autoplay-banner,.toast{display:none!important}'; document.head.appendChild(st);
    for (const L of g.life) L.env.pinned = () => false;   // FIXTURE: quest pins off, an ordinary day for everyone
    g.sim.setExternalClock(true);                           // the script runs the clock (advance, below)
    const L = id => g.life.find(l => l.r.id === id);
    window.__s = {
      L,
      snap: ids => ids.map(id => { const d = L(id), q = d.seq; return { id, m: +g.s.minutes.toFixed(2), kind: d.block && d.block.kind, anchor: d.block && d.block.anchor, phase: d.phase, step: q ? q.steps[q.i]?.name ?? null : null, act: d.act, chat: d.chat ? d.chat.state : null, role: d.chatRole, hidden: !!d.t.hidden, turned: !!(d.act === 'bed' && d.shown && d.shown.r.hips && d.shown.r.hips[1] > 0.4), x: +d.t.root.position.x.toFixed(2), z: +d.t.root.position.z.toFixed(2) }; }),
      // the camera: the player at (x, z) looking at (lx, lz), first person; a lantern for the dark
      at: (m, x, z, lx, lz, pitch, lantern) => {
        g.s.debt = 0; g.s.nextDueDay = 999; g.s.gameover = null; while (g.modalOpen()) g.closeModal();
        const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0;
        if (m !== null) g.s.minutes = m;
        g.teleport(x, z, Math.atan2(-(lx - x), -(lz - z))); g.player.pitch = pitch; g.view('first');
        if (lantern) { g.s.gear.lantern = true; if (!g.player.lantern) g.toggleLantern(); } else if (g.player.lantern) g.toggleLantern();
      },
    };
  });
  const day = await p.evaluate(() => { for (let d = 2; d < 40; d++) { const w = window.__game.GS.today({ ...window.__game.s, minutes: d * 1440 + 600 }).weather; if (w === 'clear' || w === 'overcast') return d; } return 2; });
  const plan = (id, d) => p.evaluate(([id, d]) => window.__s.L(id).plan(d), [id, d]);
  const log = {};

  /** Advance the game by `sec` seconds on the test's own clock (the page's frame loop stands aside, so a slow screenshot
   *  never skips animation): one tick per 1/30 s frame, the last one drawn. */
  const advance = (sec, draw) => p.evaluate(([sec, draw]) => { const g = window.__game, S = window.__s, st = 1000 / 30;
    if (S.ts === undefined) { S.ts = 0; g.sim.frameAt(0, false); }
    const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n; i++) { S.ts += st; g.sim.frameAt(S.ts, draw && i === n - 1); } }, [sec, draw]);
  /** Set the clock and camera, run until `ready` holds for the residents, then a frame every `every` seconds of game time
   *  until `done` holds (and `extra` frames after) or `max` frames. */
  async function sequence(name, ids, setup, ready, done, { every = 0.25, extra = 2, max = 60, wait = 60 } = {}) {
    const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
    await p.evaluate(setup.fn, setup.args);
    await advance(0.1, false);   // the drivers rebuild from the new clock before anything is read (a state left from the last sequence is not 'ready')
    let s = await p.evaluate(ids => window.__s.snap(ids), ids), waited = 0.1;
    while (!ready(s) && waited < wait) { await advance(0.1, false); waited += 0.1; s = await p.evaluate(ids => window.__s.snap(ids), ids); }
    if (!ready(s)) { log[name] = { error: 'never ready', last: s }; console.log(name, 'never ready', JSON.stringify(s)); return; }
    const frames = []; let left = extra, seen = false;
    for (let k = 0; k < max; k++) {
      await advance(1 / 30, true);
      const file = `f${String(k).padStart(2, '0')}.png`;
      await p.screenshot({ path: path.join(dir, file) });
      s = await p.evaluate(ids => window.__s.snap(ids), ids);
      frames.push({ file, s });
      if (seen || done(s)) { seen = true; if (left-- <= 0) break; }
      await advance(every - 1 / 30, false);
    }
    log[name] = { frames }; fs.writeFileSync(path.join(dir, 'log.json'), JSON.stringify(frames, null, 1));
    console.log(name, frames.length, 'frames', JSON.stringify(frames.map(f => f.s.map(x => x.step ?? x.phase).join('/'))));
  }
  const cam = (m, x, z, lx, lz, pitch, lantern) => ({ fn: a => window.__s.at(...a), args: [m, x, z, lx, lz, pitch, lantern] });

  // 1-5: Bram at home (cameras from the P09 close-ups, lit by the player's lantern)
  const p1 = await plan('bram', day), p0 = await plan('bram', day - 1);
  const sleepBlk = p1.find(x => x.kind === 'sleep' && x.start > day * 1440 + 1000), wake = p0[p0.length - 1];
  const breakfast = p1.find(x => x.kind === 'meal'), morningPrivy = p1.find(x => x.kind === 'privy'), wash = p1.find(x => x.kind === 'wash');
  const BED = [17.7, 8.6, 19.2, 7.65, -0.55];
  await sequence('1-bed-in', ['bram'], cam(sleepBlk.start - 0.3, ...BED, true), s => s[0].kind === 'sleep' && s[0].phase === 'enter', s => s[0].phase === 'loop', { every: 0.2, extra: 2 });
  // asleep: two minutes of the loop, a frame every 5 s, so a turnover onto the side and back is seen
  await sequence('1b-asleep-turnover', ['bram'], { fn: () => {}, args: [] }, s => s[0].phase === 'loop', () => false, { every: 5, max: 25 });
  await sequence('2-bed-out', ['bram'], cam(wake.end - 0.4, ...BED, true), s => s[0].kind !== 'sleep' && s[0].phase === 'exit', s => s[0].phase === 'travel', { every: 0.2, extra: 1 });
  await sequence('3-spoon-meal', ['bram'], cam(breakfast.start - 0.3, 15.4, 10.0, 16.8, 11.25, -0.35, true), s => s[0].kind === 'meal' && s[0].phase === 'enter', s => s[0].phase === 'loop', { every: 0.35, extra: 11 });
  await sequence('4-privy-in', ['bram'], cam(morningPrivy.start - 0.2, 16.6, 9.6, 19.15, 12, -0.15, true), s => s[0].kind === 'privy' && s[0].phase === 'enter', s => s[0].phase === 'loop', { every: 0.2, extra: 2 });
  await sequence('4b-privy-out', ['bram'], cam(morningPrivy.end - 0.3, 16.6, 9.6, 19.15, 12, -0.15, true), s => s[0].phase === 'exit', s => s[0].phase === 'travel', { every: 0.2, extra: 1 });
  await sequence('5-wash', ['bram'], cam(wash.start - 0.2, 17.4, 9.2, 19.4, 9.8, -0.3, true), s => s[0].kind === 'wash' && s[0].phase === 'enter', s => s[0].kind !== 'wash' && s[0].phase === 'travel', { every: 0.3, max: 60, extra: 1 });

  // 6: a bench nap by the square
  const nap = await p.evaluate(() => { for (let d = 2; d < 80; d++) for (const id of ['petch', 'yara']) { const blk = window.__s.L(id).plan(d).find(x => x.kind === 'moment' && x.anchor.startsWith('public.')); if (blk) return { id, blk }; } return null; });
  if (nap) {
    const seat = nap.blk.anchor.endsWith('.w') ? [2.5, -7.94] : [3.5, -7.94];
    await sequence('6-bench-nap', [nap.id], cam(nap.blk.start - 0.3, seat[0] + 1.1, seat[1] + 2.1, seat[0], seat[1], -0.3, true), s => s[0].phase === 'enter' && s[0].anchor === nap.blk.anchor, s => s[0].phase === 'loop', { every: 0.2, extra: 1 });
    await sequence('6b-bench-nap-loop', [nap.id], { fn: () => {}, args: [] }, s => s[0].phase === 'loop', () => false, { every: 2, max: 7 });
    await sequence('6c-bench-wake', [nap.id], cam(nap.blk.end - 0.4, seat[0] + 1.1, seat[1] + 2.1, seat[0], seat[1], -0.3, true), s => s[0].phase === 'exit', s => s[0].phase === 'travel', { every: 0.2, extra: 1 });
  } else log['6-bench-nap'] = { error: 'no bench day' };

  // 7: a neighbour chat, from beside the two of them
  const chat = await p.evaluate(() => { for (let d = 2; d < 80; d++) for (const id of ['petch', 'cael']) { const blk = window.__s.L(id).plan(d).find(x => x.anchor.startsWith('chat:')); if (blk) return { blk, ids: blk.anchor.slice(5).split('+') }; } return null; });
  if (chat) {
    const where = await p.evaluate(c => { const g = window.__game, [a, b] = c.ids.map(id => window.__s.L(id).spotOf(c.blk)), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, L = Math.hypot(b.x - a.x, b.z - a.z), px = -(b.z - a.z) / L, pz = (b.x - a.x) / L, grid = g.nav.grid('town');
      for (const k of [3.5, 3, 2.5, 2]) for (const sg of [1, -1]) { const x = mx + sg * px * k, z = mz + sg * pz * k; if (g.navLib.fits(grid, x, z)) return [x, z, mx, mz]; } return [mx + px * 2, mz + pz * 2, mx, mz]; }, chat);
    await sequence('7-neighbour-chat', chat.ids, cam(chat.blk.start - 0.3, ...where, -0.12, true), s => s.every(x => x.chat === 'on'), s => s.every(x => x.phase === 'travel' && x.kind !== 'moment'), { every: 1, extra: 1, max: 40 });
  } else log['7-neighbour-chat'] = { error: 'no chat day' };

  // day and night interiors: the bakery and Old Petch's cottage, from inside the doorway
  for (const [home, who] of [['hh_bakery', 'bram'], ['hh_petch_cottage', 'petch']]) for (const [tag, m, lantern] of [['day-1400', day * 1440 + 840, false], ['night-0200', (day + 1) * 1440 + 123, true]]) {
    const name = `interior-${home}-${tag}`;
    await p.evaluate(([who, m, lantern]) => { const d = window.__s.L(who), H = d.home, bed = H.spots[d.r.anchors.bed], x = H.door.exit[0], z = H.door.exit[1];
      window.__s.at(m, x, z, bed.x, bed.z, -0.3, lantern); }, [who, m, lantern]);
    await advance(2.5, true);
    const snapNow = await p.evaluate(who => window.__s.snap([who])[0], who);
    await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    log[name] = snapNow; console.log(name, JSON.stringify(snapNow));
  }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ day, log, errors: errs }, null, 1));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
