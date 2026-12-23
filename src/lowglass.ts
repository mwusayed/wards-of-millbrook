// The Weight of Rain: where the chapter meets the running game. Rules live in src/sim/lowglass (pure), shapes in
// src/render/lowglass, panels in src/ui/lowglass.ts; main.ts owns the body, the clock and the save, and hands this module a
// small Host. Created only when the development switch is on (src/sim/lowglass/switch.ts); otherwise main.ts holds null and
// every hook is a no-op.
import * as THREE from 'three';
import type { World, Interactable } from './render/world';
import type { EnemyManager } from './render/enemies';
import type { GameState } from './sim/state';
import { MAT, M } from './render/world';
import { Controller } from './sim/lowglass/controller';
import { Travel, planLip, planLine, LIP, LINE, type Feet, type Ground, type Plan, type Out, type P3 } from './sim/lowglass/travel';
import { travelPose } from './render/lowglass/presentation';
import { EventLog } from './sim/lowglass/events';
import { RoomStage, plainView, STAGE, type Builder } from './render/lowglass/room';
import type { RoomDef, RoomId, Box2, Line } from './sim/lowglass/rooms';
import * as P from './sim/lowglass/progress';

export interface Body { pos: THREE.Vector3; vy: number; yaw: number; pitch: number; onGround: boolean; view: 'first' | 'third'; lastCombat: number; dodgeT: number; action: unknown }
export interface Host {
  world: World; enemies: EnemyManager; player: Body;
  s(): GameState; tick(): number; now(): number;
  /** Fade out, wait, then run `then` on a tick (dropped by a load). */
  fade(text: string, ms: number, then: () => void): void;
  say(key: string, text: string, kind?: 'explore' | 'combat' | 'magic', prio?: 1 | 2 | 3, cooldown?: number): void;
  /** Let go of every held key and queued press, and put Auto Play down. */
  letGo(): void;
  save(): void; sound(name: string): void;
  /** First-person hands: play an action for this many seconds, or let go (null). */
  hands(a: 'climb' | 'crank' | 'ride' | null, seconds?: number): void;
  landed(impact: number): void;
}
/** What the player is doing this tick, read from the replayable keys: jump held, any movement key held. */
export interface Input { jump: boolean; move: boolean }
const WHY: Record<string, string> = { tired: 'You are too winded to pull yourself up.', blocked: 'Something is in the way.', occupied: 'Someone is standing where you would land.', far: 'Stand by one end of the line.', line: 'This line is not fit to use.' };
/** A room the chapter can open: its plan, what stands in it now, and how to build it. */
export interface RoomEntry { def: RoomDef; solids(s: GameState): Box2[]; build: Builder }

export class Lowglass {
  readonly ctl = new Controller();
  readonly events = new EventLog();
  readonly stage: RoomStage;
  readonly travel = new Travel();
  private floor: P3 = [0, 0, 0]; private was: Input = { jump: false, move: false }; private lost = false; private pay: () => string | null = () => null; private onRide: ((o: Out) => void) | null = null;
  readonly rooms: Partial<Record<RoomId, RoomEntry>> = {};
  /** The builder for a room with no look of its own yet (labelled proxy boxes). */
  readonly plain: Builder = d => plainView(d, this.proxy ??= { floor: M(0xb9b4a6), wall: MAT.stone, roof: MAT.stoneDark });
  private proxy: Parameters<typeof plainView>[1] | null = null;
  /** Outside places a door may lead to, by name: where you stand and which way you look. */
  readonly outside: Record<string, { at: [number, number]; yaw: number }> = {};
  private from: { at: [number, number]; yaw: number } | null = null;
  private safe = '';
  /** The last thing that went wrong, for the diagnostic line and tests. Bounded to one, never saved. */
  trouble: string | null = null;
  constructor(private h: Host) { this.stage = new RoomStage(h.world); }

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
      this.from = out; this.place(p, pad); this.ctl.release('door'); this.h.save();
    });
    return true;
  }
  private place(p: Parameters<RoomStage['commit']>[0], pad: string) {
    this.clearThreats(); this.events.clear();
    this.stage.commit(p, this.ctl.generation); this.h.world.setDungeon('lowglass'); this.h.world.roomName = p.def.name; this.h.world.roomCeiling = p.def.height; this.h.enemies.nav?.maps.invalidate();
    this.stand(pad);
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
  interrupt() { this.ctl.begin(); this.travel.clear(); this.onRide = null; this.h.hands(null); }
  /** A menu opened or the window lost focus: on the next tick, let go of anything that has not taken yet. */
  lose() { this.lost = true; }
  private clearThreats() { this.h.enemies.clearTag('lg'); }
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
    this.ctl.begin(); this.from = { at: r.visit.outside, yaw: r.visit.yaw }; this.place(p, r.visit.safe.pad);
  }

  // ───────────── every tick ─────────────
  tick(inp: Input) {
    const l = this.stage.live, was = this.was; this.was = inp; const lost = this.lost; this.lost = false; if (!l) return; const b = this.h.player;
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
    if (o.done) { const then = this.onRide; this.free(!!o.end); then?.(o); }
  }
  private free(hands = true) { this.travel.clear(); this.onRide = null; this.ctl.release('travel'); if (hands) this.h.hands(null); }
  /** The third-person body while the chapter moves it. */
  pose() { return travelPose(this.travel, this.h.now()); }
  /** E on something of the chapter's. */
  use(it: Interactable): boolean {
    const l = this.stage.live, m = /^lg_line_(.+)_[ab]$/.exec(it.id), ln = m && l?.def.lines?.find(q => q.id === m[1]);
    if (ln) { const why = this.line(ln, 'crank'); if (why) this.h.say('lgLine', WHY[why] ?? why, 'explore', 2, 1); return true; }
    const d = l?.def.doors.find(q => q.id === it.id); if (!d) return false;
    if (d.open && !d.open(this.h.s())) { this.h.say('lgShut', d.shut ?? 'It does not move.', 'explore', 2, 3); return true; }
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
