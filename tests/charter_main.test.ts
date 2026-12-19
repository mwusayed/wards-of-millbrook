// The Charter of the Living, N08 batch A: the central investigation M03–M05. Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { SLUICE_STEPS } from '../src/sim/charter_main';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01, playM02 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
function previewsPure(s: GameState, npcs: string[]) {
  for (const npc of npcs) for (const c of S.talkChoices(s, npc).filter(c => c.preview)) {
    const before = JSON.stringify(s); S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before, `${npc}: "${c.label}" changed something`);
  }
}
const toM03 = (ember?: string) => { const s = freePlay(); if (ember) s.story.ember = ember as any; playM01(s); playM02(s); morning(s, 10); return s; };
export function playM03(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'lira', 'replaying old orders'); use(s, 'mbx_m_stone'); assert.equal(st(s, 'mbx_m03'), 'active:1');
  choose(s, 'lira', 'safe service diagram'); use(s, 'mbx_m_switch'); assert.equal(st(s, 'mbx_m03'), 'active:3');
  choose(s, 'tolan', 'household was the mill-race order'); choose(s, 'tolan', opt === 1 ? 'Keep the Hale reference' : 'Cross-reference it'); assert.equal(st(s, 'mbx_m03'), 'done:5');
}
export function playM04(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'renn', 'wrong at the East Gate'); use(s, 'mbx_m_divboard'); use(s, 'mbx_m_branches'); assert.equal(st(s, 'mbx_m04'), 'active:1');
  choose(s, 'hobb', 'Brookfield need'); choose(s, 'renn', 'patrol need'); assert.equal(st(s, 'mbx_m04'), 'active:2');
  choose(s, 'renn', opt === 1 ? 'Start upstream' : 'Start at the crossing'); assert.equal(st(s, 'mbx_m04'), 'done:3');
}
export function playM05(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'lira', 'help me measure'); use(s, C.decision(s, 'mbx_m04') === 1 ? 'mbx_m_upstream' : 'mbx_m_ford'); assert.equal(st(s, 'mbx_m05'), 'active:1');
  choose(s, 'tolan', 'last inspected'); for (let i = 0; i < SLUICE_STEPS.length; i++) use(s, 'mbx_m_sluice'); assert.equal(st(s, 'mbx_m05'), 'active:3');
  choose(s, 'lira', opt === 1 ? 'Open a manual bypass' : 'Keep the channel isolated'); assert.equal(st(s, 'mbx_m05'), 'done:4');
}

t('M03: only after M02; the stone is read by day; both Ember histories are respected; no base quest or boss is touched', () => {
  const pre = freePlay(); playM01(pre); morning(pre, 10); assert.ok(!keyOf(pre, 'lira', 'replaying old orders'), 'gated on M02');
  for (const ember of ['tower', 'chapel']) {
    const s = toM03(ember); const base = JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_'))));
    choose(s, 'lira', 'replaying old orders');
    setHour(s, 22); assert.match(use(s, 'mbx_m_stone')!, /Come back by daylight/); assert.equal(st(s, 'mbx_m03'), 'active:0');
    setHour(s, 10); assert.match(use(s, 'mbx_m_stone')!, new RegExp(ember === 'tower' ? 'the Spire vault' : 'the chapel brazier'));
    assert.equal(s.story.ember, ember, 'the delivery is read, never changed');
    assert.match(use(s, 'mbx_m_switch')!, /leave it on RUN/); assert.ok(!C.knows(s, 'stoneTested'), 'no test before the diagram');
    choose(s, 'lira', 'safe service diagram'); assert.match(use(s, 'mbx_m_switch')!, /an error, not a chore/);
    assert.match(choose(s, 'tolan', 'household was the mill-race order'), /it isn't yours to answer for/);
    previewsPure(s, ['tolan']); choose(s, 'tolan', 'Cross-reference it');
    assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), base);
    morning(s, 19); assert.equal(logged(s, /steady amber bar/), 1);
  }
});

t('M03: Lira\'s public diagram at the counter is a slower but complete route', () => {
  const s = toM03(); choose(s, 'lira', 'replaying old orders'); use(s, 'mbx_m_stone');
  const t0 = s.minutes; choose(s, 'tolan', 'Lira\'s public diagram'); assert.equal(s.minutes - t0, 60); assert.ok(C.knows(s, 'diagramMatched'));
  use(s, 'mbx_m_switch'); choose(s, 'tolan', 'household was'); choose(s, 'tolan', 'Keep the Hale reference'); assert.equal(st(s, 'mbx_m03'), 'done:5');
});

t('M04→M05: two openings, the same critical facts, one exit; nobody in default; drinking water never at stake', () => {
  const ends: string[] = [];
  for (const opt of [1, 2] as const) {
    const s = toM03(); playM03(s); playM04(s, opt);
    morning(s, 10); choose(s, 'lira', 'help me measure');
    const wrong = use(s, opt === 1 ? 'mbx_m_ford' : 'mbx_m_upstream')!; assert.match(wrong, /nothing for you to measure|patrol crosses here at dawn/); assert.equal(st(s, 'mbx_m05'), 'active:0');
    const scene = use(s, opt === 1 ? 'mbx_m_upstream' : 'mbx_m_ford')!;
    assert.match(scene, opt === 1 ? /Hobb pulls a sodden plank/ : /With Renn's patrol you wade/); assert.match(scene, /BROOK CREW/);
    choose(s, 'tolan', 'last inspected'); assert.ok(C.knows(s, 'crewReassigned'));
    const mana = s.mana, k = s.stats.kills;
    for (let i = 0; i < SLUICE_STEPS.length; i++) use(s, 'mbx_m_sluice');
    assert.equal(s.mana, mana, 'no magic'); assert.equal(s.stats.kills, k);
    assert.match(use(s, 'mbx_m_divboard')!, /DEFAULT|default/);
    assert.match(choose(s, 'lira', 'Varley household in default'), /The protocol's model is/);
    choose(s, 'lira', 'Keep the channel isolated');
    ends.push(JSON.stringify(['blockedChannel', 'crewReassigned', 'unsafeIsolated', 'missingCrewFact'].map(f => [f, C.knows(s, f) || C.evidence(s, f) > 0])));
    assert.equal(s.quests.mbx_m05.state, 'done');
  }
  assert.equal(ends[0], ends[1], 'both perspectives reach the same facts and exit');
  const h = toM03(); playM03(h); morning(h, 10); choose(h, 'renn', 'wrong at the East Gate'); use(h, 'mbx_m_divboard'); use(h, 'mbx_m_branches'); choose(h, 'hobb', 'Brookfield need'); choose(h, 'renn', 'patrol need');
  assert.match(choose(h, 'renn', 'drinking water meanwhile'), /drinking reserve is fenced off/);
  choose(h, 'renn', 'Let it hold'); assert.match(use(h, 'mbx_m_divboard')!, /Holding arrangement: nothing changed\. Drinking reserve untouched/);
  for (let i = 0; i < 3; i++) morning(h); assert.equal(h.quests.mbx_m04.state, 'active', 'declining leaves a holding arrangement; nothing fails');
});

t('M05: the hand controls are ordered, untimed and survive a reload mid-sequence', () => {
  const s = toM03(); playM03(s); playM04(s, 2); morning(s, 10); choose(s, 'lira', 'help me measure'); use(s, 'mbx_m_ford'); choose(s, 'tolan', 'last inspected');
  assert.match(use(s, 'mbx_m_sluice')!, /1 of 3; take your time/);
  const o = deserialize(serialize(s, {}))!; for (let i = 0; i < 3; i++) morning(o.s, 10);   // walk away for days: no timer
  assert.match(use(o.s, 'mbx_m_sluice')!, /2 of 3/); assert.match(use(o.s, 'mbx_m_sluice')!, /Nobody is in default now/);
  previewsPure(o.s, ['lira']); choose(o.s, 'lira', 'Open a manual bypass'); morning(o.s);
  assert.equal(logged(o.s, /weekly inspection card has its first signature/), 1);
  const a = JSON.stringify(mbx(o.s)); morning(o.s); assert.equal(JSON.stringify(mbx(o.s)), a, 'consequences once');
});

console.log(`${passed} passed`);
