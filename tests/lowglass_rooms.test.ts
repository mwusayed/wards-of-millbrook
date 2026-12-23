// The Weight of Rain, B02: commands, events and room geometry.   Run: npm run test:lowglass
import './lowglass_helpers';
import assert from 'node:assert/strict';
import { Controller } from '../src/sim/lowglass/controller';
import { EventLog, token, type LgEvent } from '../src/sim/lowglass/events';
import { faults, walkFrom, discClear, type RoomDef } from '../src/sim/lowglass/rooms';
import { CELL } from './lowglass_cell';
let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const yes = () => true;

t('commands run in one fixed order: tick, then movement before attacks before mechanisms, then actor, then number', () => {
  const c = new Controller(); c.begin(); c.request(5, 'player', 'use', 'b'); c.request(5, 'player', 'cast', 'a'); c.request(5, 'hound', 'attack', 'player'); c.request(4, 'player', 'confirm', 'z'); c.request(9, 'player', 'use', 'late');
  assert.deepEqual(c.take(5, yes).map(a => a.target), ['z', 'player', 'a', 'b']); assert.equal(c.waiting, 1); assert.deepEqual(c.take(5, yes), []);
});
t('a command from an earlier visit, for a dead actor or a missing target is dropped, not kept', () => {
  const c = new Controller(); c.begin(); c.request(1, 'player', 'use', 'pin1'); c.begin(); assert.deepEqual(c.take(9, yes), []);
  c.request(2, 'player', 'use', 'gone'); assert.deepEqual(c.take(9, a => a.target !== 'gone'), []); assert.equal(c.waiting, 0);
});
t('one owner of the body; a menu drops what waits; a change of place counts up once', () => {
  const c = new Controller(), g = c.begin(); assert.ok(c.claim('travel')); assert.equal(c.claim('cast'), false); assert.ok(c.claim('travel')); c.release('cast'); assert.equal(c.owner, 'travel');
  c.request(1, 'player', 'cast', 'x'); c.clear(); assert.equal(c.owner, null); assert.equal(c.waiting, 0); assert.equal(c.generation, g); assert.equal(c.begin(), g + 1);
});
t('an event happens once per token, in order, and the log stays bounded', () => {
  const l = new EventLog(8), e = (n: number, tk: string): LgEvent => ({ token: tk, tick: n, target: 'x', kind: 'hit', value: 1 }), k = token(3, 'hound', 7, 'lunge', 'player');
  assert.equal(k, '3/hound/7/lunge/player'); assert.ok(l.emit(e(5, k))); assert.equal(l.emit(e(6, k)), false); assert.ok(l.emit(e(4, 'a'))); assert.deepEqual(l.drain().map(x => x.tick), [4, 5]); assert.deepEqual(l.drain(), []);
  for (let i = 0; i < 20; i++) l.emit(e(7, 'n' + i)); assert.equal(l.size, 8); l.sweep(200); assert.equal(l.size, 0); assert.ok(l.emit(e(201, k)));
});
t('the two-pad test cell is sound; a blocked pad, a walled-off pad, a missing exit and a bad number are each named', () => {
  assert.deepEqual(faults(CELL), []);
  const bad = (f: (d: RoomDef) => void) => { const d = structuredClone({ ...CELL, doors: CELL.doors.map(x => ({ ...x, open: undefined })) }) as RoomDef; f(d); return faults(d).join('; '); };
  assert.match(bad(d => d.solids.push({ minX: 2.8, maxX: 3.4, minZ: -0.3, maxZ: 0.3, h: 1 })), /pad "far" is blocked/);
  assert.match(bad(d => d.solids.push({ minX: -0.2, maxX: 0.2, minZ: -9, maxZ: 9, h: 3 })), /pad "far" cannot be reached/);
  assert.match(bad(d => { d.doors = []; }), /no way out/); assert.match(bad(d => { d.solids[0].maxX = NaN; }), /not a number/); assert.match(bad(d => { d.entry = 'attic'; }), /no pad "attic"/); assert.match(bad(d => { d.pads[1].id = d.pads[0].id; }), /share an id/);
});
t('reach: a 0.35 m body fits a 1.4 m pinch and a 1.0 m one, not a 0.6 m one; low steps do not block', () => {
  const room = { size: [10, 10] as [number, number] }, gate = (w: number) => [{ minX: -0.2, maxX: 0.2, minZ: -5, maxZ: -w / 2, h: 3 }, { minX: -0.2, maxX: 0.2, minZ: w / 2, maxZ: 5, h: 3 }];
  assert.ok(walkFrom(room, gate(1.4), [-3, 0])(3, 0)); assert.ok(walkFrom(room, gate(1.0), [-3, 0.1])(3, 0)); assert.equal(walkFrom(room, gate(0.6), [-3, 0])(3, 0), false);
  assert.equal(discClear(room, [{ minX: 0, maxX: 1, minZ: 0, maxZ: 1, h: 0.3 }], 0.5, 0.5, 0.35), false); assert.ok(discClear(room, [{ minX: 0, maxX: 1, minZ: 0, maxZ: 1, h: 0.3 }], 0.5, 0.5, 0.35, 0.6));
});
console.log(`${passed} passed`);
