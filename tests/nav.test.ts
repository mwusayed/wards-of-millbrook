// Headless tests for the game-owned walk grid and path search (Stage B, P10). Pure: no three, PlayCanvas or DOM.
// A cell is free only when an actor of the grid's radius fits anywhere inside it, so paths through free cells keep
// their clearance after smoothing. Run: npm run test:routine
import assert from 'node:assert/strict';
import { buildGrid, findPath, clearLine, blockedAt, type NavBox, type NavGrid } from '../src/sim/nav';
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

console.log(`${passed} passed`);
