// The Charter of the Living, N09: the policy choice and the finale (mbx_m10–mbx_m12). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { POLICY_IDS, policy, FAULTS, SHUTDOWN_STEPS, PROJECTION_PARTS, projectionDown, projectionCheckpoint, projectionWanted, endingRecord, closingOptions, chooseClosing, AUTHORITY, type PolicyId } from '../src/sim/charter_finale';
import { setHour, morning, st, keyOf, choose, use, logged, mbx } from './charter_helpers';
import { toM08, playM08 } from './charter_flow';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
function toM10(firsthand: ('east' | 'west' | 'coast')[] = []) {
  const s = toM08(firsthand); playM08(s, 1); morning(s, 10);
  choose(s, 'brannic', 'ready to hear it'); use(s, 'mbx_m_hearing'); choose(s, 'brannic', 'Present the findings');
  choose(s, 'brannic', 'written objection on file'); choose(s, 'brannic', 'doesn\'t settle who pays'); use(s, 'mbx_m_hearing');
  if (!C.knows(s, 'charterPlanned') && st(s, 'mbx_m09') === 'active:3') choose(s, 'tolan', 'roles and budget');
  choose(s, 'brannic', 'Anonymised findings only'); assert.equal(st(s, 'mbx_m09'), 'done:5'); morning(s, 10); return s;
}
const name = (p: PolicyId) => ({ register: 'Custodial Register', consent: 'Household Consent', circuits: 'Separate Circuits', board: 'Living Charter board' })[p];
function playM10(s: GameState, p: PolicyId) {
  choose(s, 'brannic', 'board ready for a choice'); use(s, 'mbx_m_hearing'); assert.equal(st(s, 'mbx_m10'), 'active:1');
  choose(s, 'brannic', `Draft: ${name(p)}`); assert.equal(st(s, 'mbx_m10'), 'active:2');
  choose(s, 'brannic', 'Activate the drafted policy'); assert.equal(st(s, 'mbx_m10'), 'done:3'); assert.equal(policy(s), p);
}
function playM11(s: GameState, method: 1 | 2) {
  morning(s, 10); choose(s, 'lira', 'Something changed'); choose(s, 'lira', 'isolation plan'); choose(s, 'tolan', 'Assign the prepared');
  assert.equal(st(s, 'mbx_m11'), 'active:1');
  for (const f of FAULTS) use(s, f); assert.equal(st(s, 'mbx_m11'), 'active:2');
  choose(s, 'renn', method === 1 ? 'Contain the projection' : 'The ordered shutdown'); assert.equal(st(s, 'mbx_m11'), 'active:3');
  if (method === 1) { for (let i = 0; i < PROJECTION_PARTS; i++) { s.stats.kills++; projectionDown(s); } S.updateQuests(s); }   // FIXTURE: the render side's kills, through the same hook
  else for (let i = 0; i < SHUTDOWN_STEPS.length; i++) use(s, 'mbx_f_junction');
  use(s, 'mbx_f_junction'); assert.equal(st(s, 'mbx_m11'), 'done:4');
}
function playM12(s: GameState, closing = 3) {
  morning(s, 10); choose(s, 'tolan', 'Is it over'); use(s, 'mbx_m_hearing'); choose(s, 'sera', 'How has the week gone'); use(s, 'mbx_m_ledgers');
  assert.equal(st(s, 'mbx_m12'), 'active:1'); use(s, 'mbx_f_junction');
  assert.ok(chooseClosing(s, closing)); S.updateQuests(s); assert.equal(st(s, 'mbx_m12'), 'done:2');
}

t('M10: every policy is shown in full before commitment; drafts are free and reversible; reading changes nothing', () => {
  const s = toM10(); choose(s, 'brannic', 'board ready for a choice');
  const board = use(s, 'mbx_m_hearing')!; for (const p of POLICY_IDS) { assert.ok(board.includes(AUTHORITY[p].who) && board.includes(AUTHORITY[p].work) && board.includes(AUTHORITY[p].cost)); }
  assert.match(board, /safety floor/);
  const before = JSON.stringify(mbx(s)); for (let i = 0; i < 3; i++) use(s, 'mbx_m_hearing'); assert.equal(C.decision(s, 'mbx_m10'), 0, 'inspecting the board commits nothing');
  choose(s, 'brannic', 'Draft: Custodial Register'); for (const p of POLICY_IDS.slice(1)) choose(s, 'brannic', `Change the draft to ${name(p)}`);
  assert.equal(C.decision(s, 'mbx_m10'), 0, 'drafts commit nothing'); assert.equal(C.recall(s, 'draftPolicy'), 4);
  const pub = choose(s, 'brannic', 'public version of the draft'); assert.match(pub, /Activating it is permanent for this game/); assert.match(pub, /Who gains authority: a board of three/);
  void before;
});

t('M10: repeated confirm and a reload at the boundary give exactly one policy, written once', () => {
  const s = toM10(); choose(s, 'brannic', 'board ready for a choice'); use(s, 'mbx_m_hearing'); choose(s, 'brannic', 'Draft: Household Consent');
  const o = deserialize(serialize(s, {}))!;                                    // saved just before activating
  const k = keyOf(o.s, 'brannic', 'Activate the drafted policy')!; S.chooseTalk(o.s, k);
  assert.equal(policy(o.s), 'consent'); const snap = JSON.stringify(mbx(o.s)), c0 = o.s.crowns;
  const k2 = keyOf(o.s, 'brannic', 'Activate'); if (k2) S.chooseTalk(o.s, k2); S.updateQuests(o.s);
  assert.equal(JSON.stringify(mbx(o.s)), snap, 'a second confirm changes nothing'); assert.equal(o.s.crowns, c0, 'no double deduction');
  const r = deserialize(serialize(o.s, {}))!; assert.equal(policy(r.s), 'consent'); assert.ok(!keyOf(r.s, 'brannic', 'Activate'), 'nothing left to activate after a reload');
  assert.equal(Object.keys(r.s.story.flags).filter(f => f === 'mbx:d:mbx_m10').length, 1);
});

t('M11: faults stay fixed through a retreat; the checkpoint replays nothing and charges nothing; the projection is plain shades', () => {
  const s = toM10(); playM10(s, 'register'); morning(s, 10);
  choose(s, 'lira', 'Something changed'); choose(s, 'lira', 'isolation plan'); choose(s, 'tolan', 'Assign the prepared');
  assert.match(use(s, 'mbx_m_sluice')!, /register/); assert.match(use(s, 'mbx_m_sluice')!, /Fixed, and staying fixed/);
  use(s, 'mbx_m_stone'); use(s, 'mbx_m_protocol'); choose(s, 'renn', 'Contain the projection'); assert.ok(projectionWanted(s));
  s.stats.kills++; projectionDown(s); assert.equal(C.recall(s, 'projDown'), 1);
  const debt = s.debt, crowns = s.crowns; projectionCheckpoint(s);                                       // retreat
  assert.equal(C.recall(s, 'projDown'), 0); assert.equal(s.debt, debt); assert.equal(s.crowns, crowns); assert.equal(st(s, 'mbx_m11'), 'active:3');
  for (const f of FAULTS) assert.ok(C.knows(s, 'fault:' + f), 'fixed faults stay fixed'); assert.ok(C.knows(s, 'fourPolicies') && st(s, 'mbx_m09') === 'done:5', 'the hearing is not replayed');
  assert.equal(logged(s, /Checkpoint: you pulled back/), 1);
  for (let i = 0; i < PROJECTION_PARTS; i++) projectionDown(s); S.updateQuests(s); assert.match(use(s, 'mbx_f_junction')!, /Nothing was cut that people need/);
  assert.equal(st(s, 'mbx_m11'), 'done:4'); assert.equal(projectionWanted(s), false, 'no more pieces once isolated');
});

t('Eight scenarios: four policies × two methods keep services, base endings and the cleared debt; every ending has a cost and a benefit', () => {
  const rows: string[] = [];
  for (const p of POLICY_IDS) for (const m of [1, 2] as const) {
    const s = toM10(p === 'board' ? ['east', 'west'] : []); const ending = s.story.ending, ember = s.story.ember, censer = s.story.censer;
    playM10(s, p); playM11(s, m); playM12(s, (m === 1 ? 1 : 3));
    assert.equal(s.debt, 0); assert.equal(s.story.debtCleared, true, 'no scene restores a cleared debt');
    assert.equal(s.story.ending, ending); assert.equal(s.story.ember, ember); assert.equal(s.story.censer, censer); assert.equal(s.story.freePlay, true);
    const rec = endingRecord(s)!; assert.match(rec, /Benefit: .+\. Cost: .+\./); assert.match(rec, /drinking water, gate crossings and the clinic stayed open/);
    assert.match(rec, m === 1 ? /contained in a fight/ : /ordered shutdown/);
    assert.ok(C.open(s), 'free play continues');
    rows.push(`${p}/${m === 1 ? 'contain' : 'shutdown'}: ${policy(s)} ${s.debt} ${s.story.ending}`);
  }
  assert.equal(rows.length, 8);
});

t('M12: the board changes, a shop feels it, the regions write (or the record says nobody did), home closes; side chains after the end are acknowledged', () => {
  const s = toM10(['east']); playM10(s, 'circuits'); playM11(s, 2);
  morning(s, 10); choose(s, 'tolan', 'Is it over');
  assert.match(use(s, 'mbx_m_hearing')!, /under the Separate Circuits.*Still costing/);
  assert.match(choose(s, 'sera', 'How has the week gone'), /hand rota.*Costs the town more/);
  const reg = use(s, 'mbx_m_ledgers')!; assert.match(reg, /From Ashford, in Greta's hand/); assert.match(reg, /Fernhollow: the public record is unchanged; nobody there has written to you/);
  assert.match(use(s, 'mbx_m_home')!, /It asks for nothing\. There is no debt on it/);
  assert.equal(closingOptions(s).length, 3); assert.ok(chooseClosing(s, 2)); assert.equal(chooseClosing(s, 1), null, 'one closing');
  S.updateQuests(s); assert.equal(st(s, 'mbx_m12'), 'done:2'); assert.equal(s.inventory.stew >= 1, true, 'a bowl from the public meal');
  assert.match(use(s, 'mbx_m_home')!, /a public meal in the square/);
  // a previously untouched side chain, finished after the ending
  morning(s, 10); choose(s, 'sera', 'New awning'); use(s, 'mbx_awning'); use(s, 'mbx_grindcorner'); choose(s, 'dorran', 'brackets'); choose(s, 'sera', 'Two diverters');
  morning(s); assert.equal(logged(s, /Entered in the Separate Circuits's record: S04/), 1);
  morning(s); assert.equal(logged(s, /Entered in the Separate Circuits's record: S04/), 1, 'once');
});

console.log(`${passed} passed`);
