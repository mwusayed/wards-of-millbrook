// The Weight of Rain, G01: Chalk Landing (Z1), built from the plan's numbers. White chalk walls with a wet foot and two painted
// lines (a child's height and a grown one's), warm lamps by the bunks, a red grille over the hound's pen, and the last parcel
// hanging from its hoist. Proxy geometry of our own; every measured piece sits where sim/lowglass/map.ts says it does.
import * as THREE from 'three';
import { Kit, LG } from './kit';
import { Humanoid, clip, blendPose, type Pose } from '../rig';
import type { RoomView } from './room';
import type { RoomDef } from '../../sim/lowglass/rooms';
import { Z1_GRILLE, Z1_PALLET } from '../../sim/lowglass/map';

/** What the room shows, set by the rules and eased toward here. Heights and turns only; nothing here decides anything. */
export interface Z1Look {
  grille: number;                 // 0 up … 1 down
  shoe: 0 | 1 | 3 | 4;            // the shoe on the carrier
  weight: number;                 // what the carrier reads
  drop: number;                   // the parcel: 0 hanging … 1 on the pallet
  dock: number;                   // 0 at the hoist … 1 on the dry bench
  lower: number; ret: number; grilleLever: number;   // levers, 0 … 1
  stamp: number;                  // the bench stamp risen
  veya: keyof typeof VEYA; face: THREE.Vector3 | null; talking: boolean;
  gates: number;                  // west grate and seed gate, 0 latched … 1 lifted
  hatch: number; board: number;   // the rest-day board turned
  point: readonly [number, number, number] | null;   // a second hint's mark, over the part it means
  round: boolean;                 // the hound at its work behind the bars (after a peaceful close)
}
export const z1Look = (): Z1Look => ({ grille: 0, shoe: 0, weight: 2, drop: 0, dock: 0, lower: 0, ret: 0, grilleLever: 0, stamp: 0, veya: 'line', face: null, talking: false, gates: 0, hatch: 0, board: 0, point: null, round: false });
export const VEYA = { line: { at: [6.3, -3.9] as [number, number], yaw: 0.9 }, bunk: { at: [9.0, -10.4] as [number, number], yaw: Math.PI }, stair: { at: [1.25, -10.2] as [number, number], yaw: 2.5 } };
export const VEYA_LOOK = { skin: 0xb98a63, shirt: 0xd8cdb4, pants: 0x4a4a44, coat: 0x7a8a86, boots: 0x3a2f26, hair: 0x5a4a42, hat: 'kerchief' as const, apron: 0xe6e0d0, scale: 0.97 };

export function buildZ1(def: RoomDef, look: Z1Look): RoomView {
  const root = new THREE.Group(), k = new Kit(), [W, D] = def.size, H = def.height, X = W / 2, Z = D / 2, parts: Record<string, THREE.Object3D> = {};
  root.name = 'lowglass:Z1';
  // ── the shell: floor with 2 m joints, walls, a wet foot, the two lines, piers and roof beams
  k.box(LG.floor, 0, -0.1, 0, W, 0.1, D); for (let x = -X + 2; x < X; x += 2) k.box(LG.joint, x, 0, 0, 0.03, 0.006, D); for (let z = -Z + 1; z < Z; z += 2) k.box(LG.joint, 0, 0, z, W, 0.006, 0.03);
  const wall = (x: number, z: number, w: number, d: number, inX: number, inZ: number) => { k.box(LG.chalk, x, 0, z, w, H, d); const f = (m: THREE.Material, y: number, h: number, out: number) => k.box(m, x + inX * (w / 2 + out / 2), y, z + inZ * (d / 2 + out / 2), inX ? out : w, h, inZ ? out : d); f(LG.wet, 0, 0.42, 0.03); f(LG.stripe, 0.98, 0.07, 0.025); f(LG.stripe, 1.66, 0.07, 0.025); };
  wall(0, -Z - 0.2, W, 0.4, 0, 1); wall(-X - 0.2, 0, 0.4, D, 1, 0); wall(X + 0.2, 0, 0.4, D, -1, 0); wall(-9.7, Z + 0.2, 16.6, 0.4, 0, -1); wall(9.7, Z + 0.2, 16.6, 0.4, 0, -1); k.box(LG.chalk, 0, 3, Z + 0.2, 2.8, H - 3, 0.4);
  for (const x of [-12, -6, 6, 12]) for (const z of [-Z, Z]) { k.box(LG.chalkShade, x, 0, z, 0.6, H, 0.5); k.box(LG.slate, x, 0, z, 0.7, 0.5, 0.6); }
  for (const z of [-7, 0, 7]) for (const x of [-X, X]) if (!(z === 0)) { k.box(LG.chalkShade, x, 0, z, 0.5, H, 0.6); k.box(LG.slate, x, 0, z, 0.6, 0.5, 0.7); }
  k.box(LG.chalkShade, 0, H, 0, W, 0.2, D); for (let x = -16; x <= 16; x += 4) k.box(LG.timber, x, H - 0.32, 0, 0.26, 0.32, D); for (const z of [-6, 6]) k.box(LG.timber, 0, H - 0.5, z, W, 0.18, 0.2);
  // seepage on the floor along the west wall, where the freight line crosses it
  k.box(LG.seepage, -14.6, 0, 5.2, 4.6, 0.012, 2.2); k.box(LG.wet, -15.8, 0, 7.0, 2.2, 0.01, 1.1); k.box(LG.wet, -13.2, 0, 3.8, 1.6, 0.01, 0.8);
  // ── south: the freight arch up to the siding
  k.box(LG.slate, -1.55, 0, 12.75, 0.4, 3.1, 0.7).box(LG.slate, 1.55, 0, 12.75, 0.4, 3.1, 0.7).box(LG.slate, 0, 2.85, 12.75, 3.5, 0.4, 0.7).box(LG.dark, 0, 0, 13.35, 2.8, 2.9, 0.1).box(LG.wet, 0, 0, 12.7, 2.7, 0.015, 1.2);
  for (let i = 0; i < 4; i++) k.box(LG.chalkShade, 0, 0.22 * i, 13.0 + i * 0.09, 2.7, 0.22, 0.09); k.box(LG.woodLight, 0, 2.95, 12.36, 1.7, 0.3, 0.06);
  // ── centre: the dispatch board; the rest-day board shows when it is turned
  k.box(LG.timber, 0, 0, 0, 0.2, 2.7, 0.2).box(LG.timber, -1.0, 0, 0, 0.12, 2.3, 0.14).box(LG.timber, 1.0, 0, 0, 0.12, 2.3, 0.14).box(LG.timber, 0, 2.2, 0, 2.3, 0.1, 0.18);
  { const b = new Kit(); b.box(LG.wood, 0, -0.6, 0, 1.8, 1.2, 0.06); for (let i = 0; i < 6; i++) b.box(LG.paper, -0.62 + (i % 3) * 0.6, 0.12 - Math.floor(i / 3) * 0.5, 0.04, 0.42, 0.34, 0.01); b.box(LG.ink, 0, 0.5, 0.04, 1.5, 0.03, 0.01); for (let i = 0; i < 7; i++) b.box(i === 6 ? LG.stripe : LG.ink, -0.72 + i * 0.24, -0.3, -0.04, 0.16, 0.6, 0.01); const g = b.build(); g.position.set(0, 1.5, 0); root.add(g); parts.board = g; }
  // ── the pen: chalk walls, a red frame, the bars that drop, two rails and what is left of a load of weights
  k.box(LG.chalkShade, -13, 0, -3.25, 10, 3.2, 0.3).box(LG.chalkShade, -3.6, 0, -3.25, 2.8, 3.2, 0.3).box(LG.chalkShade, -2.35, 0, -8.2, 0.3, 3.2, 9.6); for (const x of [-8.08, -4.92]) k.box(LG.red, x, 0, -3.25, 0.16, 3.5, 0.42); k.box(LG.red, -6.5, 3.34, -3.25, 3.4, 0.2, 0.42);
  k.box(LG.red, -6.5, 0, -2.7, 3.2, 0.012, 0.12); for (const z of [-6.9, -5.7]) k.box(LG.iron, -10.4, 0, z, 13.6, 0.05, 0.08); for (let i = 0; i < 9; i++) k.box(LG.timber, -16.4 + i * 1.6, 0, -6.3, 0.18, 0.03, 1.7);
  for (const [x, z, r] of [[-15.2, -11, 0.24], [-14.4, -11.6, 0.18], [-13.9, -10.8, 0.14], [-4.3, -11.8, 0.2], [-5.1, -12.1, 0.15]] as const) k.cyl(LG.brass, x, 0, z, r, r * 0.8, r * 1.3, 8);
  { const b = new Kit(); for (let i = 0; i < 9; i++) b.box(LG.red, Z1_GRILLE.minX + 0.18 + i * 0.33, 0, 0, 0.07, 3.0, 0.07); for (const y of [0.25, 1.5, 2.8]) b.box(LG.red, -6.5, y, 0, 3.0, 0.09, 0.1); const g = b.build(); g.position.set(0, 3.2, -3.25); root.add(g); parts.grille = g; }
  // ── the hoist: two legs and a beam, a rope, the parcel marked 5, the pallet in its chalk circle
  k.box(LG.timber, -7.75, 0, 2.5, 0.3, 4.4, 0.3).box(LG.timber, -4.25, 0, 2.5, 0.3, 4.4, 0.3).box(LG.timber, -6, 4.2, 2.5, 4.2, 0.3, 0.34).box(LG.iron, -6, 3.95, 2.5, 0.3, 0.25, 0.3).bar(LG.timber, [-7.75, 3.4, 2.5], [-6.9, 4.2, 2.5], 0.07).bar(LG.timber, [-4.25, 3.4, 2.5], [-5.1, 4.2, 2.5], 0.07);
  k.box(LG.woodLight, -6, 0, 2.5, Z1_PALLET.maxX - Z1_PALLET.minX, 0.1, Z1_PALLET.maxZ - Z1_PALLET.minZ); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; k.box(LG.stripe, -6 + Math.cos(a) * 1.75, 0, 2.5 + Math.sin(a) * 1.75, 0.42, 0.012, 0.09, -a + Math.PI / 2); }
  k.bar(LG.iron, [-6, 4.1, 2.7], [2.6, 3.9, 5.8], 0.04); k.bar(LG.timber, [2.6, 0.7, 6.05], [2.6, 3.95, 5.95], 0.05);   // the rail the parcel rides to the dry bench
  { const b = new Kit(); b.box(LG.wood, 0, 0, 0, 1.2, 1.0, 1.1); for (const s of [-0.56, 0.56]) { b.box(LG.iron, s, 0, 0, 0.06, 1.02, 1.14); } b.box(LG.linen, 0, 0.22, 0.56, 0.56, 0.56, 0.02); b.digit(LG.ink, 5, 0, 0.5, 0.585, 0.36); b.cyl(LG.iron, 0, 1.0, 0, 0.09, 0.09, 0.16, 6); const g = b.build(); root.add(g); parts.parcel = g; }
  { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 5), LG.rope); root.add(r); parts.rope = r; }
  // ── the rack of shoes, the carrier with its beam and number, the two levers
  k.box(LG.timber, -9.55, 0, 4.45, 2.6, 0.12, 0.5).box(LG.timber, -10.75, 0, 4.45, 0.12, 0.9, 0.46).box(LG.timber, -8.35, 0, 4.45, 0.12, 0.9, 0.46).box(LG.wood, -9.55, 0.82, 4.45, 2.6, 0.08, 0.5);
  const shoes: Record<number, { g: THREE.Group; home: THREE.Vector3 }> = {}; for (const [n, x, s] of [[1, -10.4, 0.7], [3, -9.55, 0.95], [4, -8.7, 1.1]] as const) { const b = new Kit(); b.box(LG.brass, 0, 0, 0, 0.3 * s, 0.14 * s, 0.24 * s).box(LG.brass, -0.12 * s, 0.14 * s, 0, 0.07 * s, 0.12 * s, 0.22 * s).box(LG.brass, 0.12 * s, 0.14 * s, 0, 0.07 * s, 0.12 * s, 0.22 * s); b.digit(LG.ink, n, 0, 0.3 * s + 0.12, 0.02, 0.2); b.box(LG.linen, 0, 0.3 * s, -0.005, 0.2, 0.26, 0.02); const g = b.build(); const home = new THREE.Vector3(x, 0.9, 4.45); g.position.copy(home); root.add(g); shoes[n] = { g, home }; parts['shoe' + n] = g; }
  k.box(LG.timber, -7.1, 0, 4.55, 0.1, 2.0, 0.1); const beam = new Kit(); beam.box(LG.iron, 0, -0.03, 0, 1.5, 0.06, 0.06).box(LG.brass, -0.7, -0.5, 0, 0.34, 0.03, 0.3).bar(LG.rope, [-0.7, 0, 0], [-0.86, -0.48, 0], 0.01).bar(LG.rope, [-0.7, 0, 0], [-0.54, -0.48, 0], 0.01).box(LG.iron, 0.66, -0.26, 0, 0.22, 0.24, 0.2); { const g = beam.build(); g.position.set(-7.1, 1.92, 4.55); root.add(g); parts.beam = g; }
  k.box(LG.linen, -7.1, 2.02, 4.62, 0.42, 0.42, 0.03); const nums: THREE.Group[] = []; for (const n of [2, 3, 5, 6]) { const g = new Kit().digit(LG.ink, n, 0, 0, 0, 0.26).build(); g.position.set(-7.1, 2.23, 4.65); g.visible = false; root.add(g); nums.push(g); g.userData.n = n; }
  k.box(LG.timber, -4.05, 0, 4.45, 2.2, 0.95, 0.42); const lever = (x: number, m: THREE.Material) => { const b = new Kit(); b.box(m, 0, 0, 0, 0.06, 0.62, 0.06).box(LG.brass, 0, 0.6, 0, 0.16, 0.08, 0.1); const g = b.build(); g.position.set(x, 0.92, 4.5); root.add(g); return g; }; parts.lower = lever(-4.7, LG.iron); parts.ret = lever(-3.4, LG.iron); k.box(LG.linen, -4.7, 0.5, 4.67, 0.5, 0.26, 0.02).box(LG.linen, -3.4, 0.5, 4.67, 0.5, 0.26, 0.02);
  k.put(LG.ink, new THREE.ConeGeometry(0.09, 0.16, 3), -4.7, 0.62, 4.69, [0, 0, Math.PI]).put(LG.ink, new THREE.ConeGeometry(0.09, 0.16, 3), -3.4, 0.62, 4.69, [0, 0, -Math.PI / 2]);   // down; across
  // ── the dry bench and its stamp; the freight desk with the clerk's scale and a bell pull
  k.box(LG.wood, 2.6, 0.67, 5.8, 2.2, 0.08, 0.8); for (const x of [1.62, 3.58]) k.box(LG.timber, x, 0, 5.8, 0.1, 0.68, 0.7); { const b = new Kit(); b.box(LG.stampRed, 0, 0, 0, 0.5, 0.34, 0.03).box(LG.linen, 0, 0.05, 0.02, 0.4, 0.24, 0.01).box(LG.ink, 0, 0.15, 0.03, 0.3, 0.03, 0.01).box(LG.ink, 0, 0.09, 0.03, 0.22, 0.03, 0.01); const g = b.build(); g.position.set(3.35, 0.3, 6.22); root.add(g); parts.stamp = g; }
  k.box(LG.wood, 6.2, 0.77, 3.0, 1.7, 0.08, 0.75).box(LG.timber, 5.5, 0, 3.0, 0.2, 0.78, 0.6).box(LG.timber, 6.9, 0, 3.0, 0.2, 0.78, 0.6).cyl(LG.brass, 5.8, 0.85, 2.95, 0.16, 0.12, 0.08, 10).box(LG.brass, 5.8, 0.93, 2.95, 0.04, 0.24, 0.04).box(LG.brass, 5.8, 1.15, 2.95, 0.5, 0.03, 0.03).box(LG.paper, 6.45, 0.85, 3.0, 0.4, 0.03, 0.3).bar(LG.rope, [6.95, 0.9, 3.3], [6.95, 2.3, 3.3], 0.012).cyl(LG.brass, 6.95, 0.82, 3.3, 0.05, 0.03, 0.1, 7);
  // ── the survey slab: the old mark low and wet, the new one a hand higher and dry
  k.box(LG.chalk, 3.85, 0, -4.4, 3.4, 2.4, 0.4).box(LG.slate, 3.85, 0, -4.4, 3.6, 0.2, 0.55).box(LG.wet, 3.0, 0.2, -4.19, 1.5, 1.22, 0.02).box(LG.stripe, 3.0, 1.42, -4.18, 1.4, 0.06, 0.03).box(LG.stampRed, 4.7, 1.68, -4.18, 1.4, 0.06, 0.03).box(LG.ink, 3.85, 0.3, -4.185, 0.03, 1.9, 0.01); for (let i = 0; i < 9; i++) k.box(LG.ink, 3.85, 0.4 + i * 0.2, -4.18, i % 2 ? 0.12 : 0.22, 0.015, 0.01); k.cyl(LG.linen, 5.35, 0, -3.7, 0.14, 0.17, 0.26, 9);
  // ── west: the winch and the grate; east: the seed gate; north: three steps and the hatch
  k.box(LG.timber, -11.5, 0, 0, 0.18, 1.1, 0.9).box(LG.timber, -10.5, 0, 0, 0.18, 1.1, 0.9).put(LG.rope, new THREE.CylinderGeometry(0.26, 0.26, 0.8, 10), -11, 0.75, 0, [0, 0, Math.PI / 2]).bar(LG.iron, [-11.75, 0.75, 0], [-10.25, 0.75, 0], 0.05).box(LG.iron, -10.2, 0.5, 0, 0.05, 0.5, 0.08);
  const frame = (x: number, m: THREE.Material) => { for (const z of [-1.5, 1.5]) k.box(LG.slate, x, 0, z, 0.7, 3.0, 0.4); k.box(LG.slate, x, 2.8, 0, 0.7, 0.4, 3.4); k.box(LG.dark, x + Math.sign(x) * 0.28, 0, 0, 0.1, 2.8, 2.6); void m; }; frame(-17.85, LG.iron); frame(17.85, LG.seed);
  const gate = (x: number, m: THREE.Material) => { const b = new Kit(); for (let i = 0; i < 8; i++) b.box(m, 0, 0, -1.19 + i * 0.34, 0.07, 2.75, 0.07); for (const y of [0.3, 1.4, 2.5]) b.box(m, 0, y, 0, 0.09, 0.08, 2.6); const g = b.build(); g.position.set(x, 0, 0); root.add(g); return g; }; parts.west = gate(-17.45, LG.iron); parts.east = gate(17.45, LG.seed);
  for (let i = 0; i < 4; i++) { k.box(LG.wood, 16.4 - (i % 2) * 0.1, 0, 2.6 + i * 0.75, 0.9, 0.3, 0.6); k.box(LG.seed, 16.4 - (i % 2) * 0.1, 0.3, 2.6 + i * 0.75, 0.7, 0.12, 0.4); }
  k.box(LG.chalkShade, 0, 0, -11.15, 3.2, 0.3, 0.7).box(LG.chalkShade, 0, 0, -11.85, 3.2, 0.6, 0.7).box(LG.chalkShade, 0, 0, -12.6, 3.2, 0.9, 0.8); for (const x of [-1.7, 1.7]) k.bar(LG.iron, [x, 0.95, -10.8], [x, 1.8, -12.8], 0.035).bar(LG.iron, [x, 0, -10.8], [x, 0.95, -10.8], 0.035).bar(LG.iron, [x, 0, -12.8], [x, 1.8, -12.8], 0.035); k.box(LG.slate, 0, 2.7, -12.75, 2.2, 0.2, 0.5); { const b = new Kit(); b.box(LG.iron, 0, 0, 0, 1.7, 1.7, 0.08).box(LG.red, 0, 0.8, 0.05, 1.5, 0.1, 0.04); const g = b.build(); g.position.set(0, 0.95, -12.93); root.add(g); parts.hatch = g; }
  // ── the bunks, the crew's table, two covered benches in the refuge
  for (const x of [7.2, 10.6, 14]) { for (const y of [0.35, 1.25]) k.box(LG.wood, x, y, -12, 1.9, 0.1, 1.8).box(LG.blanket, x, y + 0.1, -11.95, 1.7, 0.12, 1.55).box(LG.linen, x - 0.6, y + 0.2, -12.4, 0.45, 0.1, 0.6); for (const sx of [-0.95, 0.95]) for (const z of [-12.85, -11.15]) k.box(LG.timber, x + sx, 0, z, 0.1, 1.95, 0.1); }
  k.box(LG.wood, 12.4, 0.68, -6.8, 2.2, 0.08, 0.8).box(LG.timber, 11.5, 0, -6.8, 0.12, 0.7, 0.6).box(LG.timber, 13.3, 0, -6.8, 0.12, 0.7, 0.6).box(LG.wood, 12.4, 0.38, -5.9, 2.2, 0.07, 0.35).box(LG.wood, 12.4, 0.38, -7.7, 2.2, 0.07, 0.35); for (const x of [11.6, 13.2]) for (const z of [-5.9, -7.7]) k.box(LG.timber, x, 0, z, 0.1, 0.4, 0.3); k.cyl(LG.linen, 12.0, 0.76, -6.7, 0.05, 0.06, 0.1, 8).cyl(LG.linen, 12.9, 0.76, -6.95, 0.05, 0.06, 0.1, 8);
  for (const x of [7.5, 12.5]) { k.box(LG.wood, x, 0.38, 12.55, 2.4, 0.08, 0.45).box(LG.timber, x - 1, 0, 12.55, 0.1, 0.4, 0.4).box(LG.timber, x + 1, 0, 12.55, 0.1, 0.4, 0.4); k.box(LG.stripe, x, 0, 11.6, 3.0, 0.012, 0.08); }
  // ── the freight line: a ring over each end, the rope between, a windlass to stand at
  for (const l of def.lines ?? []) { const a = l.a.ring, b = l.b.ring; k.bar(LG.rope, a, b, 0.018, 5); for (const [c, r] of [[l.a, a], [l.b, b]] as const) { const dir = Math.sign(r[2] - c.at[1]) || 1, z = c.at[1] + dir * 0.9; k.box(LG.timber, c.at[0], 0, z, 0.2, 2.7, 0.2).put(LG.brass, new THREE.TorusGeometry(0.13, 0.03, 5, 12), r[0], r[1], r[2] - dir * 0.05).put(LG.wood, new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10), c.at[0], 1.0, z - dir * 0.24, [Math.PI / 2, 0, 0]).box(LG.iron, c.at[0] + 0.2, 0.95, z - dir * 0.36, 0.3, 0.05, 0.05).box(LG.stripe, c.at[0], 0, c.at[1], 0.9, 0.012, 0.9); } }
  // lever by the grille, and the brass maker's plate beside it
  k.box(LG.slate, -3.7, 0.7, -3.05, 0.4, 0.9, 0.12); { const b = new Kit(); b.box(LG.red, 0, 0, 0, 0.07, 0.6, 0.07).box(LG.brass, 0, 0.56, 0, 0.18, 0.09, 0.1); const g = b.build(); g.position.set(-3.7, 1.1, -2.94); root.add(g); parts.grilleLever = g; }
  k.box(LG.timber, -2.05, 0, -1.3, 0.12, 1.25, 0.12).box(LG.brass, -2.1, 1.02, -1.3, 0.05, 0.3, 0.34);
  // ── lamps: a lantern shape at every light
  const lights = [[0, 3.0, 9.4, 0xffe6c0, 8, 16], [-6, 3.4, 5.6, 0xffeccd, 8, 15], [6.2, 3.2, -1.2, 0xffeccd, 8, 16], [10.6, 2.6, -9.6, 0xffb865, 7, 13], [-15.6, 3.0, 1.2, 0xffd9a0, 5.5, 13], [15.6, 3.0, 1.4, 0xffd9a0, 5.5, 13], [-10, 3.0, -8.6, 0xff9a6a, 4.5, 12], [0, 3.1, -9.2, 0xffd9a0, 5.5, 12], [11, 3.0, 9.8, 0xffb865, 5.5, 13]] as const;
  for (const [x, y, z] of lights) k.box(LG.iron, x, y + 0.14, z, 0.2, 0.05, 0.2).box(LG.glow, x, y - 0.08, z, 0.13, 0.2, 0.13).box(LG.iron, x, y - 0.13, z, 0.2, 0.04, 0.2).bar(LG.iron, [x, y + 0.19, z], [x, H - 0.3, z], 0.015, 4);
  const still = k.build('lowglass:Z1:still'); root.add(still);
  // ── Veya, by her line in the day and by the bunks at night
  const v = new Humanoid(VEYA_LOOK); { const b = new Kit(); b.box(LG.wood, 0, -0.5, 0, 0.03, 1.0, 0.03).box(LG.linen, 0, 0.48, 0, 0.08, 0.14, 0.05); v.handRSlot.add(b.build()); } root.add(v.root); parts.veya = v.root; let at: keyof typeof VEYA | '' = '';
  const world = new THREE.Vector3(); let t0 = -1; const cur = { grille: look.grille, drop: look.drop, dock: look.dock, lower: 0, ret: 0, gl: 0, stamp: look.stamp, gates: look.gates, tilt: 0, board: look.board, shoeX: 0 };
  const ease = (a: number, b: number, dt: number, r: number) => { const d = b - a, s = dt * r; return Math.abs(d) <= s ? b : a + Math.sign(d) * s; };
  const over = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), LG.glow); over.scale.y = 1.4; over.visible = false; root.add(over);
  return { root, parts, lights: lights.map(([x, y, z, color, intensity, dist]) => ({ x, y: y - 0.3, z, color, intensity, dist, flicker: 0.02 })), animate(t, dt) {
    over.visible = !!look.point; if (look.point) { over.position.set(look.point[0], look.point[1] + Math.sin(t * 2) * 0.04, look.point[2]); over.rotation.y = t * 1.2; }
    if (t0 < 0) t0 = t; const L = look;
    cur.grille = ease(cur.grille, L.grille, dt, 5); parts.grille.position.y = 3.2 * (1 - cur.grille);
    cur.drop = ease(cur.drop, L.drop, dt, 0.9); cur.dock = ease(cur.dock, L.dock, dt, 0.75); cur.lower = ease(cur.lower, L.lower, dt, 5); cur.ret = ease(cur.ret, L.ret, dt, 5); cur.gl = ease(cur.gl, L.grilleLever, dt, 5); cur.stamp = ease(cur.stamp, L.stamp, dt, 2.5); cur.gates = ease(cur.gates, L.gates, dt, 0.8); cur.board = ease(cur.board, L.board, dt, 1.4);
    // the parcel: hanging with a slow swing, down on the pallet, or carried up its rail to the bench
    const sway = (1 - cur.drop) * (1 - cur.dock) * Math.sin(t * 1.1) * 0.05, hang = 2.15, k1 = Math.min(1, cur.dock * 3), k2 = Math.max(0, Math.min(1, (cur.dock - 0.33) * 1.9)), k3 = Math.max(0, (cur.dock - 0.86) / 0.14); const px = -6 + sway + k2 * 8.6, pz = 2.5 + k2 * 3.3, py = 0.1 + (hang - 0.1) * (1 - cur.drop) + k1 * 1.85 * (1 - k3) + k3 * 0.65;
    parts.parcel.position.set(px, py, pz); parts.parcel.rotation.set(0, 0, sway * 1.4 + cur.tilt * 0.4); const top = 4.1 - k2 * 0.2, len = Math.max(0.05, top - (py + 1.1)); parts.rope.position.set(px - sway * 0.5, py + 1.1 + len / 2, pz); parts.rope.scale.set(1, len, 1); parts.rope.visible = k3 < 1;
    // the carrier's beam tips by how far it is from square; a number says the same
    const off = Math.max(-0.35, Math.min(0.35, (L.weight - 5) * 0.09)); cur.tilt = ease(cur.tilt, L.shoe && L.weight !== 5 ? off : 0, dt, 1.5); parts.beam.rotation.z = cur.dock > 0 || L.weight === 5 ? 0 : off + Math.sin(t * 1.7) * 0.012; for (const g of nums) g.visible = g.userData.n === L.weight;
    for (const n of [1, 3, 4]) { const s = shoes[n], on = L.shoe === n && L.dock === 0; const a = parts.beam.rotation.z, tx = on ? -7.1 - 0.7 * Math.cos(a) + 0.48 * Math.sin(a) * 0 : s.home.x, ty = on ? 1.92 - 0.7 * Math.sin(a) - 0.47 : s.home.y, tz = on ? 4.55 : s.home.z, q = s.g.position, r = 1 - Math.exp(-dt * 9); q.set(q.x + (tx - q.x) * r, q.y + (ty - q.y) * r, q.z + (tz - q.z) * r); }
    parts.lower.rotation.x = -0.55 + cur.lower * 1.1; parts.ret.rotation.x = -0.55 + cur.ret * 1.1; parts.grilleLever.rotation.x = 0.5 + cur.gl * 1.5; parts.stamp.position.y = 0.3 + cur.stamp * 0.56; parts.west.position.y = parts.east.position.y = cur.gates * 2.2; parts.board.rotation.y = cur.board * Math.PI; parts.hatch.rotation.x = -L.hatch * 1.2;
    if (at !== L.veya) { at = L.veya; const p = VEYA[at]; v.root.position.set(p.at[0], 0, p.at[1]); v.root.rotation.y = p.yaw; }
    v.lookAt = L.face ? world.copy(L.face).sub(root.position) : null; const idle: Pose = at === 'line' && !L.talking ? blendPose(clip('idle', t), clip('sweep', t * 0.35), 0.35) : clip(L.talking ? 'talk' : 'idle', t); v.apply(idle, dt, 12, at + (L.talking ? 't' : 'i'));
  } };
}
