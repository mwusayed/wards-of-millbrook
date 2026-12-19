// The Charter of the Living, N07 West: the Fernhollow road (mbx_w01–mbx_w04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { westDossier, ESSENTIAL_FREE } from '../src/sim/charter_west';
import { CHARTER_SPOTS } from '../src/render/charter';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
function previewsPure(s: GameState, npcs: string[]) {
  for (const npc of npcs) for (const c of S.talkChoices(s, npc).filter(c => c.preview)) {
    const before = JSON.stringify(s); S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before, `${npc}: "${c.label}" changed something`);
  }
}
/** FIXTURE: M04 (built in N08) marked done, so the West chain is offered; the card's own prerequisite. */
const ready = () => { const s = freePlay(); playM01(s); s.quests.mbx_m04 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 }; setHour(s, 10); S.updateQuests(s); return s; };
function playW01(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'nettle', 'come into Fernhollow off the road'); use(s, 'mbx_wr_detour'); use(s, 'mbx_wr_culvert'); assert.equal(st(s, 'mbx_w01'), 'active:1');
  choose(s, 'hesk', 'road wage pay'); choose(s, 'nettle', 'really go'); assert.equal(st(s, 'mbx_w01'), 'active:2');
  choose(s, 'hesk', opt === 1 ? 'Mark the detour officially' : 'Close the sagging stretch'); assert.equal(st(s, 'mbx_w01'), 'done:3');
}
function playW02(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'nettle', 'Where\'s your cart'); use(s, 'mbx_wr_cart'); choose(s, 'dorran', 'read a cart joint'); assert.equal(st(s, 'mbx_w02'), 'active:2');
  if (opt === 2) choose(s, 'marra', 'lend your hand-cart');
  choose(s, 'hesk', opt === 1 ? 'Release the cart with a temporary wheel' : 'Release the cart for mending'); assert.equal(st(s, 'mbx_w02'), 'done:3');
}
function playW03(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'marra', 'marsh boardwalk safe'); use(s, 'mbx_wr_trestle'); use(s, 'mbx_wr_cert'); assert.equal(st(s, 'mbx_w03'), 'active:1');
  choose(s, 'marra', 'safely take'); choose(s, 'renn', 'Fernhollow boardwalk'); assert.equal(st(s, 'mbx_w03'), 'active:2');
  choose(s, 'hesk', opt === 1 ? 'reduced-load permit with Marra' : 'Divert carts'); assert.equal(st(s, 'mbx_w03'), 'done:3');
}

t('W01: the detour is walked and the culvert read from behind a rail; the carters are not fined; the extra distance is stated', () => {
  const s = ready();
  choose(s, 'nettle', 'come into Fernhollow off the road');
  assert.match(use(s, 'mbx_wr_culvert')!, /You don't need to go down to it/);
  assert.match(use(s, 'mbx_wr_detour')!, /40 paces more/);
  choose(s, 'hesk', 'road wage pay'); choose(s, 'nettle', 'really go');
  previewsPure(s, ['hesk']);
  assert.match(choose(s, 'hesk', 'owe a fine'), /That's not a choice; that's owed/);
  for (const q of CQ.CHARTER_QUESTS.filter(q => q.id.startsWith('mbx_w'))) for (const stg of q.stages) {
    const w = typeof stg.where === 'function' ? '' : stg.where ?? ''; assert.notEqual(w, 'culvert-inside', 'no objective points into the culvert');
    for (const tk of stg.talks ?? []) if (tk.commit) assert.doesNotMatch(tk.label, /fine the|jump|climb down/i);
  }
  choose(s, 'hesk', 'Close the sagging stretch'); morning(s);
  assert.match(use(s, 'mbx_wr_detour')!, /old stretch behind the rail is closed/); assert.equal(logged(s, /handed back last spring's verge fines/), 1);
});

t('W02: the cart goes home and the evidence stays: the tracing outlives the moved cart, across a reload', () => {
  const s = ready(); playW01(s);
  morning(s, 10); choose(s, 'nettle', 'Where\'s your cart'); assert.match(use(s, 'mbx_wr_cart')!, /two tracings, signed and dated/);
  setHour(s, 20); assert.ok(!keyOf(s, 'dorran', 'read a cart joint'), 'Dorran keeps his forge hours');
  setHour(s, 10); assert.match(choose(s, 'dorran', 'read a cart joint'), /A bump it was never built for/);
  assert.ok(!keyOf(s, 'hesk', 'Release the cart for mending'), 'no shared cart without Marra\'s yes');
  previewsPure(s, ['hesk', 'marra']);
  choose(s, 'marra', 'lend your hand-cart'); choose(s, 'hesk', 'Release the cart for mending');
  assert.equal(CQ.charterProps(s).mbx_wr_cart, false, 'the cart has gone');
  const o = deserialize(serialize(s, {}))!; assert.ok(C.evidence(o.s, 'cartJoints') > 0 && C.knows(o.s, 'jointReading'), 'the evidence reference survives the cart moving and a reload');
  morning(o.s); assert.equal(logged(o.s, /Marra's greased hand-cart/), 1); assert.equal(o.s.crowns, s.crowns, 'nobody buys a cart');
});

t('W03: a sound crossing is never called condemned; the inspection needs no fight; an expert confirms', () => {
  const s = ready(); playW01(s);
  morning(s, 10); choose(s, 'marra', 'marsh boardwalk safe'); const k0 = s.stats.kills;
  assert.match(use(s, 'mbx_wr_trestle')!, /The timber is hard/); assert.match(use(s, 'mbx_wr_cert')!, /Next inspection: ____ by ____/);
  assert.match(choose(s, 'marra', 'safely take'), /all I'll put my name to/); assert.match(choose(s, 'renn', 'Fernhollow boardwalk'), /Nobody's made to cross/);
  assert.match(choose(s, 'hesk', 'unsafe, then'), /It's sound\. It's unowned/);
  previewsPure(s, ['hesk', 'marra', 'renn']); choose(s, 'hesk', 'Divert carts');
  assert.equal(s.stats.kills, k0); assert.match(use(s, 'mbx_wr_cert')!, /Carts round by the lane until inspected/);
  for (const q of CQ.CHARTER_QUESTS.filter(q => q.id === 'mbx_w03')) for (const stg of q.stages) for (const tk of stg.talks ?? []) assert.doesNotMatch(tk.label, /condemn|demolish|unsafe(?!, then)/i);
});

t('W04: both budgets heard; the free crossing posted first; with no crowns at all, nothing is asked', () => {
  const s = ready(); playW01(s); playW02(s); playW03(s, 1);
  morning(s, 10); choose(s, 'hesk', 'How will the road be paid'); choose(s, 'tobin', 'cost to keep the road'); choose(s, 'nettle', 'how would you pay');
  assert.equal(st(s, 'mbx_w04'), 'active:1'); previewsPure(s, ['hesk']);
  choose(s, 'hesk', 'A capped levy');
  assert.match(use(s, 'mbx_wr_board')!, new RegExp('At the top, first: "' + ESSENTIAL_FREE.replace(/[.,]/g, '.') ));
  s.quests.mbx_m12 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 };                    // FIXTURE: the expansion's ending (N09)
  s.crowns = 0; morning(s, 9);                                                                // FIXTURE: a penniless player
  const b = use(s, 'mbx_wr_board')!; assert.match(b, /Nobody asks you for one/); assert.match(b, /First week: Tobin's shift done, paid/);
  assert.equal(st(s, 'mbx_w04'), 'done:3'); assert.equal(s.crowns, 0);
  assert.match(westDossier(s)!, /Witness: Tobin Crake/); assert.match(westDossier(s)!, /Still disputed/);
  assert.equal(logged(s, /post-policy update is pinned to Fernhollow/), 1);
});

t('West: gated on M04; no item, crown or base quest moved; objects on Fernhollow\'s floor; consequences once', () => {
  const pre = freePlay(); playM01(pre); setHour(pre, 10); assert.ok(!keyOf(pre, 'nettle', 'off the road'), 'gated on M04');
  const s = ready(); s.inventory.pelt = 2;
  const base = JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), inv = JSON.stringify(s.inventory), c0 = s.crowns;
  playW01(s, 2); playW02(s, 1); playW03(s, 2);
  assert.equal(JSON.stringify(s.inventory), inv); assert.equal(s.crowns, c0);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), base);
  for (let i = 0; i < 3; i++) morning(s); const a = JSON.stringify(mbx(s)); morning(s); assert.equal(JSON.stringify(mbx(s)), a);
  for (const id of ['mbx_wr_culvert', 'mbx_wr_detour', 'mbx_wr_cart', 'mbx_wr_trestle', 'mbx_wr_cert', 'mbx_wr_board'] as const) {
    const p = CHARTER_SPOTS[id], x = p.at[0] + 0.3 * Math.sin(p.face), z = p.at[1] + 0.3 * Math.cos(p.face);
    assert.ok(x > -305 && x < -236 && z > -30 && z < 60, `${id} on Fernhollow's floor`);
  }
});

console.log(`${passed} passed`);
