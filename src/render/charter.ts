// The Charter of the Living (N03): the slice's world objects, at public places, made of the placeholder shapes the
// renderer already uses (boxes and cylinders in the world's own materials). None of them collides, so nothing here
// changes where anyone can walk. What is shown, and what using it does, comes from the sim (charter_quests.ts).
import * as THREE from 'three';
import { MAT, M, type World, type Interactable } from './world';
import { makeLoaf } from './rig';
import * as C from '../sim/charter';
import * as CQ from '../sim/charter_quests';
import type { GameState } from '../sim/state';

/** Where each usable object is, and its prompt. Checked in the browser for reach and a path from the square. */
export const CHARTER_SPOTS: Record<CQ.CharterProp, { at: [number, number]; label: string; r: number; face: number }> = {
  mbx_receipt: { at: [-33.0, -7.5], label: 'Pick up the folded receipt', r: 1.3, face: Math.PI / 2 },          // by the hearth, at home
  mbx_notice: { at: [7.6, -4.0], label: 'Read the old notice on the post', r: 1.3, face: Math.PI / 2 },        // the contract board's east post
  mbx_toolmark: { at: [1.8, 0.0], label: 'Look under the winch bracket', r: 1.2, face: Math.PI / 2 },          // the well's east post
  mbx_shelf: { at: [-4.3, 5.35], label: 'Look at the mended shelf', r: 1.2, face: Math.PI / 2 },               // the east end of Bram's stall
  mbx_worksheet: { at: [3.6, -4.0], label: 'Read the work sheet on the post', r: 1.2, face: -Math.PI / 2 },     // the contract board's west post (N04)
  mbx_backlog: { at: [15.3, -3.9], label: 'Read the backlog board', r: 1.3, face: 0 },                            // outside the Counting House (N04)
};

export interface CharterStage { its: Interactable[]; objects: Record<string, THREE.Object3D>; sync(s: GameState): void }

export function buildCharter(w: World): CharterStage {
  const root = new THREE.Group(); root.name = 'charter'; w.scene.add(root);
  const objects: Record<string, THREE.Object3D> = {};
  const box = (name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: THREE.Material, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.rotation.y = ry; m.name = name;
    w.add(m, root); m.visible = false; objects[name] = m; return m;
  };
  const barrel = (name: string, x: number, z: number) => {
    const g = new THREE.Group(); g.name = name; g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.8, 10), MAT.wood); body.position.y = 0.4; g.add(body);
    for (const y of [0.15, 0.65]) { const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.05, 10), MAT.iron); hoop.position.y = y; g.add(hoop); }
    w.add(g, root); g.visible = false; objects[name] = g; return g;
  };
  // M01: the receipt on the floor stone beside the hearth; later, the copy kept at home lies on the kitchen counter
  box('mbx_receipt', -33.62, 0.107, -7.45, 0.24, 0.012, 0.17, MAT.parchment, 0.4);   // on the floorboards (their top is 0.1)
  box('mbx_receipt_kept', -34.15, 0.915, -4.85, 0.22, 0.012, 0.16, MAT.parchment, -0.2);
  // M01 public custody: a strongbox on the Counting House counter
  {
    const g = new THREE.Group(); g.name = 'mbx_strongbox'; g.position.set(17.5, 1.05, -10.95);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.32), MAT.iron); b.position.y = 0.13; g.add(b);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.34), MAT.brass); band.position.y = 0.2; g.add(band);
    w.add(g, root); g.visible = false; objects.mbx_strongbox = g;
  }
  // the old maintenance notice on the contract board's east post, the Watch's claim tucked under it, and what gets
  // pinned there later: M02's posted line, the scrap someone adds, the custody slip
  box('mbx_notice', 6.79, 1.1, -4.0, 0.015, 0.42, 0.3, MAT.parchment);
  box('mbx_notice_claim', 6.8, 0.8, -3.92, 0.015, 0.16, 0.2, MAT.paper);
  box('mbx_notice_posted', 6.8, 1.52, -4.06, 0.015, 0.3, 0.26, MAT.paper);
  box('mbx_notice_scrap', 6.81, 1.3, -3.84, 0.015, 0.1, 0.12, MAT.linen);
  box('mbx_notice_slip', 6.81, 0.98, -4.12, 0.015, 0.07, 0.18, M(0xd9c48f));
  // T01: the carpenter's mark under the winch bracket on the well's east post, and later a fresh checked mark beside it
  box('mbx_toolmark', 0.99, 1.32, 0.0, 0.014, 0.1, 0.13, MAT.woodLight);          // cut into the timber: pale fresh wood
  box('mbx_toolmark_checked', 0.99, 1.15, 0.0, 0.014, 0.07, 0.11, MAT.linen);
  // S01: Dorran's forged bracket and the mended shelf at the east end of Bram's stall; later a second shelf (barter) or a
  // joint note on the post (closed with a note)
  box('mbx_bracket', -5.22, 1.3, 5.35, 0.05, 0.26, 0.07, MAT.iron);
  box('mbx_shelf', -5.08, 1.46, 5.35, 0.32, 0.05, 1.0, MAT.wood);
  for (const [i, dz] of [[0, -0.22], [1, 0.2]] as const) { const l = makeLoaf(); l.position.set(-5.06, 1.55, 5.35 + dz); l.rotation.y = 0.3 + i; l.name = 'mbx_shelf_loaf' + i; w.add(l, root); l.visible = false; objects[l.name] = l; }
  box('mbx_shelf2', -5.08, 1.84, 5.35, 0.32, 0.05, 1.0, MAT.woodLight);
  box('mbx_jointnote', -5.33, 1.62, 4.5, 0.015, 0.2, 0.16, MAT.paper);
  // T02: lamp oil arrives by the market crates; with the transfer, at the South Gate too
  barrel('mbx_oil_store', -9.75, 2.45); barrel('mbx_oil_gate', -3.4, 29.2);
  // N04, T03: the maintenance work sheet on the board's west post; later the lap board hangs beside it (if used)
  box('mbx_worksheet', 4.41, 1.1, -4.0, 0.015, 0.42, 0.3, MAT.paper);
  box('mbx_lapboard', 4.41, 0.72, -3.86, 0.02, 0.25, 0.35, MAT.woodLight);
  // N04, T04: the backlog board on the Counting House's front wall, its three pinned cases, and later a card on Tolan's counter
  box('mbx_backlog', 15.3, 1.5, -4.83, 1.0, 0.7, 0.04, MAT.wood);
  for (const [i, dx] of [[0, -0.3], [1, 0], [2, 0.3]] as const) box('mbx_backlog_case' + i, 15.3 + dx, 1.5 + (i === 1 ? 0.05 : -0.02), -4.805, 0.22, 0.3, 0.01, i === 1 ? MAT.parchment : MAT.paper);
  box('mbx_deskcard', 17.5, 1.11, -8.75, 0.03, 0.11, 0.16, MAT.paper);

  const its = (Object.keys(CHARTER_SPOTS) as (keyof typeof CHARTER_SPOTS)[]).map(id => {
    const p = CHARTER_SPOTS[id], it = w.interact(id, p.at[0], p.at[1], p.label, 'interact', p.r, p.face); it.hidden = true; return it;
  });
  const show = (name: string, v: boolean) => { const o = objects[name]; if (o && o.visible !== v) o.visible = v; };
  return {
    its, objects,
    sync(s: GameState) {
      const pr = CQ.charterProps(s), open = C.open(s);
      for (const it of its) it.hidden = !pr[it.id as keyof typeof pr];
      const d = (q: string) => open ? C.decision(s, q) : 0, later = (id: string) => open && C.shown(s, id);
      show('mbx_receipt', pr.mbx_receipt);
      show('mbx_receipt_kept', d('mbx_m01') === 1 && later('m01'));
      show('mbx_strongbox', d('mbx_m01') === 2 && later('m01'));
      show('mbx_notice', open); show('mbx_notice_claim', open);
      show('mbx_notice_posted', d('mbx_m02') > 0); show('mbx_notice_scrap', d('mbx_m02') === 1 && later('m02'));
      show('mbx_notice_slip', d('mbx_m01') === 2 && later('m01'));
      show('mbx_toolmark', open); show('mbx_toolmark_checked', d('mbx_t01') > 0 && later('t01'));
      show('mbx_bracket', open); show('mbx_shelf', open); show('mbx_shelf_loaf0', open); show('mbx_shelf_loaf1', open);
      show('mbx_shelf2', d('mbx_s01') === 1 && later('s01')); show('mbx_jointnote', d('mbx_s01') === 2 && later('s01'));
      show('mbx_oil_store', d('mbx_t02') > 0 && later('t02')); show('mbx_oil_gate', d('mbx_t02') === 2 && later('t02'));
      show('mbx_worksheet', open); show('mbx_lapboard', d('mbx_t03') === 2 && later('t03'));
      show('mbx_backlog', open); for (let i = 0; i < 3; i++) show('mbx_backlog_case' + i, open);
      show('mbx_deskcard', d('mbx_t04') > 0 && later('t04'));
    },
  };
}
