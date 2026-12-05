// Enemy capabilities and enemy navigation (P13). Pure: no three, PlayCanvas, DOM or bot bridge.
// The capability table records what each real enemy kind can do on the ground; the source lets none of them open a
// door or climb (they collide at y = 0 with no step-up, render/enemies.ts), and every kind wades. Radii are copies of
// render/enemies.ts DEFS, guarded by tests/enemynav.test.ts, because sim must not import render.
import type { EnemyKind } from './contracts';
import * as B from './balance';
import { buildGrid, type NavArea, type NavBox, type NavGrid } from './nav';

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

// ---- Area maps: one walk grid per encounter window and enemy radius, built lazily, reused, least recently used dropped ----
const fullHeight = (b: NavBox): NavBox => ({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, h: 10 });
export class AreaMaps {
  private cache = new Map<string, NavGrid>();
  private version = 0;
  builds = 0;
  /** `boxes`: every collider; `blocked`: boxes that block enemies whatever their current height (home doorways, doors
   *  that open and shut); `terrain`: what lies at a point, for kinds that avoid it. */
  constructor(private boxes: () => NavBox[], private blocked: () => NavBox[], private terrain: (x: number, z: number) => Terrain | null,
    private caps: Record<EnemyKind, EnemyCaps> = ENEMY_CAPS) {}
  get size() { return this.cache.size; }
  /** The topology changed (a collider was added or removed): every grid is rebuilt on its next use. */
  invalidate(): void { this.version++; this.cache.clear(); }
  /** The window an enemy with this home walks in. */
  window(home: [number, number]): NavArea {
    const sn = B.ENEMY_NAV_AREA_SNAP, half = B.ENEMY_NAV_AREA / 2;
    const cx = Math.round(home[0] / sn) * sn, cz = Math.round(home[1] / sn) * sn;
    return { x0: cx - half, x1: cx + half, z0: cz - half, z1: cz + half };
  }
  grid(home: [number, number], kind: EnemyKind): NavGrid {
    const c = this.caps[kind], area = this.window(home);
    const radius = c.radius - B.ENEMY_NAV_RADIUS_SLACK, key = `${area.x0},${area.z0}:${radius}:${c.avoids.join('+')}`;
    const hit = this.cache.get(key);
    if (hit) { this.cache.delete(key); this.cache.set(key, hit); return hit; }
    const g = buildGrid(this.boxes().concat(this.blocked().map(fullHeight)), area, radius, B.NAV_MIN_HEIGHT, this.version);
    if (c.avoids.length) for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
      const t = this.terrain(area.x0 + (i + 0.5) * g.cell, area.z0 + (j + 0.5) * g.cell);
      if (t && c.avoids.includes(t)) g.blocked[j * g.w + i] = 1;
    }
    this.builds++;
    this.cache.set(key, g);
    while (this.cache.size > B.ENEMY_NAV_MAX_GRIDS) this.cache.delete(this.cache.keys().next().value!);
    return g;
  }
}
