// Headless tests for sound events, hearing and search points (P14). Pure: no three, PlayCanvas or DOM.
// Run: npm run test:enemies
import assert from 'node:assert/strict';
import { SoundBus, heardRadius, searchPoint, type SoundKind } from '../src/sim/senses';
import { ENEMY_CAPS } from '../src/sim/enemynav';
import { ENEMY_NAMES, type EnemyKind } from '../src/sim/contracts';
import { gameplayRng } from '../src/sim/rng';
import * as B from '../src/sim/balance';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const open = () => false;
const L = (id: number, x: number, z = 0) => ({ id, x, z });

t('a gunshot is heard at 29.9 m and not at 30.1 m; running at 7.9/8.1; walking at 2.9/3.1', () => {
  for (const [kind, r] of [['gunshot', 30], ['run', 8], ['walk', 3]] as [SoundKind, number][]) {
    assert.equal(B.SOUND_RADIUS[kind], r);
    const bus = new SoundBus(); bus.emit(kind, 'player', 0, 0, 0);
    const heard = bus.hear([L(1, r - 0.1), L(2, r + 0.1)], 0.1, open);
    assert.ok(heard.has(1), `${kind} at ${r - 0.1}`); assert.ok(!heard.has(2), `${kind} at ${r + 0.1}`);
  }
});

t('a wall taller than SOUND_WALL_H on the line halves the radius (gunshot heard at 14.9 m behind a wall, not at 15.1 m)', () => {
  assert.equal(heardRadius({ id: 1, kind: 'gunshot', emitter: 'p', x: 0, z: 0, t: 0, radius: 30 }, true), 15);
  const bus = new SoundBus(); bus.emit('gunshot', 'player', 0, 0, 0);
  const wall = (ax: number, az: number, bx: number, bz: number) => az !== bz || ax !== bx; // every line is walled
  const heard = bus.hear([L(1, 14.9), L(2, 15.1)], 0.1, wall);
  assert.ok(heard.has(1) && !heard.has(2));
});

t('one event reaches every listener in range and none outside (5 in, 2 out)', () => {
  const bus = new SoundBus(); const e = bus.emit('gunshot', 'player', 100, 100, 0);
  const ls = [L(1, 100, 110), L(2, 120, 100), L(3, 80, 90), L(4, 100, 72), L(5, 125, 115), L(6, 140, 100), L(7, 100, 131)];
  const heard = bus.hear(ls, 0.1, open);
  assert.deepEqual([...heard.keys()].sort(), [1, 2, 3, 4, 5]);
  for (const v of heard.values()) assert.equal(v.id, e.id);
});

t('an event is processed once per listener: a second hear() pass returns nothing new', () => {
  const bus = new SoundBus(); bus.emit('run', 'player', 0, 0, 0);
  assert.equal(bus.hear([L(1, 3)], 0.1, open).size, 1);
  assert.equal(bus.hear([L(1, 3)], 0.2, open).size, 0);
  assert.equal(bus.hear([L(2, 3)], 0.3, open).size, 1, 'a different listener still hears it');
});

t('two events in one pass: each listener gets the latest', () => {
  const bus = new SoundBus(); bus.emit('gunshot', 'player', 0, 0, 0); const b = bus.emit('gunshot', 'player', 5, 0, 0.05);
  const heard = bus.hear([L(1, 10), L(2, -10)], 0.1, open);
  assert.equal(heard.get(1)!.id, b.id); assert.equal(heard.get(2)!.id, b.id);
});

t('an event older than SOUND_TTL_S is never heard, even by a listener that arrives later', () => {
  const bus = new SoundBus(); bus.emit('gunshot', 'player', 0, 0, 0);
  bus.expire(B.SOUND_TTL_S + 0.01);
  assert.equal(bus.hear([L(1, 5)], B.SOUND_TTL_S + 0.01, open).size, 0);
  const bus2 = new SoundBus(); bus2.emit('gunshot', 'player', 0, 0, 0);
  assert.equal(bus2.hear([L(1, 5)], B.SOUND_TTL_S + 0.01, open).size, 0, 'hear() itself ignores stale events');
});

t('expired events are dropped and the bus never holds more than SOUND_MAX_EVENTS', () => {
  const bus = new SoundBus();
  for (let k = 0; k < 500; k++) bus.emit('walk', 'player', k, 0, k * 0.01);
  assert.ok(bus.size <= B.SOUND_MAX_EVENTS, `holds ${bus.size}`);
  bus.expire(100); assert.equal(bus.size, 0);
});

t('no all-pairs search: 200 listeners spread over 1 km and 10 events check far fewer than 2000 pairs', () => {
  const bus = new SoundBus(); const ls = [];
  for (let k = 0; k < 200; k++) ls.push(L(k + 1, (k % 20) * 50, Math.floor(k / 20) * 100));
  for (let k = 0; k < 10; k++) bus.emit('walk', 'player', k * 90, 450, 0);
  bus.hear(ls, 0.1, open);
  assert.ok(bus.checks < 200, `checked ${bus.checks} pairs`);
});

t('search points are deterministic, within SEARCH_RADIUS_M, and draw neither Math.random nor gameplayRng', () => {
  const mr = Math.random, gn = gameplayRng.next;
  Math.random = () => { throw new Error('Math.random'); }; gameplayRng.next = () => { throw new Error('gameplayRng'); };
  try {
    const a = [0, 1, 2].map(k => searchPoint(7, 1234, k, [10, 20])), b = [0, 1, 2].map(k => searchPoint(7, 1234, k, [10, 20]));
    assert.deepEqual(a, b);
    for (const p of a) { const d = Math.hypot(p[0] - 10, p[1] - 20); assert.ok(d >= B.SEARCH_RADIUS_M * 0.4 - 1e-9 && d <= B.SEARCH_RADIUS_M + 1e-9, `${d}`); }
    assert.notDeepEqual(searchPoint(8, 1234, 0, [10, 20]), a[0], 'another enemy searches elsewhere');
  } finally { Math.random = mr; gameplayRng.next = gn; }
});

t('caps: every kind hears; only the drowned, hollows and wights do not investigate', () => {
  for (const k of Object.keys(ENEMY_NAMES) as EnemyKind[]) {
    assert.equal(ENEMY_CAPS[k].hears, true, k);
    assert.equal(ENEMY_CAPS[k].investigates, !['drowned', 'hollow', 'wight'].includes(k), k);
  }
});

t('ENEMY_SENSE_KINDS matches the P14 ruling: every kind but the imp (playcanvas/audit/P14_SENSES.md)', () => {
  assert.deepEqual([...B.ENEMY_SENSE_KINDS].sort(), (Object.keys(ENEMY_NAMES) as EnemyKind[]).filter(k => k !== 'imp').sort());
});

console.log(`${passed} passed`);
