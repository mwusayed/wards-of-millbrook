// Headless tests for enemy capabilities and enemy navigation (P13). The capability table and the navigation rules are
// pure (src/sim/enemynav.ts); the enemy and boss definitions are read from the render modules only to guard that P13
// changes no stat. Run: npm run test:enemies
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENEMY_CAPS, BOSSES } from '../src/sim/enemynav';
import { ENEMY_NAMES, type EnemyKind } from '../src/sim/contracts';
import { DEFS, RESIST } from '../src/render/enemies';
import { PATRIARCH } from '../src/render/boss';
import { WRAITH } from '../src/render/wraith';
import { ENGINE } from '../src/render/mine';
import { ORM } from '../src/render/barrow';
import { MOTHER } from '../src/render/seacave';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const KINDS = Object.keys(ENEMY_NAMES) as EnemyKind[];

t('every EnemyKind has caps, and each radius equals DEFS[kind].radius', () => {
  assert.deepEqual(Object.keys(ENEMY_CAPS).sort(), [...KINDS].sort());
  for (const k of KINDS) assert.equal(ENEMY_CAPS[k].radius, DEFS[k].radius, k);
});

t('no kind opens doors or climbs', () => {
  for (const k of KINDS) { assert.equal(ENEMY_CAPS[k].opensDoors, false, k); assert.equal(ENEMY_CAPS[k].climbs, false, k); }
});

t('the wisp floats; every other kind walks', () => {
  for (const k of KINDS) assert.equal(ENEMY_CAPS[k].move, k === 'wisp' ? 'float' : 'walk', k);
});

t('the shipped table avoids no terrain (all kinds wade, as the source)', () => {
  for (const k of KINDS) assert.deepEqual(ENEMY_CAPS[k].avoids, [], k);
});

t('the roster is 14 kinds and 5 bosses', () => {
  assert.equal(KINDS.length, 14);
  assert.deepEqual(BOSSES.map(b => b.id), ['patriarch', 'wraith', 'engine', 'orm', 'mother']);
  const hp: Record<string, number> = { patriarch: PATRIARCH.hp, wraith: WRAITH.hp, engine: ENGINE.hp, orm: ORM.hp, mother: MOTHER.hp };
  for (const b of BOSSES) assert.equal(b.hp, hp[b.id], b.id);
});

t('DEFS and RESIST are unchanged', () => {
  const snap = JSON.parse(readFileSync(new URL('./fixtures/enemy-defs-p13.json', import.meta.url), 'utf8'));
  assert.deepEqual({ DEFS, RESIST, bosses: { PATRIARCH, WRAITH, ENGINE, ORM, MOTHER } }, snap);
});

console.log(`${passed} passed`);
