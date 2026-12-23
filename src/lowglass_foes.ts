// The Weight of Rain, F02 and F03 in the running game: the bodies of the works' machines. Rules are in sim/lowglass (profiles, crew,
// boss), shapes in render/lowglass/crew.ts; this puts them in the game's own list of enemies, so a shot, a spell, a cane and the
// reticle treat them like any other, and sends what they do to you down the game's one path for a blow.
import * as THREE from 'three';
import type { Lowglass } from './lowglass';
import { DEFS, Enemy } from './render/enemies';
import { GaugeModel } from './render/lowglass/gauge';
import { makeOx, makeDiver, makeKite, makeTender, makeClerk, makeKeeper, makeGovernor, type Machine } from './render/lowglass/crew';
import { Threat, H1, type Deed, type Mode, type Senses } from './sim/lowglass/profiles';
import { Ox, Diver, Kite, Tender, Clerk, Slots } from './sim/lowglass/crew';
import { Keeper, Governor, H8, GOV, type GovDeed } from './sim/lowglass/boss';
import { pushed, type Mark } from './sim/lowglass/weather';
import { token } from './sim/lowglass/events';
import * as P from './sim/lowglass/progress';
import { nameHits } from './sim/recap';
import type { Box2 } from './sim/lowglass/rooms';
import { BODY_R } from './sim/lowglass/rooms';
export type Kind = 'hound' | 'ox' | 'diver' | 'kite' | 'tender' | 'clerk' | 'keeper';
export const STATE: Record<Mode, Enemy['state']> = { work: 'idle', investigate: 'investigate', alert: 'alert', chase: 'chase', windup: 'windup', strike: 'strike', recover: 'recover', hit: 'hit', search: 'search', return: 'return', down: 'dead' };
const INFO: Record<Kind, { src: string; tall: number; light: boolean; alert: string; tell: string; broke: string }> = {
  hound: { src: 'gauge_hound', tall: 0.85, light: true, alert: 'A red flag snaps up on the brass thing. It has you.', tell: 'It sinks on its springs. Step aside.', broke: 'The hound folds up, springs and all, and lies still.' },
  ox: { src: 'brake_ox', tall: 1.5, light: false, alert: 'The ox lifts its head. The shoe behind it stops scraping.', tell: 'It lowers its beam. It will come straight. Step off its line.', broke: 'The ox goes down on its knees, and the flywheel runs on for a while without it.' },
  diver: { src: 'pear_diver', tall: 1.0, light: true, alert: 'One ring on the water. That was not a pear.', tell: 'A second ring. Get back from the edge.', broke: 'The float cracks like a cup, and the water goes out of it.' },
  kite: { src: 'weather_kite', tall: 1.7, light: true, alert: 'The spoked eye turns, and stops on you.', tell: 'It draws a line to where you stand. Do not be there.', broke: 'The sail folds, and does not open again.' },
  tender: { src: 'rope_tender', tall: 1.85, light: true, alert: 'The empty oilskin straightens. It has a rope in its hands.', tell: 'A dotted line on the floor. The rope will follow it.', broke: 'The strings go slack and the oilskin is only an oilskin.' },
  clerk: { src: 'condensate_clerk', tall: 1.7, light: true, alert: 'The porcelain face turns. Steam begins to gather under it.', tell: 'It breathes in. Get out from in front of it.', broke: 'The mask cracks across, and the vent under it sighs and is quiet.' },
  keeper: { src: 'rest_keeper', tall: 2.4, light: false, alert: 'Behind the red line something heavy stands up. It is wearing the payroll.', tell: 'It winds back. Watch the floor.', broke: 'The gears lock. It stands where it stopped, and the paper settles round it.' },
};
export interface Foe { key: string; kind: Kind; h: Threat; e: Enemy; m: Machine; /** out of the fight, only its model left */ still: boolean; spd: number; gone: number; keep: boolean }
export class Foes {
  readonly list: Foe[] = []; readonly slots = new Slots(); gov: { g: Governor; e: Enemy; m: Machine; on: boolean; safe: number; booked: number } | null = null; private kindNow: string | null = null; noise: [number, number] | null = null;
  constructor(private L: Lowglass, private on: { broke(f: Foe): void; stop(f: Foe, at: [number, number]): void; call(f: Foe): void; section(done: number): void; gov(cue: NonNullable<GovDeed['cue']>): void; hit(): void }) {
    nameHits('brake_ox', 'charge from a brake ox', 'charges from a brake ox'); nameHits('pear_diver', 'bite from a pear diver', 'bites from a pear diver'); nameHits('weather_kite', 'bolt from a weather kite', 'bolts from a weather kite'); nameHits('rope_tender', 'rope from a rope tender', 'ropes from a rope tender');
    nameHits('condensate_clerk', 'scald from a condensate clerk', 'scalds from a condensate clerk'); nameHits('rest_keeper', 'blow from the Rest Keeper', 'blows from the Rest Keeper'); nameHits('governor', 'blow from the Governor', 'blows from the Governor'); nameHits('works_steam', 'burst of steam', 'bursts of steam');
  }
  find(key: string) { return this.list.find(f => f.key === key) ?? null; }
  of<T extends Threat>(key: string) { return (this.find(key)?.h ?? null) as T | null; }
  /** Put one to work, unless it has been settled in this save. `keep` false: a helper that is not written down. */
  add(key: string, kind: Kind, h: Threat, keep = true): Foe {
    const L = this.L, i = INFO[kind], at = L.stage.point(h.x, h.z), e = new Enemy('hound', at, 'lg'), m: Machine = kind === 'hound' ? hound(h) : kind === 'ox' ? makeOx(h as Ox) : kind === 'diver' ? makeDiver(h as Diver) : kind === 'kite' ? makeKite(h as Kite) : kind === 'tender' ? makeTender(h) : kind === 'clerk' ? makeClerk(h as Clerk) : makeKeeper(h as Keeper);
    this.body(e, m, at, { hp: h.p.hp, speed: h.p.speed, sight: h.p.vision, reach: h.p.reach, dmg: h.p.damage, radius: h.p.radius, height: i.tall }); const f: Foe = { key, kind, h, e, m, still: false, spd: 0, gone: 0, keep }; this.list.push(f);
    e.onDamage = (amount, _st, kind) => { h.hurt(amount, this.kindNow ?? kind); e.hp = h.hp; }; return f;
  }
  private body(e: Enemy, m: Machine, at: THREE.Vector3, d: { hp: number; speed: number; sight: number; reach: number; dmg: number; radius: number; height: number }) { e.external = e.hull = true; e.defOverride = { ...DEFS.hound, ...d }; e.hp = d.hp; e.root = m.root; e.pos.copy(at); e.prevX = at.x; e.prevZ = at.z; m.root.position.copy(at); this.L.h.world.scene.add(m.root); this.L.h.enemies.list.push(e); }
  /** Settled long ago without a fight: it stands at its rest and is only a machine. */
  rest(key: string, kind: Kind, h: Threat, box: Box2 | null) { const L = this.L, m: Machine = kind === 'ox' ? makeOx(h as Ox) : kind === 'keeper' ? makeKeeper(h as Keeper) : kind === 'kite' ? makeKite(h as Kite) : kind === 'tender' ? makeTender(h) : kind === 'clerk' ? makeClerk(h as Clerk) : hound(h), at = L.stage.point(h.x, h.z), e = new Enemy('hound', at, 'lg'); m.root.position.copy(at); L.h.world.scene.add(m.root); this.list.push({ key, kind, h, e, m, still: true, spd: 0, gone: 0, keep: false }); if (box) L.stage.setSolid(box, true); }
  /** Out of the fight for good, by its own works: no body, no senses, no coin. The machine stays where it stopped. */
  settle(key: string, how: 1 | 2 = 2) { const f = this.find(key); P.settle(this.L.h.s(), key, how); if (!f || f.still || !f.h.up && how === 1) return; f.still = true; this.L.h.enemies.remove(f.e); this.L.h.world.scene.add(f.m.root); this.slots.free(f.e.id); if (f.h.up) f.h.mode = 'work'; }
  /** Gone from the room (a helper sent away). */
  drop(key: string) { const i = this.list.findIndex(f => f.key === key); if (i < 0) return; const f = this.list[i]; this.list.splice(i, 1); this.L.h.enemies.remove(f.e); this.L.h.world.scene.remove(f.m.root); this.slots.free(f.e.id); f.m.dispose(); }
  clear() { for (const f of [...this.list]) this.drop(f.key); this.dropGov(); this.slots.clear(); this.noise = null; }
  /** Any of them after you now. */
  get hunting() { return this.list.some(f => !f.still && f.h.up && !['work', 'investigate', 'return'].includes(f.h.mode) && (f.kind !== 'keeper' || (f.h as Keeper).awake)) || !!this.gov?.g.running && this.gov.safe < 30; }
  target(e: Enemy) { const f = this.list.find(q => q.e === e); if (f) return { name: f.h.p.name, hp: f.h.hp / f.h.p.hp }; const g = this.gov; return g && g.e === e ? { name: `${H8.name}, section ${Math.min(3, g.g.done + 1)} of 3`, hp: g.g.hp / GOV.hp } : null; }
  staggered(e: unknown) { this.list.find(q => q.e === e)?.h.stagger(); }
  /** The game has seen one of them reach nothing. */
  downed(e: Enemy): boolean { const f = this.list.find(q => q.e === e); if (!f) return !!this.gov && this.gov.e === e; const L = this.L; if (f.keep) P.settle(L.h.s(), f.key, 1); L.h.sound('clunk'); L.h.sound('clang'); L.h.say('lgDown' + f.key, INFO[f.kind].broke, 'combat', 3, 0); this.slots.free(f.e.id); this.on.broke(f); return true; }
  /** Bodies a cast could touch, in room metres. */
  marks(inWater: (x: number, z: number) => boolean): (Mark & { foe: Foe })[] { return this.list.filter(f => !f.still && f.h.up).map(f => ({ id: f.e.id, at: [f.h.x, f.kind === 'diver' && (f.h as Diver).under ? 0.35 : INFO[f.kind].tall * 0.55, f.h.z], r: f.h.p.radius, light: INFO[f.kind].light && !f.h.p.heavy, wet: f.kind === 'diver' ? (f.h as Diver).wet : inWater(f.h.x, f.h.z), foe: f })); }
  /** Hurt by one of the chapter's own techniques. */
  strike(f: Foe, amount: number, kind: string) { this.kindNow = kind; this.L.h.enemies.damage(f.e, amount, this.L.h.now(), undefined, 'spark'); this.kindNow = null; }
  strikeGov(amount: number) { if (this.gov?.on) this.L.h.enemies.damage(this.gov.e, amount, this.L.h.now(), undefined, 'spark'); }
  // ───────────── every tick ─────────────
  tick() {
    const L = this.L, b = L.h.player, l = L.stage.live; if (!l) return; const me = L.stage.local(b.pos), def = l.def, now = L.h.tick(), solids = [...l.boxes.keys()], safe = def.refuge.some(r => me[0] > r.minX && me[0] < r.maxX && me[1] > r.minZ && me[1] < r.maxZ);
    const alive = L.h.s().hp > 0 && !L.ctl.owner, crew = this.list.filter(f => !f.still && f.h.up && f.kind !== 'keeper').map(f => ({ id: f.e.id, x: f.h.x, z: f.h.z, hp: f.h.hp, max: f.h.p.hp })); const noise = this.noise; this.noise = null;
    for (const f of [...this.list]) {
      if (f.still) continue; if (!f.h.up) { if (f.kind === 'keeper') continue; if (++f.gone > 240) this.drop(f.key); else if (f.gone > 180) f.m.root.position.y = -(f.gone - 180) * 0.012; continue; }
      const w: Senses = { me: [me[0], b.pos.y, me[1]], alive, room: def, solids, safe, inside: !safe, noise, may: (k, i, sp) => this.slots.ask(f.e.id, k, now, i, sp), crew: crew.filter(c => c.id !== f.e.id) /* it mends others, never itself */ }, x0 = f.h.x, z0 = f.h.z, o = f.h.step(w), q = L.stage.point(f.h.x, f.h.z);
      f.spd = Math.hypot(f.h.x - x0, f.h.z - z0) * 30; f.e.pos.set(q.x, 0, q.z); f.e.yaw = f.h.yaw; f.e.hp = f.h.hp; f.e.state = STATE[f.h.mode]; f.e.slowUntil = f.h.slow > 0 ? L.h.now() + 0.1 : 0; this.does(f, o, q);
    }
    const g = this.gov; if (g) { g.safe = safe ? g.safe + 1 : 0; if (g.on) {
      const G = g.g, impact = G.mode === 'windup' ? H8.windup - G.t : G.mode === 'strike' ? GOV.strike - G.t + GOV.window + H8.windup : G.mode === 'recover' ? Math.max(0, GOV.window - G.t) + H8.windup : GOV.calm - G.t + H8.windup; if (G.running && impact >= 0) this.slots.book(g.e.id, now, impact, G.shape === 'bolt' ? 16 : 0); else this.slots.free(g.e.id);
      const was = G.done, o = G.step({ me: [me[0], b.pos.y, me[1]], alive, safe, solids: solids.filter(x => !(x.minX === -1.6 && x.maxX === 1.6)) }); g.e.hp = G.hp; if (G.done !== was) this.on.section(G.done); this.governs(o); if (G.mode === 'quiet') this.stopGov(); } }
  }
  private does(f: Foe, o: Deed, q: THREE.Vector3) {
    const L = this.L, i = INFO[f.kind], p = f.h.p, id = f.key.replace(':', '');
    if (o.cue === 'alert') { L.h.sound('snap'); L.h.say('lgSeen' + id, i.alert, 'combat', 3, 6); } if (o.cue === 'hear') L.h.say('lgHear' + id, 'Something in here has heard that.', 'combat', 2, 6);
    if (o.cue === 'crouch') { L.h.sound(f.kind === 'clerk' ? 'fire' : f.kind === 'diver' ? 'splash' : 'chain'); L.h.say('lgTell' + id, i.tell, 'combat', 2, 8); } if (o.cue === 'channel') { L.h.sound('rope'); L.h.say('lgMend', 'A thread of steam runs from the clerk to the other machine. It is mending it.', 'combat', 3, 6); }
    if (o.cue === 'mantle') { L.h.sound('scribble'); L.h.say('lgMantle', 'The paper folds off its shoulders. Under it, two clutches; both can be got at now.', 'combat', 3, 0); } if (o.cue === 'leap') L.h.sound(f.kind === 'kite' ? 'shot' : f.kind === 'tender' ? 'rope' : 'spring'); if (o.cue === 'land') L.h.sound('clunk'); if (o.cue === 'dive') L.h.sound('splash');
    if (o.blow?.hits) { const had = L.h.s().hp, from: [number, number] = [o.blow.from[0] + (q.x - f.h.x), o.blow.from[1] + (q.z - f.h.z)]; L.strike({ token: token(L.ctl.generation, f.key, o.blow.seq, 'blow', 'player'), amount: o.blow.amount ?? p.damage, from, kind: o.blow.area ? 'area' : 'melee', light: i.light && !o.blow.heavy }, i.src, f.e.pos); const took = L.h.s().hp < had; if (took) this.on.hit();
      if (o.pull && took && !L.holds) { const b = L.h.player, me = L.stage.local(b.pos), l = L.stage.live!, d = Math.hypot(o.pull.to[0] - me[0], o.pull.to[1] - me[1]), to = pushed(l.def, [...l.boxes.keys()], me, [o.pull.to[0] - me[0], o.pull.to[1] - me[1]], Math.min(o.pull.far, Math.max(0, d - 1)), BODY_R), w = L.stage.point(to[0], to[1]); b.pos.x = w.x; b.pos.z = w.z; } }
    if (o.bolt) { const a = L.stage.point(o.bolt.from[0], o.bolt.from[2]).setY(o.bolt.from[1]), t = L.stage.point(o.bolt.to[0], o.bolt.to[2]).setY(o.bolt.to[1]), dir = t.sub(a).normalize(); L.h.enemies.fireProjectile(a.addScaledVector(dir, 0.6), dir, 'enemy', 'bolt', p.damage, i.src); }
    if (o.heal) { const a = this.list.find(x => x.e.id === o.heal!.id); if (a?.h.up) { a.h.hp = Math.min(a.h.p.hp, a.h.hp + o.heal.amount); a.e.hp = a.h.hp; } } if (o.call) this.on.call(f); if (o.stop) this.on.stop(f, o.stop);
  }
  // ───────────── the Governor ─────────────
  setGov(mask: number) { const L = this.L, g = new Governor(mask), m = makeGovernor(g), at = L.stage.point(0, 0), e = new Enemy('hound', at, 'lg'); m.root.position.copy(at); L.h.world.scene.add(m.root); this.gov = { g, e, m, on: false, safe: 0, booked: 0 }; }
  startGov(): boolean { const v = this.gov; if (!v || !v.g.start()) return false; const at = this.L.stage.point(0, 0); this.body(v.e, v.m, at, { hp: GOV.hp, speed: 0, sight: H8.vision, reach: H8.reach, dmg: H8.damage, radius: 2.35, height: 3.4 }); v.e.hp = v.g.hp; v.e.state = 'chase'; v.e.onDamage = amount => { const was = v.g.done; v.g.hurt(amount); v.e.hp = Math.max(1, v.g.hp); if (v.g.done !== was) this.on.section(v.g.done); }; v.on = true; v.safe = 0; return true; }
  stopGov() { const v = this.gov; if (!v?.on) return; v.on = false; this.L.h.enemies.remove(v.e); this.L.h.world.scene.add(v.m.root); this.slots.free(v.e.id); }
  private dropGov() { const v = this.gov; if (!v) return; if (v.on) this.L.h.enemies.remove(v.e); this.L.h.world.scene.remove(v.m.root); v.m.dispose(); this.gov = null; }
  private governs(o: GovDeed) {
    const L = this.L, v = this.gov!; if (o.cue) this.on.gov(o.cue); const at = L.stage.point(0, 0);
    if (o.blow?.hits) { const had = L.h.s().hp; L.strike({ token: token(L.ctl.generation, 'H8', o.blow.seq, 'blow', 'player'), amount: H8.damage, from: [at.x, at.z], kind: 'area', light: false }, 'governor', at); if (L.h.s().hp < had) this.on.hit(); }
    if (o.bolt) { const d = Math.hypot(...o.bolt.to) || 1, a = L.stage.point(o.bolt.to[0] / d * 2.7, o.bolt.to[1] / d * 2.7).setY(1.3), t = L.stage.point(o.bolt.to[0], o.bolt.to[1]).setY(1.05), dir = t.sub(a).normalize(); L.h.enemies.fireProjectile(a, dir, 'enemy', 'bolt', H8.damage, 'governor'); } void v;
  }
  draw(t: number, dt: number) { for (const f of this.list) f.m.animate(f.still ? 0 : f.spd, t, dt); this.gov?.m.animate(0, t, dt); }
}
const hound = (h: Threat): Machine => { const g = new GaugeModel(); return { root: g.root, animate: (spd, t, dt) => g.animate(h, spd, t, dt), dispose: () => g.dispose() }; };
export const newHound = (round: [number, number][]) => new Threat(H1, round);
