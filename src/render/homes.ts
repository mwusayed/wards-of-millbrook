// Stage B pilot home (P09): Bram's bakery built from bakery.ts. It replaces the closed decorative shell with the same
// footprint, roof name and lit window, opens a doorway where the closed door used to be drawn, and furnishes the room.
// The privy door closes (and blocks) only while someone is inside.
import * as THREE from 'three';
import { MAT, M, type World, type Box } from './world';
import { makeLoaf } from './rig';
import { BAKERY } from './bakery';
import { homeWalls, isAlongX, privyWidth, type HomeLayout, type HomeBox, type PrivyLine, type Side } from './homekit';

export interface PrivyDoor { leaf: THREE.Object3D; box: Box; closed: boolean; setClosed(closed: boolean): void }
/** covers: for each bed (by its furniture id), the blanket drawn up over a sleeper, shown only while someone lies in it. */
export interface BakeryRefs { privyDoor: PrivyDoor; dynamic: THREE.Object3D[]; covers: Record<string, THREE.Object3D> }

/** Stage B (P11): the blanket over a sleeper, from the foot of the bed to the shoulders, high enough to hide the body
 *  and the robe; hidden until a resident lies down (the driver shows it). The head end is away from the sleep spot's
 *  offset from the bed centre (the spot lies toward the foot). */
function bedCover(w: World, bed: { minX: number; maxX: number; minZ: number; maxZ: number }, spot: { x: number; z: number }, mat: THREE.Material): THREE.Object3D {
  const alongX = bed.maxX - bed.minX > bed.maxZ - bed.minZ, cx = (bed.minX + bed.maxX) / 2, cz = (bed.minZ + bed.maxZ) / 2;
  const len = alongX ? bed.maxX - bed.minX : bed.maxZ - bed.minZ, wid = alongX ? bed.maxZ - bed.minZ : bed.maxX - bed.minX;
  const foot = alongX ? Math.sign(spot.x - cx) || 1 : Math.sign(spot.z - cz) || 1, cl = len - 0.55, mid = foot * (len / 2 - cl / 2);
  const g = new THREE.Group();
  const top = new THREE.Mesh(alongX ? new THREE.BoxGeometry(cl, 0.22, wid - 0.02) : new THREE.BoxGeometry(wid - 0.02, 0.22, cl), mat);
  top.position.set(alongX ? cx + mid : cx, 0.77, alongX ? cz : cz + mid); top.castShadow = true; g.add(top);
  const fold = new THREE.Mesh(alongX ? new THREE.BoxGeometry(0.12, 0.05, wid - 0.06) : new THREE.BoxGeometry(wid - 0.06, 0.05, 0.12), MAT.linen);   // the turned-down sheet at the shoulders
  fold.position.set(alongX ? cx + mid - foot * cl / 2 : cx, 0.88, alongX ? cz : cz + mid - foot * cl / 2); g.add(fold);
  g.visible = false; w.scene.add(g);
  return g;
}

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
  const covers = { bed: bedCover(w, B.furniture.find(f => f.id === 'bed')!, B.spots['hh_bakery.bed.bram'], BLANKET) };
  return { privyDoor, dynamic: [hinge, ...Object.values(covers)], covers };
}

// ---------------------------------------------------------------- P10: every other approved home, from the home kit
export type HomeRefs = BakeryRefs;

/** Build a home from its kit layout: floor, walls with the doorway (an annex builds only its own three walls; its
 *  doorway is cut in the parent's wall by the caller), roof, window, furniture, a shelf over each bed head, a hearth,
 *  night lights and the hinged privy door. Colliders are the layout's, so navigation and the layout tests agree. */
export function buildHome(w: World, L: HomeLayout, roofMat: THREE.Material): HomeRefs {
  const BLANKET = M(0x6d5a3a), s = L.shell, cx = (s.minX + s.maxX) / 2, cz = (s.minZ + s.maxZ) / 2, d = L.door;
  // P21: a kept house (east.ts built it, walls, doorway, roof and floor) is only furnished
  if (L.kind !== 'kept') {
  const floor = new THREE.Mesh(new THREE.BoxGeometry(s.maxX - s.minX, 0.1, s.maxZ - s.minZ), MAT.wood); floor.position.set(cx, 0.05, cz); floor.receiveShadow = true; w.scene.add(floor);
  if (L.kind === 'annex') for (const b of homeWalls(L)) w.block((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, b.maxX - b.minX, b.maxZ - b.minZ, b.h, MAT.plaster);
  else w.shell(s.minX, s.maxX, s.minZ, s.maxZ, s.h, [[d.side, d.at, d.width]], MAT.plaster);
  w.roof(s.minX, s.maxX, s.minZ, s.maxZ, s.h, roofMat, L.name);
  // a lit window in the wall facing the doorway
  const back: Side = d.side === 'n' ? 's' : d.side === 's' ? 'n' : d.side === 'e' ? 'w' : 'e';
  if (L.walls.includes(back)) w.window(back === 'e' ? s.maxX : back === 'w' ? s.minX : cx, back === 's' ? s.maxZ : back === 'n' ? s.minZ : cz, 1.7, back === 'e' || back === 'w' ? Math.PI / 2 : 0, true);
  // the street door stands open, folded back against the inside of its wall
  if (L.kind !== 'annex') {
    const along = d.side === 'n' || d.side === 's', inward = d.side === 'n' || d.side === 'w' ? 1 : -1, wallAt = d.side === 'n' ? s.minZ : d.side === 's' ? s.maxZ : d.side === 'w' ? s.minX : s.maxX;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(along ? 1.15 : 0.06, 2.1, along ? 0.06 : 1.15), MAT.timber);
    if (along) leaf.position.set(d.at + d.width / 2 + 0.6, 1.05, wallAt + inward * 0.2); else leaf.position.set(wallAt + inward * 0.2, 1.05, d.at + d.width / 2 + 0.6);
    w.add(leaf);
  }
  }
  const box = (b: HomeBox, mat: THREE.Material) => w.block((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, b.maxX - b.minX, b.maxZ - b.minZ, b.h, mat, 0, b.collide);
  const covers: Record<string, THREE.Object3D> = {};
  for (const f of L.furniture) {
    const fx = (f.minX + f.maxX) / 2, fz = (f.minZ + f.maxZ) / 2;
    if (f.id.startsWith('bed.')) {
      box(f, MAT.timber);
      covers[f.id] = bedCover(w, f, Object.values(L.spots).find(p => p.on === f.id)!, BLANKET);
      const sp = Object.values(L.spots).find(p => p.on === f.id)!, alongX = f.maxX - f.minX > f.maxZ - f.minZ;
      const len = alongX ? f.maxX - f.minX : f.maxZ - f.minZ, wid = alongX ? f.maxZ - f.minZ : f.maxX - f.minX;
      const foot = alongX ? Math.sign(sp.x - fx) : Math.sign(sp.z - fz);             // the sleep spot lies toward the foot
      const put = (m: THREE.Mesh, along: number, y: number) => { m.position.set(alongX ? fx + along : fx, y, alongX ? fz : fz + along); w.add(m); };
      put(new THREE.Mesh(alongX ? new THREE.BoxGeometry(len - 0.2, 0.18, wid - 0.1) : new THREE.BoxGeometry(wid - 0.1, 0.18, len - 0.2), MAT.linen), 0, 0.54);
      put(new THREE.Mesh(alongX ? new THREE.BoxGeometry(len * 0.55, 0.06, wid - 0.08) : new THREE.BoxGeometry(wid - 0.08, 0.06, len * 0.55), BLANKET), foot * len * 0.2, 0.65);
      put(new THREE.Mesh(alongX ? new THREE.BoxGeometry(0.38, 0.12, wid * 0.65) : new THREE.BoxGeometry(wid * 0.65, 0.12, 0.38), MAT.linen), -foot * (len / 2 - 0.35), 0.68);
      // a shelf on the wall over the bed head (decoration)
      const shelf = new THREE.Mesh(alongX ? new THREE.BoxGeometry(0.3, 0.06, 1.0) : new THREE.BoxGeometry(1.0, 0.06, 0.3), MAT.timber);
      put(shelf, -foot * (len / 2 - 0.05), 1.6);
    } else if (f.id === 'table') {
      box(f, MAT.woodLight);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.08, 10), MAT.wood); bowl.position.set(fx, f.h + 0.04, fz); w.add(bowl);
      const loaf = makeLoaf(); loaf.position.set(fx + 0.25, f.h + 0.06, fz); w.add(loaf);
    } else if (f.id === 'basin') {
      box(f, MAT.wood);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.1, 10), MAT.stone); bowl.position.set(fx, f.h + 0.05, fz); w.add(bowl);
    } else if (f.id === 'hearth') {
      box(f, MAT.stoneDark);
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 6), MAT.fire.clone()); fire.position.set(fx, f.h + 0.14, fz); w.scene.add(fire); w.fires.push(fire);
      w.lights.add(fx, f.h + 0.5, fz, 0xff9a4a, 1.2, 5, 1.5, { flicker: 0.1, when: 'night' });
    } else box(f, f.privyWall ? MAT.plaster : f.id === 'chest' ? MAT.timber : MAT.wood);
  }
  w.lights.add(cx, s.h - 0.6, cz, 0xffc58a, 1.0, 7, 1.5, { when: 'night' });
  const pa = L.spots[`${L.id}.privy`].approach!, pd = L.privyDoor;
  const roomSide = isAlongX(pd) ? Math.sign(pa[1] - pd.z) : Math.sign(pa[0] - pd.x);   // the door swings open into the room
  const privyDoor = privyDoorFor(w, pd, roomSide);
  // P18: the home's own window panes (the one drawn above, or a kept house's own): glass in the walls of its footprint
  const panes = w.scene.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && (o.material === w.winLit || o.material === w.winDark)
    && o.position.x > s.minX - 0.6 && o.position.x < s.maxX + 0.6 && o.position.z > s.minZ - 0.6 && o.position.z < s.maxZ + 0.6);
  w.homeWindows.set(L.id, panes);
  return { privyDoor, dynamic: [privyDoor.leaf, ...Object.values(covers)], covers };
}

/** The privy door: hinged at one post, shut across the opening only while the privy is in use (it then blocks), and
 *  swung open into the room (roomSide: +1 toward +z or +x from the opening) otherwise. */
function privyDoorFor(w: World, pd: PrivyLine, roomSide: number): PrivyDoor {
  const alongX = isAlongX(pd), width = privyWidth(pd);
  const hinge = new THREE.Group(); w.scene.add(hinge);
  if (alongX) hinge.position.set(pd.x0, 0, pd.z); else { hinge.position.set(pd.x, 0, pd.z0); hinge.rotation.y = -Math.PI / 2; }
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 2.0, 0.05), MAT.timber); leaf.position.set(width / 2, 1.0, 0); leaf.castShadow = true; hinge.add(leaf);
  const doorBox: Box = alongX ? { minX: pd.x0, maxX: pd.x1, minZ: pd.z - 0.05, maxZ: pd.z + 0.05, h: 0 } : { minX: pd.x - 0.05, maxX: pd.x + 0.05, minZ: pd.z0, maxZ: pd.z1, h: 0 };
  w.colliders.push(doorBox);
  // rotation.y turns the leaf's +x: +PI/2 points it to -z, -PI/2 to +z (along x); from the z-aligned base, +PI/2 points it to +x
  const base = hinge.rotation.y, open = alongX ? (roomSide < 0 ? Math.PI / 2 : -Math.PI / 2) : (roomSide > 0 ? Math.PI / 2 : -Math.PI / 2);
  const door: PrivyDoor = { leaf: hinge, box: doorBox, closed: false, setClosed(c: boolean) { this.closed = c; hinge.rotation.y = base + (c ? 0 : open); doorBox.h = c ? 2.0 : 0; } };
  door.setClosed(false);
  return door;
}
