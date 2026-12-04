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
      work: L.r.work.map(w => ({ ...w, at: L.workAt(w.anchor) })), night: !!L.r.nightRole }])),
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
    const bad = all.filter(s => { const P = places[s.id];
      return P.night ? dist(s, P.work[0].at) > 1.0 : !(s.kind === 'sleep' && dist(s, P.bed) < 0.15 && s.visible); });
    return { pass: all.length === 10 && !bad.length, detail: { residents: all.length, bad }, errors: errs };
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
      if (r.meals < 2 || r.privy < 2 || r.wash !== 1 || r.moment !== 1 || missed.length || stuck >= 10 || walls || r.navFails) ok = false;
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
      const g = window.__game, grid = g.nav.grid('town'), bad = [];
      for (const L of g.life) {
        const H = L.home;
        for (const k of ['approach', 'threshold', 'exit', 'wait']) if (!g.navLib.fits(grid, ...H.door[k])) bad.push(`${H.id} door ${k}`);
        for (const a of [L.r.anchors.bed, L.r.anchors.seat, L.r.anchors.privy, L.r.anchors.wash]) {
          const s = H.spots[a], to = s.approach || [s.x, s.z];
          const r = g.nav.route({ floor: 'town', x: H.door.approach[0], z: H.door.approach[1] }, { floor: 'town', x: to[0], z: to[1] });
          if (!r.ok) bad.push(`${a}: ${r.reason}`);
        }
      }
      return { homes: new Set(g.life.map(L => L.home.id)).size, bad };
    });
    await p.close();
    return { pass: out.homes === 9 && !out.bad.length, detail: out, errors: errs };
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
