// Stage B pilot home (P09): Bram's bakery built from bakery.ts. It replaces the closed decorative shell with the same
// footprint, roof name and lit window, opens a doorway where the closed door used to be drawn, and furnishes the room.
// The privy door closes (and blocks) only while someone is inside.
import * as THREE from 'three';
import { MAT, M, type World, type Box } from './world';
import { makeLoaf } from './rig';
import { BAKERY } from './bakery';

export interface PrivyDoor { leaf: THREE.Object3D; box: Box; closed: boolean; setClosed(closed: boolean): void }
export interface BakeryRefs { privyDoor: PrivyDoor; dynamic: THREE.Object3D[] }

export function buildBakery(w: World): BakeryRefs {
  // materials are made here, not at module level: world.ts imports this module, so MAT and M are only ready inside calls
  const BRICK = M(0x9a5b3c), BLANKET = M(0x6d5a3a);
  const B = BAKERY, s = B.shell, cx = (s.minX + s.maxX) / 2, cz = (s.minZ + s.maxZ) / 2;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(s.maxX - s.minX, 0.1, s.maxZ - s.minZ), MAT.wood); floor.position.set(cx, 0.05, cz); floor.receiveShadow = true; w.scene.add(floor);
  const door = B.door;
  w.shell(s.minX, s.maxX, s.minZ, s.maxZ, s.h, [['w', door.at, door.width]], MAT.plaster);
  w.roof(s.minX, s.maxX, s.minZ, s.maxZ, s.h, MAT.thatch, "Bram's bakery");
  w.window(s.minX, cz + 2, 1.7, Math.PI / 2, true);                 // the lit window the closed shell had
  // the street door stands open, folded back against the inside of the west wall
  const street = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 1.15), MAT.timber); street.position.set(s.minX + 0.2, 1.05, door.at + door.width / 2 + 0.6); w.add(street);

  const f = Object.fromEntries(B.furniture.map(b => [b.id, b]));
  const box = (id: string, mat: THREE.Material) => { const b = f[id]; w.block((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, b.maxX - b.minX, b.maxZ - b.minZ, b.h, mat, 0, b.collide); return b; };
  // oven with a glowing mouth on its south face
  const ov = box('oven', BRICK);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 6), MAT.fire.clone()); fire.position.set((ov.minX + ov.maxX) / 2, 0.45, ov.maxZ - 0.15); w.scene.add(fire); w.fires.push(fire);
  w.lights.add((ov.minX + ov.maxX) / 2, 0.9, ov.maxZ + 0.4, 0xff9a4a, 1.6, 6, 1.5, { flicker: 0.1, when: 'night' });
  const dt = box('dough_table', MAT.woodLight);
  const dough = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), MAT.linen); dough.scale.set(1.3, 0.5, 1); dough.position.set((dt.minX + dt.maxX) / 2, dt.h + 0.05, (dt.minZ + dt.maxZ) / 2); w.add(dough);
  // bed: frame, mattress, blanket over the foot half, pillow at the north end (as the player's bed in world.ts home())
  const bd = box('bed', MAT.timber), bx = (bd.minX + bd.maxX) / 2, bw = bd.maxX - bd.minX, bl = bd.maxZ - bd.minZ;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.1, 0.18, bl - 0.2), MAT.linen); mattress.position.set(bx, 0.54, (bd.minZ + bd.maxZ) / 2); w.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.08, 0.06, bl * 0.55), BLANKET); blanket.position.set(bx, 0.65, bd.maxZ - bl * 0.3); w.add(blanket);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.65, 0.12, 0.38), MAT.linen); pillow.position.set(bx, 0.68, bd.minZ + 0.35); w.add(pillow);
  box('chest', MAT.timber);
  const bs = box('basin', MAT.wood);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.1, 10), MAT.stone); bowl.position.set((bs.minX + bs.maxX) / 2, bs.h + 0.05, (bs.minZ + bs.maxZ) / 2); w.add(bowl);
  const tb = box('table', MAT.woodLight);
  const loaf = makeLoaf(); loaf.position.set((tb.minX + tb.maxX) / 2, tb.h + 0.06, (tb.minZ + tb.maxZ) / 2); w.add(loaf);
  box('stool', MAT.wood);
  for (const id of ['privy_wall_n_a', 'privy_wall_n_b', 'privy_wall_w']) box(id, MAT.plaster);
  box('privy_seat', MAT.wood);
  // a shelf of loaves on the north wall (decoration)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.3), MAT.timber); shelf.position.set(17.3, 1.5, s.minZ + 0.32); w.add(shelf);
  for (let i = 0; i < 3; i++) { const l = makeLoaf(); l.position.set(16.85 + i * 0.45, 1.6, s.minZ + 0.32); w.add(l); }
  w.lights.add(16.2, 2.4, cz, 0xffc58a, 1.1, 7, 1.5, { when: 'night' });

  // the privy door: hinged at its west post, shut across the opening only while the privy is in use
  const pd = B.privyDoor as { x0: number; x1: number; z: number }, width = pd.x1 - pd.x0;
  const hinge = new THREE.Group(); hinge.position.set(pd.x0, 0, pd.z); w.scene.add(hinge);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 2.0, 0.05), MAT.timber); leaf.position.set(width / 2, 1.0, 0); leaf.castShadow = true; hinge.add(leaf);
  const doorBox: Box = { minX: pd.x0, maxX: pd.x1, minZ: pd.z - 0.05, maxZ: pd.z + 0.05, h: 0 };
  w.colliders.push(doorBox);
  const privyDoor: PrivyDoor = {
    leaf: hinge, box: doorBox, closed: false,
    setClosed(c: boolean) { this.closed = c; hinge.rotation.y = c ? 0 : Math.PI / 2; doorBox.h = c ? 2.0 : 0; },
  };
  privyDoor.setClosed(false);   // open (swung into the room) until someone goes in
  return { privyDoor, dynamic: [hinge] };
}
