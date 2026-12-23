// The Weight of Rain: the chapter's places as you meet them. What can be used where, what it says and shows, and what the sketch
// draws. Rules are in src/sim/lowglass; the engine that moves you, casts and saves is src/lowglass.ts.
import * as THREE from 'three';
import { inReach, type Interactable } from './render/world';
import type { Lowglass } from './lowglass';
import type { GameState } from './sim/state';
import * as G from './sim/state';
import * as P from './sim/lowglass/progress';
import * as S from './sim/story';
import * as C from './sim/charter';
import { policy } from './sim/charter_finale';
import { knock, cradle, carry, reads, pu02Mask, pu02From, KNOCK, HINTS, BOX, type Pu01, type Pu02, type Pu02No, type Shoe } from './sim/lowglass/sockets';
import { onStep, traced, PROOF } from './sim/lowglass/quests';
import { hasFork } from './sim/lowglass/fork';
import type { Action } from './sim/lowglass/controller';
import { SIDING, Z0, Z1, Z1_GRILLE, Z1_PALLET, Z1_PARCEL, Z1_ROUND, Z1_YARD, solidsNow, type Z0Spot } from './sim/lowglass/map';
import { Threat, H1, type Mode, type Senses } from './sim/lowglass/profiles';
import { token } from './sim/lowglass/events';
import { DEFS, Enemy } from './render/enemies';
import { GaugeModel } from './render/lowglass/gauge';
import type { Line, RoomId } from './sim/lowglass/rooms';
import * as R from './sim/lowglass/rounds';
import { COSTS, LETTER, SITE } from './sim/lowglass/jobs';
import { MORE_HINTS } from './sim/lowglass/hints';
import { WORK_ROOMS } from './sim/lowglass/works';
import { Works, GAUGE } from './lowglass_works';
import { annexZ1, type Look } from './render/lowglass/halls';
import { buildZ0, z0Look } from './render/lowglass/z0';
import { buildZ1, z1Look, VEYA } from './render/lowglass/z1';
import { sketchSvg, type SketchMark } from './ui/lowglass';

const STATE: Record<Mode, Enemy['state']> = { work: 'idle', investigate: 'investigate', alert: 'alert', chase: 'chase', windup: 'windup', strike: 'strike', recover: 'recover', hit: 'hit', search: 'search', return: 'return', down: 'dead' };
const within = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number, m = 0) => x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m;
/** Ticks the bars take to drop or lift. */
const BARS = 12;
export class Play {
  readonly z0 = z0Look(); readonly z1 = z1Look();
  private readonly above: ReturnType<typeof buildZ0>; private readonly spots = {} as Record<Z0Spot, Interactable>; private nextSync = 0;
  /** The rooms past the landing, and whoever walks between them. */
  readonly works: Works; private more: Look = {};
  constructor(private L: Lowglass) {
    this.works = new Works(L, this);
    const w = L.h.world; this.above = buildZ0(w.scene, this.z0, w.lights.add(-44.05, 2.35, 59.7, 0xffd9a0, 7, 12, 1.4, { on: false }));
    for (const [k, z] of Object.entries(Z0) as [Z0Spot, (typeof Z0)[Z0Spot]][]) { const it: Interactable = { id: 'lg_' + k, pos: new THREE.Vector3(z.at[0], 0, z.at[1]), radius: z.r, label: z.label, anim: 'interact', facing: z.face, hidden: true }; this.spots[k] = it; w.interactables.push(it); }
    L.outside.siding = { at: SIDING.at, yaw: SIDING.yaw };
    L.siding = { at: SIDING.at, near: SIDING.near, seams: [{ id: 'z0_knock', at: [-42.6, 1.6, 60.6], text: 'The bars hum back, one after another.', trace: KNOCK }], pipes: [] };
    // a sounding at the siding lights the next bar for as long as the seams show
    L.onSound = found => { if (found.some(q => q.id === 'z0_knock') && !this.archOpen) { this.z0.next = KNOCK[this.pu01.prefix]; this.nextUntil = L.h.tick() + 150; } };
    L.rooms.Z1 = { def: Z1, solids: s => solidsNow(Z1, this.now(s)), build: d => { Object.assign(this.z1, z1Look()); this.more = {}; this.syncZ1(L.h.s(), true); this.syncMore(L.h.s()); const v = buildZ1(d, this.z1), a = annexZ1(d, this.more); v.root.add(a.root); return { ...v, animate: (t, dt) => { v.animate?.(t, dt); a.animate?.(t, dt); } }; } };
  }
  /** What stands in Z1 for this save: settled things only. */
  private now(s: GameState) { return { grille: P.settled(s, 'Z1:H1') === 2, parcel: P.mechanism(s, 'PU02') === 2 }; }
  private pu01: Pu01 = { prefix: 0, done: false }; private pu02: Pu02 = pu02From(0); private nextUntil = 0; private hint: Record<string, number> = {}; private toldDay = -1; private tips = 0;
  /** The second hint shows the part as well as naming it: the next bar here, the next thing to touch on the landing. */
  private lit() { return (this.hint.PU01 ?? 0) >= 2 && !this.archOpen && !!onStep(this.L.h.s(), 'LG01', 3); }
  private pointAt(): readonly [number, number, number] | null { const c = this.pu02; if ((this.hint.PU02 ?? 0) < 2 || c.at === 3 || c.moving) return null; return c.at === 2 ? [-3.4, 1.75, 5.2] : reads(c) === BOX ? [-4.7, 1.75, 5.2] : [-9.55, 1.85, 5.2]; }
  // ───────────── the Gauge Hound and its grille ─────────────
  /** The one threat in the room, its body in the game's own list (so guns, spells and the reticle treat it like any other). */
  private foe: { h: Threat; e: Enemy; g: GaugeModel; spd: number; gone: number } | null = null;
  /** After a peaceful close it is only a sight behind the bars: no body, no senses. */
  private calm: { g: GaugeModel; x: number; dir: 1 | -1; wait: number } | null = null;
  private bars: { down: boolean; at: number; moving: boolean } = { down: false, at: 0, moving: false }; private noise: [number, number] | null = null; private step0 = 0;
  /** Something loud, in world metres: a shot, a run on its ground, a load moving. Heard on the next tick. */
  noiseAt(p: { x: number; z: number }) { if (this.L.inside) this.noise = this.works.foes.noise = this.L.stage.local(p); }
  target(e: Enemy) { const f = this.foe; return f && f.e === e ? { name: f.h.p.name, hp: f.h.hp / f.h.p.hp } : this.works.foes.target(e); }
  private wake() {
    const L = this.L, p = H1, h = new Threat(p, Z1_ROUND), g = new GaugeModel(), at = L.stage.point(h.x, h.z), e = new Enemy('hound', at, 'lg'); e.external = e.hull = true; e.defOverride = { ...DEFS.hound, hp: p.hp, speed: p.speed, sight: p.vision, reach: p.reach, dmg: p.damage, radius: p.radius, height: 0.85 };
    e.hp = p.hp; e.root = g.root; e.pos.copy(at); e.prevX = at.x; e.prevZ = at.z; g.root.position.copy(at); L.h.world.scene.add(g.root); L.h.enemies.list.push(e); this.foe = { h, e, g, spd: 0, gone: 0 };
    e.onDamage = (amount, _status, kind) => { h.hurt(amount, kind); e.hp = h.hp; };
  }
  /** Broken for good: no coin, no tally, no second one. */
  downed(e: Enemy) { if (this.works.foes.downed(e)) return; if (this.foe?.e !== e) return; const L = this.L; P.settle(L.h.s(), 'Z1:H1', 1); L.h.sound('clunk'); L.h.sound('clang'); L.h.say('lgHoundDown', 'The hound folds up, springs and all, and lies still. It will not be mended here.', 'combat', 3, 0); this.nextSync = 0; }
  staggered(e: unknown) { const f = this.foe; if (f && f.e === e) f.h.stagger(); else this.works.foes.staggered(e); }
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
  entered(pad: string) { this.nextSync = 0; if (this.L.room !== 'Z1') { this.works.entered(pad); return; } this.pu02 = pu02From(P.mechanism(this.L.h.s(), 'PU02') ?? 0); const how = P.settled(this.L.h.s(), 'Z1:H1'); this.bars = { down: how === 2, at: 0, moving: false }; this.noise = null; if (how === 0) this.wake(); else if (how === 2) this.settleCalm(Z1_ROUND[1][0]); }
  /** The room is coming down: nothing that moved in it stays. */
  left() { this.works.left(); const w = this.L.h.world; if (this.foe) { this.L.h.enemies.remove(this.foe.e); this.foe.g.dispose(); this.foe = null; } if (this.calm) { w.scene.remove(this.calm.g.root); this.calm.g.dispose(); this.calm = null; } }
  tick(inp: { jump: boolean; move: boolean; tap: boolean }) {
    const now = this.L.h.tick(); for (const a of this.L.ctl.take(now, a => this.live(a))) if (!this.works.act(a.target)) this.act(a); this.works.tick(inp);
    if (this.L.room === 'Z1') { this.barsTick(); this.load(now); this.hunt(); } if (this.lit()) this.z0.next = KNOCK[this.pu01.prefix]; else if (this.z0.next && now >= this.nextUntil) this.z0.next = 0; const t = now; if (t < this.nextSync) return; this.nextSync = t + 15; this.sync(); }
  /** Twice a second: what is out, what it is called, what it shows; and whether a step already done is waiting to be counted. */
  sync() {
    const L = this.L, s = L.h.s(), on = P.eligible(s), z = this.z0, fresh = on && S.quest('lg_lg01').available(s) && !s.quests.lg_lg01; z.show = on; z.arch = this.archOpen ? 1 : 0; this.pu01 = this.archOpen ? { prefix: 0, done: true } : { ...this.pu01, done: false }; z.pins = this.archOpen ? 3 : this.pu01.prefix; z.mark = fresh; z.fork = !hasFork(s) && !P.stepDay(s, 'LG01', 2);
    z.cupAt = [-0.12, -0.12, 0.0, -0.26][C.decision(s, 'mbx_m12')] ?? -0.12;
    for (const k of Object.keys(this.spots) as Z0Spot[]) this.spots[k].hidden = !on || (k === 'sill' && !P.stepDay(s, 'LG01', 0));
    const n = this.spots; n.arch.label = this.archOpen ? Z0.arch.label : 'Look at the shut freight arch'; n.shelf.label = onStep(s, 'LG01', 2) ? Z0.shelf.label : 'Look at the labelled shelf'; n.rope.label = onStep(s, 'LG01', 1) ? Z0.rope.label : 'Look at the spare well rope';
    if (fresh) { if (P.mark(s, 'told')) { G.log(s, 'Next door says there has been a knocking from your house since first light: once, three times, twice. Tin, by the sound of it.', 'info'); L.h.say('lgTold', 'Next door says your kitchen has been knocking since first light.', 'explore', 3, 0); } const day = G.day(s), b = L.h.player.pos; if (this.toldDay !== day && b.x < -22 && b.x > -35 && b.z < -3 && b.z > -15) { this.toldDay = day; L.h.say('lgKnocking', 'Tin on tin, by the front wall: once, then three times, then twice.', 'explore', 3, 0); } }
    const wax = S.quest('lg_ls07').available(s) && !s.quests.lg_ls07, out = P.choice(s, 'outlet') || 0; n.sill.label = wax ? 'Take the wax cylinder from the sill' : P.fact(s, 'echo') ? 'Play the wax cylinder' : Z0.sill.label; z.wax = wax || !!P.fact(s, 'echo'); if (onStep(s, 'LS07', 1) && !P.marked(s, 'wax_well')) n.rope.label = 'Hold the wax cylinder to the well post'; if (onStep(s, 'LS07', 2)) n.shelf.label = 'Leave the copy on the Spire shelf';
    n.cup.label = P.fact(s, 'morning') ? 'Look at the cup and the storm gauge' : Z0.cup.label; z.gauge = P.fact(s, 'morning') ? 1 : 0; z.engraved = !!P.fact(s, 'spare'); z.drip = out === 3 && !!P.paid(s, 'LG09');
    this.count(s); if (L.room === 'Z1') { this.syncZ1(s, false); this.syncMore(s); } else this.works.sync(this.works.here, s); const h = this.hinted(); this.works.point(h); 
  }
  /** The part the second hint of this room's machine points at. */
  private hinted() { const pu = this.works.puzzle(); return pu && (this.hint[pu] ?? 0) >= 2 ? this.works.next(pu) : null; }
  /** Look again at once, not at the next half second. */
  soon() { this.nextSync = 0; }
  /** Steps whose thing is already done (a machine settled before the job reached it) are counted as soon as the job asks. */
  private count(s: GameState) {
    let any = false; const take = (id: string, k: number, yes: boolean) => { if (yes && onStep(s, id, k) && P.step(s, id, k) === 'ok') any = true; }; const load = P.mechanism(s, 'PU02') ?? 0;
    take('LG01', 3, this.archOpen); take('LG02', 1, load >= 2); take('LG02', 2, load === 3); take('LS07', 1, !!P.marked(s, 'wax_well') && !!P.marked(s, 'wax_slab')); if (this.works.count(s)) any = true; if (any) this.moved();
    // the landing is safe once the second job is settled: whatever was still loose behind the bars is shut in for good
    if (P.fact(s, 'landingSafe') && !P.settled(s, 'Z1:H1')) { P.settle(s, 'Z1:H1', 2); if (this.L.room === 'Z1') { const f = this.foe, x = f ? f.h.x : Z1_ROUND[1][0]; if (f) { this.L.h.enemies.remove(f.e); f.g.dispose(); this.foe = null; } if (!this.bars.down) this.L.stage.setSolid(Z1_GRILLE, true); this.bars = { down: true, at: 0, moving: false }; this.z1.grille = this.z1.grilleLever = 1; this.settleCalm(Math.max(Z1_ROUND[0][0], Math.min(Z1_ROUND[1][0], x))); } }
  }
  /** The quest box follows the job in hand, unless you have pinned another that is still going. */
  private follow(s: GameState) { const on = Object.keys(s.quests).filter(id => s.quests[id].state === 'active'); if (on.some(id => S.flag(s, 'track:' + id))) return; const job = on.find(id => id.startsWith('lg_')); if (job) S.track(s, job); }
  /** A step was taken: the journal moves, the game is saved. */
  moved() { this.follow(this.L.h.s()); this.L.h.story(); this.follow(this.L.h.s()); this.L.h.save(); this.nextSync = 0; }
  private syncZ1(s: GameState, fresh: boolean) {
    const L = this.L, z = this.z1, h = (s.minutes % 1440) / 60, live = L.stage.live; if (fresh) { this.pu02 = pu02From(P.mechanism(s, 'PU02') ?? 0); z.grille = z.grilleLever = this.now(s).grille ? 1 : 0; }
    const lab = (id: string, t: string) => { const it = live?.its.find(i => i.id === id); if (it) it.label = t; }, c = this.pu02, down = c.at === 2 || c.moving?.to === 2;
    z.point = this.pointAt(); z.shoe = c.shoe; z.weight = reads(c); z.drop = c.at >= 2 || c.moving?.to === 2 ? 1 : 0; z.dock = c.at === 3 || c.moving?.to === 3 ? 1 : 0; z.lower = down || c.at === 3 ? 1 : 0; z.ret = c.moving?.to === 3 || c.at === 3 ? 1 : 0; z.stamp = c.at === 3 ? 1 : 0; z.gates = P.fact(s, 'landingSafe') ? 1 : 0; z.board = P.marked(s, 'rota') ? 1 : 0;
    z.veya = onStep(s, 'LG02', 3) ? 'stair' : h >= 6 && h < 18 ? 'line' : 'bunk'; const spot = { line: [6.3, -2.6], bunk: [9.0, -9.2], stair: [1.7, -8.9] }[z.veya], v = live?.its.find(i => i.id === 'lg_veya'); if (v) v.pos.copy(L.stage.point(spot[0], spot[1]));
    lab('lg_grille', P.settled(s, 'Z1:H1') === 2 ? 'Look at the red lever' : this.bars.down ? 'Lift the red grille' : 'Drop the red grille');
    for (const n of [1, 3, 4] as Shoe[]) lab('lg_shoe_' + n, c.at ? `Brass shoe marked ${n}` : c.shoe === n ? `Take the ${n} shoe off the carrier` : `Hang the ${n} shoe on the carrier (it would read ${reads({ shoe: n })})`);
    lab('lg_lower', c.at || c.moving ? 'Look at the lowering lever' : `Lower the parcel (the carrier reads ${reads(c)}, the box says ${BOX})`); lab('lg_return', c.at === 2 ? 'Send the parcel along to the dry bench' : 'Pull the return lever'); lab('lg_tag', c.at === 3 ? 'Read the stamped delivery tag' : 'Look at the stamp on the dry bench'); lab('lg_board', z.board ? 'Read the board under the board' : 'Read the dispatch board'); lab('lg_stair', onStep(s, 'LG02', 3) ? 'Speak to Veya at the stair' : 'Look up the stair');
    lab('lg_mark_a', P.marked(s, 'z1_old') ? 'Touch the old mark again' : 'Put your finger on the old mark'); lab('lg_mark_b', P.marked(s, 'z1_new') ? 'Touch the new mark again' : 'Put your finger on the new mark');
  }
  // ───────────── hands on things ─────────────
  /** Whether a queued command still makes sense on the tick it runs: its target is there, out, and in reach. */
  private live(a: Action) { const it = this.L.h.world.interactables.find(i => i.id === a.target), b = this.L.h.player.pos; return !!it && !it.hidden && inReach(it, b.x, b.z, this.L.h.world.colliders); }
  /** One verb for a machine, whoever asked. */
  private act(a: Action) {
    const L = this.L, s = L.h.s(), t = L.h.tick(), k = /^lg_knock_([123])$/.exec(a.target), shoe = /^lg_shoe_([134])$/.exec(a.target);
    if (k) {
      const bar = +k[1] as 1 | 2 | 3; this.z0.struck = bar; this.z0.struckAt = L.h.now(); L.h.sound('bar', bar); const r = knock(this.pu01, bar); this.pu01 = r.st; this.z0.pins = r.st.done ? 3 : r.st.prefix; if (this.z0.next) this.z0.next = r.st.done ? 0 : KNOCK[r.st.prefix];
      if (r.event === 'open') { P.setMechanism(s, 'PU01', 1); L.h.sound('chain'); L.h.sound('good'); L.h.say('lgKnock', 'Three pins stand up. The latch lifts by itself and the leaves of the arch roll apart. Somewhere the birds have gone quiet.', 'explore', 3, 0); this.nextSync = 0; }
      else L.h.say('lgKnock', r.event === 'pin' ? (r.st.prefix === 1 ? 'One pin stands up.' : 'Two pins up. One to go.') : r.event === 'again' ? 'The pins drop, and the small bar lifts the first again.' : r.event === 'drop' ? 'The pins drop. It answers only to its own count.' : 'It rings, and the arch stays as you left it: open.', 'explore', 2, 0); return;
    }
    if (shoe || a.target === 'lg_lower' || a.target === 'lg_return') {
      const o = cradle(this.pu02, shoe ? { do: 'shoe', n: +shoe[1] as Shoe } : { do: a.target === 'lg_lower' ? 'lower' : 'return' }, t, this.under()); const was = this.pu02; this.pu02 = o.st; if ('no' in o) { L.h.sound('dry'); L.h.say('lgCradle', NO[o.no], 'explore', 2, 0); this.nextSync = 0; return; }
      const hook = () => { this.noise = [-6, 2.5]; };
      if (o.event === 'on') { L.h.sound('clink'); L.h.say('lgCradle', `The carrier reads ${reads(o.st)}.${reads(o.st) === BOX ? ' The beam settles, square.' : ' The beam tips.'}`, 'explore', 2, 0); } if (o.event === 'off') { L.h.sound('clink'); L.h.say('lgCradle', 'The shoe goes back on the rack. The empty carrier reads 2.', 'explore', 2, 0); }
      if (o.event === 'tip') { L.h.sound('clunk'); hook(); this.z1.lower = 1; this.tips++; L.h.say('lgCradle', `The brake bites. The carrier reads ${reads(was)} and the box says ${BOX}: it swings, and stays up.${this.tips > 1 && !this.hint.PU02 ? ` (${L.h.key('map')} opens a sketch of the room, with a hint on it if you want one.)` : ''}`, 'explore', 2, 0); }
      if (o.event === 'lowering') { L.h.sound('chain'); hook(); L.h.say('lgCradle', 'It balances. The brake lets go and the parcel comes down, slowly.', 'explore', 2, 0); }
      if (o.event === 'docking') { L.h.sound('chain'); hook(); L.stage.setSolid(Z1_PARCEL, false); L.h.say('lgCradle', 'The parcel lifts a hand off its pallet and goes away along the rail.', 'explore', 2, 0); }
      this.store(); if (o.event !== 'tip') this.syncZ1(s, false); else this.nextSync = t + 12;
    }
  }
  /** Someone on the pallet: you, or the hound. */
  private under() { const me = this.L.stage.local(this.L.h.player.pos), f = this.foe; return within(Z1_PALLET, me[0], me[1], 0.3) || !!f && f.h.up && within(Z1_PALLET, f.h.x, f.h.z, 0.3); }
  private store() { const s = this.L.h.s(), m = pu02Mask(this.pu02); if (P.mechanism(s, 'PU02') !== m) P.setMechanism(s, 'PU02', m); }
  /** The parcel on its way. */
  private load(t: number) {
    const L = this.L, r = carry(this.pu02, t, this.under()); if (!r.event) return; this.pu02 = r.st; this.store(); this.nextSync = 0;
    if (r.event === 'held') { L.h.sound('clunk'); L.h.say('lgCradle', 'The brake catches and the parcel runs back up. Keep off the pallet while it comes down.', 'explore', 3, 0); return; }
    L.h.sound('clunk'); if (r.event === 'down') { L.stage.setSolid(Z1_PARCEL, true); L.h.say('lgCradle', 'It touches down inside the chalk circle, and the rope goes slack.', 'explore', 3, 0); } else { L.h.sound('good'); L.h.say('lgCradle', 'It comes to rest on the dry bench. The stamp rises beside it: DELIVERED.', 'explore', 3, 0); } L.h.save();
  }
  /** E on something that is not a door or a line. */
  use(id: string): boolean {
    const L = this.L, s = L.h.s(); if (!L.inside && !P.eligible(s)) return false; const say = (t: string, snd = 'ui') => { L.h.sound(snd); L.h.say('lgLook' + id, t, 'explore', 2, 0); return true; };
    if (/^lg_shoe_|^lg_lower$|^lg_return$/.test(id)) { L.ctl.request(L.h.tick(), 'you', 'use', id); return true; }
    if (id.startsWith('lg_knock_')) { if (this.archOpen || onStep(s, 'LG01', 3)) { L.ctl.request(L.h.tick(), 'you', 'use', id); return true; } this.z0.struck = +id.slice(-1) as 1 | 2 | 3; this.z0.struckAt = L.h.now(); return say('The bar rings and dies away. You would want to know what to ask it, and with what, before you go tapping on the mill.', 'dry'); }
    switch (id) {
      case 'lg_arch': if (this.archOpen) L.enter('Z1', 'south', 'You go down under the mill, into cold air and chalk…', 'siding'); else this.archPanel(); return true;
      case 'lg_cup': this.cup(); return true;
      case 'lg_sill': { if (this.side('LS07', 0, 'Your aunt\'s wrapping, and in it a wax cylinder with a paper band: THE WELL, THE NIGHT IT DID NOT RAIN. Two grooves run round it, close together.')) return true; if (P.fact(s, 'echo')) { this.forecast(); return true; } const first = P.mark(s, 'tally'); return say(first ? 'Under the sill, in four different hands: a tally. One stroke for every storm that never came. Your aunt\'s run is the longest, and she stopped counting the year she died.' : 'The tally: four hands, one stroke for every storm that never came.', first ? 'quest' : 'ui'); }
      case 'lg_rope': if (onStep(s, 'LS07', 1) && !P.marked(s, 'wax_well')) { this.wax('wax_well', 'You hold the cylinder to the post. The needle draws a low knock, and four tenths of a second after it, a lower one.'); return true; } if (onStep(s, 'LG01', 1)) { P.step(s, 'LG01', 1); L.h.sound('quest'); L.h.say('lgLook' + id, 'You hold the ruled edge of the slip against the hanging rope. They part by a quarter of an inch. The rope is plumb. It is the ground that has moved, and the slip that knew how much.', 'explore', 3, 0); this.moved(); return true; } return say(P.stepDay(s, 'LG01', 1) ? 'A quarter of an inch off plumb, still.' : LOOK.lg_rope);
      case 'lg_shelf': if (onStep(s, 'LS07', 2)) { P.step(s, 'LS07', 2); say('You leave the copy on the shelf with the card turned over. When you look back there is already a drawing on it: one wave, in two halves, and L. VOSS under it. I COULD TELL YOU WHICH ROOF, it says. I WON\'T TELL YOU WHO WAS UNDER IT.', 'quest'); this.moved(); return true; } if (onStep(s, 'LG01', 2)) { P.step(s, 'LG01', 2); L.h.sound('pickup'); L.h.say('lgLook' + id, `You sign the card and take the fork. ${L.h.key('forkBank')} takes it out and puts it away. It is only good for the siding. Under the last name somebody has written: mind the pack on the mill road.`, 'magic', 3, 0); this.moved(); return true; } return say(hasFork(s) ? 'An empty hook, and your name on the card.' : LOOK.lg_shelf);
      case 'lg_grille': this.lever(); return true;
      case 'lg_plate_h1': { if (!P.settled(s, 'Z1:H1')) return say('A brass plate: a shoe with four springs. You would want its twin quiet before you stand here with paper and chalk.'); const first = P.mark(s, 'H1'); return say(first ? 'You take a rubbing: a sprung shoe, and under it, GAUGE HOUND. SURVEYS LEVELS. NOT A TOY.' : 'You have this rubbing already.', first ? 'scribble' : 'ui'); }
      case 'lg_mark_a': case 'lg_mark_b': { if (onStep(s, 'LS07', 1) && !P.marked(s, 'wax_slab')) { this.wax('wax_slab', 'You hold the cylinder to the slab. A low knock, and four tenths of a second after it, a lower one. It is the same pair. Two sounds, one thing falling, heard at both ends.'); return true; } const a = id === 'lg_mark_a', first = P.mark(s, a ? 'z1_old' : 'z1_new'); this.nextSync = 0; if (first) L.h.story(); return say(a ? 'You lay a finger on the old white line. It is wet. When you take your hand away the damp has already closed over where it was, a hair lower.' : 'You lay a finger on the red line. It is dry, and new, and exactly as level as the old one is not.', first ? 'scribble' : 'ui'); }
      case 'lg_veya': case 'lg_pull': if (id === 'lg_pull' && this.more1(id)) return true; if (id === 'lg_pull') { L.h.sound('bell'); if (this.z1.veya === 'line') { L.h.say('lgPull', 'The bell rings. She looks round from her slab, six paces away.', 'explore', 1, 2); return true; } } this.talk(id === 'lg_pull'); return true;
      case 'lg_board': { const first = P.marked(s, 'rota') === 0; P.mark(s, 'rota'); this.nextSync = 0; const late = R.seen(s, 'EV3') ? ` In fresh chalk, with a date: THE LINE WAS TOO HIGH. ${P.choice(s, 'account') === 2 ? 'B. COIL.' : 'THE OFFICE.'}` : '', tally = R.seen(s, 'EV1') ? ` ${R.seen(s, 'EV1')} chalk stroke${R.seen(s, 'EV1') > 1 ? 's' : ''} for the steam in the Brake Hall.` : ''; if (late || tally) return say('Seven columns, and REST over the seventh.' + late + tally); return say(first ? 'Loads in, loads out, seven columns, and the seventh has no heading. The board turns on its pins. There is an older one under it, and there the seventh column has a heading: REST.' : 'Seven columns. The seventh says REST, and has been empty a long time.', first ? 'creak' : 'ui'); }
      case 'lg_tag': return say(this.pu02.at === 3 ? `DELIVERED. One quarter inch, Thursday, to this house. Under the tag, ${PROOF[policy(s) ?? ''] ?? 'a plain dated copy'}: the town's own hand, saying it never asked for it.` : LOOK.lg_tag);
      case 'lg_stair': if (onStep(s, 'LG02', 3)) { this.stair(); return true; } return say(P.fact(s, 'landingSafe') ? 'Three steps up to an iron hatch. Not today.' : LOOK.lg_stair);
    }
    if (this.more1(id)) return true; if (this.works.use(id)) return true;
    const text = LOOK[id]; return text ? say(text) : false;
  }
  // ───────────── panels ─────────────
  /** The clue in words and shapes, how far it has got, and a hint when you ask for one. */
  private hintWords(pu: string) { const n = this.hint[pu] ?? 0; return `<div class="doc" style="margin:8px 0">${n ? (HINTS[pu] ?? MORE_HINTS[pu]).slice(0, n).map(t => `<p style="margin:4px 0">${t}</p>`).join('') : '<p style="margin:4px 0;color:var(--muted)">Stuck? A hint costs nothing.</p>'}</div>`; }
  private hintButtons(pu: string) { const n = this.hint[pu] ?? 0; return `<p>${n < 3 ? `<button class="btn" data-hint="${pu}">${n ? 'Another hint' : 'Give me a hint'}</button> ` : ''}<button class="btn primary" data-close>Close</button></p>`; }
  private hintable(html: () => string) { return (root: HTMLElement) => { const draw = () => { root.innerHTML = html(); root.querySelector('[data-hint]')?.addEventListener('click', e => { const pu = (e.currentTarget as HTMLElement).dataset.hint!; this.hint[pu] = Math.min(3, (this.hint[pu] ?? 0) + 1); this.L.h.sound('ui'); draw(); }); }; draw(); }; }
  private archPanel() {
    const strokes = (n: number) => '▮'.repeat(n), html = () => `<h2>The freight arch</h2><p class="sub">North wall of the Old Mill. Its latch is held by three pins; ${['none is', 'one is', 'two are'][this.pu01.prefix]} up.</p><div class="doc"><p>Beside it hang three brass bars over slates with teeth cut in them:</p><p style="font-size:18px;letter-spacing:.12em">small ${strokes(1)} &nbsp; middle ${strokes(2)} &nbsp; large ${strokes(3)}</p>${P.stepDay(this.L.h.s(), 'LG01', 0) ? `<p>And on the slip from your kitchen:</p><p style="font-size:18px;letter-spacing:.12em">${strokes(1)} &nbsp; ${strokes(3)} &nbsp; ${strokes(2)}</p>` : ''}</div>${this.hintWords('PU01')}${this.hintButtons('PU01')}`;
    this.L.h.sound('ui'); this.L.h.modal('', this.hintable(html));
  }
  private cup() {
    { const L = this.L, s = L.h.s(); if (onStep(s, 'LG10', 3)) { this.morning(); return; } if (onStep(s, 'LG10', 2)) { L.h.sound('ui'); L.h.say('lgLooklg_cup', 'The cup is quiet. You find you are listening to it. Give it a night.', 'explore', 2, 0); return; } if (P.fact(s, 'morning')) { L.h.sound('clink'); L.h.say('lgLooklg_cup', `The gauge beside the cup stands at one drop.${P.fact(s, 'spare') ? ' Your name is scratched into the tin, not very straight.' : ''} ${P.choice(s, 'outlet') === 3 ? 'There is water in the cup. It came through the roof, like anybody\'s.' : 'The cup is dry, and it is only a cup.'}`, 'explore', 2, 0); return; } }
    const L = this.L, s = L.h.s(), q = S.quest('lg_lg01'); if (s.quests.lg_lg01 || !q.available(s)) { L.h.sound('ui'); L.h.say('lgLooklg_cup', P.fact(s, 'freightOpen') ? 'The cup still knocks, now and then. You know what it is asking.' : LOOK.lg_cup, 'explore', 2, 0); return; }
    L.h.sound('knocks'); L.h.modal(`<h2>${q.name}</h2><p class="sub">The wall table, by the front window</p><div class="doc"><p>The kitchen is dry. The cup is not still. It knocks on its saucer: once, then three times, then twice.</p><p style="font-size:18px;letter-spacing:.12em">▮ &nbsp; ▮▮▮ &nbsp; ▮▮</p><p>Pinned over it is a printed slip you have never seen before.</p><p><i>Delivered to this house: rain, one quarter inch, Thursday. Taken in good order. Carriage paid by Lowglass.</i></p><p>It is stamped with the heel of a shoe, and signed for in your name.</p></div><p><button class="btn primary" data-go>Find out who delivered it</button> <button class="btn" data-close>Later</button></p>`, (root, close) => root.querySelector('[data-go]')!.addEventListener('click', () => { S.startQuest(s, 'lg_lg01'); P.step(s, 'LG01', 0); L.h.sound('scribble'); close(); this.moved(); }));
  }
  /** LG10: the first ordinary morning. */
  private morning() {
    const L = this.L, s = L.h.s(), out = (P.choice(s, 'outlet') || 1) as 1 | 2 | 3, m11 = C.decision(s, 'mbx_m11'); L.h.sound('clink');
    L.h.modal(`<h2>The Sound of a Roof</h2><p class="sub">The wall table, by the front window. The first ordinary morning.</p><div class="doc"><p>The cup does not knock.</p><p>${{ 1: 'You wait for it. After a while you notice that you can hear the pump, and somebody\'s boots, and a cart. Down in the orchard they are planting in the wrong season, because it is the season they have.', 2: 'You wait for it. After a while you notice the time: ten to six, and nobody has rung for anybody. Ors Flint will be waking up in his own house, and lying there, wondering what is wrong.', 3: 'You wait for it. Then a drop comes through the roof, takes its time, and falls into the cup. You put your hand under the next one. It is cold, and it is only rain.' }[out]}</p><p>${m11 === 2 ? 'Somebody has left a small drum under the table, for want of a bell.' : 'On the shelf the old brass ticks to itself, faintly, like a cooling pan.'}</p><p>Beside the saucer there is a glass tube on a stand, with a card: STORM GAUGE. ONE DROP IS ONE DROP. It moves by one while you watch.</p><p><i>${{ 1: 'Six years for a pear.', 2: 'Four names and a wage beside each.', 3: 'The town will hear rain again.' }[out]}</i></p></div><p><button class="btn primary" data-go>Set the gauge beside the cup</button> <button class="btn" data-close>Not yet</button></p>`, (root, close) => root.querySelector('[data-go]')!.addEventListener('click', () => { if (P.step(s, 'LG10', 3) === 'ok') L.h.sound('good'); close(); this.moved(); }));
  }
  /** Veya, through the game's own conversation rules; from her bunk after hours, or by her desk bell. */
  private talk(byBell: boolean) {
    const L = this.L, s = L.h.s(); const line = byBell ? 'A voice from the bunks: "I heard you. I am up, I am up. What is it?"' : this.greeting(s); this.z1.talking = true;
    this.converse('veya', 'Veya Marr', 'Survey painter. She keeps the line, and the line does not keep still.', line, () => { this.z1.talking = false; });
  }
  /** Anybody's conversation, through the game's own rules for what can be said. */
  converse(npc: string, name: string, role: string, greeting: string, onClose: () => void) {
    const L = this.L, s = L.h.s(), esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); let line = greeting;
    const render = (root: HTMLElement, close: () => void) => {
      const ch = S.talkChoices(s, npc); root.innerHTML = `<h2>${name}</h2><p class="sub">${role}</p><div class="doc" style="font-size:15px">${esc(line)}</div>${ch.map(q => `<p><button class="btn${q.preview ? '' : ' primary'}" style="width:100%;text-align:left" data-story="${q.key}">${q.preview ? '? ' : '◆ '}${esc(q.label)}</button></p>`).join('')}<p><button class="btn" data-close>Leave</button></p>`;
      root.querySelectorAll('[data-story]').forEach(b => b.addEventListener('click', () => { const key = (b as HTMLElement).dataset.story!, pre = ch.find(q => q.key === key)?.preview; line = S.chooseTalk(s, key); L.h.sound(pre ? 'ui' : 'quest'); if (!pre) this.moved(); render(root, close); }));
    };
    L.h.modal('', render, onClose);
  }
  /** A permanent choice: everything read first, one press to pick, a second and different one to mean it. Closing chooses nothing. */
  twice(title: string, sub: string, opts: { v: number; name: string; text: string }[], done: (v: number) => void) {
    const L = this.L; let on: number | null = null, sure = 0; L.h.sound('ui');
    L.h.modal('', (root, close) => { const draw = () => { const o = opts.find(q => q.v === on); root.innerHTML = `<h2>${title}</h2><p class="sub">${sub}</p>${o ? `<div class="doc"><p><b>${o.name}</b></p><p>${o.text}</p><p>This is for good. Nothing later undoes it.</p></div><p><button class="btn primary" data-sure>Confirm: ${o.name}</button> <button class="btn" data-back>Go back</button></p>` : `${opts.map(q => `<div class="doc" style="margin:8px 0"><p>${q.text}</p><p><button class="btn" data-pick="${q.v}">${q.name}</button></p></div>`).join('')}<p><button class="btn" data-close>Decide later</button></p>`}`;
      root.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { on = +(b as HTMLElement).dataset.pick!; sure = L.h.now(); L.h.sound('ui'); draw(); })); root.querySelector('[data-back]')?.addEventListener('click', () => { on = null; L.h.sound('ui'); draw(); });
      root.querySelector('[data-sure]')?.addEventListener('click', () => { const v = on; if (v === null) return; on = null; close(); done(v); }); void sure; }; draw(); });
  }
  /** Begin a side story with the thing that starts it, and take its first step. False: there is nothing to begin here now. */
  side(id: string, n: number, text: string): boolean {
    const s = this.L.h.s(), q = S.quest('lg_' + id.toLowerCase()); if (!s.quests[q.id]) { if (n || !q.available(s)) return false; S.startQuest(s, q.id); } if (!onStep(s, id, n)) return false; P.step(s, id, n); this.L.h.sound('quest'); this.L.h.say('lgSide' + id, text, 'explore', 3, 0); this.moved(); return true;
  }
  private wax(mark: string, t: string) { const s = this.L.h.s(); P.mark(s, mark); this.L.h.sound('knocks'); this.L.h.say('lgWax', t, 'explore', 3, 0); if (P.marked(s, 'wax_well') && P.marked(s, 'wax_slab')) P.step(s, 'LS07', 1); this.moved(); }
  /** LS07's reward: which of the three things tomorrow brings below. */
  private forecast() { const s = this.L.h.s(), T = { EV1: 'steam along the back wall of the Brake Hall. Keep off the catwalk side for the length of three knocks', EV2: 'something falling in the Glass Orchard. Only a pear', EV3: 'a flag up in the Weather Loft, and something posted' }, d = G.day(s); this.L.h.sound('knocks'); this.L.h.say('lgWaxHome', `You play the cylinder. Two knocks. By the gap between them: today below, ${T[R.eventOn(d)]}. Tomorrow, ${T[R.eventOn(d + 1)]}.`, 'explore', 3, 0); }
  // ───────────── what comes out on the landing later ─────────────
  private syncMore(s: GameState) {
    const m = this.more, l = this.L.stage.live, z1 = l?.def.id === 'Z1' ? l : null, get = (k: string) => z1?.its.find(i => i.id === 'lg_' + k), show = (k: string, on: boolean) => { const i = get(k); if (i) i.hidden = !on; }, name = (k: string, t: string) => { const i = get(k); if (i) i.label = t; }, out = P.choice(s, 'outlet') || 0, avail = (j: string) => S.quest('lg_' + j).available(s) && !s.quests['lg_' + j], on = (j: string, n: number) => onStep(s, j, n);
    if (z1) [m.meX, m.meZ] = this.L.stage.local(this.L.h.player.pos); for (const n of ['ors', 'nessa', 'berrit'] as const) { m[n] = this.works.stand(n, 'Z1', s); m['talk:' + n] = this.speaking === n ? 1 : 0; show(n + '1', !!m[n]); }
    const st = (n: number) => !!P.stepDay(s, 'LS01', n); m.shoe = avail('ls01') || !!s.quests.lg_ls01 ? st(2) ? 2 : st(0) ? 0 : 1 : 0; m.mate = on('LS01', 1) ? 1 : 0; m.scale = st(2) ? 1 : 0; show('ls_shoe', m.shoe === 1); show('ls_mate', on('LS01', 1)); show('ls_scale', on('LS01', 2) || st(2)); name('ls_scale', st(2) ? 'Look at the scale' : 'Stand both shoes on the scale');
    const after = !!P.fact(s, 'morning'), c = R.card(s, 'LR01'); m.cards = after ? 1 : 0; show('cards', after); name('cards', c ? c.bits === 3 ? 'Stamp the finished card (6 crowns)' : 'Look at your card' : R.offered(s, 'LR01') ? 'Take today\'s route card' : 'Look at the card box'); m.letter = on('LG10', 1) ? 1 : 0; show('letterbox', !!P.paid(s, 'LG09')); show('rota', !!P.paid(s, 'LG09')); m.rota = P.paid(s, 'LG09') ? 1 : 0; m.archive = P.fact(s, 'spare') ? 1 : 0; show('archive', !!P.fact(s, 'spare') || !!P.marked(s, 'z1_wall')); name('archive', P.fact(s, 'spare') ? 'Read the three small letters' : 'Look at the hollow in the wall'); m.arch = out === 3 && P.paid(s, 'LG09') ? 1 : 0; show('site1', !!m.arch);
  }
  private speaking: string | null = null;
  /** E on one of them. */
  private more1(id: string): boolean {
    const L = this.L, s = L.h.s(), say = (t: string, snd = 'ui', prio: 1 | 2 | 3 = 2) => { L.h.sound(snd); L.h.say('lgLook' + id, t, 'explore', prio, 0); return true; }, out = P.choice(s, 'outlet') || 1;
    const who = /^lg_(ors|nessa|berrit)1$/.exec(id); if (who) { const n = who[1] as 'ors' | 'nessa' | 'berrit', p = { ors: ['Ors Flint', 'Shift caller, off shift. He is mending something small.'], nessa: ['Nessa Wren', 'Orchard keeper, with her back against the warm wall.'], berrit: ['Berrit Coil', 'He has set a bowl of water on the bottom step and is waiting for it to finish.'] }[n]; this.speaking = n; this.converse(n, p[0], p[1], this.works.greet(n), () => { this.speaking = null; this.nextSync = 0; }); this.nextSync = 0; return true; }
    switch (id) {
      case 'lg_ls_shoe': return this.side('LS01', 0, 'A brass shoe, no longer than your thumb. A child\'s, you would say. There is a number on the sole and a hook on the heel. It weighs far too much.');
      case 'lg_ls_mate': if (!onStep(s, 'LS01', 1)) return false; P.step(s, 'LS01', 1); say('Under the cradle, in the chalk: its mate. Somebody dropped it here, and somebody else did not dare to say so.', 'pickup', 3); this.moved(); return true;
      case 'lg_ls_scale': if (onStep(s, 'LS01', 2)) { P.step(s, 'LS01', 2); say('You stand one on each pan. The scale tips. You swap them, and it tips the same way: it is the scale that is false, by the weight of a slice of bread, and has been since before anybody here was born. The stamp comes down by itself: AUDIT.', 'clunk', 3); this.moved(); return true; } return say('Two small brass shoes on a scale that lies by the weight of a slice of bread. AUDIT, says the stamp.');
      case 'lg_rota': if (this.side('LS08', 0, 'The new rota, on the back of the old board: names, hours, wages. At the bottom, in another hand: WHO HAS THE OTHER KEY? The spare is on a nail beside it. Nobody\'s name is against it, so you take it.')) return true; return say(P.stepDay(s, 'LS08', 0) ? 'Names, hours, wages. WHO HAS THE OTHER KEY? Under it somebody has written yours.' : 'Names, hours, wages.');
      case 'lg_archive': if (!P.fact(s, 'spare')) return say('A hollow behind the chalk, at a child\'s height, with a little iron door. No handle on this side.'); L.h.sound('scribble'); L.h.modal(LETTERS); return true;
      case 'lg_site1': if (onStep(s, 'LG10', 0) && P.choice(s, 'outlet') === 3) { P.step(s, 'LG10', 0); say('Where the fast line ran there is an arch of new stone, wide enough for two people and a handcart. The rope hangs coiled on its hook with a tag: RETIRED. You can hear drops, somewhere up the way you came. It is only the weather.', 'quest', 3); this.moved(); return true; } return say('A plain stone arch. WALK, somebody has chalked on it, and somebody else has chalked under it: GLADLY.');
      case 'lg_letterbox': if (onStep(s, 'LG10', 1)) { P.step(s, 'LG10', 1); say(`${LETTER[policy(s) ?? ''].replace('She hands you', 'In the box:')} It is signed. It says where the weight went, in one line: ${COSTS[out as 1 | 2 | 3].words}`, 'scribble', 3); this.moved(); return true; } return say(P.stepDay(s, 'LG10', 1) ? 'Empty. It has a good clean rattle.' : 'Empty yet. They are still writing it.');
      case 'lg_cards': this.cards(); return true;
      case 'lg_pull': if (onStep(s, 'LS08', 3)) { L.h.sound('bell'); this.talk(true); return true; } return false;
    } return false;
  }
  /** LR01: the paid round. One card, two gauges, one stamp. */
  private cards() {
    const L = this.L, s = L.h.s(), c = R.card(s, 'LR01'), day = Math.max(1, G.day(s)), r = R.route(c?.day ?? day), line = (n: number, i: number) => `<li>${c && c.bits & (1 << i) ? '✓' : '○'} The relief gauge in ${GAUGE[n]}</li>`; L.h.sound('ui');
    L.h.modal(`<h2>The paid round</h2><p class="sub">Rounds walked: ${R.rounds(s, 'LR01')}</p><div class="doc"><p>${c ? `Your card, dated day ${c.day}.` : R.offered(s, 'LR01') ? `Today's card, day ${day}.` : 'Today\'s round is done and paid. There will be another card tomorrow.'}</p>${c || R.offered(s, 'LR01') ? `<ul style="list-style:none;padding:0">${r.map(line).join('')}</ul><p>Then stamp it here. SIGN WHEN YOU GET BACK, says Ors's hand at the bottom. THAT WAY I PAY FOR THE STAIRS AS WELL.</p>` : ''}</div><p>${c ? c.bits === 3 ? '<button class="btn primary" data-stamp>Stamp it (6 crowns)</button> ' : '<button class="btn" data-back>Hand the card back</button> ' : R.offered(s, 'LR01') ? '<button class="btn primary" data-take>Take the card</button> ' : ''}<button class="btn" data-close>Close</button></p>`, (root, close) => {
      root.querySelector('[data-take]')?.addEventListener('click', () => { R.accept(s, 'LR01'); L.h.sound('quest'); close(); this.moved(); }); root.querySelector('[data-back]')?.addEventListener('click', () => { R.cancel(s, 'LR01'); close(); this.moved(); });
      root.querySelector('[data-stamp]')?.addEventListener('click', () => { const p = R.settle(s, 'LR01'); if (typeof p === 'number') { L.h.sound('coin'); L.h.say('lgRound', `${p} crowns, stairs included. A dated line goes into the maintenance book.`, 'explore', 3, 0); } close(); this.moved(); });
    });
  }
  /** After the Cut the landing's fast line is retired. The arch, the well and every other way stay. */
  retired(l: Line): boolean { return l.id === 'z1' && P.choice(this.L.h.s(), 'outlet') === 3; }
  private greeting(s: GameState): string {
    const out = P.choice(s, 'outlet') || 0; if (onStep(s, 'LG10', 1)) return '"There is a letter," says Veya. "It has your name on it. That is new."'; if (onStep(s, 'LS08', 3)) return '"Well?" says Veya. "Where is it?"'; if (onStep(s, 'LS05', 1)) return 'She knows what you have been reading. She puts the brush down, which she does not do for people.';
    if (out) return out === 3 ? COSTS[3].after : '"The old line is dry," says Veya. "I went and put my hand on it. I may have to learn to paint something else."'; if (P.fact(s, 'restDay')) return '"You have seen it, then. The stroke." She does not turn round. "Everybody\'s mother did something."';
    if (P.fact(s, 'landingSafe')) return '"Two gates and no draught. I had forgotten this room could be quiet." She looks at the slab, not at you.'; const load = P.mechanism(s, 'PU02') ?? 0;
    if (onStep(s, 'LG02', 1)) return '"Five, on the box. The carrier is two before you hang a thing on it. I paint lines, I do not lift, but I can count."'; if (onStep(s, 'LG02', 2)) return load === 2 ? '"Down, and nobody under it. Now send it along to the dry bench: the other lever."' : '"Along the rail. The lever with the arrow that points that way."'; if (onStep(s, 'LG02', 0)) return traced(s) === 2 ? '"Well?"' : '"Both marks. The old one first."';
    return '"Mind the paint." She does not turn round. "Take your hand away. There. That wet mark is where your finger was."';
  }
  private stair() {
    const L = this.L, s = L.h.s(); this.z1.talking = true; L.h.modal(`<h2>At the stair</h2><p class="sub">Veya Marr, with her brush behind her ear</p><div class="doc"><p>"That box has hung there since my mother painted the first line. Everyone walked round it. You get used to walking round."</p><p>She counts four crowns out of a paint tin. "It was put by for whoever brought it down. Do not thank me, I only kept the tin."</p><p>Behind you something heavy lets go, twice. West, then east. "There. The gates were latched to the load. It was never locked. It was only never finished."</p></div><p><button class="btn primary" data-go>Take the crowns</button> <button class="btn" data-close>Not yet</button></p>`, (root, close) => root.querySelector('[data-go]')!.addEventListener('click', () => { if (P.step(s, 'LG02', 3) === 'ok') { L.h.sound('coin'); L.h.sound('chain'); } close(); this.moved(); }), () => { this.z1.talking = false; });
  }
  draw(t: number, dt: number) { this.above.animate(t, dt); if (this.foe) this.foe.g.animate(this.foe.h, this.foe.spd, t, dt); if (this.calm) this.pace(this.calm, t, dt); this.works.draw(t, dt); const l = this.L.stage.live; if (l) { const b = this.L.h.player.pos; if (this.L.room === 'Z1') [this.more.meX, this.more.meZ] = this.L.stage.local(b); this.z1.face = b.distanceTo(this.L.stage.point(VEYA[this.z1.veya].at[0], VEYA[this.z1.veya].at[1])) < 7 ? new THREE.Vector3(b.x, b.y + 1.6, b.z) : null; l.animate?.(t, dt); } }
  /** Behind the bars: along the rail, a pause at each end. */
  private pace(c: { g: GaugeModel; x: number; dir: 1 | -1; wait: number }, t: number, dt: number) { const [a, b] = [Z1_ROUND[0][0], Z1_ROUND[1][0]]; if (c.wait > 0) c.wait -= dt; else { c.x += c.dir * dt * 1.6; if (c.x > b || c.x < a) { c.x = Math.max(a, Math.min(b, c.x)); c.dir = c.dir === 1 ? -1 : 1; c.wait = 2.2; } } const q = this.L.stage.point(c.x, Z1_ROUND[0][1]); c.g.root.position.copy(q); c.g.animate({ yaw: c.dir === 1 ? -Math.PI / 2 : Math.PI / 2, mode: 'work', t: 0 }, c.wait > 0 ? 0 : 1.6, t, dt); }
  // ───────────── the sketch ─────────────
  marks(): SketchMark[] {
    const L = this.L, l = L.stage.live!, s = L.h.s(), b = L.h.player, [x, z] = L.stage.local(b.pos), safe = l.def.pads.find(p => p.id === L.visit()?.safe.pad), out: SketchMark[] = [];
    if (safe) out.push({ x: safe.at[0], z: safe.at[1], label: '', shape: 'safe' });
    for (const d of l.def.doors) { const open = !d.open || d.open(s), W = l.def.size[0] / 2 - 3; out.push({ x: d.at[0], z: d.at[1], shape: open ? 'door' : 'shut', label: `${DOOR[d.id] ?? d.label}${open ? '' : ' (shut)'}`, dy: d.at[1] < 1.6 - l.def.size[1] / 2 + 0.6 ? 2.2 : d.at[1] < 0 ? -1 : d.at[1] > 6 ? 2 : -1.1, dx: Math.abs(d.at[0]) > W ? -Math.sign(d.at[0]) * -0.6 : 0, anchor: d.at[0] < -W ? 'start' : d.at[0] > W ? 'end' : 'middle' }); }
    for (const m of [...(WORKS[l.def.id] ?? []), ...this.loose(s)]) out.push({ x: m.at[0], z: m.at[1], shape: 'work', label: m.label, dy: m.dy ?? -1 });
    out.push({ x, z, label: '', shape: 'you', yaw: b.yaw }); return out;
  }
  /** Side stories that could be started in this room now. */
  private loose(s: GameState): Mark1[] { const r = this.L.room, T: [RoomId, string, [number, number]][] = [['Z1', 'ls01', [6.85, 3]], ['Z1', 'ls08', [0, -0.6]], ['Z2', 'ls02', [-15.4, 8.4]], ['Z3', 'ls03', [15.4, -7]], ['Z4', 'ls04', [15.2, -10.4]], ['Z5', 'ls05', [14, -10.4]], ['Z6', 'ls06', [2.4, 9]]]; return T.filter(([z, j]) => z === r && !s.quests['lg_' + j] && S.quest('lg_' + j).available(s)).map(([, , at]) => ({ at, label: 'Something odd', dy: 1.9 })); }
  sketch() {
    const L = this.L, l = L.stage.live!; const svg = sketchSvg(l.def.size, [...l.boxes.keys()].filter(b => Math.abs((b.minX + b.maxX) / 2) < l.def.size[0] / 2 && Math.abs((b.minZ + b.maxZ) / 2) < l.def.size[1] / 2), this.marks(), l.def.refuge);
    const pu = l.def.id === 'Z1' ? this.pu02.at !== 3 ? 'PU02' : null : this.works.puzzle(); L.h.modal('', this.hintable(() => `<h2>${l.def.name}</h2><p class="sub">A sketch of this room. Blue arrow: you. Dashed ring: where you will stand if you load. Green floor: nothing hostile comes here.</p>${pu ? this.hintWords(pu) : ''}${svg}${pu ? this.hintButtons(pu) : '<p><button class="btn primary" data-close>Close</button></p>'}`));
  }
}
const NO: Record<Pu02No, string> = { moving: 'It is moving. Let it.', under: 'Not with somebody standing in the chalk circle.', empty: 'The carrier is empty: it reads 2, and the box says 5. The brake will not let go of a load it cannot balance.', hanging: 'The lever swings free. There is nothing on the pallet to send.', down: 'The parcel is down. The other lever sends it along.', docked: 'The parcel is on the dry bench, and there it stays.' };
const DOOR: Record<string, string> = { lg_z1_arch: 'Freight arch: out', lg_z1_west: 'West grate', lg_z1_east: 'Seed gate', lg_z1_hatch: 'Hatch', lg_z2_east: 'Landing', lg_z2_west: 'Stair to the loft', lg_z3_west: 'Landing', lg_z3_upper: 'Dry footpath', lg_z3_north: 'Wind stair', lg_z4_sw: 'Brake Hall', lg_z4_se: 'Orchard', lg_z4_north: 'Wage Vault', lg_z5_south: 'Loft', lg_z5_west: 'Hanging Row', lg_z6_south: 'Vault', lg_z6_hatch: 'Landing', lg_z6_north: 'Governor', lg_z6_ladder: 'Ladder out', lg_z7_south: 'Hanging Row' };
type Mark1 = { at: [number, number]; label: string; dy?: number };
const WORKS: Partial<Record<RoomId, Mark1[]>> = { Z1: [{ at: [-6, 2.5], label: 'The cradle' }, { at: [-6.5, -3.25], label: 'Red grille', dy: -1 }, { at: [2.6, 5.8], label: 'Dry bench', dy: 2 }, { at: [3.85, -4.4], label: 'Survey marks' }, { at: [0, 0], label: 'Dispatch board' }],
  Z2: [{ at: [7, -4.4], label: 'East pawl' }, { at: [-8, -4.4], label: 'West pawl' }, { at: [-12, -6.5], label: 'Windlass' }, { at: [19.4, -6.2], label: 'Ors\'s bench' }, { at: [13.5, 10.5], label: 'Cage' }, { at: [-13.5, 10.5], label: 'Cage' }, { at: [0, 9.3], label: 'Service lane' }, { at: [-19.6, -7], label: 'Heel', dy: 1.8 }],
  Z3: [{ at: [-6.4, 3.9], label: 'Race console', dy: 2 }, { at: [-6.4, -1], label: 'Plank' }, { at: [13, -7], label: 'Root tray' }, { at: [-10.5, 11.5], label: 'Seed bench', dy: 2 }, { at: [12.7, 9.2], label: 'Nursery' }, { at: [15, 0.6], label: 'Wet lip', dy: 1.8 }],
  Z4: [{ at: [0, 8.5], label: 'Horizon bar' }, { at: [0, 0], label: 'Great vane' }, { at: [-0.4, -10.4], label: 'Berrit\'s table' }, { at: [5, 3.4], label: 'Hand vane' }, { at: [12, -10.4], label: 'Rear bench' }, { at: [-13.4, 8], label: 'High dock' }],
  Z5: [{ at: [-0.8, 4.4], label: 'Wage wheel', dy: 1.9 }, { at: [0, 0.6], label: 'Pay desk' }, { at: [-12.1, -4], label: 'West release' }, { at: [12.1, -4], label: 'East release' }, { at: [0, -14], label: 'Tebb\'s plate', dy: 2 }, { at: [17.2, 8.6], label: 'Archive stool' }],
  Z6: [{ at: [0, 11.4], label: 'Jack', dy: 2 }, { at: [-5, 8.8], label: 'Home plaques', dy: 2 }, { at: [-12, 4.6], label: 'Dock: bell' }, { at: [0, 4.6], label: 'Dock: shoe' }, { at: [12, 4.6], label: 'Dock: reeds' }, { at: [-14, -9.5], label: 'Cold bed' }, { at: [14, -9.5], label: 'Warm bed' }, { at: [0, -7], label: 'Safe post' }, { at: [-18, 11.4], label: 'Practice hammer', dy: 2 }],
  Z7: [{ at: [0, 0], label: 'The hub' }, { at: [-9.3, 4.7], label: '1 West brake' }, { at: [0, -9.6], label: '2 North brake' }, { at: [9.3, 4.7], label: '3 East brake' }, { at: [0, 12.5], label: 'Choice desk', dy: 2 }, { at: [-4.6, 12.4], label: 'Chain' }, { at: [6.4, 12.4], label: 'Reduction gear' }, { at: [-13.4, 12.5], label: 'West slot' }, { at: [13.4, 12.5], label: 'East slot' }] };
/** LS08: three small letters in the side archive. */
const LETTERS = /* @__PURE__ */ (() => `<h2>Three small letters</h2><p class="sub">The side archive, at a child's height in the landing's east wall</p>
<div class="doc" style="margin:8px 0"><p><i>In your aunt's hand, never sent.</i></p><p>To whoever is down there. I have a dry kitchen and I think it is yours. I do not know how to give it back. I have started counting instead. Y.</p></div>
<div class="doc" style="margin:8px 0"><p><i>In a careful hand, nineteen years old.</i></p><p>To the survey office. The scale is wrong. I have signed, because I was told that the signing was a separate matter. Could somebody come and look. B. Coil.</p></div>
<div class="doc" style="margin:8px 0"><p><i>Scratched on the back of a wage slip.</i></p><p>To the one with the other key. If you have it, then I did not need it, and we are both in luck. Tebb.</p></div><p><button class="btn primary" data-close>Close</button></p>`)();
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

