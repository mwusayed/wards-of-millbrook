// Node fixtures for enemy navigation (P13): the real EnemyManager (src/render/enemies.ts) in a plain three.js scene, over
// synthetic colliders, at normal speed (1/30 s ticks). Each fixture is run with navigation off (the source) and on.
// Labelled test setup only: enemies are spawned and placed directly, the player stands still. Run: npm run test:enemies
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { EnemyManager, DEFS, type Enemy } from '../src/render/enemies';
import { AreaMaps, RouteQueue, type NavReason } from '../src/sim/enemynav';
import { SoundBus } from '../src/sim/senses';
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

// ---- P14: senses (sound, last-known position, search, the alert tell) ----
interface SenseRun { states: string[]; pos: [number, number][]; e: Enemy; m: EnemyManager; hears: number; goals: ([number, number] | null)[]; tells: (string | null)[]; los: boolean[]; yaw: number[] }
/** One enemy at `start` (home `home`), navigation on as P13 ships it and senses on or off for its kind. `script(k, now,
 *  player, m)` moves the player and emits sounds (labelled test setup). */
function senseRun(kind: EnemyKind, home: [number, number], start: [number, number], boxes: Box[], secs: number, senses: boolean,
  script: (k: number, now: number, player: THREE.Vector3, m: EnemyManager) => void, o: { tag?: string | null; state?: 'idle' | 'chase'; hp?: number; seed?: number } = {}): SenseRun {
  gameplayRng.state = o.seed ?? 4242;
  const m = new EnemyManager(new THREE.Scene(), boxes, { hurtPlayer: () => {}, killed: () => {}, sound: () => {}, playerShielded: () => false });
  m.nav = { maps: new AreaMaps(() => boxes, () => [], () => null), queue: new RouteQueue(), kinds: new Set([kind]) };
  m.sounds = new SoundBus(); m.sense = { kinds: new Set(senses ? [kind] : []) };
  let hears = 0; const h = m.sounds.hear.bind(m.sounds); m.sounds.hear = (...a) => { hears++; return h(...a); };
  const e = m.spawn(kind, new THREE.Vector3(home[0], 0, home[1]), o.tag ?? null);
  e.pos.set(start[0], 0, start[1]); e.prevX = e.lastX = start[0]; e.prevZ = e.lastZ = start[1]; e.wanderTarget.copy(e.pos); e.state = o.state ?? 'idle'; e.t = 0;
  if (o.hp !== undefined) e.hp = o.hp;
  const player = new THREE.Vector3(1000, 0, 1000), r: SenseRun = { states: [], pos: [], e, m, hears: 0, goals: [], tells: [], los: [], yaw: [] };
  for (let k = 0; k < secs * 30; k++) {
    const now = k * DT; script(k, now, player, m);
    m.update(DT, now, player, true, () => {});
    r.states.push(e.state); r.pos.push([e.pos.x, e.pos.z]); r.goals.push(e.goal ? [e.goal.x, e.goal.z] : null); r.tells.push(e.tell); r.los.push(e.los); r.yaw.push(e.yaw);
  }
  r.hears = hears; return r;
}
const at = (p: THREE.Vector3, x: number, z: number) => p.set(x, 0, z);

t('a hidden player is not followed: the hound goes where it last saw them, searches, and goes idle without healing', () => {
  // seen at (0, 10) for a second, then gone to (40, 30), out of its sight; it never hears a thing
  const script = (k: number, _: number, P: THREE.Vector3) => k < 30 ? at(P, 0, 10) : at(P, 40, 30);
  const off = senseRun('hound', [0, 0], [0, 0], [], 25, false, script, { hp: 30 }), on = senseRun('hound', [0, 0], [0, 0], [], 25, true, script, { hp: 30 });
  const nearest = (r: SenseRun) => Math.min(...r.pos.slice(30).map(([x, z]) => Math.hypot(x - 40, z - 30)));
  assert.ok(nearest(off) < 12, `the source follows the live player (RED evidence): ${nearest(off).toFixed(1)} m`);
  assert.ok(nearest(on) > 30, `with senses it never comes near: ${nearest(on).toFixed(1)} m`);
  assert.ok(on.states.includes('search'), 'it searched');
  assert.equal(on.states[on.states.length - 1], 'idle');
  assert.equal(on.e.hp, 30, 'no heal when a search ends');
  const searchAt = on.states.indexOf('search');
  assert.ok(Math.hypot(on.pos[searchAt][0], on.pos[searchAt][1] - 10) <= B.LASTSEEN_REACHED_M + 0.3, `searched at ${on.pos[searchAt]}`);
});

t('out of sight, the chase goal is the last seen or heard point, never the live player', () => {
  // the player is seen, steps behind an L-shaped wall and walks on, quietly, along the far side
  const W = [box(-20, 20, 9.9, 10.1, 3), box(19.9, 20.1, 10, 30, 3)];
  const path = (k: number): [number, number] => k < 30 ? [22, 8] : k < 60 ? [22 - (k - 30) * 0.05, 8 + (k - 30) * 0.15] : [20.5 - (k - 60) * 0.1, 12.5];
  const on = senseRun('hound', [0, 0], [0, 0], W, 15, true, (k, _, P) => { const [x, z] = path(k); at(P, x, z); });
  let checked = 0;
  for (let k = 61; k < on.states.length; k++) if (on.states[k] === 'chase' && !on.los[k] && on.goals[k]) {
    const [px, pz] = path(k), [gx, gz] = on.goals[k]!; checked++;
    if (Math.hypot(px - 20.5, pz - 12.5) > 1) assert.ok(Math.hypot(gx - px, gz - pz) > 1, `tick ${k}: goal ${on.goals[k]} tracks the player at ${[px, pz]}`);
  }
  assert.ok(checked > 10, `checked ${checked} unseen chase ticks`);
});

t('a gunshot 25 m away sends an idle raider to the shot, not to the player, within one sense pass', () => {
  const on = senseRun('raider', [0, 0], [0, 0], [], 6, true, (k, now, P, m) => {   // open ground: no wall halves the shot
    if (k < 15) at(P, 0, 25); else at(P, 15, 25);
    if (k === 10) m.sounds!.emit('gunshot', 'player', 0, 25, now);
  });
  const first = on.states.findIndex(s => s === 'investigate');
  assert.ok(first >= 10 && first <= 10 + Math.ceil(30 / B.ENEMY_SENSE_HZ), `investigating from tick ${first}`);
  assert.deepEqual(on.goals[first]!.map(v => +v.toFixed(3)), [0, 25]);
  assert.equal(on.tells[first], 'heard');
});

t('beyond radius: a gunshot at 31 m leaves an idle raider idle', () => {
  const on = senseRun('raider', [0, 0], [0, 0], [], 4, true, (k, now, P, m) => { at(P, 0, 31); if (k === 5) m.sounds!.emit('gunshot', 'player', 0, 31, now); });
  assert.ok(!on.states.includes('investigate') && !on.states.includes('chase'), on.states.filter((s, i) => s !== on.states[i - 1]).join('>'));
});

t('a tell comes before aggression: alert lasts ENEMY_ALERT_S between sight and chase, with no wind-up in it', () => {
  const on = senseRun('hound', [0, 0], [0, 0], [], 4, true, (k, _, P) => at(P, 0, 6));
  const a = on.states.indexOf('alert'), c = on.states.indexOf('chase'), w = on.states.indexOf('windup');
  assert.ok(a >= 0 && c > a, on.states.filter((s, i) => s !== on.states[i - 1]).join('>'));
  assert.ok(Math.abs((c - a) * DT - B.ENEMY_ALERT_S) <= 2 * DT, `alert ${((c - a) * DT).toFixed(2)} s`);
  assert.ok(w < 0 || w > c, 'no wind-up before the chase');
  assert.equal(on.tells[a], 'alert');
  const off = senseRun('hound', [0, 0], [0, 0], [], 4, false, (k, _, P) => at(P, 0, 6));
  assert.ok(!off.states.includes('alert'), 'the source has no tell');
});

t('posts: a hollow hears a shot, turns to it, and does not move', () => {
  const on = senseRun('hollow', [0, 0], [0, 0], [box(-6, 6, 4.9, 5.1, 3)], 3, true, (k, now, P, m) => { at(P, 10, 10); if (k === 3) m.sounds!.emit('gunshot', 'player', 10, 10, now); });
  const end = on.pos[on.pos.length - 1];
  assert.ok(Math.hypot(end[0], end[1]) < 0.01, `moved to ${end}`);
  const want = Math.atan2(-10, -10); let d = on.yaw[on.yaw.length - 1] - want; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  assert.ok(Math.abs(d) < 0.3, `faces the shot (off by ${d.toFixed(2)})`);
  assert.ok(!on.states.includes('investigate'));
});

t('gate attackers keep chasing a hidden player (wave cannot stall)', () => {
  const script = (k: number, _: number, P: THREE.Vector3) => k < 30 ? at(P, 0, 10) : at(P, 40, 30);
  const on = senseRun('hound', [0, 0], [0, 0], [], 15, true, script, { tag: 'gate' });
  const end = on.pos[on.pos.length - 1];
  assert.ok(Math.hypot(end[0] - 40, end[1] - 30) < 3, `it went on to the player: ${end}`);
  assert.ok(!on.states.includes('search'));
});

t('senses off: identical to P13 in the open and behind the L-wall', () => {
  for (const [kind, boxes, P] of [['hound', [], [6, 14]], ['raider', [box(-6, 6, 4.9, 5.1), box(5.9, 6.1, -1, 5.1)], [8, 8]], ['shade', [], [6, 14]]] as [EnemyKind, Box[], [number, number]][]) {
    const f: Fixture = { kind, home: [0, 0], start: [0, 0], player: P, secs: 20, boxes };
    const p13 = run(f, true);
    const off = senseRun(kind, [0, 0], [0, 0], boxes, 20, false, (_, __, pl) => at(pl, P[0], P[1]), { state: 'chase', seed: 12345 });
    assert.deepEqual(off.pos.map(([x, z]) => [x, z]), p13.trace.map(s => [s.x, s.z]), kind);
  }
});

t('the sense pass runs ENEMY_SENSE_HZ times a second, not every frame', () => {
  const on = senseRun('hound', [0, 0], [0, 0], [], 2, true, (_, __, P) => at(P, 100, 100));
  assert.equal(on.hears, 2 * B.ENEMY_SENSE_HZ, `hear() ran ${on.hears} times in 2 s`);
});

console.log(`${passed} passed`);
