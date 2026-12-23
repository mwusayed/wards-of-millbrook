// The Weight of Rain, B02: the one staging space. A room is built when you walk in and taken down when you leave; only one stands
// at a time, far from every other place, so nothing outside can block a step, a shot or a hand inside it (and the reverse).
// Which room it is comes from its name (world.dungeon 'lowglass' and `live.def`), never from coordinates.
import * as THREE from 'three';
import { type World, type Box, type Interactable } from '../world';
import type { LightAnchor } from '../lights';
import { faults, discClear, type RoomDef, type Box2 } from '../../sim/lowglass/rooms';
import { moveFaults } from '../../sim/lowglass/travel';

/** Where the staging space stands. Checked against every collider and dungeon test when the game starts (main.ts). */
export const STAGE = { x: 1000, z: 800 } as const;
export interface RoomView { root: THREE.Group; parts: Record<string, THREE.Object3D>; lights?: { x: number; y: number; z: number; color: number; intensity: number; dist: number; flicker?: number }[]; animate?(t: number, dt: number): void }
export interface LiveRoom extends RoomView { def: RoomDef; generation: number; boxes: Map<Box2, Box>; its: Interactable[]; anchors: LightAnchor[] }
export type Builder = (def: RoomDef) => RoomView;
export type Prepared = { ok: true; def: RoomDef; view: RoomView; solids: Box2[] } | { ok: false; why: string };

export class RoomStage {
  live: LiveRoom | null = null;
  constructor(private world: World) {}
  /** Build and check a room without touching the one you are in. `solids` is the room as it is now (gates open or shut). */
  prepare(def: RoomDef, solids: Box2[], pad: string, build: Builder): Prepared {
    const wrong = [...faults(def, solids), ...moveFaults(def, solids)]; const p = def.pads.find(q => q.id === pad);
    if (!p) wrong.push(`${def.id}: no pad "${pad}"`); else if (!discClear(def, solids, p.at[0], p.at[1], 0.4)) wrong.push(`${def.id}: arrival "${pad}" is blocked`);
    if (wrong.length) return { ok: false, why: [...new Set(wrong)].join('; ') };
    try { return { ok: true, def, solids, view: build(def) }; } catch (e) { return { ok: false, why: `${def.id}: ${String(e)}` }; }
  }
  /** Put a prepared room in the world: its shapes, walls, things to use and lamps, all at once. */
  commit(p: Extract<Prepared, { ok: true }>, generation: number): LiveRoom {
    this.clear();
    const w = this.world, at = (x: number, z: number) => new THREE.Vector3(STAGE.x + x, 0, STAGE.z + z);
    p.view.root.position.set(STAGE.x, 0, STAGE.z); w.scene.add(p.view.root);
    const boxes = new Map<Box2, Box>(); for (const b of [...p.solids, ...walls(p.def)]) boxes.set(b, box(b)); w.colliders.push(...boxes.values());
    const its = [...p.def.doors, ...p.def.sockets].map((d): Interactable => ({ id: d.id, pos: at(...d.at), radius: d.r, label: d.label, anim: 'interact', facing: d.face }));
    // both ends of every line have a windlass: the free way across
    for (const l of p.def.lines ?? []) for (const [k, c] of [['a', l.a], ['b', l.b]] as const) its.push({ id: `lg_line_${l.id}_${k}`, pos: new THREE.Vector3(STAGE.x + c.at[0], c.y, STAGE.z + c.at[1]), radius: 1.2, label: `Wind yourself across: ${l.name} (3 s, free)`, anim: 'interact' });
    w.interactables.push(...its);
    const anchors = (p.view.lights ?? []).map(l => w.lights.add(STAGE.x + l.x, l.y, STAGE.z + l.z, l.color, l.intensity, l.dist, 1.5, { zone: 'lowglass', flicker: l.flicker ?? 0 }));
    return this.live = { ...p.view, def: p.def, generation, boxes, its, anchors };
  }
  /** Add or take away one box of the live room (a gate that opened). */
  setSolid(b: Box2, on: boolean) {
    const l = this.live; if (!l) return; const have = l.boxes.get(b);
    if (on && !have) { const n = box(b); l.boxes.set(b, n); this.world.colliders.push(n); }
    if (!on && have) { l.boxes.delete(b); const i = this.world.colliders.indexOf(have); if (i >= 0) this.world.colliders.splice(i, 1); }
  }
  /** Take the room down: nothing of it may stay behind. */
  clear() {
    const l = this.live; if (!l) return; this.live = null; const w = this.world;
    const gone = new Set<Box>(l.boxes.values()); for (let i = w.colliders.length - 1; i >= 0; i--) if (gone.has(w.colliders[i])) w.colliders.splice(i, 1);
    for (const it of l.its) { const i = w.interactables.indexOf(it); if (i >= 0) w.interactables.splice(i, 1); }
    w.lights.anchors = w.lights.anchors.filter(a => !l.anchors.includes(a));
    w.scene.remove(l.root); l.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g && !g.userData.shared) g.dispose(); });
  }
  /** Room coordinates of a world point, and back. */
  local(p: { x: number; z: number }): [number, number] { return [p.x - STAGE.x, p.z - STAGE.z]; }
  point(x: number, z: number): THREE.Vector3 { return new THREE.Vector3(STAGE.x + x, 0, STAGE.z + z); }
}
const box = (b: Box2): Box => ({ minX: b.minX + STAGE.x, maxX: b.maxX + STAGE.x, minZ: b.minZ + STAGE.z, maxZ: b.maxZ + STAGE.z, h: b.h });

/** The four outer walls, just outside the floor. */
const walls = (d: RoomDef): Box2[] => { const x = d.size[0] / 2, z = d.size[1] / 2, h = Math.max(6, d.height); return [{ minX: -x - 1, maxX: -x, minZ: -z - 1, maxZ: z + 1, h }, { minX: x, maxX: x + 1, minZ: -z - 1, maxZ: z + 1, h }, { minX: -x - 1, maxX: x + 1, minZ: -z - 1, maxZ: -z, h }, { minX: -x - 1, maxX: x + 1, minZ: z, maxZ: z + 1, h }]; };

/** A plain room from its boxes alone: floor, ceiling and solids. The fallback when a room has no builder of its own, and the look
 *  of the test cell. Materials are shared; shapes are the room's own and go with it. */
export function plainView(def: RoomDef, mats: { floor: THREE.Material; wall: THREE.Material; roof: THREE.Material }): RoomView {
  const root = new THREE.Group(); root.name = 'lowglass:' + def.id; const [W, D] = def.size, parts: Record<string, THREE.Object3D> = {};
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; root.add(o); return o; };
  put(new THREE.PlaneGeometry(W, D), mats.floor, 0, 0, 0).rotation.x = -Math.PI / 2; put(new THREE.PlaneGeometry(W, D), mats.roof, 0, def.height, 0).rotation.x = Math.PI / 2;
  for (const b of walls(def)) put(new THREE.BoxGeometry(b.maxX - b.minX, def.height, b.maxZ - b.minZ), mats.wall, (b.minX + b.maxX) / 2, def.height / 2, (b.minZ + b.maxZ) / 2);
  for (const b of def.solids) { const o = put(new THREE.BoxGeometry(b.maxX - b.minX, b.h, b.maxZ - b.minZ), mats.wall, (b.minX + b.maxX) / 2, b.h / 2, (b.minZ + b.maxZ) / 2); if (b.part) parts[b.part] = o; }
  return { root, parts };
}
