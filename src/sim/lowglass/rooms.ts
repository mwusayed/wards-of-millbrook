// The Weight of Rain, B02: what a room is, and whether it is fit to walk into. Pure geometry in metres, local to the room: origin
// at the floor's centre, north is -Z, east is +X. The render side (render/lowglass/room.ts) builds one room at a time from these.
import type { GameState } from '../state';
import type { Pipe, Seam } from './fork';
import type { StripDef } from './weather';
export type RoomId = 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5' | 'Z6' | 'Z7';
export interface Box2 { minX: number; maxX: number; minZ: number; maxZ: number; h: number }
/** `part` names a box that can move or go (a gate); the others never change. */
export interface Solid extends Box2 { part?: string }
export interface Pad { id: string; at: [number, number]; yaw: number; /** the gate (a solid's `part`) that shuts it off from the entry for now */ behind?: string }
/** A way out. `pad` is where you stand on this side when you arrive through it. */
export interface Door { id: string; /** as for a pad */ behind?: string; at: [number, number]; r: number; face: number; label: string; to: { room: RoomId | 'Z0'; pad: string }; pad: string; open?: (s: GameState) => boolean; shut?: string }
export interface Socket { id: string; at: [number, number]; r: number; face: number; label: string }
/** A place to catch when you fall past it (TR1): a walkable top, and the one direction (into it) it is caught from. */
export interface Lip { id: string; top: Box2; dir: [number, number] }
/** A fixed hauling line (TR2) between two cleats: where you stand, how high, and the ring overhead. */
export interface Cleat { at: [number, number]; y: number; ring: [number, number, number] }
export interface Line { id: string; name: string; a: Cleat; b: Cleat }
/** A wet channel you cannot keep your feet in: step into it and you are carried back to the bank you came from. */
export interface Slip { id: string; box: Box2; name: string }
/** A striped drop where the coat may be opened (TR4). */
export interface Chute { id: string; box: Box2 }
/** The relief cage (TR5): the two docks you stand in, 2 m square. */
export interface CageDef { name: string; docks: [[number, number], [number, number]] }
export interface RoomDef { strips?: StripDef[]; slips?: Slip[]; chutes?: Chute[]; cage?: CageDef; /** shallow water: whoever stands in it is wet */ spills?: Box2[]; lips?: Lip[]; lines?: Line[]; seams?: Seam[]; pipes?: Pipe[]; id: RoomId; name: string; size: [number, number]; height: number; entry: string; pads: Pad[]; doors: Door[]; sockets: Socket[]; solids: Solid[]; refuge: Box2[] }

export const BODY_R = 0.35;
const gap = (b: Box2, x: number, z: number) => Math.hypot(x - Math.max(b.minX, Math.min(x, b.maxX)), z - Math.max(b.minZ, Math.min(z, b.maxZ)));
/** Whether a disc of radius r at (x, z) is inside the room and clear of every solid taller than `step`. */
export function discClear(def: Pick<RoomDef, 'size'>, solids: readonly Box2[], x: number, z: number, r: number, step = 0): boolean {
  if (Math.abs(x) + r > def.size[0] / 2 || Math.abs(z) + r > def.size[1] / 2) return false;
  return !solids.some(b => b.h > step && gap(b, x, z) < r - 1e-6);
}
/** The cells a walker of radius r can reach from (x, z), on a 0.25 m grid. On the safe side: a gap under about 0.95 m may read as shut
 *  (the design's narrowest pinch is 1.4 m). */
export function walkFrom(def: Pick<RoomDef, 'size'>, solids: readonly Box2[], from: [number, number], r = BODY_R): (x: number, z: number, within?: number) => boolean {
  const C = 0.25, [W, D] = def.size, nx = Math.round(W / C), nz = Math.round(D / C), ok = new Int8Array(nx * nz), at = (i: number, j: number): [number, number] => [-W / 2 + (i + 0.5) * C, -D / 2 + (j + 0.5) * C];
  const free = (i: number, j: number) => { const k = j * nx + i; if (!ok[k]) { const [x, z] = at(i, j); ok[k] = discClear(def, solids, x, z, r) ? 1 : -1; } return ok[k] > 0; };
  const cell = (x: number, z: number): [number, number] => [Math.floor((x + W / 2) / C), Math.floor((z + D / 2) / C)];
  const seen = new Set<number>(), q: [number, number][] = [], push = (i: number, j: number) => { const k = j * nx + i; if (i >= 0 && j >= 0 && i < nx && j < nz && !seen.has(k) && free(i, j)) { seen.add(k); q.push([i, j]); } };
  { const [i, j] = cell(from[0], from[1]); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) push(i + a, j + b); }
  for (let n = 0; n < q.length; n++) { const [i, j] = q[n]; push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1); }
  return (x, z, within = 0.4) => { const [ci, cj] = cell(x, z), k = Math.ceil(within / C); for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) if (seen.has(j * nx + i)) { const [px, pz] = at(i, j); if (Math.hypot(px - x, pz - z) <= within) return true; } return false; };
}
/** Everything wrong with a room, in words that name the room and the thing. An empty list means it may be entered. */
export function faults(def: RoomDef, solids: readonly Box2[] = def.solids): string[] {
  const out: string[] = [], bad = (what: string) => out.push(`${def.id}: ${what}`);
  const nums = [...def.size, def.height, ...def.solids.flatMap(b => [b.minX, b.maxX, b.minZ, b.maxZ, b.h]), ...[...def.pads, ...def.doors, ...def.sockets].flatMap(p => p.at)];
  if (!nums.every(Number.isFinite)) { bad('a measurement is not a number'); return out; }
  for (const b of def.solids) if (b.minX >= b.maxX || b.minZ >= b.maxZ || b.h <= 0) bad(`an inside-out box near ${b.minX}, ${b.minZ}`);
  for (const [kind, l] of [['pad', def.pads], ['door', def.doors], ['socket', def.sockets]] as const) { const ids = l.map(p => p.id); if (new Set(ids).size !== ids.length) bad(`two ${kind}s share an id`); }
  const pad = (id: string) => def.pads.find(p => p.id === id), entry = pad(def.entry);
  if (!entry) { bad(`no pad "${def.entry}"`); return out; }
  if (!def.doors.length) bad('no way out');
  for (const p of def.pads) if (!discClear(def, solids, p.at[0], p.at[1], 0.4)) bad(`pad "${p.id}" is blocked`);
  const can = walkFrom(def, solids, entry.at);
  const shut = (g?: string) => !!g && solids.some(b => (b as Solid).part === g);
  for (const p of def.pads) if (!shut(p.behind) && !can(p.at[0], p.at[1])) bad(`pad "${p.id}" cannot be reached from "${def.entry}"`);
  for (const d of def.doors) { if (!pad(d.pad)) bad(`door "${d.id}" has no pad "${d.pad}"`); if (!shut(d.behind) && !can(d.at[0], d.at[1], d.r)) bad(`door "${d.id}" cannot be reached`); }
  return out;
}
/** A room whose lasting ways out are all shut would hold the player: the door it was entered by is always usable from inside. */
export const wayBack = (def: RoomDef, s: GameState) => def.doors.some(d => d.to.room === 'Z0' && (!d.open || d.open(s)));

// ───────────── walking about in a room (threats) ─────────────
/** What a low body steps over: kerbs and pallets, not stairs. */
export const LOW = 0.2;
/** Whether a body of radius r can go straight from a to b. */
export function sweepClear(def: Pick<RoomDef, 'size'>, solids: readonly Box2[], a: readonly [number, number], b: readonly [number, number], r: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2)); for (let i = 1; i <= n; i++) { const k = i / n; if (!discClear(def, solids, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, r, LOW)) return false; } return true;
}
/** The next point to walk to on the shortest way from a to b (half-metre grid, corners cut where the way is clear), or null when
 *  there is no way. A shut grille is simply a wall here. */
export function nextStep(def: Pick<RoomDef, 'size'>, solids: readonly Box2[], a: readonly [number, number], b: readonly [number, number], r: number): [number, number] | null {
  if (sweepClear(def, solids, a, b, r)) return [b[0], b[1]];
  const C = 0.5, [W, D] = def.size, nx = Math.round(W / C), nz = Math.round(D / C), at = (k: number): [number, number] => [-W / 2 + (k % nx + 0.5) * C, -D / 2 + (Math.floor(k / nx) + 0.5) * C], ok = new Int8Array(nx * nz);
  const free = (k: number) => { if (!ok[k]) { const [x, z] = at(k); ok[k] = discClear(def, solids, x, z, r, LOW) ? 1 : -1; } return ok[k] > 0; };
  const near = (p: readonly [number, number]) => { const i = Math.floor((p[0] + W / 2) / C), j = Math.floor((p[1] + D / 2) / C); let best = -1, bd = 1.6; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const x = i + di, z = j + dj; if (x < 0 || z < 0 || x >= nx || z >= nz) continue; const k = z * nx + x, [px, pz] = at(k), d = Math.hypot(px - p[0], pz - p[1]); if (d < bd && free(k)) { bd = d; best = k; } } return best; };
  const s = near(a), t = near(b); if (s < 0 || t < 0) return null;
  // breadth first from the goal, so every cell knows its way there; neighbours in one fixed order
  const from = new Int32Array(nx * nz).fill(-1), q = [t]; from[t] = t; for (let n = 0; n < q.length && from[s] < 0; n++) { const k = q[n], i = k % nx, j = Math.floor(k / nx); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = i + di, z = j + dj, m = z * nx + x; if (x >= 0 && z >= 0 && x < nx && z < nz && from[m] < 0 && free(m)) { from[m] = k; q.push(m); } } }
  if (from[s] < 0) return null;
  let k = s, best = at(s); for (let n = 0; n < 40 && k !== t; n++) { k = from[k]; const p = at(k); if (sweepClear(def, solids, a, p, r)) best = p; else break; } return best;
}
