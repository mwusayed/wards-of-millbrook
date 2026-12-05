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
    hardPair: (c, kind, R = 24) => {
      const gr = g.enemies.nav.maps.grid(c, kind), L = g.navLib;
      for (let r = 8; r <= R; r += 2) for (let a = 0; a < 16; a++) {
        const P = [c[0] + Math.cos(a * Math.PI / 8) * r * 0.5, c[1] + Math.sin(a * Math.PI / 8) * r * 0.5];
        if (L.blockedAt(gr, P[0], P[1])) continue;
        for (let b = 0; b < 16; b++) {
          const S = [P[0] + Math.cos(b * Math.PI / 8) * r, P[1] + Math.sin(b * Math.PI / 8) * r];
          if (L.blockedAt(gr, S[0], S[1]) || L.clearLine(gr, S, P)) continue;
          const res = L.findPath(gr, S, P);
          if (res.ok && res.length > r * 1.3 && res.length < 50) return { P, S, d: +r.toFixed(1), route: +res.length.toFixed(1) };
        }
      }
      return null;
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
    const runs = [r.off, r.on, ...Object.values(r.pairs || {}).flatMap(x => x ? [x.off, x.on] : [])].filter(Boolean);
    const sane = runs.every(x => !x.collapsed && x.minutes <= 2 * 90 + 1);
    const checks = [...CHECKS[name](r), sane], ok = checks.every(c => c === true);
    if (!ok) fails++;
    fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(r, null, 1));
    const brief = x => x && x.per ? Object.values(x.per).map(m => `${m.kind}:g${m.grindMax}${m.reached ? 'R' : ''}${m.returned ? 'r' : ''}${m.inZone ? `Z${m.inZone}` : ''}${m.crossed ? `X${m.crossed}` : ''}${Object.keys(m.reasons).length ? '[' + Object.keys(m.reasons).join('/') + ']' : ''}`).join(' ') + ` hurt ${x.hurt} cost ${JSON.stringify(x.cost)}` : '';
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${((Date.now() - t0) / 1000).toFixed(0)}s) checks ${JSON.stringify(checks)}`);
    if (r.off) { console.log('     off', brief(r.off)); console.log('     on ', brief(r.on)); }
    if (r.pairs) for (const [k, x] of Object.entries(r.pairs)) { console.log(`     ${k} pair ${JSON.stringify(x?.pair)}`); if (x) { console.log('     off', brief(x.off)); console.log('     on ', brief(x.on)); } }
    if (process.env.P13_DEBUG) console.log('     state', JSON.stringify(await p.evaluate(() => { const g = window.__game; return { modal: g.modalOpen(), prompt: g.prompt?.(), minutes: g.s.minutes, hp: g.s.hp, gameover: g.s.gameover, dungeon: g.world.dungeon }; })));
    if (name === 'reloadMidChase') console.log('     ', JSON.stringify({ sameKeys: r.sameKeys, navWords: r.navWords, left: r.left, mid: r.mid.grindMax, after: r.after }));
  }
  if (errs.length) { console.log('page errors:', errs); fails++; }
  console.log(fails ? `${fails} fixture(s) failed` : 'all fixtures passed');
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
