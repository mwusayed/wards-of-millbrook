// Shared helpers for the Charter tests: a synthetic free-play game and the slice played through the game's own
// conversation and world-object calls.
import assert from 'node:assert/strict';
import { newGame, day, hour, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';

/** FIXTURE (synthetic, labelled): a game past the true ending, in free play, on day 20 at 09:00, with no crowns. */
export function freePlay(seed = 7, crowns = 0): GameState {
  const s = newGame(seed);
  for (const id of ['mq0', 'mq1', 'mq2', 'mq3', 'mq4']) s.quests[id] = { stage: 9, state: 'done', startDay: 0, doneDay: 1 };
  Object.assign(s.story, { wardsDone: true, debtCleared: true, freePlay: true, ember: 'tower', censer: 'chapel', ending: 'mixed' });
  s.debt = 0; s.gameover = null; s.crowns = crowns; s.minutes = 20 * 1440 + 9 * 60;
  S.updateQuests(s);
  return s;
}
export const setHour = (s: GameState, h: number) => { s.minutes = day(s) * 1440 + h * 60; S.updateQuests(s); };
export const morning = (s: GameState, h = 9) => { s.minutes = (day(s) + 1) * 1440 + h * 60; S.updateQuests(s); };
export const st = (s: GameState, q: string) => s.quests[q] ? `${s.quests[q].state}:${s.quests[q].stage}` : 'none';
export const keyOf = (s: GameState, npc: string, part: string) => S.talkChoices(s, npc).find(x => x.label.includes(part))?.key;
export function choose(s: GameState, npc: string, part: string): string {
  const cs = S.talkChoices(s, npc), c = cs.find(x => x.label.includes(part));
  assert.ok(c, `no "${part}" with ${npc} at ${hour(s)}:00; offered: ${cs.map(x => x.label).join(' | ') || 'nothing'}`);
  return S.chooseTalk(s, c!.key);
}
export function use(s: GameState, id: string) { const r = CQ.useCharterProp(s, id); S.updateQuests(s); return r; }
export const logged = (s: GameState, re: RegExp) => s.log.filter(l => re.test(l.text)).length;
export const mbx = (s: GameState) => Object.fromEntries(C.keys(s).sort().map(k => [k, s.story.flags[k]]));

// ── the slice, played through the game's own conversation and world-object calls ──
export function playM01(s: GameState, opt: 1 | 2 = 1) {
  morning(s); assert.equal(st(s, 'mbx_m01'), 'active:0');
  use(s, 'mbx_receipt'); assert.equal(st(s, 'mbx_m01'), 'active:1');
  use(s, 'mbx_notice'); assert.equal(st(s, 'mbx_m01'), 'active:2');
  choose(s, C.clerk(s), 'Will you register it'); assert.equal(st(s, 'mbx_m01'), 'active:3');
  choose(s, C.clerk(s), opt === 1 ? 'Keep it at home. File' : 'Place it in public custody'); assert.equal(st(s, 'mbx_m01'), 'done:4');
}
export function playM02(s: GameState, route: 'yara' | 'gate' = 'yara', publish = true) {
  morning(s); assert.equal(st(s, 'mbx_m02'), 'active:0');
  choose(s, 'brannic', 'wage entry'); choose(s, 'dorran', 'tool checkout'); assert.equal(st(s, 'mbx_m02'), 'active:1');
  setHour(s, 13);
  if (route === 'yara') choose(s, 'yara', 'how long someone');
  else { choose(s, 'yara', 'rather not ask'); setHour(s, 18); choose(s, 'vole', 'gate log show'); }   // Vole: the night watch from 17:30
  assert.equal(st(s, 'mbx_m02'), 'active:2');
  use(s, 'mbx_notice'); assert.equal(st(s, 'mbx_m02'), 'active:3');
  if (hour(s) >= 17) morning(s, 9);                                                                     // Brannic's desk: 08:00–17:00
  choose(s, 'brannic', publish ? 'Publish the correction' : 'seal the supporting note'); assert.equal(st(s, 'mbx_m02'), 'done:4');
}
export function toT01Decision(s: GameState) {
  setHour(s, 10); choose(s, 'tolan', 'page that bothers him'); assert.equal(st(s, 'mbx_t01'), 'active:0');
  choose(s, 'brannic', 'original well-winch note'); use(s, 'mbx_toolmark'); assert.equal(st(s, 'mbx_t01'), 'active:1');
  choose(s, 'tolan', 'Here is the original'); assert.equal(st(s, 'mbx_t01'), 'active:2');
}
export function playT02(s: GameState, staged = true) {
  setHour(s, 10); choose(s, 'tolan', 'Anything else the margins'); choose(s, 'tolan', 'Show me the two entries');
  setHour(s, 14); choose(s, 'sera', 'going to buy'); use(s, 'mbx_notice'); assert.equal(st(s, 'mbx_t02'), 'active:2');
  choose(s, 'tolan', staged ? 'Stage the settlement' : 'Arrange one approved'); assert.equal(st(s, 'mbx_t02'), 'done:3');
}
export function toS01Decision(s: GameState) {
  setHour(s, 10); choose(s, 'bram', 'frowning at your stall');
  choose(s, 'brannic', 'old bread entry'); use(s, 'mbx_shelf'); assert.equal(st(s, 'mbx_s01'), 'active:1');
  choose(s, 'bram', 'Did the shelf settle'); choose(s, 'dorran', 'pay for a loaf'); assert.equal(st(s, 'mbx_s01'), 'active:2');
}

