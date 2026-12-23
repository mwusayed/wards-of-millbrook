// The Weight of Rain, B01: the chapter's progression adapter. Pure simulation: no DOM, no renderer, no bot.
//
// Save shape: unchanged. Everything lives in s.story.flags as numbers under 'lg:' and in s.quests['lg_…'], as the Charter does
// with 'mbx:'. The save key and schema version stay as they are; an old save has none of these keys and reads as 0.
//   lg:step:<job>:<n>      the day step n (from 0) of a job was accepted
//   lg:fact:<name>         the day a job's lasting result became true
//   lg:paid:<job>          the day a job's grant was applied (fact, crowns and receipt are one transaction)
//   lg:mechanism:<PUxx>    a mechanism's settled state: a small enum or a legal bit mask
//   lg:account|margin|outlet  a permanent choice (1…)
//   lg:foe:<room>:<Hx>     how a threat was settled: 1 broken, 2 shut in
//   lg:mark:<name>         the day something was first found or read
//   lg:m12seen             only when a finished Charter carries no date: the day it was first seen here
// Days are stored as max(1, day), so day 0 still reads as set. Every number is checked when it is read: anything not finite,
// not whole or out of range reads as null ("cannot be trusted"), never as a guess.
import type { GameState } from '../state';
import * as G from '../state';
import * as C from '../charter';
import { LOWGLASS } from './switch';
import { QUEST_SPECS, type QuestSpec } from './data';

const read = (s: GameState, k: string): number | null => {
  const v: unknown = s.story.flags['lg:' + k];
  return v === undefined ? 0 : typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e7 ? v : null;
};
const put = (s: GameState, k: string, v: number) => { s.story.flags['lg:' + k] = v; };
const stamp = (s: GameState) => Math.max(1, G.day(s));
export const spec = (id: string): QuestSpec | undefined => QUEST_SPECS.find(q => q.id === id);

// ───────────── the gate ─────────────
const finale = (s: GameState) => s.quests.mbx_m12?.state === 'done' ? s.quests.mbx_m12 : null;
/** The chapter may begin: the switch is on, the Charter's last evening is over, free play is open, and it is a later day. */
export function eligible(s: GameState): boolean {
  if (!LOWGLASS.enabled || !C.open(s)) return false;
  const q = finale(s); if (!q) return false;
  const since = q.doneDay >= 1 ? q.doneDay : read(s, 'm12seen');
  return !!since && G.day(s) > since;
}
/** Bookkeeping: a finished Charter without a date is dated the first time it is seen, and waits one dawn from then. */
export function observe(s: GameState) {
  if (!LOWGLASS.enabled || !C.open(s)) return;
  const q = finale(s); if (q && !(q.doneDay >= 1) && !read(s, 'm12seen')) put(s, 'm12seen', stamp(s));
}

// ───────────── the table ─────────────
/** Faults in a job table: an empty job, a repeated or unknown id, a bad price. Checked by a test and before the first visit. */
export function validateSpecs(list: readonly QuestSpec[]): string[] {
  const out: string[] = [], ids = new Set<string>(), facts = new Set<string>();
  for (const q of list) {
    if (ids.has(q.id)) out.push(`duplicate id ${q.id}`); ids.add(q.id);
    if (q.key !== 'lg_' + q.id.toLowerCase()) out.push(`${q.id}: wrong key ${q.key}`);
    if (!(Number.isInteger(q.steps) && q.steps > 0)) out.push(`${q.id}: no steps`);
    if (!(Number.isInteger(q.crowns) && q.crowns >= 0)) out.push(`${q.id}: bad crowns`);
    if (q.fact) { if (facts.has(q.fact)) out.push(`${q.id}: repeated fact ${q.fact}`); facts.add(q.fact); } else if (!q.repeatable) out.push(`${q.id}: no fact`);
  }
  for (const q of list) for (const r of q.requires) if (r !== 'M12' && !ids.has(r)) out.push(`${q.id}: requires unknown ${r}`);
  return out;
}

// ───────────── choices and mechanisms ─────────────
const CHOICES = { account: 2, margin: 2, outlet: 3 } as const;
export type ChoiceId = keyof typeof CHOICES;
/** A permanent choice: 0 not made, 1… made, null when the stored number cannot be one. */
export function choice(s: GameState, id: ChoiceId): number | null { const v = read(s, id); return v !== null && v <= CHOICES[id] ? v : null; }
/** Make a permanent choice, once. False, and nothing written, when it is made already or its moment has not come. */
export function choose(s: GameState, id: ChoiceId, v: number): boolean {
  if (!eligible(s) || choice(s, id) !== 0 || !(Number.isInteger(v) && v >= 1 && v <= CHOICES[id])) return false;
  if (id === 'outlet' && (!paid(s, 'LG08') || mechanism(s, 'PU09') !== 7)) return false; put(s, id, v); return true;
}
/** Legal settled states. PU02: 1 the 3 shoe is on, 2 lowered, 3 docked. PU07: bit 1 is the stair support and comes first.
 *  PU09 is the governor's completed prefix. The rest are solved or not until their own unit gives them more. */
const LEGAL: Record<string, readonly number[]> = {
  PU01: [0, 1], PU02: [0, 1, 2, 3], PU03: [0, 1, 2, 3], PU04: [0, 1], PU05: [0, 1], PU06: [0, 1], PU07: [0, 1, 3, 5, 7, 15], PU08: [0, 1, 2, 3], PU09: [0, 1, 3, 7], PU10: [0, 1], PU11: [0, 1], PU12: [0, 1],
  /** the Rest Keeper's release wheels: 1 west, 2 east */ H7: [0, 1, 2, 3],
};
export function mechanism(s: GameState, id: string): number | null { const v = read(s, 'mechanism:' + id); return v !== null && LEGAL[id]?.includes(v) ? v : null; }
export function setMechanism(s: GameState, id: string, v: number) {
  if (!LEGAL[id]?.includes(v)) throw new Error(`lowglass: ${id} cannot settle at ${v}`);
  put(s, 'mechanism:' + id, v);
}

// ───────────── steps, facts and the one grant ─────────────
export const fact = (s: GameState, name: string): number => read(s, 'fact:' + name) ?? 0;
export const paid = (s: GameState, id: string): number => read(s, 'paid:' + id) ?? 0;
/** Something found once and kept (a seam sounded, a mark read): true the first time only. */
export function mark(s: GameState, id: string): boolean { const k = 'mark:' + id; if (read(s, k)) return false; put(s, k, stamp(s)); return true; }
export const marked = (s: GameState, id: string): number => read(s, 'mark:' + id) ?? 0;
export const stepDay = (s: GameState, id: string, n: number): number => read(s, `step:${id}:${n}`) ?? 0;
const metBy = (s: GameState, r: string) => r === 'M12' ? !!finale(s) : !!fact(s, spec(r)?.fact ?? '');
/** The first requirement of a job that is not met yet, or null. */
export const missing = (s: GameState, id: string): string | null => spec(id)?.requires.find(r => !metBy(s, r)) ?? null;
export type StepResult = 'ok' | 'already' | 'closed' | 'unknown job' | 'unknown step' | 'not active' | 'out of order' | `needs ${string}`;
/** Accept one step of the active job: in order, on its own stage, once. */
export function step(s: GameState, id: string, n: number): StepResult {
  if (!eligible(s)) return 'closed';
  const q = spec(id); if (!q) return 'unknown job';
  if (!(Number.isInteger(n) && n >= 0 && n < q.steps)) return 'unknown step';
  const need = missing(s, id); if (need) return `needs ${need}`;
  if (stepDay(s, id, n)) return 'already';
  const p = s.quests[q.key]; if (p?.state !== 'active') return 'not active';
  if (p.stage !== n) return 'out of order';
  put(s, `step:${id}:${n}`, stamp(s)); return 'ok';
}
export type GrantResult = { ok: true; crowns: number } | { ok: false; why: 'closed' | 'unknown job' | 'already paid' | 'recovery' | 'steps' | `needs ${string}` };
/** Finish a job: work out the whole change, check it, then apply it once. A refusal writes nothing. */
export function grant(s: GameState, id: string): GrantResult {
  if (!eligible(s)) return { ok: false, why: 'closed' };
  const q = spec(id); if (!q) return { ok: false, why: 'unknown job' };
  if (paid(s, id)) return { ok: false, why: 'already paid' };
  if (audit(s).length) return { ok: false, why: 'recovery' };
  for (let i = 0; i < q.steps; i++) if (!stepDay(s, id, i)) return { ok: false, why: 'steps' };
  const need = missing(s, id); if (need) return { ok: false, why: `needs ${need}` };
  const patch: Record<string, number> = { ['lg:paid:' + id]: stamp(s) }; if (q.fact) patch['lg:fact:' + q.fact] = stamp(s);
  Object.assign(s.story.flags, patch); if (q.crowns) C.fee(s, q.crowns);
  return { ok: true, crowns: q.crowns };
}
/** Contradictions in a saved chapter. While there are any, nothing more is paid; the save itself is never rewritten. */
export function audit(s: GameState): string[] {
  const out: string[] = [];
  for (const id of Object.keys(CHOICES) as ChoiceId[]) if (choice(s, id) === null) out.push(`the ${id} on record is not one of the choices`);
  for (const id of Object.keys(LEGAL)) if (mechanism(s, id) === null) out.push(`${id} is in no known state`);
  for (const q of QUEST_SPECS) {
    if (q.repeatable) continue;
    const p = read(s, 'paid:' + q.id), f = q.fact ? read(s, 'fact:' + q.fact) : 1;
    if (p === null || f === null) out.push(`${q.id} has an unreadable receipt`);
    else if (!p !== !f && q.fact) out.push(`${q.id} is ${p ? 'paid without its result' : 'recorded without its receipt'}`);
    else if (p) { const r = q.requires.find(x => !metBy(s, x)); if (r) out.push(`${q.id} is paid before ${r}`); }
  }
  if (choice(s, 'outlet') && !paid(s, 'LG08')) out.push('an outlet is on record before the pressure was made safe');
  return out;
}

// ───────────── what is settled about a threat ─────────────
/** 0 it is at its work, 1 broken, 2 shut in and left to it. Once settled either way it never comes out again. */
export type Settled = 0 | 1 | 2;
export function settled(s: GameState, id: string): Settled { const v = read(s, 'foe:' + id); return v === 1 || v === 2 ? v : 0; }
export function settle(s: GameState, id: string, how: 1 | 2) { if (!settled(s, id)) put(s, 'foe:' + id, how); }

// ───────────── a visit inside the works (extra.lowglass) ─────────────
export interface VisitV1 { v: 1; safe: { room: string; pad: string }; outside: [number, number]; yaw: number }
export type Visit = { kind: 'none' } | { kind: 'visit'; visit: VisitV1 } | { kind: 'unknown'; raw: unknown } | { kind: 'bad'; why: string };
const ROOMS = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7'];
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Read a saved visit. `pads` says which arrival pads are built. A newer version is handed back untouched, so saving again keeps
 *  it; anything else that cannot be used is reported and the player stays outside, where the save's own position already is. */
export function decodeVisit(raw: unknown, pads: (room: string, pad: string) => boolean): Visit {
  if (raw === undefined || raw === null) return { kind: 'none' };
  if (typeof raw !== 'object') return { kind: 'bad', why: 'shape' };
  const o = raw as any; if (!Number.isInteger(o.v) || o.v < 1) return { kind: 'bad', why: 'version' };
  if (o.v > 1) return { kind: 'unknown', raw };
  if (!ROOMS.includes(o.safe?.room)) return { kind: 'bad', why: 'room' };
  if (typeof o.safe.pad !== 'string' || !pads(o.safe.room, o.safe.pad)) return { kind: 'bad', why: 'pad' };
  const [x, z] = Array.isArray(o.outside) ? o.outside : [];
  if (!finite(x) || !finite(z) || x < -360 || x > 340 || z < -180 || z > 460) return { kind: 'bad', why: 'outside' };
  if (!finite(o.yaw)) return { kind: 'bad', why: 'yaw' };
  return { kind: 'visit', visit: { v: 1, safe: { room: o.safe.room, pad: o.safe.pad }, outside: [x, z], yaw: o.yaw } };
}
