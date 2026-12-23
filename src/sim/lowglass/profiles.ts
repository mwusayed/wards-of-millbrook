// The Weight of Rain, F01: how the works' own machines behave. One small state table, ticked by the simulation: work, look into a
// noise, notice you (a pause you can see), chase to one side of you, crouch, leap once, recover. H1, the Gauge Hound, uses it
// first. Pure: the room's boxes, where you are and what was heard go in; where it stands and whether it struck come out.
import { THREAT_SPECS } from './data';
import { rayClear } from './fork';
import { nextStep, discClear, type Box2, type RoomDef } from './rooms';
import { struck } from './combat';
import type { P3 } from './travel';
export interface Profile { id: string; name: string; hp: number; speed: number; vision: number; reach: number; damage: number; windup: number; recovery: number; radius: number; hear: number; leap: number; frost: number; lock?: number; /** too heavy to throw off its stride or push */ heavy?: boolean }
export const H1: Profile = /* @__PURE__ */ (() => ({ ...THREAT_SPECS.find(t => t.id === 'H1')!, radius: 0.4, hear: 11, leap: 2, frost: 1.4 }))();
/** Ticks: the pause when it notices you, how long its aim is fixed before it leaps, the leap itself, a flinch, how long until it
 *  can be thrown off again, looking into a noise, how long it follows without seeing you, and how long it then looks round. */
export const T = { alert: 12, lock: 6, leap: 3, flinch: 12, steady: 60, look: 60, lost: 90, search: 120, down: 30, circle: 50 } as const;
export const CONE = 110;
export type Mode = 'work' | 'investigate' | 'alert' | 'chase' | 'windup' | 'strike' | 'recover' | 'hit' | 'search' | 'return' | 'down';
export interface Senses {
  me: P3; alive: boolean; room: Pick<RoomDef, 'size'>; solids: readonly Box2[];
  /** You are somewhere it does not go (the refuge). */
  safe: boolean;
  /** You are past the warning line, on its ground. While it works, only then does it look for you. */
  inside: boolean;
  /** A rung or a load moving, this tick, and where. */
  noise: [number, number] | null;
  /** The room's manager lets it begin an attack now (one at a time, never two impacts close together). Missing: yes. */
  may?: (kind: 'melee' | 'ranged', impact: number, span?: number) => boolean;
  /** The others at work here, for one that mends them. */
  crew?: readonly { id: number; x: number; z: number; hp: number; max: number }[];
}
export interface Deed { /** It leapt at you: does it land? Once per leap. */ blow?: { seq: number; hits: boolean; from: [number, number]; amount?: number; area?: boolean; heavy?: boolean };
  /** A bolt let go toward where you stood. */ bolt?: { from: P3; to: P3 }; /** You are drawn this way, up to so far. */ pull?: { to: [number, number]; far: number }; heal?: { id: number; amount: number }; call?: true; /** A heavy one ran into something here. */ stop?: [number, number]; cue?: 'alert' | 'crouch' | 'leap' | 'land' | 'down' | 'hear' | 'channel' | 'snap' | 'dive' | 'shift' | 'mantle' }

export class Threat {
  x: number; z: number; yaw = 0; hp: number; mode: Mode = 'work'; t = 0; seq = 0; seen: [number, number] | null = null; unseen = 0; slow = 0;
  protected side: 1 | -1 = 1; protected goal: [number, number] | null = null; protected lap = 0; protected steady = 0; protected leapTo: [number, number] | null = null; protected leapFrom: [number, number] = [0, 0]; private way: { at: number; to: [number, number]; p: [number, number] | null } | null = null; protected clock = 0; /** where you were on its last tick */ protected you: [number, number] = [0, 0];
  /** `round`: the points it goes between while it works. */
  constructor(readonly p: Profile, readonly round: readonly (readonly [number, number])[]) { [this.x, this.z] = round[0]; this.hp = p.hp; }
  /** The side it has claimed: a bearing from you, kept for the whole approach so it does not run rings round you. */
  protected claim: number | null = null;
  protected to(m: Mode) { this.mode = m; this.t = 0; this.way = null; this.claim = null; }
  get up() { return this.mode !== 'down'; }
  /** Hit for `amount` (already multiplied for who struck). Frost bites deeper and slows it. Returns whether that finished it. */
  hurt(amount: number, kind?: string): boolean { if (!this.up) return false; this.hp -= amount * (kind === 'frost' ? this.p.frost : 1); if (kind === 'frost') this.slow = 90; if (this.hp <= 0) { this.hp = 0; this.to('down'); return true; } if (amount >= 15 && !this.p.heavy) this.stagger(); else if (this.mode === 'work' || this.mode === 'investigate' || this.mode === 'search' || this.mode === 'return') this.to('alert'); return false; }
  /** Thrown off its stride, at most once in two seconds. */
  stagger(): boolean { if (!this.up || this.steady > 0 || this.p.heavy) return false; this.steady = T.steady; this.leapTo = null; this.to('hit'); return true; }
  protected face(x: number, z: number, rate: number) { const want = Math.atan2(-(x - this.x), -(z - this.z)); let d = want - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; this.yaw += Math.max(-rate, Math.min(rate, d)); return Math.abs(d); }
  /** Walk toward a point round whatever is in the way. False: there is no way there. */
  protected go(w: Senses, to: readonly [number, number], speed: number): boolean {
    if (!this.way || this.clock >= this.way.at || Math.hypot(this.way.to[0] - to[0], this.way.to[1] - to[1]) > 0.8) this.way = { at: this.clock + 10, to: [to[0], to[1]], p: nextStep(w.room, w.solids, [this.x, this.z], to, this.p.radius) };
    const p = this.way.p; if (!p) return false; const dx = p[0] - this.x, dz = p[1] - this.z, l = Math.hypot(dx, dz); if (l < 0.05) { this.way = null; return true; }
    const s = Math.min(l, speed * (this.slow > 0 ? 0.7 : 1) / 30), nx = this.x + dx / l * s, nz = this.z + dz / l * s; this.face(nx + dx, nz + dz, 0.3); if (discClear(w.room, w.solids, nx, nz, this.p.radius - 0.05, 0.2)) { this.x = nx; this.z = nz; } else this.way = null; return true;
  }
  protected eye(): P3 { return [this.x, 0.7, this.z]; }
  /** It can see you now: in range, in front of it (all round once it is after you), and nothing solid between. */
  sees(w: Senses, round = false): boolean { if (!w.alive) return false; const dx = w.me[0] - this.x, dz = w.me[2] - this.z, l = Math.hypot(dx, dz); if (l > this.p.vision) return false; if (!round && l > 1e-6 && (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / l < Math.cos(CONE / 2 * Math.PI / 180)) return false; return rayClear(w.solids, this.eye(), [w.me[0], w.me[1] + 1.2, w.me[2]]); }
  /** One tick. */
  step(w: Senses): Deed {
    this.clock++; this.t++; if (this.steady > 0) this.steady--; if (this.slow > 0) this.slow--; const P = this.p, me: [number, number] = this.you = [w.me[0], w.me[2]], d = Math.hypot(me[0] - this.x, me[1] - this.z), out: Deed = {};
    if (this.mode === 'down') return out;
    if (!w.alive && this.mode !== 'work' && this.mode !== 'return') { this.to('return'); return out; }
    const heard = w.noise && Math.hypot(w.noise[0] - this.x, w.noise[1] - this.z) <= P.hear ? w.noise : null, notice = () => { this.seen = me; this.unseen = 0; this.to('alert'); out.cue = 'alert'; };
    switch (this.mode) {
      case 'work': {
        if (w.inside && !w.safe && this.sees(w)) { notice(); break; } if (heard) { this.goal = [heard[0], heard[1]]; this.to('investigate'); out.cue = 'hear'; break; }
        const to = this.round[this.lap % this.round.length]; if (Math.hypot(to[0] - this.x, to[1] - this.z) < 0.15) { if (this.t > 45) { this.lap++; this.t = 0; } } else if (!this.go(w, to, P.speed * 0.4)) this.t = 0; else this.t = 0; break;
      }
      case 'investigate': {
        if (!w.safe && this.sees(w)) { notice(); break; } if (heard) this.goal = [heard[0], heard[1]]; const g = this.goal!;
        if (Math.hypot(g[0] - this.x, g[1] - this.z) > 0.9) { if (!this.go(w, g, P.speed * 0.6)) this.to('return'); if (this.t > 240) this.to('return'); } else { this.yaw += Math.sin(this.t * 0.12) * 0.05; if (this.t > T.look + 30) this.to('return'); } break;
      }
      case 'alert': this.face(me[0], me[1], 0.35); if (this.t >= T.alert) this.to('chase'); break;
      case 'chase': {
        if (w.safe) { this.to('return'); break; }
        if (this.sees(w, true)) { this.seen = me; this.unseen = 0; } else if (++this.unseen >= T.lost) { this.goal = this.seen; this.to('search'); break; }
        if (this.unseen > 0) { if (this.seen && Math.hypot(this.seen[0] - this.x, this.seen[1] - this.z) > 0.6 && !this.go(w, this.seen, P.speed)) { this.goal = null; this.to('search'); } break; }
        this.press(w, me, d, out); break;
      }
      case 'windup': this.wind(w, me, out); break;
      case 'strike': this.act(w, me, out); break;
      case 'recover': if (this.t >= this.rest()) this.to(w.safe ? 'return' : 'chase'); break;
      case 'hit': if (this.t >= T.flinch) this.to(w.safe ? 'return' : 'chase'); break;
      case 'search': { if (!w.safe && this.sees(w)) { notice(); break; } if (this.goal && Math.hypot(this.goal[0] - this.x, this.goal[1] - this.z) > 0.8) { if (!this.go(w, this.goal, P.speed * 0.6)) this.goal = null; } else this.yaw += Math.sin(this.t * 0.1) * 0.06; if (this.t >= T.search) this.to('return'); break; }
      case 'return': { if (w.inside && !w.safe && this.sees(w)) { notice(); break; } if (heard && !w.safe) { this.goal = [heard[0], heard[1]]; this.to('investigate'); break; } const h = this.round[0]; if (Math.hypot(h[0] - this.x, h[1] - this.z) < 0.4) { this.lap = 1; this.to('work'); } else if (!this.go(w, h, P.speed * 0.6)) this.yaw += Math.sin(this.t * 0.08) * 0.03; break; }
    }
    return out;
  }
  // ───────────── what makes one kind differ from another ─────────────
  /** Ticks it rests after a strike. */
  protected rest() { return this.p.recovery; }
  /** It sees you and wants to strike: close in, and begin when it may. */
  protected press(w: Senses, me: [number, number], d: number, out: Deed) {
    const P = this.p;
        // one claimed side: a point 2.4 m from you, 40 degrees round from where it comes; the other side if that one is taken by a wall
        this.claim ??= Math.atan2(this.x - me[0], this.z - me[1]); const back = this.claim, spot = (s: number): [number, number] => { const a = back + s * 0.7; return [me[0] + Math.sin(a) * 2.4, me[1] + Math.cos(a) * 2.4]; }; let f = spot(this.side); if (!discClear(w.room, w.solids, f[0], f[1], P.radius, 0.2)) f = spot(-this.side);
        const lined = d <= P.leap + 0.9 && d > 0.7 && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]), there = Math.hypot(f[0] - this.x, f[1] - this.z) < 0.5;
        if (lined && (there || this.t > T.circle) && (w.may?.('melee', P.windup) ?? true)) { this.face(me[0], me[1], 1); this.to('windup'); out.cue = 'crouch'; return; }
        if (!this.go(w, f, P.speed) && !this.go(w, me, P.speed)) { this.goal = this.seen; this.to('search'); }
  }
  /** The tell: its aim is fixed for the last few ticks, and what it does is decided once, at the end. */
  protected wind(w: Senses, me: [number, number], out: Deed) {
    const P = this.p; if (this.t <= P.windup - (P.lock ?? T.lock)) this.face(me[0], me[1], 0.2);
        if (this.t >= P.windup) {
          // the leap is decided here, once: a straight line of up to 2 m, stopped by the first wall or just short of you
          this.seq++; this.leapFrom = [this.x, this.z]; const ux = -Math.sin(this.yaw), uz = -Math.cos(this.yaw); let go = 0; for (let s = 0.1; s <= P.leap + 1e-9; s += 0.1) { const q: [number, number] = [this.x + ux * s, this.z + uz * s]; if (!discClear(w.room, w.solids, q[0], q[1], P.radius, 0.2)) break; if (Math.hypot(me[0] - q[0], me[1] - q[1]) < 0.65 && w.alive) { go = s; break; } go = s; }
          this.leapTo = [this.x + ux * go, this.z + uz * go]; const hits = w.alive && struck([this.leapTo[0], 0, this.leapTo[1]], w.me, this.yaw, P.reach, w.solids) && this.near(me) && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]);
          out.blow = { seq: this.seq, hits, from: this.leapFrom }; out.cue = 'leap'; this.side = this.side === 1 ? -1 : 1; this.to('strike');
        }
  }
  protected act(_w: Senses, _me: [number, number], out: Deed) { const k = Math.min(1, this.t / T.leap), to = this.leapTo ?? this.leapFrom; this.x = this.leapFrom[0] + (to[0] - this.leapFrom[0]) * k; this.z = this.leapFrom[1] + (to[1] - this.leapFrom[1]) * k; if (this.t >= T.leap) { this.leapTo = null; this.to('recover'); out.cue = 'land'; } }
  /** Whether the line of the leap passes close enough to you to land: three quarters of a metre. */
  protected near(me: readonly [number, number]) { const [ax, az] = this.leapFrom, [bx, bz] = this.leapTo!, vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, k = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((me[0] - ax) * vx + (me[1] - az) * vz) / l2)); return Math.hypot(ax + vx * k - me[0], az + vz * k - me[1]) <= 0.75; }
}

