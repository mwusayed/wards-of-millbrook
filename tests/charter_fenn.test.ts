// The Charter of the Living, N06 batch A: Fenn Marlow's stories (mbx_fe01–mbx_fe04). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, day, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { favorMinutes } from '../src/sim/charter_fenn';
import { CHARTER_SPOTS } from '../src/render/charter';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
const FE = ['mbx_fe01', 'mbx_fe02', 'mbx_fe03', 'mbx_fe04'];
const fenn = () => CQ.CHARTER_QUESTS.filter(q => FE.includes(q.id));
/** Every preview Fenn's chain offers right now, with anyone: choosing it changes nothing at all. */
function previewsPure(s: GameState) {
  for (const npc of ['fenn', 'bram', 'renn', 'brannic']) for (const c of S.talkChoices(s, npc).filter(c => c.preview)) {
    const before = JSON.stringify(s); S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before, `${npc}: "${c.label}" changed something`);
  }
}

function playFE01(s: GameState, opt: 1 | 2 = 1) {
  setHour(s, 10); choose(s, 'fenn', 'owes you a supper'); use(s, 'mbx_crewslate'); choose(s, 'bram', 'meal account'); assert.equal(st(s, 'mbx_fe01'), 'active:1');
  use(s, 'mbx_mealcrate'); assert.equal(st(s, 'mbx_fe01'), 'active:2');
  choose(s, 'fenn', 'want on the record'); assert.equal(st(s, 'mbx_fe01'), 'active:3');
  choose(s, 'fenn', opt === 1 ? 'Propose the supper as paid work' : 'Propose a written trade'); assert.equal(st(s, 'mbx_fe01'), 'done:4');
}
function playFE02(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'fenn', 'bounty on the board'); use(s, 'mbx_splitcrate'); assert.equal(st(s, 'mbx_fe02'), 'active:1');
  use(s, 'mbx_roster'); assert.equal(st(s, 'mbx_fe02'), 'active:2');
  use(s, 'mbx_splitcrate'); assert.equal(st(s, 'mbx_fe02'), 'active:3');
  choose(s, 'fenn', opt === 1 ? 'Mend the crates' : 'Move the unloading'); assert.equal(st(s, 'mbx_fe02'), 'done:4');
}
function playFE03(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'fenn', 'busier than a man'); for (const n of ['sera', 'petch', 'maren']) choose(s, n, 'what you ask Fenn for');
  assert.equal(st(s, 'mbx_fe03'), 'active:1'); choose(s, 'brannic', 'by the work book'); assert.equal(st(s, 'mbx_fe03'), 'active:2');
  choose(s, 'fenn', opt === 1 ? 'Post a paid morning window' : 'Post a favor rota'); assert.equal(st(s, 'mbx_fe03'), 'done:3');
}
const toFE04 = () => { const s = freePlay(); playM01(s); playFE01(s); playFE02(s); playFE03(s); morning(s, 10); return s; };

t('FE01: the supper is evidence apart from food; the record keeps the credit it showed first; previews change nothing', () => {
  const s = freePlay(); playM01(s);
  s.inventory.bread = 2; s.inventory.ration = 1; s.inventory.bread--; s.inventory.ration--;       // the player has eaten
  const food = JSON.stringify(s.inventory);
  setHour(s, 10); assert.match(choose(s, 'fenn', 'owes you a supper'), /I carried a pot/, 'no lure back: Fenn has not hunted');
  assert.match(use(s, 'mbx_crewslate')!, /"Fenn: carried a pot\."/);
  s.story.flags.lureGiven = 1;                                    // the lure comes back afterwards: the old record does not change
  assert.match(use(s, 'mbx_crewslate')!, /carried a pot/);
  choose(s, 'bram', 'meal account'); assert.match(use(s, 'mbx_mealcrate')!, /Three strokes/);
  assert.equal(JSON.stringify(s.inventory), food, 'looking in the crate touches no food');
  choose(s, 'fenn', 'want on the record'); previewsPure(s);
  choose(s, 'fenn', 'Propose the supper as paid work');
  assert.equal(s.inventory.ration, 1, 'one ration, once'); S.updateQuests(s); assert.equal(s.inventory.ration, 1);
  morning(s); assert.equal(logged(s, /three crowns a night/), 1); assert.match(use(s, 'mbx_crewslate')!, /agreed before the fire/);
  const h = freePlay(); h.story.flags.lureGiven = 1; playM01(h); setHour(h, 10);
  assert.match(choose(h, 'fenn', 'owes you a supper'), /brought them a hare/); assert.match(use(h, 'mbx_crewslate')!, /"Fenn: one hare\."/);
});

t('FE01: the trade survives a reload mid-quest and shows on the slate', () => {
  const s = freePlay(); playM01(s); setHour(s, 10); choose(s, 'fenn', 'owes you a supper'); use(s, 'mbx_crewslate');
  const o = deserialize(serialize(s, {}))!; assert.ok(C.evidence(o.s, 'crewSlate'));
  choose(o.s, 'bram', 'meal account'); use(o.s, 'mbx_mealcrate'); choose(o.s, 'fenn', 'want on the record'); choose(o.s, 'fenn', 'Propose a written trade');
  morning(o.s); assert.match(use(o.s, 'mbx_crewslate')!, /woodshed roof/); assert.equal(logged(o.s, /up on Fenn's woodshed roof/), 1);
});

t('FE02: a kill proves nothing; the joint, the timing and a safe demonstration do; the fox is never made hostile', () => {
  const s = freePlay(); playM01(s); playFE01(s);
  morning(s, 10); choose(s, 'fenn', 'bounty on the board');
  assert.match(use(s, 'mbx_notice')!, /Wanted: the hound at the supply crates/);
  s.stats.kills += 2; S.updateQuests(s);                           // FIXTURE: two hounds killed in the Vale meanwhile
  assert.match(choose(s, 'fenn', 'I killed a hound'), /says nothing about a peg/); assert.equal(st(s, 'mbx_fe02'), 'active:0', 'a kill is not proof');
  const crate = use(s, 'mbx_splitcrate')!; assert.match(crate, /peg sheared clean/); assert.match(crate, /circle the crate\. None run under it/);
  assert.equal(st(s, 'mbx_fe02'), 'active:1'); assert.match(use(s, 'mbx_roster')!, /19:10\. One crate split unloading/);
  assert.match(use(s, 'mbx_splitcrate')!, /Nobody had to be under it/); assert.equal(st(s, 'mbx_fe02'), 'active:3');
  previewsPure(s);
  const c0 = s.crowns, k0 = s.stats.kills; choose(s, 'fenn', 'Mend the crates'); assert.equal(s.crowns, c0 + 4); assert.equal(s.stats.kills, k0);
  assert.match(use(s, 'mbx_notice')!, /Crate failed\. No hound/); assert.doesNotMatch(use(s, 'mbx_notice')!, /Wanted: the hound/);
  morning(s); assert.equal(logged(s, /fox at dawn/), 1); assert.match(use(s, 'mbx_splitcrate')!, /pegged with Dorran's iron/);
  for (const q of fenn()) for (const stg of q.stages) for (const tk of stg.talks ?? []) if (!tk.preview) assert.doesNotMatch(tk.label, /kill|shoot|trap|bait|hunt the/i);
});

t('FE02: an early look counts, and moving the unloading posts a sign', () => {
  const s = freePlay(); playM01(s); playFE01(s);
  morning(s, 10); use(s, 'mbx_splitcrate');                       // looked before Fenn asked
  choose(s, 'fenn', 'bounty on the board'); assert.equal(st(s, 'mbx_fe02'), 'active:1');
  use(s, 'mbx_roster'); use(s, 'mbx_splitcrate'); choose(s, 'fenn', 'Move the unloading');
  morning(s); assert.match(use(s, 'mbx_splitcrate')!, /unload at the barracks, under the lamp/);
});

t('FE03: three agreed requests in any order, the work book\'s times, a public rule; nobody volunteers anyone', () => {
  const s = freePlay(); playM01(s); playFE01(s); playFE02(s);
  morning(s, 10); choose(s, 'fenn', 'busier than a man');
  choose(s, 'maren', 'what you ask Fenn for'); choose(s, 'sera', 'what you ask Fenn for');
  for (let i = 0; i < 3; i++) morning(s, 10);                     // the requests wait: nothing fails while the player sleeps
  assert.equal(s.quests.mbx_fe03.state, 'active'); choose(s, 'petch', 'what you ask Fenn for');
  setHour(s, 18); assert.ok(!keyOf(s, 'brannic', 'work book'), 'Brannic keeps his desk 08:00–17:00');
  setHour(s, 10); const times = choose(s, 'brannic', 'work book'); assert.equal(favorMinutes(), 200); assert.match(times, /3 h 20 a day/);
  const asked = choose(s, 'fenn', 'take some of them off you'); assert.match(asked, /you who's the free cart/); assert.equal(st(s, 'mbx_fe03'), 'active:2');
  previewsPure(s);
  choose(s, 'fenn', 'Post a favor rota');
  assert.match(use(s, 'mbx_notice')!, /Fenn can say no/); assert.match(use(s, 'mbx_fennslate')!, /Fenn can say no/);
  morning(s); assert.equal(logged(s, /said no to a Friday walk/), 1);
  for (const q of fenn()) for (const stg of q.stages) for (const tk of stg.talks ?? []) if (tk.commit) assert.doesNotMatch(tk.label, /\b(I'll|I will|you'll|Vole|Renn's guards will)\b.*(do|carry|cover)/i);
});

t('FE04: the plans are laid out, Fenn decides; the reserve is offered only if one consents; postponing is always open', () => {
  const s = toFE04(); const k0 = s.stats.kills;
  choose(s, 'fenn', 'eating at you'); assert.match(use(s, 'mbx_fennslate')!, /Drowned Road in the wet season/);
  assert.equal(st(s, 'mbx_fe04'), 'active:1');
  assert.match(choose(s, 'renn', 'west ditch be walked'), /she says yes, for the pay/); assert.equal(st(s, 'mbx_fe04'), 'active:2');
  assert.match(choose(s, 'fenn', 'which would you pick'), /You lay them out; I pick/);
  previewsPure(s);
  const finals = S.talkChoices(s, 'fenn').filter(c => c.commit).map(c => c.label); assert.equal(finals.length, 3);
  for (const l of finals) assert.match(l, /^Fenn /, 'every final choice is Fenn\'s own');
  choose(s, 'fenn', 'takes the reserve'); assert.equal(st(s, 'mbx_fe04'), 'done:3'); assert.ok(C.knows(s, 'fennTask'));
  assert.equal(s.stats.kills, k0, 'nobody hunted anything');
  morning(s); assert.match(use(s, 'mbx_roster')!, /West ditch walked by a reserve/);
  // after a reduced night (RE04), nobody can be spared: postponing is the way, and it is offered
  const r = toFE04(); r.story.flags['mbx:d:mbx_re04'] = 2;         // FIXTURE: Renn's reduced night decided
  choose(r, 'fenn', 'eating at you'); use(r, 'mbx_fennslate');
  assert.match(choose(r, 'renn', 'west ditch be walked'), /Nobody I can spare/);
  assert.ok(!keyOf(r, 'fenn', 'takes the reserve')); choose(r, 'fenn', 'puts the hunt off');
  morning(r); assert.match(use(r, 'mbx_roster')!, /walked by F\. Marlow and the guards, as promised\./);
  const w = toFE04(); choose(w, 'fenn', 'eating at you'); use(w, 'mbx_fennslate'); choose(w, 'renn', 'west ditch be walked'); choose(w, 'fenn', 'writes his own terms');
  morning(w); assert.match(use(w, 'mbx_roster')!, /on his terms/); assert.equal(logged(w, /Ashford signed his terms/), 1);
});

t('FE: no base item is used, no base quest moves, and the rewards are finite', () => {
  const s = freePlay(); s.inventory.pelt = 3; s.inventory.ring = 1; s.inventory.herbs = 4; s.inventory.bread = 2;   // a coat quest's pelts, Cael's ring
  const base = JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_'))));
  playM01(s); const inv0 = { ...s.inventory }, c0 = s.crowns;
  playFE01(s); playFE02(s); playFE03(s); morning(s, 10); choose(s, 'fenn', 'eating at you'); use(s, 'mbx_fennslate'); choose(s, 'renn', 'west ditch'); choose(s, 'fenn', 'puts the hunt off');
  for (const k of Object.keys(inv0) as (keyof typeof inv0)[]) if (k !== 'ration') assert.equal(s.inventory[k], inv0[k], `${k} untouched`);
  assert.equal(s.inventory.ration, inv0.ration + 1); assert.equal(s.crowns, c0 + 4);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), base, 'base quests unmoved');
  for (const k of ['lureGiven', 'lureKept', 'wellCleansed', 'dorranFriend', 'bakersLoaves']) assert.equal(s.story.flags[k], undefined, `${k} not set`);
  for (let i = 0; i < 4; i++) morning(s); const after = JSON.stringify(mbx(s)); morning(s); S.updateQuests(s); assert.equal(JSON.stringify(mbx(s)), after, 'consequences shown once');
});

t('FE: objects stand inside the palisade on open ground; scenes keep people\'s hours', () => {
  for (const id of ['mbx_crewslate', 'mbx_mealcrate', 'mbx_splitcrate', 'mbx_fennslate'] as const) {
    const p = CHARTER_SPOTS[id], x = p.at[0] + 0.3 * Math.sin(p.face), z = p.at[1] + 0.3 * Math.cos(p.face);
    assert.ok(x > -41.4 && x < 41.4 && z > -25.4 && z < 31.4, `${id}: stand spot ${x.toFixed(2)},${z.toFixed(2)} inside the palisade`);
  }
  const s = freePlay(); playM01(s);
  setHour(s, 7); assert.ok(!keyOf(s, 'fenn', 'owes you a supper'), 'Fenn is not at the Tankard at 07:00');
  setHour(s, 23.5); assert.ok(!keyOf(s, 'fenn', 'owes you a supper'));
  setHour(s, 9); choose(s, 'fenn', 'owes you a supper'); use(s, 'mbx_crewslate');
  setHour(s, 21); assert.ok(!keyOf(s, 'bram', 'meal account'), 'Bram\'s stall closes at 20:00');
  setHour(s, 6); choose(s, 'bram', 'meal account');
});

console.log(`${passed} passed`);
