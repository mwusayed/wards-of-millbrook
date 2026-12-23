// The Weight of Rain, C01: the two ways the chapter moves your body. TR1, the lip catch: falling past a chalk lip you are
// facing, a tap of jump takes hold and pulls you up. TR2, the fixed line: a windlass (free) or a haul (a cast) carries you between
// two cleats. Pure and tick-driven, in the room's own metres: the caller owns the body, the presses and the payment.
//   ground → acquire → committed → settle → ground
// Every try is checked before it takes hold of the body and again when it commits. A refused try costs nothing. The game's own
// limits (a 0.6 m step, nothing above 1.2 m can be stood on) are unchanged and hold here too.
import { WALK_TOP_MAX } from '../climb';
import { BODY_R, type Box2, type Line, type Lip, type RoomDef } from './rooms';
export type { Line, Lip } from './rooms';
export type P3 = [number, number, number];
export interface Feet { x: number; y: number; z: number; vy: number; yaw: number; onGround: boolean; stamina: number; spent: boolean }
/** The room as it is this tick. `occupied`: whether anyone else stands within r of a point. */
export interface Ground { solids: readonly Box2[]; ceiling: number; occupied(x: number, z: number, r: number): boolean }
export const LIP = { below: 0.45, reach: 0.55, dot: 0.65, disc: 0.4, in: 0.45, stamina: 8, hold: 3, pull: 9, settle: 4, head: 1.75 } as const;
export const LINE = { span: 8, rise: 0.3, near: 1.2, cast: 9, crank: 90, ride: 24, settle: 5, arc: 0.18, sweep: 0.15 } as const;
/** none: nothing to catch here (say nothing). far: not standing by a cleat. line: the line itself is not fit to use. */
export type Refusal = 'none' | 'tired' | 'blocked' | 'occupied' | 'far' | 'line';
export interface Plan { kind: 'lip' | 'line'; id: string; how: 'catch' | 'cast' | 'crank'; from: P3; to: P3; /** the cleats of a line, start first */ ends: P3[]; wind: number; go: number; settle: number; skip: Box2 | null }
export type Planned = { ok: true; plan: Plan } | { ok: false; why: Refusal };
const no = (why: Refusal): Planned => ({ ok: false, why });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const gap = (b: Box2, x: number, z: number) => Math.hypot(x - clamp(x, b.minX, b.maxX), z - clamp(z, b.minZ, b.maxZ));
/** Room for a body of radius r with its feet at y. What is under the feet does not count. */
const clear = (g: Ground, x: number, y: number, z: number, r: number, skip: Box2 | null = null) => y + LIP.head <= g.ceiling && !g.solids.some(b => b !== skip && !(skip && same(b, skip)) && b.h > y + 0.02 && gap(b, x, z) < r - 1e-6);
const same = (a: Box2, b: Box2) => a.minX === b.minX && a.maxX === b.maxX && a.minZ === b.minZ && a.maxZ === b.maxZ && a.h === b.h;

export function planLip(f: Feet, lips: readonly Lip[], g: Ground): Planned {
  if (f.onGround || f.vy >= 0) return no('none');
  for (const l of lips) {
    const t = l.top, [dx, dz] = l.dir; if (t.h > WALK_TOP_MAX) continue;
    const below = t.h - f.y; if (below < 0 || below > LIP.below + 1e-9) continue;
    if (-Math.sin(f.yaw) * dx - Math.cos(f.yaw) * dz < LIP.dot) continue;
    // the caught edge is the side of the top you come from; `out` is how far outside it you are (a little inside still counts)
    const edge = dx ? (dx > 0 ? t.minX : t.maxX) : dz > 0 ? t.minZ : t.maxZ, out = (edge - (dx ? f.x : f.z)) * (dx || dz); if (Math.abs(out) > LIP.reach + 1e-9) continue;
    const side = dx ? f.z : f.x, lo = dx ? t.minZ : t.minX, hi = dx ? t.maxZ : t.maxX; if (side < lo || side > hi || hi - lo < 2 * LIP.disc) continue;
    const s = clamp(side, lo + LIP.disc, hi - LIP.disc), depth = edge + (dx || dz) * LIP.in, to: P3 = dx ? [depth, t.h, s] : [s, t.h, depth];
    if (f.spent || f.stamina < LIP.stamina) return no('tired');
    if (!clear(g, to[0], to[1], to[2], LIP.disc)) return no('blocked');
    if (g.occupied(to[0], to[2], 2 * BODY_R)) return no('occupied');
    return { ok: true, plan: { kind: 'lip', id: l.id, how: 'catch', from: [f.x, f.y, f.z], to, ends: [], wind: LIP.hold, go: LIP.pull, settle: LIP.settle, skip: t } };
  }
  return no('none');
}

const point = (from: P3, to: P3, k: number): P3 => { const e = k * k * (3 - 2 * k); return [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e + LINE.arc * Math.sin(Math.PI * e), from[2] + (to[2] - from[2]) * e]; };
/** Whether the body can go from a to b in a straight line, looked at every 0.15 m or closer. */
const swept = (g: Ground, a: P3, b: P3, skip: Box2 | null) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / LINE.sweep)); for (let i = 1; i <= n; i++) { const k = i / n; if (!clear(g, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, BODY_R, skip)) return false; } return true; };
const standable = (g: Ground, p: P3): Refusal | null => !clear(g, p[0], p[1], p[2], LIP.disc) ? 'blocked' : g.occupied(p[0], p[2], 2 * BODY_R) ? 'occupied' : null;
const wholeWay = (g: Ground, from: P3, to: P3) => { let p = from; for (let i = 1; i <= LINE.ride; i++) { const q = point(from, to, i / LINE.ride); if (!swept(g, p, q, null)) return false; p = q; } return true; };

/** The far end of a line from where you stand: at a cleat, on the ground, with the whole way clear. */
export function planLine(f: Feet, l: Line, how: 'cast' | 'crank', g: Ground): Planned {
  const A: P3 = [l.a.at[0], l.a.y, l.a.at[1]], B: P3 = [l.b.at[0], l.b.y, l.b.at[1]];
  if (Math.hypot(B[0] - A[0], B[2] - A[2]) > LINE.span + 1e-9 || Math.abs(B[1] - A[1]) > LINE.rise + 1e-9) return no('line');
  const near = (p: P3) => Math.hypot(f.x - p[0], f.z - p[2]), start = near(A) <= near(B) ? A : B, to = start === A ? B : A;
  if (!f.onGround || near(start) > LINE.near || Math.abs(f.y - start[1]) > 0.1) return no('far');
  const from: P3 = [f.x, f.y, f.z], bad = standable(g, to); if (bad) return no(bad); if (!wholeWay(g, from, to)) return no('blocked');
  return { ok: true, plan: { kind: 'line', id: l.id, how, from, to, ends: [start, to], wind: LINE[how], go: LINE.ride, settle: LINE.settle, skip: null } };
}

/** What is wrong with a room's lips and lines, by name: a lip that is not on a box, or a line that cannot be used from both ends. */
export function moveFaults(def: RoomDef, solids: readonly Box2[] = def.solids): string[] {
  const out: string[] = [], g: Ground = { solids, ceiling: def.height, occupied: () => false };
  for (const l of def.lips ?? []) if (!solids.some(b => same(b, l.top)) || l.top.h > WALK_TOP_MAX || Math.abs(l.dir[0]) + Math.abs(l.dir[1]) !== 1) out.push(`${def.id}: lip "${l.id}" is not the edge of a top you can stand on`);
  for (const l of def.lines ?? []) for (const c of [l.a, l.b]) { const r = planLine({ x: c.at[0], y: c.y, z: c.at[1], vy: 0, yaw: 0, onGround: true, stamina: 0, spent: true }, l, 'crank', g); if (!r.ok) { out.push(`${def.id}: line "${l.id}" cannot be used (${r.why})`); break; } }
  return out;
}

export type Phase = 'acquire' | 'committed' | 'settle';
/** One tick's result. `end` is set on the tick a try ends early: 'let go' (nothing was spent and you did not move) or 'put
 *  back' (something came in the way: you stand on the nearest safe spot). */
export interface Out { pos: P3; phase: Phase; k: number; done: boolean; took?: true; arrived?: true; end?: 'let go' | 'put back'; why?: string }
export class Travel {
  plan: Plan | null = null; age = 0; private last: P3 = [0, 0, 0]; private floor: P3 = [0, 0, 0];
  /** `floor` is where you last stood, for a pull that has to be given up. */
  start(p: Plan, floor: P3) { this.plan = p; this.age = 0; this.last = p.from; this.floor = floor; }
  get phase(): Phase | null { const p = this.plan; return !p ? null : this.age < p.wind ? 'acquire' : this.age < p.wind + p.go ? 'committed' : 'settle'; }
  /** Let go before it takes. False once it has. */
  letGo(): boolean { if (!this.plan || this.age >= this.plan.wind) return false; this.plan = null; return true; }
  clear() { this.plan = null; }
  /** One tick. `pay` is called once, at the moment it takes; a reason refuses it, and nothing is spent. */
  tick(g: Ground, pay: () => string | null): Out {
    const p = this.plan; if (!p) throw new Error('travel: nothing to do'); const a = ++this.age;
    if (a <= p.wind) {
      const out: Out = { pos: p.from, phase: 'acquire', k: a / p.wind, done: false }; if (a < p.wind) return out;
      const why = standable(g, p.to) ?? (p.kind === 'line' && !wholeWay(g, p.from, p.to) ? 'blocked' : null) ?? pay();
      if (why) { this.plan = null; return { ...out, done: true, end: 'let go', why }; }
      return { ...out, took: true };
    }
    if (a <= p.wind + p.go) {
      const k = (a - p.wind) / p.go, q = p.kind === 'line' ? point(p.from, p.to, k) : pull(p.from, p.to, k);
      const why = standable(g, p.to) ?? (swept(g, this.last, q, p.skip) ? null : 'blocked'); if (why) return this.back(g, k, why);
      this.last = q; return { pos: q, phase: 'committed', k, done: false, ...(k === 1 ? { arrived: true as const } : {}) };
    }
    const k = (a - p.wind - p.go) / p.settle, done = k >= 1; if (done) this.plan = null; return { pos: p.to, phase: 'settle', k, done };
  }
  private back(g: Ground, k: number, why: string): Out {
    const p = this.plan!; this.plan = null; let to = p.kind === 'lip' ? this.floor : p.from;
    if (p.kind === 'line') { const [s, e] = p.ends, order = k > 0.5 ? [e, s] : [s, e]; to = order.find(q => !standable(g, q)) ?? p.from; }
    return { pos: to, phase: 'committed', k, done: true, end: 'put back', why };
  }
}
/** Up first, then in: the hands lead and the body follows over the edge. */
const pull = (f: P3, t: P3, k: number): P3 => { const up = clamp(k * 1.5, 0, 1), over = clamp((k - 1 / 3) * 1.5, 0, 1), e = over * over * (3 - 2 * over); return [f[0] + (t[0] - f[0]) * e, f[1] + (t[1] - f[1]) * up, f[2] + (t[2] - f[2]) * e]; };
