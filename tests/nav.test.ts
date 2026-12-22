// Headless tests for the game-owned walk grid and path search (Stage B, P10). Pure: no three, PlayCanvas or DOM.
// A cell is free only when an actor of the grid's radius fits anywhere inside it, so paths through free cells keep
// their clearance after smoothing. Run: npm run test:routine
import assert from 'node:assert/strict';
import { buildGrid, findPath, clearLine, blockedAt, navBuilds, nearestFit, NavWorld, lastExpanded, scratchSets, nearestFree, components, type NavBox, type NavGrid, type NavDoor } from '../src/sim/nav';
import { mulberry32 } from '../src/sim/rng';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

const box = (minX: number, maxX: number, minZ: number, maxZ: number, h = 2): NavBox => ({ minX, maxX, minZ, maxZ, h });
const AREA = { x0: 0, x1: 10, z0: 0, z1: 10 };

t('a box blocks every cell an actor of that radius could not stand anywhere in', () => {
  const g = buildGrid([box(4, 6, 4, 6, 1)], AREA, 0.3);
  assert.equal(blockedAt(g, 5, 5), true);
  assert.equal(blockedAt(g, 3.6, 5), true, 'cell 3.50..3.75 lies 0.25 m from the box');
  assert.equal(blockedAt(g, 3.4, 5), false, 'cell 3.25..3.50 lies 0.50 m from the box');
});

t('low boxes below minHeight do not block', () => {
  const g = buildGrid([box(4, 6, 4, 6, 0.04)], AREA, 0.3);
  assert.ok(g.blocked.every(v => v === 0));
});

t('L-shaped wall: the route goes round the outside', () => {
  const g = buildGrid([box(2, 8, 4.9, 5.1), box(7.9, 8.1, 2, 5.1)], AREA, 0.3);
  const r = findPath(g, [5, 3], [5, 8]);
  assert.ok(r.ok, JSON.stringify(r));
  if (!r.ok) return;
  assert.ok(r.length > 5, `length ${r.length}`);
  for (let i = 1; i < r.points.length; i++) assert.ok(clearLine(g, r.points[i - 1], r.points[i]), `leg ${i} blocked`);
});

t('no corner cutting through a diagonal gap', () => {
  const g = buildGrid([box(4, 5, 4, 5), box(5, 6, 5, 6)], AREA, 0);
  const r = findPath(g, [4.5, 5.5], [5.5, 4.5]);
  assert.ok(r.ok, JSON.stringify(r));
  if (r.ok) assert.ok(r.length > 2, `slipped through the corner: ${r.length.toFixed(3)} m`);
});

t('narrow corridor: 1.2 m passes radius 0.3, 0.8 m does not', () => {
  const corridor = (gap: number) => buildGrid([box(3, 7, 0, 5 - gap / 2), box(3, 7, 5 + gap / 2, 10)], AREA, 0.3);
  const wide = findPath(corridor(1.2), [1, 5], [9, 5]);
  assert.ok(wide.ok, JSON.stringify(wide));
  assert.deepEqual(findPath(corridor(0.8), [1, 5], [9, 5]), { ok: false, reason: 'no-route' });
});

t('a goal the actor cannot stand at is refused, not moved; one it fits at is kept exactly', () => {
  const g = buildGrid([box(4, 6, 4, 6)], AREA, 0.3);
  assert.deepEqual(findPath(g, [1, 1], [5, 5]), { ok: false, reason: 'goal-blocked' });
  assert.deepEqual(findPath(g, [1, 1], [5, 6.2]), { ok: false, reason: 'goal-blocked' }, '0.2 m from the box');
  const r = findPath(g, [1, 9], [5, 6.35]);
  assert.ok(r.ok, JSON.stringify(r));
  if (r.ok) assert.deepEqual(r.points[r.points.length - 1], [5, 6.35]);
});

t('a start near free space snaps along a clear line and keeps the real position first; a start inside a box is refused', () => {
  const g = buildGrid([box(4, 6, 4, 6)], AREA, 0.3);
  assert.equal(blockedAt(g, 3.7, 5), true);
  const r = findPath(g, [3.7, 5], [1, 5]);
  assert.ok(r.ok, JSON.stringify(r));
  if (r.ok) assert.deepEqual(r.points[0], [3.7, 5]);
  assert.deepEqual(findPath(g, [5, 5], [1, 5]), { ok: false, reason: 'start-blocked' });
});

t('disconnected destination: an enclosed room has no route', () => {
  const g = buildGrid([box(6, 9, 6, 6.2), box(6, 9, 8.8, 9), box(6, 6.2, 6, 9), box(8.8, 9, 6, 9)], AREA, 0.3);
  assert.deepEqual(findPath(g, [1, 1], [7.5, 7.5]), { ok: false, reason: 'no-route' });
});

t('concave building: the route never goes deeper into the pocket', () => {
  const g = buildGrid([box(3, 3.2, 3, 7), box(6.8, 7, 3, 7), box(3, 7, 3, 3.2)], AREA, 0.3);
  const r = findPath(g, [5, 6.5], [5, 1.5]);
  assert.ok(r.ok, JSON.stringify(r));
  if (!r.ok) return;
  assert.ok(r.length > 8, `length ${r.length}`);
  for (const [x, z] of r.points) assert.ok(!(x > 3.2 && x < 6.8 && z > 3.2 && z < 6.5), `point ${x},${z} is deeper in the pocket`);
});

t('region boundary: a goal or start outside the area is refused', () => {
  const g = buildGrid([], AREA, 0.3);
  assert.deepEqual(findPath(g, [1, 1], [12, 5]), { ok: false, reason: 'out-of-region' });
  assert.deepEqual(findPath(g, [-1, 5], [5, 5]), { ok: false, reason: 'out-of-region' });
});

t('open ground: the grid cost is exact octile and the smoothed route is straight', () => {
  const g = buildGrid([], AREA, 0.3);
  const r = findPath(g, [1.125, 1.125], [6.125, 4.125]);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.ok(Math.abs(r.cost - (12 * Math.SQRT2 * 0.25 + 8 * 0.25)) < 1e-9, `cost ${r.cost}`);
  assert.ok(Math.abs(r.length - Math.hypot(5, 3)) < 1e-9, `length ${r.length}`);
  assert.equal(r.points.length, 2);
});

t('the search is optimal: grid cost equals a reference Dijkstra over 200 random obstacle fields', () => {
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const dijkstra = (g: NavGrid, s: number, goal: number) => {
    const d = new Float64Array(g.w * g.h).fill(Infinity), done = new Uint8Array(g.w * g.h); d[s] = 0;
    for (;;) {
      let u = -1, best = Infinity;
      for (let k = 0; k < d.length; k++) if (!done[k] && d[k] < best) { best = d[k]; u = k; }
      if (u < 0 || u === goal) return d[goal];
      done[u] = 1; const ui = u % g.w, uj = (u - ui) / g.w;
      for (const [di, dj, c] of D) {
        const vi = ui + di, vj = uj + dj; if (vi < 0 || vj < 0 || vi >= g.w || vj >= g.h) continue;
        const v = vj * g.w + vi; if (g.blocked[v]) continue;
        if (di && dj && (g.blocked[uj * g.w + vi] || g.blocked[vj * g.w + ui])) continue;
        if (d[u] + c * g.cell < d[v]) d[v] = d[u] + c * g.cell;
      }
    }
  };
  let compared = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const rnd = mulberry32(seed * 977);
    const boxes: NavBox[] = [];
    for (let k = 0; k < 14; k++) { const x = rnd() * 9, z = rnd() * 9; boxes.push(box(x, x + 0.3 + rnd() * 2.5, z, z + 0.3 + rnd() * 2.5)); }
    const g = buildGrid(boxes, AREA, 0.3);
    const free: number[] = []; for (let k = 0; k < g.blocked.length; k++) if (!g.blocked[k]) free.push(k);
    if (free.length < 2) continue;
    const s = free[Math.floor(rnd() * free.length)], e = free[Math.floor(rnd() * free.length)];
    const at = (k: number): [number, number] => [(k % g.w + 0.5) * g.cell, (Math.floor(k / g.w) + 0.5) * g.cell];
    const r = findPath(g, at(s), at(e)), ref = dijkstra(g, s, e);
    if (ref === Infinity) assert.deepEqual(r, { ok: false, reason: 'no-route' }, `seed ${seed}`);
    else { assert.ok(r.ok, `seed ${seed}: ${JSON.stringify(r)}`); if (r.ok) assert.ok(Math.abs(r.cost - ref) < 1e-9, `seed ${seed}: ${r.cost} vs ${ref}`); }
    compared++;
  }
  assert.ok(compared >= 180, `compared ${compared}`);
});

// ---- doors, floors and stair links (NavWorld) ----
const room = () => [box(4, 4.2, 4, 5.4), box(4, 4.2, 6.6, 8), box(7.8, 8, 4, 8), box(4, 8, 4, 4.2), box(4, 8, 7.8, 8)];
const roomDoor = (state: NavDoor['state']): NavDoor => ({ id: 'd', floor: 'g', box: box(4, 4.2, 5.4, 6.6), state });

t('closed openable door is passable, locked door is not', () => {
  const nw = new NavWorld([{ id: 'g', area: AREA, boxes: room() }], [], [roomDoor('closed')]);
  const go = () => nw.route({ floor: 'g', x: 1, z: 1 }, { floor: 'g', x: 6, z: 6 });
  assert.ok(go().ok, 'closed');
  nw.setDoor('d', 'locked'); assert.deepEqual(go(), { ok: false, reason: 'no-route' });
  nw.setDoor('d', 'open'); assert.ok(go().ok, 'unlocked again');
});

t('different endpoints in the same cell preserve the start and the distance', () => {
  const g = buildGrid([], AREA), r = findPath(g, [1.01, 1.01], [1.11, 1.11]);
  assert.ok(r.ok);
  assert.deepEqual(r.points, [[1.01, 1.01], [1.11, 1.11]]);
  assert.ok(Math.abs(r.length - Math.hypot(0.1, 0.1)) < 1e-9);
});

t('changed topology: locking rebuilds once; opening and closing never rebuild', () => {
  const nw = new NavWorld([{ id: 'g', area: AREA, boxes: room() }], [], [roomDoor('closed')]);
  const go = () => nw.route({ floor: 'g', x: 1, z: 1 }, { floor: 'g', x: 6, z: 6 });
  const b0 = navBuilds();
  go(); nw.setDoor('d', 'open'); go(); nw.setDoor('d', 'closed'); go();
  assert.equal(navBuilds() - b0, 1, 'open/closed must reuse the grid');
  nw.setDoor('d', 'locked'); go(); go();
  assert.equal(navBuilds() - b0, 2, 'locking rebuilds once');
  nw.setDoor('d', 'closed'); go();
  assert.equal(navBuilds() - b0, 3, 'unlocking rebuilds once');
});

t('actor class: a wider radius gets its own grid and cannot pass a 1.12 m gap that the 0.3 m actor can', () => {
  const nw = new NavWorld([{ id: 'g', area: AREA, boxes: [box(3, 7, 0, 4.44), box(3, 7, 5.56, 10)] }], [], []);
  const b0 = navBuilds();
  assert.ok(nw.route({ floor: 'g', x: 1, z: 5 }, { floor: 'g', x: 9, z: 5 }, 0.3).ok);
  assert.deepEqual(nw.route({ floor: 'g', x: 1, z: 5 }, { floor: 'g', x: 9, z: 5 }, 0.45), { ok: false, reason: 'no-route' });
  assert.equal(navBuilds() - b0, 2);
  assert.notEqual(nw.grid('g', 0.3), nw.grid('g', 0.45));
});

const floors = () => [{ id: 'g', area: AREA, boxes: [] }, { id: 'u', area: AREA, boxes: [] }];
t('upstairs bed: the route climbs the stair link', () => {
  const nw = new NavWorld(floors(), [{ a: { floor: 'g', x: 9, z: 9 }, b: { floor: 'u', x: 9, z: 9 }, length: 4 }], []);
  const r = nw.route({ floor: 'g', x: 1, z: 1 }, { floor: 'u', x: 2, z: 2 });
  assert.ok(r.ok, JSON.stringify(r));
  if (!r.ok) return;
  assert.deepEqual(r.legs.map(l => l.floor), ['g', 'u']);
  assert.deepEqual(r.legs[0].points[r.legs[0].points.length - 1], [9, 9]);
  assert.deepEqual(r.legs[1].points[0], [9, 9]);
  assert.ok(Math.abs(r.length - (Math.hypot(8, 8) + 4 + Math.hypot(7, 7))) < 1e-9, `length ${r.length}`);
});

t('no stair to the floor: no route', () => {
  const nw = new NavWorld(floors(), [], []);
  assert.deepEqual(nw.route({ floor: 'g', x: 1, z: 1 }, { floor: 'u', x: 2, z: 2 }), { ok: false, reason: 'no-route' });
});

t('two stairs: the shorter total is chosen', () => {
  const nw = new NavWorld(floors(), [
    { a: { floor: 'g', x: 9, z: 9 }, b: { floor: 'u', x: 9, z: 9 }, length: 4 },
    { a: { floor: 'g', x: 1, z: 8 }, b: { floor: 'u', x: 1, z: 8 }, length: 6 },
  ], []);
  const r = nw.route({ floor: 'g', x: 1, z: 1 }, { floor: 'u', x: 2, z: 2 });
  assert.ok(r.ok);
  if (r.ok) { assert.deepEqual(r.legs[1].points[0], [1, 8]); assert.ok(Math.abs(r.length - (7 + 6 + Math.hypot(1, 6))) < 1e-9, `length ${r.length}`); }
});

t('nearestFit: a point the actor fits at is kept; one inside a bench moves to the nearest standable point, never through a wall', () => {
  const g = buildGrid([box(4, 6, 4, 4.5, 0.45), box(3, 7, 3, 3.1, 3)], AREA, 0.3);
  assert.deepEqual(nearestFit(g, 2, 2, 1), [2, 2]);
  const p = nearestFit(g, 5, 4.4, 1);
  assert.ok(p, 'found'); if (!p) return;
  assert.ok(Math.abs(p[0] - 5) < 0.06 && Math.abs(p[1] - 4.8) < 0.06, `moved to ${p}`);
  const pinch = buildGrid([box(3, 7, 3, 3.1, 3), box(3, 7, 2.3, 2.75, 0.45)], AREA, 0.3);
  assert.equal(nearestFit(pinch, 5, 2.85, 1), null, 'standable ground is only beyond the wall');
});

// ---- P13: bounded searches, components, shared scratch ----
t('a goal in another component is no-route without expanding a node', () => {
  const g = buildGrid([box(0, 10, 4.9, 5.1)], AREA, 0.3);
  const r = findPath(g, [5, 2], [5, 8]);
  assert.deepEqual(r, { ok: false, reason: 'no-route' });
  assert.equal(lastExpanded(), 0);
  const c = components(g);
  assert.equal(c[Math.floor(2 / 0.25) * g.w + 20] === c[Math.floor(8 / 0.25) * g.w + 20], false);
  assert.equal(c[Math.floor(5 / 0.25) * g.w + 20], -1, 'a blocked cell has no component');
});

t('the expansion cap returns search-cap', () => {
  // a serpentine: walls at x = 2, 4, 6, 8 with the gap alternating top and bottom
  const walls = [box(1.9, 2.1, 0, 8.5), box(3.9, 4.1, 1.5, 10), box(5.9, 6.1, 0, 8.5), box(7.9, 8.1, 1.5, 10)];
  const g = buildGrid(walls, AREA, 0.3);
  const full = findPath(g, [1, 1], [9, 1]);
  assert.ok(full.ok, JSON.stringify(full));
  assert.ok(lastExpanded() > 100, `expanded ${lastExpanded()}`);
  assert.deepEqual(findPath(g, [1, 1], [9, 1], 100), { ok: false, reason: 'search-cap' });
  assert.ok(lastExpanded() <= 100);
});

t('two grids of one size share scratch, and routes stay correct', () => {
  const ga = buildGrid([box(2, 8, 4.9, 5.1)], AREA, 0.3), gb = buildGrid([box(4.9, 5.1, 2, 8)], AREA, 0.3);
  const a0 = findPath(ga, [5, 3], [5, 8]), b0 = findPath(gb, [3, 5], [8, 5]);
  const before = scratchSets();
  for (let k = 0; k < 4; k++) {
    assert.deepEqual(findPath(buildGrid([box(2, 8, 4.9, 5.1)], AREA, 0.3), [5, 3], [5, 8]), a0);
    assert.deepEqual(findPath(gb, [3, 5], [8, 5]), b0);
  }
  assert.equal(scratchSets(), before, 'no new scratch for grids of a size already seen');
});

t('nearestFree: a free cell is its own answer; a blocked one snaps to the nearest free centre within maxR', () => {
  const g = buildGrid([box(4, 6, 4, 6)], AREA, 0.3);
  assert.deepEqual(nearestFree(g, 2, 2, 1), [2, 2]);
  const p = nearestFree(g, 5, 4.2, 1.5)!;
  assert.ok(p && !blockedAt(g, p[0], p[1]) && Math.hypot(p[0] - 5, p[1] - 4.2) <= 1.5, JSON.stringify(p));
  assert.equal(nearestFree(g, 5, 5, 0.5), null);
});

console.log(`${passed} passed`);
