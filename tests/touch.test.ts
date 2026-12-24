// Touch controls: the rules that need no page (stick, fingers, where the buttons go, aiming help, which controls to show).
// Run: node --import tsx tests/touch.test.ts
import assert from 'node:assert/strict';
import { stick, RUN_PUSH, LOCK_PUSH, Fingers, padLayout, ringLayout, stickZone, controlsFor, nudgeAim, lockTurn, pickTarget, slowNear, clampMoved, wantsRun, fovFor, type Pad, type Safe } from '../src/touch/logic';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
/** Every size the brief names, both ways up. */
const SIZES: [number, number][] = [[360, 640], [375, 667], [390, 844], [412, 915], [430, 932], [768, 1024], [820, 1180]];
const ALL = SIZES.flatMap(([w, h]) => [[w, h], [h, w]] as [number, number][]);
const NONE: Safe = { l: 0, t: 0, r: 0, b: 0 };
/** A phone with a notch: the sides are cut when it lies on its side, top and bottom when it stands. */
const notch = (w: number, h: number): Safe => w > h ? { l: 47, t: 0, r: 47, b: 21 } : { l: 0, t: 47, r: 0, b: 34 };

t('a thumb resting inside the dead zone does not move you', () => { const s = stick(4, -4, 50, 0.18); assert.equal(s.x, 0); assert.equal(s.y, 0); });
t('past the dead zone the push grows from nothing to full at the ring, and never past full', () => {
  const just = stick(0, -50 * 0.19, 50, 0.18), mid = stick(0, -50 * 0.6, 50, 0.18), full = stick(0, -50, 50, 0.18), past = stick(0, -140, 50, 0.18);
  assert.ok(-just.y > 0 && -just.y < 0.05); assert.ok(-mid.y > 0.4 && -mid.y < 0.6); near(full.y, -1); near(past.y, -1); near(past.push, 2.8);
});
t('the direction is the thumb\'s own, not one of eight', () => { const a = 0.4, s = stick(Math.sin(a) * 50, -Math.cos(a) * 50, 50, 0.18); near(Math.atan2(s.x, -s.y), a, 1e-6); });
t('a broken reading is no push at all', () => { const s = stick(NaN, 3, 50, 0.18); assert.deepEqual([s.x, s.y, s.push], [0, 0, 0]); assert.equal(stick(9, 9, 0, 0.18).push, 0); });
t('pushing past the ring runs, but only roughly forward', () => {
  assert.equal(wantsRun(stick(0, -50 * RUN_PUSH - 1, 50, 0.18)), true); assert.equal(wantsRun(stick(0, -50, 50, 0.18)), false);
  assert.equal(wantsRun(stick(90, -10, 50, 0.18)), false); assert.equal(wantsRun(stick(0, 90, 50, 0.18)), false); assert.ok(LOCK_PUSH > RUN_PUSH);
});

t('each finger keeps the job it came down with', () => {
  const f = new Fingers(); f.down(1, { kind: 'stick' }, 100, 300); f.down(2, { kind: 'look' }, 600, 200); f.down(3, { kind: 'pad', id: 'attack' }, 760, 300);
  assert.deepEqual(f.move(2, 610, 195), { kind: 'look', dx: 10, dy: -5 }); assert.equal(f.held('attack'), true);
  assert.deepEqual(f.move(1, 120, 280), { kind: 'stick', dx: 20, dy: -20 }); assert.deepEqual(f.up(3), { kind: 'pad', id: 'attack' }); assert.equal(f.held('attack'), false); assert.ok(f.stickAt());
});
t('a second finger never steals the stick or the view, and one that lifts twice is nothing', () => {
  const f = new Fingers(); assert.equal(f.down(1, { kind: 'stick' }, 0, 0), true); assert.equal(f.down(2, { kind: 'stick' }, 50, 50), false); assert.equal(f.down(3, { kind: 'look' }, 0, 0), true); assert.equal(f.down(4, { kind: 'look' }, 9, 9), false);
  assert.equal(f.move(4, 20, 20), null); f.up(1); assert.equal(f.up(1), null); assert.equal(f.stickAt(), null);
});
t('losing the page lets go of everything at once, and names what was let go', () => {
  const f = new Fingers(); f.down(1, { kind: 'stick' }, 0, 0); f.down(2, { kind: 'pad', id: 'attack' }, 0, 0); const gone = f.clear();
  assert.deepEqual(gone, ['attack']); assert.equal(f.count, 0); assert.equal(f.held('attack'), false); assert.equal(f.move(1, 9, 9), null);
});
t('the same finger number coming down again replaces what it held (a lift the browser never told us of)', () => {
  const f = new Fingers(); f.down(7, { kind: 'pad', id: 'attack' }, 0, 0); f.down(7, { kind: 'stick' }, 5, 5); assert.equal(f.held('attack'), false); assert.deepEqual(f.stickAt(), { ox: 5, oy: 5, x: 5, y: 5 }); assert.equal(f.count, 1);
});

const inside = (p: Pad, w: number, h: number, s: Safe) => p.x - p.w / 2 >= s.l - 0.01 && p.x + p.w / 2 <= w - s.r + 0.01 && p.y - p.h / 2 >= s.t - 0.01 && p.y + p.h / 2 <= h - s.b + 0.01;
/** Room between two round (or square) pads, in pixels; negative when they overlap. */
const gap = (a: Pad, b: Pad) => a.round && b.round ? Math.hypot(a.x - b.x, a.y - b.y) - (a.w + b.w) / 2 : Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.y - b.y) - (a.h + b.h) / 2);
t('every button is on the screen, clear of the notch, at every size, hand and button size', () => {
  for (const [w, h] of ALL) for (const safe of [NONE, notch(w, h)]) for (const hand of ['right', 'left'] as const) for (const size of [0.85, 1, 1.15, 1.3]) for (const p of padLayout(w, h, safe, { hand, size, moved: {} })) assert.ok(inside(p, w, h, safe), `${p.id} ${JSON.stringify(p)} on ${w}×${h} ${hand} ${size}`);
});
t('no two buttons touch, at every size, hand and button size', () => {
  for (const [w, h] of ALL) for (const safe of [NONE, notch(w, h)]) for (const hand of ['right', 'left'] as const) for (const size of [0.85, 1, 1.15, 1.3]) { const L = padLayout(w, h, safe, { hand, size, moved: {} }); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) assert.ok(gap(L[i], L[j]) >= 2, `${L[i].id} and ${L[j].id}: ${gap(L[i], L[j]).toFixed(1)} px on ${w}×${h} ${hand} ${size} ${JSON.stringify(safe)}`); }
});
t('what you press often is at least 44 px across at the normal size, and nothing is under 36', () => {
  for (const [w, h] of ALL) for (const p of padLayout(w, h, notch(w, h), { hand: 'right', size: 1, moved: {} })) assert.ok(p.w >= (p.often ? 44 : 36), `${p.id} ${p.w} on ${w}×${h}`);
});
t('the stick has a full ring of room that no button stands in, at every size', () => {
  for (const [w, h] of ALL) for (const hand of ['right', 'left'] as const) { const safe = notch(w, h), z = stickZone(w, h, safe, hand), L = padLayout(w, h, safe, { hand, size: 1, moved: {} }); assert.ok(z.w >= 104 && z.h >= 150, `${JSON.stringify(z)} on ${w}×${h}`);
    for (const p of L) assert.ok(gap(p, { id: 'z', x: z.rest.x, y: z.rest.y, w: 2 * z.R, h: 2 * z.R, round: true, often: false }) >= 0, `${p.id} stands in the stick's ring on ${w}×${h} ${hand}`); }
});
t('left-handed is the mirror image', () => { const a = padLayout(844, 390, NONE, { hand: 'right', size: 1, moved: {} }), b = padLayout(844, 390, NONE, { hand: 'left', size: 1, moved: {} }); for (const p of a) { const q = b.find(o => o.id === p.id)!; near(q.x, 844 - p.x, 0.01); near(q.y, p.y, 0.01); } });
t('a button you moved goes where you put it, and comes back on the screen if the screen is smaller', () => {
  const at = padLayout(844, 390, NONE, { hand: 'right', size: 1, moved: { attack: [0.5, 0.5] } }).find(p => p.id === 'attack')!; near(at.x, 422, 0.5); near(at.y, 195, 0.5);
  const off = padLayout(640, 360, NONE, { hand: 'right', size: 1, moved: { attack: [1, 1] } }).find(p => p.id === 'attack')!; assert.ok(inside(off, 640, 360, NONE));
});
t('a saved layout that is damaged is ignored, not obeyed', () => { assert.deepEqual(clampMoved({ attack: [2, -1], jump: ['x', 1], dodge: [0.5, 0.5], nonsense: [0.1, 0.1], use: null } as any), { attack: [1, 0], dodge: [0.5, 0.5] }); assert.deepEqual(clampMoved(null as any), {}); });
t('the ring of weapons opens wholly on the screen from any corner, with room between its six', () => {
  for (const [w, h] of ALL) for (const n of [5, 6, 7]) for (const at of [[0, 0], [w, h], [w - 60, h - 120]]) { const safe = notch(w, h), R = ringLayout(at[0], at[1], n, w, h, safe); assert.equal(R.length, n); for (const p of R) assert.ok(inside(p, w, h, safe), `${JSON.stringify(p)} ${w}×${h}`); for (let i = 0; i < n; i++) { assert.ok(R[i].w >= 48); for (let j = i + 1; j < n; j++) assert.ok(gap(R[i], R[j]) >= 2, `${n} on ${w}×${h}: ${gap(R[i], R[j])}`); } }
});

t('which controls to show: what you chose, else what you last used, else what the device has', () => {
  const phone = { coarse: true, fine: false, points: 5 }, laptop = { coarse: false, fine: true, points: 0 }, hybrid = { coarse: false, fine: true, points: 10 };
  assert.equal(controlsFor('auto', phone, null), 'touch'); assert.equal(controlsFor('auto', laptop, null), 'mouse'); assert.equal(controlsFor('auto', hybrid, null), 'mouse'); assert.equal(controlsFor('auto', hybrid, 'touch'), 'touch');
  assert.equal(controlsFor('auto', phone, 'mouse'), 'mouse'); assert.equal(controlsFor('touch', laptop, 'mouse'), 'touch'); assert.equal(controlsFor('mouse', phone, 'touch'), 'mouse');
});

const eye = { x: 0, y: 1.6, z: 0 }, foe = (id: number, yaw: number, d: number) => ({ id, x: -Math.sin(yaw) * d, y: 1, z: -Math.cos(yaw) * d, r: 0.5 });
t('aiming help turns a near miss onto the target, and leaves a wide one alone', () => {
  const a = nudgeAim(0, 0, eye, [foe(1, 0.05, 10)], 0.08)!; near(a.yaw, 0.05, 1e-6); assert.ok(a.pitch < 0); assert.equal(nudgeAim(0, 0, eye, [foe(1, 0.3, 10)], 0.08), null); assert.equal(nudgeAim(0, 0, eye, [], 0.08), null); assert.equal(nudgeAim(0, 0, eye, [foe(1, 0.05, 10)], 0), null);
});
t('it works across the seam where a full turn starts again', () => { const a = nudgeAim(Math.PI * 2 + 0.02, 0, eye, [foe(1, 0.05, 10)], 0.08)!; near(a.yaw, Math.PI * 2 + 0.05, 1e-6); });
t('the view slows over a target and not beside it', () => { const on = slowNear(0, -0.06, eye, [foe(1, 0, 10)], 0.5), off = slowNear(0.6, 0, eye, [foe(1, 0, 10)], 0.5); assert.ok(on < 0.7 && on >= 0.5); assert.equal(off, 1); assert.equal(slowNear(0, 0, eye, [foe(1, 0, 10)], 0), 1); });
t('locking picks what you look at most nearly, and a flick goes to the next one that side', () => {
  const T = [foe(1, 0.5, 8), foe(2, -0.1, 12), foe(3, -0.9, 6)]; assert.equal(pickTarget(0, eye, T, 25)!.id, 2);
  assert.equal(pickTarget(-0.1, eye, T, 25, 2, 'left')!.id, 1); assert.equal(pickTarget(-0.1, eye, T, 25, 2, 'right')!.id, 3); assert.equal(pickTarget(-0.9, eye, T, 25, 3, 'right')!.id, 3); assert.equal(pickTarget(0, eye, [foe(1, 0, 40)], 25), null);
});
t('a locked view turns to the target at a bounded speed and stops on it', () => { let y = 0, p = 0; const f = foe(1, 1.2, 10); const one = lockTurn(y, p, eye, f, 1 / 60); assert.ok(one.yaw > 0 && one.yaw < 0.2); for (let i = 0; i < 90; i++) { const r = lockTurn(y, p, eye, f, 1 / 60); y = r.yaw; p = r.pitch; } near(y, 1.2, 0.01); });

t('the field of view is yours on an ordinary screen, wider upright and narrower on a long phone', () => {
  assert.equal(fovFor(16 / 9, 72), 72); assert.equal(fovFor(4 / 3, 60), 60); assert.ok(fovFor(9 / 16, 72) > 84); assert.ok(fovFor(9 / 21, 72) <= 92); const long = fovFor(844 / 390, 72); assert.ok(long < 66 && long > 55, String(long)); assert.ok(fovFor(3, 72) >= 45);
});

console.log(`${passed} passed`);
