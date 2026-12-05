// Node fixtures for enemy navigation (P13): the real EnemyManager (src/render/enemies.ts) in a plain three.js scene, over
// synthetic colliders, at normal speed (1/30 s ticks). Each fixture is run with navigation off (the source) and on.
// Labelled test setup only: enemies are spawned and placed directly, the player stands still. Run: npm run test:enemies
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { EnemyManager, DEFS, type Enemy } from '../src/render/enemies';
import { AreaMaps, RouteQueue, type NavReason } from '../src/sim/enemynav';
import { gameplayRng } from '../src/sim/rng';
import * as B from '../src/sim/balance';
import type { Box } from '../src/render/world';
import type { EnemyKind } from '../src/sim/contracts';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const box = (minX: number, maxX: number, minZ: number, maxZ: number, h = 2.5): Box => ({ minX, maxX, minZ, maxZ, h });
const DT = 1 / 30;

interface Run {
  /** per tick: state, position, nav reason */
  trace: { t: number; state: string; x: number; z: number; reason: NavReason | null }[];
  /** longest run of whole seconds in which the enemy asked to move every tick and moved under 5 cm net */
  grindS: number;
  /** ticks whose displacement broke the bound, and ticks with the centre inside a collider */
  jumps: number; inside: number;
  hits: number; reached: boolean; returned: boolean; reasons: Set<NavReason>;
  e: Enemy;
}
interface Fixture { kind: EnemyKind; home: [number, number]; start: [number, number]; player: [number, number]; boxes: Box[]; blocked?: Box[]; secs: number; state?: 'chase' | 'idle'; tag?: string | null }

function run(f: Fixture, nav: boolean): Run {
  gameplayRng.state = 12345;
  let hits = 0;
  const m = new EnemyManager(new THREE.Scene(), f.boxes, { hurtPlayer: () => { hits++; }, killed: () => {}, sound: () => {}, playerShielded: () => false });
  if (nav) m.nav = { maps: new AreaMaps(() => f.boxes, () => f.blocked ?? [], () => null), queue: new RouteQueue(), kinds: new Set([f.kind]) };
  const e = m.spawn(f.kind, new THREE.Vector3(f.home[0], 0, f.home[1]), f.tag ?? null);
  e.pos.set(f.start[0], 0, f.start[1]); e.prevX = e.pos.x; e.prevZ = e.pos.z; e.lastX = e.pos.x; e.lastZ = e.pos.z; e.wanderTarget.copy(e.pos);
  e.state = f.state ?? 'chase'; e.t = 0;
  const player = new THREE.Vector3(f.player[0], 0, f.player[1]);
  const trace: Run['trace'] = [], reasons = new Set<NavReason>();
  const D = DEFS[f.kind], bound = (f.kind === 'boar' ? 11.5 : D.speed) * DT * 1.5 + 0.06;
  let jumps = 0, inside = 0, reached = false, returned = false, grind = 0, grindS = 0;
  let secAsk = 0, secStart = { x: e.pos.x, z: e.pos.z };
  for (let k = 0; k < f.secs * 30; k++) {
    const now = k * DT, x0 = e.pos.x, z0 = e.pos.z, st0 = e.state;
    m.update(DT, now, player, true, () => {});
    if (!e.alive) break;
    const step = Math.hypot(e.pos.x - x0, e.pos.z - z0);
    const lunge = (f.kind === 'hound' || f.kind === 'wolf') && st0 === 'windup' && e.state === 'strike' ? 1.4 : 0;
    if (step > bound + lunge) jumps++;
    if (f.boxes.some(b => b.h > 0.05 && e.pos.x > b.minX && e.pos.x < b.maxX && e.pos.z > b.minZ && e.pos.z < b.maxZ)) inside++;
    if (Math.hypot(e.pos.x - player.x, e.pos.z - player.z) < D.reach + 0.5) reached = true;
    if (e.state === 'return') returned = true;
    if (e.navReason) reasons.add(e.navReason);
    if (e.moveAskT === now) secAsk++;
    if ((k + 1) % 30 === 0) {
      const net = Math.hypot(e.pos.x - secStart.x, e.pos.z - secStart.z);
      if (secAsk === 30 && net < 0.05) { grind++; grindS = Math.max(grindS, grind); } else grind = 0;
      secAsk = 0; secStart = { x: e.pos.x, z: e.pos.z };
    }
    trace.push({ t: now, state: e.state, x: e.pos.x, z: e.pos.z, reason: e.navReason });
  }
  return { trace, grindS, jumps, inside, hits, reached, returned, reasons, e };
}
/** Evidence line for the report. */
const ev = (label: string, r: Run) => console.log(`     ${label}: grind ${r.grindS}s, reached ${r.reached}, hits ${r.hits}, jumps ${r.jumps}, inside ${r.inside}, reasons ${[...r.reasons].join('/') || '-'}`);
const sound = (r: Run, label: string) => {
  assert.equal(r.jumps, 0, `${label}: ${r.jumps} ticks broke the displacement bound`);
  assert.equal(r.inside, 0, `${label}: ${r.inside} ticks inside a collider`);
  assert.ok(r.grindS <= 30, `${label}: ground on a wall for ${r.grindS}s`);
};

// ---- fixtures ----
const L_SHAPE: Fixture = { kind: 'hound', home: [0, 0], start: [0, 0], player: [8, 8], secs: 60,
  boxes: [box(-6, 6, 4.9, 5.1), box(5.9, 6.1, -1, 5.1)] };
const U_POCKET: Fixture = { kind: 'raider', home: [0, 0], start: [0, 0], player: [0, 8], secs: 60,
  boxes: [box(-3, 3, 2.9, 3.1), box(-3.1, -2.9, -3, 3.1), box(2.9, 3.1, -3, 3.1)] };
// a 0.9 m gap across the whole window: a raider (0.8 m) fits, a boar (1.1 m) does not. (At 1.05 m the source's collide lets
// a boar squeeze through; see the audit.)
const GAP = (kind: EnemyKind): Fixture => ({ kind, home: [4.85, -4], start: [4.85, -4], player: [4.85, 12], secs: 60,
  boxes: [box(-70, 4.4, -0.1, 0.1), box(5.3, 70, -0.1, 0.1)] });
const ROOM_WALLS = [box(-2.1, 2.1, 7.9, 8.1), box(-2.1, -0.6, 11.9, 12.1), box(0.6, 2.1, 11.9, 12.1), box(-2.1, -1.9, 8, 12), box(1.9, 2.1, 8, 12)];
const LOCKED: Fixture = { kind: 'hound', home: [0, 16], start: [0, 16], player: [0, 10], secs: 60,
  boxes: [...ROOM_WALLS, box(-0.6, 0.6, 11.95, 12.05)] };   // the doorway in the north wall, shut
const ROOF: Fixture = { kind: 'hound', home: [0, -4], start: [0, -4], player: [0, 5], secs: 60,
  boxes: [box(-5, 5, 0, 10, 3)] };                          // the player in the middle of a 10 m roof
const BEYOND: Fixture = { kind: 'hound', home: [0, 0], start: [0, 0], player: [100, 0], secs: 30, boxes: [] };

t('L-shaped wall: a hound reaches the player round the corner', () => {
  const off = run(L_SHAPE, false), on = run(L_SHAPE, true); ev('off', off); ev('on ', on);
  assert.ok(off.grindS > 30 && !off.reached, `the source grinds (RED evidence): ${off.grindS}s`);
  sound(on, 'on'); assert.ok(on.reached && on.hits > 0, 'reached and attacked');
  assert.ok(on.grindS <= 7, `${on.grindS}s`);
});

t('concave corner: a raider in a U-shaped pocket reaches the player', () => {
  const off = run(U_POCKET, false), on = run(U_POCKET, true); ev('off', off); ev('on ', on);
  assert.ok(off.grindS > 30 && !off.reached, `the source grinds (RED evidence): ${off.grindS}s`);
  sound(on, 'on'); assert.ok(on.reached && on.hits > 0);
});

t('narrow gap: a raider passes a 0.9 m gap; a boar holds, never grinds', () => {
  const raider = run(GAP('raider'), true), boar = run(GAP('boar'), true); ev('raider on', raider); ev('boar on  ', boar);
  sound(raider, 'raider'); assert.ok(raider.reached, 'the raider went through');
  sound(boar, 'boar'); assert.ok(!boar.reached && boar.reasons.has('unreachable'));
  const boarOff = run(GAP('boar'), false); ev('boar off ', boarOff);
  assert.ok(boarOff.grindS > 30, `the source boar grinds at the gap (RED evidence): ${boarOff.grindS}s`);
});

t('locked door: a hound outside a closed room holds, then returns with reason unreachable', () => {
  const off = run(LOCKED, false), on = run(LOCKED, true); ev('off', off); ev('on ', on);
  assert.ok(off.grindS > 30, `the source grinds on the door (RED evidence): ${off.grindS}s`);
  sound(on, 'on'); assert.ok(on.reasons.has('unreachable') && on.returned && !on.reached);
});

t('unreachable target: no route, intentional hold, give up within ENEMY_NAV_GIVEUP_S + 1 s, no grind', () => {
  const off = run(ROOF, false), on = run(ROOF, true); ev('off', off); ev('on ', on);
  assert.ok(off.grindS > 30, `the source grinds under the roof (RED evidence): ${off.grindS}s`);
  sound(on, 'on');
  const firstHold = on.trace.find(s => s.reason === 'unreachable')!, ret = on.trace.find(s => s.state === 'return')!;
  assert.ok(firstHold && ret, 'held, then returned');
  assert.ok(ret.t - firstHold.t <= B.ENEMY_NAV_GIVEUP_S + 1, `gave up after ${ret.t - firstHold.t}s`);
  console.log(`     held from ${firstHold.t.toFixed(2)}s, returned at ${ret.t.toFixed(2)}s`);
});

t('region boundary: the player beyond the area window and the leash, so the enemy returns at 48 m as today', () => {
  const off = run(BEYOND, false), on = run(BEYOND, true);
  assert.deepEqual(on.trace.map(s => [s.state, s.x, s.z]), off.trace.map(s => [s.state, s.x, s.z]));
  const ret = off.trace.findIndex(s => s.state === 'return');
  assert.ok(ret > 0 && Math.hypot(off.trace[ret].x, off.trace[ret].z) > 48 && Math.hypot(off.trace[ret - 1].x, off.trace[ret - 1].z) <= 48 + 0.3);
  assert.equal(off.trace[ret + 1].state, 'idle', 'the source return lasts one tick (its vector is spent by the move)');
});

const KINDS: EnemyKind[] = ['hound', 'raider', 'shade', 'drowned', 'imp', 'wolf', 'boar', 'bandit', 'hollow', 'wight', 'wisp', 'crab', 'smuggler', 'pistoleer'];
t('open field: navigation on and off give identical state sequences and positions for every kind', () => {
  for (const kind of KINDS) {
    const f: Fixture = { kind, home: [0, 0], start: [0, 0], player: [6, 14], secs: 20, boxes: [box(30, 32, 30, 32)] };
    const off = run(f, false), on = run(f, true);
    assert.deepEqual(on.trace.map(s => [s.state, s.x, s.z]), off.trace.map(s => [s.state, s.x, s.z]), kind);
    assert.equal(on.hits, off.hits, kind);
    sound(on, kind);
  }
});

t('attack cadence: in reach, windup, strike and recover last DEFS times with navigation on', () => {
  for (const kind of ['hound', 'raider', 'hollow', 'wight', 'smuggler'] as EnemyKind[]) {
    const f: Fixture = { kind, home: [0, 0], start: [0, 0], player: [0, 1.2], secs: 12, boxes: [] };
    const on = run(f, true), D = DEFS[kind];
    const spans: Record<string, number[]> = {}; let cur = on.trace[0].state, n = 0;
    for (const s of on.trace) { if (s.state === cur) n++; else { (spans[cur] ??= []).push(n * DT); cur = s.state; n = 1; } }
    const near = (a: number, b: number) => Math.abs(a - b) <= 2 * DT + 1e-9;
    assert.ok(spans.windup?.length >= 3 && spans.windup.every(x => near(x, D.windup)), `${kind} windup ${spans.windup}`);
    assert.ok(spans.strike.every(x => near(x, 0.3)), `${kind} strike ${spans.strike}`);
    assert.ok(spans.recover.every(x => near(x, D.recover)), `${kind} recover ${spans.recover}`);
    assert.equal(on.hits, run(f, false).hits, kind);
  }
});

t('a collider that comes or goes at runtime (a gate, a slab) rebuilds the enemy grids', () => {
  const boxes = [box(-6, 6, 4.9, 5.1)], maps = new AreaMaps(() => boxes, () => [], () => null);
  const m = new EnemyManager(new THREE.Scene(), boxes, { hurtPlayer: () => {}, killed: () => {}, sound: () => {}, playerShielded: () => false });
  m.nav = { maps, queue: new RouteQueue(), kinds: new Set(['hound']) };
  const e = m.spawn('hound', new THREE.Vector3(0, 0, 0), null); e.pos.set(0, 0, 0); e.state = 'chase';
  const player = new THREE.Vector3(0, 0, 9);
  for (let k = 0; k < 10; k++) m.update(DT, k * DT, player, true, () => {});
  const b0 = maps.builds; assert.ok(b0 >= 1);
  boxes.push(box(-70, 70, 7.9, 8.1));   // a gate shuts across the whole window
  for (let k = 10; k < 20; k++) m.update(DT, k * DT, player, true, () => {});
  assert.equal(maps.builds, b0 + 1, 'rebuilt once');
  const g = maps.grid([0, 0], 'hound'); assert.ok(g.blocked[Math.floor((8 - g.area.z0) / g.cell) * g.w + Math.floor((0 - g.area.x0) / g.cell)] === 1);
});

t('a ranged enemy without sight finds a place to shoot from, instead of dithering at its back-off distance', () => {
  // the toll tower's real colliders (dumped from the game); the player behind the tower, a crossbowman 8.3 m away on the
  // far side, inside its 9 m back-off distance: the in-game matched encounter's pair
  const T = JSON.parse(readFileSync(new URL('./fixtures/toll-colliders-p13.json', import.meta.url), 'utf8')).boxes.map((b: number[]) => box(b[0], b[1], b[2], b[3], b[4]));
  const f: Fixture = { kind: 'bandit', home: [176.94, 41.39], start: [176.94, 41.39], player: [180, 34], secs: 60, boxes: T };
  const off = run(f, false), on = run(f, true); ev('off', off); ev('on ', on);
  const windups = (r: Run) => r.trace.filter((s, i) => s.state === 'windup' && r.trace[i - 1]?.state !== 'windup').length;
  console.log(`     shots: off ${windups(off)}, on ${windups(on)}`);
  assert.ok(windups(on) >= 3, `shots taken with navigation: ${windups(on)}`);
  sound(on, 'on');
});

// ---- final review: the whole world's wanderers (a late campaign has enemies at every site) ----
const manager = (boxes: Box[], kinds: EnemyKind[]) => {
  const maps = new AreaMaps(() => boxes, () => [], () => null);
  const m = new EnemyManager(new THREE.Scene(), boxes, { hurtPlayer: () => {}, killed: () => {}, sound: () => {}, playerShielded: () => false });
  m.nav = { maps, queue: new RouteQueue(), kinds: new Set(kinds) };
  return { m, maps };
};
t('only enemies near the player navigate: far wanderers move as the source and build no grid', () => {
  const boxes = [box(196, 204, 4.9, 5.1)];
  const { m, maps } = manager(boxes, ['hound']), plain = manager(boxes, []);
  gameplayRng.state = 777; const a = m.spawn('hound', new THREE.Vector3(200, 0, 0), null);
  gameplayRng.state = 777; const b = plain.m.spawn('hound', new THREE.Vector3(200, 0, 0), null);
  const player = new THREE.Vector3(0, 0, 0);
  for (let k = 0; k < 30 * 30; k++) {
    const st = gameplayRng.state; m.update(DT, k * DT, player, true, () => {});
    gameplayRng.state = st; plain.m.update(DT, k * DT, player, true, () => {});
  }
  assert.equal(maps.builds, 0, 'no grid for an enemy 200 m away');
  assert.deepEqual([a.pos.x, a.pos.z, a.state], [b.pos.x, b.pos.z, b.state]);
});

t('at most ENEMY_NAV_BUILDS_PER_TICK grids are built in a tick; an enemy whose grid is not built yet goes straight meanwhile', () => {
  // three kinds of three radii near the player: three grids to build
  const { m, maps } = manager([box(-6, 6, 4.9, 5.1)], ['imp', 'raider', 'boar']);
  for (const [k, x] of [['imp', -3], ['raider', 0], ['boar', 3]] as [EnemyKind, number][]) { const e = m.spawn(k, new THREE.Vector3(x, 0, 0), null); e.pos.set(x, 0, 0); e.state = 'chase'; }
  const player = new THREE.Vector3(0, 0, 12), seen: number[] = [];
  for (let k = 0; k < 6; k++) { m.update(DT, k * DT, player, true, () => {}); seen.push(maps.builds); }
  assert.deepEqual(seen.slice(0, 3), [1, 2, 3].map(n => Math.min(n * B.ENEMY_NAV_BUILDS_PER_TICK, 3)));
  assert.equal(seen[5], 3);
});

t('an enemy that dies or is removed leaves nothing in the route queue', () => {
  const { m, maps } = manager([box(-6, 6, 4.9, 5.1)], ['hound']);
  const q = m.nav!.queue, player = new THREE.Vector3(0, 0, 12);
  const a = m.spawn('hound', new THREE.Vector3(-2, 0, 0), null), b = m.spawn('hound', new THREE.Vector3(2, 0, 0), null), c = m.spawn('hound', new THREE.Vector3(0, 0, -1), null);
  for (const e of [a, b, c]) { e.pos.copy(e.home); e.state = 'chase'; }
  m.update(DT, 0, player, true, () => {}); m.update(DT, DT, player, true, () => {});   // the grid, then three requests
  assert.ok(maps.builds === 1 && q.waiting >= 2, `waiting ${q.waiting}`);
  m.damage(a, 999, 0.1); m.remove(b);
  assert.equal(q.waiting, 1, 'only the living, present enemy still waits');
  m.remove(c); m.remove(a);
  for (let k = 0; k < 5; k++) q.tick();
  assert.equal(q.waiting, 0); assert.equal(q.result(a.id) ?? q.result(b.id) ?? q.result(c.id), undefined, 'no stale results');
});

console.log(`${passed} passed`);
