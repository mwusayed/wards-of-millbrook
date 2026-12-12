// Stage B (P10): every approved Millbrook resident in their own home, in the running game. Deterministic pages (det.cjs).
// FIXTURE SETUP ONLY uses test hooks: the clock is set (g.s.minutes), the player is placed (teleport) and kept fed, and
// clearly labelled fixtures set a quest stage or claim a reservation. Residents are never placed or edited by a test;
// they must get everywhere on their own.
// Run: node playcanvas/tests/town-life.cjs [fixture ...]
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');

const SQUARE = [2, 6];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// in-page helpers, installed once per page
const helpers = () => {
  const g = window.__game, V = window.__vclock;
  // a walking resident inside a solid box (one posed on a bed or stool is placed on purpose)
  const solid = (x, z) => g.world.colliders.some(b => b.h > 0.05 && x > b.minX + 0.02 && x < b.maxX - 0.02 && z > b.minZ + 0.02 && z < b.maxZ - 0.02);
  window.__t = {
    ids: () => g.life.map(l => l.r.id),
    one: L => { const t = L.t;
      return { id: L.r.id, x: +t.pos.x.toFixed(3), z: +t.pos.z.toFixed(3), visible: t.root.visible, hidden: !!t.hidden, kind: L.block ? L.block.kind : null,
        anchor: L.block ? L.block.anchor : null, phase: L.phase, stuck: +(L.stuckMax || 0).toFixed(2), posed: !!t.pose,
        inWall: !t.pose && solid(t.pos.x, t.pos.z), minute: g.s.minutes }; },
    res: id => window.__t.one(g.life.find(l => l.r.id === id)),
    all: () => g.life.map(window.__t.one),
    /** where each resident's beds, work anchors and door are, as the game resolved them */
    places: () => Object.fromEntries(g.life.map(L => [L.r.id, { bed: L.home.spots[L.r.anchors.bed], door: L.home.door, home: L.home.id, interior: L.home.interior,
      work: L.r.work.map(w => ({ ...w, at: L.workAt(w.anchor) })), night: !!L.r.nightRole, floor: L.home.floor || 'town' }])),
    /** FIXTURE: quest pins off, so every resident lives an ordinary day (the drivers' pin check is replaced; no game
     *  state changes). pinAtNight tests the pins themselves. Returns who was pinned. */
    unpin: () => { const was = g.life.filter(L => L.env.pinned()).map(L => L.r.id); for (const L of g.life) L.env.pinned = () => false; return was; },
    /** FIXTURE: set the game clock (absolute game minutes), then let one step pass */
    clock: m => { g.s.minutes = m; g.step(0.1); V.advance(100); },
    /** FIXTURE: put the player somewhere and keep him fed and rested */
    place: (x, z) => { g.teleport(x, z); },
    feed: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; n.hygiene = 90; n.comfort = 80; },
    /** run whole game minutes; sample every resident once a minute */
    run: (minutes, sample) => { const out = []; for (let m = 0; m < minutes; m++) { if (m % 30 === 0) window.__t.feed(); for (let i = 0; i < 10; i++) { g.step(0.1); V.advance(100); } if (sample) out.push(window.__t.all()); } return out; },
  };
};
async function page(b, seed = 61, pins = false) { const { p, errs } = await detPage(b, seed); await virtualStart(p); await p.evaluate(helpers); const pinned = pins ? [] : await p.evaluate(() => window.__t.unpin()); return { p, errs, pinned }; }
const ev = (p, fn, arg) => p.evaluate(fn, arg);

// one continuous day (04:00 day 2 to 04:00 day 3) shared by the fixtures that read it
let DAY = null;
async function day(b) {
  if (DAY) return DAY;
  const { p, errs, pinned } = await page(b);
  await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(2 * 1440 + 240); }, [SQUARE]);
  const places = await ev(p, () => window.__t.places()), samples = [];
  for (let h = 0; h < 24; h++) samples.push(...await ev(p, () => window.__t.run(60, true)));
  const events = await ev(p, () => Object.fromEntries(window.__game.life.map(L => [L.r.id, L.events.slice()])));
  const navFails = await ev(p, () => Object.fromEntries(window.__game.life.map(L => [L.r.id, L.navFails.slice()])));
  await p.close();
  DAY = { places, samples, events, navFails, errs, pinned };
  return DAY;
}

const T = {
  async bedsAt0200(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(3 * 1440 + 90); }, [SQUARE]);
    await ev(p, () => window.__t.run(30));
    const all = await ev(p, () => window.__t.all()), places = await ev(p, () => window.__t.places()); await p.close();
    // Millbrook's 10 as in P10 (the player in the square sees them); P21-P23: the regions' 19 are in bed too, unseen (the
    // game draws nobody beyond 75 m of the player)
    const town = all.filter(s => places[s.id].floor === 'town'), away = all.filter(s => places[s.id].floor !== 'town');
    const bad = all.filter(s => { const P = places[s.id];
      return P.night ? dist(s, P.work[0].at) > 1.0 : !(s.kind === 'sleep' && dist(s, P.bed) < 0.15 && (s.visible || P.floor !== 'town')); });
    return { pass: town.length === 10 && away.length === 19 && !bad.length, detail: { residents: all.length, town: town.length, regions: away.length, bad }, errors: errs };
  },
  async windowsKept(b) {
    const D = await day(b), out = [];
    for (const id of Object.keys(D.places)) {
      const P = D.places[id];
      P.work.forEach((w, i) => {
        for (const s of D.samples.map(a => a.find(x => x.id === id))) {
          const m = Math.floor(s.minute) % 1440, from = w.from % 1440, to = w.to % 1440;
          const inWin = from < to ? m >= from && m < to : m >= from || m < to;
          if (!inWin) continue;
          const walking = i > 0 && ((m - from + 1440) % 1440) < w.walk + 2;   // the walk in from the last window, as the source walker does
          if (!walking && dist(s, w.at) > 1.2) out.push({ id, window: i, minute: m, x: s.x, z: s.z, kind: s.kind, phase: s.phase });
        }
      });
    }
    return { pass: !out.length && !D.errs.length, detail: { away: out.length, first: out.slice(0, 8) }, errors: D.errs };
  },
  async fullDayAll(b) {
    const D = await day(b), report = {};
    let ok = D.samples.length === 1440;
    const jumps = D.samples.filter((a, i) => i && ((Math.floor(a[0].minute) - Math.floor(D.samples[i - 1][0].minute) + 1440) % 1440) !== 1).length;
    for (const id of Object.keys(D.places)) {
      const ev_ = D.events[id], got = k => ev_.filter(e => e.kind === k && e.ok).length, missed = ev_.filter(e => !e.ok);
      const mine = D.samples.map(a => a.find(x => x.id === id)), stuck = Math.max(...mine.map(s => s.stuck)), walls = mine.filter(s => s.inWall).length;
      const r = { meals: got('meal'), privy: got('privy'), wash: got('wash'), moment: got('moment'), missed: missed.slice(0, 3), stuck, walls, navFails: D.navFails[id].length };
      report[id] = r;
      // the counts are for a 04:00-04:00 window, which fits Millbrook's wake times (04:00 at the earliest); the regions'
      // earlier risers can wake twice in it, so their counts are checked per day of their own by the region weeks (P21-P23)
      const counts = D.places[id].floor !== 'town' || (r.meals >= 2 && r.privy >= 2 && r.wash === 1 && r.moment === 1);
      if (!counts || missed.length || stuck >= 10 || walls || r.navFails) ok = false;
    }
    return { pass: ok && !jumps && !D.errs.length, detail: { minutes: D.samples.length, jumps, pinsSwitchedOff: D.pinned, report }, errors: D.errs };
  },
  // Review Focus 3: a save and reload while Dorran is in his doorway puts him on his route, never inside a wall
  async reloadInDoorway(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(2 * 1440 + 1080); }, [[30, 16]]);   // 18:00, by the smithy
    const crossing = await ev(p, () => { const L = window.__game.life.find(l => l.r.id === 'dorran'), th = L.home.door.threshold;
      for (let k = 0; k < 6000; k++) { window.__game.step(0.1); window.__vclock.advance(100); const t = L.t; if (Math.hypot(t.pos.x - th[0], t.pos.z - th[1]) < 0.4) return window.__t.res('dorran'); }
      return null; });
    if (!crossing) { await p.close(); return { pass: false, detail: 'never reached his doorway', errors: errs }; }
    await ev(p, () => { window.__game.save(); sessionStorage.setItem('det-keep', '1'); });
    await p.reload(); await p.waitForFunction(() => window.__game && window.__game.sim, null, { timeout: 90000 });
    await virtualStart(p); await p.evaluate(helpers);
    const after = await ev(p, () => { window.__game.load(); window.__t.place(30, 16); window.__t.run(0); window.__game.step(0.1); window.__vclock.advance(100); return window.__t.res('dorran'); });
    const later = await ev(p, () => window.__t.run(20, true).map(a => a.find(x => x.id === 'dorran')));
    await ev(p, () => sessionStorage.removeItem('det-keep')); await p.close();
    const walls = later.filter(s => s.inWall).length, end = later[later.length - 1];
    return { pass: !after.inWall && !walls && end.kind !== null && end.stuck < 10, detail: { crossing, after, end, walls }, errors: errs };
  },
  async doorAnchorsFree(b) {
    const { p, errs } = await page(b);
    const out = await ev(p, () => {
      const g = window.__game, bad = [];
      for (const L of g.life) {
        const H = L.home, floor = H.floor || 'town', grid = g.nav.grid(floor);   // P21-P23: each home on its own floor
        for (const k of ['approach', 'threshold', 'exit', 'wait']) if (!g.navLib.fits(grid, ...H.door[k])) bad.push(`${H.id} door ${k}`);
        for (const a of [L.r.anchors.bed, L.r.anchors.seat, L.r.anchors.privy, L.r.anchors.wash]) {
          const s = H.spots[a], to = s.approach || [s.x, s.z];
          const r = g.nav.route({ floor, x: H.door.approach[0], z: H.door.approach[1] }, { floor, x: to[0], z: to[1] });
          if (!r.ok) bad.push(`${a}: ${r.reason}`);
        }
      }
      return { homes: new Set(g.life.map(L => L.home.id)).size, town: new Set(g.life.filter(L => !L.home.floor).map(L => L.home.id)).size, bad };
    });
    await p.close();
    return { pass: out.town === 9 && out.homes === 22 && !out.bad.length, detail: out, errors: errs };
  },
  // Review Focus 2: Renn walks out of the barracks as Vole walks in. One doorway, one at a time, nobody stuck.
  async twoWayDoorway(b) {
    const runs = [];
    for (const end of [1786, 1787, 1788, 1789]) {
      const { p, errs } = await page(b);
      // FIXTURE (labelled): Vole's shift ends at 05:4x instead of 10:00 so his walk home meets Renn's walk out at 05:50
      // (P11: the drivers read their plans from the shared town planner, so the changed routine goes there too)
      await ev(p, end => { const L = window.__game.life.find(l => l.r.id === 'vole'), T = L.env.town; L.r = { ...L.r, work: [{ ...L.r.work[0], to: end }] }; L.plans.clear();
        T.rs.splice(T.rs.findIndex(r => r.id === 'vole'), 1, L.r); T.cache.clear(); }, end);
      await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(3 * 1440 + 330); }, [[9, 25]]);
      const out = await ev(p, () => {
        const g = window.__game, R = g.reservations, L = id => g.life.find(l => l.r.id === id), renn = L('renn'), vole = L('vole');
        let waited = [], holders = new Set(), maxStuck = 0;
        for (let k = 0; k < 400; k++) {                                     // 40 game minutes, a tenth at a time
          g.step(0.1); window.__vclock.advance(100);
          const h = R.holder('door:hh_watch_barracks', g.s.minutes); if (h) holders.add(h);
          for (const d of [renn, vole]) { if (d.t.holdAt) waited.push(d.r.id); maxStuck = Math.max(maxStuck, d.stuckMax); }
        }
        return { renn: window.__t.res('renn'), vole: window.__t.res('vole'), waited: [...new Set(waited)], holders: [...holders], maxStuck, gate: renn.workAt('stop:0') };
      });
      await p.close();
      runs.push({ end, ...out, errs });
    }
    const ok = r => Math.hypot(r.renn.x - r.gate.x, r.renn.z - r.gate.z) < 1.2 && r.vole.kind !== 'walk' && r.maxStuck < 10 && !r.errs.length;
    return { pass: runs.every(ok) && runs.some(r => r.waited.length), detail: runs.map(r => ({ end: r.end, renn: [r.renn.kind, r.renn.x, r.renn.z], vole: [r.vole.kind, r.vole.anchor], waited: r.waited, holders: r.holders, maxStuck: r.maxStuck })), errors: runs.flatMap(r => r.errs) };
  },
  // Review Focus 2: the barracks privy is held when Renn wants it; he waits outside it, then goes in. Never two inside.
  async sharedPrivy(b) {
    const { p, errs } = await page(b);
    const blk = await ev(p, () => window.__game.life.find(l => l.r.id === 'renn').plan(3).find(x => x.kind === 'privy'));
    await ev(p, ([pl, m]) => { window.__t.place(...pl); window.__t.clock(m); }, [[9, 25], blk.start - 3]);
    // FIXTURE (labelled reservation): Vole holds the barracks privy for the first six minutes of Renn's visit (P11:
    // getting out of bed takes two game minutes, so a shorter hold has lapsed before Renn reaches the privy)
    await ev(p, blk => window.__game.reservations.claim('hh_watch_barracks.privy', 'vole', blk.start - 3, blk.start + 6), blk);
    const samples = await ev(p, () => window.__t.run(14, true).map(a => a.find(x => x.id === 'renn')));
    const events = await ev(p, () => window.__game.life.find(l => l.r.id === 'renn').events.filter(e => e.kind === 'privy'));
    await p.close();
    const waitedVisible = samples.some(x => x.phase === 'wait' && x.visible && !x.hidden), inside = samples.some(x => x.hidden);   // only the privy hides a resident (the block may have moved on during the exit)
    return { pass: waitedVisible && inside && events.some(e => e.ok && e.minute >= blk.start + 6), detail: { blk, phases: samples.map(x => x.phase + (x.hidden ? '*' : '')), events }, errors: errs };
  },
  // Review Focus 1: the player stands in Bram's privy cubicle when he wants it. The door stays open, he waits outside.
  async playerInCubicle(b) {
    const { p, errs } = await page(b);
    const blk = await ev(p, () => window.__game.life.find(l => l.r.id === 'bram').plan(2).find(x => x.kind === 'privy' && x.start > 2 * 1440 + 1100));
    await ev(p, ([m]) => { window.__t.place(19.15, 12.1); window.__t.clock(m); }, [blk.start - 2]);
    const withPlayer = await ev(p, () => { const out = []; for (let k = 0; k < 10 && out.filter(x => x.phase === 'wait').length < 2; k++) { window.__t.run(1); out.push({ ...window.__t.res('bram'), door: window.__game.world.homes.hh_bakery.privyDoor.closed }); } return out; });
    await ev(p, () => window.__t.place(16.6, 9.5));
    const after = await ev(p, () => { const out = []; for (let k = 0; k < 3; k++) { window.__t.run(1); out.push({ ...window.__t.res('bram'), door: window.__game.world.homes.hh_bakery.privyDoor.closed }); } return out; });
    await p.close();
    const arrived = withPlayer.filter(x => x.kind === 'privy' && x.phase === 'wait');
    return { pass: arrived.length >= 2 && withPlayer.every(x => !x.door && !x.hidden) && after.some(x => x.hidden && x.door), detail: { blk, withPlayer: withPlayer.map(x => [x.phase, x.door]), after: after.map(x => [x.phase, x.hidden, x.door]) }, errors: errs };
  },
  // Review Focus 4: lure stage 1 starts while Fenn sleeps; he gets up and walks to his Tankard seat (never placed)
  async pinAtNight(b) {
    const { p, errs } = await page(b, 61, true);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(3 * 1440 + 120); }, [[-24, 4]]);
    const before = await ev(p, () => window.__t.res('fenn'));
    // FIXTURE (labelled quest stage): the lure quest is at stage 1
    await ev(p, () => { const g = window.__game; g.s.quests.lure = { stage: 1, state: 'active', startDay: Math.floor(g.s.minutes / 1440), doneDay: 0 }; });
    const walk = await ev(p, () => window.__t.run(40, true).map(a => a.find(x => x.id === 'fenn')));
    const seat = await ev(p, () => window.__game.life.find(l => l.r.id === 'fenn').workAt('stop:0'));
    await p.close();
    const jumps = walk.filter((x, i) => i && Math.hypot(x.x - walk[i - 1].x, x.z - walk[i - 1].z) > 2.0).length, end = walk[walk.length - 1];
    return { pass: before.kind === 'sleep' && !jumps && !walk.some(x => x.inWall) && Math.hypot(end.x - seat.x, end.z - seat.z) < 1.2, detail: { before: [before.kind, before.x, before.z], end, jumps, seat }, errors: errs };
  },
  // Review Focus 5: Petch walks home unseen (far); the player arrives beside his door mid-walk
  async nearFarDoorway(b) {
    const { p, errs } = await page(b);
    await ev(p, () => { window.__t.place(255, 10); window.__t.clock(3 * 1440 + 1080); window.__t.run(6); });
    const far = await ev(p, () => window.__t.res('petch'));
    await ev(p, () => window.__t.place(-4, -7.6));
    const near = await ev(p, () => { const out = []; for (let k = 0; k < 120; k++) { window.__game.step(0.1); window.__vclock.advance(100); out.push(window.__t.res('petch')); } return out; });
    await ev(p, () => window.__t.run(225));                                 // to 21:51
    const night = await ev(p, () => window.__t.res('petch')), bed = await ev(p, () => window.__t.places().petch.bed);
    await p.close();
    return { pass: !far.visible && !near.some(x => x.inWall) && night.kind === 'sleep' && dist(night, bed) < 0.15, detail: { far, firstNear: near[0], walls: near.filter(x => x.inWall).length, night }, errors: errs };
  },
  // a gate night: from 20:00 to 01:00 nobody takes an outdoor moment (across midnight too), and Renn (mq4 stage 1 pin)
  // holds the gate
  async gateNightShelter(b) {
    const { p, errs } = await page(b, 61, true);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(3 * 1440 + 1190); }, [SQUARE]);
    // FIXTURE (labelled quest flag and stage): the gate attack has started and mq4 is at stage 1
    await ev(p, () => { const g = window.__game; g.S.setFlag(g.s, 'gateStarted'); g.s.quests.mq4 = { stage: 1, state: 'active', startDay: Math.floor(g.s.minutes / 1440), doneDay: 0 }; });
    const samples = await ev(p, () => window.__t.run(310, true));
    const gate = await ev(p, () => window.__game.life.find(l => l.r.id === 'renn').workAt('stop:2'));
    await p.close();
    const outdoor = samples.flat().filter(x => x.kind === 'moment' && /moment\.doorstep$/.test(x.anchor));
    const renn = samples.map(a => a.find(x => x.id === 'renn')).filter(x => { const m = Math.floor(x.minute) % 1440; return m >= 1200 || m < 60; });
    const away = renn.filter(x => dist(x, gate) > 1.2);
    return { pass: !outdoor.length && renn.length > 280 && !away.length, detail: { outdoor: outdoor.slice(0, 5), rennSamples: renn.length, rennAway: away.slice(0, 3) }, errors: errs };
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await T[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 400), errors: [] }; }
    if (!r.pass || r.errors?.length) bad++;
    console.log(`${r.pass && !r.errors?.length ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail).slice(0, 2500)}${r.errors?.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`);
  }
  await b.close();
  console.log(`${names.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
