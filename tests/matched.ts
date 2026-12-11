// Matched-encounter comparison for P15 (calls) and P16 (fear, cover). The same seeded scenarios run under each switch
// setting; the switches are the only difference. Prints a table; the table is recorded in playcanvas/audit/P15_P16_MATCHED.md.
// Run: npx tsx tests/matched.ts
import * as THREE from 'three';
import { EnemyManager, DEFS, type Enemy } from '../src/render/enemies';
import { SoundBus } from '../src/sim/senses';
import { AreaMaps, RouteQueue } from '../src/sim/enemynav';
import * as B from '../src/sim/balance';
import { mulberry32 } from '../src/sim/rng';
import type { Box } from '../src/render/world';
import type { EnemyKind } from '../src/sim/contracts';

const DT = 1 / 30, SECS = 20;
const box = (minX: number, maxX: number, minZ: number, maxZ: number, h = 2.5): Box => ({ minX, maxX, minZ, maxZ, h });
type Opts = { calls: boolean; fear: boolean; cover: boolean; roles: boolean };
const O = (calls: boolean, fear: boolean, cover: boolean, roles: boolean): Opts => ({ calls, fear, cover, roles });
const VARIANTS: [string, Opts][] = [['none', O(false, false, false, false)], ['calls', O(true, false, false, false)], ['fear', O(false, true, false, false)], ['cover', O(false, false, true, false)], ['roles', O(false, false, false, true)], ['shipped', O(true, true, true, false)], ['all', O(true, true, true, true)]];

function scenario(seed: number, opts: Opts) {
  const rnd = mulberry32(seed);
  const real = Math.random; Math.random = rnd;
  try {
    const boxes = [box(2, 3, 8, 14), box(-12, -9, 4, 8), box(-4, 4, 8.5, 9.5)];
    let hurt = 0, kills = 0; const windups = { n: 0 };
    const hooks = { hurtPlayer: () => { hurt++; }, killed: () => { kills++; }, sound: () => {}, playerShielded: () => false };
    const m = new EnemyManager(new THREE.Scene(), boxes, hooks);
    m.sounds = new SoundBus(); m.sense = { kinds: new Set<EnemyKind>(['hound', 'wolf', 'raider', 'bandit']) };
    m.opts = opts;
    m.nav = { maps: new AreaMaps(() => boxes, () => [], () => null), queue: new RouteQueue(), kinds: new Set(B.ENEMY_NAV_KINDS) };
    const pack = [0, 1, 2].map(i => m.spawn('hound', new THREE.Vector3(-14 + i, 0, -2 + i * 2), 'pack'));
    const hidden = m.spawn('hound', new THREE.Vector3(-2, 0, 11), 'pack');   // walled off from the player (wall z 8.5-9.5): it can only learn of the fight by a call
    const bandit = m.spawn('bandit', new THREE.Vector3(-8, 0, 0), 'bandits');
    const raider = m.spawn('raider', new THREE.Vector3(-12, 0, 1), 'camp'); raider.hp = DEFS.raider.hp * 0.18;
    const player = new THREE.Vector3(6, 0, 0);
    let now = 0, chasing = 0, hiddenAt = SECS, overlap = 0; const reached = new Set<Enemy>();
    for (let i = 0; i < SECS / DT; i++) {
      now += DT;
      m.update(DT, now, player, true, () => {});
      if (m.list.filter(e => e.state === 'windup' || e.state === 'strike').length >= 2) overlap++;
      for (const e of m.list) {
        if (e.state === 'windup') windups.n++;
        if (e.state === 'chase' || e.state === 'windup' || e.state === 'strike') { if (e === hidden && !reached.has(e)) hiddenAt = now; reached.add(e); }
      }
    }
    chasing = [...pack, bandit].filter(e => reached.has(e)).length;
    return { overlap, hiddenAt, hurt, kills, windups: windups.n, engaged: chasing, retreated: [raider].filter(r => r.retreated).length, coverUsed: bandit.coverPt ? 1 : 0 };
  } finally { Math.random = real; }
}

const SEEDS = [11, 12, 13, 14, 15];
console.log('variant | overlap ticks | hidden hound engages at (s) | hurt/run | windup ticks/run | engaged/run | retreats/run | cover used/run | kills/run');
for (const [name, opts] of VARIANTS) {
  const rs = SEEDS.map(s => scenario(s, opts));
  const avg = (k: keyof ReturnType<typeof scenario>) => (rs.reduce((a, r) => a + r[k], 0) / rs.length).toFixed(2);
  console.log(`${name.padEnd(7)} | ${avg('overlap').padStart(13)} | ${avg('hiddenAt').padStart(26)} | ${avg('hurt').padStart(8)} | ${avg('windups').padStart(16)} | ${avg('engaged').padStart(11)} | ${avg('retreated').padStart(12)} | ${avg('coverUsed').padStart(14)} | ${avg('kills').padStart(9)}`);
}
