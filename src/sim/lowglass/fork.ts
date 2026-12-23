// The Weight of Rain, D01: the rain fork. A second bank of six techniques on its own key; the five spells and the revolver keep
// theirs. Pure rules: what you know, what a technique costs, what the reticle is on, when a cast lands. Every try is checked
// again at the moment it lands, and a refused one costs nothing.
import type { GameState } from '../state';
import * as G from '../state';
import { TECH_SPECS, type TechSpec } from './data';
import { fact, paid, spec, stepDay } from './progress';
import type { Box2 } from './rooms';
import type { P3 } from './travel';
export type TechId = 'MX01' | 'MX02' | 'MX03' | 'MX04' | 'MX05' | 'MX06';
export const TECHS: readonly TechId[] = ['MX01', 'MX02', 'MX03', 'MX04', 'MX05', 'MX06'];
export const tech = (id: TechId): TechSpec => TECH_SPECS.find(t => t.id === id)!;
export const RECOVER = 9;           // ticks before anything else can be cast
export const SOUND = { range: 12, mastery: 3, cone: 65, show: 150 } as const;
export const HAUL = { range: 10, aim: 6 } as const;

// ───────────── what you may use ─────────────
/** Learned for good: the job that teaches it is settled. */
export const known = (s: GameState, id: TechId): boolean => !!paid(s, tech(id).unlock);
/** The borrowed fork: from the moment you collect it until the first job is settled. */
export const loaned = (s: GameState): boolean => s.quests.lg_lg01?.state === 'active' && !!stepDay(s, 'LG01', 2) && !paid(s, 'LG01');
export const hasFork = (s: GameState): boolean => loaned(s) || TECHS.some(t => known(s, t));
export interface Place { siding: boolean }

// ───────────── price and refusal ─────────────
/** Mana after your spellcraft discount; the loop from LS02 makes Haul cheaper. */
export const techCost = (s: GameState, id: TechId): number => G.manaFor(s, id === 'MX02' && fact(s, 'loop') ? 8 : tech(id).mana);
export const soundRange = (s: GameState): number => SOUND.range + (fact(s, 'tare') ? SOUND.mastery : 0);
export type Why = 'owned' | 'target' | 'blocked' | 'occupied' | 'far' | 'line' | 'mana' | 'body' | 'cooldown';
/** The first thing wrong, in one fixed order: yours, a target, the way to it, mana, body, cooldown. Null: it may land. */
export function refuse(s: GameState, id: TechId, at: { owned: boolean; target: boolean; line: Why | null; ready: number }): Why | null {
  if (!at.owned) return 'owned'; if (!at.target) return 'target'; if (at.line) return at.line;
  if (s.mana < techCost(s, id)) return 'mana'; if (s.needs.calories <= 0) return 'body'; return at.ready > 0 ? 'cooldown' : null;
}

export class Fork {
  open = false; tech: TechId = 'MX01';
  private kept: { slot: string; holstered: boolean } | null = null;
  private cast: { id: TechId; at: number } | null = null;
  private ready = new Map<TechId, number>(); private breath = 0;
  /** Take the fork out (remembering what was in hand) or put it away (giving that back). */
  toggle(hand: { slot: string; holstered: boolean }): { slot: string; holstered: boolean } | null {
    this.cancel(); if (!this.open) { this.open = true; this.kept = hand; return null; }
    this.open = false; const k = this.kept ?? hand; this.kept = null; return k;
  }
  /** Why this technique cannot be chosen, in words, or null. */
  why(s: GameState, id: TechId, at: Place): string | null {
    if (known(s, id)) return null;
    if (loaned(s) && id === 'MX01') return at.siding ? null : 'The borrowed fork is only good for the mill siding. Lira was clear about that.';
    return `${tech(id).name} is not yours yet. It comes with "${spec(tech(id).unlock)!.title}".`;
  }
  /** Choose by number (1 to 6). False, and no change, when it is not yours. */
  pick(s: GameState, n: number, at: Place): boolean { const id = TECHS[n - 1]; if (!id || this.why(s, id, at)) return false; if (id !== this.tech) this.cancel(); this.tech = id; return true; }
  // ───────────── a cast in hand ─────────────
  get casting(): TechId | null { return this.cast?.id ?? null; }
  begin(id: TechId, tick: number): boolean { if (this.cast) return false; this.cast = { id, at: tick + tech(id).startup }; return true; }
  /** True on the one tick the cast lands. */
  due(tick: number): boolean { if (!this.cast || tick < this.cast.at) return false; this.cast = null; return true; }
  /** 0 to 1 through the start-up. */
  progress(tick: number): number { return this.cast ? Math.max(0, Math.min(1, 1 - (this.cast.at - tick) / tech(this.cast.id).startup)) : 0; }
  cancel() { this.cast = null; }
  /** It landed: its own cooldown, and a breath before anything else, both from this tick. */
  settled(id: TechId, tick: number) { this.ready.set(id, tick + tech(id).cooldown); this.breath = tick + RECOVER; }
  readyIn(id: TechId, tick: number): number { return Math.max(0, (this.ready.get(id) ?? 0) - tick, this.breath - tick); }
  /** Pay for one cast. A lesson only when it told you something new, moved something, or something hostile was near. */
  pay(s: GameState, id: TechId, useful: boolean) { G.spendCast(s, techCost(s, id), tech(id).kcal, useful ? 3 : 0); }
  /** A load, a fall, a new game: nothing in hand, nothing cooling. */
  reset() { this.cast = null; this.ready.clear(); this.breath = 0; this.open = false; this.kept = null; this.tech = 'MX01'; }
}

// ───────────── what the reticle is on ─────────────
/** `eye` is where the reticle looks from (behind you in third person); reach and line of sight are measured from the hand. */
export interface Aim { eye: P3; dir: P3; hand?: P3 }
/** Something Sounding can show. `pipe` names the one pipe it is joined to; `trace` is a count to read out (a knock pattern). */
export interface Seam { id: string; at: P3; text: string; pipe?: string; trace?: readonly number[] }
export interface Pipe { id: string; mouth: P3 }
/** A ring over one end of a fixed line. */
export interface Ring { id: string; at: P3; line: string; end: 'a' | 'b' }
/** Whether nothing solid stands between two points. Boxes stand on the floor. */
export function rayClear(solids: readonly Box2[], a: P3, b: P3): boolean {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  for (const s of solids) {
    let t0 = 0, t1 = 1, out = false;
    for (const [o, v, lo, hi] of [[a[0], d[0], s.minX, s.maxX], [a[1], d[1], 0, s.h], [a[2], d[2], s.minZ, s.maxZ]] as const) {
      if (Math.abs(v) < 1e-9) { if (o <= lo || o >= hi) { out = true; break; } continue; }
      const p = (lo - o) / v, q = (hi - o) / v; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 >= t1) { out = true; break; }
    }
    if (!out) return false;
  }
  return true;
}
const dist = (a: P3, b: P3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** In the cone, measured flat: how high you hold the fork does not matter. */
const inCone = (aim: Aim, h: P3, p: P3, deg: number) => { const dx = p[0] - h[0], dz = p[2] - h[2], l = Math.hypot(dx, dz), f = Math.hypot(aim.dir[0], aim.dir[2]); return l < 1e-6 || f < 1e-6 || (dx * aim.dir[0] + dz * aim.dir[2]) / (l * f) >= Math.cos(deg / 2 * Math.PI / 180) - 1e-9; };
/** What a sounding reaches, nearest first. A wall stops it; a pipe whose mouth it reaches carries it to what that pipe joins. */
export function sounding(aim: Aim, seams: readonly Seam[], pipes: readonly Pipe[], solids: readonly Box2[], range: number): Seam[] {
  const h = aim.hand ?? aim.eye, reach = (p: P3) => dist(h, p) <= range + 1e-9 && inCone(aim, h, p, SOUND.cone) && rayClear(solids, h, p);
  const open = new Set(pipes.filter(p => reach(p.mouth)).map(p => p.id));
  return seams.filter(q => reach(q.at) || (q.pipe !== undefined && open.has(q.pipe) && dist(h, q.at) <= range + 1e-9)).sort((a, b) => dist(h, a.at) - dist(h, b.at) || (a.id < b.id ? -1 : 1));
}
/** The nearest ring under the reticle, and whether the way to it is clear. */
export function pickRing(aim: Aim, rings: readonly Ring[], solids: readonly Box2[]): { ring: Ring; clear: boolean } | null {
  const h = aim.hand ?? aim.eye, l = Math.hypot(...aim.dir), on = rings.filter(r => { const d = dist(aim.eye, r.at); if (dist(h, r.at) > HAUL.range + 1e-9 || d < 1e-6) return false; return ((r.at[0] - aim.eye[0]) * aim.dir[0] + (r.at[1] - aim.eye[1]) * aim.dir[1] + (r.at[2] - aim.eye[2]) * aim.dir[2]) / (d * l) >= Math.cos(HAUL.aim * Math.PI / 180); });
  const r = on.sort((a, b) => dist(h, a.at) - dist(h, b.at) || (a.id < b.id ? -1 : 1))[0]; return r ? { ring: r, clear: rayClear(solids, h, r.at) } : null;
}
