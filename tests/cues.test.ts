// Headless tests for residents' sound cues (Stage B, P11): each cue once, a few a second at most, quiet, and only close by.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { CueGate, cueVolume, snorePeriod } from '../src/render/cues';
import { Sfx, CUE_KINDS } from '../src/render/audio';
import { APPROVED } from '../src/sim/residents';
import * as B from '../src/sim/balance';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

t('each cue id plays once, and is forgotten after 120 s', () => {
  const g = new CueGate(4);
  assert.equal(g.allow('creak:bram:1', 0), true);
  assert.equal(g.allow('creak:bram:1', 0.5), false);
  assert.equal(g.allow('creak:bram:1', 119), false);
  assert.equal(g.allow('creak:bram:1', 121), true);
});

t('at most four plays in any one second', () => {
  const g = new CueGate(4);
  const got = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((at, i) => g.allow(`c${i}`, at));
  assert.deepEqual(got, [true, true, true, true, false, false]);
  assert.equal(g.allow('late', 0.95), false, 'the window slides: four plays since -0.05');
  assert.equal(g.allow('later', 1.05), true, 'the play at 0 has left the window');
});

t('a cue refused for the rate is not remembered, so it may play a moment later', () => {
  const g = new CueGate(1);
  assert.equal(g.allow('a', 0), true); assert.equal(g.allow('b', 0.2), false); assert.equal(g.allow('b', 1.1), true);
});

t('cue volume falls with distance: snores within 4 m, the rest within 6 m, nothing beyond', () => {
  assert.deepEqual(B.LIFE_CUE_RADIUS, { snore: 4, other: 6 });
  assert.equal(cueVolume('snore', 0), 1); assert.equal(cueVolume('creak', 0), 1);
  assert.equal(cueVolume('snore', 4.01), 0); assert.ok(cueVolume('snore', 3.9) > 0);
  assert.equal(cueVolume('splash', 6.01), 0); assert.ok(cueVolume('latch', 5) > 0);
  for (const k of CUE_KINDS) for (let d = 0; d < 6; d += 0.25) assert.ok(cueVolume(k, d + 0.25) <= cueVolume(k, d), `${k} at ${d} m`);
});

t('snore periods are seeded per resident, between 3.5 and 5 s', () => {
  const ps = APPROVED.map(snorePeriod);
  assert.ok(ps.every(p => p >= 3.5 && p <= 5), String(ps));
  assert.deepEqual(APPROVED.map(snorePeriod), ps, 'the same every time');
  assert.ok(new Set(ps.map(p => p.toFixed(3))).size > 3, 'not all alike');
});

// a stand-in audio context that records every gain the cues ramp to
function fakeSfx() {
  const peaks: number[] = [];
  const param = (gain = false) => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(v: number) { if (gain) peaks.push(v); }, cancelScheduledValues() {}, setTargetAtTime() {} });
  const node = () => { const n: Record<string, unknown> = { connect: (x: unknown) => x, start() {}, stop() {}, gain: param(true), frequency: param(), Q: param(), pan: param(), playbackRate: param(), type: '', buffer: null }; return n; };
  const ctx = { currentTime: 0, sampleRate: 8000, destination: node(), createGain: node, createBiquadFilter: node, createBufferSource: node, createStereoPanner: node, createOscillator: node };
  const s = new Sfx(); (s as unknown as { ctx: unknown }).ctx = ctx; (s as unknown as { master: unknown }).master = node();
  return { s, peaks };
}

t('cue sounds are quiet: every peak is at most 0.08 x the volume, and nothing plays at volume 0', () => {
  assert.deepEqual([...CUE_KINDS].sort(), ['clink', 'creak', 'latch', 'snore', 'splash']);
  const later = globalThis.setTimeout;   // a layer that starts a moment later plays now, so its peak is counted too
  (globalThis as { setTimeout: unknown }).setTimeout = (f: () => void) => { f(); return 0; };
  try { for (const k of CUE_KINDS) for (const vol of [1, 0.5, 0.1]) {
    const { s, peaks } = fakeSfx(); s[k](vol);
    const top = Math.max(...peaks.filter(v => v > 0.0001));
    assert.ok(peaks.length > 0, `${k}: silent`); assert.ok(top <= 0.08 * vol + 1e-9, `${k} at ${vol}: peak ${top}`);
  } } finally { globalThis.setTimeout = later; }
  for (const k of CUE_KINDS) { const { s, peaks } = fakeSfx(); s[k](0); assert.equal(peaks.length, 0, `${k} at volume 0`); }
});

console.log(`\n${passed} cue tests passed`);
