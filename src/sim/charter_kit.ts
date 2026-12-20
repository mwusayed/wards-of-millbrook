// The Charter of the Living: the toolkit every expansion quest shares (N02 design, split out in N04). Objective events,
// stages built from them, and the conversation helpers. Pure simulation.
import type { Stage, TalkOpt } from './story';
import type { GameState } from './state';
import * as C from './charter';

export interface Objective { id: string; q: string; st: number; holds: (s: GameState) => boolean; line?: (s: GameState) => string }
const OBJECTIVES: Objective[] = [];
/** Add a quest's objectives to the registry that settle() walks. Ids must be unique. */
export function objectives(list: Objective[]) {
  for (const o of list) { if (OBJECTIVES.some(x => x.id === o.id)) throw new Error('duplicate objective ' + o.id); OBJECTIVES.push(o); }
}
export const objectiveIds = () => OBJECTIVES.map(o => o.id);
/** Record the objective events that now hold for the stage each expansion quest is on. Idempotent. */
export function settle(s: GameState) {
  for (const o of OBJECTIVES) {
    const p = s.quests[o.q];
    if (p?.state === 'active' && p.stage === o.st && !C.done(s, o.id) && o.holds(s)) C.complete(s, o.id, o.line?.(s));
  }
}
const allDone = (q: string, st: number) => (s: GameState) => OBJECTIVES.filter(o => o.q === q && o.st === st).every(o => C.done(s, o.id));
const decided = (q: string) => (s: GameState) => C.decision(s, q) > 0;
/** A stage whose completion is its objective events (or, for a decision stage, its commitment). */
export function stage(q: string, st: number, def: Omit<Stage, 'done' | 'enter'>, decision = false): Stage {
  return { ...def, done: decision ? decided(q) : allDone(q, st), enter: settle, ...(decision ? { decision: true as const } : {}) };
}

// ───────────── conversation helpers ─────────────
export const has = (id: string) => (s: GameState) => C.evidence(s, id) > 0;
export const duty = (npc: string) => (s: GameState) => C.onDuty(s, npc);
/** In any of the person's public windows (main and MORE_HOURS). */
export const dutyAny = (npc: string) => (s: GameState) => C.onDutyAny(s, npc);
export const both = (...f: ((s: GameState) => boolean)[]) => (s: GameState) => f.every(g => g(s));
export const not = (f: (s: GameState) => boolean) => (s: GameState) => !f(s);
export const qDone = (s: GameState, id: string) => s.quests[id]?.state === 'done';
export const at = (s: GameState, q: string, st: number) => s.quests[q]?.state === 'active' && s.quests[q].stage === st;
/** The same conversation with whoever keeps the Counting House book now (Tolan, or Lira or Brannic: C.clerk). */
export function atCounter(opt: Omit<TalkOpt, 'npc'>): TalkOpt[] {
  return (['tolan', 'lira', 'brannic'] as const).map(npc => ({
    ...opt, npc, cond: (s: GameState) => C.clerk(s) === npc && C.onDuty(s, npc) && (!opt.cond || opt.cond(s)),
  }));
}
export const clerkName = (s: GameState) => C.CLERK_NAME[C.clerk(s)];
export const counterText = (s: GameState) => C.tolanHere(s) ? 'Tolan (Counting House counter, 07:00–19:00)' : `${clerkName(s)}, who keeps the Counting House book now (${C.hoursText(C.clerk(s))})`;
export const final = (label: string) => `${label} (final)`;
export const NOTHING_YET = ' Nothing is written yet.';
/** A choice that changes nothing and says when to come back (every decision scene offers one). */
export const later = (npc: string, label: string, reply: string, cond?: (s: GameState) => boolean): TalkOpt => ({ npc, label, preview: true, reply, cond });
