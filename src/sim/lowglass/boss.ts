// The Weight of Rain, F03: the two machines that guard something. Each can be fought or stopped by its own works, and the two ways
// may be mixed; either way there is one result, once. Neither ever decides what happens next: that is asked of you afterwards.
import { THREAT_SPECS } from './data';
import { rayClear } from './fork';
import { ahead } from './crew';
import { Threat, type Deed, type Profile, type Senses } from './profiles';
import type { Box2 } from './rooms';
import type { P3 } from './travel';
type P2 = [number, number];
const len = (a: number, b: number) => Math.hypot(a, b);
export const H7: Profile = /* @__PURE__ */ (() => ({ ...THREAT_SPECS.find(t => t.id === 'H7')!, radius: 0.65, hear: 0, leap: 0, frost: 1, heavy: true }))();
export const H8: Profile = /* @__PURE__ */ (() => ({ ...THREAT_SPECS.find(t => t.id === 'H8')!, radius: 2.2, hear: 0, leap: 0, frost: 1, heavy: true }))();

// ───────────── H7 · The Rest Keeper ─────────────
export const SWEEP = { arc: 140, far: 3 } as const; export const STAMP = { long: 5, wide: 1.8 } as const; export const MANTLE = 24, AXLE = 12, WHEEL = 24;
export class Keeper extends Threat {
  /** Bit 1 west, 2 east: release wheels locked for good. */ wheels: number; /** a clutch is open: the front plate no longer helps it */ open: boolean; shed: boolean; exposed = false; awake = false; kind: 'sweep' | 'stamp' = 'sweep'; /** how it ended */ ended: 'fought' | 'wheels' | null = null; private cold = false; private fold = 0; private tell = false;
  constructor(home: P2, wheels = 0) { super(H7, [home]); this.wheels = wheels; this.open = this.shed = wheels > 0; }
  wake() { if (!this.awake && this.up) { this.awake = true; this.to('alert'); } }
  /** You left: it goes home whole. Wheels already locked stay locked. */
  retreat() { if (!this.up) return; this.awake = false; this.hp = this.p.hp; this.exposed = this.cold = false; [this.x, this.z] = this.round[0]; this.to('work'); }
  /** Half its strength gone, or a wheel locked: the paper mantle folds away and the second wheel can be seen. */
  private drop() { this.open = true; if (!this.shed) { this.shed = true; this.fold = MANTLE; this.tell = true; this.to('hit'); } }
  hurt(amount: number, kind?: string): boolean {
    if (!this.up) return false; if (kind === 'frost') this.cold = true; const front = !this.open && !this.exposed && ahead(this.x, this.z, this.yaw, this.you, 70), done = super.hurt(amount * (front ? 0.6 : 1), kind);
    if (done) { this.ended ??= 'fought'; return true; } if (this.hp <= this.p.hp / 2 && !this.shed) this.drop(); return false;
  }
  release(w: 1 | 2): 'first' | 'stopped' | null { if (this.wheels & w) return null; this.wheels |= w; if (this.wheels === 3) { if (this.up) { this.ended ??= 'wheels'; this.to('down'); } return 'stopped'; } this.drop(); return 'first'; }
  step(w: Senses): Deed {
    if (this.up && !this.awake) { this.clock++; this.t++; this.you = [w.me[0], w.me[2]]; return {}; }
    if (this.fold > 0 && this.up) { this.clock++; this.fold--; this.t = 0; this.you = [w.me[0], w.me[2]]; const out: Deed = this.tell ? { cue: 'mantle' } : {}; this.tell = false; if (!this.fold) this.to('chase'); return out; }
    return super.step(w);
  }
  protected rest() { return this.p.recovery + (this.cold ? AXLE : 0); }
  protected press(w: Senses, me: P2, d: number, out: Deed) {
    this.exposed = false; const far = this.kind === 'sweep' ? SWEEP.far - 0.4 : STAMP.long - 0.5;
    if (d <= far && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]) && (w.may?.('melee', this.p.windup) ?? true)) { this.cold = false; this.to('windup'); out.cue = 'crouch'; return; }
    if (!this.go(w, me, this.p.speed)) { this.goal = this.seen; this.to('search'); }
  }
  /** Where its blow falls, from the facing it has now: the floor shows the same shape. */
  reaches(me: readonly [number, number]): boolean { if (this.kind === 'sweep') return len(me[0] - this.x, me[1] - this.z) <= SWEEP.far + 0.35 && ahead(this.x, this.z, this.yaw, me, SWEEP.arc / 2); const ux = -Math.sin(this.yaw), uz = -Math.cos(this.yaw), dx = me[0] - this.x, dz = me[1] - this.z, on = dx * ux + dz * uz; return on > 0 && on <= STAMP.long + 0.35 && Math.abs(dx * uz - dz * ux) <= STAMP.wide / 2 + 0.25; }
  protected wind(w: Senses, me: P2, out: Deed) {
    if (this.t <= this.p.windup - 6) this.face(me[0], me[1], 0.16); if (this.t < this.p.windup) return;
    this.seq++; const hits = w.alive && this.reaches(me) && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]); this.exposed = !hits; out.blow = { seq: this.seq, hits, from: [this.x, this.z], heavy: true }; out.cue = 'leap'; this.to('strike');
  }
  protected act(_w: Senses, _me: P2, out: Deed) { if (this.t >= 3) { this.kind = this.kind === 'sweep' ? 'stamp' : 'sweep'; this.to('recover'); out.cue = 'land'; } }
}

// ───────────── H8 · Governor of Rain ─────────────
export type Post = 'west' | 'north' | 'east';
export const POSTS: readonly Post[] = ['west', 'north', 'east'];
export const GOV = { hp: 140, lock: 9, strike: 3, window: 45, work: 24, calm: 90, wedge: 100, near: 6, lane: 2, in: 3, out: 7, far: 13 } as const;
export type GovShape = 'wedge' | 'lane' | 'ring' | 'bolt';
export interface GovDeed { blow?: { seq: number; hits: boolean; shape: GovShape }; bolt?: { to: P2 }; cue?: 'tell' | 'strike' | 'open' | 'shut' | 'sector' | 'quiet' }
export class Governor {
  /** Sections stopped so far, always west, then north, then east. */ done: number; hp: number = GOV.hp; mode: 'still' | 'windup' | 'strike' | 'recover' | 'break' | 'quiet'; t = 0; yaw = 0; seq = 0; /** ticks of work put into the post this window */ work = 0; /** the reduction gear is in: the window waits for you */ geared = false; private remote = false; private odd = false; private hand = false; private took = -1; clock = 0;
  constructor(mask: number) { this.done = mask === 7 ? 3 : mask === 3 ? 2 : mask === 1 ? 1 : 0; this.mode = this.done === 3 ? 'quiet' : 'still'; }
  get mask() { return (1 << this.done) - 1; } get post(): Post | null { return POSTS[this.done] ?? null; } get running() { return this.mode !== 'still' && this.mode !== 'quiet'; }
  /** The white bearing shows. */ get window() { return this.mode === 'recover'; }
  get shape(): GovShape { return this.done === 0 ? 'wedge' : this.done === 1 ? 'lane' : this.odd ? 'bolt' : 'ring'; }
  private to(m: Governor['mode']) { this.mode = m; this.t = 0; }
  start(): boolean { if (this.mode !== 'still') return false; this.to('windup'); return true; }
  /** You left: this section is whole again, and those already stopped stay stopped. */
  retreat() { if (this.mode === 'quiet') return; this.hp = GOV.hp; this.work = 0; this.remote = this.hand = this.geared = this.odd = false; this.to('still'); }
  /** Half through its casing, more through the open bearing. Never carries over into the next section. */
  hurt(amount: number): boolean { if (!this.running || this.mode === 'break') return false; this.hp -= amount * (this.window ? 1.25 : 0.5); if (this.hp > 0) return false; return this.advance(); }
  /** One tick of hands on a post. It counts only on the right post while the bearing shows. */
  turn(p: Post): boolean { if (!this.window || p !== this.post) return false; this.hand = true; return true; }
  /** One beat of Peal on the right drum sets it turning by itself for the rest of this window. */
  ring(p: Post): boolean { if (!this.window || p !== this.post) return false; this.remote = true; return true; }
  gear(): boolean { if (!this.running || this.geared) return false; this.geared = true; return true; }
  /** The one way a section ends, whoever ends it, once a tick. */
  private advance(): boolean { if (this.took === this.clock || !this.running || this.mode === 'break') return false; this.took = this.clock; this.done++; this.hp = GOV.hp; this.work = 0; this.remote = this.hand = this.geared = this.odd = false; this.to('break'); return true; }
  reaches(me: readonly [number, number]): boolean { const d = len(me[0], me[1]); switch (this.shape) { case 'wedge': return d <= GOV.near + 0.3 && ahead(0, 0, this.yaw, me, GOV.wedge / 2); case 'lane': return Math.abs(me[0] * -Math.cos(this.yaw) + me[1] * Math.sin(this.yaw)) <= GOV.lane / 2 + 0.25; case 'ring': return d >= GOV.in - 0.3 && d <= GOV.out + 0.3; case 'bolt': return false; } }
  /** `safe`: you stand in the marked vestibule, where nothing is aimed. */
  step(w: { me: P3; alive: boolean; safe: boolean; solids: readonly Box2[] }): GovDeed {
    this.clock++; const out: GovDeed = {}, me: P2 = [w.me[0], w.me[2]]; if (this.mode === 'still' || this.mode === 'quiet') return out; this.t++;
    switch (this.mode) {
      case 'windup': {
        if (w.safe || !w.alive) { this.t = 0; break; } if (this.t === 1) out.cue = 'tell';
        if (this.t <= H8.windup - GOV.lock) { const want = Math.atan2(-me[0], -me[1]); let d = want - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; this.yaw += Math.max(-0.12, Math.min(0.12, d)); }
        if (this.t >= H8.windup) { this.seq++; const sh = this.shape; if (sh === 'bolt') out.bolt = { to: me }; else { const u = 1 / (len(me[0], me[1]) || 1); out.blow = { seq: this.seq, shape: sh, hits: this.reaches(me) && rayClear(w.solids, [me[0] * u * 2.4, 0.9, me[1] * u * 2.4], [me[0], w.me[1] + 0.9, me[1]]) }; } out.cue = 'strike'; this.to('strike'); } break;
      }
      case 'strike': if (this.t >= GOV.strike) { this.odd = !this.odd; this.to('recover'); out.cue = 'open'; } break;
      case 'recover': if (this.hand || this.remote) this.work++; else if (!this.geared) this.work = 0; this.hand = false; if (this.work >= GOV.work) { this.advance(); break; } if (this.t >= GOV.window && !this.geared) { this.work = 0; this.remote = false; this.to('windup'); out.cue = 'shut'; } break;
      case 'break': if (this.t === 1) out.cue = 'sector'; if (this.t >= GOV.calm) { if (this.done === 3) { this.to('quiet'); out.cue = 'quiet'; } else this.to('windup'); } break;
    } return out;
  }
}
