// P12: source-schedule walkers (no Stage B life driver) and the game's navigation. The source walker heads straight for
// its stop and slides along walls; when the straight line runs into a wall away from the door it can slide back and
// forth there for hours (Brannic at the Counting House, the man with no name on his way west, P12 week trace). These
// tests pin the rule that replaces that: a source stop whose straight line is blocked is walked along the navigation
// route; a clear line, the source's own `via` waypoints and Stage B life stops are left exactly as they were.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { NavWorld, clearLine, detourVia, type NavBox } from '../src/sim/nav';
import { sourceStopAt, sourcePlace } from '../src/sim/source';
import { queueStand } from '../src/sim/reserve';
import { HOMES, PUBLIC_SPOTS, townColliders } from '../src/render/town-homes';
import { buildGrid } from '../src/sim/nav';
import * as Bal from '../src/sim/balance';
import { readFileSync } from 'node:fs';
import { Townsfolk, NPCS, type NpcDef } from '../src/render/npcs';
import * as THREE from 'three';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

const box = (minX: number, maxX: number, minZ: number, maxZ: number, h = 3): NavBox => ({ minX, maxX, minZ, maxZ, h });
// A counting house like Millbrook's: x 8..20, z -14..-5, 0.3 m walls, its one door in the south wall at x 12.2..13.6.
const HOUSE = [box(8, 20, -14, -13.7), box(8, 8.3, -14, -5), box(19.7, 20, -14, -5), box(8, 12.2, -5.3, -5), box(13.6, 20, -5.3, -5)];
const AREA = { x0: -10, x1: 30, z0: -20, z1: 10 };
const world = (boxes: NavBox[]) => new NavWorld([{ id: 'town', area: AREA, boxes }], [], []);
const DESK: [number, number] = [9.4, -11], HOME: [number, number] = [13.3, -2];

const brannic = NPCS.find(d => d.id === 'brannic')!;
const walker = (stops: NpcDef['stops'], at: [number, number]) => { const w = new Townsfolk({ ...brannic, stops }); w.pos.set(at[0], 0, at[1]); return w; };
/** Run at normal speed (1/30 s ticks) with the viewer standing beside the walker, so it walks with collisions.
 *  Returns the longest run of whole seconds in which it wanted to move (over 0.5 m from its stop) but moved under 5 cm. */
function run(w: Townsfolk, hour: number, seconds: number, stop: [number, number]) {
  let longest = 0, runS = 0, mark: [number, number] = [w.pos.x, w.pos.z];
  const eye = new THREE.Vector3();
  for (let s = 0; s < seconds; s++) {
    for (let k = 0; k < 30; k++) { eye.set(w.pos.x + 1, 0, w.pos.z); w.update(1 / 30, hour, eye); }
    const far = Math.hypot(stop[0] - w.pos.x, stop[1] - w.pos.z) > 0.5, moved = Math.hypot(w.pos.x - mark[0], w.pos.z - mark[1]);
    runS = far && moved < 0.05 ? runS + 1 : 0; longest = Math.max(longest, runS); mark = [w.pos.x, w.pos.z];
  }
  return longest;
}
const DAY: NpcDef['stops'] = [{ x: DESK[0], z: DESK[1], from: 8, to: 17, clip: 'write' }, { x: HOME[0], z: HOME[1], from: 17, to: 32, clip: 'idle' }];

t('detourVia keeps the straight walk when the line is clear', () => {
  const w = world(HOUSE);
  assert.equal(detourVia(w, 'town', [0, 0], [5, 5]), null);
  assert.equal(detourVia(w, 'town', [10, -8], DESK), null, 'inside the house, desk in sight');
});

t('detourVia goes round by the door when a wall is in the way', () => {
  const w = world(HOUSE), g = w.grid('town');
  assert.equal(clearLine(g, HOME, DESK), false, 'the fixture really blocks the straight line');
  const via = detourVia(w, 'town', HOME, DESK);
  assert.ok(via && via.length > 0, JSON.stringify(via));
  const pts = [HOME, ...via!, DESK];
  for (let i = 1; i < pts.length; i++) assert.ok(clearLine(g, pts[i - 1], pts[i]), `leg ${i} blocked: ${JSON.stringify(pts)}`);
  const cross = pts.findIndex((p, i) => i > 0 && (pts[i - 1][1] + 5.15) * (p[1] + 5.15) <= 0), [a, b] = [pts[cross - 1], pts[cross]];
  const x = a[0] + (b[0] - a[0]) * (-5.15 - a[1]) / (b[1] - a[1]);
  assert.ok(cross > 0 && x > 12.2 && x < 13.6, `crosses the south wall line at x ${x.toFixed(2)}, not in the door: ${JSON.stringify(pts)}`);
});

t('detourVia gives null when navigation refuses (keep the source walk)', () => {
  const w = world([...HOUSE, box(-1, 1, -1, 1)]);
  assert.equal(detourVia(w, 'town', [5, 5], [0, 0]), null, 'goal inside a box');
  assert.equal(detourVia(w, 'town', [5, 5], [100, 100]), null, 'goal off the floor');
  assert.equal(detourVia(w, 'nowhere', [5, 5], [6, 6]), null, 'unknown floor');
});

t('a source walker blocked by a wall reaches its desk by the door, never stuck 10 s', () => {
  const w = world(HOUSE);
  Townsfolk.colliders = HOUSE; Townsfolk.router = (a, b) => detourVia(w, 'town', a, b);
  try {
    const f = walker(DAY, HOME);
    const longest = run(f, 8.5, 90, DESK);
    assert.ok(longest <= 10, `stuck ${longest} s`);
    assert.ok(Math.hypot(f.pos.x - DESK[0], f.pos.z - DESK[1]) < 0.5, `ended at ${f.pos.x.toFixed(2)}, ${f.pos.z.toFixed(2)}`);
    const back = run(f, 18, 90, HOME);
    assert.ok(back <= 10 && Math.hypot(f.pos.x - HOME[0], f.pos.z - HOME[1]) < 0.5, `home: stuck ${back} s at ${f.pos.x.toFixed(2)}, ${f.pos.z.toFixed(2)}`);
  } finally { Townsfolk.router = null; Townsfolk.colliders = []; }
});

t("F5: a walker on its source's own via leg into a wall never slides there for good: it reaches its desk", () => {
  // the via leg from the doorstep runs straight through the counting house's west wall; walk() swaps between a side
  // heading and the straight one, so it never reports stuck, and before F5 the walker slid there for as long as it was watched
  Townsfolk.colliders = HOUSE; Townsfolk.router = null;
  try {
    const stops: NpcDef['stops'] = [{ x: DESK[0], z: DESK[1], from: 8, to: 17, clip: 'write', via: [[3, -9]] }, { x: 3, z: -9, from: 17, to: 32, clip: 'idle' }];
    const f = walker(stops, [3, -9]);
    run(f, 8.5, 120, DESK);
    assert.ok(Math.hypot(f.pos.x - DESK[0], f.pos.z - DESK[1]) < 0.5, `ended at ${f.pos.x.toFixed(2)}, ${f.pos.z.toFixed(2)}`);
  } finally { Townsfolk.colliders = []; }
});
t("playtest pass: a source walker's own via leg into a wall goes round by the door with a real router, and never walks through", () => {
  const w = world(HOUSE); Townsfolk.colliders = HOUSE; Townsfolk.router = (a, b) => detourVia(w, 'town', a, b); Townsfolk.ghost = {};
  try {
    const stops: NpcDef['stops'] = [{ x: DESK[0], z: DESK[1], from: 8, to: 17, clip: 'write', via: [[3, -9]] }, { x: 3, z: -9, from: 17, to: 32, clip: 'idle' }];
    const f = walker(stops, [3, -9]);
    run(f, 8.5, 120, DESK);
    assert.ok(Math.hypot(f.pos.x - DESK[0], f.pos.z - DESK[1]) < 0.5, `ended at ${f.pos.x.toFixed(2)}, ${f.pos.z.toFixed(2)}`);
    assert.equal(Townsfolk.ghost[f.def.id]?.s ?? 0, 0, 'no second spent inside a wall');
  } finally { Townsfolk.router = null; Townsfolk.colliders = []; Townsfolk.ghost = {}; }
});
t('a clear walk is the same tick for tick with or without the router', () => {
  const w = world(HOUSE), open: NpcDef['stops'] = [{ x: 0, z: 4, from: 8, to: 17, clip: 'idle' }, { x: -6, z: -8, from: 17, to: 32, clip: 'idle' }];
  const trace = () => { const f = walker(open, [-6, -8]), out: number[] = []; const eye = new THREE.Vector3(-6, 0, -8); for (let i = 0; i < 900; i++) { f.update(1 / 30, 9, eye); out.push(f.pos.x, f.pos.z); } return out; };
  Townsfolk.colliders = HOUSE;
  try {
    const plain = trace();
    Townsfolk.router = (a, b) => detourVia(w, 'town', a, b);
    assert.deepEqual(trace(), plain);
  } finally { Townsfolk.router = null; Townsfolk.colliders = []; }
});

t('the source\'s own via legs ask the router once each as they begin (null keeps the source walk); Stage B life stops never ask', () => {
  // Playtest pass: before, own via legs never asked (so a blocked leg was walked through the wall: npc-routes baseline)
  let calls = 0;
  Townsfolk.colliders = HOUSE; Townsfolk.router = () => { calls++; return null; };
  try {
    const own: NpcDef['stops'] = [{ x: DESK[0], z: DESK[1], from: 8, to: 17, clip: 'write', via: [[12.9, -4], [12.9, -6.5]] }, { x: HOME[0], z: HOME[1], from: 17, to: 32, clip: 'idle', via: [[12.9, -6.5], [12.9, -4]] }];
    const a = walker(own, HOME); run(a, 8.5, 6, DESK);
    assert.equal(calls, 3, 'own via: once per leg (two via legs and the last leg to the stop), never per tick'); calls = 0;
    Townsfolk.router = () => { calls++; return [[0, 0]]; };
    const b = walker(DAY, HOME); b.lifeStop = { x: DESK[0], z: DESK[1], from: 0, to: 32, clip: 'idle', via: [] }; run(b, 8.5, 2, DESK);
    assert.equal(calls, 0, 'life stop');
    const c = walker(DAY, HOME); run(c, 8.5, 1, DESK);
    assert.equal(calls, 1, 'a source stop without its own via asks once, when it begins');
  } finally { Townsfolk.router = null; Townsfolk.colliders = []; }
});

// ---- P12 Task 6: source walkers rebuilt from the clock (a load, or a clock jump over 2 minutes)
const D = 1440, at = (d: number, h: number, m = 0) => d * D + h * 60 + m;

t("the walker's stopAt is the pure sourceStopAt rule, for every walker at every half hour", () => {
  for (const def of NPCS) { const w = new Townsfolk(def); for (let h = 0; h < 24; h += 0.5) assert.equal(w.stopAt(h), sourceStopAt(def.stops, h), `${def.id} at ${h}`); }
});

t('sourcePlace: at the stop for the hour once the walk there is over', () => {
  const p = sourcePlace(DAY, at(2, 12), () => null), q = sourcePlace(DAY, at(2, 20), () => null);
  assert.deepEqual([p.at, p.via, p.stop], [DESK, [], DAY[0]]);
  assert.deepEqual([q.at, q.via, q.stop], [HOME, [], DAY[1]]);
});

t('sourcePlace: within the walk, on the route at 1.6 m per game minute, with the waypoints still ahead', () => {
  // hours 6-8 fall back to the first stop (the desk), so the walk from home starts at 06:00
  const straight = sourcePlace(DAY, at(2, 6, 3), () => null), L = Math.hypot(DESK[0] - HOME[0], DESK[1] - HOME[1]);
  assert.ok(Math.abs(straight.at[0] - (HOME[0] + (DESK[0] - HOME[0]) * 4.8 / L)) < 1e-9 && Math.abs(straight.at[1] - (HOME[1] + (DESK[1] - HOME[1]) * 4.8 / L)) < 1e-9, JSON.stringify(straight));
  const wp: [number, number] = [12.9, -6.5], routed = sourcePlace(DAY, at(2, 6, 1), () => [wp]);
  const l1 = Math.hypot(wp[0] - HOME[0], wp[1] - HOME[1]);
  assert.ok(Math.abs(routed.at[0] - (HOME[0] + (wp[0] - HOME[0]) * 1.6 / l1)) < 1e-9, JSON.stringify(routed));
  assert.deepEqual(routed.via, [wp]);
  const past = sourcePlace(DAY, at(2, 6, 4), () => [wp]);
  assert.deepEqual(past.via, [], 'past the waypoint: none left');
});

t("sourcePlace: the source's own via is walked, not the router's route", () => {
  const own: NpcDef['stops'] = [{ ...DAY[0], via: [[12.9, -4], [12.9, -6.5]] }, DAY[1]];
  const p = sourcePlace(own, at(2, 6, 1), () => { throw new Error('router asked'); });
  assert.deepEqual(p.via, [[12.9, -4], [12.9, -6.5]]);
});

t('rebuildAt puts a source walker on its route by the door, and it walks on to the desk unstuck', () => {
  const w = world(HOUSE);
  Townsfolk.colliders = HOUSE; Townsfolk.router = (a, b) => detourVia(w, 'town', a, b);
  try {
    const f = walker(DAY, [0, 0]);
    f.rebuildAt(at(2, 6, 2));
    const p = sourcePlace(DAY, at(2, 6, 2), Townsfolk.router);
    assert.deepEqual([f.pos.x, f.pos.z], p.at);
    const longest = run(f, 6 + 2 / 60, 60, DESK);
    assert.ok(longest <= 10 && Math.hypot(f.pos.x - DESK[0], f.pos.z - DESK[1]) < 0.5, `stuck ${longest} s, at ${f.pos.x.toFixed(2)}, ${f.pos.z.toFixed(2)}`);
  } finally { Townsfolk.router = null; Townsfolk.colliders = []; }
});

// ---- P12 final review: a waiter is only ever sent to a queue place it can walk to
t('every queue place a waiter is sent to is reached from the approach along its route, never stalled; each public spot has places', () => {
  const W = JSON.parse(readFileSync(new URL('../playcanvas/audit/p08/world.json', import.meta.url), 'utf8'));
  const town = townColliders(W.colliders.map(([minX, maxX, minZ, maxZ, h]: number[]) => ({ minX, maxX, minZ, maxZ, h }))), g = buildGrid(town, Bal.TOWN_AREA, Bal.NAV_NPC_RADIUS);
  Townsfolk.colliders = town;
  try {
    const bad: string[] = []; let used = 0;
    const spots = [...Object.values(HOMES).flatMap(H => Object.entries(H.spots)), ...Object.entries(PUBLIC_SPOTS)];
    for (const [id, s] of spots) {
      if (!s.approach) continue;
      let places = 0;
      for (let k = 0; k < Bal.LIFE_QUEUE_PLACES; k++) {
        const q = queueStand(g, [s.x, s.z], s.approach, k); if (!q) continue;
        places++; used++;
        const w = walker(DAY, s.approach); w.viaReach = 0.3; w.noGhost = true;
        w.lifeStop = { x: q.at[0], z: q.at[1], from: 0, to: 32, clip: 'idle', via: q.via };
        const longest = run(w, 12, 25, q.at);
        if (longest > 10 || Math.hypot(w.pos.x - q.at[0], w.pos.z - q.at[1]) > 0.35) bad.push(`${id} place ${k}: ended ${w.pos.x.toFixed(2)}, ${w.pos.z.toFixed(2)}, stuck ${longest} s`);
      }
      if (id in PUBLIC_SPOTS) assert.ok(places >= 2, `${id}: ${places} queue places`);
    }
    assert.deepEqual(bad, []);
    assert.ok(used > 100, `${used} places in use`);
  } finally { Townsfolk.colliders = []; }
});

t("a queue place straight back from its approach is a straight step, not a detour (the bakery privy's first place)", () => {
  const W = JSON.parse(readFileSync(new URL('../playcanvas/audit/p08/world.json', import.meta.url), 'utf8'));
  const g = buildGrid(townColliders(W.colliders.map(([minX, maxX, minZ, maxZ, h]: number[]) => ({ minX, maxX, minZ, maxZ, h }))), Bal.TOWN_AREA, Bal.NAV_NPC_RADIUS);
  const s = HOMES.hh_bakery.spots['hh_bakery.privy'], q = queueStand(g, [s.x, s.z], s.approach!, 0);
  assert.ok(q, 'a place');
  assert.deepEqual(q!.via, [], `walks straight back, not round: ${JSON.stringify(q)}`);
  assert.ok(Math.abs(Math.hypot(q!.at[0] - s.approach![0], q!.at[1] - s.approach![1]) - Bal.LIFE_QUEUE_STEP) < 0.05, JSON.stringify(q));
});

console.log(`\nwalker: ${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
