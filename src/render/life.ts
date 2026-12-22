// Stage B (P09 pilot, P10 every approved resident): moves one resident through the day plan from sim/routine.ts.
// Travel uses the ordinary Townsfolk walker along routes from the game's navigation service (sim/nav.ts); home
// activities use an exact pose at the spot. The driver saves nothing: on its first update and after any clock jump
// (load, sleeping, the coach, a test fixture) it rebuilds where the resident should be from the clock and seed alone.
// What it holds between frames (the block, its phase, the event log, its claims) is transient and starts again after a
// reload (guide D12). Activities run Eligible → Reserve → Approach → Enter → Loop → Exit → Release (guide section 6):
// the route is found before anything is claimed, and a refused route claims nothing.
// P11: entering and leaving a spot plays the activity's step chain (acts.ts): getting into bed and out, sitting down
// and standing up, the privy door, rolling sleeves. Its events drive the door, the bed cover, the robe, props and
// sound cues. An activity counts as done once, when its entry finishes; pose blending never logs anything.
import * as THREE from 'three';
import { makeTool, ease, clip, blendPose, layerSeated, type ClipName, type Pose } from './rig';
import { actOf, enterSteps, exitSteps, loopPose, bedEdge, type ActKind, type ActEvent, type ActGeom, type Place, type Step } from './acts';
import { hashString } from '../sim/rng';
import type { Townsfolk, Stop } from './npcs';
import type { HomeLayout, HomeSpot, Pt } from './homekit';
import type { PrivyDoor } from './homes';
import type { ResidentRoutine } from '../sim/residents';
import { planDay, wakeAt, type LifeBlock, type LifeCond, type TownPlanner } from '../sim/routine';
import * as B from '../sim/balance';
import { claimDoorWait, doorPassed, doorQueueStands, queueStand, type Reservations } from '../sim/reserve';
import { nearestFit, fits, type NavGrid, type NavWorld } from '../sim/nav';
import { PUBLIC_SPOTS, chatPlaces, type StandPlace } from './town-homes';
import { snorePeriod } from './cues';

/** travel: walking there; wait: at the approach, the spot held by someone else; enter, loop, exit: the activity. */
export type LifePhase = 'travel' | 'wait' | 'enter' | 'loop' | 'exit';
/** One activity reached (ok) or missed (why): the planner's promise checked against where the resident actually got to. */
export interface LifeEvent { minute: number; kind: string; anchor: string; ok: boolean; x: number; z: number; why?: string; start?: number }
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
  /** The home's bed covers, by bed furniture id (P11). */
  covers?: Record<string, THREE.Object3D>;
  /** A quiet sound at a place; `id` names the one occurrence, so a cue never repeats frame after frame (P11). */
  cue?: (kind: 'creak' | 'latch' | 'splash' | 'snore' | 'clink', x: number, z: number, id: string) => void;
  /** The town's shared day plans (P11), so both partners of a chat read the same pairing; without it, planDay alone. */
  town?: TownPlanner;
  /** Another resident's driver, read only: whether a chat partner is on the way, waiting or talking (P11). */
  peer?: (id: string) => LifeDriver | undefined;
  /** A resident's home: where a chat partner's door is (P11). */
  homeOf?: (id: string) => HomeLayout | undefined;
  /** Open ground, outside every building: chat places stand there (P11). */
  outdoors?: (x: number, z: number) => boolean;
}
/** A neighbour chat in progress (P11): heading for my place, waiting there for the partner, or talking. */
export interface ChatState { anchor: string; partner: string; place: string; state: 'go' | 'wait' | 'on'; absent: number; offset: number }
const CHAT_CYCLE = 8;
const SPOON_CYCLE = 3.5;   // the 'spoon' clip's bowl-to-mouth cycle (rig.ts)   // the 'chat' clip talks for half of an 8 s cycle and listens for the other; partners run 4 s apart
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
  private last = -1; private spot: Spot | null = null; private entered = false;
  private plans = new Map<string, LifeBlock[]>();
  private broom: THREE.Object3D | null = null;
  private next: Spot | null = null;
  // the activity being played (P11): its kind and loop clip, the step chain, the pose on screen, props and private state
  act: ActKind = 'stand'; loopClip: ClipName = 'idle'; seq: { steps: Step[]; i: number; t: number } | null = null;
  private loopT = 0; private shown: Pose | null = null; private here: Place = { x: 0, z: 0, y: 0, yaw: 0 };
  propName: 'spoon' | 'mug' | null = null; private propObj: { spoon?: THREE.Object3D; mug?: THREE.Object3D } = {};
  private inPrivy = false; private covered: string | null = null; private readonly turnSeed: number;
  /** Cues carried on by a loop (P11): a sleeper's breath every few seconds, the spoon against the bowl each mouthful. */
  private readonly snoreEvery: number; private beat = '';
  // conversation (P11): asked for when the walker's talk timer rises; started at the next safe boundary (no entry or
  // exit chain playing); 'hold' keeps a walker where they stand, 'seq' plays sit-up/talk/return in the spot
  talking: 'hold' | 'seq' | null = null; private wantTalk = false; private lastTalkT = 0; private talkBack = false;
  /** A neighbour chat (P11), or null: no chat this block, or it broke off (the rest of the block is the resident's own
   *  doorstep moment). Both partners are taken together (Reservations.claimAll) only once both have arrived. */
  chat: ChatState | null = null;
  /** While chatting: talking or listening (the partners alternate). */
  get chatRole(): 'talk' | 'listen' | null {
    if (this.chat?.state !== 'on') return null;
    const u = ((((this.loopT + this.chat.offset) % CHAT_CYCLE) + CHAT_CYCLE) % CHAT_CYCLE) / CHAT_CYCLE;
    return (1 - Math.cos(2 * Math.PI * u)) / 2 > 0.5 ? 'talk' : 'listen';
  }
  /** Asleep in bed (for the sleepy-trade policy): lying down or getting into bed, not already sitting up to talk. */
  get asleep() { return this.act === 'bed' && (this.phase === 'loop' || this.phase === 'enter') && !this.talking; }
  // doorway and progress bookkeeping for the current walk
  private crossesDoor = false; private nearDoor = false; private holdingDoor = false; private doorWaiting = false; private doorQueueKey: string | null = null;
  /** P12: the queue place held while waiting for a held spot (`queue:<spot>:<k>`), if any; transient, never saved. */
  private queueKey: string | null = null;
  private mark: Pt = [0, 0]; private still = 0; private rerouted = false; private stuckLogged = false;
  private readonly cubicle: { minX: number; maxX: number; minZ: number; maxZ: number } | null;

  /** P21: the navigation floor this resident lives on: their home's ('town' for Millbrook). */
  get floor(): string { return this.home.floor ?? 'town'; }
  constructor(readonly t: Townsfolk, readonly r: ResidentRoutine, readonly home: HomeLayout, readonly env: LifeEnv) {
    t.viaReach = 0.3; t.noGhost = true; this.turnSeed = hashString(`sleep:${r.id}`); this.snoreEvery = snorePeriod(r.id);
    const pw = home.furniture.filter(f => f.privyWall || f.id === 'privy_seat');
    this.cubicle = pw.length ? { minX: Math.min(...pw.map(f => f.minX)), maxX: Math.max(...pw.map(f => f.maxX)), minZ: Math.min(...pw.map(f => f.minZ)), maxZ: Math.max(...pw.map(f => f.maxZ)) } : null;
  }
  get reserve() { return this.env.reserve; }
  get privy() { return this.env.privy; }

  /** The day plan (from waking on `day` to the next waking), cached per seed, day and conditions (that day's and the next
   *  day's, which a block after midnight uses). */
  plan(day: number): LifeBlock[] {
    const c = this.cond(day), n = this.cond(day + 1), key = `${this.seed}:${day}:${+c.wet}${+c.shelter}${+n.wet}${+n.shelter}`;
    let p = this.plans.get(key);
    if (!p) { p = this.env.town?.plans(this.seed, day, c, n)[this.r.id] ?? planDay(this.r, this.seed, day, c, n); this.plans.set(key, p); if (this.plans.size > 6) this.plans.delete(this.plans.keys().next().value!); }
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
    // conversation: the player spoke (the talk timer rose); answer at the next safe boundary, then resume
    const tk = this.t.talkT, rising = tk > this.lastTalkT + 0.01 && tk > 0.5; this.lastTalkT = tk;
    if (rising && !this.talking && !this.t.hidden) this.wantTalk = true;
    if (this.wantTalk && this.phase !== 'enter' && this.phase !== 'exit' && this.block) { this.wantTalk = false; this.startTalk(); }
    if (this.talking) { this.talkStep(b, m, dt); return; }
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
    if (!p) { p = nearestFit(this.env.nav.grid(this.floor), x, z, 1.5) ?? [x, z]; this.fits.set(anchor, p); }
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
    if (b.anchor.startsWith('chat:')) return this.chatSpot(b.anchor) ?? this.spotOf({ ...b, anchor: this.r.moments.dry });
    const pub = PUBLIC_SPOTS[b.anchor];
    if (pub) return { ...pub, id: b.anchor, posed: !!pub.approach };
    const s = this.home.spots[b.anchor];
    if (!s) throw new Error(`life: no spot ${b.anchor}`);
    const clip = b.kind === 'meal' && s.clip === 'sit' ? 'spoon' : b.kind === 'drink' && s.clip === 'sit' ? 'drinkMug' : s.clip;   // a meal at the table is eaten with a spoon
    return { ...s, clip, id: b.anchor, posed: !!s.approach };
  }
  /** Waypoints from (x, z) to the spot's approach or the spot (not included), or null when navigation refuses. */
  private route(x: number, z: number, s: Spot): Pt[] | null {
    const end: Pt = s.approach ?? [s.x, s.z], goal = end;
    const r = this.env.nav.route({ floor: this.floor, x, z }, { floor: this.floor, x: goal[0], z: goal[1] });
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
    else { this.t.lifeStop = { x, z, from: 0, to: 32, clip: 'idle', via: [] }; this.crossesDoor = false; this.releaseDoor(); this.mark = [x, z]; this.still = 0; this.rerouted = this.stuckLogged = false; }
  }
  // ------------------------------------------------------------------ neighbour chats (P11)
  private static chatGeom = new Map<string, [StandPlace, StandPlace] | null>();
  /** My standing place for a chat: on the line between the two doors, facing the partner's place (town-homes.ts). */
  private chatSpot(anchor: string): Spot | null {
    const ids = anchor.slice(5).split('+'), k = ids.indexOf(this.r.id);
    let g = LifeDriver.chatGeom.get(anchor);
    if (g === undefined) {
      const a = this.env.homeOf?.(ids[0]), b = this.env.homeOf?.(ids[1]), grid = this.env.nav.grid(this.floor), out = this.env.outdoors ?? (() => true);
      g = a && b ? chatPlaces(a, b, (x, z) => fits(grid, x, z) && out(x, z)) : null;
      LifeDriver.chatGeom.set(anchor, g);
    }
    if (!g || k < 0) return null;
    return { id: `${anchor}@${this.r.id}`, x: g[k].x, z: g[k].z, yaw: g[k].yaw, clip: 'idle', outdoors: true, posed: false };
  }
  private chatKeys(c: ChatState) { return c.anchor.slice(5).split('+').map(id => `chatting:${id}`); }
  /** At my place: step onto it facing the partner's place (or be put there, after a reload) and wait. */
  private chatArrive(m: number, settle: boolean) {
    const c = this.chat!, s = this.spot!, t = this.t, to: Place = { x: s.x, z: s.z, y: 0, yaw: s.yaw };
    c.state = 'wait'; this.phase = 'wait'; t.lifeStop = null; this.loopT = 0;
    this.reserve.claim(s.id, this.r.id, m, this.block!.end);
    if (settle) this.startSeq([{ name: 'face', dur: 0.5, pose: u => clip('idle', u), from: { x: t.pos.x, z: t.pos.z, y: 0, yaw: t.yaw }, to }]);
    else { this.seq = null; this.here = to; this.chatPose(0); }
  }
  /** Give up on the partner? They ended it (in this chat's block without the chat), or for LIFE_CHAT_WAIT minutes since
   *  the chat began they have not been on the way or waiting (pinned by a quest, held up, gone elsewhere). */
  private partnerGone(m: number): boolean {
    const c = this.chat!, p = this.env.peer?.(c.partner), pc = p?.chat?.anchor === c.anchor ? p.chat : null;
    if (p && p.block?.anchor === c.anchor && !pc) return true;
    if (pc && !p!.talking && p!.stuckFor < REROUTE_S) c.absent = m;
    return m - c.absent >= B.LIFE_CHAT_WAIT;
  }
  /** Waiting: both partners are taken together once both are at their places, unless the partner is gone. Talking:
   *  until the block ends (a wave, in begin) or either partner leaves, which frees both. */
  private chatStep(m: number, dt: number) {
    const c = this.chat!;
    if (this.seq && !this.tickSeq(dt)) return;                                 // still stepping onto the place
    if (c.state === 'wait') {
      const p = this.env.peer?.(c.partner), pc = p?.chat?.anchor === c.anchor ? p.chat : null;
      if (pc && pc.state !== 'go' && this.reserve.claimAll(this.chatKeys(c), c.anchor, m, this.block!.end)) {
        c.state = 'on'; this.phase = 'loop'; this.loopT = 0; this.log(m, true);
      } else {
        if (this.partnerGone(m)) { this.chatAlone(); return; }
        this.chatPose(dt); return;
      }
    }
    if (this.reserve.holder(`chatting:${this.r.id}`, m) !== c.anchor) { this.chatAlone(); return; }
    this.chatPose(dt);
  }
  /** Standing at the place: idle while waiting, the chat clip (partners half a cycle apart) while talking. */
  private chatPose(dt: number) {
    const c = this.chat!, on = c.state === 'on'; this.loopT += dt;
    const pose = on ? clip('chat', this.loopT + c.offset) : clip('idle', this.loopT); this.shown = pose;
    this.t.pose = { ...this.here, clip: 'idle', pose, key: on ? 'chat' : 'act', look: !on };
  }
  /** The chat is off (the partner never came, left or was interrupted): let both partners go and have the resident's
   *  own doorstep moment for the rest of the block. */
  private chatAlone() {
    const c = this.chat!, t = this.t, d = this.spotOf({ ...this.block!, anchor: this.r.moments.dry });
    this.reserve.release(c.place, this.r.id); this.reserve.releaseAll(c.anchor); this.chat = null;
    if (t.pose) {
      const at = { ...this.here }, shown = this.shown ?? clip('idle', 0);
      this.next = d; this.phase = 'exit';
      this.startSeq([{ name: 'calm', dur: 0.3, pose: u => blendPose(shown, clip('idle', u), ease.inOut(u / 0.3)), from: at, to: at }]);
    } else { this.clearAct(); this.spot = d; this.phase = 'travel'; this.go(d, t.pos.x, t.pos.z); }
    this.props(d);
  }
  private waveStep(): Step {
    const at = { ...this.here }, shown = this.shown ?? clip('idle', 0);
    return { name: 'wave', dur: 1.5, pose: u => blendPose(shown, clip('wave', u), ease.inOut(u / 0.3)), from: at, to: at };
  }

  // ------------------------------------------------------------------ conversation (P11)
  private talkPose(kind: ActKind): (t: number) => Pose {
    return kind === 'bed' || kind === 'seat' || kind === 'nap' ? t => layerSeated(clip('talk', t), t) : t => clip('talk', t);
  }
  /** Start answering: a walker (or anyone not in a posed spot) holds still and the walker's own talk gestures play;
   *  in a spot the resident turns to talk there: sitting up on the bed's edge, upright on a stool, standing at the
   *  basin. The spot stays claimed: the activity resumes afterwards. */
  private startTalk() {
    const t = this.t;
    if (this.chat) {                                                         // a chat breaks off for both partners
      const c = this.chat, d = this.spotOf({ ...this.block!, anchor: this.r.moments.dry });
      this.reserve.release(c.place, this.r.id); this.reserve.releaseAll(c.anchor); this.chat = null;
      this.seq = null; t.pose = null; this.shown = null; this.spot = d; this.phase = 'travel'; this.go(d, t.pos.x, t.pos.z); this.props(d);
    }
    const s = this.spot;
    if (this.phase !== 'loop' || !t.pose || !s?.posed || this.act === 'stand' || this.act === 'privy') {
      this.releaseDoor(); t.holdAt = [t.pos.x, t.pos.z]; this.talking = 'hold'; return;
    }
    const g = this.geomOf(s), shown = this.shown ?? loopPose(this.act, this.loopClip, this.loopT, this.turnSeed), talk = this.talkPose(this.act);
    const steps: Step[] = [];
    let at: Place = { ...this.here }, from: Pose | ((t: number) => Pose) = shown;
    if (this.act === 'bed') { const up = { ...exitSteps('bed', g, shown, this.loopClip)[0], from: at }; steps.push(up); at = up.to; from = t => clip('sit', t + 0.9); }
    steps.push({ name: 'talk', dur: Infinity, pose: (u => (x: number) => blendPose(typeof u === 'function' ? u(x) : u, talk(x), ease.inOut(x / 0.3)))(from), from: at, to: at, start: ['unprop'] });
    this.talking = 'seq'; this.startSeq(steps);
  }
  /** While talking; when the talk timer runs out, go back to the activity if its block goes on, else step out of it. */
  private talkStep(b: LifeBlock, m: number, dt: number) {
    const t = this.t;
    if (this.talking === 'hold') {
      if (t.talkT > 0) { t.holdAt = [t.pos.x, t.pos.z]; return; }
      t.holdAt = null; this.talking = null; this.mark = [t.pos.x, t.pos.z]; this.still = 0; return;
    }
    const q = this.seq;
    if (q && q.steps[q.i]?.name === 'talk' && t.talkT <= 0) {
      const s = this.spot!, g = this.geomOf(s), shown = this.shown!, same = b.start === this.block!.start && b.anchor === this.block!.anchor;
      const at = { ...this.here }, calm = (to: (u: number) => Pose): Step => ({ name: 'calm', dur: 0.3, pose: u => blendPose(shown, to(u), ease.inOut(u / 0.3)), from: at, to: at });
      let rest: Step[];
      if (this.act === 'bed') rest = same ? [calm(u => clip('sit', u + 0.5)), ...enterSteps('bed', g, at, 'lie').slice(2)] : [calm(u => clip('sit', u + 0.6)), ...exitSteps('bed', g, clip('sit', 0.6), this.loopClip).slice(1)];
      else if (same) rest = [{ ...calm(u => loopPose(this.act, this.loopClip, this.loopT + u, this.turnSeed)), name: 'resume', end: ['prop'] }];
      else rest = exitSteps(this.act, g, shown, this.loopClip).map((st, i) => (i ? st : { ...st, from: at }));
      this.seq = null; this.startSeq(rest); this.talkBack = same;
    }
    if (!this.seq) { this.talking = null; return; }
    if (!this.tickSeq(dt)) return;
    this.talking = null;
    if (this.talkBack) { this.phase = 'loop'; this.loopFrame(0); return; }      // back to the activity (nothing new counted)
    const a: Pt = [this.here.x, this.here.z];                                                       // stepped out: on to the next block
    this.clearAct(); this.act = 'stand'; t.pose = null; t.pos.set(a[0], 0, a[1]); t.yaw = this.here.yaw; this.phase = 'travel';
    void m;
  }

  // ------------------------------------------------------------------ activity sequences (P11)
  private kindOf(s: Spot): ActKind { return s.posed ? actOf(s.clip, !!s.on && s.on.startsWith('bed'), !!s.hidden) : 'stand'; }
  private loopOf(s: Spot, kind: ActKind): ClipName { return kind === 'bed' ? 'lie' : kind === 'privy' ? 'sit' : s.clip as ClipName; }
  private geomOf(s: Spot): ActGeom {
    const spot: Place = { x: s.x, z: s.z, y: s.y ?? 0, yaw: s.yaw }, approach = s.approach ?? [s.x, s.z];
    const bed = s.on ? this.home.furniture.find(f => f.id === s.on) : undefined, pd = this.home.privyDoor;
    const door: Pt | undefined = s.hidden ? ('x0' in pd ? [(pd.x0 + pd.x1) / 2, pd.z] : [pd.x, (pd.z0 + pd.z1) / 2]) : undefined;
    return { spot, approach, ...(bed && s.on!.startsWith('bed') ? { edge: bedEdge(spot, approach, bed) } : {}), ...(door ? { door } : {}) };
  }
  private startSeq(steps: Step[]) {
    this.seq = { steps, i: 0, t: 0 };
    if (steps.length) this.fire(steps[0].start);
  }
  /** Advance the step chain by dt; true when it has finished. Positions ease (walking steps go at an even pace). */
  private tickSeq(dt: number): boolean {
    const q = this.seq!, t = this.t; q.t += dt;
    while (q.i < q.steps.length && q.t >= q.steps[q.i].dur) {
      this.fire(q.steps[q.i].end); q.t -= q.steps[q.i].dur; q.i++;
      if (q.i < q.steps.length) this.fire(q.steps[q.i].start);
    }
    if (q.i >= q.steps.length) { const last = q.steps[q.steps.length - 1]; if (last) this.here = last.to; this.seq = null; return true; }
    const st = q.steps[q.i], k = st.walk ? q.t / st.dur : ease.sine(q.t / st.dur);   // the root moves gently: a sit-down covers up to 0.7 m
    let dy = st.to.yaw - st.from.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    this.here = { x: st.from.x + (st.to.x - st.from.x) * k, z: st.from.z + (st.to.z - st.from.z) * k, y: st.from.y + (st.to.y - st.from.y) * k, yaw: st.from.yaw + dy * k };
    const pose = st.pose(q.t); this.shown = pose;
    const speed = st.walk ? Math.hypot(st.to.x - st.from.x, st.to.z - st.from.z) / st.dur : 0;
    t.pose = { ...this.here, clip: 'idle', pose, key: 'act', ...(speed ? { walk: speed } : {}), look: this.act !== 'bed' };
    return false;
  }
  /** The activity carrying on in its spot, with its own cues: a snore at the start of each breath while asleep, a
   *  clink at each mouthful. Each occurrence is named once (`snore:<id>:<block>:<n>`), so the game's gate plays it once. */
  private loopFrame(dt: number) {
    const s = this.spot!; this.loopT += dt;
    const pose = loopPose(this.act, this.loopClip, this.loopT, this.turnSeed); this.shown = pose;
    this.here = { x: s.x, z: s.z, y: s.y ?? 0, yaw: s.yaw };
    this.t.pose = { ...this.here, clip: this.act === 'bed' ? 'lie' : this.loopClip, pose, key: 'act', look: this.act !== 'bed' };
    const kind = this.act === 'bed' && !this.talking ? 'snore' : this.loopClip === 'spoon' ? 'clink' : null;
    if (!kind) return;
    const n = Math.floor(this.loopT / (kind === 'snore' ? this.snoreEvery : SPOON_CYCLE)), id = `${kind}:${this.r.id}:${this.block?.start ?? 0}:${n}`;   // the spoon is in the bowl as each cycle starts
    if (id !== this.beat) { this.beat = id; this.env.cue?.(kind, s.x, s.z, id); }
  }
  private fire(evs: ActEvent[] | undefined) {
    if (!evs) return;
    const t = this.t, s = this.spot;
    for (const e of evs) switch (e) {
      case 'cover': if (s?.on && this.env.covers?.[s.on]) { this.env.covers[s.on].visible = true; this.covered = s.on; } break;
      case 'uncover': this.uncover(); break;
      case 'robeOff': if (t.h.robe) t.h.robe.visible = false; break;
      case 'robeOn': if (t.h.robe) t.h.robe.visible = true; break;
      case 'doorShut': this.privy?.setClosed(true); this.inPrivy = true; break;
      case 'doorOpen': if (this.inPrivy) this.privy?.setClosed(false); this.inPrivy = false; break;
      case 'hide': t.hidden = true; break;
      case 'show': t.hidden = false; break;
      case 'prop': this.setProp(this.loopClip === 'spoon' ? 'spoon' : this.loopClip === 'drinkMug' ? 'mug' : null); break;
      case 'unprop': this.setProp(null); break;
      default: this.env.cue?.(e, t.pos.x, t.pos.z, `${e}:${this.r.id}:${this.block?.start ?? 0}:${this.seq?.i ?? 0}:${this.phase}`);
    }
  }
  private uncover() { if (this.covered && this.env.covers?.[this.covered]) this.env.covers[this.covered].visible = false; this.covered = null; }
  /** A spoon or a mug in the right hand, from the rig's tool set; null puts it away. */
  private setProp(name: 'spoon' | 'mug' | null) {
    const h = this.t.h;
    if (name && !this.propObj[name]) { const o = makeTool(name); o.rotation.set(0.2, 0, 0); h.handRSlot.add(o); this.propObj[name] = o; }
    for (const k of ['spoon', 'mug'] as const) if (this.propObj[k]) this.propObj[k]!.visible = k === name;
    this.propName = name;
  }
  /** Everything an activity may have left behind, put back: cover, robe, prop, the privy (only if this resident shut it). */
  private clearAct() {
    this.uncover(); if (this.t.h.robe) this.t.h.robe.visible = true; this.setProp(null);
    if (this.inPrivy) { this.privy?.setClosed(false); this.inPrivy = false; }
    this.t.hidden = false; this.seq = null;
  }
  /** The state an entry leaves behind, put on at once (after a reload or a clock jump). */
  private endOfEntry(s: Spot) {
    this.clearAct();
    if (this.act === 'bed') { if (s.on && this.env.covers?.[s.on]) { this.env.covers[s.on].visible = true; this.covered = s.on; } if (this.t.h.robe) this.t.h.robe.visible = false; }
    if (this.act === 'privy') { this.privy?.setClosed(true); this.inPrivy = true; this.t.hidden = true; }
    if (this.act === 'seat') this.setProp(this.loopClip === 'spoon' ? 'spoon' : this.loopClip === 'drinkMug' ? 'mug' : null);
  }
  private props(s: Spot | null) {
    const busy = !!s && this.phase !== 'travel' && (s.clip === 'sleep' || s.clip === 'wash' || s.clip === 'stir' || !!s.hidden || s.clip === 'spoon' || s.clip === 'drinkMug');
    this.t.h.handLSlot.visible = !busy;                                  // Bram's loaf goes down while he sleeps, washes or works dough
    const sweeping = !!s && s.clip === 'sweep' && this.phase === 'loop';
    if (sweeping && !this.broom) { this.broom = makeTool('broom'); this.broom.rotation.set(0.3, 0, 0); this.t.h.handRSlot.add(this.broom); }
    if (this.broom) this.broom.visible = sweeping;
  }
  private log(m: number, ok: boolean, why?: string) {
    const b = this.block!;
    if (ok) { if (this.entered) return; this.entered = true; }            // one completion per block, whatever replays
    this.events.push({ minute: m, kind: b.kind, anchor: b.anchor, ok, x: +this.t.pos.x.toFixed(2), z: +this.t.pos.z.toFixed(2), ...(why ? { why } : {}), start: b.start });
    if (this.events.length > KEEP_EVENTS) this.events.shift();
  }
  private get doorKey() { return `door:${this.home.id}`; }
  private releaseDoorQueue() { if (this.doorQueueKey) this.reserve.release(this.doorQueueKey, this.r.id); this.doorQueueKey = null; this.doorWaiting = false; }
  private releaseDoor() {
    if (this.holdingDoor) this.reserve.release(this.doorKey, this.r.id);
    this.holdingDoor = false; this.releaseDoorQueue(); this.t.holdAt = null;
  }
  // A replacement grid can have the same version in a different world.
  private doorWaits?: { grid: NavGrid; places: Pt[] };
  private doorWaitPlaces(): Pt[] {
    const grid = this.env.nav.grid(this.floor);
    if (this.doorWaits?.grid !== grid) {
      this.doorWaits = { grid, places: doorQueueStands(grid, this.home.door.threshold, this.home.door.wait) };
    }
    return this.doorWaits.places;
  }
  /** P12: queue places per spot (sim/reserve queueStand), worked out once: the walk grid does not change while waiting. */
  private static queueStands = new Map<string, ({ at: Pt; via: Pt[] } | null)[]>();
  /** P12: someone else holds the spot: walk to the first free queue place (LIFE_QUEUE_STEP × (k + 1) back from the
   *  approach, away from the spot, snapped to the walk grid; places round a wall or a bed are never used) and face the
   *  spot. With every place taken, wait at the approach. */
  private queueUp(s: Spot, m: number) {
    if (this.queueKey && this.reserve.holder(this.queueKey, m) === this.r.id) return;
    this.queueKey = null;
    let stands = LifeDriver.queueStands.get(s.id);
    if (!stands) { stands = []; for (let k = 0; k < B.LIFE_QUEUE_PLACES; k++) stands.push(queueStand(this.env.nav.grid(this.floor), [s.x, s.z], s.approach!, k)); LifeDriver.queueStands.set(s.id, stands); }
    for (let k = 0; k < stands.length; k++) {
      const q = stands[k], key = `queue:${s.id}:${k}`;
      if (!q || !this.reserve.claim(key, this.r.id, m, this.block!.end)) continue;
      this.queueKey = key;
      this.t.lifeStop = { x: q.at[0], z: q.at[1], from: 0, to: 32, clip: 'idle', face: Math.atan2(-(s.x - q.at[0]), -(s.z - q.at[1])), via: q.via.map(v => [v[0], v[1]] as Pt) };
      return;
    }
  }
  private leaveQueue() { if (this.queueKey) this.reserve.release(this.queueKey, this.r.id); this.queueKey = null; }

  /** A new block starts: finish the old one (step out of its spot, or record it as missed), then head for the new spot. */
  private begin(b: LifeBlock, m: number) {
    const prev = this.spot, prevBlock = this.block, wasChat = this.chat;
    this.leaveQueue();
    if (wasChat) { this.reserve.releaseAll(wasChat.anchor); this.chat = null; }        // the partner's chat ends with it
    if (prevBlock && prevBlock.kind !== 'walk' && !prevBlock.anchor.startsWith('pin:') && !this.entered) this.log(m, false, wasChat ? 'no partner' : this.phase === 'wait' ? 'occupied' : 'not reached');
    this.block = b; this.entered = false;
    const s = b.kind === 'walk' ? this.spotOf({ ...b, kind: 'rest' }) : this.spotOf(b);
    if (b.kind !== 'walk' && s.id.startsWith('chat:')) {
      const ids = b.anchor.slice(5).split('+'), me = ids.indexOf(this.r.id);
      this.chat = { anchor: b.anchor, partner: ids[1 - me], place: s.id, state: 'go', absent: m, offset: me ? CHAT_CYCLE / 2 : 0 };
    }
    if (prev && prev.id === s.id && b.kind !== 'walk' && this.phase !== 'travel' && this.phase !== 'exit') {   // same spot: carry on there
      this.spot = s;
      if (this.phase === 'loop') {                                                            // change the activity in place
        if (s.posed) this.reserve.claim(s.id, this.r.id, m, b.end);                          // renew the claim for the new activity
        this.log(m, true);
        if (s.posed) { this.loopClip = this.loopOf(s, this.act); this.setProp(this.loopClip === 'spoon' ? 'spoon' : this.loopClip === 'drinkMug' ? 'mug' : null); }
        else this.standAt(s, [], [this.t.pos.x, this.t.pos.z]);
      } else if (this.phase === 'enter') this.loopClip = this.loopOf(s, this.act);            // still stepping in: that goes on, for the new block
      this.props(s); return;
    }
    if (prev) this.reserve.release(prev.id, this.r.id);
    if (wasChat?.state === 'on' && this.t.pose) { this.spot = prev; this.next = s; this.phase = 'exit'; this.startSeq([this.waveStep()]); return; }   // a chat ends with a wave
    if (prev && this.t.pose && (this.phase === 'enter' || this.phase === 'loop')) {          // step out of the activity, from the pose on screen
      const steps = exitSteps(this.act, this.geomOf(prev), this.shown ?? loopPose(this.act, this.loopClip, this.loopT, this.turnSeed), this.loopClip);
      if (steps.length) steps[0] = { ...steps[0], from: { ...this.here } };
      this.spot = prev; this.next = s; this.phase = 'exit'; this.startSeq(steps); return;
    }
    if (this.phase === 'exit') { this.next = s; return; }                                    // already leaving: go on to the new spot after
    this.clearAct(); this.act = 'stand';
    this.spot = s; this.phase = 'travel'; this.t.pose = null; this.go(s, this.t.pos.x, this.t.pos.z); this.props(s);
  }

  private step(m: number, dt: number) {
    const s = this.spot!, t = this.t;
    if (this.phase === 'exit') {
      if (!this.tickSeq(dt)) return;
      const a: Pt = [this.here.x, this.here.z];
      this.clearAct(); this.act = 'stand';
      t.pose = null; t.pos.set(a[0], 0, a[1]); t.yaw = this.here.yaw;
      const n = this.next!; this.next = null; this.spot = n; this.phase = 'travel'; this.go(n, a[0], a[1]); this.props(n);
      return;
    }
    if (this.phase === 'travel') {
      if (this.chat && this.partnerGone(m)) { this.chatAlone(); return; }     // no point walking on to meet nobody
      this.doorway(m);
      this.progress(m, dt);
      if (this.block!.kind === 'walk') return;                           // a walk block only travels; the next block steps in
      const a = s.posed ? s.approach! : [s.x, s.z] as Pt;
      if (Math.hypot(t.pos.x - a[0], t.pos.z - a[1]) < 0.35) {
        this.releaseDoor(); this.still = 0; this.stuckFor = 0;
        if (this.chat) this.chatArrive(m, true);                            // at my chat place: wait for the partner
        else if (s.posed) this.phase = 'wait';                              // at the approach: claim the spot (below)
        else { this.phase = 'loop'; if (!this.block!.anchor.startsWith('pin:')) this.log(m, true); else this.entered = true; this.props(s); return; }
      } else return;
    }
    if (this.chat) { this.chatStep(m, dt); return; }
    if (this.phase === 'wait') {
      if (s.hidden && this.playerInCubicle()) return;                        // never shut the privy door on the player
      if (!this.reserve.claim(s.id, this.r.id, m, this.block!.end)) { this.queueUp(s, m); return; }  // someone else is there: queue
      if (this.queueKey) {                                                   // ours now: give the queue place back, step up first
        this.leaveQueue();
        if (Math.hypot(t.pos.x - s.approach![0], t.pos.z - s.approach![1]) > 0.35) { this.standAt(s, [], [t.pos.x, t.pos.z]); this.phase = 'travel'; return; }
      }
      this.act = this.kindOf(s); this.loopClip = this.loopOf(s, this.act); this.loopT = 0;
      this.phase = 'enter'; t.lifeStop = null;
      this.startSeq(enterSteps(this.act, this.geomOf(s), { x: t.pos.x, z: t.pos.z, y: 0, yaw: t.yaw }, this.loopClip));
      this.props(s);
    }
    if (this.phase === 'enter') {
      if (!this.tickSeq(dt)) return;
      this.phase = 'loop'; this.loopT = 0;
      if (!this.block!.anchor.startsWith('pin:')) this.log(m, true); else this.entered = true;
      this.props(s);
    }
    if (this.phase === 'loop' && s.posed) this.loopFrame(dt);
  }
  private playerInCubicle() {
    const c = this.cubicle, p = this.env.player(); if (!c) return false;
    return p.x > c.minX - 0.1 && p.x < c.maxX + 0.1 && p.z > c.minZ - 0.1 && p.z < c.maxZ + 0.1;
  }
  /** The home's doorway is one at a time: claim it (renewed while passing); if occupied, reserve a distinct outside
   *  queue place or stand still inside. A queued resident keeps that place until the door is free. */
  private doorway(m: number) {
    if (!this.crossesDoor) return;
    const t = this.t, d = this.home.door, th = d.threshold, dd = Math.hypot(t.pos.x - th[0], t.pos.z - th[1]);
    if (doorPassed(this.holdingDoor, this.nearDoor, dd, DOOR_ZONE)) {
      this.releaseDoor(); this.crossesDoor = false; return;
    }
    // A queue place can lie beyond the zone. Keep renewing both while waiting and on the way back.
    if (dd > DOOR_ZONE && !this.doorWaiting && !this.holdingDoor) return;
    if (this.reserve.claim(this.doorKey, this.r.id, m, m + 2)) {
      this.holdingDoor = true;
      if (dd < DOOR_NEAR) this.nearDoor = true;
      this.releaseDoorQueue(); t.holdAt = null; return;
    }
    this.holdingDoor = this.nearDoor = false;
    const outside = Math.hypot(t.pos.x - d.approach[0], t.pos.z - d.approach[1]) < Math.hypot(t.pos.x - d.exit[0], t.pos.z - d.exit[1]);
    if (!outside && !this.doorWaiting) { t.holdAt = [t.pos.x, t.pos.z]; return; }
    this.doorWaiting = true;
    const q = claimDoorWait(this.reserve, this.home.id, this.r.id, m, m + 2, this.doorWaitPlaces(), this.doorQueueKey);
    if (this.doorQueueKey && this.doorQueueKey !== q?.key) this.reserve.release(this.doorQueueKey, this.r.id);
    this.doorQueueKey = q?.key ?? null;
    t.holdAt = q?.at ?? [t.pos.x, t.pos.z];
  }
  /** Guide section 7 recovery: no progress for REROUTE_S → release the doorway and route again from here; still none at
   *  STUCK_S → record it and stand (the next block routes afresh). Waiting for a doorway or at the destination is not
   *  a stall. Seconds are game-time seconds of walking (real seconds at normal speed). */
  private progress(m: number, dt: number) {
    // A refused route leaves an idle stop at our feet. Only the intended destination counts.
    const t = this.t, goal = this.spot!;
    const [x, z] = goal.posed ? goal.approach! : [goal.x, goal.z];
    const arrived = Math.hypot(t.pos.x - x, t.pos.z - z) < 0.35;
    if (t.holdAt || arrived || Math.hypot(t.pos.x - this.mark[0], t.pos.z - this.mark[1]) > PROGRESS_M) { this.mark = [t.pos.x, t.pos.z]; this.still = 0; this.stuckFor = 0; return; }
    this.still += dt; this.stuckFor = this.still; this.stuckMax = Math.max(this.stuckMax, this.still);
    if (this.still >= REROUTE_S && !this.rerouted) { this.rerouted = true; this.releaseDoor(); const s = this.spot!, still = this.still; this.go(s, t.pos.x, t.pos.z); this.still = still; this.rerouted = true; }
    if (this.still >= STUCK_S && !this.stuckLogged) { this.stuckLogged = true; this.releaseDoor(); this.log(m, false, 'stuck'); }
  }

  /** After a load or a clock jump: put the resident where the plan says, without walking there. */
  private rebuild(b: LifeBlock, minutes: number) {
    const t = this.t; this.block = b; this.entered = true; this.next = null; this.clearAct(); this.act = 'stand'; this.talking = null; this.wantTalk = false; t.holdAt = null; this.reserve.releaseAll(this.r.id); this.queueKey = null; this.releaseDoor();
    if (this.chat) { this.reserve.releaseAll(this.chat.anchor); this.chat = null; }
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
    if (s.id.startsWith('chat:')) {                                            // at the chat place, waiting (or talking, once both are there)
      const ids = b.anchor.slice(5).split('+'), me = ids.indexOf(this.r.id);
      this.chat = { anchor: b.anchor, partner: ids[1 - me], place: s.id, state: 'go', absent: minutes, offset: me ? CHAT_CYCLE / 2 : 0 };
      t.pos.set(s.x, 0, s.z); this.chatArrive(minutes, false); this.props(s); return;
    }
    if (s.posed && !this.reserve.claim(s.id, this.r.id, minutes, b.end)) {          // held by someone else: wait at its approach
      t.pose = null; t.pos.set(s.approach![0], 0, s.approach![1]); this.standAt(s, [], s.approach!); this.phase = 'wait'; this.entered = false; this.props(s); return;
    }
    if (s.posed) {                                                              // in the spot, as the entry leaves it
      t.lifeStop = null; this.act = this.kindOf(s); this.loopClip = this.loopOf(s, this.act); this.loopT = 0; this.endOfEntry(s); this.loopFrame(0);
    }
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
