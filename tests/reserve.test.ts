// Headless tests for furniture reservations (Stage B, P09): one holder per spot, bounded in time, released by its
// holder only. Run: npm run test:routine
import assert from 'node:assert/strict';
import { Reservations, queuePlace } from '../src/sim/reserve';
import * as B from '../src/sim/balance';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

t('a free spot can be claimed, and then it is held', () => {
  const r = new Reservations();
  assert.equal(r.claim('privy', 'bram', 100, 108), true);
  assert.equal(r.holder('privy', 101), 'bram');
});

t('a held spot refuses anyone else until it is released', () => {
  const r = new Reservations(); r.claim('privy', 'sera', 100, 110);
  assert.equal(r.claim('privy', 'bram', 102, 110), false);
  assert.equal(r.holder('privy', 102), 'sera');
  r.release('privy', 'sera');
  assert.equal(r.claim('privy', 'bram', 103, 110), true);
});

t('only the holder can release a spot', () => {
  const r = new Reservations(); r.claim('bed', 'bram', 0, 400);
  r.release('bed', 'sera');
  assert.equal(r.holder('bed', 10), 'bram');
});

t('a claim lapses at its end time, so a stuck holder cannot keep a spot', () => {
  const r = new Reservations(); r.claim('privy', 'sera', 100, 108);
  assert.equal(r.holder('privy', 107.9), 'sera');
  assert.equal(r.holder('privy', 108), null);
  assert.equal(r.claim('privy', 'bram', 108, 116), true);
});

t('the holder may renew its own claim', () => {
  const r = new Reservations(); r.claim('seat', 'bram', 0, 20);
  assert.equal(r.claim('seat', 'bram', 15, 40), true);
  assert.equal(r.holder('seat', 30), 'bram');
});

t('releasing everything a holder has frees only that holder\'s spots', () => {
  const r = new Reservations(); r.claim('bed', 'bram', 0, 400); r.claim('seat', 'bram', 0, 400); r.claim('privy', 'sera', 0, 400);
  r.releaseAll('bram');
  assert.equal(r.holder('bed', 1), null); assert.equal(r.holder('seat', 1), null); assert.equal(r.holder('privy', 1), 'sera');
});

t('claimAll is all or none', () => {
  const r = new Reservations();
  // a chat takes both partners together: each partner is one key, held by the chat
  assert.equal(r.claimAll(['chatting:a', 'chatting:b'], 'chat:a+b', 100, 120), true);
  assert.equal(r.holder('chatting:a', 101), 'chat:a+b'); assert.equal(r.holder('chatting:b', 101), 'chat:a+b');
  assert.equal(r.claimAll(['chatting:a', 'chatting:b'], 'chat:a+b', 102, 120), true, 'already held by the same claimant');
  // one partner already taken by another chat: nothing is taken, the free partner stays free
  r.claim('chatting:c', 'chat:b+c', 100, 120);
  assert.equal(r.claimAll(['chatting:c', 'chatting:d'], 'chat:c+d', 105, 120), false);
  assert.equal(r.holder('chatting:d', 105), null); assert.equal(r.holder('chatting:c', 105), 'chat:b+c');
  // a lapsed claim does not block, and releasing the claimant frees every key at once
  assert.equal(r.claimAll(['chatting:c', 'chatting:d'], 'chat:c+d', 121, 130), true);
  r.releaseAll('chat:a+b');
  assert.equal(r.holder('chatting:a', 103), null); assert.equal(r.holder('chatting:b', 103), null); assert.equal(r.holder('chatting:c', 122), 'chat:c+d');
});

t('queue places (P12): k = 0.. stand LIFE_QUEUE_STEP apart, back from the approach, away from the spot', () => {
  const spot: [number, number] = [0, 0], ap: [number, number] = [0, 1], d = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.equal(B.LIFE_QUEUE_STEP, 0.7); assert.equal(B.LIFE_QUEUE_PLACES, 4);
  for (let k = 0; k < B.LIFE_QUEUE_PLACES; k++) {
    const q = queuePlace(spot, ap, k);
    assert.ok(Math.abs(d(q, ap) - 0.7 * (k + 1)) < 1e-9, `place ${k} is ${d(q, ap)} m back`);
    assert.ok(d(q, spot) > d(ap, spot), `place ${k} is further from the spot than the approach`);
    if (k) assert.ok(Math.abs(d(q, queuePlace(spot, ap, k - 1)) - 0.7) < 1e-9, 'consecutive places 0.7 m apart');
  }
  const diag = queuePlace([1, 1], [2, 2], 0);
  assert.ok(Math.abs(diag[0] - (2 + 0.7 / Math.SQRT2)) < 1e-9 && Math.abs(diag[1] - (2 + 0.7 / Math.SQRT2)) < 1e-9, JSON.stringify(diag));
  const same = queuePlace([3, 3], [3, 3], 1);
  assert.ok(Math.abs(d(same, [3, 3]) - 1.4) < 1e-9, 'a spot without an approach still queues back');
});

console.log(`\n${passed} reservation tests passed`);
