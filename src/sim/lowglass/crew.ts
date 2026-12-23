// The Weight of Rain, E02 and F02: the rest of the broken work crew, on the hound's own state table. Each has a job it does until
// it is disturbed, one tell, one thing it does to you and one plain answer to it. Pure and ticked; nothing here is saved.
import { THREAT_SPECS } from './data';
import { rayClear } from './fork';
import { discClear, sweepClear, type Box2 } from './rooms';
import { Threat, T, type Deed, type Profile, type Senses } from './profiles';
import type { P3 } from './travel';
type P2 = [number, number];
const spec = (id: string, more: Omit<Partial<Profile>, 'id'>): Profile => ({ radius: 0.4, hear: 0, leap: 0, frost: 1, ...THREAT_SPECS.find(t => t.id === id)!, ...more });
export const H2: Profile = /* @__PURE__ */ (() => spec('H2', { radius: 0.65, hear: 9, lock: 9, heavy: true }))();
export const H3: Profile = /* @__PURE__ */ (() => spec('H3', { hear: 6, leap: 2 }))();
export const H4: Profile = /* @__PURE__ */ (() => spec('H4', {}))();
export const H5: Profile = /* @__PURE__ */ (() => spec('H5', { hear: 14 }))();
export const H6: Profile = /* @__PURE__ */ (() => spec('H6', { hear: 12 }))();
const len = (a: number, b: number) => Math.hypot(a, b);
/** Whether a point is within `deg` either side of where it faces. */
export const ahead = (x: number, z: number, yaw: number, to: readonly [number, number], deg: number) => { const dx = to[0] - x, dz = to[1] - z, l = len(dx, dz); return l < 1e-6 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / l >= Math.cos(deg * Math.PI / 180) - 1e-9; };

// ───────────── who may strike when ─────────────
/** One swing and one shot may be on their way at once, and never two impacts within 12 ticks: there is always time to dodge both. */
export class Slots {
  static readonly GAP = 12; private on = new Map<number, { kind: 'melee' | 'ranged' | 'boss'; from: number; to: number }>();
  /** `impact`: ticks until its blow can first land; `span`: how long it may still be landing (a rush, a bolt on its way). */
  ask(id: number, kind: 'melee' | 'ranged', now: number, impact: number, span = 0): boolean {
    const from = now + impact, to = from + span; for (const [k, v] of this.on) { if (v.to + Slots.GAP <= now) { this.on.delete(k); continue; } if (k === id) continue; if ((v.kind === kind && v.to >= now) || from < v.to + Slots.GAP && v.from < to + Slots.GAP) return false; } this.on.set(id, { kind, from, to }); return true;
  }
  /** Something that keeps its own time (the Governor) books its next blow ahead, so the others can keep clear of it. */
  book(id: number, now: number, impact: number, span = 0) { this.on.set(id, { kind: 'boss', from: now + impact, to: now + impact + span }); }
  free(id: number) { this.on.delete(id); }
  clear() { this.on.clear(); }
}

// ───────────── H2 · Brake Ox ─────────────
export const RUSH = { far: 6, step: 0.5, wide: 0.55 } as const;
export class Ox extends Threat {
  /** It ran into something solid: its flywheel is open until it moves again. */
  exposed = false; private ran = 0; private hit = false;
  /** `keep`: gaps you can pass and it cannot. */
  constructor(round: readonly (readonly [number, number])[], private keep: readonly Box2[] = []) { super(H2, round); }
  step(w: Senses): Deed { return super.step({ ...w, solids: [...w.solids, ...this.keep] }); }
  hurt(amount: number, kind?: string): boolean { return super.hurt(amount * (kind === 'bullet' ? (!this.exposed && ahead(this.x, this.z, this.yaw, this.you, 60) ? 0.55 : 1.25) : 1), kind); }
  /** Haul turns it 20 degrees and no more. */
  turn(dir: 1 | -1) { if (this.up && this.mode !== 'strike') this.yaw += dir * 20 * Math.PI / 180; }
  protected press(w: Senses, me: P2, d: number, out: Deed) {
    this.exposed = false; const k = Math.max(0, (d - 1.1) / (d || 1)), to: P2 = [this.x + (me[0] - this.x) * k, this.z + (me[1] - this.z) * k];
    if (d <= this.p.reach && sweepClear(w.room, w.solids, [this.x, this.z], to, this.p.radius) && (w.may?.('melee', this.p.windup, RUSH.far / RUSH.step) ?? true)) { this.to('windup'); out.cue = 'crouch'; return; }
    if (d > 2.2) { if (!this.go(w, me, this.p.speed)) { this.goal = this.seen; this.to('search'); } } else this.face(me[0], me[1], 0.1);
  }
  protected wind(_w: Senses, me: P2, out: Deed) {
    if (this.t <= this.p.windup - this.p.lock!) this.face(me[0], me[1], 0.12); if (this.t < this.p.windup) return;
    this.seq++; this.ran = 0; this.hit = false; this.leapFrom = [this.x, this.z]; this.to('strike'); out.cue = 'leap';
  }
  protected act(w: Senses, me: P2, out: Deed) {
    const nx = this.x - Math.sin(this.yaw) * RUSH.step, nz = this.z - Math.cos(this.yaw) * RUSH.step;
    if (!discClear(w.room, w.solids, nx, nz, this.p.radius - 0.05, 0.2)) { this.exposed = true; out.stop = [nx - Math.sin(this.yaw) * this.p.radius, nz - Math.cos(this.yaw) * this.p.radius]; out.cue = 'land'; this.to('recover'); return; }
    this.x = nx; this.z = nz; this.ran += RUSH.step;
    if (!this.hit && w.alive && len(me[0] - this.x, me[1] - this.z) <= this.p.radius + RUSH.wide && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]])) { this.hit = true; out.blow = { seq: this.seq, hits: true, from: this.leapFrom, heavy: true }; }
    if (this.ran >= RUSH.far - 1e-9) { out.cue = 'land'; this.to('recover'); }
  }
}

// ───────────── H3 · Pear Diver ─────────────
export const DIVE = { wake: 6, strike: 3.8, wet: 90, seen: 150 } as const;
export class Diver extends Threat {
  /** Below the surface: nothing can take aim at it, though a blow that reaches it still hurts it. */
  under = true; /** Ticks a sounding keeps it plain to see. */ shown = 0; private out0 = -1e9; private pool = 0; private hopTo: P2 | null = null; mate: Diver | null = null;
  constructor(readonly pools: readonly [P2, P2]) { super(H3, pools); }
  get wet() { return this.under || this.clock - this.out0 < DIVE.wet; }
  /** Its mouth reaches on past where it lands: what counts is how far you stand to the side of its line. */
  protected near(me: readonly [number, number]) { const [ax, az] = this.leapFrom, ux = -Math.sin(this.yaw), uz = -Math.cos(this.yaw), dx = me[0] - ax, dz = me[1] - az; return Math.abs(dx * uz - dz * ux) <= 0.75 && dx * ux + dz * uz <= this.p.leap + this.p.reach; }
  /** It has begun to show rings: its mate waits. */
  get telling() { return this.mode === 'windup' || this.mode === 'strike'; }
  show(ticks: number = DIVE.seen) { this.shown = Math.max(this.shown, ticks); }
  hurt(amount: number, kind?: string): boolean { const wet = this.wet; if (this.under) { this.under = false; this.out0 = this.clock; } return super.hurt(amount * (kind === 'spark' && wet ? 1.4 : 1), kind); }
  step(w: Senses): Deed {
    const out: Deed = {}, me: P2 = this.you = [w.me[0], w.me[2]]; this.clock++; this.t++; if (this.steady > 0) this.steady--; if (this.slow > 0) this.slow--; if (this.shown > 0) this.shown--;
    if (this.mode === 'down') return out; const d = len(me[0] - this.x, me[1] - this.z), sees = w.alive && !w.safe && d <= this.p.vision && rayClear(w.solids, [this.x, 0.5, this.z], [me[0], w.me[1] + 1, me[1]]), home = this.pools[this.pool];
    switch (this.mode) {
      case 'work': case 'investigate': case 'search': if (w.alive && !w.safe && w.inside && ((w.noise && len(w.noise[0] - this.x, w.noise[1] - this.z) <= DIVE.wake) || sees)) { this.unseen = 0; this.to('alert'); out.cue = 'alert'; } break;
      case 'alert': this.face(me[0], me[1], 0.4); if (this.t >= T.alert) this.to('chase'); break;
      case 'chase': {
        if (this.hopTo) { const s = this.p.speed / 30, dx = this.hopTo[0] - this.x, dz = this.hopTo[1] - this.z, l = len(dx, dz); if (l <= s) { [this.x, this.z] = this.hopTo; this.hopTo = null; this.t = 0; } else { this.x += dx / l * s; this.z += dz / l * s; } break; }
        if (!sees) { if (++this.unseen >= T.lost) this.to('work'); break; } this.unseen = 0; this.face(me[0], me[1], 0.25);
        if (d <= DIVE.strike && !this.mate?.telling && (w.may?.('melee', this.p.windup) ?? true)) { this.to('windup'); out.cue = 'crouch'; break; }
        const o = this.pools[1 - this.pool]; if (this.t > 30 && len(me[0] - o[0], me[1] - o[1]) < d - 1) { this.pool = 1 - this.pool; this.hopTo = [o[0], o[1]]; out.cue = 'dive'; } break;
      }
      case 'windup': this.wind(w, me, out); if (this.mode !== 'windup') { this.under = false; this.out0 = this.clock; } break;
      case 'strike': this.act(w, me, out); break;
      case 'recover': if (this.t >= this.p.recovery) this.to('return'); break;
      case 'hit': if (this.t >= T.flinch) this.to('return'); break;
      case 'return': if (len(home[0] - this.x, home[1] - this.z) > 0.15) { const s = this.p.speed * (this.slow > 0 ? 0.7 : 1) / 30, dx = home[0] - this.x, dz = home[1] - this.z, l = len(dx, dz); this.x += dx / l * Math.min(s, l); this.z += dz / l * Math.min(s, l); this.face(home[0], home[1], 0.3); } else { this.under = true; out.cue = 'dive'; const o = this.pools[1 - this.pool]; this.pool = 1 - this.pool; this.hopTo = [o[0], o[1]]; this.to('chase'); } break;
    } return out;
  }
}

// ───────────── H4 · Weather Kite ─────────────
export class Kite extends Threat {
  /** Ticks a hand vane keeps its sail down. */ grounded = 0; /** Where the bolt will go, fixed for the last ticks of the tell. */ line: P2 | null = null; private shots = 0; private perch = 0;
  constructor(readonly perches: readonly P2[]) { super(H4, perches); }
  hurt(amount: number, kind?: string): boolean { return super.hurt(amount * (kind === 'fire' ? 1.3 : 1), kind); }
  ground(ticks = 60) { if (!this.up) return; this.grounded = ticks; this.line = null; if (this.mode === 'windup') this.to('chase'); }
  step(w: Senses): Deed {
    const out: Deed = {}, me: P2 = this.you = [w.me[0], w.me[2]]; this.clock++; this.t++; if (this.steady > 0) this.steady--; if (this.slow > 0) this.slow--; if (this.grounded > 0) this.grounded--; if (this.mode === 'down') return out;
    const d = len(me[0] - this.x, me[1] - this.z), sees = !w.safe && this.sees(w, this.mode !== 'work');
    switch (this.mode) {
      case 'work': case 'search': case 'investigate': this.yaw += 0.012; if (w.inside && sees) { this.unseen = 0; this.to('alert'); out.cue = 'alert'; } break;
      case 'alert': this.face(me[0], me[1], 0.3); if (this.t >= T.alert) this.to('chase'); break;
      case 'chase': if (!sees) { if (++this.unseen >= T.lost) this.to('work'); break; } this.unseen = 0; this.face(me[0], me[1], 0.2); if (this.grounded <= 0 && d <= this.p.reach && (w.may?.('ranged', this.p.windup, 16) ?? true)) { this.line = null; this.to('windup'); out.cue = 'crouch'; } break;
      case 'windup': if (this.t <= this.p.windup - T.lock) { this.face(me[0], me[1], 0.25); if (!sees) { this.to('chase'); break; } } else if (!this.line) { this.line = me; this.face(me[0], me[1], 9); }
        if (this.t >= this.p.windup) { this.seq++; this.shots++; const l = this.line ?? me; out.bolt = { from: [this.x, 1.3, this.z], to: [l[0], w.me[1] + 1.05, l[1]] }; out.cue = 'leap'; this.to('recover'); } break;
      case 'recover': this.line = null; if (this.t >= this.p.recovery) { if (this.shots >= 2 && this.perches.length > 1) { this.shots = 0; this.perch = (this.perch + 1) % this.perches.length; out.cue = 'shift'; this.to('return'); } else this.to('chase'); } break;
      case 'hit': this.line = null; if (this.t >= T.flinch) this.to('chase'); break;
      case 'return': { const p = this.perches[this.perch], dx = p[0] - this.x, dz = p[1] - this.z, l = len(dx, dz), s = this.p.speed * (this.slow > 0 ? 0.7 : 1) / 30; if (l <= s) { [this.x, this.z] = p; this.to('chase'); } else { this.x += dx / l * s; this.z += dz / l * s; this.face(p[0], p[1], 0.2); } break; }
    } return out;
  }
  protected eye(): P3 { return [this.x, 1.3, this.z]; }
}

// ───────────── H5 · Rope Tender ─────────────
export const ROPE = { wide: 0.5, pull: 1.2, close: 2.5 } as const;
export class Tender extends Threat {
  private called = false; private owed = false;
  constructor(round: readonly (readonly [number, number])[]) { super(H5, round); }
  hurt(amount: number, kind?: string): boolean { const dead = super.hurt(amount * (kind === 'fire' ? 1.25 : 1), kind); if (!dead && !this.called && this.up && this.hp <= this.p.hp / 2) { this.called = true; this.owed = true; } return dead; }
  /** Wind on the line, or a cut: the tether is gone and so is the throw. */
  snap(): boolean { if (this.mode !== 'windup') return false; this.to('hit'); return true; }
  step(w: Senses): Deed { const out = super.step(w); if (this.owed && this.up) { this.owed = false; out.call = true; } return out; }
  protected press(w: Senses, me: P2, d: number, out: Deed) {
    if (d < ROPE.close) { const k = 3 / (d || 1), to: P2 = [this.x + (this.x - me[0]) * k, this.z + (this.z - me[1]) * k]; if (this.t < 45 && discClear(w.room, w.solids, to[0], to[1], this.p.radius, 0.2) && this.go(w, to, this.p.speed)) return; }
    if (d <= this.p.reach - 0.5 && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]) && (w.may?.('ranged', this.p.windup) ?? true)) { this.to('windup'); out.cue = 'crouch'; return; }
    if (d > this.p.reach - 1 && !this.go(w, me, this.p.speed)) { this.goal = this.seen; this.to('search'); } else this.face(me[0], me[1], 0.2);
  }
  protected wind(w: Senses, me: P2, out: Deed) {
    if (this.t <= this.p.windup - T.lock) this.face(me[0], me[1], 0.2); if (this.t < this.p.windup) return;
    const ux = -Math.sin(this.yaw), uz = -Math.cos(this.yaw), dx = me[0] - this.x, dz = me[1] - this.z, on = dx * ux + dz * uz, side = Math.abs(dx * uz - dz * ux);
    this.seq++; const hits = w.alive && on > 0 && on <= this.p.reach && side <= ROPE.wide && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]);
    out.blow = { seq: this.seq, hits, from: [this.x, this.z] }; if (hits) out.pull = { to: [this.x, this.z], far: ROPE.pull }; out.cue = 'leap'; this.to('recover');
  }
}

// ───────────── H6 · Condensate Clerk ─────────────
export const CLERK = { near: 5, cone: 6, arc: 25, channel: 45, gives: 12, needs: 20, every: 180, hide: 90 } as const;
export class Clerk extends Threat {
  /** Who it is mending, or null while it is only cross with you. */ mending: number | null = null; private last = -CLERK.every; private hid = false; private hiding = 0;
  /** `covers`: places behind something where it goes once when it is nearly done for. */
  constructor(round: readonly (readonly [number, number])[], private covers: readonly P2[] = []) { super(H6, round); }
  get channelling() { return this.mode === 'windup' && this.mending !== null; }
  hurt(amount: number, kind?: string): boolean { return super.hurt(amount * (kind === 'peal' ? 1.3 : 1), kind); }
  /** Haul on its pipe, or a flinch: the thread of steam is broken, and it must gather again. */
  snap(): boolean { if (!this.channelling) return false; this.mending = null; this.last = this.clock; this.to('hit'); return true; }
  stagger(): boolean { const was = this.channelling, y = super.stagger(); if (y && was) { this.mending = null; this.last = this.clock; } return y; }
  private hurtOne(w: Senses) { return [...(w.crew ?? [])].filter(a => a.max - a.hp >= CLERK.needs && a.hp > 0 && len(a.x - this.x, a.z - this.z) <= this.p.reach && rayClear(w.solids, this.eye(), [a.x, 0.7, a.z])).sort((a, b) => (b.max - b.hp) - (a.max - a.hp) || a.id - b.id)[0] ?? null; }
  protected press(w: Senses, me: P2, d: number, out: Deed) {
    if (this.hp < this.p.hp / 4 && !this.hid && this.covers.length) { this.hid = true; this.hiding = CLERK.hide; }
    if (this.hiding > 0) { this.hiding--; const c = [...this.covers].sort((a, b) => len(b[0] - me[0], b[1] - me[1]) - len(a[0] - me[0], a[1] - me[1]))[0]; if (len(c[0] - this.x, c[1] - this.z) > 0.4) this.go(w, c, this.p.speed * 1.3); return; }
    const ally = this.clock - this.last >= CLERK.every ? this.hurtOne(w) : null; if (ally) { this.mending = ally.id; this.to('windup'); out.cue = 'channel'; return; }
    if (d <= CLERK.near && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]) && (w.may?.('ranged', this.p.windup) ?? true)) { this.mending = null; this.to('windup'); out.cue = 'crouch'; return; }
    if (d > CLERK.near - 0.5 && !this.go(w, me, this.p.speed)) { this.goal = this.seen; this.to('search'); }
  }
  protected wind(w: Senses, me: P2, out: Deed) {
    if (this.mending !== null) { const a = w.crew?.find(q => q.id === this.mending); if (!a || a.hp <= 0 || !rayClear(w.solids, this.eye(), [a.x, 0.7, a.z])) { this.mending = null; this.last = this.clock; this.to('recover'); return; } this.face(a.x, a.z, 0.3); if (this.t >= CLERK.channel) { out.heal = { id: a.id, amount: CLERK.gives }; this.mending = null; this.last = this.clock; this.to('recover'); } return; }
    if (this.t <= this.p.windup - T.lock) this.face(me[0], me[1], 0.2); if (this.t < this.p.windup) return;
    this.seq++; out.blow = { seq: this.seq, from: [this.x, this.z], area: true, hits: w.alive && len(me[0] - this.x, me[1] - this.z) <= CLERK.cone && ahead(this.x, this.z, this.yaw, me, CLERK.arc) && rayClear(w.solids, this.eye(), [me[0], w.me[1] + 0.9, me[1]]) }; out.cue = 'leap'; this.to('recover');
  }
}
