// The Charter of the Living, N05 batch A: Maren's care stories (mbx_ma01–mbx_ma04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { NPCS } from '../src/render/npcs';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;

function toMA01Decision(s: GameState) {
  setHour(s, 10); choose(s, 'maren', 'You look troubled'); assert.equal(st(s, 'mbx_ma01'), 'active:0');
  use(s, 'mbx_chapel_board'); assert.equal(st(s, 'mbx_ma01'), 'active:1');
  use(s, 'mbx_qr_door'); assert.equal(st(s, 'mbx_ma01'), 'active:2');
  choose(s, 'maren', 'quiet be offered on its own'); assert.equal(st(s, 'mbx_ma01'), 'active:3');
}
function playMA02(s: GameState, opt: 1 | 2 = 1) {
  setHour(s, 10); choose(s, 'maren', 'care bell'); use(s, 'mbx_chapel_board'); choose(s, 'tomlin', 'What do your lodgers say');
  assert.equal(st(s, 'mbx_ma02'), 'active:1');
  choose(s, 'maren', 'reminder that makes no sound'); choose(s, 'sera', 'marks the hour without a bell'); assert.equal(st(s, 'mbx_ma02'), 'active:2');
  choose(s, 'maren', opt === 1 ? 'Personal reminders' : 'Staffed rounds'); assert.equal(st(s, 'mbx_ma02'), 'done:3');
}
function toMA03Decision(s: GameState) {
  setHour(s, 10); choose(s, 'maren', 'new box of supplies'); use(s, 'mbx_donation'); assert.equal(st(s, 'mbx_ma03'), 'active:1');
  choose(s, 'sera', 'bandages another way'); assert.equal(st(s, 'mbx_ma03'), 'active:2');
  use(s, 'mbx_donation'); assert.equal(st(s, 'mbx_ma03'), 'active:3');
}
const toMA04 = (): GameState => { const s = freePlay(); playM01(s); toMA01Decision(s); choose(s, 'maren', 'Offer a quiet-room visit'); playMA02(s); toMA03Decision(s); choose(s, 'maren', 'Refuse the condition'); assert.equal(st(s, 'mbx_ma03'), 'done:4'); return s; };

t('MA01: the person stays anonymous, declines every blessing and draught, and is still helped', () => {
  const s = freePlay(); playM01(s); toMA01Decision(s);
  const door = s.log.filter(l => /Through the door/.test(l.text)).map(l => l.text).join(' ') || CQ.useCharterProp(deserialize(serialize(s, {}))!.s, 'mbx_qr_door') || '';
  for (const n of NPCS) assert.ok(!door.includes(n.name.split(',')[0]), `the voice is not named (${n.name})`);
  assert.ok(C.heard(s, 'declinesTreatment'));
  assert.equal(S.talkChoices(s, 'maren').filter(c => /bless|draught|treat/i.test(c.label)).length, 0, 'nothing pushes care on them');
  const before = JSON.stringify(s);
  for (const c of S.talkChoices(s, 'maren').filter(c => c.preview)) S.chooseTalk(s, c.key);
  assert.equal(JSON.stringify(s), before);
  choose(s, 'maren', 'Ask Yara for a felt hood'); assert.equal(st(s, 'mbx_ma01'), 'done:4');
  morning(s); assert.equal(logged(s, /felt hood by the quiet room's door, no name on it/), 1);
  assert.match(use(s, 'mbx_chapel_board')!, /QUIET ROOM\. QUIET ONLY\./);
});

t('MA01: the quiet-room visit leaves a note the next day and asks nothing more of anyone', () => {
  const s = freePlay(); playM01(s); toMA01Decision(s); choose(s, 'maren', 'Offer a quiet-room visit');
  morning(s); assert.match(use(s, 'mbx_qr_door')!, /I left when I wanted to/);
});

t('MA02: both sides are heard without entering anyone\'s room; the quiet policy leaves nothing that needs the bell', () => {
  const s = freePlay(); playM01(s); toMA01Decision(s); choose(s, 'maren', 'Offer a quiet-room visit');
  setHour(s, 10); choose(s, 'maren', 'care bell');
  assert.match(choose(s, 'tomlin', 'What do your lodgers say'), /won't have you knocking on their doors/);
  use(s, 'mbx_chapel_board'); assert.equal(st(s, 'mbx_ma02'), 'active:1');
  choose(s, 'maren', 'reminder that makes no sound'); choose(s, 'sera', 'marks the hour without a bell');
  choose(s, 'maren', 'Personal reminders');
  for (const q of CQ.CHARTER_QUESTS) for (const stg of q.stages) {
    const tx = typeof stg.text === 'function' ? stg.text(s) : stg.text;
    assert.doesNotMatch(tx, /\b(hear|listen (for|to)|wait for|at) the (night |care )?bell\b|\bwhen the bell\b|\bbell rings at night\b/i, `${q.id}: ${tx}`);
  }
  morning(s); assert.equal(logged(s, /slept through till breakfast/), 1);
});

t('MA02: staffed rounds name their unpaid cost openly', () => {
  const s = freePlay(); playM01(s); toMA01Decision(s); choose(s, 'maren', 'Offer a quiet-room visit');
  setHour(s, 10); choose(s, 'maren', 'care bell'); use(s, 'mbx_chapel_board'); choose(s, 'tomlin', 'What do your lodgers say');
  choose(s, 'maren', 'reminder that makes no sound'); choose(s, 'sera', 'marks the hour without a bell');
  assert.match(choose(s, 'maren', 'And staffed rounds?'), /unpaid unless we find the coin/);
  choose(s, 'maren', 'Staffed rounds'); assert.equal(C.decision(s, 'mbx_ma02'), 2);
});

t('MA03: with no money, refusing the naming condition reaches a scheduled supply', () => {
  const s = freePlay(7, 0); playM01(s); toMA01Decision(s); choose(s, 'maren', 'Offer a quiet-room visit'); playMA02(s); toMA03Decision(s);
  assert.ok(!keyOf(s, 'maren', 'Accept the box under'), 'the audit option waits for the donor\'s own answer');
  choose(s, 'maren', 'Refuse the condition'); assert.equal(st(s, 'mbx_ma03'), 'done:4'); assert.equal(s.crowns, 0);
  morning(s); assert.match(use(s, 'mbx_chapel_board')!, /three lots a fortnight/);
});

t('MA03: the donor answers by morning; the no-names audit is then a real choice, recorded as theirs', () => {
  const s = freePlay(); playM01(s); toMA01Decision(s); choose(s, 'maren', 'Offer a quiet-room visit'); playMA02(s); toMA03Decision(s);
  const o = deserialize(serialize(s, {}))!; morning(o.s);
  assert.ok(C.heard(o.s, 'donorAgrees')); assert.equal(logged(o.s, /donor will accept an audit with no names/), 1);
  assert.match(use(o.s, 'mbx_donation')!, /I had not thought about what the names would do/);
  choose(o.s, 'maren', 'Accept the box under'); assert.equal(C.decision(o.s, 'mbx_ma03'), 1);
  morning(o.s); assert.match(use(o.s, 'mbx_chapel_board')!, /by date and count\. No names\./);
});

t('MA04: declining in the rehearsal completes it exactly as agreeing does', () => {
  for (const line of ['"No, thank you."', '"Yes, please."']) {
    const s = toMA04(); setHour(s, 10); choose(s, 'maren', 'Something is weighing on you');
    use(s, 'mbx_chapel_board'); assert.equal(st(s, 'mbx_ma04'), 'active:1');
    setHour(s, 13); choose(s, 'yara', 'plain way to say no'); assert.equal(st(s, 'mbx_ma04'), 'active:2');
    choose(s, 'maren', line); assert.equal(st(s, 'mbx_ma04'), 'active:3', line);
    choose(s, 'maren', line.includes('No') ? 'An independent reviewer' : 'A monthly public review'); assert.equal(st(s, 'mbx_ma04'), 'done:4');
    morning(s); assert.match(use(s, 'mbx_chapel_board')!, line.includes('No') ? /Complaints may go to Yara Fen/ : /Monthly public review of cases/);
  }
});

t('MA04: the approved summary is enough; nobody is asked to retell anything', () => {
  const s = toMA04(); setHour(s, 10); choose(s, 'maren', 'Something is weighing on you');
  const labels = ['maren', 'yara', 'tomlin', 'sera'].flatMap(n => S.talkChoices(s, n).map(c => c.label));
  assert.equal(labels.filter(l => /tell me (what|again)|what happened to you|retell/i.test(l)).length, 0);
  assert.match(use(s, 'mbx_chapel_board')!, /shared with the writer's agreement/);
});

t('Tomlin is met only in the Tankard\'s hours; the donation desk exists only once the box arrives', () => {
  const s = freePlay(); playM01(s); toMA01Decision(s); choose(s, 'maren', 'Offer a quiet-room visit'); setHour(s, 10); choose(s, 'maren', 'care bell');
  setHour(s, 7); assert.ok(!keyOf(s, 'tomlin', 'What do your lodgers say')); setHour(s, 23); assert.ok(!keyOf(s, 'tomlin', 'What do your lodgers say'));
  setHour(s, 8); assert.ok(keyOf(s, 'tomlin', 'What do your lodgers say'));
  assert.equal(CQ.charterProps(s).mbx_donation, false); assert.equal(CQ.useCharterProp(s, 'mbx_donation'), null);
});

console.log(`${passed} passed`);
