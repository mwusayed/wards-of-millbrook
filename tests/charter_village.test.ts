// The Charter of the Living, N06 batch B: village standalones (mbx_s02–mbx_s05). Run: npm run test:charter
import assert from 'node:assert/strict';
import { serialize, deserialize, type GameState } from '../src/sim/state';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import * as CQ from '../src/sim/charter_quests';
import { VERSE_PETCH, VERSE_TOMLIN } from '../src/sim/charter_village';
import { CHARTER_SPOTS } from '../src/render/charter';
import { freePlay, setHour, morning, st, keyOf, choose, use, logged, mbx, playM01 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
C.CHARTER.enabled = true;
const SQ = ['mbx_s02', 'mbx_s03', 'mbx_s04', 'mbx_s05'];
function previewsPure(s: GameState, npcs: string[]) {
  for (const npc of npcs) for (const c of S.talkChoices(s, npc).filter(c => c.preview)) {
    const before = JSON.stringify(s); S.chooseTalk(s, c.key); assert.equal(JSON.stringify(s), before, `${npc}: "${c.label}" changed something`);
  }
}
const ready = () => { const s = freePlay(); playM01(s); setHour(s, 10); return s; };

t('S02: nothing is learned without Cael\'s leave; no interior is needed; the chalk was a lad\'s, not a ghost', () => {
  const s = ready();
  choose(s, 'cael', 'Tankard chair on your step');
  assert.match(use(s, 'mbx_chair')!, /you would ask before/); assert.equal(C.evidence(s, 'chairMark'), 0, 'no look without leave');
  assert.match(choose(s, 'cael', 'May I look the chair over'), /Not inside/);
  choose(s, 'tomlin', 'One of your chairs'); assert.equal(st(s, 'mbx_s02'), 'active:1');
  assert.match(use(s, 'mbx_chair')!, /HEAD OF TABLE/); choose(s, 'cael', 'How do you mean the table');
  assert.equal(st(s, 'mbx_s02'), 'active:2');
  assert.match(choose(s, 'cael', 'The chalk underneath'), /Not him at all/);
  previewsPure(s, ['cael', 'tomlin']);
  choose(s, 'cael', 'Wipe the chalk'); assert.equal(st(s, 'mbx_s02'), 'done:3');
  assert.equal(CQ.charterProps(s).mbx_chair, false, 'the chair has gone inside');
  morning(s); assert.equal(logged(s, /a book on it/), 1);
  for (const q of CQ.CHARTER_QUESTS.filter(q => q.id === 'mbx_s02')) for (const stg of q.stages) for (const tk of stg.talks ?? []) assert.doesNotMatch(tk.label + (typeof tk.reply === 'string' ? tk.reply : ''), /spirit|ghost of|séance|summon/i);
  const r = ready(); choose(r, 'cael', 'Tankard chair'); choose(r, 'cael', 'May I look'); choose(r, 'tomlin', 'One of your chairs'); use(r, 'mbx_chair'); choose(r, 'cael', 'How do you mean');
  choose(r, 'cael', 'One quiet evening'); morning(r); assert.equal(logged(r, /The Tankard has its chair back/), 1);
});

t('S03: both memories heard without calling either wrong; no singing needed; the credit survives a reload and muted audio', () => {
  const s = ready();
  choose(s, 'tomlin', 'sing that one line twice');
  assert.ok(choose(s, 'tomlin', 'How does the verse go').includes(VERSE_TOMLIN));
  assert.ok(choose(s, 'petch', 'missing verse').includes(VERSE_PETCH));
  use(s, 'mbx_songsheet'); assert.equal(st(s, 'mbx_s03'), 'active:2');
  assert.match(choose(s, 'tomlin', 'Would I have to sing'), /Only if you want to/);
  previewsPure(s, ['tomlin', 'petch']);
  const o = deserialize(serialize(s, {}))!; choose(o.s, 'tomlin', 'One joined verse');
  const sheet = use(o.s, 'mbx_songsheet')!; assert.ok(sheet.includes(VERSE_TOMLIN) && sheet.includes(VERSE_PETCH)); assert.match(sheet, /remembered by Tomlin and Old Petch/);
  morning(o.s, 12); assert.equal(logged(o.s, /third verse right at last/), 0, 'the song is sung in the evening');
  setHour(o.s, 20); assert.equal(logged(o.s, /third verse right at last/), 1, 'its words are in the log as text: nothing needs to be heard');
  for (const q of CQ.CHARTER_QUESTS.filter(q => q.id === 'mbx_s03')) for (const stg of q.stages) for (const tk of stg.talks ?? []) if (tk.commit) assert.doesNotMatch(tk.label, /\b(you|I) sing\b/i);
  for (const l of [VERSE_TOMLIN, VERSE_PETCH]) assert.ok(l.length < 120);
});

t('S04: the poured test needs no rain; both routes measured; both fixes keep the step dry', () => {
  const s = ready(); (s as any).weather = 'clear';
  choose(s, 'sera', 'New awning');
  assert.match(use(s, 'mbx_awning')!, /pours off in a sheet, straight onto the corner/);
  assert.equal(st(s, 'mbx_s04'), 'active:1');
  assert.match(use(s, 'mbx_grindcorner')!, /Both keep the step clear/);
  setHour(s, 6); assert.ok(!keyOf(s, 'sera', 'A shared gutter') && !keyOf(s, 'dorran', 'brackets'), 'nobody is at work at six');
  setHour(s, 10); choose(s, 'dorran', 'brackets'); assert.equal(st(s, 'mbx_s04'), 'active:2');
  previewsPure(s, ['sera', 'dorran']);
  choose(s, 'sera', 'A shared gutter'); morning(s); assert.equal(logged(s, /gutter runs along Sera's eaves/), 1);
  assert.match(use(s, 'mbx_awning')!, /doorway and the step are dry/);
  const r = ready(); choose(r, 'sera', 'New awning'); use(r, 'mbx_awning'); use(r, 'mbx_grindcorner'); choose(r, 'dorran', 'brackets'); choose(r, 'sera', 'Two diverters');
  morning(r); assert.match(use(r, 'mbx_awning')!, /Dorran's corner are all dry/);
});

t('S05: nothing is opened; a missed time is moved on, never failed; the parcel is never lost; the board learns the difference', () => {
  const s = ready();
  choose(s, 'maren', 'waiting on anything');
  assert.match(use(s, 'mbx_notice')!, /URGENT\. Parcel for the chapel/);
  assert.match(choose(s, 'tolan', 'by its manifest'), /Sealed, and staying sealed/); assert.equal(st(s, 'mbx_s05'), 'active:1');
  assert.match(choose(s, 'maren', 'Which do you need first'), /Before evening prayers today/);
  previewsPure(s, ['maren', 'bram']);
  choose(s, 'maren', 'You carry the damper'); assert.equal(st(s, 'mbx_s05'), 'active:3');
  setHour(s, 19);                                               // the first time lapses: nothing fails, nothing is deleted
  assert.equal(s.quests.mbx_s05.state, 'active'); assert.ok(C.evidence(s, 'parcelManifest'));
  assert.ok(!keyOf(s, 'maren', 'Here\'s the damper'));
  assert.match(choose(s, 'maren', 'I missed the time'), /Tomorrow, before six/);
  morning(s, 10); choose(s, 'dorran', 'damper ready'); assert.match(choose(s, 'maren', 'Here\'s the damper'), /smoke goes up/);
  assert.equal(st(s, 'mbx_s05'), 'active:4');
  choose(s, 'tolan', 'isn\'t urgent'); assert.equal(st(s, 'mbx_s05'), 'done:5');
  assert.match(use(s, 'mbx_notice')!, /Urgent \(safety\): stove damper.*Ceremonial: framed roll/);
  morning(s); assert.equal(logged(s, /now there are two/), 1);
});

t('S05: Bram carries on his round with consent; the player\'s feet stay free', () => {
  const s = ready(); setHour(s, 16);
  choose(s, 'maren', 'waiting on anything'); use(s, 'mbx_notice'); choose(s, 'tolan', 'manifest');
  assert.match(choose(s, 'maren', 'Which do you need first'), /Tomorrow, before evening prayers/);
  assert.ok(!keyOf(s, 'maren', 'Bram carries'), 'not without Bram\'s yes');
  choose(s, 'bram', 'carry Dorran\'s damper'); choose(s, 'maren', 'Bram carries');
  assert.equal(st(s, 'mbx_s05'), 'active:3'); setHour(s, 21); assert.equal(st(s, 'mbx_s05'), 'active:3');
  morning(s, 7); assert.equal(st(s, 'mbx_s05'), 'active:4'); assert.equal(logged(s, /damper is in, and the stove draws/), 1);
  setHour(s, 9); choose(s, 'tolan', 'isn\'t urgent'); assert.equal(st(s, 'mbx_s05'), 'done:5');
});

t('S02–S05: no base item or quest touched, no reward beyond the fix, consequences once; objects on open ground', () => {
  const s = ready(); s.inventory.pelt = 3; s.inventory.bread = 2;
  const base = JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), inv = JSON.stringify(s.inventory), c0 = s.crowns;
  choose(s, 'cael', 'Tankard chair'); choose(s, 'cael', 'May I look'); choose(s, 'tomlin', 'One of your chairs'); use(s, 'mbx_chair'); choose(s, 'cael', 'How do you mean'); choose(s, 'cael', 'Wipe the chalk');
  choose(s, 'tomlin', 'sing that one line'); choose(s, 'tomlin', 'How does the verse go'); choose(s, 'petch', 'missing verse'); use(s, 'mbx_songsheet'); choose(s, 'tomlin', 'Both verses on the sheet');
  choose(s, 'sera', 'New awning'); use(s, 'mbx_awning'); use(s, 'mbx_grindcorner'); choose(s, 'dorran', 'brackets'); choose(s, 'sera', 'Two diverters');
  assert.equal(JSON.stringify(s.inventory), inv); assert.equal(s.crowns, c0);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), base);
  for (let i = 0; i < 3; i++) morning(s, 21); const a = JSON.stringify(mbx(s)); morning(s, 21); assert.equal(JSON.stringify(mbx(s)), a);
  for (const id of ['mbx_chair', 'mbx_songsheet', 'mbx_awning', 'mbx_grindcorner'] as const) {
    const p = CHARTER_SPOTS[id], x = p.at[0] + 0.3 * Math.sin(p.face), z = p.at[1] + 0.3 * Math.cos(p.face);
    assert.ok(x > -41.4 && x < 41.4 && z > -25.4 && z < 31.4, `${id} inside the palisade`);
  }
  for (const q of CQ.CHARTER_QUESTS.filter(q => SQ.includes(q.id))) assert.ok(q.stages.some(st => st.talks?.some(t => t.commit)), `${q.id} has a decision`);
});


t('S06: the base well stays as it was; a second way is added the next morning, and gives no water by itself', () => {
  const s = ready();
  s.quests.well = { stage: 9, state: 'done', startDay: 0, doneDay: 3 }; s.story.flags.wellTainted = 0;     // FIXTURE: base well done
  const wellBefore = JSON.stringify([s.quests.well, s.story.flags.wellTainted]);
  choose(s, 'dorran', 'new well bucket'); assert.match(use(s, 'mbx_wellhook')!, /hook is at head height/);
  choose(s, 'petch', 'hard for you'); setHour(s, 13); choose(s, 'yara', 'hard for you'); assert.equal(st(s, 'mbx_s06'), 'active:2');
  previewsPure(s, ['dorran']);
  choose(s, 'dorran', 'A small bucket'); assert.match(use(s, 'mbx_wellhook')!, /goes on tomorrow/); assert.equal(st(s, 'mbx_s06'), 'active:3');
  const thirst = s.needs.hydration; morning(s, 9);
  assert.match(use(s, 'mbx_wellhook')!, /pour without holding the weight.*drinking still happens at the well/); assert.equal(s.needs.hydration, thirst, 'no water from the prop');
  assert.equal(st(s, 'mbx_s06'), 'done:4'); assert.equal(JSON.stringify([s.quests.well, s.story.flags.wellTainted]), wellBefore, 'base well untouched');
  assert.equal(logged(s, /pours without sitting down/), 1);
  const r = ready(); choose(r, 'dorran', 'new well bucket'); use(r, 'mbx_wellhook'); choose(r, 'petch', 'hard for you'); setHour(r, 7); choose(r, 'yara', 'hard for you');
  setHour(r, 10); choose(r, 'dorran', 'A hand winch'); morning(r); assert.match(use(r, 'mbx_wellhook')!, /Checked Monday/);
});

t('S07: the coat is never touched or taken; the player\'s own coat is never mistaken for it', () => {
  const s = ready(); s.gear.coat = true;                            // FIXTURE: a coat from Dorran's pelts quest
  choose(s, 'tomlin', 'Whose coat'); setHour(s, 12); assert.ok(!keyOf(s, 'vole', 'hearth peg'), 'Vole sleeps by day');
  setHour(s, 19); choose(s, 'vole', 'hearth peg'); assert.match(use(s, 'mbx_coatpeg')!, /Nobody needs to touch the coat/);
  assert.equal(st(s, 'mbx_s07'), 'active:2'); previewsPure(s, ['vole', 'tomlin']);
  choose(s, 'vole', 'A peg of its own'); assert.equal(s.gear.coat, true);
  morning(s); assert.equal(logged(s, /knocked a peg into the chimney breast/), 1); assert.match(use(s, 'mbx_coatpeg')!, /dripping on nobody/);
  for (const q of CQ.CHARTER_QUESTS.filter(q => q.id === 'mbx_s07')) for (const stg of q.stages) for (const tk of stg.talks ?? []) assert.doesNotMatch(tk.label, /take the coat|steal|throw|burn/i);
});

t('S08: Pip is credited and claimed by nobody; an adult can stand in; the official text is kept', () => {
  const s = ready();
  choose(s, 'petch', 'back of the contract board'); choose(s, 'tolan', 'test the Watch\'s drill notice');
  assert.match(use(s, 'mbx_drillnotice')!, /tertiary signal/); assert.equal(st(s, 'mbx_s08'), 'active:1');
  choose(s, 'petch', 'designated muster point'); setHour(s, 19); assert.ok(!keyOf(s, 'pip', 'little mark'), 'Pip is not asked after dark');
  setHour(s, 11); choose(s, 'pip', 'little mark'); assert.equal(st(s, 'mbx_s08'), 'active:2');
  previewsPure(s, ['tolan']); choose(s, 'tolan', 'short route card');
  const card = use(s, 'mbx_drillnotice')!; assert.match(card, /spotted by Pip/); assert.match(card, /tertiary signal/, 'the official text stays');
  morning(s); assert.equal(logged(s, /that's the gate/), 1);
  const all = JSON.stringify(s.story.flags) + s.log.map(l => l.text).join(' ') + card;
  assert.doesNotMatch(all, /pip:?home|pipHome|adopt|Pip's (mother|father|parents|home|house)|lives with Pip/i);
  assert.ok(!Object.keys(s.story.flags).some(k => /pip.*(home|house|family|parent)|(home|house).*pip/i.test(k)), 'no Pip home flag');
  const r = ready(); choose(r, 'petch', 'back of the contract board'); choose(r, 'tolan', 'test the Watch'); use(r, 'mbx_drillnotice'); choose(r, 'petch', 'muster point');
  setHour(r, 8); choose(r, 'sera', 'little mark'); assert.equal(st(r, 'mbx_s08'), 'active:2', 'an adult stands in for Pip');
  setHour(r, 10); choose(r, 'tolan', 'Read it aloud'); assert.match(use(r, 'mbx_drillnotice')!, /spotted by Sera.*|Read aloud at the well/);
});

console.log(`${passed} passed`);
