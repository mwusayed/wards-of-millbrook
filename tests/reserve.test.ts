// Headless tests for furniture reservations (Stage B, P09): one holder per spot, bounded in time, released by its
// holder only. Run: npm run test:routine
import assert from 'node:assert/strict';
import { Reservations } from '../src/sim/reserve';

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

console.log(`\n${passed} reservation tests passed`);
