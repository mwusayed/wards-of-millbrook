// The Charter of the Living, N07 East: the Ashford leat (mbx_e01–mbx_e04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { allocate, ruleText, CLAIMS, LEAT_SHARES, eastDossier, type Claim } from '../src/sim/charter_east';
import { CHARTER_SPOTS } from '../src/render/charter';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
const EQ = ['mbx_e01', 'mbx_e02', 'mbx_e03', 'mbx_e04'];
function previewsPure(s: GameState, npcs: string[]) {
  for (const npc of npcs) for (const c of S.talkChoices(s, npc).filter(c => c.preview)) {
    const before = JSON.stringify(s); S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before, `${npc}: "${c.label}" changed something`);
  }
}
/** FIXTURE: M04 (built in N08) marked done, so the East chain is offered; the card's own prerequisite. */
const ready = () => { const s = freePlay(); playM01(s); s.quests.mbx_m04 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 }; setHour(s, 10); S.updateQuests(s); return s; };
function playE01(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'greta', 'bathhouse is half empty'); use(s, 'mbx_eg_mount'); use(s, 'mbx_eg_gauge'); assert.equal(st(s, 'mbx_e01'), 'active:1');
  choose(s, 'harl', 'allotment takes'); choose(s, 'greta', 'what the bathhouse gets'); choose(s, 'lira', 'compared with the new one'); assert.equal(st(s, 'mbx_e01'), 'active:2');
  choose(s, 'garrow', opt === 1 ? 'Suspend the complaint' : 'A provisional share'); assert.equal(st(s, 'mbx_e01'), 'done:3');
}
function playE02(s: GameState, opt: 1 | 2 = 2) {
  morning(s, 10); choose(s, 'tam', 'clear Ashford'); use(s, 'mbx_eg_lane'); choose(s, 'corwin', 'cross your yard'); use(s, 'mbx_eg_sluice'); assert.equal(st(s, 'mbx_e02'), 'active:2');
  choose(s, 'tam', opt === 1 ? 'The short crossing' : 'The longer public route'); assert.equal(st(s, 'mbx_e02'), 'active:3');
  morning(s, 10); if (opt === 2) { assert.match(use(s, 'mbx_eg_lane')!, /Work under way/); morning(s, 10); }
  assert.match(use(s, 'mbx_eg_lane')!, /The culvert is clear/); assert.equal(st(s, 'mbx_e02'), 'done:4');
}
function playE03(s: GameState, opt: 1 | 2 = 2) {
  morning(s, 10); choose(s, 'garrow', 'still lists the ore-wash'); choose(s, 'tam', 'Copper Hollow wash'); use(s, 'mbx_eg_board'); assert.equal(st(s, 'mbx_e03'), 'active:1');
  assert.match(use(s, 'mbx_eg_board')!, /posted for tomorrow/); morning(s, 10); assert.match(use(s, 'mbx_eg_board')!, /Nobody went below a minimum/);
  assert.equal(st(s, 'mbx_e03'), 'active:2'); choose(s, 'garrow', opt === 1 ? 'Emergency share first' : 'Every present household'); assert.equal(st(s, 'mbx_e03'), 'done:3');
}

t('E01: the old and new gauges do not compare; nothing allows a finding of theft; the rubbing stands in for the drowned scale', () => {
  const s = ready();
  choose(s, 'greta', 'bathhouse is half empty');
  assert.match(use(s, 'mbx_eg_gauge')!, /Reads from the new post/); assert.equal(st(s, 'mbx_e01'), 'active:0', 'the new gauge alone is not enough');
  assert.match(use(s, 'mbx_eg_mount')!, /rubbing of it/);
  setHour(s, 21); assert.ok(!keyOf(s, 'harl', 'allotment'), 'Harl is home by evening');
  setHour(s, 10); choose(s, 'harl', 'allotment takes'); choose(s, 'greta', 'what the bathhouse gets');
  assert.match(choose(s, 'lira', 'compared with the new one'), /A low reading now isn't a low flow then/);
  previewsPure(s, ['garrow']);
  assert.match(choose(s, 'garrow', 'did Harl take'), /Nothing here says so/);
  const all = CQ.CHARTER_QUESTS.filter(q => q.id === 'mbx_e01').flatMap(q => q.stages.flatMap(x => x.talks ?? []));
  for (const tk of all.filter(x => x.commit)) assert.doesNotMatch(tk.label, /theft|stole|guilty|fine Harl|punish/i);
  choose(s, 'garrow', 'Suspend the complaint'); assert.match(use(s, 'mbx_eg_board')!, /Uncertain, not guilty/);
  morning(s); assert.equal(logged(s, /names no one/), 1);
});

t('E02: refusing private access and taking the long way clears the same blockage; the sluice is closed first', () => {
  const s = ready(); playE01(s);
  morning(s, 10); assert.match(use(s, 'mbx_eg_sluice')!, /It's open/); assert.ok(!C.knows(s, 'leatIsolated'), 'nobody shuts the leat unasked');
  choose(s, 'tam', 'clear Ashford'); use(s, 'mbx_eg_lane');
  choose(s, 'corwin', 'cross your yard'); assert.match(use(s, 'mbx_eg_sluice')!, /Shut for clearing/);
  assert.equal(st(s, 'mbx_e02'), 'active:2'); previewsPure(s, ['tam', 'corwin']);
  const o = deserialize(serialize(s, {}))!; choose(o.s, 'tam', 'The longer public route');
  morning(o.s, 10); assert.match(use(o.s, 'mbx_eg_lane')!, /Work under way/); assert.equal(st(o.s, 'mbx_e02'), 'active:3');
  morning(o.s, 10); assert.match(use(o.s, 'mbx_eg_lane')!, /worked back from the lane hatch/); assert.equal(st(o.s, 'mbx_e02'), 'done:4');
  morning(o.s); assert.equal(logged(o.s, /singing past Harl's gate/), 1);
  const q = freePlay(); playM01(q); q.quests.mbx_m04 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 }; setHour(q, 10); S.updateQuests(q); playE01(q); playE02(q, 1);
  assert.match(use(q, 'mbx_eg_gauge')!, /runs fast and clear/);
});

t('E03: the rule\'s stated minimum is the arithmetic\'s; an extra household keeps it honest; no routines are collected', () => {
  for (const rule of [1, 2] as const) {
    const a = allocate(LEAT_SHARES, CLAIMS, rule);
    assert.equal(Math.round((Object.values(a.given).reduce((x, y) => x + y, 0) + a.reserve + a.surplus) * 100) / 100, LEAT_SHARES);
    assert.ok(a.minimumHeld, 'an ordinary week meets every minimum');
    const extra: Claim[] = [...CLAIMS, { id: 'fixture', name: 'FIXTURE household', essential: 1 }];   // FIXTURE: an unrelated household
    const b = allocate(LEAT_SHARES, extra, rule);
    assert.equal(Math.round((Object.values(b.given).reduce((x, y) => x + y, 0) + b.reserve + b.surplus) * 100) / 100, LEAT_SHARES, 'shares add up');
    const text = ruleText(rule, LEAT_SHARES, extra);
    if (b.minimumHeld) assert.match(text, /Every listed minimum is met/); else assert.match(text, new RegExp(`Short of the listed minimums by ${b.short}`));
    if (rule === 2) assert.ok(b.minimumHeld && b.reserve === 1, 'households first: minimums met, reserve shrinks');
    if (rule === 1) assert.ok(!b.minimumHeld && b.reserve === 2, 'reserve first: the board says who is short');
  }
  const s = ready(); playE01(s); playE02(s); playE03(s);
  const board = use(s, 'mbx_eg_board')!; assert.doesNotMatch(board, /\b\d{1,2}:\d{2}\b|at dawn|every evening/); assert.match(board, /Every present household's minimum first/);
  morning(s); assert.equal(logged(s, /young woman from the north lane/), 1);
});

t('E04: a reviewer and a backup who both agree; the dossier keeps its disagreement; after M12 it is an update, not a hearing', () => {
  const s = ready(); playE01(s); playE02(s); playE03(s);
  morning(s, 10); choose(s, 'lira', 'leat is running again');
  use(s, 'mbx_eg_board'); assert.ok(C.knows(s, 'cycleObserved'));
  choose(s, 'edda', 'check the leat gauge'); choose(s, 'tam', 'stand in for Edda'); assert.equal(st(s, 'mbx_e04'), 'active:1');
  previewsPure(s, ['garrow']);
  choose(s, 'garrow', 'Tam as paid leat-keeper'); assert.equal(st(s, 'mbx_e04'), 'done:2');
  assert.match(eastDossier(s)!, /not theft/); assert.match(eastDossier(s)!, /Still disputed/);
  s.quests.mbx_m12 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 };   // FIXTURE: the expansion's ending (N09) reached
  morning(s); assert.equal(logged(s, /post-policy update/), 1); assert.equal(logged(s, /hearing/), 0);
  for (const id of EQ) assert.equal(s.quests[id].state, 'done');
});

t('East: nothing starts before M04; no item, crown or base quest moves; objects on Ashford\'s floor; consequences once', () => {
  const pre = freePlay(); playM01(pre); setHour(pre, 10); assert.ok(!keyOf(pre, 'greta', 'half empty'), 'gated on M04');
  const s = ready(); s.inventory.pelt = 2;
  const base = JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), inv = JSON.stringify(s.inventory), c0 = s.crowns;
  playE01(s); playE02(s); playE03(s);
  assert.equal(JSON.stringify(s.inventory), inv); assert.equal(s.crowns, c0);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), base);
  for (let i = 0; i < 3; i++) morning(s); const a = JSON.stringify(mbx(s)); morning(s); assert.equal(JSON.stringify(mbx(s)), a);
  for (const id of ['mbx_eg_mount', 'mbx_eg_gauge', 'mbx_eg_sluice', 'mbx_eg_lane', 'mbx_eg_board'] as const) {
    const p = CHARTER_SPOTS[id], x = p.at[0] + 0.3 * Math.sin(p.face), z = p.at[1] + 0.3 * Math.cos(p.face);
    assert.ok(x > 205 && x < 310 && z > -32 && z < 52, `${id} on Ashford's floor`);
  }
});

console.log(`${passed} passed`);
