// Stage B (P09): moves one resident through the day plan from sim/routine.ts. Travel uses the ordinary Townsfolk walker
// (with doorway waypoints); home activities use an exact pose at the spot. The driver saves nothing: on its first update
// and after any clock jump (load, sleeping, the coach, a test fixture) it rebuilds where the resident should be from the
// clock and seed alone. What it holds between frames (the block, its phase, the event log) is transient and starts
// again after a reload (guide D12).
import * as THREE from 'three';
import { makeTool, type ClipName } from './rig';
import type { Townsfolk, Stop } from './npcs';
import type { HomeLayout, HomeSpot } from './bakery';
import type { PrivyDoor } from './homes';
import type { ResidentRoutine } from '../sim/residents';
import { planDay, wakeAt, type LifeBlock, type LifeCond } from '../sim/routine';
import type { Reservations } from '../sim/reserve';
import type { NavWorld } from '../sim/nav';

/** travel: walking there; wait: at the approach, the spot held by someone else; enter, loop, leave: in the spot. */
export type LifePhase = 'travel' | 'wait' | 'enter' | 'loop' | 'leave';
/** One activity reached (ok) or missed (why): the planner's promise checked against where the resident actually got to. */
export interface LifeEvent { minute: number; kind: string; anchor: string; ok: boolean; x: number; z: number; why?: string }
type Pt = [number, number];
interface Spot extends HomeSpot { id: string; posed: boolean }

const BLEND = 0.3;                                   // seconds to step into or out of a spot (guide section 6)
const AT_WORK: Partial<Record<string, ClipName>> = { meal: 'eat', drink: 'drink' };
const KEEP_EVENTS = 300;

export class LifeDriver {
  block: LifeBlock | null = null;
  phase: LifePhase = 'travel';
  events: LifeEvent[] = [];
  private seed = 0; private cond: (day: number) => LifeCond = () => ({ wet: false, shelter: false });
  private last = -1; private spot: Spot | null = null; private blend = 0; private entered = false;
  private plans = new Map<string, LifeBlock[]>();
  private broom: THREE.Object3D | null = null;

  constructor(readonly t: Townsfolk, readonly r: ResidentRoutine, readonly home: HomeLayout, readonly work: { x: number; z: number; face: number }, readonly reserve: Reservations, readonly privy?: PrivyDoor, readonly nav?: NavWorld) {}
  /** Routes the navigation service refused (each then used the hand-made doorway chain). Empty in a healthy town. */
  navFails: { minute: number; reason: string; from: Pt; to: Pt }[] = [];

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

  update(minutes: number, seed: number, cond: (day: number) => LifeCond, dt: number) {
    if (seed !== this.seed) this.plans.clear();
    this.seed = seed; this.cond = cond;
    const m = Math.floor(minutes), jump = this.last < 0 || Math.abs(minutes - this.last) > 2;
    this.last = minutes;
    const b = this.blockAt(m);
    if (jump) { this.rebuild(b, minutes); return; }
    // a changed anchor counts as a new block too: the plan can move a block indoors mid-way (the town starts sheltering)
    if (!this.block || b.start !== this.block.start || b.kind !== this.block.kind || b.anchor !== this.block.anchor) this.begin(b, m);
    this.step(m, dt);
  }

  // ------------------------------------------------------------------ spots and routes
  private spotOf(b: LifeBlock): Spot {
    if (b.anchor === this.r.work[0].anchor) return { id: b.anchor, x: this.work.x, z: this.work.z, yaw: this.work.face, clip: AT_WORK[b.kind] ?? 'idle', outdoors: true, posed: false };
    const s = this.home.spots[b.anchor];
    if (!s) throw new Error(`life: no spot ${b.anchor}`);
    const clip = b.kind === 'meal' && s.clip === 'sit' ? 'drinkMug' : b.kind === 'drink' && s.clip === 'sit' ? 'drinkMug' : s.clip;   // seated eating reuses the seated sip loop (P11 adds a spoon loop)
    return { ...s, clip, id: b.anchor, posed: !!s.approach };
  }
  private inside(x: number, z: number) { const I = this.home.interior; return x > I.minX && x < I.maxX && z > I.minZ && z < I.maxZ; }
  /** Straight indoor leg free of furniture for a 0.3 m walker. */
  private clear(a: Pt, b: Pt) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1);
    for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
      for (const f of this.home.furniture) if (f.collide && x > f.minX - 0.32 && x < f.maxX + 0.32 && z > f.minZ - 0.32 && z < f.maxZ + 0.32) return false; }
    return true;
  }
  /** Waypoints from (x, z) to the spot (the spot itself not included), through the game's navigation service. */
  private route(x: number, z: number, s: Spot): Pt[] {
    if (this.nav) {
      const end: Pt = s.approach ?? [s.x, s.z], r = this.nav.route({ floor: 'town', x, z }, { floor: 'town', x: end[0], z: end[1] });
      if (r.ok) return r.legs[0].points.slice(1, -1);
      this.navFails.push({ minute: this.last, reason: r.reason, from: [+x.toFixed(2), +z.toFixed(2)], to: end });
      if (this.navFails.length > KEEP_EVENTS) this.navFails.shift();
    }
    return this.chain(x, z, s);
  }
  /** The P09 hand-made route: stall, outdoor route, doorway, hub, indoor spot. Kept as the fallback when navigation refuses. */
  private chain(x: number, z: number, s: Spot): Pt[] {
    const H = this.home, end: Pt = s.approach ?? [s.x, s.z], toWork = H.toWork, chain: Pt[] = [[this.work.x, this.work.z], ...[...toWork].reverse().slice(0, -1), H.door.outside, H.door.inside, H.hub];
    // chain index: 0 stall, 1.. outdoor route, then outside, inside, hub
    const iOut = chain.length - 3, iIn = chain.length - 2, iHub = chain.length - 1;
    const nodeOf = (px: number, pz: number): number => {
      if (this.inside(px, pz)) return iHub;
      let best = 0, bd = Infinity; for (let i = 0; i <= iOut; i++) { const d = Math.hypot(chain[i][0] - px, chain[i][1] - pz); if (d < bd) { bd = d; best = i; } } return best;
    };
    const from = nodeOf(x, z), to = s.id === this.r.work[0].anchor ? 0 : s.id === this.r.anchors.door ? iIn : s.outdoors ? iOut : iHub;
    if (from === iHub && to === iHub) return this.clear([x, z], end) ? [] : [H.hub];
    const via: Pt[] = [], step = from < to ? 1 : -1;
    if (from !== to) for (let i = from + step; i !== to + step; i += step) via.push(chain[i]);
    // indoors, go round by the hub only when the straight line to the first waypoint would clip furniture
    if (from === iHub && via.length && !this.clear([x, z], via[0])) via.unshift(H.hub);
    if (to === iHub && via.length && via[via.length - 1] === H.hub && this.clear(H.door.inside, end)) via.pop();
    return via;
  }

  // ------------------------------------------------------------------ phases
  private standAt(s: Spot, via: Pt[]) {
    const stop: Stop = { x: s.posed ? s.approach![0] : s.x, z: s.posed ? s.approach![1] : s.z, from: 0, to: 32, clip: s.posed ? 'idle' : s.clip as ClipName, face: s.yaw, via };
    this.t.lifeStop = stop;
  }
  private props(s: Spot | null) {
    const busy = !!s && this.phase !== 'travel' && (s.clip === 'sleep' || s.clip === 'wash' || s.clip === 'stir' || !!s.hidden);
    this.t.h.handLSlot.visible = !busy;                                  // his loaf goes down while he sleeps, washes or works dough
    const sweeping = !!s && s.clip === 'sweep' && this.phase === 'loop';
    if (sweeping && !this.broom) { this.broom = makeTool('broom'); this.broom.rotation.set(0.3, 0, 0); this.t.h.handRSlot.add(this.broom); }
    if (this.broom) this.broom.visible = sweeping;
  }
  private privacy(on: boolean) { this.t.hidden = on; this.privy?.setClosed(on); }
  private log(m: number, ok: boolean, why?: string) {
    const b = this.block!; this.events.push({ minute: m, kind: b.kind, anchor: b.anchor, ok, x: +this.t.pos.x.toFixed(2), z: +this.t.pos.z.toFixed(2), ...(why ? { why } : {}) });
    if (this.events.length > KEEP_EVENTS) this.events.shift();
  }

  /** A new block starts: finish the old one (step out of its spot, or record it as missed), then head for the new spot. */
  private begin(b: LifeBlock, m: number) {
    const prev = this.spot, prevBlock = this.block;
    if (prevBlock && prevBlock.kind !== 'walk' && !this.entered) this.log(m, false, this.phase === 'wait' ? 'occupied' : 'not reached');
    this.block = b; this.entered = false;
    const s = b.kind === 'walk' ? this.spotOf({ ...b, kind: 'rest' }) : this.spotOf(b);
    if (prev && prev.id === s.id && b.kind !== 'walk' && this.phase !== 'travel' && this.phase !== 'leave') {   // same spot: carry on there
      this.spot = s;
      if (this.phase === 'loop') {                                                            // change the activity in place
        if (s.posed) this.reserve.claim(s.id, this.r.id, m, b.end);                          // renew the claim for the new activity
        this.entered = true; this.log(m, true);
        if (s.posed) this.t.pose = { x: s.x, z: s.z, y: s.y ?? 0, yaw: s.yaw, clip: s.clip as ClipName }; else this.standAt(s, []);
      }                                                                                       // still waiting or stepping in: that goes on, for the new block
      this.props(s); return;
    }
    if (prev) this.reserve.release(prev.id, this.r.id);
    if (prev && this.t.pose) { if (prev.hidden) this.privacy(false); this.phase = 'leave'; this.blend = 0; this.spot = prev; this.next = s; return; }
    this.spot = s; this.phase = 'travel'; this.t.pose = null; this.standAt(s, this.route(this.t.pos.x, this.t.pos.z, s)); this.props(s);
  }
  private next: Spot | null = null;

  private step(m: number, dt: number) {
    const s = this.spot!, t = this.t;
    if (this.phase === 'leave') {
      this.blend += dt / BLEND; const k = Math.min(1, this.blend), a = s.approach ?? [s.x, s.z];
      t.pose = { x: s.x + (a[0] - s.x) * k, z: s.z + (a[1] - s.z) * k, y: (s.y ?? 0) * (1 - k), yaw: s.yaw, clip: k < 0.5 ? s.clip as ClipName : 'idle' };
      if (k >= 1) { t.pose = null; t.pos.set(a[0], 0, a[1]); const n = this.next!; this.next = null; this.spot = n; this.phase = 'travel'; this.standAt(n, this.route(a[0], a[1], n)); this.props(n); }
      return;
    }
    if (this.phase === 'travel') {
      if (this.block!.kind === 'walk') return;                           // a walk block only travels; the next block steps in
      const a = s.posed ? s.approach! : [s.x, s.z] as Pt;
      if (Math.hypot(t.pos.x - a[0], t.pos.z - a[1]) < 0.35) {
        if (s.posed) this.phase = 'wait';                                   // at the approach: claim the spot (below)
        else { this.phase = 'loop'; this.entered = true; this.log(m, true); this.props(s); return; }
      } else return;
    }
    if (this.phase === 'wait') {
      if (!this.reserve.claim(s.id, this.r.id, m, this.block!.end)) return;  // someone else is there: wait at the approach
      this.phase = 'enter'; this.blend = 0; t.lifeStop = null;
    }
    if (this.phase === 'enter') {
      this.blend += dt / BLEND; const k = Math.min(1, this.blend), a = s.approach!;
      t.pose = { x: a[0] + (s.x - a[0]) * k, z: a[1] + (s.z - a[1]) * k, y: (s.y ?? 0) * k, yaw: s.yaw, clip: k < 0.5 ? 'idle' : s.clip as ClipName };
      if (k >= 1) { this.phase = 'loop'; this.entered = true; if (s.hidden) this.privacy(true); this.log(m, Math.hypot(t.pos.x - s.x, t.pos.z - s.z) < 0.3); this.props(s); }
    }
  }

  /** After a load or a clock jump: put the resident where the plan says, without walking there. */
  private rebuild(b: LifeBlock, minutes: number) {
    const t = this.t; this.block = b; this.entered = true; this.next = null; this.privacy(false); this.reserve.releaseAll(this.r.id);
    if (b.kind === 'walk') {
      const from = this.spotOf({ ...b, anchor: b.from ?? this.r.anchors.door, kind: 'rest' }), to = this.spotOf({ ...b, kind: 'rest' });
      const start: Pt = from.posed ? from.approach! : [from.x, from.z], pts: Pt[] = [start, ...this.route(start[0], start[1], to), to.posed ? to.approach! : [to.x, to.z]];
      let d = (t.def.speed ?? 1.6) * Math.max(0, minutes - b.start), i = 1;      // 1 game minute per real second
      let at: Pt = pts[0];
      for (; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - at[0], pts[i][1] - at[1]); if (d <= L) { at = [at[0] + (pts[i][0] - at[0]) * d / L, at[1] + (pts[i][1] - at[1]) * d / L]; break; } d -= L; at = pts[i]; }
      t.pose = null; t.pos.set(at[0], 0, at[1]); this.spot = to; this.phase = 'travel'; this.standAt(to, pts.slice(Math.min(i, pts.length - 1), -1));
      this.props(to); return;
    }
    const s = this.spotOf(b); this.spot = s; this.phase = 'loop';
    if (s.posed && !this.reserve.claim(s.id, this.r.id, minutes, b.end)) {          // held by someone else: wait at its approach
      t.pose = null; t.pos.set(s.approach![0], 0, s.approach![1]); this.standAt(s, []); this.phase = 'wait'; this.entered = false; this.props(s); return;
    }
    if (s.posed) { t.lifeStop = null; t.pose = { x: s.x, z: s.z, y: s.y ?? 0, yaw: s.yaw, clip: s.clip as ClipName }; if (s.hidden) this.privacy(true); }
    else { t.pose = null; t.pos.set(s.x, 0, s.z); this.standAt(s, []); }
    this.props(s);
  }
}
