// The Weight of Rain, G01: the rooms of the works as plans. Metres from the floor's centre, north is -Z, east is +X. Solids,
// doors, pads and the things to use; the look of each is built from the same numbers in render/lowglass. Facing: a yaw of 0
// looks north, PI/2 west, PI south, -PI/2 east (the game's own).
import type { GameState } from '../state';
import { fact } from './progress';
import type { Box2, RoomDef, RoomId, Socket, Solid } from './rooms';
const N = 0, W = Math.PI / 2, S = Math.PI, E = -Math.PI / 2;
const at = (x: number, z: number, w: number, d: number, h: number, part?: string): Solid => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h, ...(part ? { part } : {}) });

// ───────────── Z1 · Chalk Landing ─────────────
/** The opening in the hound's pen, on its south wall, and the bars that drop into it. */
export const Z1_GRILLE: Solid = { minX: -8, maxX: -5, minZ: -3.35, maxZ: -3.15, h: 3, part: 'grille' };
/** Where the last parcel is set down: nobody may stand here while it comes. */
export const Z1_PALLET: Box2 = { minX: -7, maxX: -5, minZ: 1.6, maxZ: 3.4, h: 0.12 };
export const Z1_PARCEL: Solid = { minX: -6.6, maxX: -5.4, minZ: 1.95, maxZ: 3.05, h: 1, part: 'parcel' };
/** The hound's round, up and down its rail, all of it within hearing of the cradle; and the red line you cross onto its ground. */
export const Z1_ROUND = [[-12.6, -6.3], [-4.6, -6.3]] as const;
export const Z1_YARD: Box2 = { minX: -18, maxX: -2.5, minZ: -13, maxZ: -2.7, h: 0 };
const z1Sockets: Socket[] = [
  { id: 'lg_shoe_1', at: [-10.4, 5.3], r: 0.75, face: N, label: 'Shoe marked 1' }, { id: 'lg_shoe_3', at: [-9.55, 5.3], r: 0.75, face: N, label: 'Shoe marked 3' }, { id: 'lg_shoe_4', at: [-8.7, 5.3], r: 0.75, face: N, label: 'Shoe marked 4' },
  { id: 'lg_lower', at: [-4.7, 5.3], r: 0.85, face: N, label: 'Lower the cradle' }, { id: 'lg_return', at: [-3.4, 5.3], r: 0.85, face: N, label: 'Pull the return lever' },
  { id: 'lg_tag', at: [2.6, 7.0], r: 1.1, face: N, label: 'Read the delivery tag' }, { id: 'lg_grille', at: [-3.7, -2.4], r: 1.0, face: N, label: 'Drop the red grille' },
  { id: 'lg_board', at: [0, 1.0], r: 1.1, face: N, label: 'Read the dispatch board' }, { id: 'lg_winch', at: [-11, 1.3], r: 1.1, face: N, label: 'Look at the west winch' },
  { id: 'lg_mark_a', at: [3.0, -3.1], r: 0.8, face: N, label: 'Put your finger on the old mark' }, { id: 'lg_mark_b', at: [4.7, -3.1], r: 0.8, face: N, label: 'Put your finger on the new mark' },
  { id: 'lg_veya', at: [6.3, -2.6], r: 1.4, face: N, label: 'Talk to Veya Marr' }, { id: 'lg_pull', at: [6.2, 4.2], r: 1.0, face: N, label: 'Ring the desk pull' },
  { id: 'lg_stair', at: [0, -9.6], r: 1.3, face: N, label: 'Speak at the stair' }, { id: 'lg_plate_h1', at: [-2.7, -1.3], r: 0.7, face: E, label: 'Take a rubbing of the maker\'s mark' },
  // what comes out later: the crew after hours, the small weights, the card box, the letterbox, the side archive, the walking arch
  { id: 'lg_ors1', at: [14.4, -3.6], r: 1.2, face: N, label: 'Talk to Ors Flint' }, { id: 'lg_nessa1', at: [15.3, 9.6], r: 1.2, face: E, label: 'Talk to Nessa Wren' }, { id: 'lg_berrit1', at: [2.8, -9.4], r: 1.0, face: N, label: 'Talk to Berrit Coil' },
  { id: 'lg_ls_shoe', at: [7.7, 3.0], r: 0.8, face: W, label: 'Look at the small brass shoe' }, { id: 'lg_ls_mate', at: [-6.7, 4.2], r: 0.8, face: N, label: 'Look under the cradle' }, { id: 'lg_ls_scale', at: [4.7, 3.0], r: 0.8, face: E, label: 'Stand both shoes on the scale' },
  { id: 'lg_cards', at: [-2.6, 9.4], r: 0.9, face: N, label: 'Open the card box' }, { id: 'lg_letterbox', at: [-4.4, 11.9], r: 0.9, face: S, label: 'Look in the letterbox' }, { id: 'lg_rota', at: [0, -1.0], r: 0.9, face: S, label: 'Read the works rota' },
  { id: 'lg_archive', at: [16.8, 6.5], r: 1.0, face: E, label: 'Open the side archive' }, { id: 'lg_site1', at: [3.6, 11.2], r: 1.1, face: S, label: 'Look at the new walking arch' },
];
export const Z1: RoomDef = /* @__PURE__ */ (() => ({
  id: 'Z1', name: 'Chalk Landing', size: [36, 26], height: 5, entry: 'south',
  pads: [{ id: 'south', at: [0, 10.4], yaw: N }, { id: 'west', at: [-15.4, 0], yaw: E }, { id: 'east', at: [15.2, 0], yaw: W }, { id: 'stair', at: [0, -8.6], yaw: S }, { id: 'bunks', at: [9.4, -9.0], yaw: S }, { id: 'cradle', at: [-6, 6.4], yaw: N }],
  doors: [
    { id: 'lg_z1_arch', at: [0, 12.0], r: 1.5, face: S, label: 'Go up the freight arch to the mill siding', to: { room: 'Z0', pad: 'siding' }, pad: 'south' },
    { id: 'lg_z1_west', at: [-16.9, 0], r: 1.3, face: W, label: 'Go through the west grate', to: { room: 'Z2', pad: 'east' }, pad: 'west', open: s => !!fact(s, 'landingSafe'), shut: 'The west grate is latched from the other side. It has no handle here, only a slot where a load would pull it.' },
    { id: 'lg_z1_east', at: [16.9, 0], r: 1.3, face: E, label: 'Go through the seed gate', to: { room: 'Z3', pad: 'west' }, pad: 'east', open: s => !!fact(s, 'landingSafe'), shut: 'The seed gate is wired to the same latch as the grate. Neither moves while the cradle hangs.' },
    { id: 'lg_z1_hatch', at: [0, -10.7], r: 0.9, face: N, label: 'Try the evacuation hatch', to: { room: 'Z6', pad: 'hatch' }, pad: 'stair', open: s => !!fact(s, 'stairClear'), shut: 'The hatch above the stair is bolted on both sides. Someone has written UP, THEN OUT beside it.' },
  ],
  sockets: z1Sockets,
  solids: [
    at(0, 0, 2.2, 0.24, 2.3), // the dispatch board on its centre post
    { minX: -18, maxX: -8, minZ: -3.4, maxZ: -3.1, h: 3.2 }, { minX: -5, maxX: -2.2, minZ: -3.4, maxZ: -3.1, h: 3.2 }, { minX: -2.5, maxX: -2.2, minZ: -13, maxZ: -3.4, h: 3.2 }, // the pen
    at(-7.75, 2.5, 0.3, 0.3, 4.4), at(-4.25, 2.5, 0.3, 0.3, 4.4), // the hoist's legs
    at(-9.55, 4.45, 2.6, 0.5, 0.9), at(-4.05, 4.45, 2.2, 0.5, 0.95), // the rack of shoes, the two levers
    at(2.6, 5.8, 2.2, 0.8, 0.75), at(6.2, 3.0, 1.7, 0.75, 0.85), // the dry bench, the freight desk
    at(3.85, -4.4, 3.4, 0.4, 2.4), // the survey slab with the two marks
    at(-11, 0, 1.3, 1.0, 1.1), at(-2.6, 8.5, 0.5, 0.35, 1.3), // the west winch, the card box
    at(0, -11.15, 3.2, 0.7, 0.3), at(0, -11.85, 3.2, 0.7, 0.6), at(0, -12.6, 3.2, 0.8, 0.9), // three steps to the hatch
    at(7.2, -12, 2, 1.9, 1.9), at(10.6, -12, 2, 1.9, 1.9), at(14, -12, 2, 1.9, 1.9), // the bunks
    at(12.4, -6.8, 2.2, 0.8, 0.75), at(12.4, -5.9, 2.2, 0.35, 0.45), at(12.4, -7.7, 2.2, 0.35, 0.45), // the crew's table and benches
  ],
  lines: [{ id: 'z1', name: 'the freight line', a: { at: [-14.4, 8.8], y: 0, ring: [-14.4, 2.5, 9.3] }, b: { at: [-14.4, 1.9], y: 0, ring: [-14.4, 2.5, 1.4] } }],
  seams: [
    { id: 'z1_rail', at: [-8.6, 0.3, -6.4], text: 'A rail runs under the chalk behind the red grille. Something light goes up and down it.' },
    { id: 'z1_rota', at: [0, 1.5, 0.15], text: 'The dispatch board is hollow. There is a second board under the first.' },
    { id: 'z1_wall', at: [17.8, 1.2, 6.5], text: 'A hollow in the east wall, at a child\'s height.' },
  ],
  pipes: [], refuge: [{ minX: -4, maxX: 18, minZ: 6.6, maxZ: 13, h: 0 }],
}))();
/** The boxes that stand in a room now. `grille`: the bars are down; `parcel`: the box is on its pallet. */
export function solidsNow(def: RoomDef, now: { grille?: boolean; parcel?: boolean } = {}): Box2[] { return def.id === 'Z1' ? [...def.solids, ...(now.grille ? [Z1_GRILLE] : []), ...(now.parcel ? [Z1_PARCEL] : [])] : [...def.solids]; }

// ───────────── Z0 · the places above ground ─────────────
/** World metres. Each has its own spot clear of what was there: the hearth and first-aid table at home, the well's own
 *  water, the Spire's door and the map table, and the Old Mill's cellar door round the corner of the same building. */
export const Z0 = /* @__PURE__ */ (() => ({
  cup: { at: [-31.2, -4.3], r: 1.0, face: S, label: 'Look at the cup on the wall table' },
  sill: { at: [-30.0, -4.1], r: 0.7, face: S, label: 'Feel under the window sill' },
  rope: { at: [-1.75, -1.15], r: 0.95, face: E, label: 'Hold the slip against the well rope' },
  shelf: { at: [-34.0, 25.9], r: 1.0, face: N, label: 'Take the fork from the labelled shelf' },
  knock_1: { at: [-41.7, 60.15], r: 0.75, face: S, label: 'Tap the small striker' },
  knock_2: { at: [-42.6, 60.15], r: 0.75, face: S, label: 'Tap the middle striker' },
  knock_3: { at: [-43.5, 60.15], r: 0.75, face: S, label: 'Tap the large striker' },
  arch: { at: [-45.6, 59.9], r: 1.3, face: S, label: 'Go down through the freight arch' },
} as const satisfies Record<string, { at: readonly [number, number]; r: number; face: number; label: string }>))();
export type Z0Spot = keyof typeof Z0;
/** Where the freight arch lets you out, facing the road. */
export const SIDING = { at: [-45.6, 58.9] as [number, number], yaw: N, near: 9 };
export const ROOM_DEFS: Partial<Record<RoomId, RoomDef>> = { Z1 };
