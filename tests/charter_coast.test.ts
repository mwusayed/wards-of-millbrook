// The Charter of the Living, N07 Coast: the Gullhaven warning (mbx_co01–mbx_co04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { coastDossier } from '../src/sim/charter_coast';
import { CHARTER_SPOTS } from '../src/render/charter';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
function previewsPure(s: GameState, npcs: string[]) {
  for (const npc of npcs) for (const c of S.talkChoices(s, npc).filter(c => c.preview)) {
    const before = JSON.stringify(s); S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before, `${npc}: "${c.label}" changed something`);
  }
}
/** FIXTURE: M04 (built in N08) marked done, so the Coast chain is offered; the card's own prerequisite. */
const ready = () => { const s = freePlay(); playM01(s); s.quests.mbx_m04 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 }; setHour(s, 10); S.updateQuests(s); return s; };
function playCO01(s: GameState, opt: 1 | 2 = 2) {
  choose(s, 'morwenna', 'harbour bell'); use(s, 'mbx_co_bell'); use(s, 'mbx_co_board'); assert.equal(st(s, 'mbx_co01'), 'active:1');
  choose(s, 'morwenna', 'mean to the boats'); choose(s, 'trewin', 'supposed to warn'); assert.equal(st(s, 'mbx_co01'), 'active:2');
  choose(s, 'bree', opt === 1 ? 'Stop the schedule' : 'Keep the hourly stroke'); assert.equal(st(s, 'mbx_co01'), 'done:3');
}
function playCO02(s: GameState, opt: 1 | 2 = 2) {
  morning(s, 10); choose(s, 'trewin', 'Who watches the light'); choose(s, 'bree', 'really go out'); use(s, 'mbx_co_locker'); assert.equal(st(s, 'mbx_co02'), 'active:1');
  if (opt === 2) choose(s, 'pasco', 'light\'s backup');
  choose(s, 'trewin', opt === 1 ? 'A paid rotating watch' : 'Trewin contracted'); assert.equal(st(s, 'mbx_co02'), 'active:2');
  morning(s, 17); assert.match(use(s, 'mbx_co_locker')!, /Seventeen o'clock/); assert.equal(st(s, 'mbx_co02'), 'done:3');
}
function playCO03(s: GameState, opt: 1 | 2 = 1, oil = true) {
  morning(s, 10); choose(s, 'treloar', 'lost something on the road'); setHour(s, 21); use(s, 'mbx_co_sea'); use(s, 'mbx_co_inland'); assert.equal(st(s, 'mbx_co03'), 'active:1');
  morning(s, 10); choose(s, 'trewin', 'serve the Saltway'); choose(s, 'bree', opt === 1 ? 'A small inland marker' : 'Timed inland flashes'); assert.equal(st(s, 'mbx_co03'), 'active:3');
  if (oil) { s.inventory.oil = Math.max(1, s.inventory.oil); choose(s, 'trewin', 'flask of lamp oil'); } else choose(s, 'pasco', 'work an hour');
  assert.equal(st(s, 'mbx_co03'), 'done:4');
}

t('CO01: every ring has a board to see; the bell is never just silenced; the dead register is the cause', () => {
  const s = ready();
  choose(s, 'morwenna', 'harbour bell'); assert.match(use(s, 'mbx_co_bell')!, /Register of the Pilchard Fleet/);
  assert.match(use(s, 'mbx_co_board')!, /No pilchard boats/);
  choose(s, 'morwenna', 'mean to the boats'); assert.match(choose(s, 'trewin', 'supposed to warn'), /The bell's fine\. The list is dead/);
  previewsPure(s, ['bree']); assert.match(choose(s, 'bree', 'just be silenced'), /can't warn/);
  for (const q of CQ.CHARTER_QUESTS.filter(q => q.id === 'mbx_co01')) for (const stg of q.stages) for (const tk of stg.talks ?? []) if (tk.commit) assert.doesNotMatch(tk.label, /silence|remove the bell/i);
  const o = deserialize(serialize(s, {}))!; choose(o.s, 'bree', 'Keep the hourly stroke');
  const b = use(o.s, 'mbx_co_bell')!; assert.match(b, /Three strokes and the board turned to WARNING \(a black cross on white\)/); assert.match(b, /TEST \(a ring\)/);
  morning(o.s); assert.equal(logged(o.s, /one stroke, scheduled/), 1);
});

t('CO02: nobody is volunteered by rumour; a missed rehearsal is moved, and two days away costs no one anything', () => {
  const s = ready(); playCO01(s);
  morning(s, 10); choose(s, 'trewin', 'Who watches the light'); choose(s, 'bree', 'really go out'); use(s, 'mbx_co_locker');
  assert.ok(!keyOf(s, 'trewin', 'Trewin contracted'), 'no backup named until Pasco himself agrees');
  previewsPure(s, ['trewin', 'pasco']); choose(s, 'pasco', 'light\'s backup'); choose(s, 'trewin', 'Trewin contracted');
  const flagsBefore = JSON.stringify(Object.keys(s.story.flags).filter(k => !k.startsWith('mbx:')).sort());
  morning(s, 10); morning(s, 20); morning(s, 10);                      // away two days: the rehearsal time passes unattended
  assert.equal(s.quests.mbx_co02.state, 'active');
  assert.match(use(s, 'mbx_co_locker')!, /The rehearsal time has passed\. Nothing happened because of it/);
  assert.equal(JSON.stringify(Object.keys(s.story.flags).filter(k => !k.startsWith('mbx:')).sort()), flagsBefore, 'nothing else happened, before or after the miss is noticed');
  setHour(s, 17); assert.match(use(s, 'mbx_co_locker')!, /Pasco lights the hand lamp twice/); assert.equal(st(s, 'mbx_co02'), 'done:3');
  assert.match(use(s, 'mbx_co_board')!, /'I said yes\. P\.H\.'/);
});

t('CO03: both viewpoints at the same dark hour show what was promised; oil from the pack or an hour\'s work, never loot', () => {
  const s = ready(); playCO01(s);
  morning(s, 10); choose(s, 'treloar', 'lost something on the road');
  assert.match(use(s, 'mbx_co_sea')!, /not lit by day/); assert.ok(!C.knows(s, 'seaView'), 'by day nothing is seen');
  setHour(s, 21); assert.match(use(s, 'mbx_co_inland')!, /Nothing marks where the road comes down/); assert.equal(st(s, 'mbx_co03'), 'active:0', 'one viewpoint is not both');
  assert.match(use(s, 'mbx_co_sea')!, /seaward/); assert.equal(st(s, 'mbx_co03'), 'active:1');
  morning(s, 10); choose(s, 'trewin', 'serve the Saltway'); previewsPure(s, ['bree']); choose(s, 'bree', 'A small inland marker');
  s.inventory.oil = 0; assert.ok(!keyOf(s, 'trewin', 'flask of lamp oil'), 'no oil, no hand-over');
  const t0 = s.minutes; choose(s, 'pasco', 'work an hour'); assert.equal(s.minutes - t0, 60); assert.equal(s.inventory.oil, 0);
  assert.equal(st(s, 'mbx_co03'), 'done:4');
  setHour(s, 22); assert.match(use(s, 'mbx_co_inland')!, /slatted cross plain as a signpost/); assert.match(use(s, 'mbx_co_sea')!, /seaward/);
  const r = ready(); playCO01(r); playCO03(r, 2, true); setHour(r, 21); assert.match(use(r, 'mbx_co_inland')!, /two long flashes/);
});

t('CO04: a labelled drill, a learner helped and not named; repeating it adds nothing; after M12 it is an update', () => {
  const s = ready(); playCO01(s); playCO02(s); playCO03(s);
  morning(s, 11); choose(s, 'bree', 'tested the whole warning');
  assert.match(choose(s, 'bree', 'Call the drill'), /This is a drill\. Nothing is wrong/);
  assert.match(use(s, 'mbx_co_bell')!, /TEST/); setHour(s, 12); use(s, 'mbx_co_inland');
  const help = choose(s, 'lowdy', 'ran off the flats'); assert.match(help, /Nobody writes her name down/);
  previewsPure(s, ['bree']); choose(s, 'bree', 'Small drills by appointment'); assert.equal(st(s, 'mbx_co04'), 'done:3');
  assert.match(coastDossier(s)!, /she was shown, not named/); assert.doesNotMatch(coastDossier(s)!, /Lowdy/);
  const snap = JSON.stringify(mbx(s)), c0 = s.crowns;
  use(s, 'mbx_co_bell'); use(s, 'mbx_co_inland'); S.updateQuests(s);              // the drill, repeated after completion
  assert.equal(JSON.stringify(mbx(s)), snap, 'no extra dossier, reward or event'); assert.equal(s.crowns, c0);
  s.quests.mbx_m12 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 };          // FIXTURE: the expansion's ending (N09)
  morning(s); assert.equal(logged(s, /post-policy update is pinned to the bell post/), 1);
});

t('Coast: gated on M04; no item, crown or base quest moved by the chain; objects on Gullhaven\'s floor; consequences once', () => {
  const pre = freePlay(); playM01(pre); setHour(pre, 10); assert.ok(!keyOf(pre, 'morwenna', 'harbour bell'), 'gated on M04');
  const s = ready(); s.inventory.pelt = 2;
  const base = JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), inv = JSON.stringify(s.inventory), c0 = s.crowns;
  playCO01(s, 1); playCO02(s, 1);
  assert.equal(JSON.stringify(s.inventory), inv); assert.equal(s.crowns, c0);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), base);
  for (let i = 0; i < 3; i++) morning(s); const a = JSON.stringify(mbx(s)); morning(s); assert.equal(JSON.stringify(mbx(s)), a);
  for (const id of ['mbx_co_bell', 'mbx_co_board', 'mbx_co_locker', 'mbx_co_sea', 'mbx_co_inland'] as const) {
    const p = CHARTER_SPOTS[id], x = p.at[0] + 0.3 * Math.sin(p.face), z = p.at[1] + 0.3 * Math.cos(p.face);
    assert.ok(x > -24 && x < 156 && z > 300 && z < 392, `${id} on Gullhaven's floor`);
  }
});

console.log(`${passed} passed`);
