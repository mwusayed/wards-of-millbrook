// The Weight of Rain, G01: the shapes kit (KIT01, KIT03, KIT08 as our own geometry). Everything still is gathered per material and
// merged into one mesh when a room is built, so a room of a few hundred blocks draws in about a dozen calls. Moving pieces are
// their own small groups. Materials are shared by every room and never thrown away; shapes belong to the room and go with it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, MAT } from '../world';
export const LG = /* @__PURE__ */ (() => ({
  chalk: M(0xded8c8), chalkShade: M(0xc6bfad), floor: M(0xb7b0a0), floorDark: M(0x9b9486), wet: M(0x6f7672, { roughness: 0.35 }), slate: M(0x4d565e), stripe: M(0xf6f2e6), joint: M(0x8b8475),
  red: M(0xa8321f), seed: M(0x5d7a4a), brass: MAT.brass, iron: MAT.iron, timber: MAT.timber, wood: MAT.wood, woodLight: MAT.woodLight, linen: MAT.linen, paper: MAT.paper, cloth: M(0x6b4a3a), blanket: M(0x44606e),
  glow: MAT.glow, dark: M(0x1c1b1a), rope: M(0xb59a68), ink: M(0x26221d), stampRed: M(0xb5402a), seepage: M(0x4f5f63, { roughness: 0.15, metalness: 0.1 }),
} as const))();
export class Kit {
  private by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  /** A geometry of the material, with its centre at (x, y, z). */
  put(m: THREE.Material, g: THREE.BufferGeometry, x: number, y: number, z: number, r?: [number, number, number]) {
    const e = new THREE.Matrix4(); if (r) e.makeRotationFromEuler(new THREE.Euler(...r)); e.setPosition(x, y, z); const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    n.applyMatrix4(e); (this.by.get(m) ?? this.by.set(m, []).get(m)!).push(n); return this;
  }
  /** A block standing on height `y0`. */
  box(m: THREE.Material, x: number, y0: number, z: number, w: number, h: number, d: number, ry = 0) { return this.put(m, new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z, ry ? [0, ry, 0] : undefined); }
  cyl(m: THREE.Material, x: number, y0: number, z: number, r0: number, r1: number, h: number, n = 8) { return this.put(m, new THREE.CylinderGeometry(r1, r0, h, n), x, y0 + h / 2, z); }
  /** A round bar between two points. */
  bar(m: THREE.Material, a: [number, number, number], b: [number, number, number], r: number, n = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q); return this.put(m, new THREE.CylinderGeometry(r, r, d.length(), n), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, [e.x, e.y, e.z]); }
  /** Raised numerals of short strokes, readable without colour: a seven-stroke figure `s` metres tall, facing +Z. */
  digit(m: THREE.Material, n: number, x: number, y: number, z: number, s = 0.2, depth = 0.02) {
    const w = s * 0.55, t = s * 0.14, on = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'][n], H = (yy: number) => this.put(m, new THREE.BoxGeometry(w, t, depth), x, y + yy, z), V = (xx: number, yy: number) => this.put(m, new THREE.BoxGeometry(t, s / 2, depth), x + xx, y + yy, z);
    if (on.includes('a')) H(s / 2); if (on.includes('g')) H(0); if (on.includes('d')) H(-s / 2); if (on.includes('b')) V(w / 2, s / 4); if (on.includes('c')) V(w / 2, -s / 4); if (on.includes('f')) V(-w / 2, s / 4); if (on.includes('e')) V(-w / 2, -s / 4); return this;
  }
  build(name = '', shadow = true): THREE.Group {
    const g = new THREE.Group(); g.name = name;
    for (const [m, l] of this.by) { const geo = mergeGeometries(l, false)!; l.forEach(x => x.dispose()); const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); }
    this.by.clear(); return g;
  }
}
