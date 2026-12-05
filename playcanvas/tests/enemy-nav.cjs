// P13: enemy navigation in the real places, in the running game on deterministic pages (det.cjs).
// FIXTURE SETUP ONLY uses test hooks: the player is placed (teleport) each step and kept alive and fed; enemies are spawned
// with the labelled tag 'p13' (or 'gate' for the gate's never-leashing attackers) through the game's own spawn and put in
// a chase; navigation is switched per fixture with the labelled hook __game.enemyNav(kinds). No enemy is moved by a test
// after its spawn. Each fixture runs with navigation off (the source) and then on, on the same page.
// Route cost is measured in real milliseconds (the page's performance.now is virtual), by wrapping the route queue and the
// area maps from the fixture (page instrumentation, not game code).
// Run: node playcanvas/tests/enemy-nav.cjs [fixture ...]   (env P13_OUT: where the JSON evidence goes)
const fs = require('fs');
const path = require('path');
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');
const OUT = process.env.P13_OUT || '/home/claude/evidence/p13/fixtures';

const helpers = () => {
  const g = window.__game, V = window.__vclock, RT = V.RT;
  // P14: these fixtures measure navigation with the source's perception (a chase that knows where you are), so enemy
  // senses (P14, playcanvas/tests/enemy-sense.cjs) are switched off for them through the labelled hook
  if (g.enemySense) g.enemySense([]);
  const DEF = { hound: 6.2, raider: 4.4, shade: 3.0, drowned: 2.5, imp: 5.0, wolf: 6.9, boar: 11.5, bandit: 4.0, hollow: 2.4, wight: 2.7, wisp: 3.6, crab: 4.8, smuggler: 4.3, pistoleer: 4.0 };
  // real-time instrumentation of route work and grid builds (the page clock is virtual)
  const cost = { routeMsMax: 0, routeTicks: 0, searchesMax: 0, buildMs: [], builds0: 0 };
  const q = g.enemies.nav.queue, qt = q.tick.bind(q);
  q.tick = () => { const t0 = RT.now(); const n = qt(); const ms = RT.now() - t0; cost.routeMsMax = Math.max(cost.routeMsMax, ms); cost.searchesMax = Math.max(cost.searchesMax, n); cost.routeTicks++; return n; };
  // each search, timed and counted (cells expanded), as it runs
  cost.searches = [];
  const qr = q.request.bind(q);
  q.request = (id, run) => qr(id, () => { const t0 = RT.now(); const r = run(); cost.searches.push([+(RT.now() - t0).toFixed(2), g.navLib.lastExpanded(), r.ok ? 'ok' : r.reason]); return r; });
  const maps = g.enemies.nav.maps, mg = maps.grid.bind(maps);
  maps.grid = (home, kind) => { const b = maps.builds, t0 = RT.now(); const r = mg(home, kind); if (maps.builds !== b) cost.buildMs.push(+(RT.now() - t0).toFixed(1)); return r; };
  window.__p13 = {
    cost,
    resetCost: () => { cost.routeMsMax = 0; cost.routeTicks = 0; cost.searchesMax = 0; cost.buildMs = []; cost.searches = []; },
    /** FIXTURE: keep the player fed and alive: wounds cleared (each heavy hit lowers max health until treated, and a
     *  fixture's hundreds of hits would otherwise end in a collapse) and health set to 100 before every step, so the
     *  damage taken in a step is 100 minus what is left */
    keep: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; g.s.wounds.length = 0; g.s.hp = 100; },
    clear: () => { for (const e of [...g.enemies.list]) g.enemies.remove(e); },
    spawn: (kind, x, z, tag = 'p13', elite = false) => {
      const e = g.enemies.spawn(kind, new g.THREE_V(x, 0, z), tag, elite);
      e.pos.set(x, 0, z); e.prevX = x; e.prevZ = z; e.lastX = x; e.lastZ = z; e.wanderTarget.copy(e.pos); e.state = 'chase'; e.t = 0; e.los = true;
      return e.id;
    },
    /** a standable point for kind on its grid near (x, z), or null */
    free: (home, kind, x, z) => { const gr = g.enemies.nav.maps.grid(home, kind); return g.navLib.blockedAt(gr, x, z) ? null : [x, z]; },
    /** The first pair (in a fixed scan) round `c` where the enemy's straight line to the player is blocked, both stand
     *  free, and the enemy's grid has a route between 1.3x the distance and 45 m. */
    hardPair: (c, kind, R = 24, tall = false) => {
      const gr = g.enemies.nav.maps.grid(c, kind), L = g.navLib;
      // with `tall`, a box taller than eye height must stand on the line too, so neither side can see the other
      const segBox = (a, b, x) => { let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]], lo = [x.minX, x.minZ], hi = [x.maxX, x.maxZ];
        for (let k = 0; k < 2; k++) { if (Math.abs(d[k]) < 1e-12) { if (a[k] <= lo[k] || a[k] >= hi[k]) return false; continue; } let u = (lo[k] - a[k]) / d[k], v = (hi[k] - a[k]) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false; } return true; };
      const sightBlocked = (a, b) => g.world.colliders.some(x => x.h >= 2 && segBox(a, b, x));
      for (let r = 8; r <= R; r += 2) for (let a = 0; a < 16; a++) {
        const P = [c[0] + Math.cos(a * Math.PI / 8) * r * 0.5, c[1] + Math.sin(a * Math.PI / 8) * r * 0.5];
        if (L.blockedAt(gr, P[0], P[1])) continue;
        for (let b = 0; b < 16; b++) {
          const S = [P[0] + Math.cos(b * Math.PI / 8) * r, P[1] + Math.sin(b * Math.PI / 8) * r];
          if (L.blockedAt(gr, S[0], S[1]) || L.clearLine(gr, S, P) || (tall && !sightBlocked(S, P))) continue;
          const res = L.findPath(gr, S, P);
          if (res.ok && res.length > r * 1.3 && res.length < 50) return { P, S, d: +r.toFixed(1), route: +res.length.toFixed(1) };
        }
      }
      return null;
    },
    /** An open pair round `c`: 12 m apart with the straight line clear on the kind's grid, and the lines 3 and 6 m to
     *  each side clear too (open ground: room for a strafing or circling enemy, no wall to hide behind). */
    openPair: (c, kind) => {
      const gr = g.enemies.nav.maps.grid(c, kind), L = g.navLib;
      for (let r = 0; r <= 30; r += 2) for (let a = 0; a < 16; a++) {
        const P = [c[0] + Math.cos(a * Math.PI / 8) * r, c[1] + Math.sin(a * Math.PI / 8) * r];
        for (let b = 0; b < 8; b++) {
          const u = [Math.cos(b * Math.PI / 4), Math.sin(b * Math.PI / 4)], S = [P[0] + u[0] * 12, P[1] + u[1] * 12], n = [-u[1] * 3, u[0] * 3];
          if ([0, 1, -1, 2, -2].every(k => L.clearLine(gr, [P[0] - u[0] * 6 + n[0] * k, P[1] - u[1] * 6 + n[1] * k], [S[0] + u[0] * 6 + n[0] * k, S[1] + u[1] * 6 + n[1] * k]))) return { P, S };
        }
      }
      return null;
    },
    /** D13, one matched encounter: from the fixture save (so the gameplay stream starts the same), one enemy of `kind`
     *  chasing from S, the player held at P with plenty of revolver rounds, firing whenever the enemy is in sight (the
     *  game's own aim hook and fire). Up to `secs`, or a second after the kill. */
    matchedRun: (kind, S, Pp, nav, secs, shoot = true) => {
      const P = window.__p13;
      g.load(); for (let i = 0; i < 3; i++) { g.step(0.1); V.advance(100); }
      g.enemyNav(nav ? [kind] : []); P.clear();
      g.teleport(Pp[0], Pp[1]); P.keep(); g.s.ammo.reserve = 500;
      const id = P.spawn(kind, S[0], S[1]), e = g.enemies.list.find(x => x.id === id);
      const shots0 = g.s.counters.shots ?? 0, hits0 = g.s.counters.hits ?? 0;
      // the enemy's own blows and shots, as the combat hook receives them (the place itself may hurt too: water, cold)
      let dealt = 0; const H = g.enemies.hooks, hp = H.hurtPlayer; H.hurtPlayer = (amt, src) => { dealt += amt; return hp(amt, src); };
      let hurt = 0, inSight = 0, windups = 0, kill = null, grind = 0, grindMax = 0, ask = 0, sec0 = [e.pos.x, e.pos.z], reached = false, firstSight = null;
      for (let k = 0; k < secs * 10; k++) {
        const t = k / 10;
        g.teleport(Pp[0], Pp[1]); P.keep();
        // FIXTURE: only this encounter's enemy (a place's own enemies, such as the chapel's, are spawned when the player is there)
        for (const x of [...g.enemies.list]) if (x !== e) g.enemies.remove(x);
        if (e.alive) {
          const eye = new g.THREE_V(Pp[0], 1.62, Pp[1]), d = e.center().sub(eye), dist = d.length();
          const h = g.enemies.raycast(eye, d.normalize(), dist + 0.5);
          if (h && h.e === e) { inSight++; if (firstSight === null) firstSight = t; if (shoot) { g.faceNearestEnemy(); g.fire(); } }
        }
        g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal();
        if (g.s.hp < 100) hurt += 100 - g.s.hp;
        if (!e.alive) { if (kill === null) kill = t; if (t - kill > 1) break; continue; }
        if (e.state === 'windup' && e.t < 0.11) windups++;
        if (Math.hypot(e.pos.x - Pp[0], e.pos.z - Pp[1]) < e.def.reach + 0.5) reached = true;
        if (e.moveAskT === g.now) ask++;
        if ((k + 1) % 10 === 0) { const net = Math.hypot(e.pos.x - sec0[0], e.pos.z - sec0[1]); if (ask === 10 && net < 0.05) { grind++; grindMax = Math.max(grindMax, grind); } else grind = 0; ask = 0; sec0 = [e.pos.x, e.pos.z]; }
      }
      H.hurtPlayer = hp;
      const out = { dealt: Math.round(dealt), hurt: Math.round(hurt), kill, firstSight, inSight: +(inSight / 10).toFixed(1), windups, shots: (g.s.counters.shots ?? 0) - shots0, hits: (g.s.counters.hits ?? 0) - hits0, reached, grindMax };
      P.clear(); g.enemyNav(null);
      return out;
    },
    /** Run `secs` of game time at normal speed with the player held at `at`; per enemy id, measure grinding (whole seconds
     *  asking to move every step with under 5 cm net), the largest step, ticks inside a collider, reaching the player,
     *  windups, reasons; `zones` are rectangles no enemy may enter (a home's shell). */
    run: (ids, secs, at, zones = [], line = null) => {
      const P = window.__p13, per = {};
      for (const id of ids) per[id] = { grind: 0, grindMax: 0, ask: 0, sec0: null, stepMax: 0, jumps: 0, inside: 0, reached: false, windups: 0, reasons: {}, inZone: 0, crossed: 0, last: null, hits: 0, kind: null, alive: true, returned: false };
      let hurt = 0; const c0 = g.s.stats.collapses, m0 = g.s.minutes;
      for (let k = 0; k < secs * 10; k++) {
        g.teleport(at[0], at[1]); P.keep();
        g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal();
        if (g.s.hp < 100) hurt += 100 - g.s.hp;
        for (const id of ids) {
          const e = g.enemies.list.find(x => x.id === id), m = per[id];
          if (!e || !e.alive) { m.alive = false; continue; }
          m.kind = e.kind;
          const x = e.pos.x, z = e.pos.z;
          if (m.last) { const d = Math.hypot(x - m.last[0], z - m.last[1]); m.stepMax = Math.max(m.stepMax, d); if (d > DEF[e.kind] * 0.1 * 1.5 + 1.4 + 0.1) m.jumps++; }
          if (line && m.last && Math.sign(z - line) !== Math.sign(m.last[1] - line)) m.crossed++;
          m.last = [x, z];
          if (g.world.colliders.some(b => b.h > 0.05 && x > b.minX + 0.02 && x < b.maxX - 0.02 && z > b.minZ + 0.02 && z < b.maxZ - 0.02)) m.inside++;
          if (zones.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3])) m.inZone++;
          if (Math.hypot(x - at[0], z - at[1]) < e.def.reach + 0.5) m.reached = true;
          if (e.state === 'windup' && e.t < 0.11) m.windups++;
          if (e.state === 'return') m.returned = true;
          if (e.navReason) m.reasons[e.navReason] = (m.reasons[e.navReason] || 0) + 1;
          if (m.sec0 === null) m.sec0 = [x, z];
          if (e.moveAskT === g.now) m.ask++;
          if ((k + 1) % 10 === 0) {
            const net = Math.hypot(x - m.sec0[0], z - m.sec0[1]);
            if (m.ask === 10 && net < 0.05) { m.grind++; m.grindMax = Math.max(m.grindMax, m.grind); } else m.grind = 0;
            m.ask = 0; m.sec0 = [x, z];
          }
        }
      }
      const out = {};
      for (const id of ids) { const m = per[id]; out[id] = { kind: m.kind, grindMax: m.grindMax, stepMax: +m.stepMax.toFixed(2), jumps: m.jumps, inside: m.inside, inZone: m.inZone, crossed: m.crossed, reached: m.reached, windups: m.windups, returned: m.returned, alive: m.alive, reasons: m.reasons }; }
      return { per: out, hurt: Math.round(hurt), collapsed: g.s.stats.collapses !== c0, minutes: +(g.s.minutes - m0).toFixed(1) };
    },
  };
};

/** One fixture: spawn `spawns` ([kind, x, z, tag?, elite?]) and hold the player at `at` for `secs`, with navigation
 *  off and then on (for `kinds`). */
async function both(p, f) {
  const r = {};
  for (const mode of ['off', 'on']) {
    r[mode] = await p.evaluate(([f, mode]) => {
      const g = window.__game, P = window.__p13;
      P.clear(); g.enemyNav(mode === 'on' ? f.kinds : []); P.resetCost();
      if (f.before) new Function('g', f.before)(g);
      g.teleport(f.at[0], f.at[1]);
      const ids = f.spawns.map(([k, x, z, tag, el]) => P.spawn(k, x, z, tag || 'p13', !!el));
      const res = P.run(ids, f.secs, f.at, f.zones || [], f.line ?? null);
      const S = P.cost.searches, top = S.slice().sort((a, b) => b[0] - a[0]);
      res.cost = { routeMsMax: +P.cost.routeMsMax.toFixed(2), searchesMax: P.cost.searchesMax, buildMs: P.cost.buildMs.slice(), grids: g.enemies.nav.maps.size,
        searches: S.length, searchMsMax: top[0]?.[0] ?? 0, expandMax: Math.max(0, ...S.map(x => x[1])), slowest: top.slice(0, 3) };
      if (f.after) res.after = new Function('g', f.after)(g);
      P.clear(); g.enemyNav(null);
      return res;
    }, [f, mode]);
  }
  return r;
}
const worst = (res, key) => Math.max(0, ...Object.values(res.per).map(m => m[key]));
const any = (res, key) => Object.values(res.per).some(m => m[key]);

const BARRACKS = [1.75, 6.75, 15.5, 23.5];
const FIXTURES = {
  behindSmithy: async p => {
    const f = { kinds: ['hound'], at: [31.5, 16], spawns: [['hound', 15, 16]], secs: 60 };
    const valid = await p.evaluate(() => { const gr = window.__game.enemies.nav.maps.grid([15, 16], 'hound'); return !window.__game.navLib.clearLine(gr, [15, 16], [31.5, 16]); });
    return { valid, ...(await both(p, f)) };
  },
  homeRefuge: async p => {
    // the first gate wave (4 hounds, 2 raiders), spawned as the gate spawns them, with the player inside the barracks
    const xs = [-11, -6, -1, 4, 8, 12];
    const f = { kinds: ['hound', 'raider'], at: [4.25, 19.5], zones: [BARRACKS], secs: 90,
      spawns: ['hound', 'hound', 'hound', 'hound', 'raider', 'raider'].map((k, i) => [k, xs[i], 60 + (i % 3) * 3, 'gate']) };
    return both(p, f);
  },
  gateWave: async p => {
    // the largest gate wave (3 raiders, 3 shades, 2 hounds), the player in the square by the well
    const kinds = ['raider', 'raider', 'raider', 'shade', 'shade', 'shade', 'hound', 'hound'];
    const f = { kinds: ['raider', 'shade', 'hound'], at: [1.5, 3], secs: 60, spawns: kinds.map((k, i) => [k, -12 + i * 3.4, 58 + (i % 4) * 2.5, 'gate']) };
    return both(p, f);
  },
  millGateShut: async p => {
    // the Old Mill's corridor gate shut between a hound and the player; then opened: the grids are rebuilt
    const gb = await p.evaluate(() => { const b = window.__game.world.millGate.box; return [b.minX, b.maxX, b.minZ, b.maxZ]; });
    const x0 = (gb[0] + gb[1]) / 2, zg = (gb[2] + gb[3]) / 2;
    const f = { kinds: ['hound'], at: [x0, zg - 5], line: zg, spawns: [['hound', x0, zg + 5]], secs: 40,
      before: 'g.world.closeMillGate();',
      after: 'const b0 = g.enemies.nav.maps.builds; g.world.openMillGate(); g.step(0.1); g.enemies.nav.maps.grid([0, -320], "hound"); const b1 = g.enemies.nav.maps.builds; g.world.closeMillGate(); return { rebuilt: b1 > b0 };' };
    return both(p, f);
  },
};
// the dungeons, the coast and the east: an automatic hard pair (the straight line blocked, a route that goes round)
const AREAS = {
  mineCorridor: { c: 'mine', kinds: ['hollow'] },
  chapelAisle: { c: 'chapel', kinds: ['drowned'] },
  barrowAnte: { c: 'barrow', kinds: ['wight'] },
  coastCove: { c: 'cove', kinds: ['smuggler', 'pistoleer'] },
  eastFold: { c: 'fold', kinds: ['wolf', 'boar'] },
};
for (const [name, a] of Object.entries(AREAS)) FIXTURES[name] = async p => {
  // candidate centres in that place, tried in order until one gives a hard pair
  const cs = await p.evaluate(c => { const w = window.__game.world; const vs = c === 'mine' ? [w.mine.spawn, w.mine.checkpoint, w.mine.deep, w.mine.origin] : c === 'chapel' ? [w.chapel.spawn, w.chapel.origin, w.chapel.checkpoint] : c === 'barrow' ? [w.barrow.hallMid, w.barrow.spawn, w.barrow.checkpoint] : c === 'cove' ? [w.sites.wreckers_cove] : [{ x: 138, z: -18 }]; return vs.map(v => [v.x, v.z]); }, a.c);
  const out = { centres: cs, pairs: {} };
  for (const kind of a.kinds) {
    let pair = null; for (const c of cs) { pair = await p.evaluate(([c, k]) => window.__p13.hardPair(c, k), [c, kind]); if (pair) break; }
    if (!pair) { out.pairs[kind] = null; continue; }
    out.pairs[kind] = { pair, ...(await both(p, { kinds: [kind], at: pair.P, spawns: [[kind, pair.S[0], pair.S[1]]], secs: 60 })) };
  }
  return out;
};
// D13: matched encounters per kind, navigation off and on, in open ground (where nothing may change) and behind an
// obstacle in the kind's own place
const HOME_OF = { hound: 'town', raider: 'town', shade: 'town', drowned: 'chapel', imp: 'chapel', wolf: 'fold', boar: 'fold', bandit: 'toll',
  hollow: 'mine', wight: 'barrow', wisp: 'barrow', crab: 'flats', smuggler: 'cove', pistoleer: 'cove' };
/** D13 rule (P13 ruling): with navigation, a kind behind an obstacle may threaten the player at most MATCH_CAP times what
 *  the same kind does in open ground over the same time (navigation restores the designed threat, never adds to it). */
const MATCH_CAP = 1.25;
/** Kinds that strafe or sidle round you: in open ground they still drift beside walls, where navigation acts, so their
 *  open runs are held to MATCH_CAP of the source rather than to an exact match. */
const STRAFERS = new Set(['shade', 'imp', 'bandit', 'pistoleer', 'crab']);
FIXTURES.matched = async p => {
  await p.evaluate(() => { const g = window.__game; g.teleport(31.5, 16); window.__p13.keep(); g.s.ammo.reserve = 500; g.save(); });
  const out = {};
  for (const [kind, place] of Object.entries(HOME_OF)) {
    const cs = await p.evaluate(c => { const w = window.__game.world; const vs = c === 'town' ? [{ x: 0, z: 2 }, { x: 24, z: 10 }] : c === 'chapel' ? [w.chapel.spawn, w.chapel.origin] : c === 'fold' ? [{ x: 138, z: -18 }, w.sites.brookfield] : c === 'toll' ? [w.sites.toll_tower] : c === 'mine' ? [w.mine.spawn, w.mine.checkpoint] : c === 'barrow' ? [w.barrow.hallMid, w.barrow.spawn] : c === 'flats' ? [w.sites.tidal_flats, w.sites.wreckers_cove, w.seacave.origin] : [w.sites.wreckers_cove, w.sites.saltway, w.sites.gull_tower]; vs.push({ x: 0, z: 2 }, { x: 24, z: 10 }); return vs.map(v => [v.x, v.z]); }, place);
    let hard = null, open = null;
    for (const c of cs) { hard ??= await p.evaluate(([c, k]) => window.__p13.hardPair(c, k, 24, true), [c, kind]); open ??= await p.evaluate(([c, k]) => window.__p13.openPair(c, k), [c, kind]); }
    const r = { place, pair: { hard, open } };
    for (const [enc, pair] of [['open', open], ['hard', hard]]) {
      if (!pair) { r[enc] = null; continue; }
      r[enc] = {};
      // passive: the player never fires (the enemy's whole threat over 60 s); fight: the player fires on sight (up to 120 s)
      for (const mode of ['passive', 'fight']) for (const nav of [false, true])
        r[enc][`${mode}-${nav ? 'on' : 'off'}`] = await p.evaluate(([k, S, P, nav, secs, shoot]) => window.__p13.matchedRun(k, S, P, nav, secs, shoot), [kind, pair.S, pair.P, nav, mode === 'passive' ? 60 : 120, mode === 'fight']);
    }
    out[kind] = r;
  }
  return out;
};
// Final review finding: a late campaign has wanderers at every site; with navigation for every enemy everywhere, the
// grids of more than ENEMY_NAV_MAX_GRIDS windows evicted each other every tick (960 builds a second, 47 s of real time
// per 10 s of play). Now only enemies near the player navigate, and at most one grid is built a tick.
FIXTURES.spread = async p => {
  return p.evaluate(() => {
    const g = window.__game, V = window.__vclock, RT = V.RT, P = window.__p13;
    P.clear(); g.enemyNav(null); g.teleport(0, 2);
    const b0 = g.enemyNavStats().builds, sites = Object.values(g.world.sites);
    for (const v of sites) for (const k of ['hound', 'raider']) g.enemies.spawn(k, v.clone(), 'p13');
    const wall = [];
    for (let s = 0; s < 3; s++) { const t0 = RT.now(); for (let k = 0; k < 100; k++) { g.teleport(0, 2); P.keep(); g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal(); } wall.push(Math.round(RT.now() - t0)); }
    const st = g.enemyNavStats(); P.clear();
    return { sites: sites.length, builds: st.builds - b0, grids: st.grids, wallMsPer10s: wall };
  });
};
FIXTURES.reloadMidChase = async p => {
  return p.evaluate(() => {
    const g = window.__game, P = window.__p13;
    const KEY = 'wards-of-millbrook-save-v1';
    g.save(); const keys0 = Object.keys(JSON.parse(localStorage.getItem(KEY))).sort();
    P.clear(); g.enemyNav(['hound']);
    const id = P.spawn('hound', 15, 16);
    const mid = P.run([id], 8, [31.5, 16]);
    g.save(); const raw = localStorage.getItem(KEY); const keys1 = Object.keys(JSON.parse(raw)).sort();
    const navWords = /agent|navReason|navKey|moveAsk|enemyNav/.test(raw);
    g.load(); for (let i = 0; i < 5; i++) { g.step(0.1); window.__vclock.advance(100); }
    const left = g.enemies.list.filter(e => e.tag === 'p13').length;
    P.clear();
    const id2 = P.spawn('hound', 15, 16);
    const after = P.run([id2], 60, [31.5, 16]);
    P.clear(); g.enemyNav(null);
    return { keys0, keys1, sameKeys: JSON.stringify(keys0) === JSON.stringify(keys1), navWords, left, mid: mid.per[id], after: after.per[id2] };
  });
};

const CHECKS = {
  behindSmithy: r => [r.valid, worst(r.off, 'grindMax') > 30 || 'the source does not grind here', worst(r.on, 'grindMax') <= 30, any(r.on, 'reached'), worst(r.on, 'jumps') === 0, worst(r.on, 'inside') === 0],
  homeRefuge: r => [worst(r.on, 'inZone') === 0, worst(r.on, 'grindMax') <= 30, worst(r.on, 'jumps') === 0, worst(r.on, 'inside') === 0],
  gateWave: r => [r.on.cost.searchesMax <= 1 /* ENEMY_NAV_SEARCHES_PER_TICK */, worst(r.on, 'grindMax') <= 30, worst(r.on, 'jumps') === 0, worst(r.on, 'inside') === 0, any(r.on, 'reached')],
  millGateShut: r => [worst(r.on, 'crossed') === 0, worst(r.on, 'grindMax') <= 30, r.on.after?.rebuilt === true, worst(r.on, 'inside') === 0],
  reloadMidChase: r => [r.sameKeys, !r.navWords, r.after.grindMax <= 30],
  spread: r => [r.builds <= 8, Math.max(...r.wallMsPer10s) < 5000],
  // every kind had both encounters; in open ground navigation changes nothing; behind an obstacle it never grinds
  matched: r => Object.entries(r).filter(([k]) => k !== 'verdict').flatMap(([k, x]) => [!!x.open && !!x.hard,
    !x.open ? false : STRAFERS.has(k) ? x.open['passive-on'].dealt <= MATCH_CAP * Math.max(1, x.open['passive-off'].dealt) && x.open['passive-on'].grindMax <= 30
      : JSON.stringify(x.open['passive-on']) === JSON.stringify(x.open['passive-off']) && JSON.stringify(x.open['fight-on']) === JSON.stringify(x.open['fight-off']),
    x.hard ? x.hard['passive-on'].grindMax <= 30 && x.hard['fight-on'].grindMax <= 30 : false]),
};
for (const name of Object.keys(AREAS)) CHECKS[name] = r => Object.values(r.pairs).flatMap(x => x ? [worst(x.on, 'grindMax') <= 30, worst(x.on, 'jumps') === 0, worst(x.on, 'inside') === 0, any(x.on, 'reached')] : [false]);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const want = process.argv.slice(2), names = want.length ? want : Object.keys(FIXTURES);
  const browser = await launch();
  const { p, errs } = await detPage(browser, 1301);
  await virtualStart(p);
  await p.evaluate(helpers);
  let fails = 0;
  for (const name of names) {
    const t0 = Date.now();
    const r = await FIXTURES[name](p);
    // every run kept the player standing: no collapse, and the clock moved only by the run's own time
    const runs = name === 'matched' ? [] : [r.off, r.on, ...Object.values(r.pairs || {}).flatMap(x => x ? [x.off, x.on] : [])].filter(Boolean);
    const sane = runs.every(x => !x.collapsed && x.minutes <= 2 * 90 + 1);
    const checks = [...CHECKS[name](r), sane], ok = checks.every(c => c === true);
    if (!ok) fails++;
    fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(r, null, 1));
    const brief = x => x && x.per ? Object.values(x.per).map(m => `${m.kind}:g${m.grindMax}${m.reached ? 'R' : ''}${m.returned ? 'r' : ''}${m.inZone ? `Z${m.inZone}` : ''}${m.crossed ? `X${m.crossed}` : ''}${Object.keys(m.reasons).length ? '[' + Object.keys(m.reasons).join('/') + ']' : ''}`).join(' ') + ` hurt ${x.hurt} cost ${JSON.stringify(x.cost)}` : '';
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${((Date.now() - t0) / 1000).toFixed(0)}s) checks ${JSON.stringify(checks)}`);
    if (r.off) { console.log('     off', brief(r.off)); console.log('     on ', brief(r.on)); }
    if (r.pairs) for (const [k, x] of Object.entries(r.pairs)) { console.log(`     ${k} pair ${JSON.stringify(x?.pair)}`); if (x) { console.log('     off', brief(x.off)); console.log('     on ', brief(x.on)); } }
    if (process.env.P13_DEBUG) console.log('     state', JSON.stringify(await p.evaluate(() => { const g = window.__game; return { modal: g.modalOpen(), prompt: g.prompt?.(), minutes: g.s.minutes, hp: g.s.hp, gameover: g.s.gameover, dungeon: g.world.dungeon }; })));
    if (name === 'matched') {
      for (const [k, x] of Object.entries(r)) for (const enc of ['open', 'hard']) if (x[enc]) for (const mode of ['passive', 'fight']) {
        const f = m => `dealt ${m.dealt} hurt ${m.hurt} kill ${m.kill ?? '-'} sight ${m.firstSight ?? '-'}/${m.inSight}s windups ${m.windups} shots ${m.shots} grind ${m.grindMax}${m.reached ? ' R' : ''}`;
        console.log(`     ${k.padEnd(9)} ${enc} ${mode.padEnd(7)} off: ${f(x[enc][mode + '-off'])} | on: ${f(x[enc][mode + '-on'])}`);
      } else console.log(`     ${k} ${enc}: no pair`);
      // the ruling per kind: navigation on where the obstacle encounter's threat stays within MATCH_CAP of open ground
      const verdict = {};
      for (const [k, x] of Object.entries(r)) {
        if (!x.open || !x.hard) { verdict[k] = 'off: no matched pair'; continue; }
        const o = x.open['passive-on'], h = x.hard['passive-on'], cap = Math.max(o.dealt, 1) * MATCH_CAP;
        verdict[k] = h.grindMax > 30 ? 'off: grinds' : h.dealt > cap ? `off: ${h.dealt} dealt behind cover > ${MATCH_CAP} x ${o.dealt} in the open` : `on: ${h.dealt} dealt behind cover vs ${o.dealt} in the open (source ${x.hard['passive-off'].dealt})`;
      }
      console.log('     verdict', JSON.stringify(verdict, null, 1).replace(/\n/g, '\n     '));
      r.verdict = verdict;
    }
    if (name === 'spread') console.log('     ', JSON.stringify(r));
    if (name === 'reloadMidChase') console.log('     ', JSON.stringify({ sameKeys: r.sameKeys, navWords: r.navWords, left: r.left, mid: r.mid.grindMax, after: r.after }));
  }
  if (errs.length) { console.log('page errors:', errs); fails++; }
  console.log(fails ? `${fails} fixture(s) failed` : 'all fixtures passed');
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
