// The Weight of Rain, G01: the chapter's few props above ground. A cup on a small wall table at home, a listening post by the
// well, a labelled shelf on the Spire, and the freight arch with its three strikers on the Old Mill's north wall. None of them
// collides, so nobody's way changes, and none is seen before the chapter may begin.
import * as THREE from 'three';
import { Kit, LG } from './kit';
import { makeFork } from './effects';
import { Z0 } from '../../sim/lowglass/map';
export interface Z0Look { show: boolean; cup: boolean; beat: number; fork: boolean; arch: number; pins: number; struck: 0 | 1 | 2 | 3; struckAt: number; next: 0 | 1 | 2 | 3; gauge: number; /** a mark over the cup while its job is there to be taken */ mark: boolean; /** along the table, by how the last evening closed */ cupAt: number }
export const z0Look = (): Z0Look => ({ show: false, cup: true, beat: -1, fork: true, arch: 0, pins: 0, struck: 0, struckAt: -9, next: 0, gauge: 0, mark: false, cupAt: -0.12 });
/** Small, middle, large: the bars left to right as you face them, and the teeth each stands for. */
export const BARS = /* @__PURE__ */ (() => ([{ id: 1, x: Z0.knock_1.at[0], len: 0.34 }, { id: 2, x: Z0.knock_2.at[0], len: 0.52 }, { id: 3, x: Z0.knock_3.at[0], len: 0.72 }] as const))();
/** `lamp` is the lantern over the siding: the mill's north wall never sees the sun. */
export function buildZ0(scene: THREE.Scene, look: Z0Look, lamp: { on: boolean }): { root: THREE.Group; animate(t: number, dt: number): void } {
  const root = new THREE.Group(); root.name = 'lowglass:Z0'; root.visible = false; scene.add(root);
  const add = (k: Kit, x: number, y: number, z: number, ry = 0, to: THREE.Object3D = root) => { const g = k.build(); g.position.set(x, y, z); g.rotation.y = ry; to.add(g); return g; };
  // home: a drop-leaf table on the front wall, a tin cup in its saucer, the slip under it, the window sill beside it
  const [cx] = Z0.cup.at; add(new Kit().box(LG.woodLight, 0, 0.88, 0.02, 0.9, 0.04, 0.36).bar(LG.timber, [-0.35, 0.88, -0.1], [-0.35, 0.55, 0.18], 0.02).bar(LG.timber, [0.35, 0.88, -0.1], [0.35, 0.55, 0.18], 0.02).box(LG.paper, 0.22, 0.92, -0.02, 0.2, 0.006, 0.26).box(LG.ink, 0.22, 0.927, -0.05, 0.13, 0.003, 0.012).box(LG.ink, 0.22, 0.927, 0.0, 0.13, 0.003, 0.012).cyl(LG.linen, -0.12, 0.92, 0, 0.1, 0.08, 0.02, 12), cx, 0, -3.36);
  // pinned over it at eye height: the delivery slip, a heel stamp, and the knock as raised bars, one, three, two
  { const k = new Kit().box(LG.paper, 0, 1.36, 0.19, 0.42, 0.5, 0.012).box(LG.ink, 0, 1.8, 0.182, 0.3, 0.022, 0.006).box(LG.ink, -0.05, 1.75, 0.182, 0.2, 0.014, 0.006).box(LG.stampRed, 0.12, 1.4, 0.182, 0.1, 0.13, 0.006).box(LG.brass, 0, 1.85, 0.175, 0.03, 0.03, 0.02); for (const [i, n] of [1, 3, 2].entries()) for (let j = 0; j < n; j++) k.box(LG.ink, 0.13 - i * 0.12 - j * 0.026, 1.57, 0.18, 0.011, 0.12, 0.012); add(k, cx, 0, -3.36); }
  const cup = add(new Kit().cyl(LG.iron, 0, 0, 0, 0.05, 0.062, 0.1, 12).put(LG.iron, new THREE.TorusGeometry(0.03, 0.007, 4, 10), 0.075, 0.05, 0).cyl(LG.seepage, 0, 0.088, 0, 0.052, 0.052, 0.004, 12), cx - 0.12, 0.94, -3.36);
  add(new Kit().box(LG.timber, 0, 1.12, 0, 0.8, 0.05, 0.16).box(LG.stripe, 0, 1.17, -0.06, 0.7, 0.75, 0.02).box(LG.timber, 0, 1.52, -0.075, 0.03, 0.75, 0.03).box(LG.timber, 0, 1.54, -0.075, 0.74, 0.03, 0.03).box(LG.timber, 0, 1.92, -0.07, 0.8, 0.05, 0.06), Z0.sill.at[0], 0, -3.22, Math.PI);
  // the well: a thin post with the spare rope, a brass ear against it
  const px = Z0.rope.at[0] + 0.62, pz = Z0.rope.at[1]; add(new Kit().box(LG.timber, 0, 0, 0, 0.09, 1.55, 0.09).put(LG.rope, new THREE.TorusGeometry(0.13, 0.025, 5, 14), -0.07, 1.12, 0, [0, Math.PI / 2, 0]).put(LG.brass, new THREE.CylinderGeometry(0.09, 0.03, 0.16, 10, 1, true), -0.12, 1.42, 0, [0, 0, Math.PI / 2]).bar(LG.rope, [-0.02, 1.1, 0.02], [0.5, 2.95, 1.1], 0.012), px, 0, pz);
  // the Spire's south wall: a labelled shelf, three scratched diagrams, the fork
  const [sx] = Z0.shelf.at, sk = new Kit().box(LG.woodLight, 0, 1.2, 0.12, 0.9, 0.05, 0.24).bar(LG.iron, [-0.36, 1.2, 0.2], [-0.36, 0.95, 0.01], 0.014).bar(LG.iron, [0.36, 1.2, 0.2], [0.36, 0.95, 0.01], 0.014).box(LG.paper, 0, 0.98, 0.02, 0.5, 0.16, 0.01).box(LG.ink, 0, 1.06, 0.03, 0.36, 0.02, 0.004).box(LG.ink, 0, 1.02, 0.03, 0.28, 0.015, 0.004); for (const [i, n] of [1, 3, 2].entries()) { sk.box(LG.slate, -0.32 + i * 0.32, 1.46, 0.02, 0.26, 0.3, 0.02); for (let k = 0; k < n; k++) sk.box(LG.stripe, -0.32 + i * 0.32 - (n - 1) * 0.035 + k * 0.07, 1.52, 0.035, 0.022, 0.18, 0.006); } add(sk, sx, 0, 25.02);
  const fork = makeFork(); fork.position.set(sx + 0.05, 1.28, 25.16); fork.rotation.set(0, 0, 1.35); root.add(fork);
  // the siding: a stone arch with timber leaves on the mill's north wall, a pin rail over it, three hanging bars beside it
  const [ax] = Z0.arch.at, zw = 60.84, a = new Kit(); for (const s of [-1.4, 1.4]) a.box(LG.chalkShade, s, 0, -0.18, 0.45, 2.9, 0.42); for (let i = 0; i < 7; i++) { const t = Math.PI * (i + 0.5) / 7; a.box(i === 3 ? LG.stripe : LG.chalkShade, Math.cos(t) * 1.42, 2.62 + Math.sin(t) * 0.62, -0.18, 0.5, 0.42, 0.42); } a.box(LG.dark, 0, 0, -0.02, 2.5, 3.1, 0.06).box(LG.wood, 0, 3.45, -0.2, 1.7, 0.34, 0.08); for (let i = 0; i < 4; i++) a.box(LG.stripe, -0.54 + i * 0.36, 3.55, -0.25, 0.2, 0.13, 0.01); a.box(LG.floorDark, 0, 0, -0.9, 2.9, 0.03, 1.6).box(LG.iron, -0.5, 0.02, -0.9, 0.07, 0.04, 1.7).box(LG.iron, 0.5, 0.02, -0.9, 0.07, 0.04, 1.7); add(a, ax, 0, zw);
  add(new Kit().bar(LG.iron, [0, 2.9, 0], [0, 2.9, -1.1], 0.03).bar(LG.iron, [0, 2.9, -1.1], [0, 2.7, -1.1], 0.015).box(LG.iron, 0, 2.62, -1.1, 0.22, 0.05, 0.22).box(LG.glow, 0, 2.4, -1.1, 0.14, 0.22, 0.14).box(LG.iron, 0, 2.35, -1.1, 0.22, 0.05, 0.22), -44.05, 0, zw);
  const leaves: THREE.Group[] = []; for (const s of [-1, 1]) { const d = new Kit(); for (let i = 0; i < 4; i++) d.box(LG.timber, s * (0.15 + i * 0.29), 0, 0, 0.27, 2.55, 0.07); d.box(LG.iron, s * 0.6, 0.5, -0.05, 1.1, 0.09, 0.03).box(LG.iron, s * 0.6, 1.9, -0.05, 1.1, 0.09, 0.03); leaves.push(add(d, ax, 0, zw - 0.13)); } const latch = add(new Kit().box(LG.brass, 0, 0, 0, 0.6, 0.1, 0.06).box(LG.brass, 0, -0.16, -0.02, 0.1, 0.2, 0.05), ax, 1.25, zw - 0.24);
  const r = new Kit(); r.box(LG.timber, -42.6, 2.1, zw - 0.14, 2.9, 0.12, 0.14); for (const x of [-44.0, -41.2]) r.box(LG.timber, x, 0, zw - 0.12, 0.12, 2.15, 0.12); for (const b of BARS) { r.box(LG.slate, b.x, 0.55, zw - 0.05, 0.5, 0.42, 0.05); for (let i = 0; i < b.id; i++) r.box(LG.stripe, b.x - (b.id - 1) * 0.06 + i * 0.12, 0.72, zw - 0.09, 0.05, 0.16, 0.02).box(LG.dark, b.x - (b.id - 1) * 0.06 + i * 0.12, 0.62, zw - 0.085, 0.045, 0.045, 0.02); } add(r, 0, 0, 0);
  const bars = BARS.map(b => { const g = new THREE.Group(), k = new Kit().box(LG.brass, 0, -b.len - 0.18, 0, 0.1 + b.id * 0.02, b.len, 0.05).bar(LG.rope, [0, 0, 0], [0, -0.2, 0], 0.012).build(); g.add(k); g.position.set(b.x, 2.1, zw - 0.2); root.add(g); return g; });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 4), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); halo.visible = false; root.add(halo);
  const pins = [0, 1, 2].map(i => add(new Kit().box(LG.brass, 0, 0, 0, 0.09, 0.26, 0.07).box(LG.stripe, 0, 0.26, 0, 0.13, 0.05, 0.1), -43.0 + i * 0.4, 2.22, zw - 0.14));
  const over = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), LG.glow); over.scale.y = 1.4; over.visible = false; root.add(over);
  let arch = 0; const up = [0, 0, 0];
  return { root, animate(t, dt) {
    root.visible = lamp.on = look.show; if (!look.show) return; const step = (a: number, b: number, r: number) => { const d = b - a; return Math.abs(d) <= dt * r ? b : a + Math.sign(d) * dt * r; };
    // the cup knocks one, three, two, rests, and starts again, unless someone is counting it out (look.beat)
    const T = (t % 5.2), taps = [0, 0.9, 1.15, 1.4, 2.3, 2.55]; let hop = 0; for (const at of taps) { const u = (T - at) / 0.16; if (u > 0 && u < 1) hop = Math.sin(u * Math.PI); } cup.visible = look.cup; cup.position.x = cx + look.cupAt; over.visible = look.mark; over.position.set(cx, 2.12 + Math.sin(t * 2) * 0.04, -3.45); over.rotation.y = t * 1.2; cup.position.y = 0.94 + hop * 0.022; cup.rotation.z = hop * 0.09;
    fork.visible = look.fork; arch = step(arch, look.arch, 0.8); leaves[0].position.x = ax - arch * 1.12; leaves[1].position.x = ax + arch * 1.12; latch.position.y = 1.25 + Math.min(1, arch * 4) * 0.35; latch.visible = arch < 0.5;
    BARS.forEach((b, i) => { const u = t - look.struckAt; bars[i].rotation.x = look.struck === b.id && u < 1.2 ? Math.sin(u * 16) * 0.28 * Math.exp(-u * 3) : 0; }); pins.forEach((p, i) => { up[i] = step(up[i], look.pins > i ? 1 : 0, 6); p.position.y = 2.2 + up[i] * 0.2; });
    halo.visible = look.next > 0; if (look.next) { const b = BARS.find(q => q.id === look.next)!; halo.position.set(b.x, 1.55, zw - 0.32); halo.rotation.z = t * 0.8; }
  } };
}
