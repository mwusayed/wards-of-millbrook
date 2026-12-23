// The Weight of Rain, G02 and G03: the six rooms past Chalk Landing as plans, in the same terms as map.ts. Metres from the floor's
// centre, north is -Z, east is +X. Every blow, step and hand uses these numbers; render/lowglass/halls.ts draws from them.
import type { GameState } from '../state';
import { fact } from './progress';
import type { Box2, Door, RoomDef, Socket, Solid } from './rooms';
import { hour } from '../state';
const N = 0, W = Math.PI / 2, S = Math.PI, E = -Math.PI / 2;
const at = (x: number, z: number, w: number, d: number, h: number, part?: string): Solid => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h, ...(part ? { part } : {}) });
const box = (minX: number, maxX: number, minZ: number, maxZ: number, h: number, part?: string): Solid => ({ minX, maxX, minZ, maxZ, h, ...(part ? { part } : {}) });
const sk = (id: string, x: number, z: number, r: number, face: number, label: string): Socket => ({ id: 'lg_' + id, at: [x, z], r, face, label });
const heels = (s: GameState) => !!fact(s, 'westHeel') && !!fact(s, 'eastHeel');
const HEELS = 'The lock takes two heels, one from each side of the works. It has room for both and patience for neither.';
/** Part boxes that come and go, by room, so the rules and the walls are the same objects. */
export const PARTS = /* @__PURE__ */ (() => ({
  stair: box(-16.2, -15.9, -8, -5, 3, 'stair'), resin: at(0, -8.1, 2.75, 0.3, 1.4, 'resin'),
  plank: box(-7.2, -5.6, -2.7, 0.7, 0.16, 'plank'), rail: box(14.1, 15.9, -3.5, 1.5, 0.35, 'rail'),
  bay: box(-2, 2, -4.2, -3.9, 2.6, 'bay'),
}))();
/** Gaps a person fits and the ox does not, and the ends of its hall. */
export const OX_KEEP: Box2[] = /* @__PURE__ */ (() => [box(-9.7, -8.3, 6.2, 6.5, 1), box(8.3, 9.7, 6.2, 6.5, 1), box(15.8, 16, -13, 6.5, 1), box(-16, -15.8, -13, 6.5, 1)])();

// ───────────── Z2 · Brake Hall ─────────────
export const Z2: RoomDef = /* @__PURE__ */ (() => ({
  id: 'Z2', name: 'Brake Hall', size: [44, 26], height: 5, entry: 'east',
  pads: [{ id: 'east', at: [18.9, 0], yaw: W }, { id: 'west', at: [-18.9, 0.8], yaw: E }, { id: 'lane', at: [0, 9.3], yaw: N }, { id: 'cage_e', at: [13.5, 8.4], yaw: N }, { id: 'cage_w', at: [-13.5, 8.4], yaw: N }],
  doors: [
    { id: 'lg_z2_east', at: [20.9, 0], r: 1.3, face: E, label: 'Go back through the grate to Chalk Landing', to: { room: 'Z1', pad: 'west' }, pad: 'east' },
    { id: 'lg_z2_west', at: [-20.9, 0.8], r: 1.3, face: W, label: 'Take the stair to the Weather Loft', to: { room: 'Z4', pad: 'south_w' }, pad: 'west', open: heels, shut: HEELS },
  ],
  sockets: [
    sk('ors2', 19.4, -4.9, 1.4, N, 'Talk to Ors Flint'), sk('tag2', 17.4, -6.2, 0.8, N, 'Take the brake tag from its hook'),
    sk('pawl_east', 7, -3.3, 0.9, N, 'Catch the east pawl'), sk('wheel_east', 7, -5.6, 0.9, S, 'Wind the east pawl\'s wheel (1 s)'), sk('pawl_west', -8, -3.3, 0.9, N, 'Catch the west pawl'), sk('wheel_west', -8, -5.6, 0.9, S, 'Wind the west pawl\'s wheel (1 s)'),
    sk('heel_west', -18.6, -7, 1.1, W, 'Take a rubbing of the western heel'), sk('windlass', -12, -5.4, 1.1, N, 'Look at the windlass'),
    sk('cage_in_e', 13.5, 10.6, 0.9, S, 'Pull the cage lever'), sk('cage_in_w', -13.5, 10.6, 0.9, S, 'Pull the cage lever'), sk('cage_call_e', 11.5, 10.4, 0.8, E, 'Call the cage'), sk('cage_call_w', -11.5, 10.4, 0.8, W, 'Call the cage'),
    sk('pull2', -15, 8.4, 0.9, W, 'Take the spare pull from its hook'), sk('post_e', 9.2, 11.8, 0.9, S, 'Ring the east relief post'), sk('post_w', -9.4, 11.8, 0.9, S, 'Ring the west relief post'),
    sk('cache2', 0, -9.6, 0.9, N, 'Look in the niche'), sk('plate_h2', 14.7, 4.6, 0.8, E, 'Take a rubbing of the maker\'s mark'), sk('gauge2', 18.6, 9.8, 1.0, S, 'Read the relief gauge'),
  ],
  solids: [
    box(-14, 14, -12.95, -10.7, 0.5), box(14, 14.7, -12.95, -10.7, 0.25), box(-14.7, -14, -12.95, -10.7, 0.25), // the dry catwalk and its steps
    at(-3.2, 3.4, 1.4, 1.4, 2.4), at(3.4, -3.4, 1.4, 1.4, 2.4), // two stone bosses by the track
    box(-16, -9.7, 6.2, 6.5, 1.1), box(-8.3, 8.3, 6.2, 6.5, 1.1), box(9.7, 16, 6.2, 6.5, 1.1), // the barrier along the service lane, with two gaps
    box(5.5, 8.5, -4.6, -4.3, 2.2), box(-9.5, -6.5, -4.6, -4.3, 2.2), // the pawls' shields: catch on the track side, wheel behind
    at(-12, -6.5, 1.8, 1.1, 1.2), // the windlass
    box(-22, -15.9, -3.2, -2.9, 3), box(-16.2, -15.9, -13, -8, 3), box(-16.2, -15.9, -5, -3.2, 3), at(-20.1, -7, 1.2, 1.4, 0.7), // the heel's alcove
    at(19.4, -6.2, 2.4, 0.8, 0.85), at(17.4, -7.1, 0.5, 0.3, 2.1), // Ors's bench and the tag post
    at(12.35, 10.5, 0.12, 2.3, 2.6), at(14.65, 10.5, 0.12, 2.3, 2.6), at(13.5, 11.7, 2.42, 0.12, 2.6), at(-12.35, 10.5, 0.12, 2.3, 2.6), at(-14.65, 10.5, 0.12, 2.3, 2.6), at(-13.5, 11.7, 2.42, 0.12, 2.6), // the cage's two docks
    at(-1.5, -9.25, 0.25, 2.3, 2.2), at(1.5, -9.25, 0.25, 2.3, 2.2), // a niche under the catwalk, shut by a resin stop
    at(18.6, 11.2, 1.6, 0.6, 1.3),
    box(-1.62, 1.62, -10.7, -10.4, 2.2), // the back of the niche: it is not to be stepped into off the catwalk
  ],
  cage: { name: 'the relief cage', docks: [[13.5, 10.5], [-13.5, 10.5]] },
  lines: [{ id: 'z2', name: 'the relief line', a: { at: [4, 11.2], y: 0, ring: [4.6, 2.5, 11.2] }, b: { at: [-3.6, 11.2], y: 0, ring: [-4.2, 2.5, 11.2] } }],
  seams: [{ id: 'z2_notch', at: [0, 0.8, -10.1], text: 'Something hollow under the catwalk, behind a stop of old resin.' }, { id: 'z2_heel', at: [-19.6, 0.6, -7], text: 'A stone in the west alcove rings like the cup at home.' }],
  pipes: [], refuge: [{ minX: -22, maxX: 22, minZ: 6.5, maxZ: 13, h: 0 }, { minX: 16, maxX: 22, minZ: -13, maxZ: 6.5, h: 0 }, { minX: -22, maxX: -16, minZ: -13, maxZ: 6.5, h: 0 }],
}))();

// ───────────── Z3 · Glass Orchard ─────────────
export const Z3_RACE: Box2 = { minX: -21, maxX: 21, minZ: -2.4, maxZ: 0.4, h: 0 };
export const Z3_POOLS = /* @__PURE__ */ (() => ({ north: [[6, -6], [10.6, -11]] as [[number, number], [number, number]], south: [[10, 4.2], [4.6, 4.8]] as [[number, number], [number, number]] }))();
export const POOL_R = 1.4;
export const Z3: RoomDef = /* @__PURE__ */ (() => ({
  id: 'Z3', name: 'Glass Orchard', size: [42, 34], height: 5.5, entry: 'west',
  pads: [{ id: 'west', at: [-18, 8], yaw: E }, { id: 'upper', at: [-18, -9], yaw: E }, { id: 'north', at: [18, -8.6], yaw: W }, { id: 'nursery', at: [12, 12.2], yaw: N }],
  doors: [
    { id: 'lg_z3_west', at: [-19.9, 8], r: 1.3, face: W, label: 'Go back through the seed gate to Chalk Landing', to: { room: 'Z1', pad: 'east' }, pad: 'west' },
    { id: 'lg_z3_upper', at: [-19.9, -9], r: 1.3, face: W, label: 'Take the dry footpath to Chalk Landing', to: { room: 'Z1', pad: 'east' }, pad: 'upper', open: s => !!fact(s, 'eastHeel'), shut: 'A gardeners\' gate, barred from the landing side. Somebody would have to know you got across.' },
    { id: 'lg_z3_north', at: [19.9, -8.6], r: 1.3, face: E, label: 'Take the wind stair to the Weather Loft', to: { room: 'Z4', pad: 'south_e' }, pad: 'north', open: heels, shut: HEELS },
  ],
  sockets: [
    sk('nessa3', -10.5, 10.3, 1.4, S, 'Talk to Nessa Wren'), sk('card3', -12.6, 10.4, 0.8, S, 'Read Nessa\'s card'),
    sk('gutter', -8.6, 4.8, 0.75, N, 'Swing the gutter'), sk('supply', -7.1, 4.8, 0.75, N, 'Open the supply'), sk('drain', -5.6, 4.8, 0.75, N, 'Pull the hand drain'), sk('plank', -4.1, 4.8, 0.75, N, 'Crank out the plank'),
    sk('heel_east', 13, -5.5, 1.1, N, 'Take a rubbing of the eastern heel'), sk('graft', 15.4, -5.6, 0.9, N, 'Take a graft from the root tray'), sk('seedtin', 16.6, 10.3, 0.8, N, 'Open the seed tin'),
    sk('shade_1', 10.4, 10.3, 0.65, N, 'Shutter 1'), sk('shade_2', 11.7, 10.3, 0.65, N, 'Shutter 2'), sk('shade_4', 13.0, 10.3, 0.65, N, 'Shutter 4'), sk('tray', 14.4, 10.3, 0.7, N, 'Turn the tray and stamp the card'), sk('lamp3', 9.0, 10.3, 0.7, N, 'Light the hand lamp'),
    sk('cache3', 18.6, -15.4, 0.9, N, 'Look behind the cloudy pane'), sk('plate_h3', -13.4, 2.4, 0.8, W, 'Take a rubbing of the maker\'s mark'), sk('gauge3', -16.6, 12.6, 1.0, S, 'Read the relief gauge'), sk('pots', 18.6, 14.0, 1.0, S, 'Look at the numbered pots'),
  ],
  solids: [
    at(-6.4, 3.9, 6.2, 0.5, 0.95), // the race's console
    at(13, -7.0, 5.6, 1.6, 0.95), // the root tray over the heel
    at(-10.5, 11.5, 2.8, 0.8, 0.85), at(-12.8, 11.6, 0.6, 0.4, 1.5), // Nessa's bench and card
    at(12.7, 9.2, 8.4, 0.7, 0.85), at(16.9, 9.2, 0.9, 0.7, 1.1), // the nursery bench and the dry rack
    box(16.5, 20.95, -16.95, -13.6, 1.15), // the high bed: its edge is a lip
    at(-12, -6.4, 6, 1.6, 0.7), at(-3, -9.5, 5, 1.6, 0.7), at(-4, 13.4, 6, 1.6, 0.7), // planted beds
    ...([[-14.5, -13.2], [-8.5, -14], [-2.5, -13.6], [4, -14.2], [-17.5, 3.2], [4.5, 13.6], [0.8, 8.2]] as const).map(([x, z]) => at(x, z, 0.6, 0.6, 5.5)), // trunks
    at(-16.6, 14.0, 1.6, 0.6, 1.3), at(18.6, 15.2, 3.4, 0.7, 0.6),
  ],
  slips: [{ id: 'race', box: Z3_RACE, name: 'the race' }],
  strips: [{ id: 'z3_rail', name: 'the race lip', top: PARTS.rail, lip: [15, 0.35, 1.2], pads: [[15, 2.7], [15, -4.4]] }],
  spills: [Z3_RACE, ...[...Z3_POOLS.north, ...Z3_POOLS.south].map(([x, z]) => box(x - POOL_R, x + POOL_R, z - POOL_R, z + POOL_R, 0.01))],
  lips: [{ id: 'z3_bed', top: box(16.5, 20.95, -16.95, -13.6, 1.15), dir: [0, -1] }],
  seams: [{ id: 'z3_name', at: [18.6, 1.6, -16.6], text: 'Behind the cloudy pane over the high bed, a hollow, and something carved in it.' }, { id: 'z3_heel', at: [13, 0.4, -7], text: 'Under the root tray: a weight cut like a heel.' }],
  pipes: [], refuge: [{ minX: -21, maxX: -11.5, minZ: 4.4, maxZ: 17, h: 0 }, { minX: 8.2, maxX: 21, minZ: 9.6, maxZ: 17, h: 0 }],
}))();

// ───────────── Z4 · Weather Loft ─────────────
export const Z4_PERCHES: [number, number][] = [[-8, -7], [-12, 1.5], [-3.6, -6.5]];
export const Z4: RoomDef = /* @__PURE__ */ (() => ({
  id: 'Z4', name: 'Weather Loft', size: [32, 32], height: 6, entry: 'south_w',
  pads: [{ id: 'south_w', at: [-8, 13.2], yaw: N }, { id: 'south_e', at: [8, 13.2], yaw: N }, { id: 'north', at: [0, -13.2], yaw: S }, { id: 'bench', at: [14.2, -11.6], yaw: W }],
  doors: [
    { id: 'lg_z4_sw', at: [-8, 14.9], r: 1.3, face: S, label: 'Take the stair down to the Brake Hall', to: { room: 'Z2', pad: 'west' }, pad: 'south_w' },
    { id: 'lg_z4_se', at: [8, 14.9], r: 1.3, face: S, label: 'Take the wind stair down to the Glass Orchard', to: { room: 'Z3', pad: 'north' }, pad: 'south_e' },
    { id: 'lg_z4_north', at: [0, -14.9], r: 1.3, face: N, label: 'Go down to the Wage Vault', to: { room: 'Z5', pad: 'south' }, pad: 'north', open: s => !!fact(s, 'trueLevel'), shut: 'The archive stair is under a wind chute that blows the wrong way. It will turn when the level is true and the account is made.' },
  ],
  sockets: [
    sk('seat_west', -2.2, 9.5, 0.6, N, 'Seat the western rubbing at 2'), sk('wipe', -1.1, 9.5, 0.55, N, 'Wipe the bar'), sk('vane', 0, 9.5, 0.55, N, 'Turn the centre vane'), sk('level', 1.1, 9.5, 0.55, N, 'Mark the level'), sk('seat_east', 2.2, 9.5, 0.6, N, 'Seat the eastern rubbing at 6'),
    sk('berrit4', -2.0, -9.3, 1.2, N, 'Talk to Berrit Coil'), sk('table4', 0.8, -9.3, 0.9, N, 'Read the deposition on the table'),
    sk('handvane', 5.0, 4.2, 0.9, N, 'Swing the hand vane'), sk('mirror_1', 8, -7.2, 0.8, S, 'Turn the first mirror'), sk('mirror_2', 13.2, -6, 0.8, W, 'Turn the second mirror'), sk('flag', 12, -9.3, 0.8, N, 'Stand on the rear pad and pull the test cord'), sk('lantern4', 9.4, -10.6, 0.8, N, 'Light the bench lantern'), sk('request', 14.6, -9.3, 0.8, N, 'Read the mechanic\'s request'),
    sk('shutter4', -14.6, -9.4, 0.9, W, 'Open shutter four'), sk('plate_h4', -14.6, -3.4, 0.8, W, 'Take a rubbing of the maker\'s mark'), sk('gauge4', 13.8, 9.8, 1.0, E, 'Read the relief gauge'), sk('correction', 4.6, -13.2, 0.9, N, 'Read the posted correction'),
  ],
  solids: [
    at(0, 0, 0.9, 0.9, 5), at(0, 8.5, 5.4, 0.6, 1.0), // the great vane's post, the horizon bar
    at(-0.4, -10.4, 3.4, 1.0, 0.8), at(5.0, 3.4, 0.5, 0.5, 1.3), // Berrit's table, the hand vane
    box(5.2, 15.95, -2.9, -2.6, 2.8), box(5.2, 5.5, -8.8, -2.9, 2.8), // the screen round the mirror bench
    at(8, -6, 0.5, 0.5, 1.2), at(12, -6, 0.5, 0.5, 1.2), at(12, -10.4, 2.8, 0.7, 0.85), at(15.2, -10.4, 0.9, 0.5, 1.3), // two mirrors, the rear bench, the notice
    box(-15.95, -12, 6, 10, 1.2), box(-12, -11.3, 6, 10, 0.8), box(-11.3, -10.6, 6, 10, 0.4), // the high dock with its stair
    at(3.2, -4.6, 1.2, 1.2, 2.4), at(-6.4, 3.6, 1.2, 1.2, 2.4), // two sail lockers to stand behind
    at(15.2, 9.8, 0.6, 1.6, 1.3),
  ],
  chutes: [{ id: 'z4_drop', box: box(-15.95, -10.6, 2.4, 6.6, 0) }],
  seams: [{ id: 'z4_stop', at: [-15.6, 2.2, -9.4], text: 'The fourth shutter on the west wall is hollow behind.' }, { id: 'z4_scale', at: [0, 1.1, 8.5], text: 'The bar has been planed. There were other numbers under these.' }],
  pipes: [], refuge: [{ minX: -16, maxX: 16, minZ: 10.4, maxZ: 16, h: 0 }, { minX: 5.5, maxX: 16, minZ: -16, maxZ: -2.6, h: 0 }],
}))();

// ───────────── Z5 · Wage Vault ─────────────
/** Past this line the Rest Keeper wakes, once the stop is in its notch. */
export const Z5_STRIP = 2.6;
export const Z5: RoomDef = /* @__PURE__ */ (() => ({
  id: 'Z5', name: 'Wage Vault', size: [40, 30], height: 5.5, entry: 'south',
  pads: [{ id: 'south', at: [0, 12.2], yaw: N }, { id: 'alcove', at: [-17, 9.4], yaw: E }, { id: 'plate', at: [0, -11.6], yaw: N }],
  doors: [
    { id: 'lg_z5_south', at: [0, 13.9], r: 1.3, face: S, label: 'Go up to the Weather Loft', to: { room: 'Z4', pad: 'north' }, pad: 'south' },
    { id: 'lg_z5_west', at: [-18.9, 9.4], r: 1.3, face: W, label: 'Take the refuge passage to Hanging Row', to: { room: 'Z6', pad: 'south' }, pad: 'alcove', open: s => !!fact(s, 'restDay'), shut: 'The refuge passage is wedged. The wedge is part of the machine: while that turns, this does not.' },
  ],
  sockets: [
    sk('payroll', -2.8, 5.4, 0.7, N, 'Read the payroll strip'), sk('wagewheel', -1.3, 5.4, 0.65, N, 'Turn the wage wheel'), sk('pin5', 0, 5.4, 0.6, N, 'Push in the pin'), sk('stop5', 1.3, 5.4, 0.65, N, 'Draw the brass stop'),
    sk('rel_west', -11, -4, 1.0, W, 'Wind the west release (1 s)'), sk('rel_east', 11, -4, 1.0, E, 'Wind the east release (1 s)'), sk('tebb', 0, -13.4, 1.1, N, 'Read Tebb\'s plate'),
    sk('drawer', 1.4, 2.6, 0.8, N, 'Open the brass drawer'), sk('sheet_a', 12.4, -9.4, 0.8, N, 'Read the first wage sheet'), sk('sheet_b', 15.4, -9.4, 0.8, N, 'Read the second wage sheet'), sk('stool', 16.6, 8.6, 1.0, E, 'Look at the archive stool'), sk('plate_h7', -16.6, -9.4, 0.9, N, 'Take a rubbing of the maker\'s mark'),
  ],
  solids: [
    at(0, 0.6, 5.2, 1.6, 1.1), at(-0.8, 4.4, 5.4, 0.7, 1.2), // the pay desk, the wage wheel's bench
    at(-6.4, -0.6, 1.2, 1.2, 5.5), at(6.4, -0.6, 1.2, 1.2, 5.5), at(-6.4, -8.6, 1.2, 1.2, 5.5), at(6.4, -8.6, 1.2, 1.2, 5.5), // four columns
    at(-12.1, -4, 0.6, 1.6, 1.6), at(12.1, -4, 0.6, 1.6, 1.6), // the two releases
    box(-13.1, -12.8, 6.9, 15, 3), box(-20, -16, 3.6, 3.9, 3), // the refuge alcove
    at(14, -11.2, 5.2, 1.2, 2.6), at(17.8, 8.6, 0.8, 1.4, 0.9), at(-16.6, -10.6, 0.8, 0.4, 1.4),
  ],
  seams: [{ id: 'z5_wage', at: [-0.8, 1.2, 4.5], text: 'Under the strip: three beats, and the same three again. Then a gap where a seventh should be.', trace: [3, 3] }, { id: 'z5_dinner', at: [1.4, 0.7, 1.5], text: 'The brass drawer in the pay desk is not locked. It is stuck.' }],
  pipes: [], refuge: [{ minX: -12.8, maxX: 20, minZ: 5.6, maxZ: 15, h: 0 }, { minX: -20, maxX: -12.8, minZ: 3.9, maxZ: 15, h: 0 }],
}))();

// ───────────── Z6 · Hanging Row ─────────────
export const Z6: RoomDef = /* @__PURE__ */ (() => ({
  id: 'Z6', name: 'Hanging Row', size: [48, 38], height: 6, entry: 'south',
  pads: [{ id: 'south', at: [10, 16.2], yaw: N }, { id: 'hatch', at: [-8, 16.2], yaw: N }, { id: 'north', at: [0, -16.0], yaw: S, behind: 'bay' }, { id: 'jack', at: [2.6, 14.2], yaw: N }],
  doors: [
    { id: 'lg_z6_south', at: [10, 17.9], r: 1.3, face: S, label: 'Go back to the Wage Vault', to: { room: 'Z5', pad: 'alcove' }, pad: 'south' },
    { id: 'lg_z6_hatch', at: [-8, 17.9], r: 1.3, face: S, label: 'Go down through the hatch to Chalk Landing', to: { room: 'Z1', pad: 'stair' }, pad: 'hatch', open: s => !!fact(s, 'stairClear'), shut: 'The evacuation hatch is bolted until the stair is clear. It opens for everyone or for nobody.' },
    { id: 'lg_z6_north', behind: 'bay', at: [0, -17.9], r: 1.3, face: N, label: 'Go on to the Governor', to: { room: 'Z7', pad: 'south' }, pad: 'north', open: s => !!fact(s, 'stairClear'), shut: 'A round door with no handle. The noise behind it is very even.' },
    { id: 'lg_z6_ladder', behind: 'bay', at: [21.6, -16.6], r: 1.2, face: N, label: 'Climb down the retreat ladder to Chalk Landing', to: { room: 'Z1', pad: 'stair' }, pad: 'north', open: s => !!fact(s, 'stairClear'), shut: 'A ladder down, tied up out of the way. The knot is on this side. Clear the stair first, says the card, so there is somewhere to land.' },
  ],
  sockets: [
    sk('ors6', 3.4, 12.4, 1.2, N, 'Talk to Ors Flint'), sk('nessa6', 5.6, -5.8, 1.2, N, 'Talk to Nessa Wren'), sk('jack', 0, 12.5, 1.0, N, 'Pin the fourth rope to the stair'),
    sk('home_bell', -6.6, 9.7, 0.75, N, 'Take Bell\'s rope'), sk('home_cobb', -5.0, 9.7, 0.75, N, 'Take Cobb\'s rope'), sk('home_reed', -3.4, 9.7, 0.75, N, 'Take Reed\'s rope'), sk('dock_west', -12, 5.6, 1.1, N, 'Send it to this dock'), sk('dock_middle', 0, 5.6, 1.1, N, 'Send it to this dock'), sk('dock_east', 12, 5.6, 1.1, N, 'Send it to this dock'),
    sk('drain5', 17.6, 9.0, 0.9, E, 'Close the service shutter on the causeway'), sk('drain6', 3.6, -2.9, 0.9, N, 'Close the service shutter on the bay'),
    sk('cold_stroke', -15.4, -8.2, 0.7, N, 'Pull the cold drain (one stroke)'), sk('cold_clamp', -14, -8.2, 0.65, N, 'Clamp the cold needle'), sk('cold_back', -12.6, -8.2, 0.7, N, 'Refill the cold bed one step'), sk('warm_stroke', 12.6, -8.2, 0.7, N, 'Work the warm bellows (one stroke)'), sk('warm_clamp', 14, -8.2, 0.65, N, 'Clamp the warm needle'), sk('warm_back', 15.4, -8.2, 0.7, N, 'Bleed the warm bed one step'),
    sk('safe6', 0, -6.0, 0.9, N, 'Read the pressure at the safe post'), sk('cock', -19.2, 12.6, 0.8, N, 'Cock the practice hammer'), sk('catch', -16.8, 12.6, 0.8, N, 'Ease the marked rope'), sk('tread', 2.4, 10.2, 0.8, N, 'Look through the cleared stair'), sk('watch', -20.8, 9.4, 0.9, W, 'Read the practice card'),
    sk('cache6', 21.4, 9.2, 0.9, E, 'Look at the height marks on the pillar'), sk('plate_h5', 20.2, 3.0, 0.8, E, 'Take a rubbing of the maker\'s mark'), sk('plate_h6', -20.4, -13.4, 0.8, W, 'Take a rubbing of the maker\'s mark'), sk('gauge6', -20.6, 4.0, 1.0, W, 'Read the relief gauge'),
  ],
  solids: [
    at(0, 11.4, 1.8, 0.9, 1.3), at(-5, 8.8, 5.2, 0.5, 1.05), // the jack, the rack of home plaques
    at(-12, 4.6, 2.6, 0.5, 2.6), at(0, 4.6, 2.6, 0.5, 2.6), at(12, 4.6, 2.6, 0.5, 2.6), // three docks
    box(-24, -2, -4.2, -3.9, 2.6), box(2, 24, -4.2, -3.9, 2.6), // the wall of the north bay, and its gate
    at(-14, -9.5, 4.6, 1.4, 1.1), at(14, -9.5, 4.6, 1.4, 1.1), at(0, -7.0, 0.7, 0.5, 1.3), // cold bed, warm bed, the safe post
    at(-6.5, -12.5, 1.2, 1.2, 6), at(6.5, -12.5, 1.2, 1.2, 6), at(-7, 0.6, 1.2, 1.2, 6), at(7, 0.6, 1.2, 1.2, 6), // pillars
    at(-18, 11.4, 1.8, 1.0, 2.6), box(-21.6, -15.4, 7.2, 7.4, 1.0), // the practice press behind its rail
    box(19, 23.95, 6, 12, 1.15), // the high step at the east end: a lip, and a drop
    at(2.4, 9.0, 1.6, 1.0, 0.6), at(-21.6, 4.0, 0.6, 1.6, 1.3),
  ],
  lips: [{ id: 'z6_step', top: box(19, 23.95, 6, 12, 1.15), dir: [1, 0] }], chutes: [{ id: 'z6_drop', box: box(17.4, 23.95, 2.6, 6.6, 0) }],
  lines: [{ id: 'z6', name: 'the row line', a: { at: [-11, 14.4], y: 0, ring: [-10.4, 2.5, 14.4] }, b: { at: [-18.4, 14.4], y: 0, ring: [-19, 2.5, 14.4] } }],
  spills: [box(-17, -11, -8.4, -6.6, 0.01), box(11, 17, -8.4, -6.6, 0.01)],
  seams: [{ id: 'z6_tread', at: [2.4, 0.5, 9.0], text: 'One tread of the stair is loose, and there is paper under it.' }], pipes: [], refuge: [{ minX: -24, maxX: 24, minZ: 6.6, maxZ: 19, h: 0 }],
}))();

// ───────────── Z7 · The Governor ─────────────
export const Z7_SAFE = 11.4;
export const Z7: RoomDef = /* @__PURE__ */ (() => ({
  id: 'Z7', name: 'The Governor', size: [38, 38], height: 7, entry: 'south',
  pads: [{ id: 'south', at: [0, 16.2], yaw: N }],
  doors: [{ id: 'lg_z7_south', at: [0, 17.9], r: 1.3, face: S, label: 'Go back to Hanging Row', to: { room: 'Z6', pad: 'north' }, pad: 'south' }],
  sockets: [
    sk('chain', -4.6, 13.2, 0.9, N, 'Pull the warning chain'), sk('gear', 6.4, 13.2, 0.9, N, 'Engage the reduction gear'), sk('gov_west', -10.7, 5.4, 0.95, E, 'Work the west brake'), sk('gov_north', 0, -11.0, 0.95, S, 'Work the north brake'), sk('gov_east', 10.7, 5.4, 0.95, W, 'Work the east brake'),
    sk('out_orchard', -1.3, 13.6, 0.6, N, 'The Orchard outlet'), sk('out_rota', 0, 13.6, 0.6, N, 'The Rota outlet'), sk('out_cut', 1.3, 13.6, 0.6, N, 'The Cut'), sk('sk_orchard', -8.4, 16.8, 0.65, S, 'Read the first outlet sketch'), sk('sk_rota', -7.0, 16.8, 0.65, S, 'Read the second outlet sketch'), sk('sk_cut', -5.6, 16.8, 0.65, S, 'Read the third outlet sketch'),
    sk('slot4', -13.4, 13.4, 0.9, N, 'Close the kite\'s slot'), sk('slot6', 13.4, 13.4, 0.9, N, 'Close the clerk\'s slot'), sk('veya7', 2.6, 15.5, 0.9, N, 'Talk to Veya Marr'), sk('hook', 3.8, 16.8, 0.9, S, 'Look at the outside hook'), sk('model', 0, 3.4, 1.2, N, 'Look into the stopped hub'), sk('model7', 9.0, 16.8, 0.9, S, 'Look at the model of the governor'),
  ],
  solids: [
    at(0, 0, 3.2, 3.2, 3.4), at(-9.3, 4.7, 1.0, 2.0, 2.6), at(0, -9.6, 2.4, 0.9, 2.6), at(9.3, 4.7, 1.0, 2.0, 2.6), // the hub, and a brake post on each side of it
    at(0, 12.5, 4.4, 0.8, 0.95), at(-4.6, 12.4, 0.4, 0.4, 2.8), at(6.4, 12.4, 1.4, 0.6, 1.4), at(-13.4, 12.5, 1.2, 0.6, 1.6), at(13.4, 12.5, 1.2, 0.6, 1.6), // the choice desk, the chain, the gear, two slots
    at(-14.5, -6, 1.6, 1.6, 7), at(14.5, -6, 1.6, 1.6, 7), at(-9, -14, 1.6, 1.6, 7), at(9, -14, 1.6, 1.6, 7), // four alcove pillars
  ],
  seams: [{ id: 'z7_hub', at: [0, 1.6, 1.8], text: 'Three weights, one over another. The lowest hangs on the west brake, the next on the north, the last on the east.' }], pipes: [], refuge: [{ minX: -19, maxX: 19, minZ: Z7_SAFE, maxZ: 19, h: 0 }],
}))();
/** Where each machine goes about its work, and what it hides behind. Checked against the walls by tests/lowglass_works.test.ts. */
export const ROUNDS = /* @__PURE__ */ (() => ({
  ox: [[10, 0], [-10, 0]], z2hound: [[10, -5.6], [13, -8.4]], z4hound: [[-9.6, -3.4], [-12.6, -6.4]], keeper: [[0, -5]], tender: [[3.4, 1.6], [-10, 1.4], [11, 1.8]], z6hound: [[-14, 0], [-17, 2.4]],
  clerk: [[9.4, -7], [11, -13.4]], clerkHides: [[8.6, -14], [4.4, -13.6]], z7kite: [[-13.5, 1], [-12.5, -9.5], [13.5, 1]], z7clerk: [[13, 8.6], [13.6, 0]], z7hides: [[14.6, -8.2]],
} as Record<string, [number, number][]>))();
/** Where a settled one stands when you come back, out of everybody's way. */
export const AT_REST = /* @__PURE__ */ (() => ({ ox: box(9.6, 11.0, -9.6, -7.2, 1.5), keeper: box(-0.9, 0.9, -7.4, -5.6, 2.4) }))();
export const WORK_ROOMS = /* @__PURE__ */ (() => ({ Z2, Z3, Z4, Z5, Z6, Z7 }))();
/** The Rota outlet shuts the quick cage from 20:00 to 06:00. It never shuts anyone in. */
export const cageRests = (s: GameState, outlet: number) => outlet === 2 && (hour(s) >= 20 || hour(s) < 6);
export type { Door };
