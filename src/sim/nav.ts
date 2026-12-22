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
export type NavFail = 'start-blocked' | 'goal-blocked' | 'no-route' | 'out-of-region' | 'search-cap';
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
/** P12: the straight segment a-b keeps at least `r` from every collider of the grid, measured exactly (not by cells, which
 *  near a wall are blocked a little early). */
export const segmentClear = (g: NavGrid, a: [number, number], b: [number, number], r: number) => g.solid.every(box => segBoxDist(a, b, box) >= r);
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

/** P13: the nearest free cell centre within `maxR` of (x, z), or (x, z) itself when its own cell is free; null when
 *  none. Cells only, no exact box checks: for goals an actor cannot stand on (against a wall, on a ledge). */
export function nearestFree(g: NavGrid, x: number, z: number, maxR: number): [number, number] | null {
  if (!blockedAt(g, x, z)) return [x, z];
  const [i0, j0] = cellOf(g, x, z), R = Math.ceil(maxR / g.cell) + 1;
  let best: [number, number] | null = null, bd = maxR;
  for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) {
    if (isBlocked(g, i, j)) continue;
    const c = centre(g, i, j), d = Math.hypot(c[0] - x, c[1] - z);
    if (d <= bd) { best = c; bd = d; }
  }
  return best;
}

// ---- P13: connected components (4-connected free cells, the same reachability as the search, which never cuts a
// corner), labelled once per grid on first use, so an unreachable goal is answered without a search ----
const comps = new WeakMap<NavGrid, Int32Array>();
export function components(g: NavGrid): Int32Array {
  let c = comps.get(g); if (c) return c;
  const n = g.w * g.h, w = g.w; c = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n); let label = 0;
  for (let k0 = 0; k0 < n; k0++) {
    if (g.blocked[k0] || c[k0] >= 0) continue;
    let top = 0; stack[top++] = k0; c[k0] = label;
    while (top) {
      const k = stack[--top], i = k % w;
      if (i > 0 && !g.blocked[k - 1] && c[k - 1] < 0) { c[k - 1] = label; stack[top++] = k - 1; }
      if (i < w - 1 && !g.blocked[k + 1] && c[k + 1] < 0) { c[k + 1] = label; stack[top++] = k + 1; }
      if (k >= w && !g.blocked[k - w] && c[k - w] < 0) { c[k - w] = label; stack[top++] = k - w; }
      if (k + w < n && !g.blocked[k + w] && c[k + w] < 0) { c[k + w] = label; stack[top++] = k + w; }
    }
    label++;
  }
  comps.set(g, c);
  return c;
}

// ---- A* with reusable scratch buffers (P13: one set per grid size, shared by every grid of that size) ----
interface Scratch { gs: Float64Array; came: Int32Array; stamp: Uint32Array; closed: Uint32Array; gen: number }
const scratch = new Map<number, Scratch>();
/** How many scratch sets exist (tests use it to prove grids of one size share one). */
export const scratchSets = () => scratch.size;
let expanded = 0;
/** Nodes the last findPath expanded (0 when it answered without a search). */
export const lastExpanded = () => expanded;
const DIRS: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

function search(g: NavGrid, s: number, e: number, maxExpand: number): { cells: number[]; cost: number } | null | 'cap' {
  const n = g.w * g.h;
  let S = scratch.get(n);
  if (!S) { S = { gs: new Float64Array(n), came: new Int32Array(n), stamp: new Uint32Array(n), closed: new Uint32Array(n), gen: 0 }; scratch.set(n, S); }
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
    if (u !== e && ++expanded > maxExpand) { expanded = maxExpand; return 'cap'; }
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
export function findPath(g: NavGrid, from: [number, number], to: [number, number], maxExpand = Infinity): NavResult {
  expanded = 0;
  if (!inArea(g, from[0], from[1]) || !inArea(g, to[0], to[1])) return { ok: false, reason: 'out-of-region' };
  // P13: the exact checks at each end only ever look within NAV_SNAP of it, so only the boxes near it can matter (a
  // 128 m enemy window holds thousands; the answers are the same)
  const reach = B.NAV_SNAP + g.radius + 1, nearTo = g.solid.filter(b => pointBoxDist(to[0], to[1], b) < reach);
  if (!nearTo.every(b => pointBoxDist(to[0], to[1], b) >= g.radius && !insideBox(to[0], to[1], b))) return { ok: false, reason: 'goal-blocked' };
  const goalIn = !blockedAt(g, to[0], to[1]);
  const gEnd = goalIn ? to : snap(g, to[0], to[1], c => nearTo.every(b => segBoxDist(c, to, b) >= g.radius));
  if (!gEnd) return { ok: false, reason: 'goal-blocked' };
  const nearFrom = g.solid.filter(b => pointBoxDist(from[0], from[1], b) < reach);
  if (nearFrom.some(b => insideBox(from[0], from[1], b))) return { ok: false, reason: 'start-blocked' };
  const startIn = !blockedAt(g, from[0], from[1]);
  const sEnd = startIn ? from : snap(g, from[0], from[1], c => !nearFrom.some(b => segHitsBox(from, c, b)));
  if (!sEnd) return { ok: false, reason: 'start-blocked' };
  const [si, sj] = cellOf(g, sEnd[0], sEnd[1]), [ei, ej] = cellOf(g, gEnd[0], gEnd[1]);
  const sk = sj * g.w + si, ek = ej * g.w + ei, comp = components(g);
  if (comp[sk] !== comp[ek]) return { ok: false, reason: 'no-route' };
  const found = search(g, sk, ek, maxExpand);
  if (found === 'cap') return { ok: false, reason: 'search-cap' };
  if (!found) return { ok: false, reason: 'no-route' };
  const raw: [number, number][] = found.cells.map(k => centre(g, k % g.w, Math.floor(k / g.w)));
  raw[0] = sEnd;
  // A one-cell search still has two exact endpoints.
  if (raw.length === 1) raw.push(gEnd);
  else raw[raw.length - 1] = gEnd;
  if (!startIn) raw.unshift(from);
  if (!goalIn) raw.push(to);
  // String-pull: keep a point only where the line from the last kept point to the next one is not clear.
  const pts: [number, number][] = [raw[0]];
  for (let k = 1; k < raw.length - 1; k++) if (!clearLine(g, pts[pts.length - 1], raw[k + 1])) pts.push(raw[k]);
  pts.push(raw[raw.length - 1]);
  let length = 0; for (let k = 1; k < pts.length; k++) length += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  return { ok: true, points: pts, length, cost: found.cost };
}

// ---- Regions, doors and floors ----
export type DoorState = 'open' | 'closed' | 'locked';
/** `box` fills the opening. Only a locked door blocks navigation; a closed door is opened by whoever walks through. */
export interface NavDoor { id: string; floor: string; box: NavBox; state: DoorState }
/** A floor is one region with its own walk grid. Floors that share x/z never share cells. */
export interface NavFloor { id: string; area: NavArea; boxes: NavBox[] }
export interface NavPoint { floor: string; x: number; z: number }
export interface StairLink { a: NavPoint; b: NavPoint; length: number }
export type NavRoute =
  | { ok: true; legs: { floor: string; points: [number, number][] }[]; length: number }
  | { ok: false; reason: NavFail };

export class NavWorld {
  private floors = new Map<string, NavFloor>();
  private version = new Map<string, number>();
  private cache = new Map<string, NavGrid>();
  private doors = new Map<string, NavDoor>();
  constructor(floors: NavFloor[], private stairs: StairLink[], doors: NavDoor[]) {
    for (const f of floors) { this.floors.set(f.id, f); this.version.set(f.id, 0); }
    for (const d of doors) this.doors.set(d.id, { ...d });
  }
  door(id: string): NavDoor | undefined { return this.doors.get(id); }
  hasFloor(id: string): boolean { return this.floors.has(id); }
  /** Opening or closing never changes the topology; locking or unlocking bumps the floor's version once. */
  setDoor(id: string, s: DoorState): void {
    const d = this.doors.get(id); if (!d || d.state === s) return;
    const topo = (d.state === 'locked') !== (s === 'locked');
    d.state = s;
    if (topo) this.version.set(d.floor, (this.version.get(d.floor) ?? 0) + 1);
  }
  /** The walk grid for a floor and an actor radius, built lazily and cached by floor, radius and topology version. */
  grid(floor: string, radius = B.NAV_NPC_RADIUS): NavGrid {
    const f = this.floors.get(floor); if (!f) throw new Error(`unknown floor ${floor}`);
    const v = this.version.get(floor) ?? 0, key = `${floor}:${radius}`, hit = this.cache.get(key);
    if (hit && hit.version === v) return hit;
    const locked = [...this.doors.values()].filter(d => d.floor === floor && d.state === 'locked').map(d => d.box);
    const g = buildGrid(locked.length ? f.boxes.concat(locked) : f.boxes, f.area, radius, B.NAV_MIN_HEIGHT, v);
    this.cache.set(key, g);
    return g;
  }
  route(from: NavPoint, to: NavPoint, radius = B.NAV_NPC_RADIUS): NavRoute {
    if (!this.floors.has(from.floor) || !this.floors.has(to.floor)) return { ok: false, reason: 'out-of-region' };
    if (from.floor === to.floor) {
      const r = findPath(this.grid(from.floor, radius), [from.x, from.z], [to.x, to.z]);
      return r.ok ? { ok: true, legs: [{ floor: from.floor, points: r.points }], length: r.length } : r;
    }
    // Check both ends first so a bad goal reports why, not just 'no-route'.
    const gEnd = this.grid(to.floor, radius), gStart = this.grid(from.floor, radius);
    if (!inArea(gEnd, to.x, to.z) || !inArea(gStart, from.x, from.z)) return { ok: false, reason: 'out-of-region' };
    if (!fits(gEnd, to.x, to.z)) return { ok: false, reason: 'goal-blocked' };
    // Dijkstra over the start, the goal and every stair end; walking legs are found on demand.
    const nodes: NavPoint[] = [from, to];
    for (const s of this.stairs) nodes.push(s.a, s.b);
    const n = nodes.length, dist = new Array<number>(n).fill(Infinity), prev = new Array<number>(n).fill(-1), done = new Array<boolean>(n).fill(false);
    const walk = new Map<string, NavResult>();
    const leg = (i: number, j: number): NavResult => {
      const k = `${i}:${j}`; let r = walk.get(k);
      if (!r) { r = findPath(this.grid(nodes[i].floor, radius), [nodes[i].x, nodes[i].z], [nodes[j].x, nodes[j].z]); walk.set(k, r); }
      return r;
    };
    const stairOf = (i: number) => (i >= 2 ? { s: (i - 2) >> 1, other: i % 2 === 0 ? i + 1 : i - 1 } : null);
    dist[0] = 0;
    for (;;) {
      let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || u === 1) break;
      done[u] = true;
      const st = stairOf(u);
      if (st && prev[u] !== st.other) { const o = st.other, d = dist[u] + this.stairs[st.s].length; if (d < dist[o]) { dist[o] = d; prev[o] = u; } }
      for (let j = 1; j < n; j++) {
        if (j === u || done[j] || nodes[j].floor !== nodes[u].floor) continue;
        const r = leg(u, j); if (!r.ok) continue;
        if (dist[u] + r.length < dist[j]) { dist[j] = dist[u] + r.length; prev[j] = u; }
      }
    }
    if (dist[1] === Infinity) return { ok: false, reason: 'no-route' };
    const chain: number[] = []; for (let k = 1; k >= 0; k = prev[k]) chain.push(k);
    chain.reverse();
    const legs: { floor: string; points: [number, number][] }[] = [];
    for (let k = 1; k < chain.length; k++) {
      const a = chain[k - 1], b = chain[k];
      if (nodes[a].floor !== nodes[b].floor) continue; // a stair climb
      const r = leg(a, b) as Extract<NavResult, { ok: true }>;
      legs.push({ floor: nodes[a].floor, points: r.points });
    }
    return { ok: true, legs, length: dist[1] };
  }
}

/** P12: waypoints (ends excluded) for a walker with no route of its own, from `from` to `to` on one floor. Null when
 *  the straight line is clear, so the walk is exactly the source walk, and null when navigation refuses, so the source
 *  walk is kept. Used for source-schedule townsfolk, whose straight walk can otherwise slide along a wall for hours. */
export function detourVia(w: NavWorld, floor: string, from: [number, number], to: [number, number]): [number, number][] | null {
  if (!w.hasFloor(floor) || clearLine(w.grid(floor), from, to)) return null;
  const r = w.route({ floor, x: from[0], z: from[1] }, { floor, x: to[0], z: to[1] });
  return r.ok ? r.legs[0].points.slice(1, -1) : null;
}

/** The nearest point within `maxR` where an actor of the grid's radius can stand, reached by a straight line that enters
 *  no collider (it may leave the ones the point is in): a seat on a bench resolves to the floor in front of it, never
 *  to the far side of a wall. Null when there is none. */
export function nearestFit(g: NavGrid, x: number, z: number, maxR: number): [number, number] | null {
  if (fits(g, x, z)) return [x, z];
  const own = g.solid.filter(b => insideBox(x, z, b));
  for (let d = 0.05; d <= maxR + 1e-9; d += 0.05) {
    let best: [number, number] | null = null, bestA = Infinity;
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2, p: [number, number] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (!fits(g, p[0], p[1]) || g.solid.some(b => !own.includes(b) && segHitsBox([x, z], p, b))) continue;
      if (k < bestA) { best = [+p[0].toFixed(3), +p[1].toFixed(3)]; bestA = k; }
    }
    if (best) return best;
  }
  return null;
}
