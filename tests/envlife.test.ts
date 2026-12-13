// Headless tests for household lights and smoke budgets (P18). Run: npm run test:enemies
import assert from 'node:assert/strict';
import { pickWindowLights, windowGlow, SmokePool, LIGHT_BUDGET, awakeHomes } from '../src/sim/envlife';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

t('sleeping households get no glow and no real light', () => {
  assert.equal(windowGlow(false), 0);
  assert.deepEqual(pickWindowLights([{ id: 1, x: 0, z: 0, awake: false }], { x: 0, z: 0 }), []);
});

t('real window lights never exceed the budget; the nearest awake windows win, ties by id', () => {
  const cands = Array.from({ length: 20 }, (_, i) => ({ id: i, x: i, z: 0, awake: true }));
  const got = pickWindowLights(cands, { x: 0, z: 0 });
  assert.equal(got.length, LIGHT_BUDGET);
  assert.deepEqual(got, [0, 1, 2, 3, 4, 5, 6, 7]);
});

t('the smoke pool is bounded: a full pool refuses a puff and reuses released slots', () => {
  const p = new SmokePool(2);
  const a = p.acquire(), b = p.acquire();
  assert.equal(p.acquire(), -1); assert.equal(p.active, 2);
  p.release(a); assert.equal(p.acquire(), a);
  assert.notEqual(a, b);
});

t('P18 wiring: a home glows while someone is at home and awake; asleep, out at work or walking, it is dark', () => {
  const lit = awakeHomes([
    { home: 'hh_a', anchor: 'hh_a.seat.x', asleep: false },        // at the table
    { home: 'hh_b', anchor: 'hh_b.bed.y', asleep: true },          // asleep
    { home: 'hh_c', anchor: 'stop:1', asleep: false },             // at work
    { home: 'hh_d', anchor: null, asleep: false },                 // no block yet
    { home: 'hh_e', anchor: 'hh_e.privy', asleep: false }, { home: 'hh_e', anchor: 'hh_e.bed.z', asleep: true },
  ]);
  assert.deepEqual([...lit].sort(), ['hh_a', 'hh_e']);
});

console.log(`${passed} passed`);
