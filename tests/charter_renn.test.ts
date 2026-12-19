// The Charter of the Living, N05 batch C: Captain Renn's patrol stories (mbx_re01–mbx_re04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, day, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { CHARTER_SPOTS } from '../src/render/charter';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;

function playRE01(s: GameState, opt: 1 | 2 = 1) {
  setHour(s, 9); choose(s, 'renn', 'Is the roster right'); use(s, 'mbx_roster'); assert.equal(st(s, 'mbx_re01'), 'active:1');
  setHour(s, 18); choose(s, 'vole', 'Which hours keep going uncovered'); assert.equal(st(s, 'mbx_re01'), 'active:2');
  choose(s, 'renn', 'combined or moved'); choose(s, 'renn', opt === 1 ? 'Post the real coverage' : 'Fold the midday wall walk'); assert.equal(st(s, 'mbx_re01'), 'done:4');
}
function playRE02(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 9); choose(s, 'renn', 'Anything on the west lane'); use(s, 'mbx_lamp'); assert.equal(st(s, 'mbx_re02'), 'active:1');
  choose(s, 'fenn', 'Do you still take the west lane'); choose(s, 'petch', 'Did you use the west lane'); assert.equal(st(s, 'mbx_re02'), 'active:2');
  use(s, 'mbx_lookout'); assert.equal(st(s, 'mbx_re02'), 'active:3');
  choose(s, 'renn', opt === 1 ? 'Restore the lamp' : 'Mark the street as the night route'); assert.equal(st(s, 'mbx_re02'), 'done:4');
}
function toRE03Test(s: GameState) {
  setHour(s, 9); choose(s, 'renn', 'plan for the wicket'); use(s, 'mbx_wicket'); use(s, 'mbx_roster'); assert.equal(st(s, 'mbx_re03'), 'active:1');
  choose(s, 'maren', 'Who comes in by the wicket'); assert.equal(st(s, 'mbx_re03'), 'active:2');
}
const toRE03 = () => { const s = freePlay(); playM01(s); playRE01(s); playRE02(s); return s; };

t('RE01: reserve names never count as shifts stood, whatever is read first', () => {
  const s = freePlay(); playM01(s);
  const early = use(s, 'mbx_roster')!;                         // read before Renn asks
  assert.match(early, /twelve names/); assert.match(early, /seven guards between them/); assert.match(early, /Reserve names carry no shift entry/);
  setHour(s, 9); choose(s, 'renn', 'Is the roster right'); assert.equal(st(s, 'mbx_re01'), 'active:1', 'the earlier reading counts');
  setHour(s, 12); assert.ok(!keyOf(s, 'vole', 'uncovered'), 'Vole sleeps by day');
  setHour(s, 18); assert.doesNotMatch(choose(s, 'vole', 'uncovered'), /\b(Bren|Hal|Tam)\b/);
  choose(s, 'renn', 'combined or moved');
  const before = JSON.stringify(s); for (const c of S.talkChoices(s, 'renn').filter(c => c.preview)) S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before);
  choose(s, 'renn', 'Post the real coverage'); assert.match(use(s, 'mbx_roster')!, /Stood their shifts this week: seven/);
  morning(s); assert.equal(logged(s, /some of them are tired/), 1);
});

t('RE02: the survey needs no shot, its report is accepted, and the evidence survives a reload', () => {
  const s = freePlay(); playM01(s); playRE01(s);
  morning(s, 9); choose(s, 'renn', 'Anything on the west lane'); use(s, 'mbx_lamp');
  choose(s, 'fenn', 'Do you still take the west lane');
  const o = deserialize(serialize(s, {}))!;                    // as if driven off mid-quest: what was gathered stays
  assert.ok(C.evidence(o.s, 'lampBroken') && C.heard(o.s, 'fennDetour'));
  choose(o.s, 'petch', 'Did you use the west lane');
  const kills = o.s.stats.kills;
  assert.match(use(o.s, 'mbx_lookout')!, /Nobody needed a shot/); assert.equal(o.s.stats.kills, kills);
  assert.match(choose(o.s, 'renn', 'Mark the street as the night route'), /Good report/); assert.equal(st(o.s, 'mbx_re02'), 'done:4');
  morning(o.s); assert.match(use(o.s, 'mbx_lamp')!, /Night route/);
  for (const q of CQ.CHARTER_QUESTS.filter(q => q.id.startsWith('mbx_re'))) for (const stg of q.stages) for (const tk of stg.talks ?? []) assert.doesNotMatch(tk.label, /attack|fight|kill|shoot|lure|bait/i);
});

t('RE03: a posted request gives a bounded appointment; early, on time and missed all behave', () => {
  const s = toRE03(); toRE03Test(s);
  setHour(s, 10); const posted = use(s, 'mbx_roster')!; assert.match(posted, /11:00, good for two hours/);
  assert.match(use(s, 'mbx_wicket')!, /Nobody is here yet\. Your request on the board says 11:00/);
  setHour(s, 14); assert.match(use(s, 'mbx_wicket')!, /You missed the time/); assert.equal(st(s, 'mbx_re03'), 'active:2');
  assert.match(use(s, 'mbx_roster')!, /15:00, good for two hours/);
  setHour(s, 15); assert.match(use(s, 'mbx_wicket')!, /lets you through and back/); assert.equal(st(s, 'mbx_re03'), 'active:3');
});

t('RE03 open hours: outside them the request still works, at the wicket, without passing the gate', () => {
  const s = toRE03(); toRE03Test(s); setHour(s, 10); use(s, 'mbx_roster'); setHour(s, 11); use(s, 'mbx_wicket');
  choose(s, 'renn', 'Open, staffed hours'); assert.equal(st(s, 'mbx_re03'), 'done:4');
  setHour(s, 12); assert.match(use(s, 'mbx_wicket')!, /lets you through/, 'the earlier appointment still holds until 13:00');
  setHour(s, 14); assert.match(use(s, 'mbx_wicket')!, /The request still works/);
  assert.match(use(s, 'mbx_roster')!, /15:00, good for two hours/);
  setHour(s, 15); assert.match(use(s, 'mbx_wicket')!, /lets you through and back/);
  setHour(s, 18); assert.match(use(s, 'mbx_wicket')!, /stands open, a guard beside it/);
  morning(s); assert.equal(logged(s, /came in by the wicket after dark/), 1);
});

t('RE03 call-in: the bell works at any hour', () => {
  const s = toRE03(); toRE03Test(s); setHour(s, 10); use(s, 'mbx_roster'); setHour(s, 11); use(s, 'mbx_wicket');
  choose(s, 'renn', 'A call-in bell');
  for (const h of [2, 12, 23]) { setHour(s, h); assert.match(use(s, 'mbx_wicket')!, /Answered within a quarter hour/); }
});

t('RE04: nobody stands the gap unpaid; the handover is read once, a day later, without watching Renn all night', () => {
  for (const opt of [1, 2] as const) {
    const s = toRE03(); toRE03Test(s); setHour(s, 10); use(s, 'mbx_roster'); setHour(s, 11); use(s, 'mbx_wicket'); choose(s, 'renn', 'A call-in bell');
    setHour(s, 12); choose(s, 'renn', 'about to volunteer'); use(s, 'mbx_roster'); assert.equal(st(s, 'mbx_re04'), 'active:1');
    if (opt === 1) { setHour(s, 18); choose(s, 'vole', 'rested reserve'); } else choose(s, 'renn', 'What could wait a night');
    assert.equal(st(s, 'mbx_re04'), 'active:2');
    assert.ok(!S.talkChoices(s, 'renn').some(c => /I('ll| will) (stand|cover|take)/i.test(c.label)), 'the player is never asked to stand it');
    if (opt === 2) assert.ok(!keyOf(s, 'renn', 'Fund the short reserve'), 'funding waits for a rested reserve');
    choose(s, 'renn', opt === 1 ? 'Fund the short reserve shift' : 'Announce a reduced night'); assert.equal(st(s, 'mbx_re04'), 'active:3');
    const d = day(s);
    assert.doesNotMatch(use(s, 'mbx_roster')!, /Handover report/, 'not before the morning');
    s.minutes = (d + 2) * 1440 + 15 * 60; S.updateQuests(s);  // a day passes away from the gate
    const rep = use(s, 'mbx_roster')!; assert.match(rep, new RegExp(`Handover report, day ${d + 1}, 06:00`));
    assert.match(rep, opt === 1 ? /the reserve, paid from the approved budget/ : /rounds deferred, as posted/);
    assert.equal(st(s, 'mbx_re04'), 'done:4');
    const ho = () => Object.entries(mbx(s)).filter(([k]) => /handover/i.test(k));
    const keys = ho(); morning(s); use(s, 'mbx_roster'); S.updateQuests(s); assert.deepEqual(ho(), keys, 'recorded once');
    assert.match(use(s, 'mbx_roster')!, new RegExp(`Handover report, day ${d + 1}, 06:00`), 'still the same handover');
  }
});

t('RE04: met at the gate at six, Renn says she slept', () => {
  const s = toRE03(); toRE03Test(s); setHour(s, 10); use(s, 'mbx_roster'); setHour(s, 11); use(s, 'mbx_wicket'); choose(s, 'renn', 'A call-in bell');
  setHour(s, 12); choose(s, 'renn', 'about to volunteer'); use(s, 'mbx_roster'); choose(s, 'renn', 'What could wait a night'); choose(s, 'renn', 'Announce a reduced night');
  s.minutes = (day(s) + 1) * 1440 + 6 * 60 + 10; S.updateQuests(s);
  assert.match(choose(s, 'renn', 'Did you sleep'), /The whole night/); assert.equal(st(s, 'mbx_re04'), 'done:4');
});

t('low stamina and no sound: the lookout and the wicket need neither a climb nor hearing anything', () => {
  const s = freePlay(); playM01(s); playRE01(s);
  morning(s, 9); choose(s, 'renn', 'Anything on the west lane'); use(s, 'mbx_lamp'); choose(s, 'fenn', 'Do you still take'); choose(s, 'petch', 'Did you use');
  s.stamina = 0; assert.match(use(s, 'mbx_lookout')!, /Nobody needed a shot/); assert.equal(st(s, 'mbx_re02'), 'active:3');
  for (const q of CQ.CHARTER_QUESTS) for (const stg of q.stages) {
    const tx = typeof stg.text === 'function' ? stg.text(s) : stg.text;
    assert.doesNotMatch(tx, /\b(listen|hear the|when you hear)\b/i, `${q.id}: ${tx}`);
  }
});

t('a reduced night is posted honestly and keeps the gate and the wicket open to travel', () => {
  const s = toRE03(); toRE03Test(s); setHour(s, 10); use(s, 'mbx_roster'); setHour(s, 11); use(s, 'mbx_wicket'); choose(s, 'renn', 'A call-in bell');
  setHour(s, 12); choose(s, 'renn', 'about to volunteer'); use(s, 'mbx_roster'); choose(s, 'renn', 'What could wait a night');
  assert.match(choose(s, 'renn', 'And a reduced night?'), /The gate watch only/);
  choose(s, 'renn', 'Announce a reduced night');
  s.minutes = (day(s) + 1) * 1440 + 3 * 60; S.updateQuests(s);   // three in the morning of the reduced night
  assert.match(use(s, 'mbx_wicket')!, /Answered within a quarter hour/); assert.ok(keyOf(s, 'vole', 'rested reserve') !== undefined || C.onDuty(s, 'vole'), 'the gate watch is still there');
});

t('every Renn object is inside the palisade (z < 31.7); Renn and Vole keep their real hours', () => {
  for (const id of ['mbx_roster', 'mbx_lamp', 'mbx_lookout', 'mbx_wicket'] as const) assert.ok(CHARTER_SPOTS[id].at[1] < 31.7, id);
  const s = freePlay(); playM01(s);
  setHour(s, 5); assert.ok(!keyOf(s, 'renn', 'Is the roster right')); setHour(s, 23); assert.ok(!keyOf(s, 'renn', 'Is the roster right'));
  setHour(s, 6); assert.ok(keyOf(s, 'renn', 'Is the roster right'));
});

console.log(`${passed} passed`);
