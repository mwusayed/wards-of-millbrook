// The Charter of the Living, N10: the four repeatable public-work templates (mbx_k01–mbx_k04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, day, type GameState } from '../src/sim/state';
import * as G from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as W from '../src/sim/charter_work';
import { generateBoard } from '../src/sim/contracts';
import { freePlay, setHour, morning, st, keyOf, choose, use } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
/** FIXTURE (labelled): free play with the main chain done as far as each template needs; no regional places reached. */
function ready(upTo: 'm03' | 'm11' = 'm03', p = 1): GameState {
  const s = freePlay(11, 5);
  for (const q of ['mbx_m01', 'mbx_m02', 'mbx_m03', ...(upTo === 'm11' ? ['mbx_m04', 'mbx_m05', 'mbx_m06', 'mbx_m07', 'mbx_m08', 'mbx_m09', 'mbx_m10', 'mbx_m11'] : [])]) s.quests[q] = { stage: 9, state: 'done', startDay: 1, doneDay: 1 };
  if (upTo === 'm11') C.commit(s, 'mbx_m10', p);
  setHour(s, 10); return s;
}
const reload = (s: GameState) => deserialize(serialize(s, {}))!.s;
const vari = (s: GameState, n: number) => C.recall(s, `k${n}:var`) - 1;

t('K01: offered priced and disclosed; accepting names a stable instance; a free cancel before materials; one fee, ever, per instance', () => {
  const s = ready(), a = reload(s);
  choose(s, 'brannic', 'Any public repairs'); choose(a, 'brannic', 'Any public repairs');
  assert.equal(vari(s, 1), vari(a, 1), 'the same day and instance give the same job'); const r = W.REPAIRS[vari(s, 1)];
  const sheet = choose(s, 'brannic', 'Read me the order'); assert.match(sheet, new RegExp(`Fee ${r.fee} crowns`)); assert.match(sheet, /Materials: /); assert.match(sheet, /costs you nothing/);
  assert.equal(C.recall(s, 'k1:acc'), 0, 'reading commits nothing');
  choose(s, 'brannic', 'Withdraw'); assert.equal(st(s, 'mbx_k01'), 'none'); assert.equal(s.crowns, 5, 'no penalty');
  choose(s, 'brannic', 'Any public repairs'); choose(s, 'brannic', 'Accept this work order'); assert.equal(W.instanceId(s, 1), 'mbx_k01-1'); assert.equal(st(s, 'mbx_k01'), 'active:1');
  use(s, r.target); assert.equal(st(s, 'mbx_k01'), 'active:2'); assert.ok(!keyOf(s, 'brannic', 'Withdraw'), 'no free cancel after materials are used; progress kept');
  const saved = reload(s); use(s, r.target); assert.equal(st(s, 'mbx_k01'), 'active:3');
  const sign = W.REPAIRS[vari(s, 1)].client; if (!C.onDuty(s, sign)) setHour(s, 12);
  const before = s.crowns, k = keyOf(s, sign, 'Will you sign')!; S.chooseTalk(s, k); S.updateQuests(s);
  assert.equal(s.crowns - before, r.fee); assert.equal(st(s, 'mbx_k01'), 'done:4'); assert.ok(W.paid(s, 'mbx_k01-1'));
  S.chooseTalk(s, k); use(s, 'mbx_m_hearing'); S.updateQuests(s); assert.equal(s.crowns - before, r.fee, 'repeating the completion pays nothing');
  const again = reload(s); S.updateQuests(again); assert.equal(again.crowns - before, r.fee, 'a reload pays nothing');
  assert.equal(s.log.filter(l => /Receipt mbx_k01-1/.test(l.text)).length, 1, 'one receipt');
  void saved;
});

t('K01: a client who is not there: a public completion record, same fee; the target rests before it is offered again', () => {
  const s = ready(); choose(s, 'brannic', 'Any public repairs'); choose(s, 'brannic', 'Accept'); const r = W.REPAIRS[vari(s, 1)];
  use(s, r.target); use(s, r.target); setHour(s, 21); assert.ok(!C.onDuty(s, r.client), `${r.client} is not there at 21:00`); assert.ok(!keyOf(s, r.client, 'Will you sign'));
  const before = s.crowns; assert.match(use(s, 'mbx_m_hearing')!, /public completion record/); assert.equal(s.crowns - before, r.fee); assert.equal(st(s, 'mbx_k01'), 'done:4');
  const offered = new Set<string>();
  for (let d = 0; d < 3; d++) { morning(s, 10); if (!keyOf(s, 'brannic', 'Any public repairs')) continue; choose(s, 'brannic', 'Any public repairs'); offered.add(W.REPAIRS[vari(s, 1)].target); choose(s, 'brannic', 'Withdraw'); }
  assert.ok(!offered.has(r.target), `the repaired ${r.target} was offered again within ${W.COOLDOWN} days`);
});

t('K02: only open roads; a missed window is renegotiated free; proof pays once; the parcel is not an item and cannot be sold', () => {
  const s = ready(), seen = new Set<string>();
  for (let d = 0; d < 20; d++) { choose(s, 'brannic', 'Anything that needs carrying'); seen.add(W.DELIVERIES[vari(s, 2)].to); choose(s, 'brannic', 'Withdraw'); morning(s, 10); }
  assert.deepEqual([...seen], ['tomlin'], 'with no road reached, only the town delivery is generated');
  s.discovered.push('place:ashford');
  for (let d = 0; d < 20; d++) { choose(s, 'brannic', 'Anything that needs carrying'); seen.add(W.DELIVERIES[vari(s, 2)].to); choose(s, 'brannic', 'Withdraw'); morning(s, 10); }
  assert.ok(seen.has('greta') && !seen.has('hesk') && !seen.has('treloar'), [...seen].join());
  // a real one: fill the pack first; nothing about the job touches it
  for (const k of Object.keys(s.inventory)) (s.inventory as Record<string, number>)[k] = 9;
  const inv = JSON.stringify(s.inventory);
  do { choose(s, 'brannic', 'Anything that needs carrying'); if (W.DELIVERIES[vari(s, 2)].to === 'tomlin') break; choose(s, 'brannic', 'Withdraw'); morning(s, 10); } while (true);
  choose(s, 'brannic', 'Accept this manifest'); morning(s, 10); morning(s, 10);
  assert.ok(!keyOf(s, 'tomlin', 'A delivery for you'), 'past the window, no hand-over'); const c0 = s.crowns;
  choose(s, 'brannic', 'renegotiate'); assert.equal(s.crowns, c0, 'no charge for the delay');
  choose(s, 'tomlin', 'A delivery for you'); const k = keyOf(s, 'brannic', 'signed slip')!; S.chooseTalk(s, k); S.updateQuests(s);
  assert.equal(s.crowns - c0, 12); assert.equal(st(s, 'mbx_k02'), 'done:3');
  const r = reload(s); S.updateQuests(r); assert.equal(r.crowns, s.crowns); assert.equal(JSON.stringify(s.inventory), inv, 'the job never adds a saleable item');
});

t('K03: a broken-tool report cannot be closed by killing anything; the hostile one only by its own two animals; retreat keeps the clues', () => {
  const find = (want: string) => { const s = ready(); for (let i = 0; i < 40; i++) { choose(s, 'fenn', 'reporting trouble'); if (W.HAZARDS[vari(s, 3)].id === want) return s; choose(s, 'fenn', 'Withdraw'); morning(s, 12); } throw new Error('no ' + want); };
  const s = find('tool'); choose(s, 'fenn', 'Take the job'); use(s, 'mbx_k_clue1'); use(s, 'mbx_k_clue2'); assert.equal(st(s, 'mbx_k03'), 'active:2');
  for (let i = 0; i < 5; i++) { G.onKill(s, 'wolf', W.K03_TAG); G.onKill(s, 'wolf', null); W.hazardDown(s); } S.updateQuests(s);
  assert.equal(st(s, 'mbx_k03'), 'active:2', 'kills do not repair a split leg'); assert.equal(W.hazardWanted(s), 0, 'no animals for a broken tool');
  use(s, 'mbx_k_site'); use(s, 'mbx_k_site'); assert.equal(st(s, 'mbx_k03'), 'active:4');
  const c0 = s.crowns; choose(s, 'fenn', 'yard is usable'); assert.equal(s.crowns - c0, 24); assert.equal(st(s, 'mbx_k03'), 'done:5');
  const w = find('wolves'); choose(w, 'fenn', 'Take the job'); use(w, 'mbx_k_clue1'); use(w, 'mbx_k_clue2');
  assert.equal(W.hazardWanted(w), 2); assert.match(use(w, 'mbx_k_site')!, /not safe/);
  W.hazardDown(w); W.hazardRetreat(w); assert.equal(W.hazardWanted(w), 2, 'a retreat settles them'); assert.equal(C.recall(w, 'k3:clues'), 3, 'the clues stay read');
  G.onKill(w, 'wolf', null); S.updateQuests(w); assert.equal(W.hazardWanted(w), 2, 'an unrelated wolf does not count');
  W.hazardDown(w); W.hazardDown(w); S.updateQuests(w); assert.equal(st(w, 'mbx_k03'), 'active:3');
});

t('K04, after each of the four policies: the right maintainer offers and approves; nothing reopens the policy; a missing reviewer leaves a pending public record', () => {
  for (const p of [1, 2, 3, 4]) {
    const s = ready('m11', p), pol = W.APPROVER[(['register', 'consent', 'circuits', 'board'] as const)[p - 1]];
    choose(s, 'brannic', 'Is an inspection due'); const c = W.INSPECTIONS[vari(s, 4)];
    assert.match(choose(s, 'brannic', 'inspection sheet'), new RegExp(pol.sign));
    choose(s, 'brannic', 'Take the inspection'); for (const _ of c.checks) use(s, c.target); assert.equal(st(s, 'mbx_k04'), 'active:2');
    const who = pol.npc(s);
    for (const npc of ['tolan', 'lira', 'brannic', 'sera']) for (const x of S.talkChoices(s, npc)) assert.ok(!/policy|activate|draft/i.test(x.label), `nothing reopens M10: ${x.label}`);
    if (p % 2) { const k = S.talkChoices(s, who).find(x => /File/.test(x.label))!; S.chooseTalk(s, k.key); S.chooseTalk(s, k.key); S.updateQuests(s); }
    else { setHour(s, 21); assert.ok(!C.onDuty(s, who), `${who} is off duty at 21:00`); assert.match(use(s, 'mbx_m_hearing')!, /pending public record/); S.updateQuests(s); }
    assert.equal(st(s, 'mbx_k04'), 'active:3'); const c0 = s.crowns; use(s, c.target); use(s, c.target);
    assert.equal(s.crowns - c0, 15, 'one fee'); assert.equal(st(s, 'mbx_k04'), 'done:4'); assert.equal(C.decision(s, 'mbx_m10'), p, 'the policy is untouched');
    assert.equal(W.faultFound(reload(s)), W.faultFound(s), 'the result is the same after a reload');
  }
});

t('No reward loop: forty days of taking every job pays exactly one fee per finished instance, all within the existing contract scale', () => {
  const s = ready('m11', 2); let paidTotal = 0, done = 0, maxFee = 0;
  const board = generateBoard(day(s), 7), courier = board.filter(c => c.kind === 'courier').map(c => c.pay);
  for (let d = 0; d < 40; d++) {
    setHour(s, 10);
    if (keyOf(s, 'brannic', 'Any public repairs')) {
      choose(s, 'brannic', 'Any public repairs'); choose(s, 'brannic', 'Accept'); const r = W.REPAIRS[vari(s, 1)];
      use(s, r.target); use(s, r.target); const c0 = s.crowns; use(s, 'mbx_m_hearing'); use(s, 'mbx_m_hearing'); paidTotal += s.crowns - c0; done++; maxFee = Math.max(maxFee, r.fee);
      assert.ok(s.crowns - c0 === r.fee);
    }
    morning(s, 10);
  }
  const ids = Object.keys(s.story.flags).filter(k => k.startsWith('mbx:n:paid:mbx_k01-'));
  assert.equal(ids.length, done); assert.ok(done >= 10 && done <= 40, String(done)); assert.ok(paidTotal <= done * maxFee);
  assert.ok(Math.max(...W.REPAIRS.map(r => r.fee)) <= Math.min(...courier, 22), 'a repair pays no more than the cheapest courier notice');
  assert.ok(Math.max(...W.DELIVERIES.map(d => d.fee)) <= 42, 'deliveries stay inside the courier band');
});

console.log(`${passed} passed`);
