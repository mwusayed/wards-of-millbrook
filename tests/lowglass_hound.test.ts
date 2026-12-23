// The Weight of Rain, F01: the Gauge Hound (H1) in Chalk Landing's real plan, without a browser. Its numbers, its tells, one blow a
// leap, the grille, and giving up.
import './lowglass_helpers';
import assert from 'node:assert/strict';
import { Threat, H1, T, type Senses, type Mode } from '../src/sim/lowglass/profiles';
import { nextStep, discClear, type Box2 } from '../src/sim/lowglass/rooms';
import { Z1, Z1_ROUND as ROUND, solidsNow } from '../src/sim/lowglass/map';
let n = 0; const ok = (name: string, f: () => void) => { f(); n++; console.log('ok   ' + name); };
const OPEN = solidsNow(Z1), SHUT = solidsNow(Z1, { grille: true });
const inRefuge = (x: number, z: number) => Z1.refuge.some(r => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
const world = (x: number, z: number, o: Partial<Senses> = {}): Senses => ({ me: [x, 0, z], alive: true, room: Z1, solids: OPEN, safe: inRefuge(x, z), inside: z < -2.7 && x < -2.5, noise: null, ...o });
const hound = () => new Threat(H1, ROUND);
/** Run until a mode is reached; returns ticks, or -1. */
const until = (h: Threat, w: Senses | (() => Senses), m: Mode, max = 600) => { for (let i = 1; i <= max; i++) { h.step(typeof w === 'function' ? w() : w); if (h.mode === m) return i; } return -1; };

ok('its numbers are the design\'s', () => { assert.deepEqual([H1.hp, H1.speed, H1.vision, H1.reach, H1.damage, H1.windup, H1.recovery, H1.hear, H1.leap, H1.frost], [40, 5.6, 18, 1.6, 10, 14, 24, 11, 2, 1.4]); });
ok('left alone it goes up and down its rail for a minute, never out of the pen and never into a wall', () => { const h = hound(); let lo = 0, hi = -99; for (let i = 0; i < 1800; i++) { h.step(world(0, 0)); assert(h.z < -3.4, 'left at ' + i); assert(discClear(Z1, OPEN, h.x, h.z, 0.3, 0.2)); lo = Math.min(lo, h.x); hi = Math.max(hi, h.x); } assert(lo < -12 && hi > -5.2, `${lo} ${hi}`); assert.equal(h.mode, 'work'); });
ok('you on this side of the red line are not its business, seen or not; past the line you are', () => { const h = hound(); for (let i = 0; i < 400; i++) h.step(world(-6.5, -1.5)); assert.equal(h.mode, 'work'); assert(until(h, world(-6.5, -5), 'alert') > 0); });
ok('it notices, waits 12 ticks where you can see it, then comes; crouches 14; leaps 3; recovers 24', () => {
  const h = hound(); const w = world(-8, -6.3); assert(until(h, w, 'alert') > 0); const t = [until(h, w, 'chase')]; assert(until(h, w, 'windup') > 0); t.push(until(h, w, 'strike')); t.push(until(h, w, 'recover')); t.push(until(h, w, 'chase')); assert.deepEqual(t, [12, 14, 3, 24]);
});
ok('its aim is fixed for the last 6 ticks: step aside then and it misses; stand still and it lands, once', () => {
  const lunge = (dodgeAt: number | null) => { const h = hound(); let x = -8, z = -6.3; const w = () => world(x, z); assert(until(h, w, 'windup') > 0); let blows = 0, hits = 0; for (let i = 1; i <= 20; i++) { if (dodgeAt !== null && i === dodgeAt) { const a = h.yaw + Math.PI / 2; x += -Math.sin(a) * 1.8; z += -Math.cos(a) * 1.8; } const o = h.step(w()); if (o.blow) { blows++; if (o.blow.hits) hits++; } } return [blows, hits]; };
  assert.deepEqual(lunge(null), [1, 1]); assert.deepEqual(lunge(9), [1, 0]); assert.deepEqual(lunge(13), [1, 0]);
});
ok('a noise at the cradle brings it out to look; it does not see into the refuge, and goes back to work', () => {
  const h = hound(); h.step(world(1, 9, { noise: [-6, 2.5] })); assert.equal(h.mode, 'investigate'); let out = false; let back = -1; for (let i = 0; i < 900; i++) { h.step(world(1, 9)); if (h.z > 0) out = true; if (h.mode === 'work') { back = i; break; } } assert(out, 'came out'); assert(back > 0, 'went back'); const deaf = hound(); deaf.step(world(1, 9, { noise: [6, 9] })); assert.equal(deaf.mode, 'work', 'too far to hear');
});
ok('with the grille down it never leaves the pen, hears the noise and gives up; it does not see you through the bars', () => {
  const h = hound(), w = (o: Partial<Senses> = {}) => world(-6.5, -2, { solids: SHUT, inside: false, ...o }); h.step(w({ noise: [-6, 2.5] })); for (let i = 0; i < 900; i++) { h.step(w()); assert(h.z < -3.4); } assert.equal(h.mode, 'work'); assert.equal(nextStep(Z1, SHUT, [-6.5, -6], [-6, 2.5], 0.4), null); const g = hound(); for (let i = 0; i < 300; i++) g.step(world(-6.5, -2.9, { solids: SHUT, inside: true })); assert.equal(g.mode, 'work', 'unseen behind the bars');
});
ok('it follows round a corner, loses you after 90 ticks unseen, looks for up to 120, and goes home; the refuge ends a chase at once', () => {
  const h = hound(); let p: [number, number] = [-8, -6.3]; const w = () => world(p[0], p[1]); assert(until(h, w, 'chase') > 0); p = [1, -9]; assert(until(h, w, 'search', 400) > 0); assert(until(h, w, 'return', 200) > 0); assert(until(h, w, 'work', 600) > 0);
  const g = hound(); p = [-6.5, -4.4]; assert(until(g, w, 'chase') > 0); p = [0, 9]; assert(until(g, w, 'return', 60) > 0); let far = 0; for (let i = 0; i < 400; i++) { g.step(w()); assert(!inRefuge(g.x, g.z)); far = Math.max(far, g.z); } assert.equal(g.mode, 'work');
});
ok('frost bites 1.4 times and slows it; a hard hit throws it off for 12 ticks, not again for 60; at nothing it is down for good', () => {
  const h = hound(); h.hurt(10, 'frost'); assert.equal(h.hp, 26); assert(h.slow > 0); assert.equal(h.mode, 'alert'); const g = hound(); g.hurt(16); assert.equal(g.mode, 'hit'); assert.equal(until(g, world(-8, -6.3), 'chase'), T.flinch); assert.equal(g.stagger(), false); assert.equal(g.hurt(24), true); assert.equal(g.mode, 'down'); assert.equal(g.hurt(50), false); for (let i = 0; i < 100; i++) assert.deepEqual(g.step(world(-8, -6.3)), {});
});
ok('each new leap has its own number, and takes the other side of you', () => { const h = hound(), w = world(-9, -7), seqs: number[] = [], from: number[] = []; for (let i = 0; i < 900 && seqs.length < 4; i++) { const o = h.step(w); if (o.blow) { seqs.push(o.blow.seq); from.push(Math.atan2(o.blow.from[0] + 9, o.blow.from[1] + 7)); } } assert.deepEqual(seqs, [1, 2, 3, 4]); assert(new Set(from.map(a => a.toFixed(1))).size >= 3, 'leaps from different sides: ' + from.join()); });
ok('the same start gives the same hunt, tick for tick', () => { const go = () => { const h = hound(), l: string[] = []; for (let i = 0; i < 500; i++) { h.step(world(-8 + Math.sin(i / 40) * 2, -6)); l.push(`${h.x.toFixed(4)},${h.z.toFixed(4)},${h.mode}`); } return l.join('|'); }; assert.equal(go(), go()); });
console.log(n + ' passed');
