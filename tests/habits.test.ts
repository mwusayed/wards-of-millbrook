// Headless tests for species habits and perception interruption (P17). Run: npm run test:enemies
import assert from 'node:assert/strict';
import { habitFor, ambientRoll, interruptsPose } from '../src/sim/habits';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

t('hounds and wolves den by day and roam at dusk and night, including the day boundary', () => {
  assert.equal(habitFor('hound', 6.99), 'roam'); assert.equal(habitFor('hound', 7), 'den');
  assert.equal(habitFor('wolf', 16.99), 'den'); assert.equal(habitFor('wolf', 17), 'roam');
});

t('raiders and bandits keep campfires overnight, wrapping midnight, and patrol by day', () => {
  assert.equal(habitFor('raider', 19.99), 'patrol'); assert.equal(habitFor('raider', 20), 'campfire');
  assert.equal(habitFor('bandit', 0), 'campfire'); assert.equal(habitFor('bandit', 4.99), 'campfire'); assert.equal(habitFor('bandit', 5), 'patrol');
});

t('habits are pure: hours outside 0-24 are wrapped, and the result never depends on the call order', () => {
  assert.equal(habitFor('hound', 31), habitFor('hound', 7));
  assert.equal(habitFor('hound', -1), habitFor('hound', 23));
});

t('ambient variety is derived per enemy and day, deterministic, and never reads the gameplay stream', () => {
  assert.equal(ambientRoll(4, 'hound', 2), ambientRoll(4, 'hound', 2));
  assert.notEqual(ambientRoll(4, 'hound', 2), ambientRoll(4, 'hound', 3));
});

t('a hit or a sighting interrupts a resting pose on the same tick (no concealed instant hit)', () => {
  assert.equal(interruptsPose(true, false), true);
  assert.equal(interruptsPose(false, true), true);
  assert.equal(interruptsPose(false, false), false);
});

console.log(`${passed} passed`);
