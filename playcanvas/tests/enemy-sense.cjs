// P14: enemy senses in the running game, on deterministic pages (det.cjs).
// FIXTURE SETUP ONLY uses test hooks: the player is placed (teleport) and kept fed and standing; enemies are spawned with
// the labelled tag 'p14' through the game's own spawn; senses are switched with the labelled hook __game.enemySense;
// a low wall (1.45 m: it blocks a hound's sight, not sound) is added to the colliders by the fixtures that need one; a hidden move is
// a teleport. The player's sounds are the game's own: real shots (__game.fire) and real footsteps from held keys.
// Run: node playcanvas/tests/enemy-sense.cjs [fixture ...]   (env P14_OUT: where the JSON evidence goes)
const fs = require('fs');
const path = require('path');
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');
const OUT = process.env.P14_OUT || '/home/claude/evidence/p14/fixtures';

const helpers = () => {
  const g = window.__game, V = window.__vclock, RT = V.RT;
  window.__p14 = {
    keep: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; g.s.wounds.length = 0; g.s.hp = 100; g.s.stamina = 100; g.s.ammo.reserve = 500; },
    clear: () => { for (const e of [...g.enemies.list]) g.enemies.remove(e); },
    spawn: (kind, x, z, state = 'idle') => { const e = g.enemies.spawn(kind, new g.THREE_V(x, 0, z), 'p14'); e.pos.set(x, 0, z); e.prevX = e.lastX = x; e.prevZ = e.lastZ = z; e.wanderTarget.copy(e.pos); e.state = state; e.t = 0; return e; },
    key: (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code })),
    step: (n = 1, each) => { for (let i = 0; i < n; i++) { window.__p14.keep(); g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal(); if (each) each(i); } },
    /** an open spot: no collider within r of it, from a fixed scan of the Vale east of the town */
    openSpot: (r = 36) => { for (let x = 60; x < 260; x += 8) for (let z = -100; z < 120; z += 8) if (!g.world.colliders.some(b => b.h > 0.05 && b.maxX > x - r && b.minX < x + r && b.maxZ > z - r && b.minZ < z + r)) return [x, z]; return null; },
    lowWall: (x0, x1, z) => { const b = { minX: x0, maxX: x1, minZ: z - 0.1, maxZ: z + 0.1, h: 1.45 }; g.world.colliders.push(b); return b; },
    drop: b => { const i = g.world.colliders.indexOf(b); if (i >= 0) g.world.colliders.splice(i, 1); },
    trace: e => ({ state: e.state, x: +e.pos.x.toFixed(2), z: +e.pos.z.toFixed(2), goal: e.goal ? [+e.goal.x.toFixed(2), +e.goal.z.toFixed(2)] : null, tell: e.tell, heard: e.heard ? [+e.heard.x.toFixed(2), +e.heard.z.toFixed(2)] : null }),
    RT,
  };
};

const F = {
  // a real shot in the open, 25 m from an idle raider that cannot see that far (sight 22): it goes to the shot
  shotHeard: p => p.evaluate(() => {
    const g = window.__game, P = window.__p14; P.clear(); g.enemySense(['raider']);
    // the player faces away (yaw pi: toward +z), so the shot itself never hits the raider 25 m behind
    const [x, z] = P.openSpot(); g.teleport(x, z, Math.PI); P.keep(); const e = P.spawn('raider', x, z - 25);
    P.step(3); g.fire(); const shotAt = [+g.player.pos.x.toFixed(2), +g.player.pos.z.toFixed(2)];
    const seen = []; P.step(4, () => seen.push(P.trace(e)));
    P.clear(); g.enemySense(null);
    const inv = seen.find(s => s.state === 'investigate');
    return { shotAt, firstInvestigate: inv, states: [...new Set(seen.map(s => s.state))], ok: !!inv && Math.hypot(inv.goal[0] - shotAt[0], inv.goal[1] - shotAt[1]) < 0.1 };
  }),
  // footsteps behind a low wall (1.45 m: above the 1.4 m a hound looks at, so it hides the player wherever the wandering
  // hound stands; below the 1.5 m wall rule, so sound passes):
  // walking 5 m off is not heard; running 6 m off is
  footsteps: p => p.evaluate(() => {
    const g = window.__game, P = window.__p14, out = {};
    const [x, z] = P.openSpot(); const wall = P.lowWall(x - 34, x + 34, z - 3);   // long enough that the player stays behind it
    for (const [mode, d] of [['walk', 5], ['run', 6]]) {
      P.clear(); g.enemySense(['hound']); g.teleport(x - 8, z, Math.PI / 2); P.keep(); P.step(1); g.sounds.expire(1e9);   // one still step: the footstep timer starts afresh
      const e = P.spawn('hound', x - 4, z - d);   // across the wall
      const n0 = g.sounds.size; let kinds = new Set(), st = new Set();
      P.key('KeyW', true); if (mode === 'run') P.key('ShiftLeft', true);
      const pp = [], dbg = []; P.step(20, (i) => { st.add(e.state); pp.push([+(g.player.pos.x - x).toFixed(1), +(g.player.pos.z - z).toFixed(1)]); if (i < 8) dbg.push([i, e.state, g.sounds.size, g.enemies.sensePasses, e.los, +(e.pos.x - x).toFixed(1), +(e.pos.z - z).toFixed(1)]); });
      P.key('KeyW', false); P.key('ShiftLeft', false);
      out[mode] = { distance: d, states: [...st], heard: !!e.heard, losEver: st.has('alert'), path: [pp[0], pp[9], pp[19]], dbg };
    }
    P.drop(wall); P.clear(); g.enemySense(null);
    out.ok = !out.walk.heard && out.run.heard;
    return out;
  }),
  // seen at the smithy's south-west corner, then gone (a hidden move) into the alley behind it: the hound goes to the
  // corner, searches and goes back to its idle; it never comes near where the player is
  behindCover: p => p.evaluate(() => {
    const g = window.__game, P = window.__p14; P.clear(); g.enemySense(['hound']);
    g.teleport(19, 9, 0); P.keep(); const e = P.spawn('hound', 8, 9);
    const tr = []; P.step(12, () => tr.push(P.trace(e)));
    const sawAt = e.lastSeen ? [+e.lastSeen.x.toFixed(2), +e.lastSeen.z.toFixed(2)] : null;
    let near = Infinity; const after = [];
    for (let k = 0; k < 300; k++) { g.teleport(31.5, 16); P.step(1); after.push(P.trace(e)); near = Math.min(near, Math.hypot(e.pos.x - 31.5, e.pos.z - 16)); }
    const states = [...new Set(after.map(s => s.state))], last = after[after.length - 1];
    const goalOnPlayer = after.some(s => s.state === 'chase' && s.goal && Math.hypot(s.goal[0] - 31.5, s.goal[1] - 16) < 1);
    P.clear(); g.enemySense(null);
    return { sawAt, states, last, nearest: +near.toFixed(1), goalOnPlayer, ok: !!sawAt && states.includes('search') && last.state === 'idle' && near > 3 && !goalOnPlayer };
  }),
  // one shot: six raiders 25 m round the player hear it, two at 32 m do not
  manyListeners: p => p.evaluate(() => {
    const g = window.__game, P = window.__p14; P.clear(); g.enemySense(['raider']);
    const [x, z] = P.openSpot(); g.teleport(x, z, 0); P.keep(); g.player.pitch = 1.2;   // the shot goes into the sky
    const near = [0, 1, 2, 3, 4, 5].map(k => P.spawn('raider', x + Math.cos(k * 1.047) * 25, z + Math.sin(k * 1.047) * 25));
    const far = [0, 1].map(k => P.spawn('raider', x + Math.cos(0.5 + k * 3.14) * 32, z + Math.sin(0.5 + k * 3.14) * 32));
    P.step(1); g.fire(); P.step(3);
    const r = { near: near.map(e => !!e.heard), far: far.map(e => !!e.heard), passes: g.enemies.sensePasses };
    P.clear(); g.enemySense(null);
    return { ...r, ok: r.near.every(Boolean) && !r.far.some(Boolean) };
  }),
  // a searching enemy counts as "enemies on you" for fast travel, as a chasing one does
  travelBlockedWhileSearched: p => p.evaluate(() => {
    const g = window.__game, P = window.__p14; P.clear(); g.enemySense(['hound']);
    g.teleport(0, 2, 0); P.keep(); const e = P.spawn('hound', 6, 20); e.state = 'search'; e.searchC.set(6, 0, 20); e.searchTick = 0; e.searchK = 0; e.searchT = 0;
    const msg = g.travelBlock(); P.clear(); g.enemySense(null);
    return { msg, ok: msg === 'Not with enemies on you.' };
  }),
  // a save in the middle of a search: the save's keys are the same, no sense word in it; after the load nothing breaks
  reloadMidSearch: p => p.evaluate(() => {
    const g = window.__game, P = window.__p14, KEY = 'wards-of-millbrook-save-v1';
    P.clear(); g.save(); const k0 = Object.keys(JSON.parse(localStorage.getItem(KEY))).sort();
    g.enemySense(['hound']); g.teleport(19, 9, 0); P.keep(); const e = P.spawn('hound', 8, 9); P.step(12); g.teleport(31.5, 16); P.step(30);
    const mid = e.state; g.save(); const raw = localStorage.getItem(KEY), k1 = Object.keys(JSON.parse(raw)).sort();
    g.load(); P.step(5); const left = g.enemies.list.filter(x => x.tag === 'p14').length; P.clear(); g.enemySense(null);
    return { mid, sameKeys: JSON.stringify(k0) === JSON.stringify(k1), words: /lastSeen|heard|searchC|tellMark|pendingHeard/.test(raw), left, ok: JSON.stringify(k0) === JSON.stringify(k1) && !/lastSeen|heard|searchC|tellMark|pendingHeard/.test(raw) };
  }),
  // real milliseconds of a sense pass with 40 sensing enemies near the player and a footstep every half second
  costPerPass: p => p.evaluate(() => {
    const g = window.__game, P = window.__p14, RT = P.RT; P.clear(); g.enemySense(['raider', 'hound']);
    const [x, z] = P.openSpot(); g.teleport(x, z, 0); P.keep();
    for (let k = 0; k < 40; k++) P.spawn(k % 2 ? 'raider' : 'hound', x + (k % 8) * 6 - 21, z + Math.floor(k / 8) * 6 + 30);
    const S = g.sounds, h = S.hear.bind(S), ms = []; S.hear = (...a) => { const t0 = RT.now(); const r = h(...a); ms.push(RT.now() - t0); return r; };
    P.key('KeyW', true); P.step(50); P.key('KeyW', false);
    S.hear = h; P.clear(); g.enemySense(null);
    const max = Math.max(...ms), mean = ms.reduce((a, b) => a + b, 0) / ms.length;
    return { passes: ms.length, maxMs: +max.toFixed(3), meanMs: +mean.toFixed(3), ok: ms.length >= 24 && ms.length <= 26 && max < 2 };
  }),
};

// D13, P14: matched encounters per kind with senses off and on (navigation as shipped), on P13's pairs. Each run starts
// from the same save. The damage the enemy deals is counted at the combat hook; only the encounter's own enemy is kept.
//  - openSeen: the enemy idle 12 m off in open ground; it sees the player, who never fires (60 s): the tell's cost.
//  - hideAfterContact: as openSeen, but at 3 s the player is gone (a hidden move) 25 m further off, away from the enemy,
//    and keeps still (60 s): what losing omniscience costs the enemy.
//  - shotBehindCover: the pair behind tall cover; the enemy idle, out of sight; the player fires one shot at 1 s, then
//    keeps still (60 s): what hearing adds.
const PAIRS = JSON.parse(fs.readFileSync(path.join(__dirname, '../../tests/fixtures/p13-matched-pairs.json'), 'utf8')).pairs;
const KINDS = Object.keys(PAIRS);
F.matchedSense = async p => {
  await p.evaluate(() => { const g = window.__game, P = window.__p14; P.clear(); g.teleport(31.5, 16); P.keep(); g.save(); });
  const out = {};
  for (const kind of KINDS) {
    const pr = PAIRS[kind]; out[kind] = {};
    for (const sc of ['openSeen', 'hideAfterContact', 'shotBehindCover']) for (const on of [false, true]) {
      out[kind][`${sc}-${on ? 'on' : 'off'}`] = await p.evaluate(([kind, pr, sc, on]) => {
        const g = window.__game, P = window.__p14, V = window.__vclock;
        g.load(); for (let i = 0; i < 3; i++) { g.step(0.1); V.advance(100); }
        P.clear(); g.enemySense(on ? [kind] : []);
        const pair = sc === 'shotBehindCover' ? pr.hard : pr.open, Pp = pair.P;
        // the hiding place: 25 m beyond the player, away from the enemy (37 m from where it started, inside its 48 m
        // leash, so the source's chase can follow)
        const ux = (Pp[0] - pair.S[0]) / 12, uz = (Pp[1] - pair.S[1]) / 12, hide = [Pp[0] + ux * 25, Pp[1] + uz * 25];
        g.teleport(Pp[0], Pp[1]); P.keep();
        const e = P.spawn(kind, pair.S[0], pair.S[1]);
        let dealt = 0; const H = g.enemies.hooks, hp = H.hurtPlayer; H.hurtPlayer = (a, src) => { dealt += a; return hp(a, src); };
        let contact = 0, windups = 0, reached = false, searched = false; const states = new Set();
        for (let k = 0; k < 600; k++) {
          const at = sc === 'hideAfterContact' && k >= 30 ? hide : Pp;
          g.teleport(at[0], at[1]); P.keep();
          for (const x of [...g.enemies.list]) if (x !== e) g.enemies.remove(x);
          if (sc === 'shotBehindCover' && k === 10) g.fire();
          g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal();
          if (!e.alive) break;
          states.add(e.state); if (e.los) contact++; if (e.state === 'windup' && e.t < 0.11) windups++; if (e.state === 'search') searched = true;
          if (Math.hypot(e.pos.x - at[0], e.pos.z - at[1]) < e.def.reach + 0.5) reached = true;
        }
        H.hurtPlayer = hp; P.clear(); g.enemySense(null);
        return { dealt: Math.round(dealt), contactS: +(contact / 10).toFixed(1), windups, reached, searched, states: [...states] };
      }, [kind, pr, sc, on]);
    }
  }
  const rows = KINDS.map(k => { const x = out[k], f = n => `${x[n + '-off'].dealt}/${x[n + '-on'].dealt}`; return `${k.padEnd(9)} openSeen ${f('openSeen')}  hideAfterContact ${f('hideAfterContact')}  shotBehindCover ${f('shotBehindCover')}`; });
  return { ok: true, table: rows, out };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(F);
  const browser = await launch();
  const { p, errs } = await detPage(browser, 1401);
  await virtualStart(p); await p.evaluate(helpers);
  let fails = 0;
  for (const n of names) {
    const r = await F[n](p);
    fs.writeFileSync(path.join(OUT, `${n}.json`), JSON.stringify(r, null, 1));
    if (!r.ok) fails++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${n} ${r.table ? '\n  ' + r.table.join('\n  ') : JSON.stringify(r).slice(0, 600)}`);
  }
  if (errs.length) { console.log('page errors:', errs); fails++; }
  console.log(`${names.length - fails} passed, ${fails} failed`);
  await browser.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
