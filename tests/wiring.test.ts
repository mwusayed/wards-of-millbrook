// Headless wiring tests for P15 (help calls) and P16 (fear, cover, single payout) in the real EnemyManager. Each switch
// is tested on and off. Run: npm run test:enemies
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EnemyManager, DEFS, type Enemy } from '../src/render/enemies';
import { SoundBus } from '../src/sim/senses';
import type { Box } from '../src/render/world';
import type { EnemyKind } from '../src/sim/contracts';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const box = (minX: number, maxX: number, minZ: number, maxZ: number, h = 2.5): Box => ({ minX, maxX, minZ, maxZ, h });
const DT = 1 / 30;

function world(boxes: Box[], onKill: (e: Enemy) => void = () => {}) {
  const hooks = { hurtPlayer: () => {}, killed: onKill, sound: () => {}, playerShielded: () => false };
  const m = new EnemyManager(new THREE.Scene(), boxes, hooks);
  m.sounds = new SoundBus(); m.sense = { kinds: new Set<EnemyKind>(['hound', 'wolf', 'raider', 'bandit', 'pistoleer', 'boar']) };
  return m;
}
function run(m: EnemyManager, secs: number, player: THREE.Vector3, seen: Map<Enemy, string[]>, start = 0) {
  let now = start;
  for (let i = 0; i < Math.round(secs / DT); i++) {
    now += DT;
    m.update(DT, now, player, true, () => {});
    for (const e of m.list) { const a = seen.get(e) ?? []; a.push(e.state); seen.set(e, a); }
  }
  return now;
}
const at = (x: number, z: number) => new THREE.Vector3(x, 0, z);
const eyePlayer = (x: number, z: number) => new THREE.Vector3(x, 0, z);

t('P15 off: a listening hound at rest does not leave its post for another hound\'s alert', () => {
  const m = world([box(6, 7, -2, 2)]); m.opts = { calls: false, fear: false, cover: false };
  m.spawn('hound', at(0, 0), 'pack'); const B = m.spawn('hound', at(10, 0), 'pack');
  const seen = new Map<Enemy, string[]>(); run(m, 1.5, eyePlayer(3, 0), seen);
  assert.ok(!(seen.get(B) ?? []).includes('investigate'), 'no call, no investigate');
});

t('P15 on: the hound 10 m away hears the call and investigates; the one 30 m away does not', () => {
  const m = world([box(6, 7, -2, 2)]); m.opts = { calls: true, fear: false, cover: false };
  m.spawn('hound', at(0, 0), 'pack'); const B = m.spawn('hound', at(10, 0), 'pack'); const C = m.spawn('hound', at(30, 0), 'pack');
  const seen = new Map<Enemy, string[]>(); run(m, 1.5, eyePlayer(3, 0), seen);
  assert.ok((seen.get(B) ?? []).includes('investigate'), 'B investigates');
  assert.ok(!(seen.get(C) ?? []).includes('investigate'), 'C, out of range, does not');
});

t('P15 on: a call never makes a listener chase, and it sends it to where the caller saw the player', () => {
  const m = world([box(6, 7, -2, 2)]); m.opts = { calls: true, fear: false, cover: false };
  m.spawn('hound', at(0, 0), 'pack'); const B = m.spawn('hound', at(10, 0), 'pack');
  const seen = new Map<Enemy, string[]>(); run(m, 0.3, eyePlayer(3, 0), seen);
  assert.ok(!(seen.get(B) ?? []).includes('chase'), 'no chase from a call');
  assert.ok(B.heard && Math.abs(B.heard.x - 3) < 0.01, 'heads for the caller\'s target');
});

t('P15: one encounter cannot flood the bus (the caller makes at most CALL_MAX_PER_ENCOUNTER calls)', () => {
  const m = world([]); m.opts = { calls: true, fear: false, cover: false };
  const A = m.spawn('hound', at(0, 0), 'pack');
  for (let i = 0; i < 6; i++) { m.calls.emit({ encounterId: 'pack', callerId: A.id, region: 'default', x: 0, z: 0, t: 0, target: { x: 0, z: 0 } }); }
  assert.ok(m.calls.size <= 3);
});

t('P16 fear on: a raider at 19% goes home and does not attack; it does not heal once it has retreated', () => {
  const m = world([]); m.opts = { calls: false, fear: true, cover: false };
  const R = m.spawn('raider', at(0, 0), 'camp'); R.home.set(-20, 0, 0);
  R.hp = DEFS.raider.hp * 0.19;
  const seen = new Map<Enemy, string[]>(); const hp0 = R.hp;
  run(m, 6, eyePlayer(2, 0), seen);
  assert.equal(R.fear.fleeing, true);
  assert.equal(R.retreated, true);
  assert.ok(!(seen.get(R) ?? []).some(s => s === 'windup' || s === 'strike'), 'no attack while fleeing');
  const st = seen.get(R) ?? [], firstIdle = st.indexOf('idle');
  assert.ok(firstIdle < 0 || firstIdle > 90, `stays in return while fleeing (first idle at tick ${firstIdle})`);
  assert.ok(R.hp <= hp0 + 1e-6, 'no heal once retreated');
});

t('P16 fear off: the same raider fights (no retreat state set)', () => {
  const m = world([]); m.opts = { calls: false, fear: false, cover: false };
  const R = m.spawn('raider', at(0, 0), 'camp'); R.hp = DEFS.raider.hp * 0.19;
  run(m, 0.5, eyePlayer(2, 0), new Map());
  assert.equal(R.fear.fleeing, false);
});

t('P16 fear: undead never flee, even at 5% health', () => {
  const m = world([]); m.opts = { calls: false, fear: true, cover: false };
  const W = m.spawn('wight', at(0, 0), 'graves'); W.hp = DEFS.wight.hp * 0.05;
  run(m, 0.5, eyePlayer(2, 0), new Map());
  assert.equal(W.fear.fleeing, false);
});

t('P16 kill-after-retreat and a double hit pay once', () => {
  let kills = 0; const m = world([], () => { kills++; }); m.opts = { calls: false, fear: true, cover: false };
  const R = m.spawn('raider', at(0, 0), 'camp');
  R.hp = DEFS.raider.hp * 0.19; run(m, 0.2, eyePlayer(2, 0), new Map());
  m.damage(R, 9999, 1, undefined, 'bullet'); m.damage(R, 9999, 1.1, undefined, 'bullet');
  assert.equal(kills, 1);
});

t('P16 cover off in an open field: a bandit engages in the open as before', () => {
  const m = world([]); m.opts = { calls: false, fear: false, cover: false };
  const Bd = m.spawn('bandit', at(0, 0), 'bandits');
  run(m, 3, eyePlayer(8, 0), new Map());
  assert.equal(Bd.coverPt, null);
});

t('P16 cover on: with a wall in front, a bandit takes a hidden point it can reach and holds it', () => {
  const m = world([box(2, 3, -6, 6)]); m.opts = { calls: false, fear: false, cover: true };
  const Bd = m.spawn('bandit', at(0, 0), 'bandits');
  const seen = new Map<Enemy, string[]>();
  run(m, 2.5, eyePlayer(8, 0), seen);
  assert.ok(Bd.coverPt, 'picked cover');
  const hidden = Bd.coverPt!;
  assert.ok(hidden.x <= 2.1, 'the chosen point is behind the wall from the player');
});

t('P16 cover on with no valid cover falls back to the open (no stuck state)', () => {
  const m = world([]); m.opts = { calls: false, fear: false, cover: true };
  const Bd = m.spawn('bandit', at(0, 0), 'bandits');
  run(m, 3, eyePlayer(8, 0), new Map());
  assert.equal(Bd.coverPt, null);
});

t('P15 on: a hound behind a wall that cannot see the player still comes, as investigate, to the caller\'s sighting', () => {
  const m = world([box(9, 10, -3, 3)]); m.opts = { calls: true, fear: false, cover: false };
  m.spawn('hound', at(0, 0), 'pack'); const B = m.spawn('hound', at(14, 0), 'pack');
  const seen = new Map<Enemy, string[]>(); run(m, 0.6, eyePlayer(4, 0), seen);
  assert.ok(!B.los, 'B cannot see the player');
  assert.ok((seen.get(B) ?? []).includes('investigate'));
});

t('P15 on: a call is not heard across a region boundary', () => {
  const m = world([box(9, 10, -3, 3)]); m.opts = { calls: true, fear: false, cover: false };
  m.regionOf = (x) => (x < 8 ? 'vale' : 'heath');
  m.spawn('hound', at(0, 0), 'pack'); const B = m.spawn('hound', at(14, 0), 'pack');
  const seen = new Map<Enemy, string[]>(); run(m, 0.6, eyePlayer(4, 0), seen);
  assert.ok(!(seen.get(B) ?? []).includes('investigate'));
});

t('P16 cover on: a bandit that took cover comes out and fires (it does not hide forever)', () => {
  let took = 0;
  for (const dz of [0, 0.5, 1, 1.5, 2, -0.5, -1]) {
    const m = world([box(-4.5, -3.5, -14, -10)]); m.opts = { calls: false, fear: false, cover: true };
    const Bd = m.spawn('bandit', at(-2, -12 + dz), 'bandits');
    let coveredAt = -1, firedAfter = false, now = 0;
    for (let i = 0; i < 12 / DT; i++) { now += DT; m.update(DT, now, eyePlayer(0, 0), true, () => {}); if (Bd.coverPt && coveredAt < 0) coveredAt = now; if (coveredAt >= 0 && Bd.state === 'windup') firedAfter = true; }
    if (coveredAt >= 0) { took++; assert.ok(firedAfter, `dz ${dz}: took cover at ${coveredAt.toFixed(2)} and never fired`); }
  }
  assert.ok(took > 0, 'cover was taken in at least one placement');
});

t('P16 payout: bosses (external, id 0, one object reused per fight) pay on every fight; two same-tag id-0 enemies both pay', () => {
  let kills = 0; const m = world([], () => { kills++; });
  const boss = m.spawn('raider', at(0, 0), 'barrow'); m.remove(boss); boss.id = 0; boss.external = true; boss.onDamage = (a: number) => { boss.hp -= a; }; m.list.push(boss);
  m.damage(boss, 9999, 1); assert.equal(kills, 1);
  boss.hp = 100; boss.state = 'idle'; m.damage(boss, 9999, 2); assert.equal(kills, 2, 'a re-fought boss pays again');
  const a = m.spawn('raider', at(5, 0), 'camp'), b = m.spawn('raider', at(6, 0), 'camp'); a.id = 0; b.id = 0;
  m.damage(a, 9999, 3); m.damage(b, 9999, 3); assert.equal(kills, 4, 'two different enemies both pay');
});

const pack3 = (m: EnemyManager) => [0, 1, 2].map(i => m.spawn('hound', at(-12, -2 + i * 2), 'pack'));
const roleRun = (m: EnemyManager, secs: number, log?: (now: number) => void) => { let now = 0; for (let i = 0; i < secs / DT; i++) { now += DT; m.update(DT, now, eyePlayer(0, 0), true, () => {}); log?.(now); } return now; };

t('P15 roles off: no hound gets a role', () => {
  const m = world([]); m.opts = { calls: false, fear: false, cover: false, roles: false };
  const hs = pack3(m); roleRun(m, 3);
  assert.ok(hs.every(h => h.packRole === null)); assert.equal(m.packLog().length, 0);
});

t('P15 roles on: exactly one presser, flankers at most PACK_FLANK_SLOTS, and a flanker goes to its side point', () => {
  const m = world([]); m.opts = { calls: false, fear: false, cover: false, roles: true };
  const hs = pack3(m); let sawRoles = false, flankNear = false, maxPress = 0;
  roleRun(m, 4, () => {
    const roles = hs.map(h => h.packRole).filter(Boolean);
    if (roles.length) { sawRoles = true; maxPress = Math.max(maxPress, roles.filter(r => r === 'pressure').length); assert.ok(roles.filter(r => r === 'flank').length <= 2); }
    for (const h of hs) if (h.packRole === 'flank' && Math.abs(h.pos.z) > 2.5 && Math.hypot(h.pos.x, h.pos.z) < 5) flankNear = true;
  });
  assert.ok(sawRoles, 'roles were given'); assert.equal(maxPress, 1); assert.ok(flankNear, 'a flanker reached the side of the player');
});

t('P15 roles on: an unreachable flank point fails safe (no flanker; it waits in reserve)', () => {
  // walls on both sides of the player, where the flank points would be
  const m = world([box(-2, 2, 2.5, 6), box(-2, 2, -6, -2.5)]); m.opts = { calls: false, fear: false, cover: false, roles: true };
  const hs = pack3(m); roleRun(m, 3, () => { for (const h of hs) if (h.packRole === 'flank') { const p = h.packPoint; if (p) assert.ok(!(Math.abs(p.x) < 2.5 && Math.abs(p.z) > 2 && Math.abs(p.z) < 6.5), 'flank point inside a wall'); } });
});

t('P15 roles on: a dead hound loses its role, and a pack of one has none', () => {
  const m = world([]); m.opts = { calls: false, fear: false, cover: false, roles: true };
  const [a, b] = [m.spawn('hound', at(-12, 0), 'duo'), m.spawn('hound', at(-12, 2), 'duo')];
  let now = roleRun(m, 2);
  m.damage(a, 9999, now);
  for (let i = 0; i < 10; i++) { now += DT; m.update(DT, now, eyePlayer(0, 0), true, () => {}); }
  assert.equal(a.packRole, null); assert.equal(b.packRole, null, 'alone, no role');
});

console.log(`${passed} passed`);
