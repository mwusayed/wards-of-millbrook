// The Charter of the Living, N04: Tolan's last corrections (mbx_t03, mbx_t04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, day, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import * as B from '../src/sim/balance';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, playM01, toT01Decision, playT02 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;

/** A free-play game with the slice's Tolan corrections done (T03 needs T02). */
function toT03(): GameState {
  const s = freePlay(); playM01(s); toT01Decision(s); choose(s, 'tolan', 'Amend it in your own hand'); playT02(s);
  assert.equal(st(s, 'mbx_t02'), 'done:3');
  return s;
}
function toT03Decision(s: GameState, path: 'witness' | 'board') {
  setHour(s, 10); choose(s, 'tolan', 'holding the work sheet'); assert.equal(st(s, 'mbx_t03'), 'active:0');
  choose(s, 'tolan', 'If you sign'); assert.equal(st(s, 'mbx_t03'), 'active:1');
  choose(s, 'petch', 'How would you like to give it'); assert.equal(st(s, 'mbx_t03'), 'active:2');
  if (path === 'witness') { setHour(s, 13); choose(s, 'yara', 'witness Old Petch'); } else choose(s, 'tolan', 'write on sitting down');
  assert.equal(st(s, 'mbx_t03'), 'active:3');
}

t('T03: nobody ever signs for Petch; challenging Tolan is how the quest begins', () => {
  const s = toT03(); setHour(s, 10); choose(s, 'tolan', 'holding the work sheet');
  const labels = S.talkChoices(s, 'tolan').map(c => c.label);
  assert.deepEqual(labels.filter(l => /sign it|sign for him/i.test(l) && !/Did he\?/.test(l)), []);
  choose(s, 'tolan', 'If you sign'); assert.ok(C.knows(s, 'proxyIsNotConsent'));
});

t('T03 witnessed: previews and the delay change nothing; Petch\'s refusal is recorded as his answer', () => {
  const s = toT03(); toT03Decision(s, 'witness');
  const before = JSON.stringify(s);
  for (const c of S.talkChoices(s, 'petch').filter(c => c.preview)) S.chooseTalk(s, c.key);
  assert.equal(JSON.stringify(s), before);
  assert.equal(S.talkChoices(s, 'petch').filter(c => c.commit).length, 1, 'only the method that was arranged is offered');
  choose(s, 'petch', 'Give your answer to Yara'); assert.equal(C.decision(s, 'mbx_t03'), 1); assert.equal(st(s, 'mbx_t03'), 'active:4');
  const sheet = use(s, 'mbx_worksheet')!;
  assert.match(sheet, /DECLINED for now, by his own spoken statement, witnessed by Yara Fen/); assert.doesNotMatch(sheet, /REFUSED \(no signature\)/);
  assert.match(sheet, /Signed for by another: no/);
  assert.equal(st(s, 'mbx_t03'), 'done:5'); assert.ok(C.knows(s, 'accessibleFiling')); assert.equal(C.evidence(s, 'supportStatement'), C.PROV.statement);
});

t('T03 lap board: the same refusal, in his own hand, and the witness is not needed', () => {
  const s = toT03(); toT03Decision(s, 'board');
  setHour(s, 9);                                              // Yara is not at her table; the board does not need her
  assert.ok(keyOf(s, 'petch', 'Hand Petch the lap board')); assert.ok(!keyOf(s, 'petch', 'Give your answer to Yara'));
  choose(s, 'petch', 'Hand Petch the lap board');
  assert.match(use(s, 'mbx_worksheet')!, /DECLINED for now, in his own hand \(lap board\)/); assert.equal(st(s, 'mbx_t03'), 'done:5');
  morning(s); assert.ok(C.shown(s, 't03')); assert.match(CQ.useCharterProp(s, 'mbx_worksheet')!, /lap board kept at the Counting House counter/);
});

t('T03: when the witness is away the answer waits; nothing Petch said is lost', () => {
  const s = toT03(); toT03Decision(s, 'witness');
  setHour(s, 19);                                             // both have gone home
  assert.equal(S.talkChoices(s, 'petch').filter(c => c.commit).length, 0);
  const o = deserialize(serialize(s, {}))!; morning(o.s, 10);
  assert.ok(C.heard(o.s, 'petchPrefers') && C.heard(o.s, 'yaraWitness')); assert.ok(!keyOf(o.s, 'petch', 'Give your answer to Yara'), 'Yara is not at her table at 10:00');
  setHour(o.s, 13); choose(o.s, 'petch', 'Give your answer to Yara'); assert.equal(C.decision(o.s, 'mbx_t03'), 1);
});

t('T03: reading the sheet before the answer teaches nothing about the new record; it must be read again after', () => {
  const s = toT03(); toT03Decision(s, 'witness'); assert.match(use(s, 'mbx_worksheet')!, /REFUSED \(no signature\)/);
  setHour(s, 13); choose(s, 'petch', 'Give your answer to Yara'); assert.equal(st(s, 'mbx_t03'), 'active:4');
  use(s, 'mbx_worksheet'); assert.equal(st(s, 'mbx_t03'), 'done:5');
});

t('T03: a refusal through the accessible way completes the quest exactly as an agreement would', () => {
  const s = toT03(); toT03Decision(s, 'witness'); setHour(s, 13); choose(s, 'petch', 'Give your answer to Yara');
  assert.ok(C.knows(s, 'petchDeclines')); use(s, 'mbx_worksheet');
  assert.equal(s.quests.mbx_t03.state, 'done');               // the stage counted the refusal as an answer, not as missing input
});

function toT04Decision(s: GameState) {
  setHour(s, 10); choose(s, 'tolan', 'too many folders'); assert.equal(st(s, 'mbx_t04'), 'active:0');
  use(s, 'mbx_backlog'); assert.equal(st(s, 'mbx_t04'), 'active:1');
}
function doneT03(): GameState { const s = toT03(); toT03Decision(s, 'witness'); setHour(s, 13); choose(s, 'petch', 'Give your answer to Yara'); use(s, 'mbx_worksheet'); assert.equal(st(s, 'mbx_t03'), 'done:5'); return s; }

t('T04: the result can only be read after a day of the routine, and the fee is paid once', () => {
  const s = doneT03(); toT04Decision(s);
  const before = JSON.stringify(s);
  for (const c of S.talkChoices(s, 'tolan').filter(c => c.preview)) S.chooseTalk(s, c.key);
  assert.equal(JSON.stringify(s), before);
  const c0 = s.crowns;
  const k = keyOf(s, 'tolan', 'Fewer cases a day, each in full')!; S.chooseTalk(s, k); S.chooseTalk(s, k);
  assert.equal(st(s, 'mbx_t04'), 'active:2');
  assert.match(use(s, 'mbx_backlog')!, /starts tomorrow/); assert.equal(st(s, 'mbx_t04'), 'active:2', 'not the same day');
  morning(s); assert.match(use(s, 'mbx_backlog')!, /four cases cleared in full/); assert.equal(st(s, 'mbx_t04'), 'done:3');
  use(s, 'mbx_backlog'); S.updateQuests(s); assert.equal(s.crowns - c0, B.MBX_FEE_T04); assert.equal(B.MBX_FEE_T04, 3 * B.PAY_PER_CORRECT);
});

t('T04: reloaded between the choice and its result, the board and Tolan agree', () => {
  const s = doneT03(); toT04Decision(s); choose(s, 'tolan', 'Shorter public summaries');
  const o = deserialize(serialize(s, {}))!; morning(o.s);
  assert.match(use(o.s, 'mbx_backlog')!, /ten cases cleared, one line each/); assert.equal(st(o.s, 'mbx_t04'), 'done:3');
  morning(o.s); assert.equal(logged(o.s, /Short answers today\. Ask for the long ones\./), 1);
});

t('T04: a board read before the quest existed counts when it begins', () => {
  const s = doneT03(); use(s, 'mbx_backlog');                  // the cases, read in passing
  setHour(s, 10); choose(s, 'tolan', 'too many folders'); assert.equal(st(s, 'mbx_t04'), 'active:1');
});

t('Tolan leaving: an open correction before its decision closes; after the decision the board carries it', () => {
  const a = toT03(); setHour(a, 10); choose(a, 'tolan', 'holding the work sheet'); a.story.flags.audit = 3; S.updateQuests(a);
  assert.equal(a.quests.mbx_t03.state, 'failed'); assert.equal(logged(a, /A Signature Without a Hand: Tolan has left/), 1);
  const b = doneT03(); toT04Decision(b); choose(b, 'tolan', 'Fewer cases a day'); b.story.flags.audit = 2; S.updateQuests(b);
  assert.equal(b.quests.mbx_t04.state, 'active'); morning(b); use(b, 'mbx_backlog'); assert.equal(b.quests.mbx_t04.state, 'done');
});

t('Petch is met only at his bench in his working hours', () => {
  const s = toT03(); setHour(s, 10); choose(s, 'tolan', 'holding the work sheet'); choose(s, 'tolan', 'If you sign');
  for (const h of [6, 7, 18, 21]) { setHour(s, h); assert.ok(!keyOf(s, 'petch', 'How would you like'), `${h}:00`); }
  setHour(s, 8); assert.ok(keyOf(s, 'petch', 'How would you like'));
  assert.equal(day(s) > 0, true);
});

console.log(`${passed} passed`);
