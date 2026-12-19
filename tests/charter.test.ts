// The Charter of the Living, N02: the adapter (src/sim/charter.ts) and the first slice (src/sim/charter_quests.ts):
// mbx_m01, mbx_m02, mbx_t01, mbx_t02, mbx_s01. Run: npm run test:charter
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newGame, serialize, deserialize, SAVE_KEY, day, hour, log, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import * as B from '../src/sim/balance';
import { NPCS } from '../src/render/npcs';
import { sourceStopAt } from '../src/sim/source';
import { ROUTINES } from '../src/sim/residents';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

const SHIPPED = C.CHARTER.enabled;
C.CHARTER.enabled = true;   // the shipped switch is checked separately below

/** FIXTURE (synthetic, labelled): a game past the true ending, in free play, on day 20 at 09:00, with no crowns. */
function freePlay(seed = 7, crowns = 0): GameState {
  const s = newGame(seed);
  for (const id of ['mq0', 'mq1', 'mq2', 'mq3', 'mq4']) s.quests[id] = { stage: 9, state: 'done', startDay: 0, doneDay: 1 };
  Object.assign(s.story, { wardsDone: true, debtCleared: true, freePlay: true, ember: 'tower', censer: 'chapel', ending: 'mixed' });
  s.debt = 0; s.gameover = null; s.crowns = crowns; s.minutes = 20 * 1440 + 9 * 60;
  S.updateQuests(s);
  return s;
}
const setHour = (s: GameState, h: number) => { s.minutes = day(s) * 1440 + h * 60; S.updateQuests(s); };
const morning = (s: GameState, h = 9) => { s.minutes = (day(s) + 1) * 1440 + h * 60; S.updateQuests(s); };
const st = (s: GameState, q: string) => s.quests[q] ? `${s.quests[q].state}:${s.quests[q].stage}` : 'none';
const keyOf = (s: GameState, npc: string, part: string) => S.talkChoices(s, npc).find(x => x.label.includes(part))?.key;
function choose(s: GameState, npc: string, part: string): string {
  const cs = S.talkChoices(s, npc), c = cs.find(x => x.label.includes(part));
  assert.ok(c, `no "${part}" with ${npc} at ${hour(s)}:00; offered: ${cs.map(x => x.label).join(' | ') || 'nothing'}`);
  return S.chooseTalk(s, c!.key);
}
function use(s: GameState, id: string) { const r = CQ.useCharterProp(s, id); S.updateQuests(s); return r; }
const logged = (s: GameState, re: RegExp) => s.log.filter(l => re.test(l.text)).length;
const mbx = (s: GameState) => Object.fromEntries(C.keys(s).sort().map(k => [k, s.story.flags[k]]));

// ── the slice, played through the game's own conversation and world-object calls ──
function playM01(s: GameState, opt: 1 | 2 = 1) {
  morning(s); assert.equal(st(s, 'mbx_m01'), 'active:0');
  use(s, 'mbx_receipt'); assert.equal(st(s, 'mbx_m01'), 'active:1');
  use(s, 'mbx_notice'); assert.equal(st(s, 'mbx_m01'), 'active:2');
  choose(s, C.clerk(s), 'Will you register it'); assert.equal(st(s, 'mbx_m01'), 'active:3');
  choose(s, C.clerk(s), opt === 1 ? 'Keep it at home. File' : 'Place it in public custody'); assert.equal(st(s, 'mbx_m01'), 'done:4');
}
function playM02(s: GameState, route: 'yara' | 'gate' = 'yara', publish = true) {
  morning(s); assert.equal(st(s, 'mbx_m02'), 'active:0');
  choose(s, 'brannic', 'wage entry'); choose(s, 'dorran', 'tool checkout'); assert.equal(st(s, 'mbx_m02'), 'active:1');
  setHour(s, 13);
  if (route === 'yara') choose(s, 'yara', 'how long someone');
  else { choose(s, 'yara', 'rather not ask'); setHour(s, 18); choose(s, 'vole', 'gate log show'); }   // Vole: the night watch from 17:30
  assert.equal(st(s, 'mbx_m02'), 'active:2');
  use(s, 'mbx_notice'); assert.equal(st(s, 'mbx_m02'), 'active:3');
  if (hour(s) >= 17) morning(s, 9);                                                                     // Brannic's desk: 08:00–17:00
  choose(s, 'brannic', publish ? 'Publish the correction' : 'seal the supporting note'); assert.equal(st(s, 'mbx_m02'), 'done:4');
}
function toT01Decision(s: GameState) {
  setHour(s, 10); choose(s, 'tolan', 'page that bothers him'); assert.equal(st(s, 'mbx_t01'), 'active:0');
  choose(s, 'brannic', 'original well-winch note'); use(s, 'mbx_toolmark'); assert.equal(st(s, 'mbx_t01'), 'active:1');
  choose(s, 'tolan', 'Here is the original'); assert.equal(st(s, 'mbx_t01'), 'active:2');
}
function playT02(s: GameState, staged = true) {
  setHour(s, 10); choose(s, 'tolan', 'Anything else the margins'); choose(s, 'tolan', 'Show me the two entries');
  setHour(s, 14); choose(s, 'sera', 'going to buy'); use(s, 'mbx_notice'); assert.equal(st(s, 'mbx_t02'), 'active:2');
  choose(s, 'tolan', staged ? 'Stage the settlement' : 'Arrange one approved'); assert.equal(st(s, 'mbx_t02'), 'done:3');
}
function toS01Decision(s: GameState) {
  setHour(s, 10); choose(s, 'bram', 'frowning at your stall');
  choose(s, 'brannic', 'old bread entry'); use(s, 'mbx_shelf'); assert.equal(st(s, 'mbx_s01'), 'active:1');
  choose(s, 'bram', 'Did the shelf settle'); choose(s, 'dorran', 'pay for a loaf'); assert.equal(st(s, 'mbx_s01'), 'active:2');
}

// ───────────────────────── save and gating ─────────────────────────
t('the save key and save version are unchanged', () => { assert.equal(SAVE_KEY, 'wards-of-millbrook-save-v1'); assert.equal(newGame(1).version, 5); });

t('the switch is on now the world objects exist (N03), and off means nothing is written', () => {
  assert.equal(SHIPPED, true);
  C.CHARTER.enabled = false;
  try {
    const s = freePlay(); for (let i = 0; i < 5; i++) morning(s);
    assert.deepEqual(C.keys(s), []); assert.ok(!Object.keys(s.quests).some(k => k.startsWith('mbx_')));
    assert.equal(CQ.useCharterProp(s, 'mbx_notice'), null); assert.deepEqual(C.keys(s), []);
  } finally { C.CHARTER.enabled = true; }
});

t('nothing starts before POST: debt cleared before the wards, wards without the debt, or the ending screen still up', () => {
  const cases: [string, (s: GameState) => void][] = [
    ['debt first', s => { s.story.wardsDone = false; }],
    ['wards, debt left', s => { s.story.debtCleared = false; s.debt = 40; }],
    ['true ending screen up', s => { s.gameover = 'won'; }],
    ['never continued', s => { s.story.freePlay = false; }],
  ];
  for (const [name, f] of cases) {
    const s = newGame(7); for (const id of ['mq0', 'mq1', 'mq2', 'mq3', 'mq4']) s.quests[id] = { stage: 9, state: 'done', startDay: 0, doneDay: 1 };
    Object.assign(s.story, { wardsDone: true, debtCleared: true, freePlay: true }); s.debt = 0; s.gameover = null; s.minutes = 20 * 1440 + 9 * 60;
    f(s); for (let i = 0; i < 4; i++) morning(s);
    assert.deepEqual(C.keys(s), [], name); assert.equal(st(s, 'mbx_m01'), 'none', name);
  }
});

t('the first scene waits for the next morning of free play', () => {
  const s = freePlay(); s.minutes = 20 * 1440 + 22 * 60; S.updateQuests(s);
  assert.equal(C.freeSince(s), 20); assert.equal(st(s, 'mbx_m01'), 'none');
  s.minutes = 21 * 1440 + 5 * 60; S.updateQuests(s); assert.equal(st(s, 'mbx_m01'), 'none');
  s.minutes = 21 * 1440 + 6 * 60; S.updateQuests(s); assert.equal(st(s, 'mbx_m01'), 'active:0');
  assert.equal(logged(s, /New quest: A Receipt for Warmth/), 1);
});

t('a game before POST never sees the expansion over many days', () => {
  const s = newGame(11);
  for (let d = 0; d < 6; d++) for (const h of [7, 12, 18, 23]) { s.minutes = d * 1440 + h * 60; S.updateQuests(s); }
  assert.deepEqual(C.keys(s), []); assert.ok(!Object.keys(s.quests).some(k => k.startsWith('mbx_')));
});

// ───────────────────────── the slice ─────────────────────────
t('the whole slice can be finished with zero crowns, and pays only its two fees', () => {
  const s = freePlay(7, 0);
  playM01(s); playM02(s); toT01Decision(s); choose(s, 'tolan', 'Amend it in your own hand'); playT02(s); toS01Decision(s); choose(s, 'brannic', 'Record the barter');
  for (const q of ['mbx_m01', 'mbx_m02', 'mbx_t01', 'mbx_t02', 'mbx_s01']) assert.equal(s.quests[q].state, 'done', q);
  assert.equal(s.crowns, B.MBX_FEE_M02 + B.MBX_FEE_T01);
  for (const id of CQ.objectiveIds()) assert.ok(C.done(s, id), `objective ${id} recorded`);
});

t('every commitment is acknowledged at once and shows one later consequence, from the next morning, once', () => {
  const s = freePlay(); playM01(s, 2);
  assert.equal(logged(s, /hearth catches at the first spark/), 1);
  assert.ok(!C.shown(s, 'm01'));
  setHour(s, 23); assert.ok(!C.shown(s, 'm01'), 'not the same day');
  s.minutes = (day(s) + 1) * 1440 + 7 * 60; S.updateQuests(s); assert.ok(!C.shown(s, 'm01'), 'not before 08:00');
  setHour(s, 8); assert.ok(C.shown(s, 'm01')); assert.equal(logged(s, /strongbox\. "Interesting seal/), 1);
  for (let i = 0; i < 3; i++) morning(s); assert.equal(logged(s, /Interesting seal/), 1);
});

t('opening and previewing a decision is pure', () => {
  const s = freePlay(); morning(s); use(s, 'mbx_receipt'); use(s, 'mbx_notice'); choose(s, 'tolan', 'Will you register it');
  assert.equal(st(s, 'mbx_m01'), 'active:3');
  const before = JSON.stringify(s);
  for (const npc of Object.keys(C.HOURS)) { S.talkChoices(s, npc); S.hasBusiness(s, npc); }
  S.tracked(s); CQ.charterProps(s);
  const previews = S.talkChoices(s, 'tolan').filter(c => c.preview);
  assert.equal(previews.length, 2);
  for (const c of previews) { assert.match(S.chooseTalk(s, c.key), /Nothing is written yet/); assert.match(S.chooseTalk(s, c.key), /Nothing is written yet/); }
  assert.equal(JSON.stringify(s), before);
  assert.equal(S.talkChoices(s, 'tolan').filter(c => c.commit).length, 2, 'each final choice is marked as a commitment');
  assert.ok(S.talkChoices(s, 'tolan').filter(c => c.commit).every(c => c.label.endsWith('(final)')));
});

t('repeated submissions cannot duplicate a reward or change a decision', () => {
  const s = freePlay(); playM01(s); toT01Decision(s);
  const amend = keyOf(s, 'tolan', 'Amend it in your own hand')!, cosign = keyOf(s, 'tolan', 'co-sign the correction')!;
  const c0 = s.crowns, n0 = S.flag(s, 'questDone');
  S.chooseTalk(s, amend); S.chooseTalk(s, amend); S.chooseTalk(s, cosign);   // a double click, then the other choice from the same open dialogue
  S.updateQuests(s); S.updateQuests(s);
  assert.equal(s.crowns - c0, B.MBX_FEE_T01); assert.equal(C.decision(s, 'mbx_t01'), 1); assert.equal(S.flag(s, 'questDone') - n0, 1);
  assert.equal(C.pay(s, 'mbx_t01', x => { x.crowns += 1000; }), false); assert.equal(s.crowns - c0, B.MBX_FEE_T01);
  const o = deserialize(serialize(s, {}))!; S.updateQuests(o.s); S.updateQuests(o.s);
  assert.equal(o.s.crowns - c0, B.MBX_FEE_T01); assert.equal(o.s.quests.mbx_t01.state, 'done');
});

t("outcomes are exclusive: a second commitment is refused and the first one's consequence stands", () => {
  const s = freePlay(); playM01(s); toS01Decision(s);
  const barter = keyOf(s, 'brannic', 'Record the barter')!, note = keyOf(s, 'brannic', 'Close it as it stands')!;
  S.chooseTalk(s, note); S.chooseTalk(s, barter);
  assert.equal(C.decision(s, 'mbx_s01'), 2); assert.equal(C.commit(s, 'mbx_s01', 1), false); assert.equal(C.decision(s, 'mbx_s01'), 2);
  morning(s); assert.equal(logged(s, /underlined "brave"/), 1); assert.equal(logged(s, /second shelf/), 0);
});

t('evidence gathered in reverse order completes the stage once', () => {
  const s = freePlay(); playM01(s); setHour(s, 10); choose(s, 'tolan', 'page that bothers him');
  use(s, 'mbx_toolmark'); assert.equal(st(s, 'mbx_t01'), 'active:0');
  choose(s, 'brannic', 'original well-winch note'); assert.equal(st(s, 'mbx_t01'), 'active:1');
  const k = mbx(s); S.updateQuests(s); use(s, 'mbx_toolmark'); S.updateQuests(s);
  assert.deepEqual(mbx(s), k); assert.equal(logged(s, /The Correct Copy: Bring both back to Tolan/), 1);
});

t('a legitimate earlier inspection counts when the quest reaches it; nothing comes from being near', () => {
  const s = freePlay();
  for (let i = 0; i < 3; i++) morning(s);                    // days pass in free play: no evidence, knowledge or claims appear
  assert.deepEqual(C.keys(s).filter(k => /^mbx:(e|k|w):/.test(k)), []);
  const s2 = freePlay(); morning(s2); use(s2, 'mbx_notice');  // the notice, looked at before M01 asks for it
  assert.equal(st(s2, 'mbx_m01'), 'active:0'); assert.ok(!C.done(s2, 'mbx_m01_seal'));
  use(s2, 'mbx_receipt'); assert.equal(st(s2, 'mbx_m01'), 'active:2', 'reading the receipt also completes the seal comparison');
  assert.equal(logged(s2, /seal on the receipt matches/), 1);
  const s3 = freePlay(); use(s3, 'mbx_toolmark');            // the winch mark, looked at before T01 (or even M01) existed
  assert.equal(C.evidence(s3, 'toolMark'), C.PROV.mark); assert.ok(!C.done(s3, 'mbx_t01_mark'));
  playM01(s3); setHour(s3, 10); choose(s3, 'tolan', 'page that bothers him'); assert.equal(st(s3, 'mbx_t01'), 'active:0');
  choose(s3, 'brannic', 'original well-winch note'); assert.equal(st(s3, 'mbx_t01'), 'active:1', 'the earlier look counts now');
  assert.ok(C.done(s3, 'mbx_t01_mark'));
});

t('recovery: the clerk issues a dated duplicate, and the hearth copy then has nothing more to give', () => {
  const s = freePlay(); morning(s);
  choose(s, 'tolan', 'filed copy of an old repair receipt'); assert.equal(C.evidence(s, 'receipt'), C.PROV.duplicate);
  assert.equal(st(s, 'mbx_m01'), 'active:1'); assert.equal(CQ.charterProps(s).mbx_receipt, false);
  assert.equal(CQ.useCharterProp(s, 'mbx_receipt'), null); assert.equal(C.evidence(s, 'receipt'), C.PROV.duplicate);
  assert.equal(S.talkChoices(s, 'tolan').filter(c => c.label.includes('filed copy')).length, 0);
});

t("the clerk role follows the audit; Tolan's own corrections need Tolan", () => {
  for (const [audit, who] of [[0, 'tolan'], [1, 'tolan'], [2, 'brannic'], [3, 'lira']] as const) {
    const s = freePlay(); s.story.flags.audit = audit;
    assert.equal(C.clerk(s), who); assert.equal(C.tolanHere(s), !S.tolanGone(s));
    playM01(s);
    setHour(s, 10); assert.equal(S.talkChoices(s, 'tolan').some(c => c.label.includes('page that bothers him')), who === 'tolan');
  }
});

t('if Tolan leaves mid-correction the task closes with a line, and the main quests carry on', () => {
  const s = freePlay(); playM01(s); setHour(s, 10); choose(s, 'tolan', 'page that bothers him');
  s.story.flags.audit = 2; S.updateQuests(s);
  assert.equal(s.quests.mbx_t01.state, 'failed'); assert.equal(logged(s, /Tolan has left the Counting House/), 1);
  S.updateQuests(s); assert.equal(logged(s, /Tolan has left the Counting House/), 1);
  playM02(s); assert.equal(s.quests.mbx_m02.state, 'done');
});

t("scenes are offered only in each person's working hours", () => {
  const s = freePlay(); playM01(s); morning(s, 7);
  assert.ok(!keyOf(s, 'brannic', 'wage entry'), 'Brannic before 08:00'); setHour(s, 8); assert.ok(keyOf(s, 'brannic', 'wage entry'));
  setHour(s, 17); assert.ok(!keyOf(s, 'brannic', 'wage entry'), 'Brannic from 17:00');
  setHour(s, 9); choose(s, 'brannic', 'wage entry'); choose(s, 'dorran', 'tool checkout');
  setHour(s, 11); assert.ok(!keyOf(s, 'yara', 'how long someone'), 'Yara before her market hours');
  setHour(s, 12); assert.ok(keyOf(s, 'yara', 'how long someone')); choose(s, 'yara', 'rather not ask');
  for (const h of [18, 23, 0, 3, 9]) { setHour(s, h); assert.ok(keyOf(s, 'vole', 'gate log show'), `Vole on the night watch at ${h}:00`); }
  for (const h of [10, 12, 15, 17]) { setHour(s, h); assert.ok(!keyOf(s, 'vole', 'gate log show'), `Vole is off watch (asleep at the barracks) at ${h}:00`); }
  s.minutes = day(s) * 1440 + 17 * 60 + 29; S.updateQuests(s); assert.ok(!keyOf(s, 'vole', 'gate log show'), 'not at 17:29');
  s.minutes += 1; S.updateQuests(s); assert.ok(keyOf(s, 'vole', 'gate log show'), 'from 17:30');
});

t("scene hours sit inside each person's real working time: a resident's protected work windows, else their own stops", () => {
  // the public working places, by person: market, store, forge, desk, counter, Spire steps, the South Gate
  const WORK: Record<string, [number, number][]> = {
    tolan: [[18.6, -10]], lira: [[-31.6, 22]], brannic: [[9.2, -11]], bram: [[-7, 6.4]],
    sera: [[-6, 2.6], [2, 3], [-5, 2.4]], dorran: [[26.2, 17.6]], yara: [[-9.2, 3.4]], vole: [[-1.8, 30.5]],
  };
  for (const [npc, [a, b]] of Object.entries(C.HOURS)) {
    const def = NPCS.find(n => n.id === npc); assert.ok(def, npc);
    const life = ROUTINES[npc];
    for (let m = a * 60; m < b * 60; m += 15) {
      if (life) {   // the resident's own day: the minute must fall in a protected work window at one of their working stops
        const w = life.work.find(w => (m >= w.from && m < w.to) || (m + 1440 >= w.from && m + 1440 < w.to) || (m - 1440 >= w.from && m - 1440 < w.to));
        assert.ok(w, `${npc} at ${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')} is not in a work window`);
        const stop = w!.anchor.startsWith('stop:') ? def!.stops[Number(w!.anchor.slice(5))] : sourceStopAt(def!.stops, Math.floor(m / 60) % 24);
        assert.ok(WORK[npc].some(([x, z]) => Math.hypot(stop.x - x, stop.z - z) < 0.5), `${npc}: window ${w!.anchor} is at (${stop.x}, ${stop.z})`);
      } else {
        const p = sourceStopAt(def!.stops, Math.floor(m / 60) % 24);
        assert.ok(WORK[npc].some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 0.5), `${npc} at ${Math.floor(m / 60)}:00 is at (${p.x}, ${p.z})`);
      }
    }
  }
  assert.equal(C.hoursText('vole'), 'the South Gate, on the night watch, 17:30–10:00');
  for (const q of CQ.CHARTER_QUESTS) for (const o of [q.offer, ...q.stages.flatMap(x => x.talks ?? [])]) if (o) assert.ok(C.HOURS[o.npc], `${q.id}: ${o.npc} has hours`);
});

// ───────────────────────── interruption and reload ─────────────────────────
t('an interrupted commitment leaves no trace, and the retry after a reload commits once', () => {
  const s = freePlay(); playM01(s); toS01Decision(s);
  for (let i = 0; i < 130; i++) log(s, 'filler ' + i);       // a full log, so a rollback must restore its head too
  const snap = JSON.stringify(s);
  assert.throws(() => C.commit(s, 'mbx_s01', 1, x => { x.crowns += 50; x.inventory.bread += 3; C.learn(x, 'half'); log(x, 'half way'); throw new Error('power cut'); }), /power cut/);
  assert.equal(JSON.stringify(s), snap);
  const o = deserialize(serialize(s, {}))!; S.updateQuests(o.s);
  assert.equal(C.decision(o.s, 'mbx_s01'), 0); assert.equal(st(o.s, 'mbx_s01'), 'active:2');
  const bread = o.s.inventory.bread; choose(o.s, 'brannic', 'Record the barter');
  assert.equal(st(o.s, 'mbx_s01'), 'done:3'); assert.equal(o.s.inventory.bread - bread, 1);
});

t('a commitment saved before the quest moved on is finished once after a reload', () => {
  const s = freePlay(); playM01(s); toS01Decision(s);
  const bread = s.inventory.bread;
  assert.ok(C.commit(s, 'mbx_s01', 1));                       // the choice ran; the save happened before any quest update
  let o = deserialize(serialize(s, {}))!; S.updateQuests(o.s);
  assert.equal(st(o.s, 'mbx_s01'), 'done:3'); assert.equal(o.s.inventory.bread - bread, 1);
  o = deserialize(serialize(o.s, {}))!; S.updateQuests(o.s); S.updateQuests(o.s);
  assert.equal(o.s.inventory.bread - bread, 1); assert.equal(C.decision(o.s, 'mbx_s01'), 1);
});

t('a reload mid-quest keeps every kind of expansion state, and the quest finishes from there', () => {
  const s = freePlay(); morning(s); use(s, 'mbx_notice'); use(s, 'mbx_receipt');
  const o = deserialize(serialize(s, { where: 'town' }))!;
  assert.deepEqual(mbx(o.s), mbx(s)); assert.equal(st(o.s, 'mbx_m01'), 'active:2');
  choose(o.s, 'tolan', 'Will you register it'); choose(o.s, 'tolan', 'Keep it at home. File'); assert.equal(st(o.s, 'mbx_m01'), 'done:4');
});

t('missing optional evidence reads as unknown, and each path still reads right', () => {
  const s = freePlay(); playM01(s); playM02(s, 'gate', false);
  assert.equal(C.evidence(s, 'hour'), C.PROV.gateLog); assert.equal(C.knows(s, 'thirdHour'), false, 'sealed: the reason was not published');
  assert.equal(C.evidence(s, 'nonesuch'), 0); assert.equal(C.knows(s, 'nonesuch'), false); assert.equal(C.heard(s, 'nonesuch'), false);
  morning(s); assert.equal(logged(s, /forge bell has been quiet all week/), 1);
  const y = freePlay(); playM01(y); playM02(y, 'yara', false); morning(y); assert.equal(logged(y, /You kept the note sealed/), 1);
  const p = freePlay(); playM01(p); playM02(p, 'yara', true); assert.ok(C.knows(p, 'thirdHour')); morning(p); assert.equal(logged(p, /bridge was never counted/), 1);
});

t('the expansion never touches the ending, the debt, the stones, the audit or reputation', () => {
  const s = freePlay(); s.story.flags.audit = 1;
  const base = () => JSON.stringify({ e: S.ending(s).id, t: S.ending(s).title, debt: s.debt, story: { ...s.story, flags: undefined }, audit: s.story.flags.audit, f: s.factions, mq: ['mq0', 'mq1', 'mq2', 'mq3', 'mq4'].map(q => s.quests[q]) });
  const b0 = base();
  playM01(s); playM02(s); toT01Decision(s); choose(s, 'tolan', 'co-sign'); playT02(s, false); toS01Decision(s); choose(s, 'brannic', 'Close it as it stands');
  for (let i = 0; i < 2; i++) morning(s);
  assert.equal(base(), b0);
});

// ───────────────────────── a real old save ─────────────────────────
const FIX = 'tests/fixtures/charter-post-v5.json';
t('old saves from the shipped build load with debt, inventory, base quests, deliveries and ending intact', () => {
  const fx = JSON.parse(fs.readFileSync(FIX, 'utf8'));
  const free = JSON.stringify(fx.free), won = JSON.stringify(fx.won);
  const v4 = JSON.parse(free); v4.s.version = 4; const v4s = JSON.stringify(v4);
  for (const [name, json] of [['won screen', won], ['free play', free], ['v4 shape', v4s]] as const) {
    const o = deserialize(json); assert.ok(o, name); const s = o!.s, raw = JSON.parse(json).s;
    assert.equal(s.version, 5, name); assert.equal(s.debt, raw.debt); assert.deepEqual(s.inventory, raw.inventory);
    assert.equal(s.story.ember, raw.story.ember); assert.equal(s.story.censer, raw.story.censer); assert.equal(s.story.ending, raw.story.ending);
    for (const q of Object.keys(raw.quests)) assert.deepEqual(s.quests[q], raw.quests[q], `${name} ${q}`);
    assert.deepEqual(C.keys(s), [], `${name}: nothing of the expansion before the first update`);
    const endingBefore = S.ending(s).id;
    S.updateQuests(s);
    if (name === 'won screen') assert.deepEqual(C.keys(s), [], 'the ending screen is still up');
    else assert.deepEqual(C.keys(s), ['mbx:fp'], `${name}: only the free-play day is noted`);
    assert.equal(S.ending(s).id, endingBefore);
  }
});

t('the real old save plays the slice, and its own state stays as it was', () => {
  const fx = JSON.parse(fs.readFileSync(FIX, 'utf8'));
  const s = deserialize(JSON.stringify(fx.free))!.s; S.updateQuests(s);
  const keep = JSON.stringify({ debt: s.debt, ember: s.story.ember, censer: s.story.censer, ending: S.ending(s).id, title: S.ending(s).title, f: s.factions,
    base: Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_'))) });
  const inv = { ...s.inventory }, crowns = s.crowns;
  playM01(s); playM02(s); toS01Decision(s); choose(s, 'brannic', 'Record the barter');
  assert.equal(JSON.stringify({ debt: s.debt, ember: s.story.ember, censer: s.story.censer, ending: S.ending(s).id, title: S.ending(s).title, f: s.factions,
    base: Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_'))) }), keep);
  assert.equal(s.crowns - crowns, B.MBX_FEE_M02); assert.deepEqual({ ...s.inventory, bread: s.inventory.bread - 1 }, inv);
});

console.log(`${passed} passed`);
