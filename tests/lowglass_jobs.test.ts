// The Weight of Rain, H01 and I01: the two machines, and the first two jobs through the game's own quest engine. No browser.
import './lowglass_helpers';
import { fixture } from './lowglass_fix';
import assert from 'node:assert/strict';
import * as G from '../src/sim/state';
import * as S from '../src/sim/story';
import * as P from '../src/sim/lowglass/progress';
import { known, loaned } from '../src/sim/lowglass/fork';
import { knock, cradle, carry, reads, pu02Mask, pu02From, KNOCK, HINTS, LOWER_TICKS, DOCK_TICKS, type Pu01, type Pu02 } from '../src/sim/lowglass/sockets';
import { LOWGLASS_QUESTS, PROOF } from '../src/sim/lowglass/quests';
import { PUZZLE_SPECS } from '../src/sim/lowglass/data';
(globalThis as any).window = globalThis;   // the bot's modules read window when they load
const { objectives, pressable } = await import('../playcanvas/bridge/autoplay/world');
const plain = S.QUESTS.length; S.registerQuests(LOWGLASS_QUESTS); S.registerQuests(LOWGLASS_QUESTS);
let n = 0; const ok = (name: string, f: () => void) => { f(); n++; console.log('ok   ' + name); };
const P0: Pu01 = { prefix: 0, done: false }, C0: Pu02 = { shoe: 0, at: 0, moving: null };
const taps = (l: number[], from = P0) => { let st = from; const ev: string[] = []; for (const b of l) { const r = knock(st, b as 1 | 2 | 3); st = r.st; ev.push(r.event); } return { st, ev }; };

ok('PU01: the design\'s own example opens it; one pin a tap; solved, it stays quiet', () => { assert.deepEqual(PUZZLE_SPECS[0].example.map(Number), [...KNOCK]); const r = taps([1, 3, 2, 1, 3]); assert.deepEqual(r.ev, ['pin', 'pin', 'open', 'quiet', 'quiet']); assert(r.st.done); });
ok('PU01: a wrong bar drops the pins; a wrong small one is a new start; every order of three from a fresh start that is not the answer fails', () => { assert.deepEqual(taps([1, 2]).ev, ['pin', 'drop']); assert.deepEqual(taps([1, 1]).st, { prefix: 1, done: false }); assert.deepEqual(taps([1, 1, 3, 2]).ev, ['pin', 'again', 'pin', 'open']); assert.deepEqual(taps([3]).ev, ['drop']); for (const a of [1, 2, 3]) for (const b of [1, 2, 3]) for (const c of [1, 2, 3]) assert.equal(taps([a, b, c]).st.done, a === 1 && b === 3 && c === 2, `${a}${b}${c}`); });
ok('PU02: only a carrier that reads 5 lowers it; the others tip and drop nothing; the shoes swap and come back', () => {
  let r = cradle(C0, { do: 'lower' }, 0, false); assert.equal('no' in r && r.no, 'empty'); for (const s of [1, 4] as const) { r = cradle({ ...C0, shoe: s }, { do: 'lower' }, 0, false); assert.equal('event' in r && r.event, 'tip'); assert.equal(r.st.at, 0); assert.equal(r.st.moving, null); } assert.deepEqual([reads(C0), reads({ shoe: 1 }), reads({ shoe: 3 }), reads({ shoe: 4 })], [2, 3, 5, 6]);
  r = cradle(C0, { do: 'shoe', n: 4 }, 0, false); r = cradle(r.st, { do: 'shoe', n: 3 }, 0, false); assert.equal(r.st.shoe, 3); r = cradle(r.st, { do: 'shoe', n: 3 }, 0, false); assert.equal(r.st.shoe, 0); assert.equal('event' in r && r.event, 'off');
});
ok('PU02: down in 40 ticks, along in 46; a second pull while it moves does nothing; docked, it stays put', () => {
  let r = cradle({ ...C0, shoe: 3 }, { do: 'lower' }, 100, false); assert.equal('event' in r && r.event, 'lowering'); let r2 = cradle(r.st, { do: 'lower' }, 101, false); assert.equal('no' in r2 && r2.no, 'moving'); assert.deepEqual(r2.st, r.st); let c = carry(r.st, 100 + LOWER_TICKS - 1, false); assert.equal(c.event, null); c = carry(r.st, 100 + LOWER_TICKS, false); assert.equal(c.event, 'down'); assert.equal(c.st.at, 2);
  r = cradle(c.st, { do: 'shoe', n: 1 }, 200, false); assert.equal('no' in r && r.no, 'down'); r = cradle(c.st, { do: 'return' }, 200, false); c = carry(r.st, 200 + DOCK_TICKS, true); assert.equal(c.event, 'docked'); for (const v of [{ do: 'lower' }, { do: 'return' }, { do: 'shoe', n: 4 }] as const) { const q = cradle(c.st, v, 300, false); assert.equal('no' in q && q.no, 'docked'); assert.deepEqual(q.st, c.st); } r = cradle({ ...C0, shoe: 3 }, { do: 'return' }, 0, false); assert.equal('no' in r && r.no, 'hanging');
});
ok('PU02: nobody is put under it: refused with someone on the pallet, and it runs back up if they step on', () => { let r = cradle({ ...C0, shoe: 3 }, { do: 'lower' }, 0, true); assert.equal('no' in r && r.no, 'under'); r = cradle({ ...C0, shoe: 3 }, { do: 'lower' }, 0, false); const c = carry(r.st, 20, true); assert.equal(c.event, 'held'); assert.deepEqual(c.st, { shoe: 3, at: 0, moving: null }); });
ok('PU02 saved and read back at every settled point; caught on its way it is where it started', () => { for (const [st, m] of [[C0, 0], [{ ...C0, shoe: 4 }, 0], [{ ...C0, shoe: 3 }, 1], [{ shoe: 3, at: 2, moving: null }, 2], [{ shoe: 3, at: 3, moving: null }, 3], [{ shoe: 3, at: 0, moving: { to: 2, tick: 9 } }, 1]] as [Pu02, number][]) assert.equal(pu02Mask(st), m); assert.deepEqual([0, 1, 2, 3].map(m => pu02Mask(pu02From(m))), [0, 1, 2, 3]); for (const h of Object.values(HINTS)) assert.equal(h.length, 3); });

const play01 = (s: G.GameState, via: 'lira' | 'shelf') => { S.startQuest(s, 'lg_lg01'); assert.equal(P.step(s, 'LG01', 0), 'ok'); S.updateQuests(s); assert.equal(P.step(s, 'LG01', 1), 'ok'); S.updateQuests(s); assert.equal(loaned(s), false); if (via === 'lira') { const c = S.talkChoices(s, 'lira').filter(k => k.key.includes('lg_lg01')); assert.equal(c.length, 2); S.chooseTalk(s, c[0].key); assert.equal(s.quests.lg_lg01.stage, 2); S.chooseTalk(s, c[1].key); } else assert.equal(P.step(s, 'LG01', 2), 'ok'); S.updateQuests(s); assert(loaned(s)); P.setMechanism(s, 'PU01', 1); assert.equal(P.step(s, 'LG01', 3), 'ok'); S.updateQuests(s); };
ok('the jobs are added once, and only by a build that brings them', () => { assert.equal(S.QUESTS.length, plain + 2); assert.equal(plain, 89); assert.equal(S.quest('lg_lg01').name, 'A Quarter Inch of Thursday'); });
ok('LG01 from the cup to the arch, with Lira or with the shelf: the same result, Sounding for good, no money', () => { for (const via of ['lira', 'shelf'] as const) { const s = fixture('after'), c = s.crowns; play01(s, via); assert.equal(s.quests.lg_lg01.state, 'done'); assert(known(s, 'MX01')); assert(P.fact(s, 'freightOpen')); assert.equal(s.crowns, c); assert.equal(loaned(s), false); } });
ok('LG01 cannot be begun on the closing day or before; its steps cannot be taken out of order', () => { for (const k of ['before', 'ending']) { const s = fixture(k); assert.equal(S.quest('lg_lg01').available(s), false); } const s = fixture('after'); S.startQuest(s, 'lg_lg01'); assert.equal(P.step(s, 'LG01', 3), 'out of order'); assert.equal(P.step(s, 'LG01', 1), 'out of order'); S.updateQuests(s); assert.equal(s.quests.lg_lg01.stage, 0); });
ok('LG02: offered only after LG01; marks touched before the talk count; the load moved early counts; four crowns, once', () => {
  const s = fixture('after'); assert.equal(S.talkChoices(s, 'veya').length, 0); play01(s, 'shelf'); const c = s.crowns; P.mark(s, 'z1_old'); P.mark(s, 'z1_new'); let k = S.talkChoices(s, 'veya'); assert.equal(k.length, 1); S.chooseTalk(s, k[0].key); assert.equal(s.quests.lg_lg02.state, 'active'); k = S.talkChoices(s, 'veya'); assert.equal(k.length, 2); S.chooseTalk(s, k[1].key); S.updateQuests(s); assert.equal(s.quests.lg_lg02.stage, 1);
  P.setMechanism(s, 'PU02', 3); assert.equal(P.step(s, 'LG02', 1), 'ok'); S.updateQuests(s); assert.equal(P.step(s, 'LG02', 2), 'ok'); S.updateQuests(s); assert.equal(s.crowns, c); assert.equal(P.step(s, 'LG02', 3), 'ok'); S.updateQuests(s); assert.equal(s.crowns, c + 4); assert.equal(s.quests.lg_lg02.state, 'done'); assert(known(s, 'MX02')); assert(P.fact(s, 'landingSafe')); for (let i = 0; i < 5; i++) S.updateQuests(s); assert.equal(s.crowns, c + 4); assert.deepEqual(P.audit(s), []);
  const o = G.deserialize(G.serialize(s))!.s; S.updateQuests(o); assert.equal(o.crowns, c + 4); assert(known(o, 'MX02'));
});
ok('one mark is not enough to tell Veya anything', () => { const s = fixture('after'); play01(s, 'shelf'); S.chooseTalk(s, S.talkChoices(s, 'veya')[0].key); P.mark(s, 'z1_old'); assert.equal(S.talkChoices(s, 'veya').filter(k => !k.preview).length, 0); });
ok('the proof in the parcel follows the way the town settled its Charter', () => { assert.deepEqual(Object.keys(PROOF).sort(), ['board', 'circuits', 'consent', 'register']); });
ok('Auto Play leaves the chapter\'s jobs and conversations to you, and the rest of its list as it was', () => { const s = fixture('after'), g = { S, s } as any, before = JSON.stringify(objectives(g)); play01(s, 'shelf'); const k = S.talkChoices(s, 'veya')[0].key; assert.equal(pressable(g, k), false); S.chooseTalk(s, k); assert.equal(s.quests.lg_lg02.state, 'active'); assert.equal(JSON.stringify(objectives(g)), before); });
console.log(n + ' passed');
