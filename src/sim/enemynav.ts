// Enemy capabilities and enemy navigation (P13). Pure: no three, PlayCanvas, DOM or bot bridge.
// The capability table records what each real enemy kind can do on the ground; the source lets none of them open a
// door or climb (they collide at y = 0 with no step-up, render/enemies.ts), and every kind wades. Radii are copies of
// render/enemies.ts DEFS, guarded by tests/enemynav.test.ts, because sim must not import render.
import type { EnemyKind } from './contracts';

export type EnemyMove = 'walk' | 'float';
export type Terrain = 'water' | 'deepWater';
export interface EnemyCaps { radius: number; move: EnemyMove; opensDoors: false; climbs: false; avoids: Terrain[] }

const walk = (radius: number): EnemyCaps => ({ radius, move: 'walk', opensDoors: false, climbs: false, avoids: [] });
export const ENEMY_CAPS: Record<EnemyKind, EnemyCaps> = {
  hound: walk(0.5), raider: walk(0.4), shade: walk(0.4), drowned: walk(0.42), imp: walk(0.3),
  wolf: walk(0.45), boar: walk(0.55), bandit: walk(0.4), hollow: walk(0.42), wight: walk(0.42),
  // a grave-light bobs at about 1.35 m but still collides as a 0.3 m circle on the ground, like everything else
  wisp: { radius: 0.3, move: 'float', opensDoors: false, climbs: false, avoids: [] },
  crab: walk(0.45), smuggler: walk(0.4), pistoleer: walk(0.4),
};

/** The five bosses: each is an ordinary Enemy record driven by its own controller (`external`), so the enemy AI loop
 *  and enemy navigation never move them. hp copied from each def, guarded by tests. */
export const BOSSES: readonly { id: string; file: string; hp: number }[] = [
  { id: 'patriarch', file: 'src/render/boss.ts', hp: 640 },
  { id: 'wraith', file: 'src/render/wraith.ts', hp: 820 },
  { id: 'engine', file: 'src/render/mine.ts', hp: 1250 },
  { id: 'orm', file: 'src/render/barrow.ts', hp: 1100 },
  { id: 'mother', file: 'src/render/seacave.ts', hp: 1300 },
];
