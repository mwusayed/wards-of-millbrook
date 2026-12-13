// Headless tests for ranged cover and fear (P16). Run: npm run test:enemies
import assert from 'node:assert/strict';
import { coverRing, chooseCover, updateFear, RewardLedger } from '../src/sim/cover';
import * as B from '../src/sim/balance';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const P = (x: number, z: number, o: Partial<{ reachable: boolean; hidden: boolean; routeCost: number }> = {}) => ({ x, z, reachable: true, hidden: true, routeCost: 2, ...o });
const threat = { x: 0, z: 0 };

t('P16 shipped flags: cover and fear on (play-test build)', () => { assert.equal(B.COVER_ENABLED, true); assert.equal(B.FEAR_ENABLED, true); });

t('unreachable or unoccluded cover is never chosen; no valid cover falls back to null (engage in the open)', () => {
  assert.equal(chooseCover([P(3, 0, { reachable: false }), P(4, 0, { hidden: false })], threat), null);
  assert.equal(chooseCover([], threat), null);
  assert.equal(chooseCover([P(3, 0, { routeCost: Infinity })], threat), null);
});

t('the cheapest reachable hidden point is chosen, ties broken by position', () => {
  const c = chooseCover([P(5, 0, { routeCost: 9 }), P(3, 0, { routeCost: 2 }), P(0, 3, { routeCost: 2 })], threat);
  assert.deepEqual([c!.x, c!.z], [0, 3]);
});

t('fear: repeated threshold crossings at the edge do not oscillate (one enter, held for FEAR_COMMIT_S)', () => {
  {
    let s = { fleeing: false, since: 0 };
    s = updateFear('raider', 0.19, 0, s, true); assert.equal(s.fleeing, true);
    const enterSince = s.since;
    for (let i = 1; i <= 10; i++) s = updateFear('raider', i % 2 ? 0.21 : 0.19, 0.1 * i, s, true);
    assert.equal(s.fleeing, true); assert.equal(s.since, enterSince);
    s = updateFear('raider', 0.4, B.FEAR_COMMIT_S + 0.1, s, true); assert.equal(s.fleeing, false);
  }
});

t('fear never enters for undead or for kinds outside the list', () => {
  {
    for (const k of ['wight', 'hollow', 'drowned', 'shade', 'hound']) assert.equal(updateFear(k, 0.05, 0, { fleeing: false, since: 0 }, true).fleeing, false, k);
  }
});

t('target loss and region reentry do not pay again; a kill after retreat pays once', () => {
  const ledger = new RewardLedger();
  assert.equal(ledger.pay('enc1', 7), true);   // first kill
  assert.equal(ledger.pay('enc1', 7), false);  // kill again after retreat/reentry
  assert.equal(ledger.pay('enc1', 8), true);   // a different entity in the same encounter pays its own once
});

t('F8: the cover search tries P16\'s ring first (8 at 3 m), then 12 bearings at 2 and 4.5 m', () => {
  const [first, more] = coverRing(10, -5);
  assert.equal(first.length, 8); assert.ok(first.every(p => p.r === 3));
  assert.equal(more.length, 24); assert.deepEqual([...new Set(more.map(p => p.r))], [2, 4.5]);
  for (const p of [...first, ...more]) assert.ok(Math.abs(Math.hypot(p.x - 10, p.z + 5) - p.r) < 1e-9);
  assert.ok(Math.abs(first[0].x - 13) < 1e-9 && Math.abs(first[2].z - -2) < 1e-9, 'same points as P16 (bearings k * 45 degrees)');
});
console.log(`${passed} passed`);
