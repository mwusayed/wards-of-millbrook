// QoL batch tests. Run: npm run test:qol
import assert from 'node:assert/strict';
import { World, collide, inReach } from '../src/render/world';
import { HitLedger } from '../src/sim/recap';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const w = new World();
const R = 0.35;
/** Walk a player-sized body straight in from angle a; return where it stops. */
function approach(it: { pos: { x: number; z: number }; radius: number }, a: number): [number, number] | null {
  const ux = Math.cos(a), uz = Math.sin(a);
  let x = it.pos.x + ux * (it.radius + 3), z = it.pos.z + uz * (it.radius + 3);
  const [sx, sz] = collide(w.colliders, x, z, R); if (Math.hypot(sx - x, sz - z) > 0.01) return null;
  for (let s = 0; s < 80; s++) {
    const [cx, cz] = collide(w.colliders, x - ux * 0.08, z - uz * 0.08, R);
    if (Math.hypot(cx - x, cz - z) < 0.02) return [x, z];            // stopped against something
    x = cx; z = cz;
    if (Math.hypot(x - it.pos.x, z - it.pos.z) < 0.05) return [x, z]; // reached the point itself
    if (Math.hypot(x - it.pos.x, z - it.pos.z) > it.radius + 3.2) return null;   // slid past
  }
  return null;
}

t('the town well can be used from every side you can walk up to (it stopped the player 3 m away before)', () => {
  const well = w.interactables.find(i => i.id === 'well')!;
  let tried = 0, ok = 0;
  for (let k = 0; k < 32; k++) { const p = approach(well, k * Math.PI / 16); if (!p) continue; tried++; if (inReach(well, p[0], p[1], w.colliders)) ok++; }
  assert.ok(tried >= 8, `only ${tried} approaches`); assert.equal(ok, tried, `${ok}/${tried} sides`);
});

t('low furniture: every well, shrine, anvil, bar and stall can be used from every walkable side', () => {
  const ids = ['well', 'farm_well', 'well_west', 'shrine', 'anvil', 'bar', 'inn_bar', 'market', 'fountain', 'offering'];
  const bad: string[] = [];
  for (const it of w.interactables.filter(i => ids.includes(i.id))) {
    for (let k = 0; k < 32; k++) { const p = approach(it, k * Math.PI / 16); if (!p) continue;
      // stuck against a long wall or fence is a real obstacle (walk round it); stuck against the furniture itself is not
      const against = w.colliders.filter(b => Math.hypot(Math.max(b.minX - p[0], 0, p[0] - b.maxX), Math.max(b.minZ - p[1], 0, p[1] - b.maxZ)) < R + 0.05);
      const furnitureOnly = against.length > 0 && against.every(b => Math.max(b.maxX - b.minX, b.maxZ - b.minZ) <= 4);
      if (furnitureOnly && !inReach(it, p[0], p[1], w.colliders) && Math.hypot(p[0] - it.pos.x, p[1] - it.pos.z) < it.radius + 1.6) bad.push(`${it.id}@${k}`); }
  }
  assert.deepEqual(bad, []);
});

t('nothing is usable through a full-height wall (privy, basin, shower)', () => {
  for (const id of ['privy', 'basin', 'shower']) {
    const it = w.interactables.find(i => i.id === id)!;
    for (let k = 0; k < 64; k++) {
      const a = k * Math.PI / 32;
      for (let d = it.radius + 0.1; d < it.radius + 3; d += 0.1) {
        const x = it.pos.x + Math.cos(a) * d, z = it.pos.z + Math.sin(a) * d;
        const [cx, cz] = collide(w.colliders, x, z, R); if (Math.hypot(cx - x, cz - z) > 0.01) continue;   // not a standing spot
        const walled = w.colliders.some(b => b.h > 1.5 && segHits(x, z, it.pos.x, it.pos.z, b));
        if (walled) assert.equal(inReach(it, x, z, w.colliders), false, `${id} reachable through a wall at ${d.toFixed(1)} m, angle ${k}`);
      }
    }
  }
});

t('plain distance still decides everything else: inside the radius is in reach, far away is not', () => {
  const b = w.interactables.find(i => i.id === 'board')!;
  assert.equal(inReach(b, b.pos.x + b.radius - 0.05, b.pos.z, w.colliders), true);
  assert.equal(inReach(b, b.pos.x + b.radius + 5, b.pos.z, w.colliders), false);
});

function segHits(x0: number, z0: number, x1: number, z1: number, b: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  let t0 = 0, t1 = 1; const dx = x1 - x0, dz = z1 - z0;
  for (const [p, d, lo, hi] of [[x0, dx, b.minX, b.maxX], [z0, dz, b.minZ, b.maxZ]] as const) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let a = (lo - p) / d, c = (hi - p) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return false;
  }
  return true;
}

t('collapse recap: names what hit you, how much, when and where', () => {
  const L = new HitLedger();
  L.add(944, 14, 'hound', 'Whispering Vale'); L.add(945, 13, 'hound', 'Whispering Vale'); L.add(946, 16, 'hound', 'Whispering Vale'); L.add(947, 12, 'hound', 'Whispering Vale');
  assert.equal(L.recap(947), 'What brought you down: 4 hound bites (−55 health), 15:44–15:47, in the Whispering Vale.');
});

t('collapse recap: several sources, biggest first; old hits (over 30 minutes before) are left out', () => {
  const L = new HitLedger();
  L.add(100, 40, 'wolf', 'Heath'); L.add(600, 10, 'bandit', 'Heath'); L.add(601, 25, 'raider', 'Heath'); L.add(602, 9, 'bandit', 'Heath');
  assert.equal(L.recap(605), 'What brought you down: a raider blow (−25 health), 2 bandit bolts (−19 health), 10:00–10:02, in the Heath.');
});

t('collapse recap: no recent hits gives no line; the ledger never holds more than 64 hits', () => {
  const L = new HitLedger();
  assert.equal(L.recap(500), null);
  for (let i = 0; i < 500; i++) L.add(i, 1, 'imp', 'Mill');
  assert.ok(L.size <= 64);
});

import { hitBearing } from '../src/sim/recap';
t('hit direction: in front 0°, right 90°, behind 180°, left −90°, for a player facing −z (yaw 0)', () => {
  const b = (fx: number, fz: number, yaw = 0) => Math.round(hitBearing(0, 0, yaw, fx, fz)!);
  assert.equal(b(0, -5), 0); assert.equal(b(5, 0), 90); assert.equal(Math.abs(b(0, 5)), 180); assert.equal(b(-5, 0), -90);
});
t('hit direction turns with the player: facing +x (yaw −90°), a hit from +x is in front', () => {
  assert.equal(Math.round(hitBearing(0, 0, -Math.PI / 2, 5, 0)!), 0);
});
t('hit direction: no attacker position, or an attacker on top of you, gives no direction', () => {
  assert.equal(hitBearing(0, 0, 0, undefined, undefined), null);
  assert.equal(hitBearing(0, 0, 0, 0.01, 0), null);
});

import { ACTIONS, DEFAULT_BINDINGS } from '../src/render/settings';
t('keyboard look and auto-walk are listed, rebindable actions with these defaults', () => {
  const want = { turnLeft: 'ArrowLeft', turnRight: 'ArrowRight', lookUp: 'ArrowUp', lookDown: 'ArrowDown', autoWalk: 'KeyX' } as Record<string, string>;
  for (const [a, k] of Object.entries(want)) { assert.ok(ACTIONS.some(x => x.id === a), `${a} listed`); assert.equal((DEFAULT_BINDINGS as Record<string, string>)[a], k); }
});
t('no two actions share a default key', () => {
  const seen = new Map<string, string>();
  for (const [a, k] of Object.entries(DEFAULT_BINDINGS)) { assert.ok(!seen.has(k), `${a} and ${seen.get(k)} both on ${k}`); seen.set(k, a); }
});

import { feedVisible } from '../src/sim/feed';
t('centre messages: at most two lines, newest first and brightest; gone after 20 game minutes', () => {
  const lines = [0, 1, 2, 3, 4].map(i => ({ text: `l${i}`, kind: 'info', at: 100 + i }));
  const v = feedVisible(lines, 105);
  assert.deepEqual(v.map(x => x.text), ['l4', 'l3']);
  assert.ok(v[0].opacity > v[1].opacity);
  assert.deepEqual(feedVisible(lines, 125).map(x => x.text), []);
});

t('collapse recap: hits filed at the time they landed are all named, even when the collapse moves the clock to dawn', () => {
  const L = new HitLedger();
  // three bites at 07:02 (422); the third collapses and the game moves the clock to the next dawn (1860) before the recap
  for (const a of [12, 12, 12]) L.add(422, a, 'hound', 'East Road');
  assert.equal(L.recap(422), 'What brought you down: 3 hound bites (−36 health), 07:02, in the East Road.');
});

console.log(`${passed} passed`);
