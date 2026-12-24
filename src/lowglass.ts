// The Weight of Rain: where the chapter meets the running game. Rules live in src/sim/lowglass (pure), shapes in
// src/render/lowglass, panels in src/ui/lowglass.ts; main.ts owns the body, the clock and the save, and hands this module a
// small Host. Created only when the chapter's switch is on (src/sim/lowglass/switch.ts); otherwise main.ts holds null and
// every hook is a no-op.
import * as THREE from 'three';
import type { World, Interactable } from './render/world';
import type { EnemyManager } from './render/enemies';
import type { GameState } from './sim/state';
import { MAT, M } from './render/world';
import { Controller } from './sim/lowglass/controller';
import { Travel, planLip, planLine, LIP, LINE, type Feet, type Ground, type Plan, type Out, type P3 } from './sim/lowglass/travel';
import { Plate, PLATE, resolve, type Hit } from './sim/lowglass/combat';
import { travelPose } from './render/lowglass/presentation';
import { ForkFx } from './render/lowglass/effects';
import { BankStrip, type BankView } from './ui/lowglass';
import { Play } from './lowglass_play';
import { Fork, TECHS, tech, known, loaned, hasFork, techCost, soundRange, refuse, sounding, pickRing, SOUND, HAUL, type Aim, type Pipe, type Ring, type Seam, type TechId, type Why, rayClear } from './sim/lowglass/fork';
import { EventLog } from './sim/lowglass/events';
import { RoomStage, plainView, STAGE, type Builder } from './render/lowglass/room';
import { nextStep, discClear, type RoomDef, type RoomId, type Box2, type Line } from './sim/lowglass/rooms';
import * as P from './sim/lowglass/progress';
import { registerQuests } from './sim/story';
import { nameHits } from './sim/recap';
import { LOWGLASS_QUESTS } from './sim/lowglass/quests';
import { jobs } from './sim/lowglass/jobs';
import { WIND, PEAL, RIME, gust, peal, pealNow, pushed, type Mark } from './sim/lowglass/weather';
import type { Enemy } from './render/enemies';

export interface Body { pos: THREE.Vector3; vy: number; yaw: number; pitch: number; onGround: boolean; view: 'first' | 'third'; lastCombat: number; dodgeT: number; action: unknown }
export interface Host {
  world: World; enemies: EnemyManager; player: Body;
  s(): GameState; tick(): number; now(): number;
  /** Fade out, wait, then run `then` on a tick (dropped by a load). */
  fade(text: string, ms: number, then: () => void): void;
  say(key: string, text: string, kind?: 'explore' | 'combat' | 'magic', prio?: 1 | 2 | 3, cooldown?: number): void;
  /** Let go of every held key and queued press, and put Auto Play down. */
  letGo(): void;
  save(): void; sound(name: string, n?: number): void;
  /** First-person hands: play an action for this many seconds, or let go (null). */
  hands(a: 'climb' | 'crank' | 'ride' | 'tap' | 'draw' | 'brace' | 'sweep' | 'fan' | 'gather' | null, seconds?: number): void;
  /** The game's one path for a blow on you (dodge, ward, difficulty, collapse). */
  hurt(amount: number, src: string, from: THREE.Vector3 | null): void; dodging(): boolean;
  /** What is in hand, and putting it back: the slot and whether it is holstered. Null takes the fork in hand instead. */
  held(): { slot: string; holstered: boolean }; hold(h: { slot: string; holstered: boolean } | null): void;
  /** Where you aim from (the simulation's own eye, never the drawn camera) and which way. The hand, for drawing only. */
  aim(): { eye: THREE.Vector3; dir: THREE.Vector3; from: THREE.Vector3 }; hand(): THREE.Vector3;
  /** Ticks before the staff or revolver could act again, and starting that breath. */
  breath(): number; breathe(ticks: number): void;
  /** Running over the ground (heard further than a walk). */
  running(): boolean;
  /** The setting that lets a tap of Peal ring to the full without holding. */
  fullPeal(): boolean;
  key(a: string): string; busy(): boolean; bot(): boolean;
  /** Move the quests along now, with the game's own sound and line for it. */
  story(): void;
  /** Open a panel the game's own way (Esc closes it); `mount` gets the panel and a function that closes it. */
  modal(html: string, mount?: (root: HTMLElement, close: () => void) => void, onClose?: () => void): void;
  landed(impact: number): void;
}
/** What the player is doing this tick, read from the replayable keys: jump held, any movement key held. */
export interface Input { jump: boolean; move: boolean; /** the cast button is down (Peal is held to charge it) */ hold?: boolean }
const WHY: Record<string, string> = { target: 'No ring there. Aim at a ring over a line.', body: 'Your body has nothing left to burn. Eat before you cast again.', tired: 'You are too winded to pull yourself up.', blocked: 'Something is in the way.', occupied: 'Someone is standing where you would land.', far: 'Stand by one end of the line.', line: 'This line is not fit to use.' };
/** Things to sound outside the works (the mill siding), in world metres, and where the borrowed fork may be used. */
export interface OutsideSite { at: [number, number]; near: number; seams: Seam[]; pipes: Pipe[] }
/** A room the chapter can open: its plan, what stands in it now, and how to build it. */
export interface RoomEntry { def: RoomDef; solids(s: GameState): Box2[]; build: Builder }

export class Lowglass {
  readonly ctl = new Controller();
  readonly events = new EventLog();
  readonly stage: RoomStage;
  readonly travel = new Travel();
  readonly fork = new Fork(); readonly fx: ForkFx; private strip: BankStrip | null = null;
  readonly plate = new Plate(); private plateYaw = 0; private coming: Hit | null = null; private queued: { id: TechId; at: number } | null = null; private thrown = new Map<object, number>();
  siding: OutsideSite | null = null;
  /** Called when a sounding lands, with what it found, so a mechanism can answer it. */
  onSound: ((found: Seam[]) => void) | null = null;
  private floor: P3 = [0, 0, 0]; private was: Input = { jump: false, move: false }; private lost = false; private pay: () => string | null = () => null; private onRide: ((o: Out) => void) | null = null;
  readonly rooms: Partial<Record<RoomId, RoomEntry>> = {};
  /** How a body gets about in a room, for Auto Play (playcanvas/bridge/autoplay/works.ts). */
  readonly ways = { nextStep, discClear, rayClear };
  /** The builder for a room with no look of its own yet (labelled proxy boxes). */
  readonly plain: Builder = d => plainView(d, this.proxy ??= { floor: M(0xb9b4a6), wall: MAT.stone, roof: MAT.stoneDark });
  private proxy: Parameters<typeof plainView>[1] | null = null;
  /** Outside places a door may lead to, by name: where you stand and which way you look. */
  readonly outside: Record<string, { at: [number, number]; yaw: number }> = {};
  private from: { at: [number, number]; yaw: number } | null = null;
  private safe = '';
  /** The last thing that went wrong, for the diagnostic line and tests. Bounded to one, never saved. */
  trouble: string | null = null;
  /** The chapter's places, machines and people (src/lowglass_play.ts). */
  readonly play: Play;
  constructor(readonly h: Host) { nameHits('gauge_hound', 'leap from a gauge hound', 'leaps from a gauge hound'); registerQuests(LOWGLASS_QUESTS); registerQuests(jobs()); this.stage = new RoomStage(h.world); this.fx = new ForkFx(h.world.scene); this.play = new Play(this); }

  get room(): RoomId | null { return this.stage.live?.def.id ?? null; }
  get inside() { return !!this.stage.live; }
  /** The chapter has the body: ordinary movement, gravity and actions stand aside. */
  get holds() { return this.ctl.owner !== null; }

  // ───────────── doors ─────────────
  /** Walk into a room through a door. The next room is built and checked first: if it cannot be entered you stay where you are. */
  enter(room: RoomId, pad: string, text: string, from?: string): boolean {
    if (this.holds) return false;
    const e = this.rooms[room]; if (!e) return this.fail(`${room}: not built yet`);
    const p = this.stage.prepare(e.def, e.solids(this.h.s()), pad, e.build); if (!p.ok) return this.fail(p.why);
    const out = from ? this.outside[from] : this.from; if (!out) return this.fail(`${room}: no way back outside`);
    const gen = this.ctl.begin(); this.ctl.claim('door'); this.h.letGo();
    this.h.fade(text, 900, () => {
      if (this.ctl.generation !== gen) return;      // a load or a fall came first
      this.from = out; this.put(p, pad); this.ctl.release('door'); this.h.save();
    });
    return true;
  }
  private put(p: Parameters<RoomStage['commit']>[0], pad: string) {
    this.clearThreats(); this.events.clear();
    this.stage.commit(p, this.ctl.generation); this.h.world.setDungeon('lowglass'); this.h.world.roomName = p.def.name; this.h.world.roomCeiling = p.def.height; this.h.enemies.nav?.maps.invalidate();
    this.stand(pad); this.play.entered(pad);
  }
  private stand(pad: string) { const a = this.stage.live!.def.pads.find(q => q.id === pad)!, b = this.h.player; b.pos.copy(this.stage.point(...a.at)); b.vy = 0; b.onGround = true; b.yaw = a.yaw; b.pitch = 0; this.safe = pad; }
  /** Back outside, to the place you came in by. */
  leave(text: string): boolean {
    if (this.holds || !this.inside) return false; const out = this.from; if (!out) return this.fail('no way back outside');
    const gen = this.ctl.begin(); this.ctl.claim('door'); this.h.letGo();
    this.h.fade(text, 900, () => { if (this.ctl.generation !== gen) return; this.drop(); const b = this.h.player; b.pos.set(out.at[0], 0, out.at[1]); b.vy = 0; b.onGround = true; b.yaw = out.yaw; b.pitch = 0; this.h.save(); });
    return true;
  }
  /** Take the room down now (a fall, a load, a new game). Solved mechanisms are in the save and stay; nothing else does. */
  drop() {
    this.interrupt(); this.events.clear(); this.clearThreats(); const was = this.inside; this.stage.clear(); this.from = null; this.safe = ''; this.h.world.roomName = '';
    if (was && this.h.world.dungeon === 'lowglass') { this.h.world.setDungeon(null); this.h.enemies.nav?.maps.invalidate(); }
  }
  /** Something bigger takes over (a fall, a load, a door): every command, line and cast in hand is gone, and the body is free. */
  interrupt() { this.charge = -1; this.play?.works.interrupt(); this.ctl.begin(); this.travel.clear(); this.onRide = null; this.fork.cancel(); this.queued = null; this.plate.drop(); this.thrown.clear(); this.fx.clear(); this.h.hands(null); }
  /** A load or a new game: out of the works, the fork away, nothing cooling. */
  reset() { this.drop(); this.putAway(); this.fork.reset(); this.hud(); }
  /** A menu opened or the window lost focus: on the next tick, let go of anything that has not taken yet. */
  lose() { this.lost = true; }
  private clearThreats() { this.play.left(); this.h.enemies.clearTag('lg'); }
  private fail(why: string): false { this.trouble = why; console.warn('lowglass: ' + why); this.h.say('lgTrouble', `That way is not safe to use (${why}). You stay where you are.`, 'explore', 3, 0); return false; }

  // ───────────── save and load ─────────────
  /** What a save made in here says: the outside position goes in the ordinary fields, the room only in `extra.lowglass`. */
  visit(): P.VisitV1 | null { const l = this.stage.live, f = this.from; return l && f ? { v: 1, safe: { room: l.def.id, pad: this.safe }, outside: [f.at[0], f.at[1]], yaw: f.yaw } : null; }
  hasPad = (room: string, pad: string) => !!this.rooms[room as RoomId]?.def.pads.some(p => p.id === pad);
  /** After a load has put you outside and set the clock: go back to the saved pad if the room can be opened. */
  restore(raw: unknown): void {
    const r = P.decodeVisit(raw, this.hasPad); if (r.kind === 'none') return;
    if (r.kind !== 'visit') { this.trouble = r.kind === 'bad' ? 'saved visit: ' + r.why : 'saved visit: a newer version'; return; }
    const e = this.rooms[r.visit.safe.room as RoomId]!, s = this.h.s(); if (!P.eligible(s)) { this.trouble = 'saved visit: the chapter is closed'; return; }
    const p = this.stage.prepare(e.def, e.solids(s), r.visit.safe.pad, e.build); if (!p.ok) { this.trouble = p.why; return; }
    this.ctl.begin(); this.from = { at: r.visit.outside, yaw: r.visit.yaw }; this.put(p, r.visit.safe.pad);
  }

  // ───────────── every tick ─────────────
  /** What a room sounds like when nobody does anything: quarry and a drip, leaves and glass, or idle pulleys. Once the governor has
   *  stopped, its room has no sound at all. Nothing here tells you anything you need. */
  private aired = 0;
  private air(id: RoomId | null) {
    const k = !id ? 0 : id === 'Z7' && P.mechanism(this.h.s(), 'PU09') === 7 ? 0 : id === 'Z3' || id === 'Z4' ? 2 : id === 'Z6' || id === 'Z7' ? 3 : 1; if (k !== this.aired) { this.aired = k; this.h.sound('bed', k); }
    const t = this.h.tick(); if (k && (t % 210 === 60 || t % 330 === 200)) this.h.sound(['', 'drip', 'chime', 'pulley'][k]);
  }
  tick(inp: Input) {
    const l = this.stage.live, was = this.was; this.was = inp; const lost = this.lost; this.lost = false; const b = this.h.player;
    if (lost) { this.fork.cancel(); this.queued = null; if (this.charge >= 0) { this.charge = -1; this.h.hands(null); } } if (this.fork.open && this.h.bot()) this.putAway(); P.observe(this.h.s());
    if (this.queued && this.h.tick() >= this.queued.at) { const q = this.queued; this.queued = null; if (this.fork.open && this.fork.tech === q.id) this.cast(); }
    { const id = this.fork.casting; if (this.fork.due(this.h.tick())) { if (id === 'MX03') this.raise(); else if (id === 'MX04') this.freeze(); else if (id === 'MX05') this.blow(); else if (id === 'MX06') this.charge = this.h.tick() - tech('MX06').startup; else this.land(); } }
    if (this.charge >= 0) { const r = pealNow(this.h.tick() - this.charge, !!inp.hold, this.h.fullPeal()); if (r) { this.charge = -1; this.ring(r === 'full'); } }
    this.play.tick({ jump: inp.jump, move: inp.move, tap: inp.jump && !was.jump }); this.play.works.after();
    this.air(l?.def.id ?? null);
    if (!l) return;
    this.events.sweep(this.h.tick());
    if (this.travel.plan) { this.ride(inp, was, lost); return; }
    if (this.holds) return;
    const f = this.feet();
    if (b.onGround) { this.floor = [f.x, f.y, f.z]; }
    // TR1: a fresh tap of jump while falling past a lip you are facing
    else if (inp.jump && !was.jump) { const p = planLip(f, l.def.lips ?? [], this.ground()); if (p.ok) this.go(p.plan, () => this.breath(LIP.stamina), null); else if (p.why !== 'none') this.h.say('lgLip', WHY[p.why], 'explore', 2, 1); }
    // the last pad you stood on, on the ground and free, is where a reload puts you
    if (b.onGround && b.pos.y < 0.05) { const p = l.def.pads.find(q => Math.hypot(q.at[0] - f.x, q.at[1] - f.z) < 1.2); if (p) this.safe = p.id; }
  }
  private feet(): Feet { const b = this.h.player, s = this.h.s(), [x, z] = this.stage.local(b.pos); return { x, y: b.pos.y, z, vy: b.vy, yaw: b.yaw, onGround: b.onGround, stamina: s.stamina, spent: s.staminaLocked }; }
  /** The room as it stands: every wall, box and shut gate, and everyone in it but you. */
  private ground(): Ground { const l = this.stage.live!; return { solids: [...l.boxes.keys()], ceiling: l.def.height, occupied: (x, z, r) => this.h.enemies.list.some(e => e.alive && Math.hypot(e.pos.x - STAGE.x - x, e.pos.z - STAGE.z - z) < r) }; }
  private breath(n: number): string | null { const s = this.h.s(); if (s.staminaLocked || s.stamina < n) return 'tired'; s.stamina -= n; return null; }
  private go(p: Plan, pay: () => string | null, done: ((o: Out) => void) | null) {
    if (!this.ctl.claim('travel')) return; this.pay = pay; this.onRide = done; this.travel.start(p, this.floor);
    if (p.kind === 'lip') this.h.hands('climb', (p.wind + p.go + p.settle) / 30); else if (p.how === 'crank') this.h.hands('crank', p.wind / 30);
    this.h.sound(p.kind === 'lip' ? 'swing' : 'reload');
  }
  /** TR2: take a line from the end you stand at. `cast` is the haul (MX02), paid for by `pay`; `crank` is the free windlass. */
  line(l: Line, how: 'cast' | 'crank', pay: () => string | null = () => null, done: ((o: Out) => void) | null = null): string | null {
    if (this.holds || !this.inside) return 'busy'; const p = planLine(this.feet(), l, how, this.ground()); if (!p.ok) return p.why; this.go(p.plan, pay, done); return null;
  }
  private ride(inp: Input, was: Input, lost: boolean) {
    const p = this.travel.plan!, b = this.h.player;
    // a windlass can be let go of: walk away, or open a menu. Once the line has you, it carries you to a safe end
    if ((lost || p.how === 'crank' && inp.move && !was.move) && this.travel.letGo()) { this.free(); this.h.say('lgLetGo', 'You let go. Nothing spent.', 'explore', 1, 0); return; }
    const o = this.travel.tick(this.ground(), this.pay), q = o.pos; b.pos.set(STAGE.x + q[0], q[1], STAGE.z + q[2]); b.vy = 0; b.onGround = p.kind === 'line' || o.phase === 'settle';
    if (o.took && p.kind === 'line') { this.h.hands('ride', (LINE.ride + LINE.settle) / 30); this.h.sound('swing'); }
    if (o.arrived) this.h.landed(p.kind === 'lip' ? 2.4 : 3);
    if (o.end) { this.h.say('lgTravel', `${WHY[o.why ?? ''] ?? o.why} ${o.end === 'let go' ? 'You let go. Nothing spent.' : 'You are back on your feet.'}`, 'explore', 2, 0); if (o.end === 'let go' && p.kind === 'lip') b.onGround = false; else b.onGround = true; }
    if (o.done) { const then = this.onRide; this.free(!!o.end); then?.(o); if (!o.end && p.kind === 'line') { const l = this.stage.live?.def.lines?.find(q => q.id === p.id); if (l) this.play.works.rode(l); } }
  }
  // ───────────── the fork ─────────────
  /** A press the chapter wants. True: it is dealt with. */
  press(a: string): boolean {
    if (this.holds) return true;
    if (a === 'forkBank') { this.bank(); return true; }
    if (this.fork.casting || this.charge >= 0) { if (a === 'dodge' || a === 'holster' || a.startsWith('slot')) { this.fork.cancel(); this.charge = -1; this.h.hands(null); } else if (a === 'attack' || a === 'melee' || a === 'reload') return true; }
    if (!this.fork.open) return false;
    const n = /^slot(\d)$/.exec(a); if (n) { const s = this.h.s(), at = this.place(), id = TECHS[+n[1] - 1]; if (this.fork.pick(s, +n[1], at)) { if (id !== 'MX03') this.plate.drop(); this.queued = null; this.h.sound('ui'); } else this.h.say('lgLocked' + n[1], this.fork.why(s, id, at)!, 'magic', 2, 1); this.hud(); return true; }
    if (a === 'attack') { this.cast(); return true; }
    if (a === 'holster') { this.queued = null; this.plate.drop(); this.fork.toggle(this.h.held()); this.h.hold({ slot: this.h.held().slot, holstered: true }); this.hud(); return true; }
    return a === 'reload';
  }
  private bank() {
    this.queued = null; this.plate.drop();
    const s = this.h.s(); if (this.h.busy()) return; if (!this.fork.open && !hasFork(s)) { this.h.say('lgNoFork', 'You have no fork to take out.', 'magic', 1, 3); return; }
    const back = this.fork.toggle(this.h.held()); this.h.hold(back); this.h.hands(null); if (!known(s, this.fork.tech)) this.fork.tech = 'MX01'; this.h.sound('ui'); this.hud();
  }
  putAway() { if (!this.fork.open) return; const back = this.fork.toggle(this.h.held()); this.h.hold(back); this.hud(); }
  get forkOut() { return this.fork.open; }
  /** What the strip last showed, for the touch buttons; and whether there is a fork to take out (your own, or a borrowed one). */
  shownBank: BankView['slots'] = []; get hasFork() { const s = this.h.s(); return hasFork(s) || loaned(s); }
  /** Where the way down is, in the world above. */
  get wayIn(): THREE.Vector3 { const q = this.siding ?? { at: [0, 0] as [number, number] }; return this.way.set(q.at[0], 0, q.at[1]); }
  private way = new THREE.Vector3();
  private place() { const q = this.siding, b = this.h.player.pos; return { siding: !this.inside && !!q && Math.hypot(b.x - q.at[0], b.z - q.at[1]) <= q.near }; }
  /** The eye and the look, in the metres of wherever you are: the room's own inside, the world's outside. */
  private aim(): Aim { const { eye, dir, from } = this.h.aim(), [ox, oz] = this.origin; return { eye: [eye.x - ox, eye.y, eye.z - oz], dir: [dir.x, dir.y, dir.z], hand: [from.x - ox, from.y, from.z - oz] }; }
  private get origin(): [number, number] { return this.inside ? [STAGE.x, STAGE.z] : [0, 0]; }
  private around(): Box2[] { if (this.stage.live) return [...this.stage.live.boxes.keys()]; const p = this.h.player.pos, R = 16; return this.h.world.colliders.filter(b => b.maxX > p.x - R && b.minX < p.x + R && b.maxZ > p.z - R && b.minZ < p.z + R); }
  private rings(): Ring[] { return (this.stage.live?.def.lines ?? []).flatMap(l => [{ id: l.id + ':a', at: l.a.ring, line: l.id, end: 'a' as const }, { id: l.id + ':b', at: l.b.ring, line: l.id, end: 'b' as const }]); }
  /** The line the reticle is on, planned from where you stand, or the first thing wrong with it. */
  private haul(): { line: Line; why: Why | null } | null {
    const hit = pickRing(this.aim(), this.rings(), this.around()); if (!hit) return null; const line = this.stage.live!.def.lines!.find(l => l.id === hit.ring.line)!; if (this.play.retired(line)) return { line, why: 'line' };
    if (!hit.clear) return { line, why: 'blocked' }; const f = this.feet(), end = hit.ring.end === 'a' ? line.a : line.b, p = planLine(f, line, 'cast', this.ground());
    if (!p.ok) return { line, why: p.why as Why }; return { line, why: Math.hypot(p.plan.to[0] - end.at[0], p.plan.to[2] - end.at[1]) < 0.01 ? null : 'far' };
  }
  private refusal(id: TechId): Why | null { const h = id === 'MX02' ? this.haul() : null, r = id === 'MX04' ? this.play.works.rime(this.aim()) : null, other = id === 'MX02' && !h && !!this.play.works.haulAt(this.aim()); return refuse(this.h.s(), id, { owned: !this.fork.why(this.h.s(), id, this.place()), target: id === 'MX02' ? !!h || other : id !== 'MX04' || !!r, line: h?.why ?? (r?.kind === 'strip' && !r.seen ? 'blocked' : null), ready: Math.max(this.fork.readyIn(id, this.h.tick()), this.h.breath()) }); }
  private tell(id: TechId, w: Why) {
    const s = this.h.s(), t = tech(id); this.h.sound('dry');
    this.h.say('lgCast' + w, w === 'owned' ? this.fork.why(s, id, this.place())! : w === 'mana' ? `${t.name} takes ${techCost(s, id)} mana. You have ${Math.floor(s.mana)}.` : w === 'cooldown' ? `${t.name} is not ready (${(this.fork.readyIn(id, this.h.tick()) / 30).toFixed(1)} s).` : WHY[w] ?? w, 'magic', 2, 1);
  }
  private cast() {
    const id = this.fork.tech; if (this.fork.casting || this.charge >= 0 || this.h.busy()) return; const w = this.refusal(id); if (w === 'cooldown') { const left = Math.max(this.fork.readyIn(id, this.h.tick()), this.h.breath()); if (left <= 3) { this.queued = { id, at: this.h.tick() + left }; return; } } if (w) { this.tell(id, w); return; }
    if (id === 'MX02' && !this.haul()) { const o = this.play.works.haulAt(this.aim())!; if (this.payFor(id, true)) return; this.h.hands('draw', LINE.cast / 30); this.h.sound('rope'); const a = this.h.aim(); this.fx.taut(this.h.hand(), a.eye.clone().addScaledVector(a.dir, 9), this.h.now() + 0.35); o.do(); return; }
    if (id === 'MX02') { const line = this.haul()!.line, from = this.h.hand(), end = pickRing(this.aim(), this.rings(), this.around())!.ring.at; const why = this.line(line, 'cast', () => this.payFor(id, true)); if (why) { this.tell(id, why as Why); return; } this.h.hands('draw', LINE.cast / 30); this.h.sound('rope'); this.fx.taut(from, new THREE.Vector3(end[0] + STAGE.x, end[1], end[2] + STAGE.z), this.h.now() + (LINE.cast + LINE.ride) / 30); return; }
    if (this.fork.begin(id, this.h.tick())) { const up = tech(id).startup; if (id === 'MX03') this.h.hands('brace', (up + PLATE.active) / 30); else if (id === 'MX06') this.h.hands('gather', (PEAL.cap + 6) / 30); else this.h.hands(id === 'MX04' ? 'sweep' : id === 'MX05' ? 'fan' : 'tap', (up + 9) / 30); }
  }
  /** Pay at the moment it lands. A reason: nothing is taken. */
  private payFor(id: TechId, useful: boolean): string | null { const s = this.h.s(), w = refuse(s, id, { owned: !this.fork.why(s, id, this.place()), target: true, line: null, ready: Math.max(this.fork.readyIn(id, this.h.tick()), this.h.breath()) }); if (w) { this.tell(id, w); return w; } this.fork.pay(s, id, useful); this.fork.settled(id, this.h.tick()); this.h.breathe(9); return null; }
  // ───────────── blows ─────────────
  /** Return Plate goes up, facing the way you face now. */
  private raise() { this.play.works.plateUp(); if (this.payFor('MX03', this.h.enemies.list.some(e => e.alive && e.pos.distanceTo(this.h.player.pos) < 14))) return; this.plateYaw = this.h.player.yaw; this.plate.raise(this.h.tick(), this.plateYaw); this.h.sound('ward'); }
  get plateUp() { return !!this.plate.state(this.h.tick()); }
  /** A blow from one of the chapter's own threats: once per token, then down the game's one path. False: it had already landed. */
  strike(h: Hit, src: string, from: THREE.Vector3): boolean { if (!this.events.emit({ token: h.token, tick: this.h.tick(), target: 'player', kind: 'hit', value: h.amount })) return false; this.coming = h; this.h.hurt(h.amount, src, from); this.coming = null; return true; }
  /** Called by the game after the dodge and before the ward: what of a blow is left once the plate has answered. With no plate
   *  up it is returned untouched. A blow of the game's own is read by who struck it: a body beside you is a swing, a point in the
   *  air a bolt, a dungeon's master or a blow with no side an area hit. */
  guard(amount: number, from?: THREE.Vector3): number {
    const tk = this.h.tick(); if (!this.plate.state(tk)) return amount; const b = this.h.player.pos, foe = from ? this.h.enemies.list.find(e => e.pos === from) : undefined;
    const h: Hit = this.coming ?? { token: '', amount, from: from ? [from.x, from.z] : null, kind: !from || foe?.external ? 'area' : foe ? 'melee' : 'bolt', light: !!foe && !foe.elite && foe.def.radius <= 0.5 && foe.def.hp < 100 };
    // which side it came from: a leaping striker may end the tick inside or past you, so its place at the tick's start decides
    const side: [number, number] | null = this.coming ? this.coming.from : foe ? [foe.prevX, foe.prevZ] : from ? [from.x, from.z] : null;
    const a = resolve({ ...h, from: side }, tk, [b.x, b.z], { dodging: false, plate: this.plate, ward: 0, taken: 1 }); if (a.outcome === 'hit') return amount;
    if (a.outcome === 'perfect') { this.h.sound('clang'); if (P.fact(this.h.s(), 'marginFiled')) this.h.s().stamina = Math.min(100, this.h.s().stamina + PLATE.breath);
      if (a.reflect && from) { const me = b.clone().setY(b.y + 1.2), dir = from.clone().sub(me).normalize(); this.h.enemies.fireProjectile(me.addScaledVector(dir, 0.6), dir, 'player', 'bolt', a.reflect, 'plate'); }
      if (a.interrupt && foe) this.throwOff(foe); this.h.say('lgPerfect', a.reflect ? 'Clean. It goes back the way it came.' : 'Clean. The blow stops dead on the brass.', 'combat', 2, 2); return 0; }
    this.h.sound('dull'); this.h.say('lgLate', `The plate takes ${a.plate} of it.`, 'combat', 1, 2); return a.taken;
  }
  /** A striker thrown off its stride: at most once in two seconds. */
  private throwOff(e: { state: string; t: number; anim: number; lastHitBig: boolean; external: boolean }) { const tk = this.h.tick(); if (tk < (this.thrown.get(e) ?? 0)) return; this.thrown.set(e, tk + 60); if (e.external) this.play.staggered(e); else { e.state = 'hit'; e.t = 0; e.anim = 0; e.lastHitBig = true; } }
  /** Sounding lands: what it reaches shows for five seconds. It opens nothing, wakes nobody and takes nothing. */
  private land() {
    const s = this.h.s(), a = this.aim(), l = this.stage.live, here = this.place().siding ? this.siding! : null, range = soundRange(s);
    const found = sounding(a, l ? l.def.seams ?? [] : here?.seams ?? [], l ? l.def.pipes ?? [] : here?.pipes ?? [], this.around(), range);
    const fresh = found.filter(q => !P.marked(s, q.id)), b = this.h.player.pos, foe = this.h.enemies.list.some(e => e.alive && Math.hypot(e.pos.x - b.x, e.pos.z - b.z) <= range);
    if (this.payFor('MX01', fresh.length > 0 || foe)) return; for (const q of fresh) P.mark(s, q.id);
    const [ox, oz] = this.origin; this.h.sound('knocks'); this.fx.sound(this.h.hand(), this.h.aim().dir, this.h.now(), range); this.fx.reveal(found.map(q => new THREE.Vector3(q.at[0] + ox, q.at[1], q.at[2] + oz)), this.h.now() + SOUND.show / 30);
    const t = found.find(q => q.trace), first = found[0];
    this.h.say('lgSound', t ? `Three clicks go out and something answers: ${t.trace!.join(', ')}. ${t.text}` : first ? `Three clicks. ${first.text}${found.length > 1 ? ` (${found.length} things answer)` : ''}` : 'Three clicks go out. Nothing here answers.', 'magic', 2, 0);
    this.onSound?.(found); this.play.works.sounded(range);
  }
  // ───────────── the last three ─────────────
  /** Peal is being held: the tick its press began, or -1. */
  private charge = -1;
  private freeze() { const a = this.aim(), r = this.play.works.rime(a); if (!r || r.kind === 'strip' && !r.seen) { this.tell('MX04', r ? 'blocked' : 'target'); return; } if (this.payFor('MX04', true)) return; this.play.works.castRime(a); this.h.sound('frost'); this.fx.sound(this.h.hand(), this.h.aim().dir, this.h.now(), RIME.range); }
  /** Ordinary creatures near you (the works' own machines are the chapter's to move). */
  private wild(): (Mark & { e: Enemy })[] { const [ox, oz] = this.origin, p = this.h.player.pos; return this.h.enemies.list.filter(e => e.alive && !e.external && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 18).map(e => ({ id: e.id, at: [e.pos.x - ox, e.pos.y + e.def.height * 0.55, e.pos.z - oz], r: e.def.radius, light: !e.elite && e.def.radius <= 0.5 && e.def.hp < 100, wet: false, e })); }
  private blow() {
    const a = this.aim(), s = this.h.s(), deg = P.fact(s, 'mirror') ? WIND.mastery : WIND.cone, wild = this.wild(), g = gust(a, wild, this.around(), deg), b = this.h.player; if (this.payFor('MX05', wild.length > 0 || this.play.works.marks().length > 0)) return;
    this.h.sound('swing'); this.fx.sound(this.h.hand(), this.h.aim().dir, this.h.now(), WIND.range); for (const m of g.push as (Mark & { e: Enemy })[]) { const to = pushed({ size: [4000, 4000] }, this.around(), [m.at[0], m.at[2]], [a.dir[0], a.dir[2]], WIND.push, m.r); m.e.pos.x = to[0] + this.origin[0]; m.e.pos.z = to[1] + this.origin[1]; }
    let n = g.push.length; if (this.inside) { n += this.play.works.castWind(a, deg); const me = this.stage.local(b.pos); if (!b.onGround && b.vy < 0 && this.stage.live!.def.chutes?.some(c => me[0] > c.box.minX && me[0] < c.box.maxX && me[1] > c.box.minZ && me[1] < c.box.maxZ) && this.play.works.coat.open(this.h.tick(), true)) n++; }
    if (!n) this.h.say('lgWind', 'The air goes out ahead of you and finds nothing to push.', 'magic', 1, 4);
  }
  /** Peal lands: one body or one drum, and at the full a jump to two that are wet. */
  private ring(full: boolean) {
    const a = this.aim(), s = this.h.s(), inside = this.inside, w = inside ? null : peal(a, this.wild(), [], this.around(), full), show = P.fact(s, 'hammer') ? PEAL.outline : 30; if (this.payFor('MX06', inside ? this.play.works.marks().length > 0 || !!this.play.works.puzzle() : !!w?.body)) { this.h.hands(null); return; }
    this.h.hands('tap', 0.3); this.h.sound('bell'); let at: [number, number, number][] = []; if (inside) at = this.play.works.castPeal(a, full, show).at; else if (w?.seen && w.body) { for (const m of [w.body, ...w.others] as (Mark & { e: Enemy })[]) { this.h.enemies.damage(m.e, w.damage, this.h.now(), undefined, 'spark'); at.push(m.at); } }
    const [ox, oz] = this.origin; for (const p of at.slice(0, 1)) this.fx.taut(this.h.hand(), new THREE.Vector3(p[0] + ox, p[1], p[2] + oz), this.h.now() + 0.22); const near = [...(inside ? this.play.works.marks() : this.wild())].filter(m => Math.hypot(m.at[0] - (a.hand ?? a.eye)[0], m.at[2] - (a.hand ?? a.eye)[2]) < PEAL.range); if (near.length) this.fx.reveal(near.map(m => new THREE.Vector3(m.at[0] + ox, m.at[1] + 0.6, m.at[2] + oz)), this.h.now() + show / 30);
    if (!at.length) this.h.say('lgPeal', 'One clear note, and nothing for it to land on.', 'magic', 1, 3);
  }
  /** The bank in the hotbar's place, with a line about what the reticle is on. */
  hud() {
    if (!this.fork.open) { this.strip?.show(null); return; } const s = this.h.s(), at = this.place(), tk = this.h.tick(), id = this.fork.tech; let hint = '', bad = false;
    const own = this.fork.why(s, id, at); if (own) { hint = own; bad = true; }
    else if (id === 'MX02') { const h = this.haul(); if (!h) { const o = this.play.works.haulAt(this.aim()); hint = o ? `Haul: click to pull ${o.name}` : 'Haul: aim at the ring over the far end of a line'; } else { const w = h.why ?? (this.refusal('MX02') as Why | null); hint = w ? `${h.line.name}: ${w === 'mana' ? `needs ${techCost(s, 'MX02')} mana` : w === 'cooldown' ? 'getting your breath back' : (WHY[w] ?? w)}` : `${h.line.name}: clear. Click to haul yourself across`; bad = !!w; } }
    else if (id === 'MX03') hint = this.plateUp ? 'Return Plate: up' : 'Return Plate: face the blow and click just before it lands';
    else if (id === 'MX04') { const r = this.play.works.rime(this.aim()); hint = !r ? 'Rime Rail: aim at the wet lip of a race' : r.kind === 'chill' ? 'Rime Rail: click to chill what is wet' : r.seen ? 'Rime Rail: clear. Click, and a rail of ice stands for a while' : 'Rime Rail: something is in the way'; bad = r?.kind === 'strip' && !r.seen; }
    else if (id === 'MX05') hint = 'Crosswind: click to push what is light, seven metres ahead';
    else if (id === 'MX06') hint = this.charge >= 0 ? (this.h.tick() - this.charge < PEAL.cap ? 'Peal: let go to strike, or hold for the full note' : '') : 'Peal: click for a short note, hold for the full one';
    else if (id === 'MX01') hint = loaned(s) ? 'Sounding: point the borrowed fork at the siding and click' : 'Sounding: click, and what is hollow answers';
    const v: BankView = { title: loaned(s) ? 'Borrowed fork' : 'Rain fork', away: `${this.h.key('forkBank')}: put away`, hint: this.holds ? '' : hint, bad, cast: this.charge >= 0 ? Math.min(1, (tk - this.charge) / PEAL.cap) : this.fork.progress(tk), slots: TECHS.map((t, i) => { const why = this.fork.why(s, t, at), k = known(s, t) || (loaned(s) && t === 'MX01'), cd = this.fork.readyIn(t, tk); return { key: this.h.key('slot' + (i + 1)), name: tech(t).name, sub: k ? `${techCost(s, t)} mana\n${tech(t).kcal} kcal` : `with ${tech(t).unlock}`, sel: t === id, off: !!why || s.mana < techCost(s, t), locked: !k, cool: Math.min(1, cd / tech(t).cooldown) }; }) };
    this.shownBank = v.slots; (this.strip ??= new BankStrip()).show(v);
  }
  /** Each drawn frame. */
  draw(view: THREE.Quaternion, dt: number) { this.fx.plate(this.h.player.pos, this.plateYaw, this.plate.state(this.h.tick()), dt); this.play.draw(this.h.now(), dt); if (this.travel.plan?.how === 'cast') this.fx.hold(this.h.hand()); this.fx.update(this.h.now(), view); }
  private free(hands = true) { this.travel.clear(); this.onRide = null; this.ctl.release('travel'); if (hands) this.h.hands(null); }
  /** The third-person body while the chapter moves it. */
  pose() { return travelPose(this.travel, this.h.now()); }
  /** E on something of the chapter's. */
  use(it: Interactable): boolean {
    const l = this.stage.live, m = /^lg_line_(.+)_[ab]$/.exec(it.id), ln = m && l?.def.lines?.find(q => q.id === m[1]);
    if (ln && this.play.retired(ln)) { this.h.sound('dry'); this.h.say('lgLine', 'RETIRED, says the tag. The hook is off the rope. It is twelve paces, and you have feet.', 'explore', 2, 1); return true; }
    if (ln) { const why = this.line(ln, 'crank'); if (why) this.h.say('lgLine', WHY[why] ?? why, 'explore', 2, 1); return true; }
    const d = l?.def.doors.find(q => q.id === it.id); if (!d) return this.play.use(it.id);
    if (d.open && !d.open(this.h.s())) { this.h.say('lgShut', d.shut ?? 'It does not move.', 'explore', 2, 3); this.h.sound('dry'); return true; }
    if (d.to.room === 'Z0') this.leave('You climb back toward the daylight…'); else this.enter(d.to.room, d.to.pad, 'You go through…');
    return true;
  }
}
/** The staging space must be clear of every other place, and outside every coordinate test for the older dungeons. */
export function surveyStage(world: World): string[] {
  const out: string[] = [], R = 60, p = new THREE.Vector3(STAGE.x, 0, STAGE.z);
  for (const b of world.colliders) if (b.maxX > STAGE.x - R && b.minX < STAGE.x + R && b.maxZ > STAGE.z - R && b.minZ < STAGE.z + R) { out.push('a collider stands in the staging space'); break; }
  for (const [n, f] of [['mill', world.inMillArea(p)], ['chapel', world.inChapelArea(p)], ['mine', world.inMineArea(p)], ['barrow', world.inBarrowArea(p)], ['sea cave', world.inSeaCaveArea(p)]] as const) if (f) out.push(`the ${n} claims the staging space`);
  return out;
}
