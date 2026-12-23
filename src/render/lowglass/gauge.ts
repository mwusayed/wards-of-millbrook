// The Weight of Rain, F01: the Gauge Hound (EN01), a brass survey shoe on four spring legs, built from our own shapes. What it is
// about to do is in its outline: a flag plate folds up when it notices you, the whole shoe sinks before a leap, and it collapses
// flat when it is done. Poses come from the rules' own ticks (AN13, AN14, AN18).
import * as THREE from 'three';
import { Kit, LG } from './kit';
import type { Threat } from '../../sim/lowglass/profiles';
const spring = (h: number, r: number) => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 7; pts.push(new THREE.Vector3(Math.cos(a) * r, -h * i / 24, Math.sin(a) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.012, 4); };
export class GaugeModel {
  readonly root = new THREE.Group(); private body = new THREE.Group(); private plate: THREE.Group; private needle: THREE.Group; private legs: { hip: THREE.Group; coil: THREE.Mesh; foot: THREE.Group }[] = []; private lane: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private glint: THREE.MeshBasicMaterial;
  private ph = 0; private up = 0; private low = 0; private flat = 0;
  constructor() {
    this.root.add(this.body); this.body.position.y = 0.55; const k = new Kit();
    // the shoe: a heavy sole, two cheeks, a rounded heel, a number plate and a dial on the top
    k.box(LG.brass, 0, -0.1, 0, 0.34, 0.16, 0.86).box(LG.brass, -0.15, 0.06, 0.04, 0.05, 0.16, 0.66).box(LG.brass, 0.15, 0.06, 0.04, 0.05, 0.16, 0.66).put(LG.brass, new THREE.CylinderGeometry(0.17, 0.17, 0.14, 10), 0, -0.03, 0.42).box(LG.iron, 0, -0.14, -0.05, 0.38, 0.05, 0.6).put(LG.brass, new THREE.CylinderGeometry(0.1, 0.17, 0.3, 6), 0, -0.02, -0.54, [Math.PI / 2, 0, 0]).put(LG.linen, new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), 0, 0.1, 0.12).box(LG.iron, 0, 0.07, -0.12, 0.2, 0.08, 0.16); this.body.add(k.build());
    this.needle = new Kit().box(LG.stampRed, 0, 0, -0.04, 0.015, 0.012, 0.09).build(); this.needle.position.set(0, 0.13, 0.12); this.body.add(this.needle);
    this.plate = new Kit().box(LG.red, 0, 0, 0, 0.36, 0.3, 0.025).box(LG.stripe, 0, 0.06, -0.018, 0.05, 0.18, 0.01).box(LG.stripe, 0, 0.0, -0.018, 0.05, 0.035, 0.01).build(); this.plate.position.set(0, 0.12, -0.24); this.body.add(this.plate);
    this.glint = new THREE.MeshBasicMaterial({ color: 0xffd27a }); for (const x of [-0.07, 0.07]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 4), this.glint); e.position.set(x, 0.05, -0.62); this.body.add(e); }
    for (const [x, z] of [[-0.24, -0.3], [0.24, -0.3], [-0.24, 0.32], [0.24, 0.32]]) { const hip = new THREE.Group(); hip.position.set(x, -0.04, z); this.body.add(hip); const coil = new THREE.Mesh(spring(0.4, 0.045), LG.iron); coil.castShadow = true; hip.add(coil); const foot = new Kit().box(LG.iron, 0, -0.03, -0.03, 0.09, 0.05, 0.16).build(); foot.position.y = -0.42; hip.add(foot); this.legs.push({ hip, coil, foot }); }
    // where it will land: a striped lane on the floor in front of it, drawn only while it crouches
    const bars: THREE.BufferGeometry[] = []; for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(0.62 - i * 0.05, 0.22); g.rotateX(-Math.PI / 2); g.translate(0, 0.02, -0.75 - i * 0.45); bars.push(g); } const pos: number[] = []; for (const g of bars) { const n = g.toNonIndexed(); pos.push(...(n.attributes.position.array as Float32Array)); n.dispose(); g.dispose(); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.computeVertexNormals(); this.lane = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); this.lane.visible = false; this.root.add(this.lane);
  }
  /** The caller places the root (it is drawn between ticks). `speed`: metres a second over the ground, for the scuttle. */
  animate(h: Pick<Threat, 'yaw' | 'mode' | 't'>, speed: number, now: number, dt: number) {
    const e = (a: number, b: number, r: number) => a + (b - a) * (1 - Math.exp(-dt * r)); this.root.rotation.y = h.yaw; this.ph += dt * Math.max(0, speed) * 7;
    const m = h.mode, warn = m === 'alert' || m === 'chase' || m === 'windup' || m === 'strike'; this.up = e(this.up, warn ? 1 : m === 'investigate' || m === 'search' ? 0.45 : 0, 14); this.low = e(this.low, m === 'windup' ? 1 : 0, 16); this.flat = e(this.flat, m === 'down' ? 1 : 0, 9);
    const air = m === 'strike' ? Math.sin(Math.min(1, h.t / 3) * Math.PI) * 0.3 : 0, jolt = m === 'hit' ? Math.sin(Math.min(1, h.t / 12) * Math.PI) : 0, work = m === 'work' && speed < 0.2 ? Math.max(0, Math.sin(now * 4)) * 0.05 : 0, bob = Math.abs(Math.sin(this.ph)) * Math.min(1, speed / 3) * 0.05;
    const y = 0.55 - this.low * 0.2 - this.flat * 0.44 + air + bob - work; this.body.position.set(0, y, m === 'windup' ? 0.12 * this.low : 0); this.body.rotation.set(this.low * -0.16 + jolt * 0.35 + (m === 'strike' ? -0.2 : 0) + work * 1.5, 0, this.flat * 0.32 + Math.sin(this.ph) * 0.03);
    this.plate.rotation.x = -1.45 * (1 - this.up); this.plate.position.y = 0.12 + this.up * 0.03; this.needle.rotation.y = Math.sin(now * (warn ? 14 : 2)) * (warn ? 0.5 : 0.9); this.glint.color.setHex(m === 'down' ? 0x3a3020 : warn ? 0xffe9a8 : 0xc98a3a);
    this.legs.forEach((l, i) => { const s = Math.sin(this.ph + [0, Math.PI, Math.PI, 0][i]), len = Math.max(0.12, (y - 0.04 - (air ? 0.1 : 0)) / 0.51); l.hip.rotation.x = s * 0.55 * Math.min(1, speed / 3) + (m === 'strike' ? (i < 2 ? -0.7 : 0.7) : 0); l.hip.rotation.z = this.flat * (i % 2 ? 1.1 : -1.1); l.coil.scale.set(1, len, 1); l.foot.position.y = -0.42 * len; });
    this.lane.visible = m === 'windup'; this.lane.material.opacity = m === 'windup' ? 0.25 + 0.55 * Math.min(1, h.t / 14) : 0;
  }
  dispose() { this.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) g.dispose(); }); }
}
