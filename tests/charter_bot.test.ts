// N03: the bot's commitment guard (playcanvas/bridge/autoplay/world.ts pressable): it never presses a preview, never a
// one-way choice the policy does not name, and still presses every ordinary conversation step. Run: npm run test:charter
import assert from 'node:assert/strict';
(globalThis as any).window = globalThis;   // the bot's modules read window when they load
const S = await import('../src/sim/story');
const { pressable, COMMIT_POLICY } = await import('../playcanvas/bridge/autoplay/world');

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const g = { S };
const opts = () => S.QUESTS.flatMap(q => q.stages.flatMap((st, si) => (st.talks ?? []).map((tk, ti) => ({ q: q.id, key: `stage:${q.id}:${si}:${ti}`, tk }))));

t('no policy for the Charter has been accepted', () => { assert.deepEqual(Object.keys(COMMIT_POLICY), []); });

t('every Charter final choice and preview is refused; every other Charter step is allowed', () => {
  const mbx = opts().filter(o => o.q.startsWith('mbx_'));
  assert.ok(mbx.filter(o => o.tk.commit).length >= 10 && mbx.filter(o => o.tk.preview).length >= 10);
  for (const o of mbx) assert.equal(pressable(g, o.key, o.tk.label), !o.tk.commit && !o.tk.preview, o.key + ' ' + o.tk.label);
  for (const q of S.QUESTS.filter(q => q.id.startsWith('mbx_') && q.offer)) assert.equal(pressable(g, 'offer:' + q.id, q.offer!.label), true);
});

t('base quests are untouched by the guard (none of them is marked)', () => {
  for (const o of opts().filter(o => !o.q.startsWith('mbx_'))) assert.equal(pressable(g, o.key, o.tk.label), true, o.key);
});

t('an accepted policy entry would allow exactly the choice it names', () => {
  COMMIT_POLICY.mbx_s01 = /^Record the barter/;
  try {
    const s01 = opts().filter(o => o.q === 'mbx_s01' && o.tk.commit);
    assert.deepEqual(s01.map(o => pressable(g, o.key, '⚑ ' + o.tk.label)), s01.map(o => /^Record the barter/.test(o.tk.label)));
  } finally { delete COMMIT_POLICY.mbx_s01; }
});

// ── playtest pass: decision stages and the wait ──
const { bot } = await import('../playcanvas/bridge/autoplay/state');
const { decisionWaiting } = await import('../playcanvas/bridge/autoplay/story');
const C = await import('../src/sim/charter');
const { freePlay, setHour } = await import('./charter_helpers');
C.CHARTER.enabled = true;

t('a decision stage\'s other steps are pressed once each; ordinary stages repeat as before', () => {
  const m10 = S.quest('mbx_m10')!, st2 = m10.stages[2]; assert.equal(st2.decision, true);
  const i = st2.talks!.findIndex(x => /Change the draft/.test(x.label)), key = `stage:mbx_m10:2:${i}`;
  bot.pressed.clear(); assert.equal(pressable(g, key, st2.talks![i].label), true);
  bot.pressed.add(key); assert.equal(pressable(g, key, st2.talks![i].label), false, 'not again');
  const plain = opts().find(o => o.q === 'mbx_m02' && !o.tk.commit && !o.tk.preview && !S.quest('mbx_m02')!.stages[Number(o.key.split(':')[2])].decision)!;
  bot.pressed.add(plain.key); assert.equal(pressable(g, plain.key, plain.tk.label), true, 'a non-decision step is not limited');
  bot.pressed.clear();
});

t('decisionWaiting: M01\'s keep-or-custody choice is the player\'s, named with both options; M12\'s closing is a dialog at home', () => {
  const s = freePlay(); s.quests.mbx_m01 = { stage: 3, state: 'active', startDay: 1, doneDay: 0 }; setHour(s, 10);
  const w = decisionWaiting({ S, s }, { id: 'mbx_m01', stage: 3 });
  assert.ok(w && w.npc === C.clerk(s) && /Keep it at home/.test(w.label) && /public custody/.test(w.label), JSON.stringify(w));
  s.quests.mbx_m12 = { stage: 1, state: 'active', startDay: 1, doneDay: 0 };
  const h = decisionWaiting({ S, s }, { id: 'mbx_m12', stage: 1 });
  assert.ok(h && h.at === 'mbx_m_home', JSON.stringify(h));
  s.quests.mbx_m02 = { stage: 0, state: 'active', startDay: 1, doneDay: 0 };
  assert.equal(decisionWaiting({ S, s }, { id: 'mbx_m02', stage: 0 }), null, 'an ordinary stage is not a wait');
});

console.log(`${passed} passed`);
