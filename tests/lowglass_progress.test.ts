// The Weight of Rain, B01: the progression adapter.   Run: npm run test:lowglass
import './lowglass_helpers';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freePlay } from './charter_helpers';
import * as G from '../src/sim/state';
import { LOWGLASS } from '../src/sim/lowglass/switch';
import * as P from '../src/sim/lowglass/progress';
import { QUEST_SPECS } from '../src/sim/lowglass/data';

let passed = 0; const t = (name: string, fn: () => void) => { LOWGLASS.enabled = true; try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const FIX = JSON.parse(fs.readFileSync('tests/fixtures/lowglass-fixtures.json', 'utf8'));
const load = (k: string) => G.deserialize(JSON.stringify(FIX[k]))!;
const lg = (s: G.GameState) => JSON.stringify([Object.entries(s.story.flags).filter(([k]) => k.startsWith('lg:')).sort(), Object.keys(s.quests).filter(k => k.startsWith('lg_'))]);
const ended = (d = 30) => { const s = freePlay(); s.quests.mbx_m12 = { stage: 2, state: 'done', startDay: d, doneDay: d }; s.minutes = (d + 1) * 1440 + 480; return s; };

t('the gate: no before the ending, no on its day, yes from the next day on, and still yes a month later', () => {
  const yes = (s: G.GameState) => P.eligible(s);
  assert.equal(yes(load('before').s), false); assert.equal(yes(load('ending').s), false); assert.equal(yes(load('after').s), true);
  const s = load('ending').s; s.minutes = (G.day(s)) * 1440 + 1439; assert.equal(yes(s), false, '23:59 the same day'); s.minutes++; assert.equal(yes(s), true, 'midnight');
  s.minutes += 30 * 1440; assert.equal(yes(s), true, 'a delayed entry');
  assert.equal(yes(freePlay()), false, 'free play without M12'); assert.equal(yes(G.newGame(1)), false, 'a new game');
});
t('switched off: never eligible, and nothing is written', () => {
  const s = load('after').s, before = JSON.stringify(s); LOWGLASS.enabled = false;
  assert.equal(P.eligible(s), false); P.observe(s); assert.equal(P.step(s, 'LG01', 0), 'closed'); assert.deepEqual(P.grant(s, 'LG01'), { ok: false, why: 'closed' }); assert.equal(JSON.stringify(s), before);
});
t('a finished ending with no recorded day waits one dawn from the day it is first seen; money never stands in for an ending', () => {
  const s = ended(30); (s.quests.mbx_m12 as any).doneDay = 0; assert.equal(P.eligible(s), false); P.observe(s); assert.equal(P.eligible(s), false, 'first seen today');
  P.observe(s); s.minutes += 1440; P.observe(s); assert.equal(P.eligible(s), true, 'the next day');
  const r = freePlay(3, 9999); r.debt = 0; P.observe(r); r.minutes += 5 * 1440; P.observe(r); assert.equal(P.eligible(r), false); assert.equal(lg(r), lg(freePlay()));
});
t('data: twenty jobs, no empty stages, no bad ids; the validator catches each fault', () => {
  assert.equal(QUEST_SPECS.length, 20); assert.deepEqual(P.validateSpecs(QUEST_SPECS), []);
  const bad = (f: (q: any) => void) => { const c = structuredClone(QUEST_SPECS) as any[]; f(c); return P.validateSpecs(c).join('; '); };
  assert.match(bad(c => { c[0].steps = 0; }), /LG01.*no steps/); assert.match(bad(c => { c[1].id = 'LG01'; }), /duplicate/); assert.match(bad(c => { c[2].requires = ['LG99']; }), /unknown LG99/);
  assert.match(bad(c => { c[3].crowns = NaN; }), /crowns/); assert.match(bad(c => { c[4].key = 'mbx_m01'; }), /key/);
});
t('codecs: absent, legal, out of range, fractional, not finite, wrong type', () => {
  const s = ended(); const put = (k: string, v: any) => { s.story.flags[k] = v; };
  assert.equal(P.choice(s, 'outlet'), 0); put('lg:outlet', 2); assert.equal(P.choice(s, 'outlet'), 2);
  for (const v of [4, -1, 1.5, NaN, Infinity, '2', null, true]) { put('lg:outlet', v); assert.equal(P.choice(s, 'outlet'), null, `outlet ${String(v)}`); }
  put('lg:account', 3); assert.equal(P.choice(s, 'account'), null);
  for (const v of [0, 1, 3, 5, 7, 15]) { put('lg:mechanism:PU07', v); assert.equal(P.mechanism(s, 'PU07'), v); }
  put('lg:mechanism:PU07', 2); assert.equal(P.mechanism(s, 'PU07'), null, 'a home moved before the stair is pinned'); assert.throws(() => P.setMechanism(s, 'PU07', 8)); assert.throws(() => P.setMechanism(s, 'PU99' as any, 1));
});
t('steps count in order, only for the active job, and once', () => {
  const s = ended(); assert.equal(P.step(s, 'LG01', 0), 'not active'); s.quests.lg_lg01 = { stage: 0, state: 'active', startDay: G.day(s), doneDay: 0 };
  assert.equal(P.step(s, 'LG01', 1), 'out of order'); assert.equal(P.step(s, 'LG01', 4), 'unknown step'); assert.equal(P.step(s, 'LG77', 0), 'unknown job');
  assert.equal(P.step(s, 'LG01', 0), 'ok'); assert.equal(P.step(s, 'LG01', 0), 'already'); assert.equal(P.stepDay(s, 'LG01', 0), G.day(s));
  s.quests.lg_lg01.stage = 1; assert.equal(P.step(s, 'LG01', 1), 'ok');
});
const finish = (s: G.GameState, id: string) => { const q = QUEST_SPECS.find(x => x.id === id)!; s.quests[q.key] = { stage: 0, state: 'active', startDay: G.day(s), doneDay: 0 }; for (let i = 0; i < q.steps; i++) { s.quests[q.key].stage = i; assert.equal(P.step(s, id, i), 'ok'); } s.quests[q.key].stage = q.steps; };
t('a finished job grants its fact and its crowns once, in one transaction; a second confirm and a same-day reload pay nothing', () => {
  let s = ended(); const c0 = s.crowns, earned = G.tally(s, 'crownsEarned');
  assert.deepEqual(P.grant(s, 'LG02'), { ok: false, why: 'steps' }); finish(s, 'LG01'); assert.deepEqual(P.grant(s, 'LG01'), { ok: true, crowns: 0 }); assert.equal(P.fact(s, 'freightOpen'), G.day(s)); assert.equal(s.crowns, c0);
  finish(s, 'LG02'); assert.deepEqual(P.grant(s, 'LG02'), { ok: true, crowns: 4 }); assert.equal(s.crowns, c0 + 4); assert.equal(G.tally(s, 'crownsEarned'), earned + 4);
  assert.deepEqual(P.grant(s, 'LG02'), { ok: false, why: 'already paid' }); s = G.deserialize(G.serialize(s, {}))!.s; assert.deepEqual(P.grant(s, 'LG02'), { ok: false, why: 'already paid' }); assert.equal(s.crowns, c0 + 4);
  assert.deepEqual(P.audit(s), []);
});
t('no premature payout: without the earlier job, without steps, or before the gate', () => {
  const s = ended(); s.quests.lg_lg02 = { stage: 0, state: 'active', startDay: G.day(s), doneDay: 0 }; assert.equal(P.step(s, 'LG02', 0), 'needs LG01');
  for (let i = 0; i < 4; i++) s.story.flags['lg:step:LG02:' + i] = 1;   // steps edited in by hand
  const b = JSON.stringify(s); assert.deepEqual(P.grant(s, 'LG02'), { ok: false, why: 'needs LG01' }); assert.equal(JSON.stringify(s), b, 'a refusal writes nothing');
  assert.deepEqual(P.grant(s, 'LG99'), { ok: false, why: 'unknown job' });
});
t('a save that contradicts itself stops paying, says why, and is left as it was', () => {
  const s = ended(); finish(s, 'LG01'); P.grant(s, 'LG01'); finish(s, 'LG02'); s.story.flags['lg:outlet'] = 9; const b = JSON.stringify(s);
  assert.match(P.audit(s).join('; '), /outlet/); assert.deepEqual(P.grant(s, 'LG02'), { ok: false, why: 'recovery' }); assert.equal(JSON.stringify(s), b);
  delete s.story.flags['lg:outlet']; s.story.flags['lg:paid:LG05'] = 40; assert.match(P.audit(s).join('; '), /LG05/);
});
t('visits: a good one opens, an unknown version is kept as it is, a bad one falls back outside with the reason', () => {
  const pads = (r: string, p: string) => r === 'Z1' && p === 'south'; const D = (v: unknown) => P.decodeVisit(v, pads);
  assert.equal(D(undefined).kind, 'none'); assert.equal(D(null).kind, 'none');
  const good = { v: 1, safe: { room: 'Z1', pad: 'south' }, outside: [-44, 62], yaw: 1 }; assert.deepEqual(D(good), { kind: 'visit', visit: good });
  const newer = { v: 2, safe: { room: 'Z9' }, anything: [1] }; assert.deepEqual(D(newer), { kind: 'unknown', raw: newer });
  for (const [v, why] of [[{ ...good, safe: { room: 'Z1', pad: 'roof' } }, /pad/], [{ ...good, safe: { room: 'Z8', pad: 'south' } }, /room/], [{ ...good, outside: [NaN, 2] }, /outside/], [{ ...good, outside: [0, -300] }, /outside/], [{ ...good, outside: [900, 900] }, /outside/], [{ ...good, yaw: Infinity }, /yaw/], ['x', /shape/], [{ v: 1 }, /room/], [{ v: 1.5 }, /version/]] as [unknown, RegExp][]) { const r = D(v); assert.equal(r.kind, 'bad', JSON.stringify(v)); assert.match((r as any).why, why); }
});
t('old saves keep everything: the three fixtures and the base post-ending save read back unchanged with the switch on', () => {
  for (const k of ['before', 'ending', 'after']) { const a = load(k).s; assert.equal(JSON.stringify(G.deserialize(G.serialize(a, {}))!.s), JSON.stringify(a), k); assert.equal(lg(a), '[[],[]]'); }
});
console.log(`${passed} passed`);
