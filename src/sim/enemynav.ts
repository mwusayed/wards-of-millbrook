// Enemy capabilities and enemy navigation (P13). Pure: no three, PlayCanvas, DOM or bot bridge.
// The capability table records what each real enemy kind can do on the ground; the source lets none of them open a
// door or climb (they collide at y = 0 with no step-up, render/enemies.ts), and every kind wades. Radii are copies of
// render/enemies.ts DEFS, guarded by tests/enemynav.test.ts, because sim must not import render.
import type { EnemyKind } from './contracts';
import * as B from './balance';
import { buildGrid, findPath, clearLine, blockedAt, nearestFree, components, type NavArea, type NavBox, type NavGrid, type NavResult } from './nav';

export type EnemyMove = 'walk' | 'float';
export type Terrain = 'water' | 'deepWater';
/** P14: `hears` sounds; `investigates`: leaves its post to go to a sound (the drowned, hollows and wights stand where
 *  they are until something living comes near: they only turn to it). */
export interface EnemyCaps { radius: number; move: EnemyMove; opensDoors: false; climbs: false; avoids: Terrain[]; hears: boolean; investigates: boolean }

const walk = (radius: number, investigates = true): EnemyCaps => ({ radius, move: 'walk', opensDoors: false, climbs: false, avoids: [], hears: true, investigates });
export const ENEMY_CAPS: Record<EnemyKind, EnemyCaps> = {
  hound: walk(0.5), raider: walk(0.4), shade: walk(0.4), drowned: walk(0.42, false), imp: walk(0.3),
  wolf: walk(0.45), boar: walk(0.55), bandit: walk(0.4), hollow: walk(0.42, false), wight: walk(0.42, false),
  // a grave-light bobs at about 1.35 m but still collides as a 0.3 m circle on the ground, like everything else
  wisp: { radius: 0.3, move: 'float', opensDoors: false, climbs: false, avoids: [], hears: true, investigates: true },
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
  private key(home: [number, number], kind: EnemyKind) {
    const c = this.caps[kind], area = this.window(home);
    return `${area.x0},${area.z0}:${c.radius - B.ENEMY_NAV_RADIUS_SLACK}:${c.avoids.join('+')}`;
  }
  /** The grid if it is already built (marked as used), or null: never builds. */
  peek(home: [number, number], kind: EnemyKind): NavGrid | null {
    const key = this.key(home, kind), hit = this.cache.get(key);
    if (!hit) return null;
    this.cache.delete(key); this.cache.set(key, hit);
    return hit;
  }
  grid(home: [number, number], kind: EnemyKind): NavGrid {
    const hit = this.peek(home, kind); if (hit) return hit;
    const c = this.caps[kind], area = this.window(home), radius = c.radius - B.ENEMY_NAV_RADIUS_SLACK, key = this.key(home, kind);
    const g = buildGrid(this.boxes().concat(this.blocked().map(fullHeight)), area, radius, B.NAV_MIN_HEIGHT, this.version);
    if (c.avoids.length) for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
      const t = this.terrain(area.x0 + (i + 0.5) * g.cell, area.z0 + (j + 0.5) * g.cell);
      if (t && c.avoids.includes(t)) g.blocked[j * g.w + i] = 1;
    }
    components(g);   // labelled now, with the build, so no route search ever pays for it
    this.builds++;
    this.cache.set(key, g);
    while (this.cache.size > B.ENEMY_NAV_MAX_GRIDS) this.cache.delete(this.cache.keys().next().value!);
    return g;
  }
}

// ---- Route work: at most ENEMY_NAV_SEARCHES_PER_TICK searches a tick, oldest request first ----
export class RouteQueue {
  private pending = new Map<number, () => NavResult>();
  private done = new Map<number, NavResult>();
  /** Searches run by the last tick (diagnostics). */
  ranLast = 0;
  /** One pending request per id. A newer one replaces the older and keeps its place (Map.set on a key keeps its order). */
  request(id: number, run: () => NavResult): void { this.pending.set(id, run); }
  tick(): number {
    let n = 0;
    for (const [id, run] of this.pending) {
      if (n >= B.ENEMY_NAV_SEARCHES_PER_TICK) break;
      this.pending.delete(id); this.done.set(id, run()); n++;
    }
    this.ranLast = n;
    return n;
  }
  /** The finished search for `id`, taken once. */
  result(id: number): NavResult | undefined { const r = this.done.get(id); this.done.delete(id); return r; }
  cancel(id: number): void { this.pending.delete(id); this.done.delete(id); }
  get waiting(): number { return this.pending.size; }
}

// ---- The agent: how one enemy walks toward a goal. It never draws randomness and never moves anything itself ----
export type NavReason = 'clear' | 'routed' | 'queued' | 'no-route' | 'out-of-area' | 'search-cap' | 'replan' | 'backoff' | 'stalled' | 'unreachable';
export type NavMode = 'direct' | 'route' | 'hold' | 'backoff' | 'giveup';
export interface Steer { dir: [number, number] | null; mode: NavMode; reason: NavReason }
type P = [number, number];
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class NavAgent {
  /** The last 20 reasons, each logged when it changes (diagnostics). */
  readonly log: { t: number; reason: NavReason }[] = [];
  private route: P[] | null = null; private wp = 0; private routeT = 0;
  private asked = false; private askT = -Infinity;
  private holdT: number | null = null;
  private anchor: P | null = null; private anchorT = 0; private stage = 0; private backoffUntil = -Infinity;
  private lastT = -Infinity;
  private q: RouteQueue | null = null;
  constructor(readonly id: number) {}

  /** Forget everything (a new goal, a new state); a pending search is cancelled. */
  reset(): void {
    this.q?.cancel(this.id);
    this.route = null; this.wp = 0; this.asked = false; this.askT = -Infinity; this.holdT = null;
    this.anchor = null; this.stage = 0; this.backoffUntil = -Infinity; this.lastT = -Infinity;
  }

  private note(t: number, reason: NavReason) {
    if (this.log.length && this.log[this.log.length - 1].reason === reason) return;
    this.log.push({ t, reason }); if (this.log.length > 20) this.log.shift();
  }
  private ask(g: NavGrid, q: RouteQueue, from: P, goal: P, now: number) {
    const a: P = [from[0], from[1]], b: P = [goal[0], goal[1]];
    q.request(this.id, () => {
      const to = nearestFree(g, b[0], b[1], B.ENEMY_NAV_GOAL_SNAP);
      return to ? findPath(g, a, to, B.ENEMY_NAV_MAX_EXPAND) : { ok: false, reason: 'no-route' };
    });
    this.asked = true; this.askT = now;
  }
  private drop(q: RouteQueue) { this.route = null; q.cancel(this.id); this.asked = false; }

  steer(pos: P, goal: P, now: number, area: { grid: NavGrid; queue: RouteQueue } | null): Steer {
    const out = (dir: P | null, mode: NavMode, reason: NavReason): Steer => { this.note(now, reason); return { dir, mode, reason }; };
    const direct: P = [goal[0] - pos[0], goal[1] - pos[1]];
    if (now - this.lastT > 0.5) { this.anchor = null; this.stage = 0; } // it did something else meanwhile (an attack, a wait)
    this.lastT = now;
    if (!area) return out(direct, 'direct', 'out-of-area');
    const g = area.grid, q = area.queue; this.q = q;
    const inside = (p: P) => p[0] >= g.area.x0 && p[0] < g.area.x1 && p[1] >= g.area.z0 && p[1] < g.area.z1;

    let res: Steer;
    if (!inside(pos) || !inside(goal)) {
      if (this.route || this.asked) this.drop(q);
      this.holdT = null;
      res = { dir: direct, mode: 'direct', reason: 'out-of-area' };
    } else {
      const r = q.result(this.id);
      if (r) {
        this.asked = false;
        if (r.ok) { this.route = r.points; this.wp = 1; this.routeT = now; this.holdT = null; }
        else { this.route = null; this.holdT ??= now; this.note(now, r.reason === 'search-cap' ? 'search-cap' : 'no-route'); }
      }
      if (now < this.backoffUntil) {
        this.anchor = null;
        const away: P = dist(pos, goal) > 1e-6 ? [pos[0] - goal[0], pos[1] - goal[1]] : [1, 0];
        return out(away, 'backoff', 'backoff');
      }
      if (clearLine(g, pos, goal)) {
        if (this.route || this.asked) this.drop(q);
        this.holdT = null;
        res = { dir: direct, mode: 'direct', reason: 'clear' };
      } else if (this.holdT !== null) {
        this.anchor = null;
        if (now - this.holdT >= B.ENEMY_NAV_GIVEUP_S - 1e-9) { this.reset(); return out(null, 'giveup', 'unreachable'); }
        if (!this.asked && now - this.askT >= B.ENEMY_NAV_REPLAN_S - 1e-9) this.ask(g, q, pos, goal, now);
        return out(null, 'hold', 'unreachable');
      } else if (this.route) {
        const R = this.route;
        while (this.wp < R.length && dist(R[this.wp], pos) < B.ENEMY_NAV_WAYPOINT_M) this.wp++;
        while (this.wp + 1 < R.length && clearLine(g, pos, R[this.wp + 1])) this.wp++;
        if (this.wp >= R.length) {
          this.route = null;
          if (blockedAt(g, goal[0], goal[1])) { this.holdT = now; this.anchor = null; return out(null, 'hold', 'unreachable'); } // as close as it can get
          if (!this.asked) this.ask(g, q, pos, goal, now);
          res = { dir: direct, mode: 'direct', reason: 'queued' };
        } else {
          if (!this.asked && (dist(R[R.length - 1], goal) > B.ENEMY_NAV_REPLAN_M || now - this.routeT > B.ENEMY_NAV_REPLAN_S)) this.ask(g, q, pos, goal, now);
          const w = R[this.wp];
          res = { dir: [w[0] - pos[0], w[1] - pos[1]], mode: 'route', reason: 'routed' };
        }
      } else {
        if (!this.asked) this.ask(g, q, pos, goal, now);
        res = { dir: direct, mode: 'direct', reason: 'queued' };
      }
    }

    // stall watch, while it means to move
    if (!this.anchor) { this.anchor = [pos[0], pos[1]]; this.anchorT = now; }
    else if (dist(pos, this.anchor) >= B.ENEMY_NAV_PROGRESS_M) { this.anchor = [pos[0], pos[1]]; this.anchorT = now; this.stage = 0; }
    else if (now - this.anchorT >= B.ENEMY_NAV_STALL_S - 1e-9) {
      this.stage++; this.anchor = [pos[0], pos[1]]; this.anchorT = now;
      if (this.stage === 1) {
        this.drop(q);
        if (inside(pos) && inside(goal)) this.ask(g, q, pos, goal, now);
        return out(direct, 'direct', 'replan');
      }
      if (this.stage === 2) {
        this.drop(q); this.backoffUntil = now + B.ENEMY_NAV_BACKOFF_S; this.anchor = null;
        const away: P = dist(pos, goal) > 1e-6 ? [pos[0] - goal[0], pos[1] - goal[1]] : [1, 0];
        return out(away, 'backoff', 'backoff');
      }
      this.reset(); return out(null, 'giveup', 'stalled');
    }
    return out(res.dir, res.mode, res.reason);
  }
}

/** Run the grid, labelling and search code once on a small grid at load, so the first real build and search in play
 *  run warm (a cold first labelling of a 512 x 512 grid measured 10-15 ms in the browser, a warm one about 2.5 ms). */
export function warmUp(): void {
  const boxes: NavBox[] = [];
  for (let k = 0; k < 12; k++) boxes.push({ minX: -30 + k * 5, maxX: -29 + k * 5, minZ: k % 2 ? -20 : -10, maxZ: k % 2 ? 10 : 20, h: 2 });
  for (let k = 0; k < 3; k++) {
    const g = buildGrid(boxes, { x0: -32, x1: 32, z0: -32, z1: 32 }, 0.3 + k * 0.1);
    components(g); findPath(g, [-31, 0], [31, 0], B.ENEMY_NAV_MAX_EXPAND);
  }
}
