// The Weight of Rain, I02 and I03: the whole main line and every side story through the game's own quest engine, in both orders, under
// every way the Charter can have ended and every choice of the chapter's own (Data/Branch-cases.csv, 288 of them); and the two
// paid rounds and the three calendar events over a month of days. No browser.
import './lowglass_helpers';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as G from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as P from '../src/sim/lowglass/progress';
import * as R from '../src/sim/lowglass/rounds';
import { LOWGLASS_QUESTS } from '../src/sim/lowglass/quests';
import { jobs, COSTS, LETTER, SITE } from '../src/sim/lowglass/jobs';
import { QUEST_SPECS } from '../src/sim/lowglass/data';
import { policy, POLICY_IDS } from '../src/sim/charter_finale';
import { WORK_ROOMS } from '../src/sim/lowglass/works';
import { Z1, Z0 } from '../src/sim/lowglass/map';
import { TECHS, known } from '../src/sim/lowglass/fork';
import { fixture } from './lowglass_fix';
let n = 0; const ok = (name: string, f: () => void) => { f(); n++; console.log('ok   ' + name); };
S.registerQuests(LOWGLASS_QUESTS); S.registerQuests(jobs());
const MECH: Record<string, [string, number]> = { 'LG01:3': ['PU01', 1], 'LG02:2': ['PU02', 3], 'LG03:2': ['PU03', 3], 'LG04:1': ['PU04', 1], 'LG05:1': ['PU05', 1], 'LG06:1': ['PU06', 1], 'LG07:2': ['PU07', 15], 'LG08:0': ['PU08', 3], 'LG09:1': ['PU09', 7] };
const nextDay = (s: G.GameState) => { s.minutes += 1440; };
/** Play one job to its end: each step refused out of order, taken once, refused the second time. */
function run(s: G.GameState, id: string, pick: { account: number; outlet: number; margin?: number }) {
  const q = P.spec(id)!, key = q.key; S.updateQuests(s); if (!s.quests[key]) { assert(S.quest(key).available(s), `${id} is not on offer`); S.startQuest(s, key); }
  for (let i = 0; i < q.steps; i++) {
    assert.equal(s.quests[key].stage, i, `${id} stage`); const st = S.quest(key).stages[i]; assert((typeof st.text === 'function' ? st.text(s) : st.text).length > 8); if (i + 1 < q.steps) assert.equal(P.step(s, id, i + 1), 'out of order'); const m = MECH[`${id}:${i}`]; if (m) P.setMechanism(s, ...m);
    if (id === 'LG05' && i === 3) { assert(P.choose(s, 'account', pick.account)); assert(!P.choose(s, 'account', 3 - pick.account)); } if (id === 'LS05' && i === 2) assert(P.choose(s, 'margin', pick.margin ?? 1)); if (id === 'LG09' && i === 3) { assert(P.choose(s, 'outlet', pick.outlet)); assert(!P.choose(s, 'outlet', pick.outlet % 3 + 1)); } if (id === 'LG10' && i === 2) nextDay(s);
    assert.equal(P.step(s, id, i), 'ok'); assert.equal(P.step(s, id, i), 'already'); S.updateQuests(s);
  } assert.equal(s.quests[key].state, 'done'); assert(P.paid(s, id)); assert.deepEqual(P.grant(s, id), { ok: false, why: 'already paid' }); assert.deepEqual(P.audit(s), []);
}
const fresh = () => { const s = fixture('after'); return s; };
ok('the table and the journal agree: 18 jobs, their steps, their pay in words; every place a stage names exists', () => {
  const all = [...LOWGLASS_QUESTS, ...jobs()]; assert.equal(all.length, 18); const ids = new Set([...Object.values(WORK_ROOMS), Z1].flatMap(d => [...d.sockets, ...d.doors].map(k => k.id)).concat(Object.keys(Z0).map(k => 'lg_' + k), Object.values(WORK_ROOMS).flatMap(d => (d.lines ?? []).flatMap(l => [`lg_line_${l.id}_a`, `lg_line_${l.id}_b`]))));
  for (const q of all) { const spec = QUEST_SPECS.find(k => k.key === q.id)!; assert.equal(q.stages.length, spec.steps, q.id); assert.equal(q.name, spec.title); const s = fresh(); for (const st of q.stages) { const w = typeof st.where === 'function' ? st.where(s) : st.where; assert(ids.has(w!), `${q.id}: ${w}`); } }
  assert.equal(QUEST_SPECS.filter(q => /^LG/.test(q.id)).reduce((a, q) => a + q.crowns, 0), 52); assert.equal(QUEST_SPECS.filter(q => /^LS/.test(q.id)).reduce((a, q) => a + q.crowns, 0), 30);
});
ok('the main line opens by itself, one job after another; neither gate job waits for the other; nothing starts in an unfinished town', () => {
  const s = fresh(); run(s, 'LG01', { account: 1, outlet: 1 }); S.updateQuests(s); assert(!s.quests.lg_lg02, 'the landing\'s job is Veya\'s to offer'); run(s, 'LG02', { account: 1, outlet: 1 }); S.updateQuests(s); assert.equal(s.quests.lg_lg03?.state, 'active'); assert.equal(s.quests.lg_lg04?.state, 'active'); assert(!s.quests.lg_lg05); run(s, 'LG04', { account: 1, outlet: 1 }); assert(!s.quests.lg_lg05); run(s, 'LG03', { account: 1, outlet: 1 }); assert.equal(s.quests.lg_lg05?.state, 'active'); assert(!s.quests.lg_ls01 && !s.quests.lg_ls02, 'a side story waits for you to touch it');
  for (const k of ['before', 'ending']) { const t = fixture(k); for (let i = 0; i < 3; i++) S.updateQuests(t); assert(!Object.keys(t.quests).some(q => q.startsWith('lg_'))); assert(!P.choose(t, 'account', 1)); }
});
const CSV = new URL('../../Data/Branch-cases.csv', import.meta.url), rows = existsSync(CSV) ? readFileSync(CSV, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(l => l.split(',')) : [];
ok('all 288 ways through: four settlements, two mothers, three evenings, two accounts, both routes, three outlets; 52 crowns each time, and nothing of the Charter moved', () => {
  const cases = rows.length ? rows : POLICY_IDS.flatMap(p => ['containment', 'shutdown'].flatMap(m => [1, 2, 3].flatMap(c => ['sealed', 'answered'].flatMap(a => ['west-first', 'east-first'].flatMap(r => ['Orchard', 'Rota', 'Cut'].map(o => ['', p, m, String(c), a, r, o, '', '52']))))));
  assert.equal(cases.length, 288); const seen = new Set<string>(); for (const [id, p, m, c, a, r, o, back, pay] of cases) {
    const s = fresh(), f = s.story.flags; f['mbx:d:mbx_m10'] = POLICY_IDS.indexOf(p as never) + 1; f['mbx:d:mbx_m11'] = m === 'containment' ? 1 : 2; f['mbx:d:mbx_m12'] = +c; const was = Object.fromEntries(Object.entries(f).filter(([k]) => !k.startsWith('lg:') && k !== 'questNew' && k !== 'questDone' && !k.startsWith('track:'))), purse = s.crowns, debt = s.debt, pick = { account: a === 'sealed' ? 1 : 2, outlet: ['Orchard', 'Rota', 'Cut'].indexOf(o) + 1 };
    for (const j of ['LG01', 'LG02', ...(r === 'west-first' ? ['LG03', 'LG04'] : ['LG04', 'LG03']), 'LG05', 'LG06', 'LG07', 'LG08', 'LG09', 'LG10']) run(s, j, pick);
    assert.equal(s.crowns - purse, +pay, id); assert.equal(s.debt, debt); assert.equal(policy(s), p); assert.equal(C.decision(s, 'mbx_m11'), m === 'containment' ? 1 : 2); assert.equal(C.decision(s, 'mbx_m12'), +c); assert.equal(P.choice(s, 'account'), pick.account); assert.equal(P.choice(s, 'outlet'), pick.outlet); for (const [k, v] of Object.entries(was)) assert.equal(s.story.flags[k], v, `${id} moved ${k}`);
    assert(TECHS.every(t => known(s, t))); const back2 = G.deserialize(G.serialize(s))!.s; assert.deepEqual(P.audit(back2), []); assert.equal(P.choice(back2, 'outlet'), pick.outlet); if (back) assert(({ 1: 'dry nursery path', 2: 'night ramp', 3: 'pedestrian arch' } as Record<number, string>)[pick.outlet] === back && SITE[pick.outlet]); assert(LETTER[p]); seen.add([p, m, c, a, r, o].join());
  } assert.equal(seen.size, 288);
});
ok('the three costs are the design\'s own words', () => { const f = new URL('../../Design/03_STORY_AND_LORE_BIBLE.md', import.meta.url); if (!existsSync(f)) return; const t = readFileSync(f, 'utf8').replace(/[\u2018\u2019]/g, '\'').replace(/[\u201c\u201d]/g, '"'); for (const c of Object.values(COSTS)) assert(t.includes(c.words), c.words); });
ok('an outlet cannot be chosen early: not before the beds are safe, nor while the wheel turns', () => { const s = fresh(); assert(!P.choose(s, 'outlet', 1)); for (const j of ['LG01', 'LG02', 'LG03', 'LG04', 'LG05', 'LG06', 'LG07', 'LG08']) run(s, j, { account: 1, outlet: 1 }); assert(!P.choose(s, 'outlet', 1)); P.setMechanism(s, 'PU09', 3); assert(!P.choose(s, 'outlet', 1)); P.setMechanism(s, 'PU09', 7); assert(!P.choose(s, 'outlet', 0)); assert(!P.choose(s, 'outlet', 4)); assert(!P.choose(s, 'outlet', 1.5)); assert(P.choose(s, 'outlet', 2)); assert(!P.choose(s, 'outlet', 1)); assert.equal(P.choice(s, 'outlet'), 2); });
ok('each side story waits for its own job, pays once, and all eight pay 30; none is needed for the ending', () => {
  const s = fresh(), purse = s.crowns, main = ['LG01', 'LG02', 'LG03', 'LG04', 'LG05', 'LG06', 'LG07', 'LG08', 'LG09', 'LG10'], after: Record<string, string> = { LS01: 'LG02', LS02: 'LG03', LS03: 'LG04', LS04: 'LG05', LS05: 'LG06', LS06: 'LG07', LS07: 'LG06', LS08: 'LG09' };
  for (const j of main) { for (const [k, need] of Object.entries(after)) assert.equal(S.quest('lg_' + k.toLowerCase()).available(s), !!P.paid(s, need), `${k} before ${need}`); run(s, j, { account: 2, outlet: 3 }); } assert.equal(s.crowns - purse, 52); for (const k of Object.keys(after)) run(s, k, { account: 2, outlet: 3, margin: 2 }); assert.equal(s.crowns - purse, 82); assert.equal(P.choice(s, 'margin'), 2);
});
const ended = (o = 1) => { const s = fresh(); for (const j of ['LG01', 'LG02', 'LG03', 'LG04', 'LG05', 'LG06', 'LG07', 'LG08', 'LG09', 'LG10']) run(s, j, { account: 1, outlet: o }); return s; };
ok('the paid round: closed before the ending; one card, its own two gauges by the day it was taken, kept past midnight; 6 crowns, once a day', () => {
  assert(!R.offered(fresh(), 'LR01')); const s = ended(), d = G.day(s), p = s.crowns; assert(R.accept(s, 'LR01')); assert(!R.accept(s, 'LR01')); const [a, b] = R.route(d); assert.deepEqual([a, b], d % 2 ? [4, 6] : [2, 3]); assert(!R.tick(s, 'LR01', a === 2 ? 4 : 2), 'the wrong gauge'); assert(R.tick(s, 'LR01', a)); assert(!R.tick(s, 'LR01', a)); assert.equal(R.settle(s, 'LR01'), 'not finished');
  nextDay(s); assert.deepEqual(R.route(R.card(s, 'LR01')!.day), [a, b]); assert(R.tick(s, 'LR01', b)); assert.equal(R.settle(s, 'LR01'), 6); assert.equal(s.crowns, p + 6); assert.equal(R.settle(s, 'LR01'), 'no card'); assert(!R.offered(s, 'LR01')); nextDay(s); assert(R.accept(s, 'LR01')); assert.deepEqual(R.route(G.day(s)), R.route(R.card(s, 'LR01')!.day)); R.cancel(s, 'LR01'); assert(R.offered(s, 'LR01'), 'a card handed back can be taken again the same day'); assert.equal(s.crowns, p + 6);
});
ok('a watch at the brake: two stops, three beats in the green, 5 crowns; a miss costs the beats and not the stops; a line in the post for every third', () => {
  const s = ended(2), p = s.crowns; for (let i = 0; i < 12; i++) { nextDay(s); assert(R.accept(s, 'LR02')); for (const k of [1, 2, 3]) assert(R.tick(s, 'LR02', k)); R.miss(s); assert.equal(R.card(s, 'LR02')!.bits, 3); for (const k of [3, 4, 5]) assert(R.tick(s, 'LR02', k)); assert(!R.tick(s, 'LR02', 6)); assert.equal(R.settle(s, 'LR02'), 5); assert.equal(R.inscriptions(s), Math.min(3, Math.floor((i + 1) / 3))); } assert.equal(s.crowns, p + 60); let k = 0; for (let t = 0; t < 90; t++) if (R.inBand(t)) k++; assert.equal(k, 30); assert(R.inBand(30) && R.inBand(59) && !R.inBand(29) && !R.inBand(60));
});
ok('both rounds together are worth 11 crowns a day and never more, over thirty days', () => { const s = ended(3); for (let i = 0; i < 30; i++) { nextDay(s); const p = s.crowns; for (let again = 0; again < 3; again++) { for (const id of ['LR01', 'LR02'] as const) { if (!R.accept(s, id)) continue; if (id === 'LR01') for (const g of R.route(R.card(s, id)!.day)) R.tick(s, id, g); else for (const k of [1, 2, 3, 4, 5]) R.tick(s, id, k); R.settle(s, id); } } assert.equal(s.crowns - p, 11); } });
ok('the calendar: one event a day, each on its own day, once, and only when its place is open', () => { const s = fresh(); for (let i = 0; i < 6; i++) { nextDay(s); for (const e of ['EV1', 'EV2', 'EV3'] as const) assert(!R.due(s, e)); } const t = ended(); const got: Record<string, number> = { EV1: 0, EV2: 0, EV3: 0 }; for (let i = 0; i < 9; i++) { nextDay(t); const on = (['EV1', 'EV2', 'EV3'] as const).filter(e => R.due(t, e)); assert.deepEqual(on, [R.eventOn(G.day(t))]); assert(R.spend(t, on[0])); assert(!R.spend(t, on[0])); got[on[0]]++; } assert.deepEqual(got, { EV1: 3, EV2: 3, EV3: 3 }); assert.equal(R.seen(t, 'EV2'), 3); });
ok('cuttings: one a day, two moves, three pots, no money', () => { const s = ended(1), p = s.crowns; assert.equal(R.movePot(s), 'moved'); assert.equal(R.movePot(s), 'tomorrow'); nextDay(s); assert.equal(R.movePot(s), 'moved'); nextDay(s); assert.equal(R.movePot(s), 'full'); assert.equal(s.crowns, p); });
ok('spoiled numbers in a save are refused, never guessed at', () => { const s = ended(); s.story.flags['lg:round:LR01:day'] = NaN; assert.equal(R.card(s, 'LR01'), null); s.story.flags['lg:outlet'] = 9; assert.equal(P.choice(s, 'outlet'), null); assert(P.audit(s).length > 0); assert(!P.choose(s, 'outlet', 1)); });
console.log(n + ' passed');
