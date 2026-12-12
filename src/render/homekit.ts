// Stage B home kit (P10): homes as plain data (no three.js), shared by homes.ts (meshes and colliders), life.ts (where
// residents go), the game's navigation (doors) and the headless layout tests. The bakery (bakery.ts) is hand-placed;
// every other home comes from `cottage`, which lays one out in a local frame and turns it to face its street door.
// Facing follows rig.ts: forward is (-sin yaw, -cos yaw), so yaw 0 faces north (-z), PI south (+z), -PI/2 east, PI/2 west.
export type Side = 'n' | 's' | 'e' | 'w';
export type Pt = [number, number];
export interface HomeBox { id: string; minX: number; maxX: number; minZ: number; maxZ: number; h: number; collide: boolean; privyWall?: boolean }
export interface HomeSpot {
  x: number; z: number; yaw: number; clip: string;
  /** Root height while in the spot (the bed). */
  y?: number;
  /** Where the walk ends before stepping into the spot. */
  approach?: [number, number];
  /** Out of sight while in the spot (the closed privy). */
  hidden?: boolean;
  outdoors?: boolean;
  /** The furniture the spot sits on, if any. */
  on?: string;
}
/** A doorway: `at` is the world coordinate of its centre along the wall (z for e/w walls, x for n/s). Walkers come in
 *  by approach → threshold → exit and go out the other way; someone waiting for the doorway stands at `wait`. */
export interface HomeDoor { side: Side; at: number; width: number; approach: Pt; threshold: Pt; exit: Pt; wait: Pt }
/** The privy door's opening: along x at a fixed z, or along z at a fixed x. */
export type PrivyLine = { x0: number; x1: number; z: number } | { z0: number; z1: number; x: number };
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
export interface HomeLayout {
  id: string;
  name: string;
  /** shell: an existing closed house opened and furnished; new: a new building; annex: leans on a parent's wall;
   *  kept (P21): an existing open house left exactly as built and only furnished. */
  kind: 'shell' | 'new' | 'annex' | 'kept';
  residents: string[];
  /** P21: the navigation floor the home stands on; absent means Millbrook's 'town'. */
  floor?: string;
  shell: Rect & { h: number };
  interior: Rect;
  /** Sides whose walls this home builds (an annex's door side is its parent's wall). */
  walls: Side[];
  door: HomeDoor;
  privyDoor: PrivyLine;
  /** The open floor every indoor walk passes through when a straight line would clip furniture (P09 fallback route). */
  hub: Pt;
  /** Outdoor waypoints from just outside the doorway toward the resident's work spot (P09 fallback route). */
  toWork: Pt[];
  furniture: HomeBox[];
  spots: Record<string, HomeSpot>;
}

export const WALL = 0.3;
export const isAlongX = (d: PrivyLine): d is { x0: number; x1: number; z: number } => 'x0' in d;
export const privyWidth = (d: PrivyLine) => (isAlongX(d) ? d.x1 - d.x0 : d.z1 - d.z0);

/** The colliding walls a home builds, as World.shell builds them: 0.3 m thick on the shell line, a gap for the doorway. */
export function homeWalls(L: HomeLayout): HomeBox[] {
  const s = L.shell, out: HomeBox[] = [], t = WALL / 2;
  for (const side of L.walls) {
    const horiz = side === 'n' || side === 's', a = horiz ? s.minX : s.minZ, b = horiz ? s.maxX : s.maxZ;
    const fixed = side === 'n' ? s.minZ : side === 's' ? s.maxZ : side === 'w' ? s.minX : s.maxX;
    const gaps = L.door.side === side ? [[L.door.at - L.door.width / 2, L.door.at + L.door.width / 2]] : [];
    let cur = a; let k = 0;
    const seg = (from: number, to: number) => {
      if (to - from < 0.05) return;
      out.push(horiz ? { id: `${L.id}.wall.${side}${k++}`, minX: from, maxX: to, minZ: fixed - t, maxZ: fixed + t, h: s.h, collide: true }
        : { id: `${L.id}.wall.${side}${k++}`, minX: fixed - t, maxX: fixed + t, minZ: from, maxZ: to, h: s.h, collide: true });
    };
    for (const g of gaps) { seg(cur, g[0]); cur = g[1]; }
    seg(cur, b);
  }
  return out;
}

export interface CottageSpec {
  id: string; name: string; kind: 'shell' | 'new' | 'annex' | 'kept';
  shell: Rect & { h: number };
  door: { side: Side; at: number; width?: number };
  residents: string[];
  walls?: Side[];
  /** P21: the navigation floor the home stands on (default 'town'). */
  floor?: string;
  /** P21: where the table's centre stands along the back wall, from the beds' wall (default: midway between the beds and
   *  the privy cubicle). For a house that already has something against that wall (the Varleys' hearth). */
  tableAt?: number;
  /** P21: in a big house, lay the home out within this width along the door wall, from the beds' wall, so the walk from
   *  bed to privy stays a few steps (Millbrook's widest home is 7.7 m). The rest of the room stays as it is. */
  span?: number;
  /** Which way along the door wall the waiting spot lies from the approach (+1: toward the cubicle's side); the doorstep
   *  moment is on the other side. */
  waitSide?: -1 | 1;
}

/** Lay out a home: beds along the left wall (head to the back), a table against the back wall with a stool for each
 *  resident, a privy cubicle in the back right corner, a basin on the right wall, chest, shelf and (where it fits) a
 *  hearth as decoration. "Left", "back" and "front" are as seen from the street door looking in. */
export function cottage(spec: CottageSpec): HomeLayout {
  const S = spec.shell, I: Rect = { minX: S.minX + WALL / 2, maxX: S.maxX - WALL / 2, minZ: S.minZ + WALL / 2, maxZ: S.maxZ - WALL / 2 };
  const side = spec.door.side, width = spec.door.width ?? 1.2;
  // local frame: x along the door wall (0 at the beds' wall), z from the back wall (0) to the door wall (Dp)
  const along = side === 'n' || side === 's';
  const Wd = Math.min(spec.span ?? Infinity, along ? I.maxX - I.minX : I.maxZ - I.minZ), Dp = along ? I.maxZ - I.minZ : I.maxX - I.minX;
  // local (lx, lz) to world; every map is a rotation, so local handedness is kept
  const map = (lx: number, lz: number): Pt =>
    side === 's' ? [I.minX + lx, I.minZ + lz] : side === 'n' ? [I.maxX - lx, I.maxZ - lz]
    : side === 'e' ? [I.minX + lz, I.maxZ - lx] : [I.maxX - lz, I.minZ + lx];
  const dir = (fx: number, fz: number): Pt => { const o = map(0, 0), p = map(fx, fz); return [p[0] - o[0], p[1] - o[1]]; };
  const yawOf = (fx: number, fz: number) => { const [dx, dz] = dir(fx, fz); return Math.atan2(-dx, -dz); };
  const atL = side === 's' ? spec.door.at - I.minX : side === 'n' ? I.maxX - spec.door.at : side === 'e' ? I.maxZ - spec.door.at : spec.door.at - I.minZ;
  const r2 = (v: number) => Math.round(v * 1000) / 1000;
  const P = (lx: number, lz: number): Pt => { const [x, z] = map(lx, lz); return [r2(x), r2(z)]; };
  const furniture: HomeBox[] = [];
  const box = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, collide = true, privyWall = false) => {
    const a = map(x0, z0), b = map(x1, z1);
    furniture.push({ id, minX: r2(Math.min(a[0], b[0])), maxX: r2(Math.max(a[0], b[0])), minZ: r2(Math.min(a[1], b[1])), maxZ: r2(Math.max(a[1], b[1])), h, collide, ...(privyWall ? { privyWall: true } : {}) });
  };
  const spots: Record<string, HomeSpot> = {};
  const spot = (id: string, lx: number, lz: number, f: Pt, clip: string, extra: Partial<HomeSpot> = {}) => {
    const [x, z] = P(lx, lz); spots[id] = { x, z, yaw: r2(yawOf(f[0], f[1])), clip, ...extra };
  };
  const id = spec.id, n = spec.residents.length;

  // beds along the left wall, head at the back; a second bed in front of the first
  spec.residents.forEach((who, k) => {
    const z0 = 0.1 + k * 2.4;
    box(`bed.${who}`, 0.1, 1.2, z0, z0 + 2.1, 0.45);
    spot(`${id}.bed.${who}`, 0.65, z0 + 1.35, [0, 1], 'sleep', { y: 0.2, approach: P(1.65, z0 + 1.05), on: `bed.${who}` });
  });
  // privy cubicle in the back right corner, its door facing the room
  const cx0 = Wd - 1.45;
  box('privy_wall_side', cx0, cx0 + 0.15, 0, 1.55, 2.1, true, true);
  box('privy_wall_front_a', cx0 + 0.15, Wd - 1.1, 1.4, 1.55, 2.1, true, true);
  box('privy_wall_front_b', Wd - 0.3, Wd, 1.4, 1.55, 2.1, true, true);
  box('privy_seat', Wd - 0.95, Wd - 0.35, 0, 0.5, 0.45);
  spot(`${id}.privy`, Wd - 0.7, 0.85, [0, 1], 'sit', { hidden: true, approach: P(Wd - 0.7, 2.1) });
  const pa = map(Wd - 1.1, 1.475), pb = map(Wd - 0.3, 1.475);
  const privyDoor: PrivyLine = Math.abs(pa[1] - pb[1]) < 1e-9
    ? { x0: r2(Math.min(pa[0], pb[0])), x1: r2(Math.max(pa[0], pb[0])), z: r2(pa[1]) }
    : { z0: r2(Math.min(pa[1], pb[1])), z1: r2(Math.max(pa[1], pb[1])), x: r2(pa[0]) };
  // table against the back wall between the beds and the cubicle, one stool for each resident
  const tw = n > 1 ? 1.4 : 0.9, tc = spec.tableAt ?? (1.2 + cx0) / 2;
  box('table', tc - tw / 2, tc + tw / 2, 0.1, 0.8, 0.75);
  spec.residents.forEach((who, k) => {
    const sx = n > 1 ? tc - 0.4 + k * 0.8 : tc;
    box(`stool.${who}`, sx - 0.2, sx + 0.2, 0.95, 1.35, 0.45, false);
    spot(`${id}.seat.${who}`, sx, 1.15, [0, -1], 'sit', { approach: P(sx, 1.85), on: `stool.${who}` });
  });
  // basin on the right wall in front of the cubicle
  box('basin', Wd - 0.4, Wd, 2.3, 3.0, 0.85);
  spot(`${id}.wash`, Wd - 0.75, 2.65, [1, 0], 'wash', { approach: P(Wd - 1.35, 2.65) });
  // decoration: a chest in front of a lone bed and a hearth on the right wall where it fits (homes.ts adds a shelf over each bed head)
  if (n === 1) box('chest', 0.1, 1.0, 2.45, 2.9, 0.5);
  if (Dp >= 4.1 && atL + width / 2 + 0.9 < Wd - 0.65) box('hearth', Wd - 0.65, Wd, Dp - 1.0, Dp - 0.35, 0.9);
  // the doorway and the spots by it
  const ws = spec.waitSide ?? 1;
  const door: HomeDoor = { side, at: spec.door.at, width, approach: P(atL, Dp + 0.9), threshold: P(atL, Dp + 0.15), exit: P(atL, Dp - 0.75), wait: P(atL + ws * 0.9, Dp + 0.9) };
  spot(`${id}.door`, atL, Dp - 0.6, [0, 1], 'idle');
  spot(`${id}.moment.doorstep`, atL - ws * 1.1, Dp + 0.85, [0, 1], 'sweep', { outdoors: true });
  return {
    id, name: spec.name, kind: spec.kind, residents: spec.residents, shell: S, interior: I,
    walls: spec.walls ?? ['n', 's', 'e', 'w'], door, privyDoor, hub: P(Wd / 2, Dp / 2), toWork: [door.approach], furniture, spots,
    ...(spec.floor ? { floor: spec.floor } : {}),
  };
}
