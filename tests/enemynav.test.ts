// Headless tests for enemy capabilities and enemy navigation (P13). The capability table and the navigation rules are
// pure (src/sim/enemynav.ts); the enemy and boss definitions are read from the render modules only to guard that P13
// changes no stat. Run: npm run test:enemies
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENEMY_CAPS, BOSSES, AreaMaps, RouteQueue, NavAgent, type EnemyCaps, type NavMode, type NavReason } from '../src/sim/enemynav';
import { findPath, buildGrid, blockedAt, lastExpanded, type NavBox, type NavGrid, type NavResult } from '../src/sim/nav';
import { collide } from '../src/render/world';
import { gameplayRng } from '../src/sim/rng';
import * as B from '../src/sim/balance';
import { ENEMY_NAMES, type EnemyKind } from '../src/sim/contracts';
import { DEFS, RESIST } from '../src/render/enemies';
import { PATRIARCH } from '../src/render/boss';
import { WRAITH } from '../src/render/wraith';
import { ENGINE } from '../src/render/mine';
import { ORM } from '../src/render/barrow';
import { MOTHER } from '../src/render/seacave';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const KINDS = Object.keys(ENEMY_NAMES) as EnemyKind[];

t('every EnemyKind has caps, and each radius equals DEFS[kind].radius', () => {
  assert.deepEqual(Object.keys(ENEMY_CAPS).sort(), [...KINDS].sort());
  for (const k of KINDS) assert.equal(ENEMY_CAPS[k].radius, DEFS[k].radius, k);
});

t('no kind opens doors or climbs', () => {
  for (const k of KINDS) { assert.equal(ENEMY_CAPS[k].opensDoors, false, k); assert.equal(ENEMY_CAPS[k].climbs, false, k); }
});

t('the wisp floats; every other kind walks', () => {
  for (const k of KINDS) assert.equal(ENEMY_CAPS[k].move, k === 'wisp' ? 'float' : 'walk', k);
});

t('the shipped table avoids no terrain (all kinds wade, as the source)', () => {
  for (const k of KINDS) assert.deepEqual(ENEMY_CAPS[k].avoids, [], k);
});

t('the roster is 14 kinds and 5 bosses', () => {
  assert.equal(KINDS.length, 14);
  assert.deepEqual(BOSSES.map(b => b.id), ['patriarch', 'wraith', 'engine', 'orm', 'mother']);
  const hp: Record<string, number> = { patriarch: PATRIARCH.hp, wraith: WRAITH.hp, engine: ENGINE.hp, orm: ORM.hp, mother: MOTHER.hp };
  for (const b of BOSSES) assert.equal(b.hp, hp[b.id], b.id);
});

t('DEFS and RESIST are unchanged', () => {
  const snap = JSON.parse(readFileSync(new URL('./fixtures/enemy-defs-p13.json', import.meta.url), 'utf8'));
  assert.deepEqual({ DEFS, RESIST, bosses: { PATRIARCH, WRAITH, ENGINE, ORM, MOTHER } }, snap);
});

// ---- P13 Task 2: enemy area maps ----
const box = (minX: number, maxX: number, minZ: number, maxZ: number, h = 2): NavBox => ({ minX, maxX, minZ, maxZ, h });
const maps = (boxes: NavBox[], blocked: NavBox[] = [], terrain: (x: number, z: number) => 'water' | 'deepWater' | null = () => null, caps?: Record<EnemyKind, EnemyCaps>) =>
  new AreaMaps(() => boxes, () => blocked, terrain, caps);

t('an area grid is built once per window and radius, and reused', () => {
  const m = maps([box(4, 6, 4, 6)]);
  const a = m.grid([0, 0], 'imp');
  assert.equal(m.builds, 1);
  assert.equal(m.grid([10, -10], 'imp'), a, 'homes that snap to the same window share the grid');
  assert.equal(m.builds, 1);
  assert.notEqual(m.grid([0, 0], 'boar'), a, 'another radius is another grid');
  assert.equal(m.builds, 2);
  assert.equal(m.grid([0, 0], 'raider'), m.grid([0, 0], 'smuggler'), 'one grid per radius, not per kind');
  assert.equal(a.area.x1 - a.area.x0, B.ENEMY_NAV_AREA);
  assert.ok(a.area.x0 <= -B.ENEMY_NAV_AREA / 2 + B.ENEMY_NAV_AREA_SNAP && a.area.x1 >= B.ENEMY_NAV_AREA / 2 - B.ENEMY_NAV_AREA_SNAP);
});

t('the LRU keeps at most ENEMY_NAV_MAX_GRIDS', () => {
  const m = maps([]);
  for (let k = 0; k < B.ENEMY_NAV_MAX_GRIDS + 3; k++) m.grid([k * B.ENEMY_NAV_AREA_SNAP * 2, 0], 'imp');
  assert.equal(m.size, B.ENEMY_NAV_MAX_GRIDS);
  const builds = m.builds; m.grid([(B.ENEMY_NAV_MAX_GRIDS + 2) * B.ENEMY_NAV_AREA_SNAP * 2, 0], 'imp');
  assert.equal(m.builds, builds, 'the newest is kept');
  m.grid([0, 0], 'imp');
  assert.equal(m.builds, builds + 1, 'the oldest was dropped');
});

// a 6 m room with a 1.2 m doorway in its south wall (z = 0), the opening from x 4.5 to 5.7
const ROOM = [box(2, 4.5, -0.1, 0.1), box(5.7, 8, -0.1, 0.1), box(1.9, 2.1, -0.1, 6), box(7.9, 8.1, -0.1, 6), box(1.9, 8.1, 5.9, 6.1)];
const DOOR = box(4.5, 5.7, -0.6, 0.6, 0);

t('home doorways are blocked for enemy grids, open or shut', () => {
  assert.ok(findPath(maps(ROOM).grid([0, 0], 'imp'), [5, -4], [5, 3]).ok, 'without the doorway box the room is open');
  assert.deepEqual(findPath(maps(ROOM, [DOOR]).grid([0, 0], 'imp'), [5, -4], [5, 3]), { ok: false, reason: 'no-route' }, 'a door at h 0 (open) still blocks');
});

t("narrow gaps follow the kind's radius", () => {
  const gap = (w: number) => [box(-70, 4.5, -0.1, 0.1), box(4.5 + w, 70, -0.1, 0.1)]; // across the whole window
  // 0.9 m: an imp (0.3, needs 0.6) passes; a boar (0.55, needs 1.1) cannot
  assert.ok(findPath(maps(gap(0.9)).grid([0, 0], 'imp'), [5, -4], [5, 4]).ok);
  assert.deepEqual(findPath(maps(gap(0.9)).grid([0, 0], 'boar'), [5, -4], [5, 4]), { ok: false, reason: 'no-route' });
  // 1.25 m, on the cell lines: the boar's body fits and the grid lets it through
  assert.ok(findPath(maps(gap(1.25)).grid([0, 0], 'boar'), [5, -4], [5, 4]).ok);
});

t('a terrain a kind avoids is blocked for it, not for others', () => {
  const caps = { ...ENEMY_CAPS, imp: { ...ENEMY_CAPS.imp, avoids: ['water'] as ('water' | 'deepWater')[] } };
  const river = (x: number) => (Math.abs(x) < 2 ? 'water' as const : null);
  const m = maps([], [], river, caps);
  assert.deepEqual(findPath(m.grid([0, 0], 'imp'), [-5, 0], [5, 0]), { ok: false, reason: 'no-route' });
  assert.ok(findPath(m.grid([0, 0], 'raider'), [-5, 0], [5, 0]).ok);
});

t('a topology change rebuilds the area grid', () => {
  const boxes = [box(4, 6, 4, 6)];
  const m = new AreaMaps(() => boxes, () => [], () => null);
  const a = m.grid([0, 0], 'imp');
  boxes.push(box(-1, 1, -70, 70)); // across the whole window
  assert.equal(m.grid([0, 0], 'imp'), a, 'no rebuild until told');
  m.invalidate();
  const b = m.grid([0, 0], 'imp');
  assert.notEqual(b, a);
  assert.equal(m.builds, 2);
  assert.deepEqual(findPath(b, [-5, 0], [5, 0]), { ok: false, reason: 'no-route' });
});

// ---- P13 Task 3: the route queue and the navigation agent ----
const AREA40 = { x0: -20, x1: 20, z0: -20, z1: 20 };
type Step = { t: number; p: [number, number]; mode: NavMode; reason: NavReason; dir: [number, number] | null };
/** Walk one agent at `speed` m/s with 1/30 s ticks, colliding as a circle of `r` against `boxes` (the game's own collide). */
function walk(boxes: NavBox[], start: [number, number], goal: [number, number] | ((t: number) => [number, number]), secs: number, o: { speed?: number; r?: number; q?: RouteQueue; agent?: NavAgent; g?: NavGrid; stopAt?: number } = {}): Step[] {
  const r = o.r ?? 0.3, g = o.g ?? buildGrid(boxes, AREA40, r), q = o.q ?? new RouteQueue(), a = o.agent ?? new NavAgent(1), sp = o.speed ?? 4;
  let p = start; const out: Step[] = [];
  for (let k = 0; k < secs * 30; k++) {
    const t = k / 30, gl = typeof goal === 'function' ? goal(t) : goal;
    q.tick();
    const s = a.steer(p, gl, t, { grid: g, queue: q });
    out.push({ t, p, ...s });
    if (s.dir) {
      const L = Math.hypot(s.dir[0], s.dir[1]);
      if (L > 1e-6) p = collide(boxes as any, p[0] + (s.dir[0] / L) * sp / 30, p[1] + (s.dir[1] / L) * sp / 30, r) as [number, number];
    }
    if (o.stopAt !== undefined && Math.hypot(p[0] - gl[0], p[1] - gl[1]) < o.stopAt) break;
  }
  return out;
}
const last = (s: Step[]) => s[s.length - 1];

t('a clear line goes direct, identical to the straight direction', () => {
  const g = buildGrid([box(10, 12, 10, 12)], AREA40, 0.3), a = new NavAgent(1), q = new RouteQueue();
  const s = a.steer([0, 0], [5, 3], 0, { grid: g, queue: q });
  assert.deepEqual(s, { dir: [5, 3], mode: 'direct', reason: 'clear' });
  assert.equal(q.tick(), 0, 'a clear line asks for no route');
  assert.deepEqual(a.steer([0, 0], [30, 3], 0.1, { grid: g, queue: q }), { dir: [30, 3], mode: 'direct', reason: 'out-of-area' });
  assert.deepEqual(a.steer([0, 0], [5, 3], 0.2, null), { dir: [5, 3], mode: 'direct', reason: 'out-of-area' });
});

// an L-shaped wall between the agent and the goal: a long wall across and a return along the goal's side
const L_WALL = [box(-6, 6, 4.9, 5.1), box(5.9, 6.1, 5, 9)];
t('a blocked line queues, then follows the route round an L-shaped wall', () => {
  const steps = walk(L_WALL, [2, 0], [2, 9], 20, { stopAt: 0.5 });
  assert.equal(steps[0].reason, 'queued');
  assert.ok(steps.some(s => s.mode === 'route' && s.reason === 'routed'));
  const end = last(steps);
  assert.ok(Math.hypot(end.p[0] - 2, end.p[1] - 9) < 0.5 + 0.2, `ended at ${end.p} after ${end.t}s`);
  assert.ok(end.t < 8, `took ${end.t}s`);
  // every route waypoint lies in a free cell
  const g = buildGrid(L_WALL, AREA40, 0.3), r = findPath(g, [2, 0], [2, 9]);
  assert.ok(r.ok && r.points.slice(1, -1).every(([x, z]) => !blockedAt(g, x, z)));
});

// a closed 4 m room: its inside is another component
const BOX_ROOM = [box(-2.1, 2.1, 7.9, 8.1), box(-2.1, 2.1, 11.9, 12.1), box(-2.1, -1.9, 8, 12), box(1.9, 2.1, 8, 12)];
t('a goal in another component holds (intentional), then gives up after ENEMY_NAV_GIVEUP_S', () => {
  const q = new RouteQueue(), ranAt: number[] = []; let k = 0; const tick = q.tick.bind(q); q.tick = () => { const n = tick(); for (let i = 0; i < n; i++) ranAt.push(k / 30); k++; return n; };
  const steps = walk(BOX_ROOM, [0, 0], [0, 10], B.ENEMY_NAV_GIVEUP_S + 3, { q });
  const firstHold = steps.find(s => s.mode === 'hold')!, give = steps.find(s => s.mode === 'giveup')!;
  assert.ok(firstHold && firstHold.reason === 'unreachable' && firstHold.dir === null);
  assert.ok(give && give.reason === 'unreachable', 'gives up');
  const held = give.t - firstHold.t;
  assert.ok(held >= B.ENEMY_NAV_GIVEUP_S - 1e-9 && held <= B.ENEMY_NAV_GIVEUP_S + 0.1, `held ${held}s`);
  assert.ok(steps.filter(s => s.t >= firstHold.t && s.t < give.t).every(s => s.mode === 'hold' && s.dir === null), 'nothing but holding');
  const runs = ranAt.filter(t => t <= give.t).length;  // searches until it gave up (after that it starts afresh)
  assert.ok(runs <= Math.ceil(B.ENEMY_NAV_GIVEUP_S / B.ENEMY_NAV_REPLAN_S) + 2, `replans ${runs}`);
});

t('no progress replans, backs off, then gives up as stalled, and progress resets the stage', () => {
  const g = buildGrid([], AREA40, 0.3), q = new RouteQueue(), a = new NavAgent(1), seen: [number, NavMode, NavReason][] = [];
  let backoffDir: [number, number] | null = null;
  for (let k = 0; k < 30 * 12; k++) {
    const t = k / 30; q.tick(); const s = a.steer([0, 0], [10, 0], t, { grid: g, queue: q });  // never moves: a stuck actor
    if (!seen.length || seen[seen.length - 1][2] !== s.reason) seen.push([+t.toFixed(2), s.mode, s.reason]);
    if (s.mode === 'backoff') backoffDir = s.dir;
    if (s.mode === 'giveup') break;
  }
  const at = (r: NavReason) => seen.find(x => x[2] === r);
  assert.ok(at('replan') && Math.abs(at('replan')![0] - B.ENEMY_NAV_STALL_S) < 0.05, JSON.stringify(seen));
  assert.ok(at('backoff') && Math.abs(at('backoff')![0] - 2 * B.ENEMY_NAV_STALL_S) < 0.05, JSON.stringify(seen));
  assert.ok(backoffDir && backoffDir[0] < 0, 'backs away from the goal');
  const g2 = at('stalled')!;
  assert.ok(g2 && g2[1] === 'giveup' && Math.abs(g2[0] - (3 * B.ENEMY_NAV_STALL_S + B.ENEMY_NAV_BACKOFF_S)) < 0.05, JSON.stringify(seen));
  // progress resets the stage: stuck to the first replan, then 0.5 m of progress, then stuck again: a replan, not a back-off
  const b = new NavAgent(2); let p: [number, number] = [0, 0]; const rs: NavReason[] = [];
  for (let k = 0; k < 30 * 5; k++) {
    const t = k / 30; if (k === 30 * 2 + 15) p = [0.5, 0];
    const s = b.steer(p, [10, 0], t, { grid: g, queue: q }); q.tick(); rs.push(s.reason);
  }
  assert.equal(rs.filter(r => r === 'replan').length >= 2, true, 'replanned twice');
  assert.equal(rs.includes('backoff'), false);
});

t('the queue never runs more than ENEMY_NAV_SEARCHES_PER_TICK searches a tick, with 30 agents waiting, and serves the oldest request first', () => {
  const q = new RouteQueue(), order: number[] = [];
  const ok: NavResult = { ok: true, points: [[0, 0], [1, 1]], length: 1.4, cost: 1.4 };
  for (const id of [17, 3, 29, 1, ...Array.from({ length: 26 }, (_, k) => 100 + k)]) q.request(id, () => { order.push(id); return ok; });
  let ticks = 0;
  while (order.length < 30) { const n = q.tick(); assert.ok(n <= B.ENEMY_NAV_SEARCHES_PER_TICK, `ran ${n}`); ticks++; assert.ok(ticks < 100); }
  assert.deepEqual(order.slice(0, 4), [17, 3, 29, 1]);
  assert.equal(ticks, Math.ceil(30 / B.ENEMY_NAV_SEARCHES_PER_TICK));
  assert.deepEqual(q.result(29), ok); assert.equal(q.result(29), undefined, 'taken once');
  // thirty agents blocked by one wall: every one gets its route, none waits more than the queue's length
  const g = buildGrid(L_WALL, AREA40, 0.3), q2 = new RouteQueue(), agents = Array.from({ length: 30 }, (_, k) => new NavAgent(k + 1));
  const routedAt: number[] = [];
  for (let k = 0; k < 40; k++) {
    const ran = q2.tick(); assert.ok(ran <= B.ENEMY_NAV_SEARCHES_PER_TICK);
    agents.forEach((a, i) => { const s = a.steer([-4 + i * 0.25, 0], [2, 9], k / 30, { grid: g, queue: q2 }); if (s.mode === 'route' && routedAt[i] === undefined) routedAt[i] = k; });
  }
  assert.equal(routedAt.filter(x => x !== undefined).length, 30);
  assert.ok(Math.max(...routedAt) <= Math.ceil(30 / B.ENEMY_NAV_SEARCHES_PER_TICK) + 1, `last routed at tick ${Math.max(...routedAt)}`);
});

t('a newer request from the same agent replaces the older', () => {
  const q = new RouteQueue(), ran: string[] = [];
  const res = (tag: string): NavResult => ({ ok: true, points: [[0, 0], [tag === 'a' ? 1 : 2, 0]], length: 1, cost: 1 });
  q.request(5, () => { ran.push('first'); return res('a'); });
  q.request(6, () => { ran.push('other'); return res('a'); });
  q.request(5, () => { ran.push('second'); return res('b'); });
  while (q.waiting) q.tick();
  assert.deepEqual(ran, ['second', 'other'], 'the replacement keeps the first request\'s place');
  assert.deepEqual(q.result(5), res('b'));
});

t('a goal on a blocked cell routes to the nearest free cell, and none within ENEMY_NAV_GOAL_SNAP holds as unreachable', () => {
  // the goal stands on a 2 m crate behind a wall
  const crate = [box(-6, 6, 4.9, 5.1), box(-1, 1, 7, 9, 1)];
  const steps = walk(crate, [0, 0], [0, 8], 15);
  assert.ok(steps.some(s => s.mode === 'route'));
  const near = steps.find(s => s.mode === 'hold');
  assert.ok(near && near.reason === 'unreachable', 'once as close as it can get, it waits');
  assert.ok(Math.hypot(near!.p[0], near!.p[1] - 8) <= 1 + 0.3 + B.ENEMY_NAV_GOAL_SNAP, `${near!.p}`);
  // a goal in the middle of a 10 m block: nothing free within ENEMY_NAV_GOAL_SNAP
  const block = [box(-6, 6, 4.9, 5.1), box(-5, 5, 6, 16, 1)];
  const st = walk(block, [0, 0], [0, 11], 3);
  const h = st.find(s => s.mode === 'hold');
  assert.ok(h && h.reason === 'unreachable' && h.t < 0.5, JSON.stringify(st.slice(0, 3)));
});

t('a route that arrives late skips waypoints already behind the agent', () => {
  // a zigzag: right of the first wall, then left of the second
  const zig = [box(-10, 2, 4.9, 5.1), box(-2, 10, 9.9, 10.1)];
  const g = buildGrid(zig, AREA40, 0.3), q = new RouteQueue(), a = new NavAgent(1);
  assert.equal(a.steer([0, 0], [0, 14], 0, { grid: g, queue: q }).reason, 'queued');
  q.tick();  // the route is found from (0, 0) ...
  const s = a.steer([1, 7.5], [0, 14], 0.3, { grid: g, queue: q });  // ... but the agent is already past the first corner
  assert.equal(s.mode, 'route');
  assert.ok(s.dir![0] < 0, `heads for the second corner, not back to the first: ${s.dir}`);
});

t('the agent never reads Math.random or gameplayRng', () => {
  const mr = Math.random, gn = gameplayRng.next;
  Math.random = () => { throw new Error('Math.random'); };
  gameplayRng.next = () => { throw new Error('gameplayRng'); };
  try {
    walk(L_WALL, [2, 0], [2, 9], 8);
    walk(BOX_ROOM, [0, 0], [0, 10], 3);
    walk([], [0, 0], (t: number) => [10 + Math.sin(t), 0], 3);
  } finally { Math.random = mr; gameplayRng.next = gn; }
});

// ---- P13 Task 6: the switch ----
t('ENEMY_NAV_KINDS matches the P13 ruling: every kind but the drowned (playcanvas/audit/P13_ENEMIES.md section 6)', () => {
  assert.deepEqual([...B.ENEMY_NAV_KINDS].sort(), KINDS.filter(k => k !== 'drowned').sort());
});

// ---- final review: one search's cost ----
t('one search is cut off at ENEMY_NAV_MAX_EXPAND cells (about 7 ms at the measured 0.6 µs a cell): a 72 m route round the toll tower holds instead', () => {
  const T = JSON.parse(readFileSync(new URL('./fixtures/toll-colliders-p13.json', import.meta.url), 'utf8')).boxes.map((b: number[]) => box(b[0], b[1], b[2], b[3], b[4]));
  const g = buildGrid(T, { x0: 112, x1: 240, z0: -30, z1: 98 }, 0.4 - B.ENEMY_NAV_RADIUS_SLACK);
  const full = findPath(g, [176.9, 41.4], [215, 30]);
  assert.ok(full.ok && lastExpanded() > 20000, `the uncapped search expands ${lastExpanded()} cells`);
  assert.ok(B.ENEMY_NAV_MAX_EXPAND <= 12000, `cap ${B.ENEMY_NAV_MAX_EXPAND}`);
  const q = new RouteQueue(), a = new NavAgent(1);
  a.steer([176.9, 41.4], [215, 30], 0, { grid: g, queue: q }); q.tick();
  assert.ok(lastExpanded() <= B.ENEMY_NAV_MAX_EXPAND);
  assert.deepEqual(a.steer([176.9, 41.4], [215, 30], 0.1, { grid: g, queue: q }), { dir: null, mode: 'hold', reason: 'unreachable' });
  assert.ok(a.log.some(l => l.reason === 'search-cap'));
});

console.log(`${passed} passed`);
