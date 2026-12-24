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
  // N04, Lira: all inside the palisade along its south boundary (the Vale beyond the gate has hounds by day)
  mbx_wetdip: { at: [-14.6, 26.5], label: 'Measure the wet dip from its edge', r: 1.2, face: Math.PI / 2 },       // the dip on Lira's straight line
  mbx_restlog: { at: [-10, 20.9], label: 'Look at the resting log', r: 1.2, face: 0 },                             // by the cart track, on Fenn's route
  mbx_instrument: { at: [-8, 30.7], label: 'Read the ward gauge', r: 1.2, face: Math.PI },                         // on the palisade west of the South Gate
  mbx_shelterbench: { at: [-11.5, 30.1], label: 'Sit on the bench under the wall', r: 1.2, face: Math.PI },        // with a view of the gauge
  mbx_maptable: { at: [-27.4, 22.5], label: 'Look at Lira\'s map table', r: 1.2, face: Math.PI / 2 },              // by the Spire steps
  mbx_drain: { at: [20.5, 0.3], label: 'Look at the drain cover', r: 1.0, face: 0 },                               // on the east row
  mbx_mapboard: { at: [8.5, 0.4], label: 'Read the town map board', r: 1.3, face: 0 },                             // in the square
  // N05, Maren: the chapel of the Quiet Flame (x -18..-11, z -22..-16, door south at x -14.5)
  mbx_chapel_board: { at: [-12.6, -15.1], label: 'Read the chapel board', r: 1.2, face: 0 },                       // south wall, east of the door
  mbx_qr_door: { at: [-12.8, -22.9], label: 'Knock at the quiet room\'s door', r: 1.1, face: Math.PI },            // north wall, behind the chapel
  mbx_donation: { at: [-12.5, -16.6], label: 'Look at the donation desk', r: 1.0, face: -Math.PI / 2 },           // inside, east of the door
  // N05, Yara: along the south wall of her herb cottage, by the herb beds (lane between the cottage and the house south of it)
  mbx_herb_bench: { at: [-8.0, -16.5], label: 'Look at Yara\'s workbench', r: 1.0, face: 0 },
  mbx_dryrack: { at: [-4.6, -16.5], label: 'Look at the drying rack', r: 1.0, face: 0 },
  // N05, Renn: all inside the south palisade (z 31.7..32.3)
  mbx_roster: { at: [6.5, 30.9], label: 'Read the Watch board', r: 1.2, face: Math.PI },                            // east of the South Gate
  mbx_lamp: { at: [-21.4, 29.4], label: 'Look at the broken lamp', r: 1.1, face: Math.PI / 2 },                     // the west lane
  mbx_lookout: { at: [-26, 30.9], label: 'Step up and look out between the stakes', r: 1.1, face: Math.PI },        // further along the lane
  mbx_wicket: { at: [-5.5, 30.9], label: 'Look at the wicket', r: 1.0, face: Math.PI },                            // west of the South Gate
  // N06, Fenn: the wall crew's slate and food crate on the west wall north of the West Gate, the split supply crate in
  // the yard inside the South Gate, the slate by Fenn's door (outside; nobody goes in)
  mbx_crewslate: { at: [-41.35, 10], label: 'Read the wall crew\'s slate', r: 1.1, face: Math.PI / 2 },             // on the west palisade
  mbx_mealcrate: { at: [-40.4, 12.6], label: 'Look in the crew\'s food crate', r: 1.0, face: Math.PI / 2 },          // beside it
  mbx_splitcrate: { at: [11.5, 30.9], label: 'Look at the split supply crate', r: 1.1, face: Math.PI },              // east of the Watch board
  mbx_fennslate: { at: [-39.6, -16.5], label: 'Read the slate by Fenn\'s door', r: 1.0, face: 0 },                  // his cottage's south wall
  // N06 batch B: Cael's borrowed chair on her step, the Tankard's song sheet, Sera's awning and Dorran's corner
  mbx_chair: { at: [23.0, -0.3], label: 'Look at the chair on the step', r: 1.0, face: -Math.PI / 2 },              // west of Cael's door
  mbx_songsheet: { at: [-12.6, 10.2], label: 'Read the song sheet', r: 1.0, face: -Math.PI / 2 },                   // the Tankard's east wall, inside
  mbx_awning: { at: [-21.3, 18.4], label: 'Test the awning with a pail', r: 1.0, face: Math.PI / 2 },               // Sera's door, north side
  mbx_grindcorner: { at: [-21.1, 15.0], label: 'Measure from Dorran\'s corner', r: 1.0, face: Math.PI / 2 },         // the door's south side
  // N06 batch C: the well's frame post, the Tankard's hearth peg, the drill notice on the back of the contract board
  mbx_wellhook: { at: [-1.4, 0.6], label: 'Look at the well\'s lift', r: 0.9, face: -Math.PI / 2 },                 // the well's west side
  mbx_coatpeg: { at: [-19.4, 11.6], label: 'Look at the hearth peg', r: 1.0, face: Math.PI / 2 },                   // the Tankard's west wall
  mbx_drillnotice: { at: [5.6, -4.9], label: 'Read the drill notice', r: 1.0, face: Math.PI },                      // the back of the contract board
  // N07 east (Ashford's floor): the old gauge mounting and the new gauge by the Wend bridge, the leat sluice, the lane
  // grating between the Reeve's Hall and the gunsmith's, the allocation board on the Hall's front
  mbx_eg_mount: { at: [216.3, 7.0], label: 'Look at the old gauge mounting', r: 1.0, face: Math.PI / 2 },
  mbx_eg_gauge: { at: [216.3, 0.5], label: 'Read the leat-head gauge', r: 1.0, face: Math.PI / 2 },
  mbx_eg_sluice: { at: [217.0, -2.5], label: 'Use the leat sluice', r: 1.0, face: Math.PI / 2 },
  mbx_eg_lane: { at: [276, -6.6], label: 'Look through the culvert grating', r: 1.0, face: 0 },
  mbx_eg_board: { at: [270, -1.45], label: 'Read the allocation board', r: 1.0, face: 0 },
  // N07 west (Fernhollow's floor): the culvert behind its rail and the worn detour where the Heath Road comes in, Nettle's
  // held cart by the longhouse, the marsh boardwalk's first trestle and certificate, the road board
  mbx_wr_culvert: { at: [-240, 13.7], label: 'Look at the culvert from the rail', r: 1.0, face: 0 },
  mbx_wr_detour: { at: [-243.5, 17.6], label: 'Walk the worn detour', r: 1.0, face: 0 },
  mbx_wr_cart: { at: [-283, 1.4], label: 'Look at the held cart', r: 1.1, face: 0 },
  mbx_wr_trestle: { at: [-261.7, 58.5], label: 'Look at the boardwalk trestle', r: 1.0, face: Math.PI },
  mbx_wr_cert: { at: [-260.5, 56.2], label: 'Read the boardwalk certificate', r: 1.0, face: Math.PI },
  mbx_wr_board: { at: [-251, 15.4], label: 'Read the road board', r: 1.0, face: Math.PI },
  // N07 coast (Gullhaven's floor): the harbour bell post, Bree's departure board, the lighthouse backup locker, the
  // quay-end and Saltway-rise viewpoints (the latter is also where the inland marker stands)
  mbx_co_bell: { at: [49, 363.3], label: 'Look at the harbour bell post', r: 1.0, face: Math.PI },
  mbx_co_board: { at: [54.6, 357.5], label: 'Read the departure board', r: 1.0, face: Math.PI / 2 },
  mbx_co_locker: { at: [148.6, 378], label: 'Open the backup signal locker', r: 1.0, face: Math.PI / 2 },
  mbx_co_sea: { at: [109, 364.7], label: 'Look at the light from the quay end', r: 1.0, face: Math.PI },
  mbx_co_inland: { at: [71.2, 311.7], label: 'Look down from the Saltway rise', r: 1.0, face: Math.PI },
  // N08 (M03–M05): the Old Mill's service stone and hand switch (outside, east wall), the diversion board inside the East
  // Gate, the branch split and the sluice just outside it, Brookfield's brook head, the East Road ford
  mbx_m_stone: { at: [-39.2, 62.0], label: 'Read the service stone', r: 1.0, face: Math.PI / 2 },
  mbx_m_switch: { at: [-39.2, 63.6], label: 'Use the stone\'s hand switch', r: 0.9, face: Math.PI / 2 },
  mbx_m_divboard: { at: [41.0, 10.0], label: 'Read the diversion board', r: 1.0, face: -Math.PI / 2 },
  mbx_m_branches: { at: [45.2, -3.8], label: 'Look at the brook\'s two branches', r: 1.0, face: Math.PI },
  mbx_m_sluice: { at: [45.4, -0.7], label: 'Work the diversion sluice', r: 1.0, face: 0 },
  mbx_m_upstream: { at: [90, -20], label: 'Walk to the brook head', r: 1.2, face: 0 },
  mbx_m_ford: { at: [70, 8.2], label: 'Wade the ford by its posts', r: 1.2, face: 0 },
  // N08 (M06–M07): inside the Counting House, the archive cabinet and the protocol stone on the north wall, the regional
  // ledgers in the north-east corner
  mbx_m_archive: { at: [14.6, -12.8], label: 'Open the archive drawer', r: 0.9, face: 0 },
  mbx_m_protocol: { at: [11.0, -13.2], label: 'Look at the protocol stone', r: 0.9, face: 0 },
  mbx_m_ledgers: { at: [19.0, -12.6], label: 'Read the regional ledgers', r: 0.9, face: -Math.PI / 2 },
  // N08 (M08–M09): the Watch repair yard east of the barracks, the east-row lane behind Cael's, the hearing board in the square
  mbx_m_trialyard: { at: [9.5, 18.5], label: 'Look at the repair yard job', r: 1.0, face: Math.PI },
  mbx_m_trialrow: { at: [33.5, -4.0], label: 'Look at the shared drain', r: 1.0, face: Math.PI },
  mbx_m_hearing: { at: [4.5, 10.5], label: 'Read the evidence board', r: 1.0, face: Math.PI },
  // N09: the ward service junction beside the Old Mill's service stone; the new maintenance notice inside the front door at home
  mbx_f_junction: { at: [-38.2, 60.4], label: 'Look at the service junction', r: 1.1, face: Math.PI },
  mbx_m_home: { at: [-30.5, -9.5], label: 'Read the new maintenance notice', r: 1.0, face: 0 },
  // N10 (K03): the north work yard, a short walk past the junction
  mbx_k_clue1: { at: [-33.0, 50.6], label: 'Look at the ground by the yard gate', r: 1.2, face: Math.PI / 2 },
  mbx_k_clue2: { at: [-27.4, 54.4], label: 'Look at the feed store by the stack', r: 1.2, face: -Math.PI / 2 },
  mbx_k_site: { at: [-30.0, 52.5], label: 'Look over the saw-pit and the work route', r: 1.3, face: Math.PI },
};

export interface CharterStage { its: Interactable[]; objects: Record<string, THREE.Object3D>; sync(s: GameState): void }

export function buildCharter(w: World): CharterStage {
  // `root` holds the props and is never drawn; `shown` is what is showing now, a few meshes in place of some hundred (0.11.0)
  const root = new THREE.Group(); root.name = 'charter'; root.visible = false; w.scene.add(root); const shown = new THREE.Group(); shown.name = 'charter-shown'; w.scene.add(shown); let stale = true;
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
  // N04, L01: the wet dip (a pool and a survey stake on its dry edge) and the resting log; later a warning stake or a rest sign
  {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.3, 14), MAT.water); pool.rotation.x = -Math.PI / 2; pool.position.set(-16, 0.02, 26.5); pool.name = 'mbx_wetdip_pool';
    w.add(pool, root); pool.visible = false; objects[pool.name] = pool;
  }
  box('mbx_wetdip', -15.0, 0.5, 26.5, 0.06, 1.0, 0.06, MAT.woodLight);
  box('mbx_wetdip_sign', -14.95, 1.05, 26.9, 0.04, 0.25, 0.4, MAT.cloth);
  box('mbx_restlog', -10, 0.22, 20, 1.6, 0.44, 0.44, MAT.bark);
  box('mbx_restlog_sign', -11.1, 0.7, 20.3, 0.04, 0.3, 0.36, MAT.woodLight);
  // L02: the ward gauge on the palisade, the bench under the wall; later a gear housing or a log book
  box('mbx_instrument', -8, 1.45, 31.62, 0.34, 0.34, 0.08, MAT.brass);
  box('mbx_instrument_face', -8, 1.45, 31.57, 0.24, 0.24, 0.01, MAT.paper);
  box('mbx_instrument_gear', -7.7, 1.2, 31.6, 0.16, 0.16, 0.12, MAT.iron);
  box('mbx_instrument_log', -8.35, 1.15, 31.6, 0.16, 0.22, 0.03, MAT.parchment);
  box('mbx_shelterbench', -11.5, 0.225, 31.0, 1.6, 0.45, 0.45, MAT.wood);
  // L03: Lira's map table by the Spire steps, and the east-row drain cover; later the sealed detailed roll
  box('mbx_maptable', -28.5, 0.42, 22.5, 0.9, 0.84, 1.4, MAT.wood);
  box('mbx_maptable_map', -28.5, 0.85, 22.5, 0.75, 0.01, 1.2, MAT.parchment);
  box('mbx_maptable_roll', -28.7, 0.92, 23.05, 0.12, 0.12, 0.5, MAT.paper);
  box('mbx_drain', 20.5, 0.02, -0.5, 0.5, 0.02, 0.5, MAT.iron);
  // L04: the town map board in the square, its correction box, and later the revision slip
  box('mbx_mapboard', 8.5, 1.55, -0.6, 1.4, 1.0, 0.06, MAT.wood);
  box('mbx_mapboard_map', 8.5, 1.6, -0.56, 1.2, 0.8, 0.01, MAT.parchment);
  for (const x of [7.85, 9.15]) box('mbx_mapboard_post' + x, x, 0.75, -0.62, 0.08, 1.5, 0.08, MAT.timber);
  box('mbx_mapboard_box', 8.5, 0.95, -0.5, 0.36, 0.22, 0.2, MAT.woodLight);
  box('mbx_mapboard_slip', 9.0, 1.3, -0.55, 0.2, 0.14, 0.01, MAT.paper);
  // N05, MA: the chapel board (terms, notes, signs), the quiet room's door, the donation desk and its box
  box('mbx_chapel_board', -12.6, 1.5, -15.82, 1.0, 0.7, 0.04, MAT.wood);
  box('mbx_chapel_terms', -12.85, 1.5, -15.79, 0.34, 0.44, 0.01, MAT.parchment);
  box('mbx_chapel_signs', -12.35, 1.55, -15.79, 0.34, 0.36, 0.01, MAT.linen);
  box('mbx_qr_door', -12.8, 1.0, -22.18, 0.95, 2.0, 0.06, MAT.timber);
  box('mbx_qr_note', -12.38, 1.1, -22.22, 0.1, 0.14, 0.01, MAT.paper);
  box('mbx_donation', -11.6, 0.4, -16.6, 0.6, 0.8, 0.5, MAT.woodLight);
  box('mbx_donation_box', -11.6, 0.92, -16.6, 0.36, 0.24, 0.3, MAT.wood);
  // N05, YA: Yara's workbench with its batch log and the slate; the drying rack under sacking, later halved under oilcloth
  box('mbx_herb_bench', -8.0, 0.42, -17.05, 1.2, 0.84, 0.5, MAT.wood);
  box('mbx_herb_log', -8.2, 0.86, -17.0, 0.3, 0.03, 0.22, MAT.parchment);
  box('mbx_herb_slate', -7.55, 1.05, -17.22, 0.4, 0.3, 0.03, MAT.ash);
  box('mbx_dryrack', -4.6, 0.65, -17.05, 1.4, 1.3, 0.4, MAT.timber);
  box('mbx_dryrack_sack', -4.6, 1.32, -17.0, 1.5, 0.04, 0.5, MAT.cloth);
  box('mbx_dryrack_small', -4.6, 0.5, -16.95, 0.7, 1.0, 0.36, MAT.woodLight);
  box('mbx_dryrack_oilcloth', -4.6, 1.02, -16.92, 0.8, 0.04, 0.46, M(0x4f5236));
  // N05, RE: the Watch board, the west lane's lamp, the lookout step, the wicket
  box('mbx_roster', 6.5, 1.55, 31.62, 1.2, 0.8, 0.05, MAT.wood);
  box('mbx_roster_sheet', 6.3, 1.55, 31.59, 0.5, 0.6, 0.01, MAT.paper);
  box('mbx_roster_orders', 6.85, 1.6, 31.59, 0.34, 0.44, 0.01, MAT.parchment);
  box('mbx_lamp', -22, 1.1, 29.4, 0.1, 2.2, 0.1, MAT.timber);
  box('mbx_lamp_head', -22, 2.25, 29.4, 0.26, 0.3, 0.26, MAT.ash);
  {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), new THREE.MeshBasicMaterial({ color: 0xffd27a }));   /* larger than the dark head, so it shows */ glow.position.set(-22, 2.25, 29.4); glow.name = 'mbx_lamp_lit';
    w.add(glow, root); glow.visible = false; objects[glow.name] = glow;
  }
  box('mbx_lamp_tag', -21.93, 1.4, 29.4, 0.02, 0.12, 0.08, MAT.paper);
  box('mbx_lookout', -26, 0.15, 31.35, 0.7, 0.3, 0.5, MAT.wood);
  box('mbx_wicket', -5.5, 0.85, 31.64, 0.9, 1.7, 0.06, MAT.woodLight);
  for (const y of [0.4, 1.3]) box('mbx_wicket_band' + y, -5.5, y, 31.6, 0.92, 0.07, 0.02, MAT.iron);
  box('mbx_wicket_sign', -4.9, 1.6, 31.62, 0.3, 0.22, 0.02, MAT.woodLight);
  box('mbx_wicket_bell', -6.05, 1.5, 31.6, 0.05, 0.5, 0.05, MAT.cloth);
  // N06, FE: the crew's slate and crate, the split crate (later iron-pegged crates, or the unloading sign), Fenn's slate
  box('mbx_crewslate', -41.69, 1.5, 10, 0.04, 0.6, 0.85, MAT.ash);
  box('mbx_crewslate_line', -41.66, 1.24, 10.08, 0.01, 0.06, 0.55, MAT.paper);
  box('mbx_mealcrate', -40.85, 0.25, 12.6, 0.55, 0.5, 0.7, MAT.wood);
  box('mbx_mealcrate_pot', -40.85, 0.62, 12.55, 0.34, 0.24, 0.34, MAT.iron);
  box('mbx_splitcrate', 11.5, 0.22, 31.25, 0.7, 0.44, 0.5, MAT.wood, 0.25);
  box('mbx_splitcrate_spill', 10.95, 0.015, 30.95, 0.6, 0.02, 0.38, M(0xc9b47c), -0.3);
  box('mbx_newcrate', 11.5, 0.25, 31.25, 0.66, 0.5, 0.5, MAT.woodLight);
  for (const dx of [-0.33, 0.33]) box('mbx_newcrate_iron' + dx, 11.5 + dx, 0.25, 31.0, 0.04, 0.5, 0.02, MAT.iron);
  box('mbx_yardsign', 11.5, 1.5, 31.66, 0.6, 0.4, 0.03, MAT.woodLight);
  box('mbx_fennslate', -39.6, 1.4, -16.76, 0.45, 0.35, 0.03, MAT.ash);
  box('mbx_fennslate_letter', -39.78, 1.42, -16.73, 0.17, 0.24, 0.01, MAT.parchment);
  box('mbx_fennslate_rule', -39.42, 1.38, -16.73, 0.17, 0.2, 0.01, MAT.paper);
  // N06 batch B
  box('mbx_chair_seat', 23.45, 0.45, -0.3, 0.45, 0.06, 0.45, MAT.woodLight);
  box('mbx_chair_back', 23.66, 0.8, -0.3, 0.05, 0.7, 0.45, MAT.woodLight);
  for (const [dx, dz] of [[-0.19, -0.19], [-0.19, 0.19], [0.19, -0.19], [0.19, 0.19]]) box('mbx_chair_leg' + dx + dz, 23.45 + dx, 0.21, -0.3 + dz, 0.05, 0.42, 0.05, MAT.woodLight);
  box('mbx_songsheet', -12.17, 1.5, 10.2, 0.015, 0.5, 0.36, MAT.parchment);
  box('mbx_songsheet_new', -12.16, 1.15, 10.2, 0.015, 0.18, 0.36, MAT.paper);
  box('mbx_awning', -21.35, 2.45, 17.2, 0.9, 0.06, 1.6, MAT.cloth, 0);
  box('mbx_rainbarrel', -21.2, 0.4, 18.6, 0.55, 0.8, 0.55, MAT.wood);
  box('mbx_gutter', -20.88, 2.36, 17.2, 0.16, 0.14, 1.9, MAT.brass);
  for (const dz of [-0.8, 0.8]) box('mbx_diverter' + dz, -20.95, 2.42, 17.2 + dz, 0.14, 0.1, 0.18, MAT.iron);
  box('mbx_grindstone', -21.45, 0.55, 15.0, 0.25, 0.7, 0.7, MAT.stone);
  box('mbx_grindpuddle', -21.2, 0.012, 15.6, 0.7, 0.01, 0.6, M(0x5a6e78));
  // N06 batch C
  box('mbx_wellpost', -1.15, 1.1, 0.6, 0.12, 2.2, 0.12, MAT.timber);
  box('mbx_wellsmall', -1.28, 0.62, 0.6, 0.22, 0.22, 0.22, MAT.woodLight);
  box('mbx_wellhookiron', -1.24, 0.9, 0.6, 0.08, 0.05, 0.05, MAT.iron);
  box('mbx_wellcrank', -1.24, 1.5, 0.6, 0.06, 0.06, 0.4, MAT.iron);
  box('mbx_coatpeg_coat', -19.78, 1.35, 11.6, 0.12, 0.9, 0.5, M(0x3b4a3a));
  box('mbx_coatpeg_coat2', -19.76, 1.35, 14.68, 0.12, 0.9, 0.3, M(0x3b4a3a));
  box('mbx_coatpeg_card', -19.82, 1.95, 11.6, 0.01, 0.12, 0.18, MAT.paper);
  box('mbx_drillnotice', 5.6, 1.5, -4.22, 0.36, 0.46, 0.015, MAT.parchment);
  box('mbx_drillcard', 6.05, 1.45, -4.22, 0.3, 0.36, 0.015, MAT.paper);
  // N07 east
  box('mbx_eg_mount', 215.7, 0.9, 7.2, 0.1, 0.5, 0.3, MAT.iron);
  box('mbx_eg_floodline', 215.72, 1.5, 7.2, 0.05, 0.05, 1.2, MAT.paper);
  box('mbx_eg_post', 215.7, 0.8, 0.5, 0.18, 1.6, 0.18, MAT.woodLight);
  box('mbx_eg_scale', 215.82, 0.95, 0.5, 0.03, 1.1, 0.14, MAT.paper);
  box('mbx_eg_sluice', 216.4, 0.75, -2.5, 0.12, 1.5, 0.12, MAT.timber);
  box('mbx_eg_wheel', 216.5, 1.35, -2.5, 0.06, 0.6, 0.6, MAT.iron);
  box('mbx_eg_grate', 276, 0.02, -7.2, 1.0, 0.04, 0.7, MAT.iron);
  box('mbx_eg_hatchmark', 276.6, 0.05, -7.6, 0.3, 0.01, 0.2, MAT.paper);
  box('mbx_eg_board', 270, 1.6, -1.72, 1.4, 1.0, 0.05, MAT.wood);
  box('mbx_eg_sheet', 270, 1.6, -1.69, 1.1, 0.7, 0.01, MAT.paper);
  // N07 west
  box('mbx_wr_culvertmouth', -240, 0.12, 12.2, 1.4, 0.36, 0.5, MAT.stone);   // slumped, at the road's south edge
  box('mbx_wr_rail', -240, 0.75, 13.3, 2.6, 0.08, 0.08, MAT.wood);
  for (const dx of [-1.25, 1.25]) box('mbx_wr_railpost' + dx, -240 + dx, 0.4, 13.3, 0.1, 0.8, 0.1, MAT.wood);
  box('mbx_wr_marker', -238.6, 0.45, 13.0, 0.25, 0.9, 0.2, MAT.stone);
  box('mbx_wr_stake', -243.5, 0.6, 17.95, 0.1, 1.2, 0.1, MAT.timber);
  box('mbx_wr_sign', -243.5, 1.1, 17.9, 0.6, 0.3, 0.03, MAT.woodLight);
  box('mbx_wr_cartbed', -283, 0.55, 0.4, 1.0, 0.25, 1.6, MAT.wood);
  box('mbx_wr_cartwheel', -282.45, 0.4, 0.6, 0.08, 0.8, 0.8, MAT.timber);
  box('mbx_wr_cartblock', -283.5, 0.18, 0.4, 0.3, 0.36, 0.3, MAT.stone);
  box('mbx_wr_trestle', -261.7, 0.45, 58.9, 0.22, 0.9, 0.22, MAT.timber);   // a branded pile beside the first span, not across it
  box('mbx_wr_certpost', -260.5, 0.8, 56.5, 0.12, 1.6, 0.12, MAT.timber);
  box('mbx_wr_cert', -260.5, 1.35, 56.43, 0.4, 0.5, 0.02, MAT.parchment);
  box('mbx_wr_certboard', -260.5, 0.9, 56.43, 0.5, 0.25, 0.02, MAT.woodLight);
  box('mbx_wr_board', -251, 1.4, 15.7, 1.4, 0.9, 0.06, MAT.wood);
  for (const dx of [-0.65, 0.65]) box('mbx_wr_boardpost' + dx, -251 + dx, 0.75, 15.7, 0.1, 1.5, 0.1, MAT.timber);
  // N07 coast
  box('mbx_co_bellpost', 49, 1.3, 363.75, 0.16, 2.6, 0.16, MAT.timber);
  box('mbx_co_bellbeam', 49, 2.55, 363.75, 0.9, 0.1, 0.1, MAT.timber);
  box('mbx_co_bell', 49.3, 2.3, 363.75, 0.3, 0.32, 0.3, MAT.brass);
  box('mbx_co_bellboard', 49, 1.55, 363.65, 0.5, 0.5, 0.03, MAT.paper);
  box('mbx_co_belltest', 49, 1.55, 363.62, 0.28, 0.28, 0.01, MAT.ash);
  box('mbx_co_board', 54.24, 1.6, 357.5, 0.03, 0.8, 1.2, MAT.ash);
  box('mbx_co_watchlist', 54.22, 1.05, 357.5, 0.01, 0.25, 0.5, MAT.paper);
  box('mbx_co_locker', 148.3, 1.0, 378, 0.2, 1.0, 0.7, MAT.woodLight);
  box('mbx_co_marker', 78.4, 1.1, 318.3, 0.12, 2.2, 0.12, MAT.timber);
  {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), new THREE.MeshBasicMaterial({ color: 0xffd27a })); lamp.position.set(78.4, 2.3, 318.3); lamp.name = 'mbx_co_markerlamp';
    w.add(lamp, root); lamp.visible = false; objects[lamp.name] = lamp;
  }
  box('mbx_co_slats', 78.4, 2.3, 318.08, 0.4, 0.06, 0.02, MAT.iron);
  box('mbx_co_slats2', 78.4, 2.3, 318.08, 0.06, 0.4, 0.02, MAT.iron);
  box('mbx_co_times', 73.2, 1.2, 312.4, 0.5, 0.35, 0.03, MAT.paper);
  // N08 (M03–M05)
  box('mbx_m_stone', -39.6, 0.5, 62.0, 0.4, 1.0, 0.7, MAT.stone);
  box('mbx_m_stoneerr', -39.38, 0.85, 62.0, 0.02, 0.08, 0.4, new THREE.MeshBasicMaterial({ color: 0xffb040 }));
  box('mbx_m_switch', -39.72, 1.0, 63.6, 0.08, 0.2, 0.16, MAT.brass);
  box('mbx_m_divboard', 41.5, 1.5, 10.0, 0.05, 1.0, 1.3, MAT.wood);
  box('mbx_m_divsheet', 41.47, 1.5, 10.0, 0.01, 0.75, 1.05, MAT.paper);
  box('mbx_m_branchpost', 45.2, 0.6, -4.3, 0.12, 1.2, 0.12, MAT.timber);
  box('mbx_m_kneemark', 45.2, 0.55, -4.23, 0.14, 0.05, 0.02, MAT.paper);
  box('mbx_m_sluicegate', 45.4, 0.6, -1.15, 0.9, 1.2, 0.1, MAT.iron);
  box('mbx_m_sluicetag', 45.75, 0.9, -1.09, 0.12, 0.16, 0.01, MAT.paper);
  box('mbx_m_plank', 90, 0.08, -20.9, 1.4, 0.06, 0.3, MAT.wood, 0.3);
  box('mbx_m_fordpost', 70, 0.6, 8.9, 0.12, 1.2, 0.12, MAT.timber);
  // N08 (M06–M07)
  box('mbx_m_cabinet', 14.6, 0.3, -13.22, 0.7, 0.3, 0.26, MAT.wood);   // a locked drawer at the foot of the archive shelf
  box('mbx_m_drawerlabel', 14.6, 0.36, -13.085, 0.18, 0.06, 0.01, MAT.brass);
  box('mbx_m_protostone', 11.0, 1.3, -13.8, 0.3, 0.3, 0.06, MAT.stone);
  {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), new THREE.MeshBasicMaterial({ color: 0x9fd0ff })); glow.position.set(11.0, 1.32, -13.76); glow.name = 'mbx_m_protoglow';
    w.add(glow, root); glow.visible = false; objects[glow.name] = glow;
  }
  box('mbx_m_shelf', 19.55, 1.0, -12.6, 0.5, 2.0, 1.6, MAT.woodLight);
  for (const dz of [-0.5, 0, 0.5]) box('mbx_m_ledger' + dz, 19.3, 1.25, -12.6 + dz, 0.06, 0.32, 0.36, MAT.cloth);
  // N08 (M08–M09)
  box('mbx_m_rack', 9.5, 0.8, 19.2, 1.6, 1.6, 0.3, MAT.timber);
  box('mbx_m_rackrail', 9.5, 1.3, 19.02, 1.6, 0.08, 0.06, MAT.woodLight);
  box('mbx_m_drain', 33.5, 0.03, -4.8, 0.9, 0.04, 0.9, MAT.iron);
  box('mbx_m_shutoff', 34.3, 0.25, -4.9, 0.12, 0.5, 0.12, MAT.brass);
  box('mbx_m_shutofftag', 34.3, 0.42, -4.83, 0.1, 0.12, 0.01, MAT.paper);
  box('mbx_m_hearing', 4.5, 1.4, 11.2, 1.8, 1.2, 0.06, MAT.wood);
  for (const dx of [-0.85, 0.85]) box('mbx_m_hearingpost' + dx, 4.5 + dx, 0.75, 11.2, 0.1, 1.5, 0.1, MAT.timber);
  box('mbx_m_hearingsheet', 4.5, 1.45, 11.16, 1.5, 0.9, 0.01, MAT.paper);
  // N09
  box('mbx_f_cover', -38.2, 0.06, 61.2, 1.2, 0.12, 1.2, MAT.stone);
  {
    const hum = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.9), new THREE.MeshBasicMaterial({ color: 0x9fd0ff })); hum.position.set(-38.2, 0.13, 61.2); hum.name = 'mbx_f_hum';
    w.add(hum, root); hum.visible = false; objects[hum.name] = hum;
  }
  box('mbx_f_tag', -37.6, 0.14, 60.65, 0.16, 0.01, 0.12, MAT.paper);
  box('mbx_m_homenotice', -30.5, 1.35, -10.1, 0.36, 0.48, 0.02, MAT.parchment);
  // N10 (K03): the north work yard: a gate post, a feed store against a timber stack, a saw-horse by the pit
  box('mbx_k_gate', -33.6, 0.7, 50.6, 0.18, 1.4, 0.18, MAT.timber);
  box('mbx_k_mud', -33.0, 0.02, 50.6, 1.0, 0.02, 0.8, MAT.wood);
  box('mbx_k_stack', -26.6, 0.45, 54.4, 0.9, 0.9, 1.6, MAT.timber);
  box('mbx_k_sack', -27.2, 0.2, 53.8, 0.4, 0.4, 0.3, MAT.cloth);
  box('mbx_k_horse', -30.0, 0.45, 51.7, 1.2, 0.12, 0.3, MAT.wood);
  box('mbx_k_horseleg', -30.4, 0.22, 51.7, 0.1, 0.44, 0.3, MAT.wood);
  box('mbx_k_horselegB', -29.6, 0.22, 51.7, 0.1, 0.44, 0.3, MAT.wood);

  const its = (Object.keys(CHARTER_SPOTS) as (keyof typeof CHARTER_SPOTS)[]).map(id => {
    const p = CHARTER_SPOTS[id], it = w.interact(id, p.at[0], p.at[1], p.label, 'interact', p.r, p.face); it.hidden = true; return it;
  });
  const show = (name: string, v: boolean) => { const o = objects[name]; if (o && o.visible !== v) { o.visible = v; stale = true; } };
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
      show('mbx_wetdip_pool', open); show('mbx_wetdip', open); show('mbx_wetdip_sign', d('mbx_l01') === 1 && later('l01'));
      show('mbx_restlog', open); show('mbx_restlog_sign', d('mbx_l01') === 2 && later('l01'));
      show('mbx_instrument', open); show('mbx_instrument_face', open); show('mbx_shelterbench', open);
      show('mbx_instrument_gear', d('mbx_l02') === 1 && later('l02')); show('mbx_instrument_log', d('mbx_l02') === 2 && later('l02'));
      show('mbx_maptable', open); show('mbx_maptable_map', open); show('mbx_maptable_roll', d('mbx_l03') === 2);
      show('mbx_drain', open);
      const board = pr.mbx_mapboard; show('mbx_mapboard', board); show('mbx_mapboard_map', board); show('mbx_mapboard_box', board);
      show('mbx_mapboard_post7.85', board); show('mbx_mapboard_post9.15', board); show('mbx_mapboard_slip', board && C.knows(s, 'revisionAccepted'));
      show('mbx_chapel_board', open); show('mbx_chapel_terms', open); show('mbx_chapel_signs', d('mbx_ma01') > 0);
      show('mbx_qr_door', open); show('mbx_qr_note', d('mbx_ma01') === 1 && later('ma01'));
      show('mbx_donation', pr.mbx_donation); show('mbx_donation_box', pr.mbx_donation && d('mbx_ma03') !== 2);
      show('mbx_herb_bench', open); show('mbx_herb_log', open); show('mbx_herb_slate', d('mbx_ya01') > 0);
      const small = d('mbx_ya02') === 2 && later('ya02');
      show('mbx_dryrack', open && !small); show('mbx_dryrack_sack', open && !small); show('mbx_dryrack_small', small); show('mbx_dryrack_oilcloth', small);
      show('mbx_roster', open); show('mbx_roster_sheet', open); show('mbx_roster_orders', open && d('mbx_re01') > 0);
      show('mbx_lamp', open); show('mbx_lamp_head', open); show('mbx_lamp_lit', d('mbx_re02') === 1 && later('re02')); show('mbx_lamp_tag', d('mbx_re02') === 2 && later('re02'));
      show('mbx_crewslate', open); show('mbx_crewslate_line', d('mbx_fe01') > 0 && later('fe01')); show('mbx_mealcrate', open); show('mbx_mealcrate_pot', open);
      const mended = d('mbx_fe02') === 1 && later('fe02'), moved = d('mbx_fe02') === 2 && later('fe02');
      show('mbx_splitcrate', open && !mended && !moved); show('mbx_splitcrate_spill', open && !mended && !moved);
      show('mbx_newcrate', mended); show('mbx_newcrate_iron-0.33', mended); show('mbx_newcrate_iron0.33', mended); show('mbx_yardsign', moved);
      show('mbx_fennslate', open); show('mbx_fennslate_letter', open && !!s.quests.mbx_fe04); show('mbx_fennslate_rule', d('mbx_fe03') > 0);
      const chair = open && !(d('mbx_s02') > 0); for (const n of ['mbx_chair_seat', 'mbx_chair_back', ...[-0.19, 0.19].flatMap(a => [-0.19, 0.19].map(b => 'mbx_chair_leg' + a + b))]) show(n, chair);
      show('mbx_songsheet', open); show('mbx_songsheet_new', d('mbx_s03') > 0);
      show('mbx_awning', open); show('mbx_rainbarrel', open); show('mbx_grindstone', open);
      const s04 = later('s04') ? d('mbx_s04') : 0; show('mbx_gutter', s04 === 1); show('mbx_diverter-0.8', s04 === 2); show('mbx_diverter0.8', s04 === 2); show('mbx_grindpuddle', open && !s04);
      const well = open && C.decision(s, 'mbx_s06') > 0 && s.minutes >= (C.decidedDay(s, 'mbx_s06') + 1) * 1440 ? C.decision(s, 'mbx_s06') : 0;
      show('mbx_wellpost', open); show('mbx_wellsmall', well === 1); show('mbx_wellhookiron', well === 1); show('mbx_wellcrank', well === 2);
      const s07 = later('s07') ? d('mbx_s07') : 0; show('mbx_coatpeg_coat', open && s07 !== 1); show('mbx_coatpeg_coat2', s07 === 1); show('mbx_coatpeg_card', s07 === 2);
      show('mbx_drillnotice', open); show('mbx_drillcard', d('mbx_s08') > 0);
      for (const n of ['mbx_eg_mount', 'mbx_eg_floodline', 'mbx_eg_post', 'mbx_eg_scale', 'mbx_eg_sluice', 'mbx_eg_wheel', 'mbx_eg_grate', 'mbx_eg_board', 'mbx_eg_sheet']) show(n, open);
      show('mbx_eg_hatchmark', d('mbx_e02') === 2 && !C.knows(s, 'leatCleared'));
      for (const n of ['mbx_wr_culvertmouth', 'mbx_wr_rail', 'mbx_wr_railpost-1.25', 'mbx_wr_railpost1.25', 'mbx_wr_marker', 'mbx_wr_trestle', 'mbx_wr_certpost', 'mbx_wr_cert', 'mbx_wr_board', 'mbx_wr_boardpost-0.65', 'mbx_wr_boardpost0.65']) show(n, open);
      show('mbx_wr_stake', d('mbx_w01') > 0); show('mbx_wr_sign', d('mbx_w01') > 0); show('mbx_wr_certboard', d('mbx_w03') > 0);
      const cart = open && !(d('mbx_w02') > 0); show('mbx_wr_cartbed', cart); show('mbx_wr_cartwheel', cart); show('mbx_wr_cartblock', cart);
      for (const n of ['mbx_co_bellpost', 'mbx_co_bellbeam', 'mbx_co_bell', 'mbx_co_board', 'mbx_co_locker']) show(n, open);
      show('mbx_co_bellboard', d('mbx_co01') > 0); show('mbx_co_belltest', d('mbx_co01') > 0); show('mbx_co_watchlist', d('mbx_co02') > 0);
      const marker = d('mbx_co03') === 1 && C.knows(s, 'markerMaterials'); for (const n of ['mbx_co_marker', 'mbx_co_markerlamp', 'mbx_co_slats', 'mbx_co_slats2']) show(n, marker);
      show('mbx_co_times', d('mbx_co03') === 2 && C.knows(s, 'markerMaterials'));
      for (const n of ['mbx_m_stone', 'mbx_m_switch', 'mbx_m_divboard', 'mbx_m_divsheet', 'mbx_m_branchpost', 'mbx_m_kneemark', 'mbx_m_sluicegate', 'mbx_m_plank', 'mbx_m_fordpost']) show(n, open);
      show('mbx_m_stoneerr', d('mbx_m03') > 0); show('mbx_m_sluicetag', C.knows(s, 'unsafeIsolated'));
      for (const n of ['mbx_m_cabinet', 'mbx_m_drawerlabel', 'mbx_m_protostone', 'mbx_m_protoglow', 'mbx_m_shelf', 'mbx_m_ledger-0.5', 'mbx_m_ledger0', 'mbx_m_ledger0.5']) show(n, open);
      for (const n of ['mbx_m_rack', 'mbx_m_rackrail', 'mbx_m_drain', 'mbx_m_shutoff']) show(n, open);
      show('mbx_m_shutofftag', C.knows(s, 'trialSafety') || C.evidence(s, 'otherTrial') > 0);
      const hb = pr.mbx_m_hearing; show('mbx_m_hearing', hb); show('mbx_m_hearingpost-0.85', hb); show('mbx_m_hearingpost0.85', hb); show('mbx_m_hearingsheet', hb);
      show('mbx_f_cover', pr.mbx_f_junction); show('mbx_f_hum', pr.mbx_f_junction && !C.knows(s, 'essentialVerified')); show('mbx_f_tag', C.knows(s, 'essentialVerified'));
      show('mbx_m_homenotice', pr.mbx_m_home);
      for (const n of ['mbx_k_gate', 'mbx_k_mud', 'mbx_k_stack', 'mbx_k_sack', 'mbx_k_horse', 'mbx_k_horseleg', 'mbx_k_horselegB']) show(n, pr.mbx_k_site);
      show('mbx_lookout', open); show('mbx_wicket', open); show('mbx_wicket_band0.4', open); show('mbx_wicket_band1.3', open); show('mbx_wicket_sign', d('mbx_re03') === 1); show('mbx_wicket_bell', d('mbx_re03') === 2);
      if (stale) { stale = false; w.batch(Object.values(objects), shown); }
    },
  };
}
