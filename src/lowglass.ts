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
import { EventLog } from './sim/lowglass/events';
import { RoomStage, plainView, STAGE, type Builder } from './render/lowglass/room';
import type { RoomDef, RoomId, Box2 } from './sim/lowglass/rooms';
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
}
/** A room the chapter can open: its plan, what stands in it now, and how to build it. */
export interface RoomEntry { def: RoomDef; solids(s: GameState): Box2[]; build: Builder }

export class Lowglass {
  readonly ctl = new Controller();
  readonly events = new EventLog();
  readonly stage: RoomStage;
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
    this.ctl.begin(); this.events.clear(); this.clearThreats(); const was = this.inside; this.stage.clear(); this.from = null; this.safe = ''; this.h.world.roomName = '';
    if (was && this.h.world.dungeon === 'lowglass') { this.h.world.setDungeon(null); this.h.enemies.nav?.maps.invalidate(); }
  }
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
  tick() {
    const l = this.stage.live; if (!l) return; const b = this.h.player;
    this.events.sweep(this.h.tick());
    // the last pad you stood on, on the ground and free, is where a reload puts you
    if (!this.holds && b.onGround && b.pos.y < 0.05) { const [x, z] = this.stage.local(b.pos); const p = l.def.pads.find(q => Math.hypot(q.at[0] - x, q.at[1] - z) < 1.2); if (p) this.safe = p.id; }
  }
  /** E on something of the chapter's. */
  use(it: Interactable): boolean {
    const l = this.stage.live, d = l?.def.doors.find(q => q.id === it.id); if (!d) return false;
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
