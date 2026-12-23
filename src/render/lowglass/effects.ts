// The Weight of Rain, D01: what the fork's work looks like. Shapes only, on the simulation's clock; nothing here decides anything.
// Everything is in shape and brightness as well as colour, and stays visible at the lowest effects setting.
import * as THREE from 'three';
const BRASS = 0xffd27a;
const mat = (c: number, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, ...o });
export function makeFork(): THREE.Group {
  const g = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.75, roughness: 0.3, flatShading: true }), dark = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.85, flatShading: true });
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  put(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 7), dark, 0, 0.02); put(new THREE.CylinderGeometry(0.011, 0.014, 0.1, 6), brass, 0, 0.14); put(new THREE.BoxGeometry(0.1, 0.022, 0.024), brass, 0, 0.19);
  put(new THREE.BoxGeometry(0.02, 0.24, 0.022), brass, -0.04, 0.31); put(new THREE.BoxGeometry(0.02, 0.24, 0.022), brass, 0.04, 0.31); put(new THREE.TorusGeometry(0.02, 0.006, 4, 8), brass, 0, -0.075);
  const tip = new THREE.Object3D(); tip.name = 'tip'; tip.position.y = 0.43; g.add(tip); return g;
}
export class ForkFx {
  private rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []; private ringT = -1; private ringAt = new THREE.Vector3(); private ringDir = new THREE.Vector3(); private range = 12;
  private marks: { m: THREE.Group; ring: THREE.MeshBasicMaterial; until: number }[] = [];
  private rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 5), mat(0xffb84a)); private ropeUntil = -1; private a = new THREE.Vector3(); private b = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    // three broken rings: four arcs each, so they read as "broken" without colour
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 6, 1, k * Math.PI / 2 + 0.2, Math.PI / 2 - 0.4), mat(BRASS)); m.visible = false; scene.add(m); this.rings.push(m); }
    const g = new THREE.RingGeometry(0.15, 0.2, 4), dot = new THREE.CircleGeometry(0.05, 6);
    for (let i = 0; i < 8; i++) { const r = mat(BRASS, { depthTest: false }), m = new THREE.Group(); m.add(new THREE.Mesh(g, r), new THREE.Mesh(dot, r)); m.visible = false; m.renderOrder = 8; scene.add(m); this.marks.push({ m, ring: r, until: -1 }); }
    this.rope.visible = false; scene.add(this.rope);
  }
  sound(at: THREE.Vector3, dir: THREE.Vector3, now: number, range: number) { this.ringT = now; this.ringAt.copy(at); this.ringDir.copy(dir).normalize(); this.range = range; }
  reveal(points: THREE.Vector3[], until: number) { points.slice(0, this.marks.length).forEach((p, i) => { const k = this.marks[i]; k.m.position.copy(p); k.until = until; }); for (const k of this.marks.slice(points.length)) k.until = -1; }
  taut(from: THREE.Vector3, to: THREE.Vector3, until: number) { this.a.copy(from); this.b.copy(to); this.ropeUntil = until; }
  /** The line follows the hand while it carries you. */
  hold(from: THREE.Vector3) { if (this.ropeUntil > 0) this.a.copy(from); }
  clear() { this.ringT = -1; this.ropeUntil = -1; for (const k of this.marks) k.until = -1; }
  update(now: number, view: THREE.Quaternion) {
    for (let i = 0; i < this.rings.length; i++) { const m = this.rings[i], t = this.ringT < 0 ? 2 : (now - this.ringT - Math.floor(i / 4) * 0.13) / 0.55; m.visible = t > 0 && t < 1; if (!m.visible) continue; const d = 0.5 + t * Math.min(6, this.range * 0.5); m.position.copy(this.ringAt).addScaledVector(this.ringDir, d); m.lookAt(this.ringAt); m.scale.setScalar(0.15 + d * 0.3); m.material.opacity = 0.75 * (1 - t); }
    for (const k of this.marks) { const left = k.until - now; k.m.visible = left > 0; if (k.m.visible) { k.m.quaternion.copy(view); k.ring.opacity = Math.min(1, left / 0.6) * (0.75 + 0.25 * Math.sin(now * 5)); } }
    this.rope.visible = this.ropeUntil > now; if (this.rope.visible) { const l = this.a.distanceTo(this.b); this.rope.position.copy(this.a).lerp(this.b, 0.5); this.rope.scale.set(1, l, 1); this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.b.clone().sub(this.a).normalize()); this.rope.material.opacity = 0.9; }
  }
}
