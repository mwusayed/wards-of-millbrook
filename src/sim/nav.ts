// Game-owned navigation for walking actors (Stage B, P10). Pure: no three, PlayCanvas, DOM or bot bridge.
// One walk grid per region and actor radius, built from the colliders. A cell is free only when an actor of the
// grid's radius fits anywhere inside it, so a straight leg through free cells keeps its clearance. Search is A* with
// 8 neighbours, no corner cutting and the octile heuristic (consistent with costs 1 and sqrt 2), and every failure is
// a reason, never a silently moved goal.
import * as B from './balance';

export interface NavBox { minX: number; maxX: number; minZ: number; maxZ: number; h: number }
export interface NavArea { x0: number; x1: number; z0: number; z1: number }
export interface NavGrid {
  area: NavArea; cell: number; radius: number; w: number; h: number; blocked: Uint8Array; version: number;
  /** The colliders that block this grid, kept for exact checks at the two ends of a route. */
  solid: NavBox[];
}
export type NavFail = 'start-blocked' | 'goal-blocked' | 'no-route' | 'out-of-region';
export type NavResult =
  | { ok: true; points: [number, number][]; length: number; cost: number }
  | { ok: false; reason: NavFail };

let builds = 0;
/** How many grids have been built since load (tests use it to prove caching). */
export const navBuilds = () => builds;

export function buildGrid(boxes: NavBox[], area: NavArea, radius = B.NAV_NPC_RADIUS, minHeight = B.NAV_MIN_HEIGHT, version = 0): NavGrid {
  const cell = B.NAV_CELL;
  const w = Math.ceil((area.x1 - area.x0) / cell - 1e-9), h = Math.ceil((area.z1 - area.z0) / cell - 1e-9);
  const blocked = new Uint8Array(w * h);
  const solid = boxes.filter(b => b.h > minHeight && b.maxX + radius > area.x0 && b.minX - radius < area.x1 && b.maxZ + radius > area.z0 && b.minZ - radius < area.z1);
  const r2 = radius * radius;
  for (const b of solid) {
    const i0 = Math.max(0, Math.floor((b.minX - radius - area.x0) / cell)), i1 = Math.min(w - 1, Math.floor((b.maxX + radius - area.x0) / cell));
    const j0 = Math.max(0, Math.floor((b.minZ - radius - area.z0) / cell)), j1 = Math.min(h - 1, Math.floor((b.maxZ + radius - area.z0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * w + i; if (blocked[k]) continue;
      const cx0 = area.x0 + i * cell, cz0 = area.z0 + j * cell;
      const gx = Math.max(b.minX - (cx0 + cell), cx0 - b.maxX), gz = Math.max(b.minZ - (cz0 + cell), cz0 - b.maxZ);
      if (gx < 0 && gz < 0) { blocked[k] = 1; continue; }
      const dx = Math.max(gx, 0), dz = Math.max(gz, 0);
      if (dx * dx + dz * dz < r2) blocked[k] = 1;
    }
  }
  builds++;
  return { area, cell, radius, w, h, blocked, version, solid };
}

const inArea = (g: NavGrid, x: number, z: number) => x >= g.area.x0 && x < g.area.x1 && z >= g.area.z0 && z < g.area.z1;
const cellOf = (g: NavGrid, x: number, z: number) => [Math.floor((x - g.area.x0) / g.cell), Math.floor((z - g.area.z0) / g.cell)] as const;
const isBlocked = (g: NavGrid, i: number, j: number) => i < 0 || j < 0 || i >= g.w || j >= g.h || g.blocked[j * g.w + i] === 1;
const centre = (g: NavGrid, i: number, j: number): [number, number] => [g.area.x0 + (i + 0.5) * g.cell, g.area.z0 + (j + 0.5) * g.cell];

/** True when (x, z) is outside the grid or its cell is not fully free. */
export function blockedAt(g: NavGrid, x: number, z: number): boolean {
  if (!inArea(g, x, z)) return true;
  const [i, j] = cellOf(g, x, z); return isBlocked(g, i, j);
}

/** Every cell the segment a-b passes through is free. Passing exactly through a cell corner needs both side cells
 *  free, so smoothing can never slip diagonally between two blocked cells. */
export function clearLine(g: NavGrid, a: [number, number], b: [number, number]): boolean {
  if (!inArea(g, a[0], a[1]) || !inArea(g, b[0], b[1])) return false;
  let [i, j] = cellOf(g, a[0], a[1]);
  if (isBlocked(g, i, j)) return false;
  const dx = b[0] - a[0], dz = b[1] - a[1], si = Math.sign(dx), sj = Math.sign(dz), c = g.cell;
  const tdx = si ? c / Math.abs(dx) : Infinity, tdz = sj ? c / Math.abs(dz) : Infinity;
  const cx0 = g.area.x0 + i * c, cz0 = g.area.z0 + j * c;
  let tx = si > 0 ? (cx0 + c - a[0]) / dx : si < 0 ? (cx0 - a[0]) / dx : Infinity;
  let tz = sj > 0 ? (cz0 + c - a[1]) / dz : sj < 0 ? (cz0 - a[1]) / dz : Infinity;
  while (Math.min(tx, tz) <= 1) {
    if (Math.abs(tx - tz) < 1e-9) {
      if (isBlocked(g, i + si, j) || isBlocked(g, i, j + sj)) return false;
      i += si; j += sj; tx += tdx; tz += tdz;
    } else if (tx < tz) { i += si; tx += tdx; } else { j += sj; tz += tdz; }
    if (isBlocked(g, i, j)) return false;
  }
  return true;
}

// ---- exact geometry, used only at the two ends of a route ----
function pointBoxDist(x: number, z: number, b: NavBox): number {
  const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
  return Math.hypot(dx, dz);
}
const insideBox = (x: number, z: number, b: NavBox) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
function segHitsBox(a: [number, number], p: [number, number], b: NavBox): boolean {
  let t0 = 0, t1 = 1; const d = [p[0] - a[0], p[1] - a[1]], lo = [b.minX, b.minZ], hi = [b.maxX, b.maxZ];
  for (let k = 0; k < 2; k++) {
    if (Math.abs(d[k]) < 1e-12) { if (a[k] <= lo[k] || a[k] >= hi[k]) return false; continue; }
    let u = (lo[k] - a[k]) / d[k], v = (hi[k] - a[k]) / d[k]; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false;
  }
  return true;
}
function pointSegDist(x: number, z: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)) : 0;
  return Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z);
}
function segBoxDist(a: [number, number], b: [number, number], box: NavBox): number {
  if (segHitsBox(a, b, box)) return 0;
  let d = Math.min(pointBoxDist(a[0], a[1], box), pointBoxDist(b[0], b[1], box));
  for (const [x, z] of [[box.minX, box.minZ], [box.maxX, box.minZ], [box.minX, box.maxZ], [box.maxX, box.maxZ]]) d = Math.min(d, pointSegDist(x, z, a, b));
  return d;
}
/** An actor of the grid's radius can stand at (x, z). */
export const fits = (g: NavGrid, x: number, z: number) => g.solid.every(b => pointBoxDist(x, z, b) >= g.radius && !insideBox(x, z, b));

/** Nearest free cell centre within NAV_SNAP that `ok` accepts, or null. */
function snap(g: NavGrid, x: number, z: number, ok: (c: [number, number]) => boolean): [number, number] | null {
  const [i0, j0] = cellOf(g, x, z), R = Math.ceil(B.NAV_SNAP / g.cell) + 1;
  let best: [number, number] | null = null, bd = B.NAV_SNAP;
  for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) {
    if (isBlocked(g, i, j)) continue;
    const c = centre(g, i, j), d = Math.hypot(c[0] - x, c[1] - z);
    if (d <= bd && ok(c)) { best = c; bd = d; }
  }
  return best;
}

// ---- A* with reusable scratch buffers (one set per grid) ----
interface Scratch { gs: Float64Array; came: Int32Array; stamp: Uint32Array; closed: Uint32Array; gen: number }
const scratch = new WeakMap<NavGrid, Scratch>();
const DIRS: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

function search(g: NavGrid, s: number, e: number): { cells: number[]; cost: number } | null {
  const n = g.w * g.h;
  let S = scratch.get(g);
  if (!S) { S = { gs: new Float64Array(n), came: new Int32Array(n), stamp: new Uint32Array(n), closed: new Uint32Array(n), gen: 0 }; scratch.set(g, S); }
  const gen = ++S.gen, { gs, came, stamp, closed } = S, w = g.w, c = g.cell;
  const ei = e % w, ej = (e - ei) / w;
  const hcost = (k: number) => { const i = k % w, dx = Math.abs(i - ei), dz = Math.abs((k - i) / w - ej); return c * (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)); };
  // binary heap of (f, node)
  const hf: number[] = [], hn: number[] = [];
  const push = (f: number, k: number) => {
    let p = hf.length; hf.push(f); hn.push(k);
    while (p > 0) { const q = (p - 1) >> 1; if (hf[q] <= f) break; hf[p] = hf[q]; hn[p] = hn[q]; p = q; }
    hf[p] = f; hn[p] = k;
  };
  const pop = () => {
    const k = hn[0], lf = hf.pop()!, lk = hn.pop()!;
    if (hf.length) {
      let p = 0; const m = hf.length;
      for (;;) { let q = 2 * p + 1; if (q >= m) break; if (q + 1 < m && hf[q + 1] < hf[q]) q++; if (hf[q] >= lf) break; hf[p] = hf[q]; hn[p] = hn[q]; p = q; }
      hf[p] = lf; hn[p] = lk;
    }
    return k;
  };
  stamp[s] = gen; gs[s] = 0; came[s] = -1; push(hcost(s), s);
  while (hf.length) {
    const u = pop(); if (closed[u] === gen) continue; closed[u] = gen;
    if (u === e) {
      const cells: number[] = []; for (let k = e; k >= 0; k = came[k]) cells.push(k);
      return { cells: cells.reverse(), cost: gs[e] };
    }
    const ui = u % w, uj = (u - ui) / w;
    for (const [di, dj, m] of DIRS) {
      const vi = ui + di, vj = uj + dj; if (isBlocked(g, vi, vj)) continue;
      if (di && dj && (isBlocked(g, vi, uj) || isBlocked(g, ui, vj))) continue;
      const v = vj * w + vi; if (closed[v] === gen) continue;
      const ng = gs[u] + m * c;
      if (stamp[v] !== gen || ng < gs[v]) { stamp[v] = gen; gs[v] = ng; came[v] = u; push(ng + hcost(v), v); }
    }
  }
  return null;
}

/** Route for an actor of the grid's radius from `from` to `to`. The route starts at the actor's real position and ends
 *  exactly at the goal; only ends whose own cell is not fully free join the grid through NAV_SNAP, along a clear line. */
export function findPath(g: NavGrid, from: [number, number], to: [number, number]): NavResult {
  if (!inArea(g, from[0], from[1]) || !inArea(g, to[0], to[1])) return { ok: false, reason: 'out-of-region' };
  if (!fits(g, to[0], to[1])) return { ok: false, reason: 'goal-blocked' };
  const goalIn = !blockedAt(g, to[0], to[1]);
  const gEnd = goalIn ? to : snap(g, to[0], to[1], c => g.solid.every(b => segBoxDist(c, to, b) >= g.radius));
  if (!gEnd) return { ok: false, reason: 'goal-blocked' };
  if (g.solid.some(b => insideBox(from[0], from[1], b))) return { ok: false, reason: 'start-blocked' };
  const startIn = !blockedAt(g, from[0], from[1]);
  const sEnd = startIn ? from : snap(g, from[0], from[1], c => !g.solid.some(b => segHitsBox(from, c, b)));
  if (!sEnd) return { ok: false, reason: 'start-blocked' };
  const [si, sj] = cellOf(g, sEnd[0], sEnd[1]), [ei, ej] = cellOf(g, gEnd[0], gEnd[1]);
  const found = search(g, sj * g.w + si, ej * g.w + ei);
  if (!found) return { ok: false, reason: 'no-route' };
  const raw: [number, number][] = found.cells.map(k => centre(g, k % g.w, Math.floor(k / g.w)));
  raw[0] = sEnd; raw[raw.length - 1] = gEnd;
  if (!startIn) raw.unshift(from);
  if (!goalIn) raw.push(to);
  // String-pull: keep a point only where the line from the last kept point to the next one is not clear.
  const pts: [number, number][] = [raw[0]];
  for (let k = 1; k < raw.length - 1; k++) if (!clearLine(g, pts[pts.length - 1], raw[k + 1])) pts.push(raw[k]);
  pts.push(raw[raw.length - 1]);
  let length = 0; for (let k = 1; k < pts.length; k++) length += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  return { ok: true, points: pts, length, cost: found.cost };
}
