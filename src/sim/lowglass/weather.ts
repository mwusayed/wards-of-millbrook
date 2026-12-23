// The Weight of Rain, D02 and C02: what the last three techniques reach, and the three ways home that go with them. Pure: the
// room's boxes, where you aim and who stands where go in; targets, pushes and footing come out. Ticks are 1/30 s.
import { discClear, type Box2, type RoomDef } from './rooms';
import { rayClear, type Aim } from './fork';
import type { P3 } from './travel';
export const RIME = { range: 9, aim: 9, hold: 210, mastery: 270, warn: 60, grace: 45, guide: 12, chill: 60, slowed: 2 } as const;
export const WIND = { range: 7, cone: 70, mastery: 85, push: 1.6, ticks: 6, bodies: 3 } as const;
export const PEAL = { range: 14, aim: 3, short: 24, full: 32, arc: 10, near: 3, others: 2, base: 12, cap: 30, outline: 90 } as const;
export const BRAKE = { fall: 2, ticks: 24, side: 1 } as const;
/** Someone a cast might touch. `r`: how wide it is; `light`: it can be pushed; `wet`: it stands in a spill or left one just now. */
export interface Mark { id: number; at: P3; r: number; light: boolean; wet: boolean }
/** A thing in the room a cast can work: a lip for Rime, a vane for Crosswind, a drum for Peal. */
export interface Spot { id: string; at: P3 }
const dist = (a: P3, b: P3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const hand = (a: Aim): P3 => a.hand ?? a.eye;
/** Degrees between the reticle and a point. */
const off = (a: Aim, p: P3) => { const d = dist(a.eye, p), l = Math.hypot(...a.dir); return d < 1e-6 || l < 1e-6 ? 0 : Math.acos(Math.max(-1, Math.min(1, ((p[0] - a.eye[0]) * a.dir[0] + (p[1] - a.eye[1]) * a.dir[1] + (p[2] - a.eye[2]) * a.dir[2]) / (d * l)))) * 180 / Math.PI; };
/** The thing under the reticle: nearest to its centre, then nearest to you, then by name. `seen` false: something is in the way. */
export function pickSpot(aim: Aim, spots: readonly Spot[], solids: readonly Box2[], range: number, deg: number): { spot: Spot; seen: boolean } | null {
  const h = hand(aim), on = spots.filter(q => dist(h, q.at) <= range + 1e-9 && off(aim, q.at) <= deg).sort((a, b) => off(aim, a.at) - off(aim, b.at) || dist(h, a.at) - dist(h, b.at) || (a.id < b.id ? -1 : 1)); if (!on.length) return null;
  const clear = on.find(q => rayClear(solids, h, q.at)); return clear ? { spot: clear, seen: true } : { spot: on[0], seen: false };
}
const flat = (aim: Aim, h: P3, p: P3, deg: number) => { const dx = p[0] - h[0], dz = p[2] - h[2], l = Math.hypot(dx, dz), f = Math.hypot(aim.dir[0], aim.dir[2]); return l < 1e-6 || f < 1e-6 || (dx * aim.dir[0] + dz * aim.dir[2]) / (l * f) >= Math.cos(deg / 2 * Math.PI / 180) - 1e-9; };
/** Who the wind reaches, nearest first. Light bodies are pushed (at most three); heavy ones only brace. A wall stops it. */
export function gust(aim: Aim, bodies: readonly Mark[], solids: readonly Box2[], deg: number): { push: Mark[]; brace: Mark[] } {
  const h = hand(aim), on = bodies.filter(b => dist(h, b.at) <= WIND.range + b.r && flat(aim, h, b.at, deg) && rayClear(solids, h, b.at)).sort((a, b) => dist(h, a.at) - dist(h, b.at) || a.id - b.id);
  return { push: on.filter(b => b.light).slice(0, WIND.bodies), brace: on.filter(b => !b.light) };
}
/** How far a body of radius r really goes when pushed: it stops at the first thing in its way and is never put through it. */
export function pushed(room: Pick<RoomDef, 'size'>, solids: readonly Box2[], from: readonly [number, number], dir: readonly [number, number], far: number, r: number): [number, number] {
  const l = Math.hypot(dir[0], dir[1]) || 1; let [x, z] = from; for (let d = 0.1; d <= far + 1e-9; d += 0.1) { const nx = from[0] + dir[0] / l * d, nz = from[1] + dir[1] / l * d; if (!discClear(room, solids, nx, nz, r, 0.2)) break; x = nx; z = nz; } return [x, z];
}
/** Cold slows up to two wet bodies near where you aim. */
export function chilled(aim: Aim, bodies: readonly Mark[], solids: readonly Box2[]): Mark[] { const h = hand(aim); return bodies.filter(b => b.wet && dist(h, b.at) <= RIME.range && flat(aim, h, b.at, 50) && rayClear(solids, h, b.at)).sort((a, b) => off(aim, a.at) - off(aim, b.at) || a.id - b.id).slice(0, RIME.slowed); }
export interface Rung { /** a body it strikes, or null when it is a drum */ body: Mark | null; drum: Spot | null; seen: boolean; others: Mark[]; damage: number }
/** What the bell strikes: one body or one drum. Held to the full, it also jumps once to at most two other wet bodies close by. */
export function peal(aim: Aim, bodies: readonly Mark[], drums: readonly Spot[], solids: readonly Box2[], charged: boolean): Rung | null {
  const h = hand(aim), /* degrees past its own edge: 0 while the reticle is on it, so of two in a line the nearer is struck */ edge = (b: Mark) => Math.max(0, off(aim, b.at) - Math.atan2(b.r + 0.1, dist(aim.eye, b.at)) * 180 / Math.PI), fit = (b: Mark) => dist(h, b.at) <= PEAL.range + b.r && edge(b) <= PEAL.aim;
  const on = bodies.filter(fit).sort((a, b) => edge(a) - edge(b) || dist(h, a.at) - dist(h, b.at) || a.id - b.id), body = on.find(b => rayClear(solids, h, b.at)) ?? null, d = pickSpot(aim, drums, solids, PEAL.range, 6);
  if (d?.seen && (!body || off(aim, d.spot.at) < Math.max(2, edge(body)))) return { body: null, drum: d.spot, seen: true, others: [], damage: 0 };
  if (!body) return on.length ? { body: on[0], drum: null, seen: false, others: [], damage: 0 } : d ? { body: null, drum: d.spot, seen: false, others: [], damage: 0 } : null;
  const others = charged ? bodies.filter(b => b.id !== body.id && b.wet && dist(b.at, body.at) <= PEAL.near && rayClear(solids, body.at, b.at)).sort((a, b) => dist(a.at, body.at) - dist(b.at, body.at) || a.id - b.id).slice(0, PEAL.others) : [];
  return { body, drum: null, seen: true, others, damage: charged ? PEAL.full : PEAL.short };
}
/** Whether a held Peal lets go this tick, and how: at the base beat if the button is up by then, at any later release, or at the cap. */
export function pealNow(age: number, held: boolean, fixed = false): 'short' | 'full' | null { if (age >= PEAL.cap) return 'full'; if (fixed || age < PEAL.base) return null; return held ? null : 'short'; }

// ───────────── TR3 · footing made of ice ─────────────
export interface StripDef { id: string; name: string; /** the strip, 0.35 m high */ top: Box2; /** the wet lip you aim at */ lip: P3; /** the dry pads at its two ends */ pads: [[number, number], [number, number]] }
/** One strip at a time. It never goes from under your feet: past its time it holds for 45 ticks more, then you are walked off it. */
export class Strip {
  id: string | null = null; until = 0; private over = 0;
  lay(id: string, tick: number, hold: number): boolean { const fresh = this.id !== id; if (this.id && fresh) return false; this.id = id; this.until = Math.max(this.until, tick + hold); this.over = 0; return fresh; }
  left(tick: number) { return this.id ? Math.max(0, this.until - tick) : 0; }
  /** `on`: somebody stands on it now. */
  tick(tick: number, on: boolean): 'warn' | 'gone' | 'guide' | null {
    if (!this.id) return null; const left = this.until - tick; if (left === RIME.warn) return 'warn'; if (left > 0) return null;
    if (!on) { this.clear(); return 'gone'; } return ++this.over === RIME.grace ? 'guide' : null;
  }
  /** Fire on it: it goes early, but never under anyone. */
  thaw(tick: number) { if (this.id) this.until = Math.min(this.until, tick + 1); }
  clear() { this.id = null; this.until = 0; this.over = 0; }
}
/** The nearer of two pads that is free, or null when both are taken. */
export const nearerPad = (pads: readonly (readonly [number, number])[], x: number, z: number, free: (p: readonly [number, number]) => boolean): readonly [number, number] | null => [...pads].sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)).find(free) ?? null;

// ───────────── TR4 · the coat ─────────────
/** One brake for each time you leave the ground: at most 2 m/s down, for at most 24 ticks, never up. */
export class Coat {
  private from = -1; private used = false;
  open(tick: number, falling: boolean): boolean { if (this.used || !falling || this.from >= 0) return false; this.used = true; this.from = tick; return true; }
  /** The fall speed to use this tick (vy is negative going down). */
  fall(tick: number, vy: number, onGround: boolean): number { if (onGround) { this.from = -1; this.used = false; return vy; } if (this.from >= 0 && tick - this.from >= BRAKE.ticks) this.from = -1; return this.from >= 0 ? Math.min(0, Math.max(vy, -BRAKE.fall)) : vy; }
  get up() { return this.from >= 0; }
  clear() { this.from = -1; this.used = false; }
}

// ───────────── TR5 · the relief cage ─────────────
export const CAGE = { door: 12, ride: 60, wait: 30 } as const;
export type CageEvent = 'shut' | 'arrive' | 'open' | 'held' | 'back';
/** Two docks and one closed box. The box does not carry a moving floor: its walls roll by and you step out at the other dock. */
export class Cage {
  at: 0 | 1 = 0; phase: 'idle' | 'closing' | 'riding' | 'waiting' | 'opening' = 'idle'; t = 0; aboard = false; private back = false;
  /** `aboard`: you are inside. Called from outside, the empty box comes to the other dock. */
  start(aboard: boolean): boolean { if (this.phase !== 'idle') return false; this.phase = 'closing'; this.t = 0; this.aboard = aboard; this.back = false; return true; }
  /** `blocked`: something stands where the far door opens. */
  tick(blocked: boolean): CageEvent | null {
    if (this.phase === 'idle') return null; this.t++;
    if (this.phase === 'closing' && this.t >= CAGE.door) { this.phase = 'riding'; this.t = 0; return 'shut'; }
    if (this.phase === 'riding' && this.t >= CAGE.ride) { if (blocked && !this.back) { this.phase = 'waiting'; this.t = 0; return 'held'; } return this.arrive(!this.back); }
    if (this.phase === 'waiting') { if (!blocked) return this.arrive(true); if (this.t >= CAGE.wait) { this.back = true; return this.arrive(false); } }
    if (this.phase === 'opening' && this.t >= CAGE.door) { this.phase = 'idle'; this.t = 0; this.aboard = false; return 'open'; }
    return null;
  }
  private arrive(across: boolean): CageEvent { if (across) this.at = this.at ? 0 : 1; this.phase = 'opening'; this.t = 0; return across ? 'arrive' : 'back'; }
  /** 0 to 1 along the ride, for the walls. */
  get k() { return this.phase === 'riding' ? this.t / CAGE.ride : 0; }
  clear() { this.phase = 'idle'; this.t = 0; this.aboard = false; this.back = false; }
}
