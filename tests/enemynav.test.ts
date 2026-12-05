// Headless tests for enemy capabilities and enemy navigation (P13). The capability table and the navigation rules are
// pure (src/sim/enemynav.ts); the enemy and boss definitions are read from the render modules only to guard that P13
// changes no stat. Run: npm run test:enemies
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENEMY_CAPS, BOSSES, AreaMaps, type EnemyCaps } from '../src/sim/enemynav';
import { findPath, type NavBox } from '../src/sim/nav';
import * as B from '../src/sim/balance';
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

// ---- P13 Task 2: enemy area maps ----
const box = (minX: number, maxX: number, minZ: number, maxZ: number, h = 2): NavBox => ({ minX, maxX, minZ, maxZ, h });
const maps = (boxes: NavBox[], blocked: NavBox[] = [], terrain: (x: number, z: number) => 'water' | 'deepWater' | null = () => null, caps?: Record<EnemyKind, EnemyCaps>) =>
  new AreaMaps(() => boxes, () => blocked, terrain, caps);

t('an area grid is built once per window and radius, and reused', () => {
  const m = maps([box(4, 6, 4, 6)]);
  const a = m.grid([0, 0], 'imp');
  assert.equal(m.builds, 1);
  assert.equal(m.grid([10, -10], 'imp'), a, 'homes that snap to the same window share the grid');
  assert.equal(m.builds, 1);
  assert.notEqual(m.grid([0, 0], 'boar'), a, 'another radius is another grid');
  assert.equal(m.builds, 2);
  assert.equal(m.grid([0, 0], 'raider'), m.grid([0, 0], 'smuggler'), 'one grid per radius, not per kind');
  assert.equal(a.area.x1 - a.area.x0, B.ENEMY_NAV_AREA);
  assert.ok(a.area.x0 <= -B.ENEMY_NAV_AREA / 2 + B.ENEMY_NAV_AREA_SNAP && a.area.x1 >= B.ENEMY_NAV_AREA / 2 - B.ENEMY_NAV_AREA_SNAP);
});

t('the LRU keeps at most ENEMY_NAV_MAX_GRIDS', () => {
  const m = maps([]);
  for (let k = 0; k < B.ENEMY_NAV_MAX_GRIDS + 3; k++) m.grid([k * B.ENEMY_NAV_AREA_SNAP * 2, 0], 'imp');
  assert.equal(m.size, B.ENEMY_NAV_MAX_GRIDS);
  const builds = m.builds; m.grid([(B.ENEMY_NAV_MAX_GRIDS + 2) * B.ENEMY_NAV_AREA_SNAP * 2, 0], 'imp');
  assert.equal(m.builds, builds, 'the newest is kept');
  m.grid([0, 0], 'imp');
  assert.equal(m.builds, builds + 1, 'the oldest was dropped');
});

// a 6 m room with a 1.2 m doorway in its south wall (z = 0), the opening from x 4.5 to 5.7
const ROOM = [box(2, 4.5, -0.1, 0.1), box(5.7, 8, -0.1, 0.1), box(1.9, 2.1, -0.1, 6), box(7.9, 8.1, -0.1, 6), box(1.9, 8.1, 5.9, 6.1)];
const DOOR = box(4.5, 5.7, -0.6, 0.6, 0);

t('home doorways are blocked for enemy grids, open or shut', () => {
  assert.ok(findPath(maps(ROOM).grid([0, 0], 'imp'), [5, -4], [5, 3]).ok, 'without the doorway box the room is open');
  assert.deepEqual(findPath(maps(ROOM, [DOOR]).grid([0, 0], 'imp'), [5, -4], [5, 3]), { ok: false, reason: 'no-route' }, 'a door at h 0 (open) still blocks');
});

t("narrow gaps follow the kind's radius", () => {
  const gap = (w: number) => [box(-70, 4.5, -0.1, 0.1), box(4.5 + w, 70, -0.1, 0.1)]; // across the whole window
  // 0.9 m: an imp (0.3, needs 0.6) passes; a boar (0.55, needs 1.1) cannot
  assert.ok(findPath(maps(gap(0.9)).grid([0, 0], 'imp'), [5, -4], [5, 4]).ok);
  assert.deepEqual(findPath(maps(gap(0.9)).grid([0, 0], 'boar'), [5, -4], [5, 4]), { ok: false, reason: 'no-route' });
  // 1.25 m, on the cell lines: the boar's body fits and the grid lets it through
  assert.ok(findPath(maps(gap(1.25)).grid([0, 0], 'boar'), [5, -4], [5, 4]).ok);
});

t('a terrain a kind avoids is blocked for it, not for others', () => {
  const caps = { ...ENEMY_CAPS, imp: { ...ENEMY_CAPS.imp, avoids: ['water'] as ('water' | 'deepWater')[] } };
  const river = (x: number) => (Math.abs(x) < 2 ? 'water' as const : null);
  const m = maps([], [], river, caps);
  assert.deepEqual(findPath(m.grid([0, 0], 'imp'), [-5, 0], [5, 0]), { ok: false, reason: 'no-route' });
  assert.ok(findPath(m.grid([0, 0], 'raider'), [-5, 0], [5, 0]).ok);
});

t('a topology change rebuilds the area grid', () => {
  const boxes = [box(4, 6, 4, 6)];
  const m = new AreaMaps(() => boxes, () => [], () => null);
  const a = m.grid([0, 0], 'imp');
  boxes.push(box(-1, 1, -70, 70)); // across the whole window
  assert.equal(m.grid([0, 0], 'imp'), a, 'no rebuild until told');
  m.invalidate();
  const b = m.grid([0, 0], 'imp');
  assert.notEqual(b, a);
  assert.equal(m.builds, 2);
  assert.deepEqual(findPath(b, [-5, 0], [5, 0]), { ok: false, reason: 'no-route' });
});

console.log(`${passed} passed`);
