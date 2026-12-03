// Stage B pilot home: Bram's bakery as plain data (no three.js), shared by homes.ts (meshes and colliders), life.ts
// (where Bram goes) and the headless layout tests (tests/homes.test.ts). Proposed in the P08 audit
// (playcanvas/audit/p08/data-plan.json, pilot); the bed is 0.2 m wider here so Bram (bulk 1.25) fits.
// Facing follows rig.ts: forward is (-sin yaw, -cos yaw), so yaw 0 faces north (-z), PI south, -PI/2 east, PI/2 west.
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
export interface HomeLayout {
  shell: { minX: number; maxX: number; minZ: number; maxZ: number; h: number };
  interior: { minX: number; maxX: number; minZ: number; maxZ: number };
  door: { side: 'w'; z0: number; z1: number; inside: [number, number]; outside: [number, number] };
  privyDoor: { x0: number; x1: number; z: number };
  /** The open floor every indoor walk passes through when a straight line would clip furniture. */
  hub: [number, number];
  /** Outdoor waypoints from just outside the doorway toward the resident's work spot (the spot itself comes last). */
  toWork: [number, number][];
  furniture: HomeBox[];
  spots: Record<string, HomeSpot>;
}

const PI = Math.PI;
export const BAKERY: HomeLayout = {
  shell: { minX: 12, maxX: 20, minZ: 6, maxZ: 13, h: 3.0 },
  interior: { minX: 12.15, maxX: 19.85, minZ: 6.15, maxZ: 12.85 },
  // the doorway sits where the closed door used to be drawn (west wall, centred on z 9.5)
  door: { side: 'w', z0: 8.9, z1: 10.1, inside: [12.9, 9.5], outside: [11.2, 9.5] },
  privyDoor: { x0: 18.75, x1: 19.55, z: 11.12 },
  hub: [16.6, 9.5],
  // playcanvas/audit/p09/tools/commute.cjs: A* on the real colliders with the doorway open, string-pulled so every leg
  // keeps 0.5 m from anything solid; doorway to stall is 20.1 m (12.6 game minutes at 1.6 m per game minute)
  toWork: [[11.2, 9.5], [-5.35, 6.45]],
  furniture: [
    { id: 'oven', minX: 12.3, maxX: 14.0, minZ: 6.3, maxZ: 7.4, h: 1.3, collide: true },
    { id: 'dough_table', minX: 15.0, maxX: 16.6, minZ: 6.4, maxZ: 7.2, h: 0.85, collide: true },
    { id: 'bed', minX: 18.65, maxX: 19.75, minZ: 6.3, maxZ: 8.4, h: 0.45, collide: true },
    { id: 'chest', minX: 18.75, maxX: 19.65, minZ: 8.55, maxZ: 9.0, h: 0.5, collide: true },
    { id: 'basin', minX: 19.45, maxX: 19.85, minZ: 9.45, maxZ: 10.15, h: 0.85, collide: true },
    { id: 'table', minX: 16.4, maxX: 17.2, minZ: 11.7, maxZ: 12.6, h: 0.75, collide: true },
    { id: 'stool', minX: 16.6, maxX: 17.0, minZ: 11.05, maxZ: 11.45, h: 0.45, collide: false },
    { id: 'privy_wall_n_a', minX: 18.3, maxX: 18.75, minZ: 11.05, maxZ: 11.2, h: 2.1, collide: true, privyWall: true },
    { id: 'privy_wall_n_b', minX: 19.55, maxX: 19.85, minZ: 11.05, maxZ: 11.2, h: 2.1, collide: true, privyWall: true },
    { id: 'privy_wall_w', minX: 18.3, maxX: 18.45, minZ: 11.05, maxZ: 12.85, h: 2.1, collide: true, privyWall: true },
    { id: 'privy_seat', minX: 18.85, maxX: 19.45, minZ: 12.35, maxZ: 12.85, h: 0.45, collide: true },
  ],
  spots: {
    // like the player's bed (world.ts home()): root 0.2 m up, lying toward the foot, pillow at the north end
    'hh_bakery.bed.bram': { x: 19.2, z: 7.65, y: 0.2, yaw: PI, clip: 'sleep', approach: [18.2, 7.5], on: 'bed' },
    'hh_bakery.seat.bram': { x: 16.8, z: 11.25, yaw: PI, clip: 'sit', approach: [16.8, 10.55], on: 'stool' },
    'hh_bakery.privy': { x: 19.15, z: 12.0, yaw: 0, clip: 'sit', hidden: true, approach: [19.15, 10.5] },
    'hh_bakery.wash': { x: 19.0, z: 9.8, yaw: -PI / 2, clip: 'wash', approach: [18.4, 9.8] },
    'hh_bakery.work.dough': { x: 15.8, z: 7.75, yaw: 0, clip: 'stir', approach: [15.8, 8.4] },
    'hh_bakery.moment.doorstep': { x: 11.1, z: 8.5, yaw: PI / 2, clip: 'sweep', outdoors: true },
    'hh_bakery.door': { x: 12.9, z: 9.5, yaw: -PI / 2, clip: 'idle' },
  },
};
