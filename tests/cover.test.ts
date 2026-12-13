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

t('F8: the cover search tries 12 bearings on three rings (2, 3 and 4.5 m), nearest ring first', () => {
  const pts = coverRing(10, -5);
  assert.equal(pts.length, 36);
  assert.deepEqual([...new Set(pts.map(p => p.r))], [2, 3, 4.5]);
  for (const p of pts) assert.ok(Math.abs(Math.hypot(p.x - 10, p.z + 5) - p.r) < 1e-9);
});
console.log(`${passed} passed`);
