// TEST CELL (labelled): a throwaway two-pad room for B02's lifecycle checks. Never part of the game.
import type { RoomDef } from '../src/sim/lowglass/rooms';
export const CELL: RoomDef = {
  id: 'Z1', name: 'Test cell', size: [12, 8], height: 3, entry: 'near', refuge: [],
  pads: [{ id: 'near', at: [-3, 0], yaw: -Math.PI / 2 }, { id: 'far', at: [3, 0], yaw: Math.PI / 2 }],
  doors: [{ id: 'lg_cell_out', at: [-5.2, 0], r: 1.4, face: Math.PI / 2, label: 'Back outside', to: { room: 'Z0', pad: 'siding' }, pad: 'near' }],
  sockets: [{ id: 'lg_cell_peg', at: [3, -2.4], r: 1.3, face: 0, label: 'A test peg' }],
  solids: [{ minX: -1, maxX: 1, minZ: -3.9, maxZ: -1.2, h: 2.4 }],
};
// TEST ROOM (labelled) for C01: a chalk block with a lip, the same block with a wall behind it, and one 7 m line with a kerb under it.
const block = (x: number, back: number): RoomDef['solids'] => [{ minX: x, maxX: x + 3, minZ: -5, maxZ: -2, h: 1.1 }, ...(back ? [{ minX: x, maxX: x + 3, minZ: -5, maxZ: -2 - back, h: 3 }] : [])];
export const GYM: RoomDef = {
  id: 'Z1', name: 'Test room', size: [22, 14], height: 4.2, entry: 'near', refuge: [],
  pads: [{ id: 'near', at: [-3, 5], yaw: 0 }, { id: 'east', at: [8, 5], yaw: 0 }],
  doors: [{ id: 'lg_cell_out', at: [-10, 5], r: 1.4, face: Math.PI / 2, label: 'Back outside', to: { room: 'Z0', pad: 'siding' }, pad: 'near' }],
  sockets: [], solids: [...block(1, 0), ...block(6, 0.3), { minX: -4.6, maxX: -3.8, minZ: 2, maxZ: 4, h: 0.12 }],
  lips: [{ id: 'clear', top: { minX: 1, maxX: 4, minZ: -5, maxZ: -2, h: 1.1 }, dir: [0, -1] }, { id: 'walled', top: { minX: 6, maxX: 9, minZ: -5, maxZ: -2, h: 1.1 }, dir: [0, -1] }],
  lines: [{ id: 'gym', name: 'the test line', a: { at: [-8, 3], y: 0, ring: [-8.4, 2.4, 3] }, b: { at: [-1, 3], y: 0, ring: [-0.6, 2.4, 3] } }],
};
