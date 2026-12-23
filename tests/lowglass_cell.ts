// TEST CELL (labelled): a throwaway two-pad room for B02's lifecycle checks. Never part of the game.
import type { RoomDef } from '../src/sim/lowglass/rooms';
export const CELL: RoomDef = {
  id: 'Z1', name: 'Test cell', size: [12, 8], height: 3, entry: 'near', refuge: [],
  pads: [{ id: 'near', at: [-3, 0], yaw: -Math.PI / 2 }, { id: 'far', at: [3, 0], yaw: Math.PI / 2 }],
  doors: [{ id: 'lg_cell_out', at: [-5.2, 0], r: 1.4, face: Math.PI / 2, label: 'Back outside', to: { room: 'Z0', pad: 'siding' }, pad: 'near' }],
  sockets: [{ id: 'lg_cell_peg', at: [3, -2.4], r: 1.3, face: 0, label: 'A test peg' }],
  solids: [{ minX: -1, maxX: 1, minZ: -3.9, maxZ: -1.2, h: 2.4 }],
};
