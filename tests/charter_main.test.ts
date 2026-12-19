// The Charter of the Living, N08 batch A: the central investigation M03–M05. Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { SLUICE_STEPS, OPEN_ORDERS, regionalEvidence, livingCharterSupport, POLICIES } from '../src/sim/charter_main';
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


export function toM06(ember = 'tower', censer = 'chapel', m02: 'publish' | 'seal' = 'publish') {
  const s = freePlay(); s.story.ember = ember as any; s.story.censer = censer as any; playM01(s); playM02(s, 'yara', m02 === 'publish'); morning(s, 10);
  playM03(s); playM04(s, 1); playM05(s, 1); morning(s, 10); return s;
}
export function playM06(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'brannic', 'what the ward protocol is for'); use(s, 'mbx_m_archive'); choose(s, 'aldric', 'settling the wards change');
  choose(s, 'brannic', 'Can we show it that'); choose(s, 'brannic', opt === 1 ? 'A supervised one-hour read' : 'Keep it offline'); use(s, 'mbx_m_protocol');
  assert.equal(st(s, 'mbx_m06'), 'done:5');
}
const allText = (s: GameState) => [...s.log.map(l => l.text), ...Object.keys(CQ.charterProps(s)).map(id => { const c = JSON.parse(JSON.stringify(s)); return CQ.useCharterProp(c, id) ?? ''; }),
  ...['brannic', 'aldric', 'tolan', 'lira', 'maren', 'renn'].flatMap(n => S.talkChoices(s, n).map(c => { const c2 = JSON.parse(JSON.stringify(s)); return S.chooseTalk(c2, c.key); }))].join('\n');

t('M06: Aldric\'s account follows the real deliveries, all four; the hedge staff is an observation, never a charge', () => {
  const cases: [string, string, RegExp][] = [['tower', 'tower', /Both stones sit in my vault/], ['chapel', 'chapel', /chapel brazier/], ['kept', 'kept', /unregistered ward equipment.*An observation, not a charge/s], ['tower', 'chapel', /One stone in my vault, one in the chapel/]];
  for (const [e, c, re] of cases) {
    const s = toM06(e, c); choose(s, 'brannic', 'what the ward protocol is for');
    assert.match(use(s, 'mbx_m_archive')!, /no keeper of the wards be left unpaid/);
    assert.match(choose(s, 'aldric', 'settling the wards change'), re); assert.equal(s.story.ember, e); assert.equal(s.story.censer, c);
  }
});

t('M06: the care example comes from the main line, even when M02\'s reason was sealed; nothing private is read', () => {
  const s = toM06('tower', 'chapel', 'seal'); assert.ok(!C.knows(s, 'thirdHour'), 'FIXTURE route: the reason was sealed');
  choose(s, 'brannic', 'what the ward protocol is for'); use(s, 'mbx_m_archive'); choose(s, 'aldric', 'settling the wards change');
  assert.match(choose(s, 'brannic', 'Can we show it that'), /its reason sealed in my drawer as the worker asked/);
  previewsPure(s, ['brannic']); assert.match(choose(s, 'brannic', 'private business'), /never been given anyone's private life/);
});

t('M06: after offline transcription, no later scene states what only the supervised read could know', () => {
  const off = toM06(); playM06(off, 2); morning(off, 10);
  choose(off, 'brannic', 'What else does the hearing need'); for (let i = 0; i < 3; i++) use(off, 'mbx_m_ledgers'); choose(off, 'brannic', 'people still argue about'); morning(off);
  assert.doesNotMatch(allText(off), new RegExp(`${OPEN_ORDERS} open orders`)); assert.match(use(off, 'mbx_m_protocol')!, /WHO DID THE WORK/);
  const on = toM06(); playM06(on, 1); morning(on); assert.match(allText(on), new RegExp(`${OPEN_ORDERS} open orders`));
});

t('M07: from POST with no optional quest, three public-record dossiers, marked as record, not testimony', () => {
  const s = toM06(); playM06(s); morning(s, 10);
  choose(s, 'brannic', 'What else does the hearing need');
  for (const re of [/Ashford/, /Fernhollow/, /Gullhaven/]) assert.match(use(s, 'mbx_m_ledgers')!, re);
  assert.match(use(s, 'mbx_m_ledgers')!, /already have all three: public record, public record, public record/);
  assert.equal(st(s, 'mbx_m07'), 'active:1'); assert.match(choose(s, 'brannic', 'people still argue about'), /nobody will pretend you were there/);
  assert.equal(st(s, 'mbx_m07'), 'done:2');
  for (const e of regionalEvidence(s)) { assert.equal(e.firsthand, false); assert.match(e.text, /no firsthand testimony/); }
  const optional = Object.keys(s.quests).filter(k => /^mbx_(e|w|co)\d/.test(k)); assert.deepEqual(optional, [], 'no regional quest was started');
});

t('M07: completed regional agreements count as firsthand; a mix is marked as a mix', () => {
  const s = toM06(); playM06(s); morning(s, 10);
  // FIXTURE: the three regional chains (N07) completed with their first options
  for (const k of ['eastDossier', 'westDossier', 'coastDossier']) C.learn(s, k);
  for (const q of ['mbx_e03', 'mbx_e04', 'mbx_w04', 'mbx_co01', 'mbx_co02', 'mbx_co03']) s.story.flags['mbx:d:' + q] = 1;
  choose(s, 'brannic', 'What else does the hearing need'); S.updateQuests(s); assert.equal(st(s, 'mbx_m07'), 'active:1', 'nothing to read');
  assert.match(choose(s, 'brannic', 'people still argue about'), /All three with firsthand witnesses/);
  for (const e of regionalEvidence(s)) assert.equal(e.firsthand, true);
  const m = toM06(); playM06(m); morning(m, 10); C.learn(m, 'westDossier'); m.story.flags['mbx:d:mbx_w04'] = 2;   // FIXTURE: West only
  choose(m, 'brannic', 'What else does the hearing need'); use(m, 'mbx_m_ledgers'); use(m, 'mbx_m_ledgers');
  assert.match(choose(m, 'brannic', 'people still argue about'), /I'll mark which is which/);
});


export function toM08(firsthand: ('east' | 'west' | 'coast')[] = []) {
  const s = toM06(); playM06(s, 2); morning(s, 10);
  for (const k of firsthand) {   // FIXTURE: the named regional chains (N07) completed with their first options
    C.learn(s, `${k}Dossier`); for (const q of k === 'east' ? ['mbx_e03', 'mbx_e04'] : k === 'west' ? ['mbx_w04'] : ['mbx_co01', 'mbx_co02', 'mbx_co03']) s.story.flags['mbx:d:' + q] = 1;
  }
  choose(s, 'brannic', 'What else does the hearing need'); for (let i = 0; i < 3; i++) use(s, 'mbx_m_ledgers'); choose(s, 'brannic', 'people still argue about');
  assert.equal(st(s, 'mbx_m07'), 'done:2'); morning(s, 10); return s;
}
export function playM08(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'lira', 'test before it chooses'); choose(s, 'lira', opt === 1 ? 'Go with the central works crew' : 'Go with the east-row households');
  morning(s, 10); use(s, opt === 1 ? 'mbx_m_trialyard' : 'mbx_m_trialrow'); setHour(s, 17);
  use(s, opt === 1 ? 'mbx_m_trialrow' : 'mbx_m_trialyard'); morning(s, 10); choose(s, opt === 1 ? 'cael' : 'renn', opt === 1 ? 'drain job' : 'yard rail');
  choose(s, 'lira', 'what each trial was good at'); assert.equal(st(s, 'mbx_m08'), 'done:4');
}

t('M08: one reservation, moved not doubled when missed; one safety result across a reload; the other trial is fair and legible', () => {
  const s = toM08(); choose(s, 'lira', 'test before it chooses'); previewsPure(s, ['lira']);
  choose(s, 'lira', 'Go with the central works crew');
  assert.match(use(s, 'mbx_m_trialyard')!, /starts at 09:00/); assert.match(use(s, 'mbx_m_trialrow')!, /runs on its own/);
  morning(s, 18); assert.match(use(s, 'mbx_m_trialyard')!, /The trial day passed without you\. Nothing was left half-done/);
  assert.equal(Object.keys(s.story.flags).filter(k => k.includes('trialDay')).length, 1, 'one reservation key');
  morning(s, 10); assert.match(use(s, 'mbx_m_trialyard')!, /ladder: its feet stand on the yard's drain grate/);
  const o = deserialize(serialize(s, {}))!; const snap = JSON.stringify(mbx(o.s));
  assert.match(use(o.s, 'mbx_m_trialyard')!, /new and square/); assert.equal(JSON.stringify(mbx(o.s)), snap, 'one safety result, after a reload too');
  setHour(o.s, 17); assert.match(use(o.s, 'mbx_m_trialrow')!, /both houses told/);
  morning(o.s, 10); assert.match(choose(o.s, 'cael', 'drain job'), /better than the town ever did it/);
  assert.match(choose(o.s, 'lira', 'what each trial was good at'), /Neither a verdict/); assert.equal(st(o.s, 'mbx_m08'), 'done:4');
  morning(o.s); assert.equal(logged(o.s, /lanterns and drains/), 1);
});

t('M09 from POST with no optional quest: designated speakers, the public record, the planning task, and no false relationship', () => {
  const s = toM08(); playM08(s, 2); morning(s, 10);
  assert.equal(livingCharterSupport(s), false);
  choose(s, 'brannic', 'ready to hear it'); assert.match(use(s, 'mbx_m_hearing')!, /east: public record, west: public record, coast: public record/);
  const f = choose(s, 'brannic', 'Present the findings'); assert.match(f, /Maren speaks first/); assert.match(f, /read from the public record by the clerk/); assert.doesNotMatch(f, /firsthand/);
  assert.doesNotMatch(f, new RegExp(`${OPEN_ORDERS} open orders`), 'offline in M06: the supervised-only fact is not used');
  assert.match(choose(s, 'brannic', 'written objection on file'), /Who pays/);
  assert.match(choose(s, 'brannic', 'doesn\'t settle who pays'), /uncertainty admitted/);
  assert.match(use(s, 'mbx_m_hearing')!, /Custodial Register.*Household Consent.*Separate Circuits.*Living Charter board/s);
  assert.equal(st(s, 'mbx_m09'), 'active:3', 'nobody stands ready for the board: the planning task opens');
  assert.match(choose(s, 'tolan', 'roles and budget'), /Accountable, not volunteered/); assert.equal(st(s, 'mbx_m09'), 'active:4');
  previewsPure(s, ['brannic']); assert.match(choose(s, 'brannic', 'public testimony mean'), /no firsthand regional witnesses/);
  choose(s, 'brannic', 'Anonymised findings only'); assert.equal(st(s, 'mbx_m09'), 'done:5'); assert.ok(C.knows(s, 'fourPolicies'));
  for (const p of POLICIES) assert.match(p.text, /For:.*Against:/);
});

t('M09 with all three dossiers: firsthand witnesses, the board already supported, Aldric heard in person', () => {
  const s = toM08(['east', 'west', 'coast']); playM08(s, 1); morning(s, 10);
  assert.equal(livingCharterSupport(s), true);
  choose(s, 'brannic', 'ready to hear it'); use(s, 'mbx_m_hearing');
  const f = choose(s, 'brannic', 'Present the findings'); assert.match(f, /Captain Renn speaks first/); assert.match(f, /firsthand from Ashford; firsthand from Fernhollow; firsthand from Gullhaven/);
  assert.match(choose(s, 'aldric', 'Your objection'), /Forty years I paid/);
  assert.match(choose(s, 'brannic', 'Answer with the evidence'), /Fernhollow posted free passage first/);
  use(s, 'mbx_m_hearing'); assert.equal(st(s, 'mbx_m09'), 'active:4', 'no planning task needed');
  choose(s, 'brannic', 'Name the consenting firsthand witnesses'); assert.equal(st(s, 'mbx_m09'), 'done:5');
  morning(s); assert.equal(logged(s, /quote the witnesses by name/), 1);
});

console.log(`${passed} passed`);
