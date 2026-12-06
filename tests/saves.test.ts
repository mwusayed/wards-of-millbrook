// P20 save fixtures: the save key and shape are unchanged; corrupt or unsupported payloads are refused, not applied.
// Run: npm run test:enemies
import assert from 'node:assert/strict';
import { deserialize, serialize, SAVE_KEY, newGame } from '../src/sim/state';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

t('the save key is unchanged', () => { assert.equal(SAVE_KEY, 'wards-of-millbrook-save-v1'); });

t('a current-version save round-trips its shape', () => {
  const g = newGame(7);
  const o = deserialize(serialize(g, { where: 'town' }));
  assert.ok(o); assert.equal(o!.s.minutes, g.minutes); assert.equal(o!.s.version, g.version); assert.deepEqual(o!.extra, { where: 'town' });
});

t('corrupt, truncated, empty and mis-shaped saves are refused (null), never applied', () => {
  const good = serialize(newGame(7), {});
  for (const bad of ['', '{', good.slice(0, good.length - 5), 'null', '{"s":null}', '{"s":{"minutes":"x","version":5}}', '{"s":{"minutes":1,"version":99}}', '[]']) {
    assert.equal(deserialize(bad), null, JSON.stringify(bad));
  }
});

t('an old v0.1-style save is migrated, not dropped', () => {
  const old = JSON.parse(serialize(newGame(7), {}));
  old.s.version = 1;
  const o = deserialize(JSON.stringify(old));
  assert.ok(o); assert.ok(o!.s.version > 1);
});

console.log(`${passed} passed`);
