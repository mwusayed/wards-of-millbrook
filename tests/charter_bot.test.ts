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

console.log(`${passed} passed`);
