// The Weight of Rain: the chapter's places as you meet them. What can be used where, what it says and shows, and what the sketch
// draws. Rules are in src/sim/lowglass; the engine that moves you, casts and saves is src/lowglass.ts.
import * as THREE from 'three';
import type { Interactable } from './render/world';
import type { Lowglass } from './lowglass';
import type { GameState } from './sim/state';
import * as P from './sim/lowglass/progress';
import { SIDING, Z0, Z1, Z1_GRILLE, Z1_ROUND, Z1_YARD, solidsNow, type Z0Spot } from './sim/lowglass/map';
import { Threat, H1, type Mode, type Senses } from './sim/lowglass/profiles';
import { token } from './sim/lowglass/events';
import { DEFS, Enemy } from './render/enemies';
import { GaugeModel } from './render/lowglass/gauge';
import type { RoomId } from './sim/lowglass/rooms';
import { buildZ0, z0Look } from './render/lowglass/z0';
import { buildZ1, z1Look } from './render/lowglass/z1';
import { sketchSvg, type SketchMark } from './ui/lowglass';

const STATE: Record<Mode, Enemy['state']> = { work: 'idle', investigate: 'investigate', alert: 'alert', chase: 'chase', windup: 'windup', strike: 'strike', recover: 'recover', hit: 'hit', search: 'search', return: 'return', down: 'dead' };
const within = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number, m = 0) => x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m;
/** Ticks the bars take to drop or lift. */
const BARS = 12;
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
  private now(s: GameState) { return { grille: P.settled(s, 'Z1:H1') === 2, parcel: false }; }
  // ───────────── the Gauge Hound and its grille ─────────────
  /** The one threat in the room, its body in the game's own list (so guns, spells and the reticle treat it like any other). */
  private foe: { h: Threat; e: Enemy; g: GaugeModel; spd: number; gone: number } | null = null;
  /** After a peaceful close it is only a sight behind the bars: no body, no senses. */
  private calm: { g: GaugeModel; x: number; dir: 1 | -1; wait: number } | null = null;
  private bars: { down: boolean; at: number; moving: boolean } = { down: false, at: 0, moving: false }; private noise: [number, number] | null = null; private step0 = 0;
  /** Something loud, in world metres: a shot, a run on its ground, a load moving. Heard on the next tick. */
  noiseAt(p: { x: number; z: number }) { if (this.L.inside) this.noise = this.L.stage.local(p); }
  target(e: Enemy) { const f = this.foe; return f && f.e === e ? { name: f.h.p.name, hp: f.h.hp / f.h.p.hp } : null; }
  private wake() {
    const L = this.L, p = H1, h = new Threat(p, Z1_ROUND), g = new GaugeModel(), at = L.stage.point(h.x, h.z), e = new Enemy('hound', at, 'lg'); e.external = true; e.defOverride = { ...DEFS.hound, hp: p.hp, speed: p.speed, sight: p.vision, reach: p.reach, dmg: p.damage, radius: p.radius, height: 0.85 };
    e.hp = p.hp; e.root = g.root; e.pos.copy(at); e.prevX = at.x; e.prevZ = at.z; g.root.position.copy(at); L.h.world.scene.add(g.root); L.h.enemies.list.push(e); this.foe = { h, e, g, spd: 0, gone: 0 };
    e.onDamage = (amount, _status, kind) => { h.hurt(amount, kind); e.hp = h.hp; };
  }
  /** Broken for good: no coin, no tally, no second one. */
  downed(e: Enemy) { if (this.foe?.e !== e) return; const L = this.L; P.settle(L.h.s(), 'Z1:H1', 1); L.h.sound('clunk'); L.h.sound('clang'); L.h.say('lgHoundDown', 'The hound folds up, springs and all, and lies still. It will not be mended here.', 'combat', 3, 0); this.nextSync = 0; }
  staggered(e: unknown) { const f = this.foe; if (f && f.e === e) f.h.stagger(); }
  private hunt() {
    const f = this.foe, L = this.L; if (!f) return; const b = L.h.player, me = L.stage.local(b.pos), def = Z1;
    if (!f.h.up) { if (++f.gone > 240) { L.h.enemies.remove(f.e); f.g.dispose(); this.foe = null; } else if (f.gone > 180) f.g.root.position.y = -(f.gone - 180) * 0.012; return; }
    const inside = within(Z1_YARD, me[0], me[1]); if (inside && L.h.running() && L.h.tick() >= this.step0) { this.step0 = L.h.tick() + 12; this.noise ??= me; }
    const w: Senses = { me: [me[0], b.pos.y, me[1]], alive: L.h.s().hp > 0 && !L.ctl.owner, room: def, solids: [...L.stage.live!.boxes.keys()], safe: def.refuge.some(r => within(r, me[0], me[1])), inside, noise: this.noise }; this.noise = null;
    const x0 = f.h.x, z0 = f.h.z, o = f.h.step(w), q = L.stage.point(f.h.x, f.h.z); f.spd = Math.hypot(f.h.x - x0, f.h.z - z0) * 30; f.e.pos.set(q.x, 0, q.z); f.e.yaw = f.h.yaw; f.e.hp = f.h.hp; f.e.state = STATE[f.h.mode]; f.e.slowUntil = f.h.slow > 0 ? L.h.now() + 0.1 : 0;
    if (o.cue === 'hear') L.h.say('lgHear', 'Behind the red bars the scuttling stops. Something has heard that.', 'combat', 2, 4);
    if (o.cue === 'alert') { L.h.sound('snap'); L.h.say('lgSeen', 'A red flag snaps up on the brass thing. It has you.', 'combat', 3, 6); }
    if (o.cue === 'crouch') { L.h.sound('chain'); L.h.say('lgCrouch', 'It sinks on its springs. Step aside.', 'combat', 2, 8); } if (o.cue === 'leap') L.h.sound('spring'); if (o.cue === 'land') L.h.sound('clunk');
    if (o.blow?.hits) L.strike({ token: token(L.ctl.generation, 'H1', o.blow.seq, 'leap', 'player'), amount: H1.damage, from: [o.blow.from[0] + (q.x - f.h.x), o.blow.from[1] + (q.z - f.h.z)], kind: 'melee', light: true }, 'gauge_hound', f.e.pos);
  }
  /** The red lever. The bars drop or lift in 12 ticks, never onto anyone; with the hound behind them they stay down for good. */
  private lever() {
    const L = this.L, s = L.h.s(); if (this.bars.moving) return; if (P.settled(s, 'Z1:H1') === 2) { L.h.say('lgBars', 'The bars are down and the lever is pinned. It goes up and down its rail behind them, and that is all it does.', 'explore', 2, 2); return; }
    if (!this.bars.down && this.underBars()) { L.h.sound('dry'); L.h.say('lgBarsBusy', 'Not with something under the bars.', 'explore', 2, 1); return; }
    this.bars.moving = true; this.bars.at = L.h.tick() + BARS; this.z1.grilleLever = this.bars.down ? 0 : 1; this.z1.grille = this.bars.down ? 0 : 1; L.h.sound('chain'); if (this.bars.down) L.stage.setSolid(Z1_GRILLE, false);   // lifting: the way is open once it starts to move
  }
  private underBars() { const L = this.L, me = L.stage.local(L.h.player.pos), f = this.foe; return within(Z1_GRILLE, me[0], me[1], 0.45) || !!f && f.h.up && within(Z1_GRILLE, f.h.x, f.h.z, 0.5); }
  private barsTick() {
    const L = this.L, b = this.bars; if (!b.moving || L.h.tick() < b.at) return; b.moving = false;
    if (b.down) { b.down = false; return; }
    if (this.underBars()) { this.z1.grille = 0; this.z1.grilleLever = 0; L.h.sound('chain'); L.h.say('lgBarsCatch', 'The bars catch and run back up: something is under them.', 'explore', 2, 1); return; }
    b.down = true; L.stage.setSolid(Z1_GRILLE, true); L.h.sound('clunk'); const f = this.foe;
    if (f?.h.up && within(Z1_YARD, f.h.x, f.h.z) && f.h.z < Z1_GRILLE.minZ) { P.settle(L.h.s(), 'Z1:H1', 2); L.h.enemies.remove(f.e); f.g.dispose(); this.foe = null; this.settleCalm(f.h.x); L.h.say('lgShutIn', 'The bars drop. The hound looks at them, folds its flag down and goes back to its rail.', 'combat', 3, 0); }
    else L.h.say('lgBarsDown', f?.h.up ? 'The bars drop, and it is on your side of them.' : 'The bars drop.', 'combat', 3, 0);
    this.nextSync = 0;
  }
  private settleCalm(x: number) { const g = new GaugeModel(); this.L.h.world.scene.add(g.root); this.calm = { g, x, dir: 1, wait: 0 }; }
  get archOpen() { return P.mechanism(this.L.h.s(), 'PU01') === 1; }
  /** A room has just been put up. */
  entered() { this.nextSync = 0; if (this.L.room !== 'Z1') return; const how = P.settled(this.L.h.s(), 'Z1:H1'); this.bars = { down: how === 2, at: 0, moving: false }; this.noise = null; if (how === 0) this.wake(); else if (how === 2) this.settleCalm(Z1_ROUND[1][0]); }
  /** The room is coming down: nothing that moved in it stays. */
  left() { const w = this.L.h.world; if (this.foe) { this.L.h.enemies.remove(this.foe.e); this.foe.g.dispose(); this.foe = null; } if (this.calm) { w.scene.remove(this.calm.g.root); this.calm.g.dispose(); this.calm = null; } }
  tick() { if (this.L.room === 'Z1') { this.barsTick(); this.hunt(); } const t = this.L.h.tick(); if (t < this.nextSync) return; this.nextSync = t + 15; this.sync(); }
  /** Twice a second: what is out, what it is called, what it shows. */
  sync() {
    const s = this.L.h.s(), on = P.eligible(s); this.z0.show = on; this.z0.arch = this.archOpen ? 1 : 0; this.z0.pins = this.archOpen ? 3 : 0;
    for (const k of Object.keys(this.spots) as Z0Spot[]) this.spots[k].hidden = !on || k === 'sill';
    this.spots.arch.label = this.archOpen ? Z0.arch.label : 'Try the freight arch';
    if (this.L.room === 'Z1') this.syncZ1(s, false);
  }
  private syncZ1(s: GameState, fresh: boolean) { if (fresh) { this.z1.grille = this.z1.grilleLever = this.now(s).grille ? 1 : 0; } const lab = (id: string, t: string) => { const it = this.L.stage.live?.its.find(i => i.id === id); if (it) it.label = t; }; lab('lg_grille', P.settled(s, 'Z1:H1') === 2 ? 'Look at the red lever' : this.bars.down ? 'Lift the red grille' : 'Drop the red grille'); const h = (s.minutes % 1440) / 60; this.z1.veya = h >= 6 && h < 18 ? 'line' : 'bunk'; this.z1.gates = P.fact(s, 'landingSafe') ? 1 : 0; const v = this.L.stage.live?.its.find(i => i.id === 'lg_veya'); if (v) { const at = this.z1.veya === 'line' ? [6.3, -2.6] : [9.0, -9.2]; v.pos.copy(this.L.stage.point(at[0], at[1])); } }
  /** E on something that is not a door or a line. */
  use(id: string): boolean {
    const L = this.L, s = L.h.s(); if (id === 'lg_arch') { if (!P.eligible(s)) return false; if (this.archOpen) L.enter('Z1', 'south', 'You go down under the mill, into cold air and chalk…', 'siding'); else L.h.say('lgArch', 'The arch is shut. Three pins hold its latch, and three bars hang beside it: a small, a middle and a large.', 'explore', 2, 3); return true; }
    if (id === 'lg_grille') { this.lever(); return true; }
    if (id === 'lg_plate_h1') { if (!P.settled(s, 'Z1:H1')) L.h.say('lgPlate', 'A brass plate: a shoe with four springs. You would want its twin quiet before you stand here with paper and chalk.', 'explore', 2, 1); else { const first = P.mark(s, 'H1'); L.h.sound(first ? 'scribble' : 'ui'); L.h.say('lgPlate', first ? 'You take a rubbing: a sprung shoe, and under it, GAUGE HOUND. SURVEYS LEVELS. NOT A TOY.' : 'You have this rubbing already.', 'explore', 2, 0); } return true; }
    const text = LOOK[id]; if (!text) return false; L.h.sound('ui'); L.h.say('lgLook' + id, text, 'explore', 2, 0); return true;
  }
  draw(t: number, dt: number) { this.above.animate(t, dt); if (this.foe) this.foe.g.animate(this.foe.h, this.foe.spd, t, dt); if (this.calm) this.pace(this.calm, t, dt); const l = this.L.stage.live; if (l) { const b = this.L.h.player.pos; this.z1.face = b.distanceTo(this.L.stage.point(this.z1.veya === 'line' ? 6.3 : 9, this.z1.veya === 'line' ? -3.9 : -10.4)) < 7 ? new THREE.Vector3(b.x, b.y + 1.6, b.z) : null; l.animate?.(t, dt); } }
  /** Behind the bars: along the rail, a pause at each end. */
  private pace(c: { g: GaugeModel; x: number; dir: 1 | -1; wait: number }, t: number, dt: number) { const [a, b] = [Z1_ROUND[0][0], Z1_ROUND[1][0]]; if (c.wait > 0) c.wait -= dt; else { c.x += c.dir * dt * 1.6; if (c.x > b || c.x < a) { c.x = Math.max(a, Math.min(b, c.x)); c.dir = c.dir === 1 ? -1 : 1; c.wait = 2.2; } } const q = this.L.stage.point(c.x, Z1_ROUND[0][1]); c.g.root.position.copy(q); c.g.animate({ yaw: c.dir === 1 ? -Math.PI / 2 : Math.PI / 2, mode: 'work', t: 0 }, c.wait > 0 ? 0 : 1.6, t, dt); }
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

