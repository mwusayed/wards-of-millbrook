// Stage B (P09 pilot, P10 every approved resident): moves one resident through the day plan from sim/routine.ts.
// Travel uses the ordinary Townsfolk walker along routes from the game's navigation service (sim/nav.ts); home
// activities use an exact pose at the spot. The driver saves nothing: on its first update and after any clock jump
// (load, sleeping, the coach, a test fixture) it rebuilds where the resident should be from the clock and seed alone.
// What it holds between frames (the block, its phase, the event log, its claims) is transient and starts again after a
// reload (guide D12). Activities run Eligible → Reserve → Approach → Enter → Loop → Exit → Release (guide section 6):
// the route is found before anything is claimed, and a refused route claims nothing.
import * as THREE from 'three';
import { makeTool, type ClipName } from './rig';
import type { Townsfolk, Stop } from './npcs';
import type { HomeLayout, HomeSpot, Pt } from './homekit';
import type { PrivyDoor } from './homes';
import type { ResidentRoutine } from '../sim/residents';
import { planDay, wakeAt, type LifeBlock, type LifeCond } from '../sim/routine';
import type { Reservations } from '../sim/reserve';
import { nearestFit, type NavWorld } from '../sim/nav';

/** travel: walking there; wait: at the approach, the spot held by someone else; enter, loop, leave: in the spot. */
export type LifePhase = 'travel' | 'wait' | 'enter' | 'loop' | 'leave';
/** One activity reached (ok) or missed (why): the planner's promise checked against where the resident actually got to. */
export interface LifeEvent { minute: number; kind: string; anchor: string; ok: boolean; x: number; z: number; why?: string }
interface Spot extends HomeSpot { id: string; posed: boolean }
/** What a driver needs from the game around it. */
export interface LifeEnv {
  nav: NavWorld;
  reserve: Reservations;
  privy?: PrivyDoor;
  /** Where the player stands (a privy door never shuts on the player). */
  player: () => { x: number; z: number };
  /** A quest stage that names this resident's place is active: keep the exact source schedule (P08 pins). */
  pinned: () => boolean;
}

const BLEND = 0.3;                                   // seconds to step into or out of a spot (guide section 6)
const AT_WORK: Partial<Record<string, ClipName>> = { meal: 'eat', drink: 'drink' };
const SEATED = new Set<string>(['sit', 'sitGround', 'drinkMug', 'write']);
const KEEP_EVENTS = 300;
const DOOR_ZONE = 1.4, DOOR_NEAR = 0.6;              // metres from the threshold: claim the doorway / count as passing
const REROUTE_S = 3, STUCK_S = 10, PROGRESS_M = 0.2; // seconds without progress before re-routing / giving up (guide section 7)

export class LifeDriver {
  block: LifeBlock | null = null;
  phase: LifePhase = 'travel';
  events: LifeEvent[] = [];
  /** Routes the navigation service refused, with the reason. Empty in a healthy town. */
  navFails: { minute: number; reason: string; from: Pt; to: Pt }[] = [];
  /** Seconds the resident has been walking without progress (intentional waits excluded), and the most seen. */
  stuckFor = 0; stuckMax = 0;
  private seed = 0; private cond: (day: number) => LifeCond = () => ({ wet: false, shelter: false });
  private last = -1; private spot: Spot | null = null; private blend = 0; private entered = false;
  private plans = new Map<string, LifeBlock[]>();
  private broom: THREE.Object3D | null = null;
  private next: Spot | null = null;
  // doorway and progress bookkeeping for the current walk
  private crossesDoor = false; private nearDoor = false; private holdingDoor = false;
  private mark: Pt = [0, 0]; private still = 0; private rerouted = false; private stuckLogged = false;
  private readonly cubicle: { minX: number; maxX: number; minZ: number; maxZ: number } | null;

  constructor(readonly t: Townsfolk, readonly r: ResidentRoutine, readonly home: HomeLayout, readonly env: LifeEnv) {
    t.viaReach = 0.3; t.noGhost = true;
    const pw = home.furniture.filter(f => f.privyWall || f.id === 'privy_seat');
    this.cubicle = pw.length ? { minX: Math.min(...pw.map(f => f.minX)), maxX: Math.max(...pw.map(f => f.maxX)), minZ: Math.min(...pw.map(f => f.minZ)), maxZ: Math.max(...pw.map(f => f.maxZ)) } : null;
  }
  get reserve() { return this.env.reserve; }
  get privy() { return this.env.privy; }

  /** The day plan (from waking on `day` to the next waking), cached per seed, day and conditions. */
  plan(day: number): LifeBlock[] {
    const c = this.cond(day), key = `${this.seed}:${day}:${+c.wet}${+c.shelter}`;
    let p = this.plans.get(key);
    if (!p) { p = planDay(this.r, this.seed, day, c); this.plans.set(key, p); if (this.plans.size > 6) this.plans.delete(this.plans.keys().next().value!); }
    return p;
  }
  private blockAt(minute: number): LifeBlock {
    const today = Math.floor(minute / 1440), p = this.plan(minute < wakeAt(this.r, this.seed, today) ? today - 1 : today);
    return p.find(b => b.start <= minute && minute < b.end) ?? p[p.length - 1];
  }
  /** While a pin holds: the source schedule's stop for this hour, as a block of its own. */
  private pinBlock(minute: number): LifeBlock {
    const hour = Math.floor((minute % 1440) / 60), st = this.t.stopAt(hour), i = this.t.def.stops.indexOf(st);
    return { kind: 'work', start: Math.floor(minute / 60) * 60, end: Math.floor(minute / 60) * 60 + 60, anchor: `pin:${i}` };
  }

  update(minutes: number, seed: number, cond: (day: number) => LifeCond, dt: number) {
    if (seed !== this.seed) this.plans.clear();
    this.seed = seed; this.cond = cond;
    const m = minutes, jump = this.last < 0 || Math.abs(m - this.last) > 2;
    this.last = m;
    const b = this.env.pinned() ? this.pinBlock(m) : this.blockAt(m);
    if (jump) { this.rebuild(b, minutes); return; }
    // a changed anchor counts as a new block too: the plan can move a block indoors mid-way (the town starts sheltering)
    if (!this.block || b.start !== this.block.start || b.kind !== this.block.kind || b.anchor !== this.block.anchor) this.begin(b, m);
    this.step(m, dt);
  }

  // ------------------------------------------------------------------ spots and routes
  /** Where a work anchor is: `stop:N` (and the pilot's `market.stall.bram`) is the resident's own source stop N, after
   *  alignStops, so working places are the source's exactly. */
  workAt(anchor: string): { x: number; z: number; face: number; clip: ClipName } {
    const n = anchor.startsWith('stop:') ? +anchor.slice(5) : anchor.startsWith('pin:') ? +anchor.slice(4) : 0, st: Stop = this.t.def.stops[n] ?? this.t.def.stops[0];
    return { x: st.x, z: st.z, face: st.face ?? 0, clip: st.clip };
  }
  private isWork(anchor: string) { return anchor.startsWith('pin:') || this.r.work.some(w => w.anchor === anchor); }
  private fits = new Map<string, Pt>();
  /** The nearest point to a work stop where the walker can stand (the stop itself when it can). */
  private standable(anchor: string, x: number, z: number): Pt {
    let p = this.fits.get(anchor);
    if (!p) { p = nearestFit(this.env.nav.grid('town'), x, z, 1.5) ?? [x, z]; this.fits.set(anchor, p); }
    return p;
  }
  private spotOf(b: LifeBlock): Spot {
    if (this.isWork(b.anchor)) {
      const w = this.workAt(b.anchor), seated = SEATED.has(w.clip);
      const clip = b.kind === 'work' || b.kind === 'walk' || b.anchor.startsWith('pin:') ? w.clip : seated ? 'drinkMug' : AT_WORK[b.kind] ?? 'idle';
      // a source stop nobody can stand on (a seat on a bench, inside its collider) is stepped onto from the nearest
      // standable point, as a home stool is: the source walker reached it only by pushing through after 3 s stuck
      const fit = this.standable(b.anchor, w.x, w.z), posed = Math.hypot(fit[0] - w.x, fit[1] - w.z) > 0.05;
      return { id: `${this.r.id}:${b.anchor}`, x: w.x, z: w.z, yaw: w.face, clip, outdoors: true, posed, ...(posed ? { approach: fit } : {}) };
    }
    const s = this.home.spots[b.anchor];
    if (!s) throw new Error(`life: no spot ${b.anchor}`);
    const clip = b.kind === 'meal' && s.clip === 'sit' ? 'drinkMug' : b.kind === 'drink' && s.clip === 'sit' ? 'drinkMug' : s.clip;   // seated eating reuses the seated sip loop (P11 adds a spoon loop)
    return { ...s, clip, id: b.anchor, posed: !!s.approach };
  }
  /** Waypoints from (x, z) to the spot's approach or the spot (not included), or null when navigation refuses. */
  private route(x: number, z: number, s: Spot): Pt[] | null {
    const end: Pt = s.approach ?? [s.x, s.z], goal = end;
    const r = this.env.nav.route({ floor: 'town', x, z }, { floor: 'town', x: goal[0], z: goal[1] });
    if (!r.ok) {
      this.navFails.push({ minute: this.last, reason: r.reason, from: [+x.toFixed(2), +z.toFixed(2)], to: end });
      if (this.navFails.length > KEEP_EVENTS) this.navFails.shift();
      return null;
    }
    return r.legs[0].points.slice(1, -1);
  }

  // ------------------------------------------------------------------ phases
  private standAt(s: Spot, via: Pt[], from: Pt) {
    const stop: Stop = { x: s.posed ? s.approach![0] : s.x, z: s.posed ? s.approach![1] : s.z, from: 0, to: 32, clip: s.posed ? 'idle' : s.clip as ClipName, face: s.yaw, via };
    this.t.lifeStop = stop;
    // does this walk pass through the home's doorway? Then the doorway is claimed while passing.
    const th = this.home.door.threshold, pts: Pt[] = [from, ...via, [stop.x, stop.z]];
    this.crossesDoor = pts.some((p, i) => i > 0 && segDist(th, pts[i - 1], p) < DOOR_NEAR);
    this.nearDoor = false; this.releaseDoor();
    this.mark = from; this.still = 0; this.rerouted = false; this.stuckLogged = false;
  }
  /** Head for a spot along a route; with no route, wait where we are (nothing is claimed) and try again shortly. */
  private go(s: Spot, x: number, z: number) {
    const via = this.route(x, z, s);
    if (via) this.standAt(s, via, [x, z]);
    else { this.t.lifeStop = { x, z, from: 0, to: 32, clip: 'idle', via: [] }; this.crossesDoor = false; this.releaseDoor(); this.mark = [x, z]; this.still = 0; }
  }
  private props(s: Spot | null) {
    const busy = !!s && this.phase !== 'travel' && (s.clip === 'sleep' || s.clip === 'wash' || s.clip === 'stir' || !!s.hidden);
    this.t.h.handLSlot.visible = !busy;                                  // Bram's loaf goes down while he sleeps, washes or works dough
    const sweeping = !!s && s.clip === 'sweep' && this.phase === 'loop';
    if (sweeping && !this.broom) { this.broom = makeTool('broom'); this.broom.rotation.set(0.3, 0, 0); this.t.h.handRSlot.add(this.broom); }
    if (this.broom) this.broom.visible = sweeping;
  }
  private privacy(on: boolean) { this.t.hidden = on; this.privy?.setClosed(on); }
  private log(m: number, ok: boolean, why?: string) {
    const b = this.block!; this.events.push({ minute: m, kind: b.kind, anchor: b.anchor, ok, x: +this.t.pos.x.toFixed(2), z: +this.t.pos.z.toFixed(2), ...(why ? { why } : {}) });
    if (this.events.length > KEEP_EVENTS) this.events.shift();
  }
  private get doorKey() { return `door:${this.home.id}`; }
  private releaseDoor() { if (this.holdingDoor) this.reserve.release(this.doorKey, this.r.id); this.holdingDoor = false; this.t.holdAt = null; }

  /** A new block starts: finish the old one (step out of its spot, or record it as missed), then head for the new spot. */
  private begin(b: LifeBlock, m: number) {
    const prev = this.spot, prevBlock = this.block;
    if (prevBlock && prevBlock.kind !== 'walk' && !prevBlock.anchor.startsWith('pin:') && !this.entered) this.log(m, false, this.phase === 'wait' ? 'occupied' : 'not reached');
    this.block = b; this.entered = false;
    const s = b.kind === 'walk' ? this.spotOf({ ...b, kind: 'rest' }) : this.spotOf(b);
    if (prev && prev.id === s.id && b.kind !== 'walk' && this.phase !== 'travel' && this.phase !== 'leave') {   // same spot: carry on there
      this.spot = s;
      if (this.phase === 'loop') {                                                            // change the activity in place
        if (s.posed) this.reserve.claim(s.id, this.r.id, m, b.end);                          // renew the claim for the new activity
        this.entered = true; this.log(m, true);
        if (s.posed) this.t.pose = { x: s.x, z: s.z, y: s.y ?? 0, yaw: s.yaw, clip: s.clip as ClipName }; else this.standAt(s, [], [this.t.pos.x, this.t.pos.z]);
      }                                                                                       // still waiting or stepping in: that goes on, for the new block
      this.props(s); return;
    }
    if (prev) this.reserve.release(prev.id, this.r.id);
    if (prev && this.t.pose) { if (prev.hidden) this.privacy(false); this.phase = 'leave'; this.blend = 0; this.spot = prev; this.next = s; return; }
    this.spot = s; this.phase = 'travel'; this.t.pose = null; this.go(s, this.t.pos.x, this.t.pos.z); this.props(s);
  }

  private step(m: number, dt: number) {
    const s = this.spot!, t = this.t;
    if (this.phase === 'leave') {
      this.blend += dt / BLEND; const k = Math.min(1, this.blend), a = s.approach ?? [s.x, s.z];
      t.pose = { x: s.x + (a[0] - s.x) * k, z: s.z + (a[1] - s.z) * k, y: (s.y ?? 0) * (1 - k), yaw: s.yaw, clip: k < 0.5 ? s.clip as ClipName : 'idle' };
      if (k >= 1) { t.pose = null; t.pos.set(a[0], 0, a[1]); const n = this.next!; this.next = null; this.spot = n; this.phase = 'travel'; this.go(n, a[0], a[1]); this.props(n); }
      return;
    }
    if (this.phase === 'travel') {
      this.doorway(m);
      this.progress(m, dt);
      if (this.block!.kind === 'walk') return;                           // a walk block only travels; the next block steps in
      const a = s.posed ? s.approach! : [s.x, s.z] as Pt;
      if (Math.hypot(t.pos.x - a[0], t.pos.z - a[1]) < 0.35) {
        this.releaseDoor(); this.still = 0; this.stuckFor = 0;
        if (s.posed) this.phase = 'wait';                                   // at the approach: claim the spot (below)
        else { this.phase = 'loop'; this.entered = true; if (!this.block!.anchor.startsWith('pin:')) this.log(m, true); this.props(s); return; }
      } else return;
    }
    if (this.phase === 'wait') {
      if (s.hidden && this.playerInCubicle()) return;                        // never shut the privy door on the player
      if (!this.reserve.claim(s.id, this.r.id, m, this.block!.end)) return;  // someone else is there: wait at the approach
      this.phase = 'enter'; this.blend = 0; t.lifeStop = null;
    }
    if (this.phase === 'enter') {
      this.blend += dt / BLEND; const k = Math.min(1, this.blend), a = s.approach!;
      t.pose = { x: a[0] + (s.x - a[0]) * k, z: a[1] + (s.z - a[1]) * k, y: (s.y ?? 0) * k, yaw: s.yaw, clip: k < 0.5 ? 'idle' : s.clip as ClipName };
      if (k >= 1) { this.phase = 'loop'; this.entered = true; if (s.hidden) this.privacy(true); this.log(m, Math.hypot(t.pos.x - s.x, t.pos.z - s.z) < 0.3); this.props(s); }
    }
  }
  private playerInCubicle() {
    const c = this.cubicle, p = this.env.player(); if (!c) return false;
    return p.x > c.minX - 0.1 && p.x < c.maxX + 0.1 && p.z > c.minZ - 0.1 && p.z < c.maxZ + 0.1;
  }
  /** The home's doorway is one at a time: claim it (briefly, renewed while passing) when close; if someone else is in it,
   *  step aside to the waiting spot (outside) or stand still (inside) until it is free. */
  private doorway(m: number) {
    if (!this.crossesDoor) return;
    const t = this.t, d = this.home.door, th = d.threshold, dd = Math.hypot(t.pos.x - th[0], t.pos.z - th[1]);
    if (dd < DOOR_NEAR) this.nearDoor = true;
    if (this.nearDoor && dd > DOOR_ZONE) { this.releaseDoor(); this.crossesDoor = false; return; }   // through: let the next one go
    if (dd > DOOR_ZONE) return;
    if (this.reserve.claim(this.doorKey, this.r.id, m, m + 2)) { this.holdingDoor = true; t.holdAt = null; return; }
    if (!t.holdAt) {
      const outside = Math.hypot(t.pos.x - d.approach[0], t.pos.z - d.approach[1]) < Math.hypot(t.pos.x - d.exit[0], t.pos.z - d.exit[1]);
      t.holdAt = outside ? [d.wait[0], d.wait[1]] : [t.pos.x, t.pos.z];
    }
  }
  /** Guide section 7 recovery: no progress for REROUTE_S → release the doorway and route again from here; still none at
   *  STUCK_S → record it and stand (the next block routes afresh). Waiting for a doorway or at the destination is not
   *  a stall. Seconds are game-time seconds of walking (real seconds at normal speed). */
  private progress(m: number, dt: number) {
    const t = this.t, st = t.lifeStop;
    const arrived = !!st && Math.hypot(t.pos.x - st.x, t.pos.z - st.z) < 0.5;
    if (t.holdAt || arrived || Math.hypot(t.pos.x - this.mark[0], t.pos.z - this.mark[1]) > PROGRESS_M) { this.mark = [t.pos.x, t.pos.z]; this.still = 0; this.stuckFor = 0; return; }
    this.still += dt; this.stuckFor = this.still; this.stuckMax = Math.max(this.stuckMax, this.still);
    if (this.still >= REROUTE_S && !this.rerouted) { this.rerouted = true; this.releaseDoor(); const s = this.spot!, still = this.still; this.go(s, t.pos.x, t.pos.z); this.still = still; this.rerouted = true; }
    if (this.still >= STUCK_S && !this.stuckLogged) { this.stuckLogged = true; this.releaseDoor(); this.log(m, false, 'stuck'); }
  }

  /** After a load or a clock jump: put the resident where the plan says, without walking there. */
  private rebuild(b: LifeBlock, minutes: number) {
    const t = this.t; this.block = b; this.entered = true; this.next = null; this.privacy(false); this.reserve.releaseAll(this.r.id); this.releaseDoor();
    this.still = 0; this.stuckFor = 0;
    if (b.kind === 'walk') {
      const from = this.spotOf({ ...b, anchor: b.from ?? this.r.anchors.door, kind: 'rest' }), to = this.spotOf({ ...b, kind: 'rest' });
      const start: Pt = from.posed ? from.approach! : [from.x, from.z], via = this.route(start[0], start[1], to) ?? [], pts: Pt[] = [start, ...via, to.posed ? to.approach! : [to.x, to.z]];
      let d = (t.def.speed ?? 1.6) * Math.max(0, minutes - b.start), i = 1;      // 1 game minute per real second
      let at: Pt = pts[0];
      for (; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - at[0], pts[i][1] - at[1]); if (d <= L) { at = [at[0] + (pts[i][0] - at[0]) * d / L, at[1] + (pts[i][1] - at[1]) * d / L]; break; } d -= L; at = pts[i]; }
      t.pose = null; t.pos.set(at[0], 0, at[1]); this.spot = to; this.phase = 'travel'; this.standAt(to, pts.slice(Math.min(i, pts.length - 1), -1), at);
      this.props(to); return;
    }
    const s = this.spotOf(b); this.spot = s; this.phase = 'loop';
    if (s.posed && !this.reserve.claim(s.id, this.r.id, minutes, b.end)) {          // held by someone else: wait at its approach
      t.pose = null; t.pos.set(s.approach![0], 0, s.approach![1]); this.standAt(s, [], s.approach!); this.phase = 'wait'; this.entered = false; this.props(s); return;
    }
    if (s.posed) { t.lifeStop = null; t.pose = { x: s.x, z: s.z, y: s.y ?? 0, yaw: s.yaw, clip: s.clip as ClipName }; if (s.hidden) this.privacy(true); }
    else { t.pose = null; t.pos.set(s.x, 0, s.z); this.standAt(s, [], [s.x, s.z]); }
    this.props(s);
  }
}

/** Distance from point p to segment a-b. */
function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
  const k = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)) : 0;
  return Math.hypot(a[0] + k * dx - p[0], a[1] + k * dz - p[1]);
}
