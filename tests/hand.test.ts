// Auto Play's hand-over (0.11.0), the parts that need no page. Run: node --import tsx tests/hand.test.ts
import assert from 'node:assert/strict';
(globalThis as any).window = globalThis;   // the bridge reads the page's globals only when it runs
const { readOpts, readSession, ago } = await import('../playcanvas/bridge/autoplay/hand');
let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const NOW = 1_800_000_000_000, good = { v: 1, on: true, mode: 'side', trip: { label: 'Home', x: 1, z: 2, near: 2 }, errand: null, at: NOW - 60_000 };
t('one-way choices are the player\'s unless they have said otherwise', () => assert.equal(readOpts(null).choices, 'ask'));
t('saved options are checked one by one', () => assert.deepEqual(readOpts({ fights: 'mine', choices: 'burn it all', takes: false, back: 7, extra: 1 }), { fights: 'mine', choices: 'ask', takes: false, back: 'carry', strip: 'small' }));
t('a session that was playing is offered again', () => { const s = readSession(good, NOW)!; assert.equal(s.mode, 'side'); assert.deepEqual(s.trip, { label: 'Home', x: 1, z: 2, near: 2 }); });
t('one that was stopped, is damaged, or is a week old is not', () => { for (const o of [null, 5, {}, { ...good, on: false }, { ...good, v: 2 }, { ...good, mode: 'sleepwalk' }, { ...good, at: 'yesterday' }, { ...good, at: NOW - 8 * 864e5 }]) assert.equal(readSession(o, NOW), null, JSON.stringify(o)); });
t('a damaged journey is dropped, the rest kept', () => { assert.equal(readSession({ ...good, trip: { label: 'x', x: 'NaN', z: 1 } }, NOW)!.trip, null); assert.equal(readSession({ ...good, trip: { label: 'x'.repeat(200), x: 1, z: 1 } }, NOW)!.trip!.label.length, 60); });
t('how long it was, in words', () => { assert.equal(ago(400), 'a moment'); assert.equal(ago(45e3), '45 seconds'); assert.equal(ago(240e3), '4 minutes'); assert.equal(ago(3 * 3600e3), '3 hours'); assert.equal(ago(3 * 864e5), '3 days'); });
console.log(`${passed} passed`);
