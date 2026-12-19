// The Charter of the Living (narrative expansion, N02): the adapter between the expansion's quests and the game's own
// quest model (src/sim/story.ts). Pure simulation: no DOM, no renderer, no bot.
//
// Save shape: unchanged. The expansion keeps its state in s.story.flags under the prefix 'mbx:' (numbers, like every
// story flag), and quest progress in s.quests[<mbx id>] like any base quest. The save key stays
// 'wards-of-millbrook-save-v1' and the schema stays version 5: deserialize() already keeps unknown flags and quests, and
// an old save has none of them, which reads as 0: not started, not known, not decided. No migration step is needed.
//
// Kinds of state, kept apart:
//   mbx:o:<objective>  objective event: the day the quest counted it as done (written once, by settle())
//   mbx:e:<id>         evidence the player holds, and how (provenance, PROV); the first provenance is kept
//   mbx:k:<fact>       knowledge: the day the player learned a fact (the facts themselves are constants in code)
//   mbx:w:<claim>      a witness claim the player heard (what someone said; a claim, not a fact)
//   mbx:d:<quest>      the commitment chosen (1, 2, …); written once, never changed; mbx:dd:<quest> its day
//   mbx:p:<quest>      reward receipt: the day the reward was paid (paid only while this is 0)
//   mbx:c:<id>         the day a later consequence was shown (each shows once)
//   mbx:fp             the day the expansion first saw free play (its first scene waits for the next morning)
// Days are stored as max(1, day), so day 0 still reads as set.
import type { GameState } from './state';
import * as G from './state';

/** Master switch. With it off the expansion never starts and writes nothing to a save. On since N03 staged the slice's
 *  world objects (src/render/charter.ts). */
export const CHARTER = { enabled: true };

const K = (s: GameState, k: string) => s.story.flags[k] ?? 0;
const put = (s: GameState, k: string, v: number) => { s.story.flags[k] = v; };
const stamp = (s: GameState) => Math.max(1, G.day(s));

/** POST: the base wards are settled and the house debt is cleared, by the game's own two predicates (src/main.ts shows
 *  the won screen on exactly this pair). Nothing else counts: clearing the debt before mq4 is not POST. */
export const post = (s: GameState) => s.story.wardsDone && s.story.debtCleared;
/** The expansion runs only in free play after the true ending: POST, past the ending screen's "continue" (N01 C14).
 *  freePlay alone is not enough: a player who cleared the debt first already has it from the house ending, and the true
 *  ending screen is still up (gameover 'won') until they continue. */
export const open = (s: GameState) => CHARTER.enabled && post(s) && s.story.freePlay && !s.gameover;
/** The day free play was first seen (0: not yet). */
export const freeSince = (s: GameState) => K(s, 'mbx:fp');
export function noteFreePlay(s: GameState) { if (open(s) && !freeSince(s)) put(s, 'mbx:fp', stamp(s)); }

/** How the player holds a piece of evidence. */
export const PROV = { original: 1, duplicate: 2, publicCopy: 3, statement: 4, gateLog: 5, ledger: 6, mark: 7, posted: 8 } as const;
export type Prov = typeof PROV[keyof typeof PROV];

export const done = (s: GameState, objective: string) => K(s, 'mbx:o:' + objective) > 0;
/** Record an objective event: once. Returns true only the first time (the caller shows its line once). */
export function complete(s: GameState, objective: string, line?: string): boolean {
  if (done(s, objective)) return false;
  put(s, 'mbx:o:' + objective, stamp(s)); if (line) G.log(s, line, 'info');
  return true;
}
export const evidence = (s: GameState, id: string): Prov | 0 => K(s, 'mbx:e:' + id) as Prov | 0;
/** Take a piece of evidence. The first provenance is kept: a later copy never replaces an original. */
export function gain(s: GameState, id: string, how: Prov): boolean {
  if (evidence(s, id)) return false;
  put(s, 'mbx:e:' + id, how); return true;
}
export const knows = (s: GameState, fact: string) => K(s, 'mbx:k:' + fact) > 0;
export function learn(s: GameState, fact: string) { if (!knows(s, fact)) put(s, 'mbx:k:' + fact, stamp(s)); }
export const heard = (s: GameState, claim: string) => K(s, 'mbx:w:' + claim) > 0;
export function hear(s: GameState, claim: string) { if (!heard(s, claim)) put(s, 'mbx:w:' + claim, stamp(s)); }

export const decision = (s: GameState, quest: string) => K(s, 'mbx:d:' + quest);
export const decidedDay = (s: GameState, quest: string) => K(s, 'mbx:dd:' + quest);
/** A commitment: written once, and atomic. The decision and its effects happen together or not at all: if an effect
 *  throws, every story flag, crown and item is put back as it was. A second call (a repeated click, a stale dialogue
 *  key, a reload) changes nothing and returns false. */
export function commit(s: GameState, quest: string, option: number, effects?: (s: GameState) => void): boolean {
  if (decision(s, quest) || !(option >= 1)) return false;
  const flags = { ...s.story.flags }, crowns = s.crowns, inv = { ...s.inventory }, log = s.log.slice();
  try {
    put(s, 'mbx:d:' + quest, option); put(s, 'mbx:dd:' + quest, stamp(s));
    effects?.(s);
    return true;
  } catch (e) {
    s.story.flags = flags; s.crowns = crowns; s.inventory = inv; s.log.splice(0, s.log.length, ...log);
    throw e;
  }
}
export const paid = (s: GameState, quest: string) => K(s, 'mbx:p:' + quest) > 0;
/** Pay a quest's reward once: the receipt is written first, so nothing can pay it twice. */
export function pay(s: GameState, quest: string, reward: (s: GameState) => void): boolean {
  if (paid(s, quest)) return false;
  put(s, 'mbx:p:' + quest, stamp(s)); reward(s);
  return true;
}
/** Crowns paid as a fee (counted like any earning). */
export function fee(s: GameState, n: number) { s.crowns += n; G.count(s, 'crownsEarned', n); }
/** A dated note, written once (e.g. the day a correction was received). 0 until then. */
export const noted = (s: GameState, key: string) => K(s, 'mbx:n:' + key);
export function note(s: GameState, key: string): boolean { if (noted(s, key)) return false; put(s, 'mbx:n:' + key, stamp(s)); return true; }
/** A number the expansion keeps, such as an appointment in game minutes. 0 means none. */
export const recall = (s: GameState, key: string) => K(s, 'mbx:v:' + key);
export function remember(s: GameState, key: string, v: number) { put(s, 'mbx:v:' + key, v); }
export const shown = (s: GameState, id: string) => K(s, 'mbx:c:' + id) > 0;
/** Show a later consequence once. */
export function show(s: GameState, id: string, line: string, kind: 'info' | 'good' = 'info'): boolean {
  if (shown(s, id)) return false;
  put(s, 'mbx:c:' + id, stamp(s)); G.log(s, line, kind);
  return true;
}
/** Every expansion key in a save (for tests and the debug journal). */
export const keys = (s: GameState) => Object.keys(s.story.flags).filter(k => k.startsWith('mbx:'));

/** Who keeps the Counting House book post-game (N01 C1): Tolan while he is in town (story.ts tolanGone: audit >= 2),
 *  otherwise whoever took his book: Lira after Aldric dismissed him (audit 3), Brannic after the Watch took him (2). */
export function clerk(s: GameState): 'tolan' | 'lira' | 'brannic' {
  const a = K(s, 'audit');
  return a < 2 ? 'tolan' : a === 3 ? 'lira' : 'brannic';
}
export const CLERK_NAME = { tolan: 'Tolan', lira: 'Lira', brannic: 'Brannic' } as const;
export const tolanHere = (s: GameState) => clerk(s) === 'tolan';

/** Scene hours: when each person is at a public working place. For a resident with a daily life (src/sim/residents.ts
 *  ROUTINES) these sit inside their protected work windows; for the others, inside their own schedule stops
 *  (src/render/npcs.ts). tests/charter.test.ts checks both. [from, to) in hours (fractions allowed); a window past 24 runs
 *  into the next morning (Vole's night shift). A scene with that person is offered only then: nobody is woken, kept
 *  late or found at home for a story. */
export const HOURS: Record<string, [number, number, string]> = {
  tolan: [7, 19, 'the Counting House counter'], lira: [7, 20, 'the Spire steps'], brannic: [8, 17, 'the ledger desk'],
  bram: [6, 20, 'his market stall'], sera: [7, 19, 'her store, or the square at midday'], dorran: [7, 18, 'the forge'],
  yara: [12, 18, 'her market table'], vole: [17.5, 34, 'the South Gate, on the night watch'],
  petch: [8, 18, 'his bench in the square'], fenn: [9, 23, 'the Gilded Tankard'], maren: [6, 22, 'the chapel of the Quiet Flame'],
  cael: [8, 19, 'her door on the east row'], renn: [6, 23, 'the South Gate (the square from 10:00 to 14:00)'],
  tomlin: [8, 23, 'the Gilded Tankard'], pip: [9, 18, 'around the square'],
  // N07 east: Ashford and the Wend bridge (their own source stops; none has a home routine)
  greta: [6, 22, 'the Ashford bathhouse'], harl: [9, 19, 'his bench on Ashford high street'], edda: [6, 22, 'the Wend bridge watch'],
  garrow: [8, 17, 'the Reeve\'s Hall in Ashford'], tam: [8, 20, 'the Ashford quay'], corwin: [8, 18, 'his gunsmith\'s shop in Ashford'],
  // N07 west: Fernhollow and the heath (their own source stops)
  hesk: [7, 16, 'the longhouse in Fernhollow'], tobin: [7, 18, 'his smithy in Fernhollow'], marra: [7, 18, 'her boat shed in Fernhollow'], nettle: [6, 22, 'the Smeaths\' camp on the heath'],
  // N08: Hobb Varley, Brookfield's water-user spokesperson (his fields stop, mornings)
  hobb: [6, 12, 'the Brookfield fields'],
  aldric: [8, 20, 'the Spire'],
  // N07 coast: Gullhaven (their own source stops)
  bree: [6, 20, 'the harbour, or her office by the quay'], trewin: [6, 22, 'the lighthouse on the headland'], morwenna: [6, 18, 'the fish auction'],
  treloar: [7, 19, 'his spot by the shrine on the Saltway'], pasco: [7, 19, 'his chandlery'], lowdy: [10, 18, 'the quay, scrubbing'],
};
/** Further public windows some people keep, used only by scenes that name them (N05): Yara works her herb beds by the
 *  chapel in the morning (her protected work window, stop 0). */
export const MORE_HOURS: Record<string, [number, number, string][]> = {
  yara: [[6, 12, 'her herb beds by the chapel']],
};
export function inWindow(s: GameState, w: [number, number, string]): boolean {
  const m = ((s.minutes % 1440) + 1440) % 1440, a = w[0] * 60, b = w[1] * 60;
  return b > 1440 ? m >= a || m < b - 1440 : m >= a && m < b;
}
/** In their main window (HOURS). Scenes that may also happen in a person's other windows say so with onDutyAny. */
export function onDuty(s: GameState, npc: string): boolean { const w = HOURS[npc]; return !!w && inWindow(s, w); }
export function onDutyAny(s: GameState, npc: string): boolean { return onDuty(s, npc) || (MORE_HOURS[npc] ?? []).some(w => inWindow(s, w)); }
export function hoursText(npc: string): string {
  const w = HOURS[npc]; if (!w) return '';
  const f = (x: number) => `${String(Math.floor(x) % 24).padStart(2, '0')}:${String(Math.round((x % 1) * 60)).padStart(2, '0')}`;
  return `${w[2]}, ${f(w[0])}–${f(w[1])}`;
}
