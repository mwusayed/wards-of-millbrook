// The Weight of Rain, I03: what there is to do on an ordinary day. Two paid rounds (LR01 and LR02), one card each at a time, one
// payment each a day at most; and three small events that come round by the calendar and are used up when seen. The game's own
// days, never the device clock. Pure: everything is a checked whole number under 'lg:' in the save.
import type { GameState } from '../state';
import * as G from '../state';
import * as C from '../charter';
import * as P from './progress';
export type RoundId = 'LR01' | 'LR02';
const read = (s: GameState, k: string): number => { const v: unknown = s.story.flags['lg:' + k]; return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e7 ? v : 0; };
const put = (s: GameState, k: string, v: number) => { s.story.flags['lg:' + k] = v; };
/** Which bits have to be set before a card can be stamped: two gauges, or two stops and three pulses. */
export const FULL: Record<RoundId, number> = { LR01: 3, LR02: 31 };
/** The two gauges of a card, by the day it was taken: even days the Brake Hall and the orchard, odd days the loft and the row. */
export const route = (day: number): readonly [number, number] => day % 2 === 0 ? [2, 3] : [4, 6];
export const card = (s: GameState, id: RoundId): { day: number; bits: number } | null => { const day = read(s, `round:${id}:day`); return day ? { day, bits: read(s, `round:${id}:bits`) & FULL[id] } : null; };
export const rounds = (s: GameState, id: RoundId): number => read(s, `round:${id}:count`);
/** A card may be taken: the chapter is over, there is none in hand, and none was paid today. */
export const offered = (s: GameState, id: RoundId): boolean => P.eligible(s) && !!P.fact(s, 'morning') && !card(s, id) && read(s, `round:${id}:paid`) < Math.max(1, G.day(s));
export function accept(s: GameState, id: RoundId): boolean { if (!offered(s, id)) return false; put(s, `round:${id}:day`, Math.max(1, G.day(s))); put(s, `round:${id}:bits`, 0); return true; }
/** Hand it back unpaid. Nothing is lost but the work. */
export function cancel(s: GameState, id: RoundId) { put(s, `round:${id}:day`, 0); put(s, `round:${id}:bits`, 0); }
/** One thing on the card done. LR01: the gauge's number. LR02: 1 and 2 the stops, 3 to 5 the pulses. True when it was news. */
export function tick(s: GameState, id: RoundId, n: number): boolean {
  const c = card(s, id); if (!c) return false; const i = id === 'LR01' ? route(c.day).indexOf(n) : n - 1; if (i < 0) return false; const bit = 1 << i;
  if (!(bit & FULL[id]) || c.bits & bit) return false; put(s, `round:${id}:bits`, c.bits | bit); return true;
}
/** A failed go at the brake: the pulses start again, the stops stay set. */
export function miss(s: GameState) { const c = card(s, 'LR02'); if (c) put(s, 'round:LR02:bits', c.bits & 3); }
/** Turn a finished card in: paid once, and none of the same kind again until tomorrow. Returns the crowns, or why not. */
export function settle(s: GameState, id: RoundId): number | string {
  const c = card(s, id), today = Math.max(1, G.day(s)); if (!P.eligible(s)) return 'closed'; if (!c) return 'no card'; if (c.bits !== FULL[id]) return 'not finished';
  if (c.day <= read(s, `round:${id}:last`) || read(s, `round:${id}:paid`) >= today) return 'paid today'; const pay = P.spec(id)!.crowns;
  put(s, `round:${id}:last`, c.day); put(s, `round:${id}:paid`, today); put(s, `round:${id}:count`, rounds(s, id) + 1); cancel(s, id); C.fee(s, pay); return pay;
}
/** Lines cut into the practice post: one for every third watch, three in all. */
export const inscriptions = (s: GameState) => Math.min(3, Math.floor(rounds(s, 'LR02') / 3));
/** After the Orchard outlet: one labelled cutting a day from the dry rack to a new pot, three in all. Decoration, never a price. */
export const pots = (s: GameState): number => Math.min(2, read(s, 'pots'));
export function movePot(s: GameState): 'moved' | 'tomorrow' | 'full' { const d = Math.max(1, G.day(s)); if (pots(s) >= 2) return 'full'; if (read(s, 'pots:day') >= d) return 'tomorrow'; put(s, 'pots', pots(s) + 1); put(s, 'pots:day', d); return 'moved'; }
/** The brake's work pulse: 90 ticks round, and it takes your hand from 30 to 59. */
export const PULSE = { round: 90, from: 30, to: 59, hold: 45 } as const;
export const inBand = (age: number) => { const k = age % PULSE.round; return k >= PULSE.from && k <= PULSE.to; };

// ───────────── the calendar ─────────────
export type EventId = 'EV1' | 'EV2' | 'EV3';
const WHEN: Record<EventId, { rem: number; after: string }> = { EV1: { rem: 0, after: 'landingSafe' }, EV2: { rem: 1, after: 'eastHeel' }, EV3: { rem: 2, after: 'trueLevel' } };
/** The event this day belongs to. */
export const eventOn = (day: number): EventId => (['EV1', 'EV2', 'EV3'] as const)[((day % 3) + 3) % 3];
export const due = (s: GameState, id: EventId): boolean => P.eligible(s) && !!P.fact(s, WHEN[id].after) && ((G.day(s) % 3) + 3) % 3 === WHEN[id].rem && read(s, 'event:' + id) !== Math.max(1, G.day(s));
/** Used up for today, at its first effect. Counts how often it has been seen. */
export function spend(s: GameState, id: EventId): boolean { if (!due(s, id)) return false; put(s, 'event:' + id, Math.max(1, G.day(s))); put(s, `event:${id}:seen`, seen(s, id) + 1); return true; }
export const seen = (s: GameState, id: EventId): number => read(s, `event:${id}:seen`);
