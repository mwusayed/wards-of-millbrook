// P15/P16: help calls, fear, cover and the single payout in the running game, on deterministic pages (det.cjs).
// FIXTURE SETUP ONLY uses test hooks: the player is placed (teleport) and kept fed and standing; enemies are spawned with
// the labelled tag 'p15' through the game's own spawn; the switches are set with the labelled hook __game.enemyAI and
// always put back to the shipped flags; a tall wall (2.5 m) is added to the colliders by the fixtures that need one; an
// enemy's health is set directly where a fixture needs it below the fear threshold.
// Every fixture runs with its switch off and on; the off run is the control.
// Run: node playcanvas/tests/enemy-ai.cjs [fixture ...]   (env P15_OUT: where the JSON evidence goes)
const fs = require('fs');
const path = require('path');
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');
const OUT = process.env.P15_OUT || '/home/claude/evidence/p15/fixtures';

const helpers = () => {
  const g = window.__game, V = window.__vclock;
  window.__p15 = {
    keep: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; g.s.wounds.length = 0; g.s.hp = 100; g.s.stamina = 100; g.s.ammo.reserve = 500; },
    clear: () => { for (const e of [...g.enemies.list]) g.enemies.remove(e); },
    spawn: (kind, x, z) => { const e = g.enemies.spawn(kind, new g.THREE_V(x, 0, z), 'p15'); e.pos.set(x, 0, z); e.prevX = e.lastX = x; e.prevZ = e.lastZ = z; e.wanderTarget.copy(e.pos); e.state = 'idle'; return e; },
    step: (n = 1, each) => { for (let i = 0; i < n; i++) { window.__p15.keep(); g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal(); if (each) each(i); } },
    openSpot: (r = 36) => { for (let x = 60; x < 260; x += 8) for (let z = -100; z < 120; z += 8) if (!g.world.colliders.some(b => b.h > 0.05 && b.maxX > x - r && b.minX < x + r && b.maxZ > z - r && b.minZ < z + r)) return [x, z]; return null; },
    wall: (x0, x1, z0, z1) => { const b = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: 2.5 }; g.world.colliders.push(b); return b; },
    drop: b => { const i = g.world.colliders.indexOf(b); if (i >= 0) g.world.colliders.splice(i, 1); },
    set: (calls, fear, cover) => g.enemyAI({ calls, fear, cover }),
    reset: () => { g.enemyAI(null); g.enemySense(null); },
  };
};

const F = {
  // hound A sees the player 10 m off; hound B, 14 m from A, is walled off and cannot see the player. With calls on, B goes
  // to where A saw the player (investigate) and never chases from the call alone; with calls off it does not move to it.
  callOutOfSight: p => p.evaluate(() => {
    const g = window.__game, P = window.__p15, out = {};
    const [x, z] = P.openSpot();
    for (const on of [false, true]) {
      P.clear(); P.set(on, false, false); g.enemySense(['hound']);
      const w = P.wall(x - 6, x + 6, z - 13, z - 12);
      g.teleport(x, z, 0); P.keep();
      const A = P.spawn('hound', x, z - 10), B = P.spawn('hound', x, z - 24);
      const bStates = new Set(); let bLosEver = false, firstInv = null;
      P.step(20, () => { bStates.add(B.state); if (B.los) bLosEver = true; if (!firstInv && B.state === 'investigate') firstInv = { goal: B.heard ? [+(B.heard.x - x).toFixed(2), +(B.heard.z - z).toFixed(2)] : null, losBefore: bLosEver }; });
      out[on ? 'on' : 'off'] = { aStates: A.state, bStates: [...bStates], firstInv, bLosEver };
      P.drop(w);
    }
    P.clear(); P.reset();
    const inv = out.on.firstInv;
    out.ok = !out.off.bStates.includes('investigate') && !!inv && !inv.losBefore && Math.hypot(inv.goal[0], inv.goal[1]) < 1.5;
    return out;
  }),
  // a raider at 19% health 8 m from the player: with fear on it heads home and never winds up, and does not heal on
  // reaching home; with fear off it fights.
  fearRetreat: p => p.evaluate(() => {
    const g = window.__game, P = window.__p15, out = {};
    const [x, z] = P.openSpot();
    for (const on of [false, true]) {
      P.clear(); P.set(false, on, false); g.enemySense(['raider']);
      g.teleport(x, z, 0); P.keep();
      const e = P.spawn('raider', x, z - 8); e.home.set(x, 0, z - 30); e.hp = e.def.hp * 0.19; const hp0 = e.hp;
      const st = new Set(); P.step(150, () => st.add(e.state));
      out[on ? 'on' : 'off'] = { states: [...st], windup: st.has('windup'), fleeing: e.fear.fleeing, retreated: e.retreated, hpGain: +(e.hp - hp0).toFixed(2), home: +Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z).toFixed(1) };
    }
    P.clear(); P.reset();
    out.ok = out.off.windup && !out.on.windup && out.on.states.includes('return') && out.on.retreated && out.on.hpGain <= 0 && out.on.home < 3;
    return out;
  }),
  // a wight at 5% health never flees, fear on or off
  undeadNoFear: p => p.evaluate(() => {
    const g = window.__game, P = window.__p15;
    const [x, z] = P.openSpot(); P.clear(); P.set(false, true, false); g.enemySense(['wight']);
    g.teleport(x, z, 0); P.keep(); const e = P.spawn('wight', x, z - 6); e.hp = e.def.hp * 0.05;
    P.step(30); const r = { fleeing: e.fear.fleeing, state: e.state };
    P.clear(); P.reset();
    return { ...r, ok: !r.fleeing };
  }),
  // a bandit 12 m off with a tall wall beside it: with cover on it takes a point the player cannot see, then comes out and
  // fires with its normal windup; with cover off it never takes cover. No windup is ever started while hidden.
  coverBandit: p => p.evaluate(() => {
    const g = window.__game, P = window.__p15, out = {};
    const [x, z] = P.openSpot();
    for (const on of [false, true]) {
      P.clear(); P.set(false, false, on); g.enemySense(['bandit']);
      g.s.minutes = Math.floor(g.s.minutes / 1440) * 1440 + 12 * 60;   // P17: midday, so no campfire habit moves the bandit first
      // a long wall 1.1 m from the bandit's spot: from a hair's different spot (its wander draws follow the game seed, which
      // moves with anything world building creates) the ring point behind it is still clear of it and hidden. P16's
      // shorter wall at 1.5 m left that point touching the wall from some spots (not reachable: no cover)
      const w = P.wall(x - 3.9, x - 3.1, z - 16, z - 8);
      g.teleport(x, z, 0); P.keep();
      const e = P.spawn('bandit', x - 2, z - 12);
      e.pos.set(x - 2, 0, z - 12); e.wanderTarget.copy(e.pos);   // exactly at its spot: the spawn's random offset depends on the game seed
      let tookCover = false, windups = 0, hiddenWindup = 0; let prev = e.state;
      P.step(120, () => { if (e.coverPt) tookCover = true; if (e.state === 'windup' && prev !== 'windup') { windups++; if (!e.los) hiddenWindup++; } prev = e.state; });
      out[on ? 'on' : 'off'] = { tookCover, windups, hiddenWindup, coverPt: e.coverPt ? [+(e.coverPt.x - x).toFixed(2), +(e.coverPt.z - z).toFixed(2)] : null };
      P.drop(w);
    }
    P.clear(); P.reset();
    out.ok = !out.off.tookCover && out.on.tookCover && out.on.windups > 0 && out.on.hiddenWindup === 0;
    return out;
  }),
  // a fear-retreated raider killed, then hit again while dead, then the same enemy reported killed again: one payout.
  killAfterRetreatPaysOnce: p => p.evaluate(() => {
    const g = window.__game, P = window.__p15;
    const [x, z] = P.openSpot(); P.clear(); P.set(false, true, false); g.enemySense(['raider']);
    g.teleport(x, z, 0); P.keep(); const e = P.spawn('raider', x, z - 8); e.hp = e.def.hp * 0.19;
    P.step(10);
    const H = g.enemies.hooks, k = H.killed; let kills = 0; H.killed = en => { kills++; return k(en); };
    const crowns0 = g.s.crowns;
    g.enemies.damage(e, 9999, 100, undefined, 'bullet'); g.enemies.damage(e, 9999, 100.1, undefined, 'bullet');
    e.alive = true; e.hp = 1; g.enemies.damage(e, 9999, 100.2, undefined, 'bullet');   // a forced second death of the same enemy
    H.killed = k; const r = { retreated: e.retreated, kills, crownDelta: g.s.crowns - crowns0 };
    P.clear(); P.reset();
    return { ...r, ok: r.kills === 1 };
  }),
  // Owner decision (13 Dec 2026): pack roles on. Three hounds close on the player in the open: exactly one presses, at most
  // PACK_FLANK_SLOTS flank, every flanker heads for its own point, and the pack still reaches and bites.
  packRoles: p => p.evaluate(() => {
    const P = window.__p15, g = window.__game, [x, z] = P.openSpot();
    g.teleport(x, z); P.clear(); g.enemyAI({ calls: true, fear: true, cover: true, roles: true }); g.enemySense(['hound']);
    const hs = [P.spawn('hound', x + 9, z), P.spawn('hound', x + 10, z + 2), P.spawn('hound', x + 10, z - 2)];
    let maxPress = 0, maxFlank = 0, flankSeen = false, hurt = 0, hp0 = g.s.hp, bad = 0, flankTicks = 0;
    P.step(150, () => {
      const roles = hs.filter(h => h.hp > 0).map(h => h.packRole);
      maxPress = Math.max(maxPress, roles.filter(r => r === 'pressure').length);
      maxFlank = Math.max(maxFlank, roles.filter(r => r === 'flank').length);
      for (const h of hs) if (h.packRole === 'flank') { flankSeen = true; flankTicks++; if (!h.packPoint) bad++; }
      if (g.s.hp < hp0) hurt++; hp0 = g.s.hp; g.s.hp = Math.max(g.s.hp, 60);
    });
    P.clear(); P.reset();
    return { ok: maxPress === 1 && maxFlank <= 2 && flankSeen && bad <= 0.05 * flankTicks && hurt > 0, maxPress, maxFlank, flankSeen, bad, flankTicks, hurt };   // a flanker may wait a tick for its point
  }),
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(F);
  const browser = await launch();
  const { p, errs } = await detPage(browser, 1501);
  await virtualStart(p, { reseed: true });   // the game starts from the same stream on every build (as trace.cjs RESEED=1): world building's own draws differ
  await p.evaluate(helpers);
  let fails = 0;
  for (const n of names) {
    const r = await F[n](p);
    fs.writeFileSync(path.join(OUT, `${n}.json`), JSON.stringify(r, null, 1));
    if (!r.ok) fails++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r).slice(0, 700)}`);
  }
  if (errs.length) { console.log('page errors:', errs); fails++; }
  console.log(`${names.length - fails} passed, ${fails} failed`);
  await browser.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
