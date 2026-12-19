// The Charter of the Living, N05 batch B: Yara's care stories (mbx_ya01–mbx_ya04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;

function toYA01Decision(s: GameState) {
  setHour(s, 9); choose(s, 'yara', 'People are talking about your moonpetal'); assert.equal(st(s, 'mbx_ya01'), 'active:0');
  choose(s, 'maren', 'without their name'); assert.equal(st(s, 'mbx_ya01'), 'active:1');
  use(s, 'mbx_herb_bench'); assert.equal(st(s, 'mbx_ya01'), 'active:2');
  choose(s, 'yara', 'what we know, and what people are guessing'); assert.equal(st(s, 'mbx_ya01'), 'active:3');
}
function playYA02(s: GameState, opt: 1 | 2) {
  setHour(s, 9); choose(s, 'yara', 'Did you find out why batch three'); use(s, 'mbx_dryrack'); assert.equal(st(s, 'mbx_ya02'), 'active:1');
  choose(s, 'sera', 'Your back shelf'); assert.equal(st(s, 'mbx_ya02'), 'active:2');
  if (opt === 1) choose(s, 'sera', 'Would you agree to share the shelf'); else choose(s, 'yara', 'Could the rack be smaller');
  assert.equal(st(s, 'mbx_ya02'), 'active:3');
  choose(s, 'yara', opt === 1 ? 'Share Sera\'s shelf' : 'A smaller rack under a proper cover'); assert.equal(st(s, 'mbx_ya02'), 'done:4');
}
function playYA03(s: GameState, opt: 1 | 2 = 1) {
  setHour(s, 9); choose(s, 'yara', 'Something on your mind'); choose(s, 'yara', 'May I see the label'); assert.equal(st(s, 'mbx_ya03'), 'active:1');
  choose(s, 'yara', 'short code instead'); choose(s, 'maren', 'read Yara\'s code'); assert.equal(st(s, 'mbx_ya03'), 'active:2');
  choose(s, 'yara', opt === 1 ? 'A code the owner holds' : 'A sealed slip'); assert.equal(st(s, 'mbx_ya03'), 'done:3');
}
const toYA03 = () => { const s = freePlay(); playM01(s); toYA01Decision(s); choose(s, 'yara', 'Post a narrow warning'); playYA02(s, 2); return s; };

t('YA01: the name is refused, and the investigation and the warning still complete', () => {
  const s = freePlay(); playM01(s); setHour(s, 9); choose(s, 'yara', 'People are talking about your moonpetal');
  const before = JSON.stringify(s);
  assert.match(choose(s, 'maren', 'Could I know who it was'), /They said times, not names/);
  assert.equal(JSON.stringify(s), before, 'asking, and being refused, changes nothing');
  choose(s, 'maren', 'without their name'); use(s, 'mbx_herb_bench'); choose(s, 'yara', 'what we know, and what people are guessing');
  choose(s, 'yara', 'Post a narrow warning'); assert.equal(st(s, 'mbx_ya01'), 'done:4');
  const slate = use(s, 'mbx_herb_bench')!;
  assert.match(slate, /Batch three may have gone damp in storage/); assert.doesNotMatch(slate, /poison|cure|heal/i);
  morning(s); assert.equal(logged(s, /That is all we know\. We are still finding out\./), 1);
});

t('YA01: withdrawing the batch promises its replacement first', () => {
  const s = freePlay(); playM01(s); toYA01Decision(s);
  const before = JSON.stringify(s); for (const c of S.talkChoices(s, 'yara').filter(c => c.preview)) S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before);
  choose(s, 'yara', 'Withdraw batch three'); assert.match(use(s, 'mbx_herb_bench')!, /Fresh moonpetal in a week/);
});

t('YA02: on a dry day the logged damp, not the weather, is the cause; sharing needs Sera\'s yes', () => {
  const s = freePlay(); playM01(s); toYA01Decision(s); choose(s, 'yara', 'Post a narrow warning');
  setHour(s, 9); choose(s, 'yara', 'Did you find out why batch three');
  const rack = use(s, 'mbx_dryrack')!; assert.match(rack, /Today is dry, and that proves nothing; the log says/);
  choose(s, 'sera', 'Your back shelf'); choose(s, 'yara', 'Could the rack be smaller'); assert.equal(st(s, 'mbx_ya02'), 'active:3');
  assert.ok(!keyOf(s, 'yara', 'Share Sera\'s shelf'), 'not without Sera\'s agreement');
  choose(s, 'yara', 'A smaller rack under a proper cover'); morning(s);
  assert.match(use(s, 'mbx_dryrack')!, /half the size now, under oilcloth/); assert.equal(logged(s, /wait for moonpetal is a week longer/), 1);
});

t('YA02: the shared shelf, with Sera\'s agreement', () => {
  const s = freePlay(); playM01(s); toYA01Decision(s); choose(s, 'yara', 'Post a narrow warning'); playYA02(s, 1);
  morning(s); assert.equal(logged(s, /moonpetal in the mornings and flour in the afternoons/), 1);
});

t('YA03: the label\'s words are shown to nobody; the code is letters, readable by two; loss never blocks care', () => {
  const s = toYA03(); setHour(s, 9); choose(s, 'yara', 'Something on your mind');
  const seen = choose(s, 'yara', 'May I see the label'); assert.match(seen, /says, in plain words, what the remedy is for/);
  assert.doesNotMatch(seen, /for (the |her |his )?(cough|pain|fever|heart|lung|nerves|sleep)/i);
  assert.ok(!keyOf(s, 'maren', 'read Yara\'s code'), 'Maren reads the code only once Yara has made one');
  assert.match(choose(s, 'yara', 'short code instead'), /Letters, not colours/);
  choose(s, 'maren', 'read Yara\'s code'); assert.equal(st(s, 'mbx_ya03'), 'active:2');
  const p1 = choose(s, 'yara', 'How would a code the owner holds work'), p2 = choose(s, 'yara', 'And a sealed slip');
  assert.match(p1, /never turned away for losing it/); assert.match(p2, /Nobody waits for care over paper/);
  choose(s, 'yara', 'A code the owner holds'); assert.equal(st(s, 'mbx_ya03'), 'done:3');
  for (const q of CQ.CHARTER_QUESTS) for (const stg of q.stages) for (const tk of stg.talks ?? [])
    if (!['yara', 'maren'].includes(tk.npc)) assert.doesNotMatch(typeof tk.label === 'string' ? tk.label : '', /label|remedy/i, `${tk.npc}: ${tk.label}`);
  morning(s); assert.equal(logged(s, /label says nothing anyone else can read/), 1);
});

t('YA04: no cure is promised; a plan without magic ends as a success, with a limit still there', () => {
  for (const opt of [1, 2] as const) {
    const s = toYA03(); playYA03(s);
    setHour(s, 9); choose(s, 'yara', 'asked for too much'); choose(s, 'yara', 'What did they say they want'); assert.equal(st(s, 'mbx_ya04'), 'active:1');
    choose(s, 'dorran', 'walking stick fitted'); choose(s, 'maren', 'once a month'); assert.equal(st(s, 'mbx_ya04'), 'active:2');
    for (const c of S.talkChoices(s, 'yara')) assert.doesNotMatch(c.label, /cure|heal|bless|spell/i);
    choose(s, 'yara', opt === 1 ? 'Start with comfort' : 'Work on the longer change'); assert.equal(st(s, 'mbx_ya04'), 'active:3');
    const board = use(s, 'mbx_chapel_board')!; assert.match(board, /approved by the person it helps/); assert.match(board, /No names\./);
    assert.equal(st(s, 'mbx_ya04'), 'done:4'); assert.match(S.quest('mbx_ya04').rewardText!, /No cure was promised, and a plan was/);
    morning(s); assert.equal(logged(s, opt === 1 ? /Halfway there they stop again/ : /it is not quite enough/), 1);
  }
});

t('YA04: the plan is revisable, and a reload keeps it all', () => {
  const s = toYA03(); playYA03(s, 2); setHour(s, 9); choose(s, 'yara', 'asked for too much'); choose(s, 'yara', 'What did they say they want');
  choose(s, 'dorran', 'walking stick fitted'); choose(s, 'maren', 'once a month');
  assert.match(choose(s, 'yara', 'Start with comfort'), /to be changed when they say so/);
  const o = deserialize(serialize(s, {}))!; assert.equal(st(o.s, 'mbx_ya04'), 'active:3'); use(o.s, 'mbx_chapel_board'); assert.equal(st(o.s, 'mbx_ya04'), 'done:4');
});

t('Yara is met at her herb beds in the morning and her table in the afternoon, never at night', () => {
  const s = freePlay(); playM01(s);
  for (const h of [5, 18, 22]) { setHour(s, h); assert.ok(!keyOf(s, 'yara', 'People are talking'), `${h}:00`); }
  for (const h of [6, 11, 12, 17]) { setHour(s, h); assert.ok(keyOf(s, 'yara', 'People are talking'), `${h}:00`); }
  assert.equal(C.onDuty(s, 'yara'), true); setHour(s, 9); assert.equal(C.onDuty(s, 'yara'), false, 'older scenes keep the market table only');
});

console.log(`${passed} passed`);
