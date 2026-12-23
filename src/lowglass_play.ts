// The Weight of Rain: the chapter's places as you meet them. What can be used where, what it says and shows, and what the sketch
// draws. Rules are in src/sim/lowglass; the engine that moves you, casts and saves is src/lowglass.ts.
import * as THREE from 'three';
import type { Interactable } from './render/world';
import type { Lowglass } from './lowglass';
import type { GameState } from './sim/state';
import * as P from './sim/lowglass/progress';
import { SIDING, Z0, Z1, solidsNow, type Z0Spot } from './sim/lowglass/map';
import type { RoomId } from './sim/lowglass/rooms';
import { buildZ0, z0Look } from './render/lowglass/z0';
import { buildZ1, z1Look } from './render/lowglass/z1';
import { sketchSvg, type SketchMark } from './ui/lowglass';

export class Play {
  readonly z0 = z0Look(); readonly z1 = z1Look();
  private readonly above: ReturnType<typeof buildZ0>; private readonly spots = {} as Record<Z0Spot, Interactable>; private nextSync = 0;
  constructor(private L: Lowglass) {
    const w = L.h.world; this.above = buildZ0(w.scene, this.z0, w.lights.add(-44.05, 2.35, 59.7, 0xffd9a0, 7, 12, 1.4, { on: false }));
    for (const [k, z] of Object.entries(Z0) as [Z0Spot, (typeof Z0)[Z0Spot]][]) { const it: Interactable = { id: 'lg_' + k, pos: new THREE.Vector3(z.at[0], 0, z.at[1]), radius: z.r, label: z.label, anim: 'interact', facing: z.face, hidden: true }; this.spots[k] = it; w.interactables.push(it); }
    L.outside.siding = { at: SIDING.at, yaw: SIDING.yaw };
    L.rooms.Z1 = { def: Z1, solids: s => solidsNow(Z1, this.now(s)), build: d => { Object.assign(this.z1, z1Look()); this.syncZ1(L.h.s(), true); return buildZ1(d, this.z1); } };
  }
  /** What stands in Z1 for this save: settled things only. */
  private now(_s: GameState) { return { grille: false, parcel: false }; }
  get archOpen() { return P.mechanism(this.L.h.s(), 'PU01') === 1; }
  /** A room has just been put up. */
  entered() { this.nextSync = 0; }
  tick() { const t = this.L.h.tick(); if (t < this.nextSync) return; this.nextSync = t + 15; this.sync(); }
  /** Twice a second: what is out, what it is called, what it shows. */
  sync() {
    const s = this.L.h.s(), on = P.eligible(s); this.z0.show = on; this.z0.arch = this.archOpen ? 1 : 0; this.z0.pins = this.archOpen ? 3 : 0;
    for (const k of Object.keys(this.spots) as Z0Spot[]) this.spots[k].hidden = !on || k === 'sill';
    this.spots.arch.label = this.archOpen ? Z0.arch.label : 'Try the freight arch';
    if (this.L.room === 'Z1') this.syncZ1(s, false);
  }
  private syncZ1(s: GameState, _fresh: boolean) { const h = (s.minutes % 1440) / 60; this.z1.veya = h >= 6 && h < 18 ? 'line' : 'bunk'; this.z1.gates = P.fact(s, 'landingSafe') ? 1 : 0; const v = this.L.stage.live?.its.find(i => i.id === 'lg_veya'); if (v) { const at = this.z1.veya === 'line' ? [6.3, -2.6] : [9.0, -9.2]; v.pos.copy(this.L.stage.point(at[0], at[1])); } }
  /** E on something that is not a door or a line. */
  use(id: string): boolean {
    const L = this.L, s = L.h.s(); if (id === 'lg_arch') { if (!P.eligible(s)) return false; if (this.archOpen) L.enter('Z1', 'south', 'You go down under the mill, into cold air and chalk…', 'siding'); else L.h.say('lgArch', 'The arch is shut. Three pins hold its latch, and three bars hang beside it: a small, a middle and a large.', 'explore', 2, 3); return true; }
    const text = LOOK[id]; if (!text) return false; L.h.sound('ui'); L.h.say('lgLook' + id, text, 'explore', 2, 0); return true;
  }
  /** A plate threw one of the chapter's own threats off its stride. */
  staggered(_e: unknown) {}
  draw(t: number, dt: number) { this.above.animate(t, dt); const l = this.L.stage.live; if (l) { const b = this.L.h.player.pos; this.z1.face = b.distanceTo(this.L.stage.point(this.z1.veya === 'line' ? 6.3 : 9, this.z1.veya === 'line' ? -3.9 : -10.4)) < 7 ? new THREE.Vector3(b.x, b.y + 1.6, b.z) : null; l.animate?.(t, dt); } }
  // ───────────── the sketch ─────────────
  marks(): SketchMark[] {
    const L = this.L, l = L.stage.live!, s = L.h.s(), b = L.h.player, [x, z] = L.stage.local(b.pos), safe = l.def.pads.find(p => p.id === L.visit()?.safe.pad), out: SketchMark[] = [];
    if (safe) out.push({ x: safe.at[0], z: safe.at[1], label: '', shape: 'safe' });
    for (const d of l.def.doors) { const open = !d.open || d.open(s), W = l.def.size[0] / 2 - 3; out.push({ x: d.at[0], z: d.at[1], shape: open ? 'door' : 'shut', label: `${DOOR[d.id] ?? d.label}${open ? '' : ' (shut)'}`, dy: d.at[1] < 0 ? -1 : d.at[1] > 6 ? 2 : -1.1, dx: Math.abs(d.at[0]) > W ? -Math.sign(d.at[0]) * -0.6 : 0, anchor: d.at[0] < -W ? 'start' : d.at[0] > W ? 'end' : 'middle' }); }
    for (const m of WORKS[l.def.id] ?? []) out.push({ x: m.at[0], z: m.at[1], shape: 'work', label: m.label, dy: m.dy ?? -1 });
    out.push({ x, z, label: '', shape: 'you', yaw: b.yaw }); return out;
  }
  sketch() {
    const L = this.L, l = L.stage.live!; const svg = sketchSvg(l.def.size, [...l.boxes.keys()].filter(b => Math.abs((b.minX + b.maxX) / 2) < l.def.size[0] / 2 && Math.abs((b.minZ + b.maxZ) / 2) < l.def.size[1] / 2), this.marks(), l.def.refuge);
    L.h.modal(`<h2>${l.def.name}</h2><p class="sub">A sketch of this room. Blue arrow: you. Dashed ring: where you will stand if you load. Green floor: nothing hostile comes here.</p>${svg}<p><button class="btn primary" data-close>Close</button></p>`);
  }
}
const DOOR: Record<string, string> = { lg_z1_arch: 'Freight arch: out', lg_z1_west: 'West grate', lg_z1_east: 'Seed gate', lg_z1_hatch: 'Hatch' };
const WORKS: Partial<Record<RoomId, { at: [number, number]; label: string; dy?: number }[]>> = { Z1: [{ at: [-6, 2.5], label: 'The cradle' }, { at: [-6.5, -3.25], label: 'Red grille', dy: -1 }, { at: [2.6, 5.8], label: 'Dry bench', dy: 2 }, { at: [3.85, -4.4], label: 'Survey marks' }, { at: [0, 0], label: 'Dispatch board' }] };
/** What each thing says when nothing more is going on. */
const LOOK: Record<string, string> = {
  lg_cup: 'A tin cup on the wall table. It knocks against its saucer: once, then three times, then twice. Nobody is touching it.',
  lg_rope: 'The spare well rope hangs from its post. It is drawn a little to one side, as if the ground had moved and it had not.',
  lg_shelf: 'A shelf with a card: STORM FORK, FOR THE SIDING ONLY. SIGN IT BACK. L. VOSS. Three scratched slates above it show one stroke, three strokes, two.',
  lg_knock_1: 'A small brass bar on a cord, over a slate with one tooth cut in it.', lg_knock_2: 'A middle-sized brass bar, over a slate with two teeth.', lg_knock_3: 'A large brass bar, over a slate with three teeth.',
  lg_shoe_1: 'A brass shoe marked 1.', lg_shoe_3: 'A brass shoe marked 3.', lg_shoe_4: 'A brass shoe marked 4.', lg_lower: 'An iron lever under a painted arrow that points down.', lg_return: 'An iron lever under a painted arrow that points along the rail, to the dry bench.',
  lg_tag: 'A stamp block, sunk level with the bench. DELIVERED, it would say, if anything had been.', lg_grille: 'A red lever for the red grille. The bars hang over the opening, ready to drop.',
  lg_board: 'Loads in, loads out, seven columns. The seventh has no heading.', lg_winch: 'A hand winch with a good rope. It would bring a load back up, if one were down.',
  lg_mark_a: 'A white line at the height of your belt. The chalk under it is wet.', lg_mark_b: 'A red line a hand higher. The chalk under it is dry.', lg_veya: 'A painter in a chalked apron, watching a line on a wall as if it might get away.', lg_pull: 'A brass bell pull. VEYA MARR, SURVEY, says the card. RING ONCE.',
  lg_stair: 'Three steps up to an iron hatch.', lg_plate_h1: 'A brass plate: a shoe with four springs, and a number worn smooth.',
};

