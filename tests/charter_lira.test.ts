// The Charter of the Living, N04: Lira's mapping stories (mbx_l01–mbx_l04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, day, hour, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;

function playL01(s: GameState, opt: 1 | 2 = 2) {
  setHour(s, 10); choose(s, 'lira', 'What are you measuring'); assert.equal(st(s, 'mbx_l01'), 'active:0');
  choose(s, 'fenn', 'Which way do people walk'); assert.equal(st(s, 'mbx_l01'), 'active:1');
  use(s, 'mbx_wetdip'); use(s, 'mbx_restlog'); assert.equal(st(s, 'mbx_l01'), 'active:2');
  choose(s, 'lira', 'Your line crosses a dip'); assert.equal(st(s, 'mbx_l01'), 'active:3');
  choose(s, 'lira', opt === 1 ? 'Publish the fastest route' : 'Make the street route the default'); assert.equal(st(s, 'mbx_l01'), 'done:4');
}
function playL02(s: GameState, opt: 1 | 2 = 2) {
  setHour(s, 10); choose(s, 'lira', 'Is the map finished'); use(s, 'mbx_instrument'); assert.equal(st(s, 'mbx_l02'), 'active:1');
  assert.ok(CQ.watchOffer(s).ok); assert.ok(CQ.watchCycle(s)); S.updateQuests(s); assert.equal(st(s, 'mbx_l02'), 'active:2');
  if (hour(s) >= 18) morning(s, 10);
  choose(s, 'dorran', 'Do you have its diagram'); assert.equal(st(s, 'mbx_l02'), 'active:3');
  choose(s, 'lira', opt === 1 ? 'sample every ten minutes' : 'hand check at each change'); assert.equal(st(s, 'mbx_l02'), 'done:4');
}
function toL03Decision(s: GameState) {
  setHour(s, 10); choose(s, 'lira', 'repair map from you'); use(s, 'mbx_maptable'); assert.equal(st(s, 'mbx_l03'), 'active:1');
  choose(s, 'maren', 'Who could it still hurt'); choose(s, 'cael', 'What on it should stay private'); assert.equal(st(s, 'mbx_l03'), 'active:2');
  use(s, 'mbx_drain'); assert.equal(st(s, 'mbx_l03'), 'active:3');
}
const toL04 = () => { const s = freePlay(); playM01(s); playL01(s); playL02(s); toL03Decision(s); choose(s, 'lira', 'Publish coarse service zones only'); assert.equal(st(s, 'mbx_l03'), 'done:4'); return s; };

/** Every text the expansion could show right now: stage lines, every reply and prop text (each on a copy, so nothing
 *  changes here), and the log. */
function allText(s: GameState): string[] {
  const out: string[] = s.log.map(l => l.text);
  for (const q of CQ.CHARTER_QUESTS) {
    for (const stg of q.stages) {
      out.push(typeof stg.text === 'function' ? stg.text(s) : stg.text);
      for (const tk of stg.talks ?? []) out.push(typeof tk.reply === 'function' ? tk.reply(s) : tk.reply, tk.label);
    }
    if (q.offer) out.push(typeof q.offer.reply === 'function' ? q.offer.reply(s) : q.offer.reply);
    out.push(q.blurb, q.rewardText ?? '', q.startLog ?? '');
  }
  for (const id of Object.keys(CQ.charterProps(s))) { const copy = deserialize(serialize(s, {}))!.s; out.push(CQ.useCharterProp(copy, id) ?? ''); }
  return out;
}

t('L01: the safe route alone is enough, measured from the dip\'s dry edge, even with no stamina left', () => {
  const s = freePlay(); playM01(s); setHour(s, 10); choose(s, 'lira', 'What are you measuring'); choose(s, 'fenn', 'Which way do people walk');
  s.stamina = 0; s.needs.fatigue = 95;                        // worn out: nothing here asks for a run, a jump or wading
  const dip = use(s, 'mbx_wetdip')!; assert.match(dip, /from its dry edge/i); assert.match(dip, /did not need to step in/);
  use(s, 'mbx_restlog'); assert.equal(st(s, 'mbx_l01'), 'active:2');
});

t('L01: previews and the delay are pure; each default shows its later sign and later hints keep the warning', () => {
  for (const opt of [1, 2] as const) {
    const s = freePlay(); playM01(s); setHour(s, 10); choose(s, 'lira', 'What are you measuring'); choose(s, 'fenn', 'Which way do people walk');
    use(s, 'mbx_wetdip'); use(s, 'mbx_restlog'); choose(s, 'lira', 'Your line crosses a dip');
    const before = JSON.stringify(s);
    for (const c of S.talkChoices(s, 'lira').filter(c => c.preview)) S.chooseTalk(s, c.key);
    assert.equal(JSON.stringify(s), before);
    choose(s, 'lira', opt === 1 ? 'Publish the fastest route' : 'Make the street route the default');
    assert.match(CQ.routeHint(s), /flooded after rain/);
    morning(s); assert.ok(C.shown(s, 'l01'));
    assert.match(use(s, opt === 1 ? 'mbx_wetdip' : 'mbx_restlog')!, opt === 1 ? /Floods after rain/ : /Rest here/);
    setHour(s, 10); choose(s, 'lira', 'Is the map finished');
    assert.match(S.describe(s, 'mbx_l02')!.lines[0], /flooded after rain/);
  }
});

t('L02: the watch is a stated 40 minutes of rest, offered only when it is due; saying no changes nothing', () => {
  const s = freePlay(); playM01(s); playL01(s); setHour(s, 10); choose(s, 'lira', 'Is the map finished');
  assert.equal(CQ.watchOffer(s).ok, false, 'not before the samples are read'); assert.equal(CQ.watchCycle(s), null);
  use(s, 'mbx_instrument');
  const offer = CQ.watchOffer(s); assert.deepEqual(offer, { ok: true, minutes: 40 });
  const before = JSON.stringify(s); assert.equal(CQ.useCharterProp(s, 'mbx_shelterbench'), null); assert.equal(JSON.stringify(s), before, 'opening the bench, then "Not now"');
  s.needs.fatigue = 5;                                         // fully rested: the evidence must still be there
  const m0 = s.minutes; assert.match(CQ.watchCycle(s)!, /jumps, holds/); assert.equal(s.minutes - m0, 40);
  S.updateQuests(s); assert.equal(st(s, 'mbx_l02'), 'active:2'); assert.equal(CQ.watchCycle(s), null, 'once is enough');
});

t('L02: both safeguards fit the watch\'s real changes; the kit is lent once', () => {
  for (const opt of [1, 2] as const) {
    const s = freePlay(); playM01(s); playL01(s); playL02(s, opt);
    assert.equal(C.evidence(s, 'calibrationKit'), C.PROV.original); S.updateQuests(s); assert.equal(C.paid(s, 'mbx_l02'), true);
    morning(s); assert.match(use(s, 'mbx_instrument')!, opt === 1 ? /every ten minutes/ : /signed at six, at two and at half past five/);
  }
});

t('L03: Maren names nobody\'s secrets; Cael says what stays private; the coarse map finds the drain', () => {
  const s = freePlay(); playM01(s); playL01(s); playL02(s); setHour(s, 10); choose(s, 'lira', 'repair map from you'); use(s, 'mbx_maptable');
  assert.ok(!keyOf(s, 'cael', 'What on it should stay private'), 'Cael is asked after Maren says who would be affected');
  const m = choose(s, 'maren', 'Who could it still hurt'); assert.doesNotMatch(m, /alone|lamp|\d{1,2}:\d{2}/);
  choose(s, 'cael', 'What on it should stay private'); assert.equal(st(s, 'mbx_l03'), 'active:2');
  assert.match(use(s, 'mbx_drain')!, /Nobody's evenings were needed/); assert.equal(st(s, 'mbx_l03'), 'active:3');
});

t('L03: a look at the drain before the coarse map existed is not a test of it', () => {
  const s = freePlay(); playM01(s); use(s, 'mbx_drain');      // passing by, long before Lira's question
  playL01(s); playL02(s); setHour(s, 10); choose(s, 'lira', 'repair map from you'); use(s, 'mbx_maptable');
  choose(s, 'maren', 'Who could it still hurt'); choose(s, 'cael', 'What on it should stay private');
  assert.equal(st(s, 'mbx_l03'), 'active:2'); use(s, 'mbx_drain'); assert.equal(st(s, 'mbx_l03'), 'active:3');
});

t('L03 coarse zones: nothing the expansion can show discloses the hidden household routine', () => {
  const s = toL04(); morning(s); setHour(s, 12);
  const texts = allText(s).filter(Boolean);
  assert.ok(texts.length > 150);
  for (const x of texts) {
    assert.doesNotMatch(x, /Cael[^.]*\b\d{1,2}:\d{2}\b/, x); assert.doesNotMatch(x, /east row[^.]*\b\d{1,2}:\d{2}\b/i, x);
    assert.doesNotMatch(x, /lamp goes out at|lives alone/i, x);
  }
  assert.match(CQ.useCharterProp(s, 'mbx_maptable')!, /zones and landmarks only/);
});

t('L03 detailed map: locked under written rules, and the later line says how it was used', () => {
  const s = freePlay(); playM01(s); playL01(s); playL02(s); toL03Decision(s); choose(s, 'lira', 'Keep the detailed map, locked');
  assert.ok(C.knows(s, 'mapAccessDetailed')); morning(s); assert.equal(logged(s, /access book at the Counting House has its first entry/), 1);
  assert.match(CQ.useCharterProp(s, 'mbx_maptable')!, /rolled and sealed/);
});

t('L04: the same correction twice gives one revision, one acknowledgment and no second reward', () => {
  const s = toL04(); setHour(s, 10); choose(s, 'lira', 'ready for the square');
  const first = use(s, 'mbx_mapboard')!; assert.match(first, /received/); assert.equal(st(s, 'mbx_l04'), 'active:1');
  const keys = mbx(s); const again = use(s, 'mbx_mapboard')!; assert.match(again, /already pinned, dated day/); assert.deepEqual(mbx(s), keys);
  choose(s, 'fenn', 'try the correction box'); assert.equal(st(s, 'mbx_l04'), 'active:2');
  choose(s, 'lira', 'A standing box, with Lira named'); assert.equal(st(s, 'mbx_l04'), 'active:3');
  assert.match(use(s, 'mbx_mapboard')!, /review comes on the next workday/); assert.equal(st(s, 'mbx_l04'), 'active:3');
  morning(s); const rev = use(s, 'mbx_mapboard')!; assert.match(rev, /Revision 1, dated day \d+/); assert.match(rev, /reviewed by Lira Voss/);
  assert.equal(st(s, 'mbx_l04'), 'done:4'); use(s, 'mbx_mapboard'); S.updateQuests(s);
  assert.equal(logged(s, /Revision|The town has a way to fix its map/), 1, 'one completion line'); assert.equal(C.paid(s, 'mbx_l04'), true);
});

t('L04: Renn can be the second user, and the public review route reads its own way after a reload', () => {
  const s = toL04(); setHour(s, 11); choose(s, 'lira', 'ready for the square'); use(s, 'mbx_mapboard');
  choose(s, 'renn', 'Would the Watch use the correction box'); choose(s, 'lira', 'Hold a public review');
  const o = deserialize(serialize(s, {}))!; morning(o.s);
  assert.match(use(o.s, 'mbx_mapboard')!, /Accepted at the public review/); assert.equal(st(o.s, 'mbx_l04'), 'done:4');
});

t('nobody is met outside their working hours: Fenn, Maren, Cael and Renn', () => {
  const s = freePlay(); playM01(s); setHour(s, 10); choose(s, 'lira', 'What are you measuring');
  setHour(s, 8); assert.ok(!keyOf(s, 'fenn', 'Which way do people walk'), 'Fenn before 09:00');
  setHour(s, 9); assert.ok(keyOf(s, 'fenn', 'Which way do people walk'));
  setHour(s, 23); assert.ok(!keyOf(s, 'fenn', 'Which way do people walk'), 'Fenn from 23:00');
  const r = toL04(); setHour(r, 10); choose(r, 'lira', 'ready for the square'); use(r, 'mbx_mapboard');
  setHour(r, 5); assert.ok(!keyOf(r, 'renn', 'Would the Watch use'), 'Renn before 06:00'); setHour(r, 23); assert.ok(!keyOf(r, 'renn', 'Would the Watch use'));
  setHour(r, 6); assert.ok(keyOf(r, 'renn', 'Would the Watch use'));
  assert.equal(day(r) > 0, true);
});

t('the map board appears only once Lira has a map to put up', () => {
  const s = freePlay(); playM01(s); assert.equal(CQ.charterProps(s).mbx_mapboard, false); assert.equal(CQ.useCharterProp(s, 'mbx_mapboard'), null);
  const r = toL04(); assert.equal(CQ.charterProps(r).mbx_mapboard, true);
});

console.log(`${passed} passed`);
