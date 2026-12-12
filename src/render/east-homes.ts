// Stage B (P21): the Eastern Reach homes as data. Each is an existing open house from east.ts, kept exactly as built
// (walls, doorway, roof, windows, floor) and furnished with the shared home kit (homekit.ts). Footprints and doorways are
// copied from east.ts, so no road, map point, quest place or dungeon moves. Pure: no three.js.
//
// Who lives where comes from the source itself: at 02:00 each of these residents stands in or beside this house
// (playcanvas/audit/P21_EAST.md, section 2). Everyone else in the Reach keeps the source schedule until the owner decides
// (section 3): the inn's keeper and lodgers (the player rents a bed there), the Lodge, the shrine and Tamsin's shop
// (a bed would take their public room), Tam, Oskar and Greta (no house in the source), and the two gate guards.
import { cottage, type HomeLayout } from './homekit';

/** P21: the Reach's navigation floors: Ashford, the Varley farm, the Thornwood clearing. No resident's day crosses them. */
export const EAST_FLOORS = {
  'east-ashford': { x0: 205, x1: 310, z0: -32, z1: 52 },
  'east-farm': { x0: 84, x1: 142, z0: -26, z1: 28 },
  'east-thornwood': { x0: 150, x1: 182, z0: -72, z1: -44 },
} as const;
export type EastFloor = keyof typeof EAST_FLOORS;

const kept = (id: string, name: string, floor: EastFloor, shell: { minX: number; maxX: number; minZ: number; maxZ: number; h: number },
  door: { side: 'n' | 's' | 'e' | 'w'; at: number; width: number }, residents: string[], tableAt?: number): HomeLayout =>
  // a home in a house wider than Millbrook's widest (7.7 m inside) is laid out in its first 7.7 m (P21 span)
  cottage({ id, name, kind: 'kept', floor, shell, door, residents, span: 7.7, ...(tableAt !== undefined ? { tableAt } : {}) });

export const EAST_HOMES: Record<string, HomeLayout> = {
  // east.ts: house('Varley farmhouse', 92, 101, -20, -11, { doors: [['s', 96.5, 1.6]] }), default height 3.6. Its hearth
  // (2.4 x 0.7 m, centred on x 96.5 against the back wall; the player's farm_hearth) stays: the table goes between the
  // beds and the hearth, centred 2.15 m from the beds' wall (x 94.3).
  hh_varley: kept('hh_varley', 'Varley farmhouse', 'east-farm', { minX: 92, maxX: 101, minZ: -20, maxZ: -11, h: 3.6 }, { side: 's', at: 96.5, width: 1.6 }, ['hobb', 'nell'], 2.15),
  // east.ts: house("Woodcutters' hut", c.x + 2, c.x + 8, c.z - 9, c.z - 3, { h: 3.0, doors: [['s', c.x + 5, 1.4]] }) with c = (166, -58)
  hh_woodcutters: kept('hh_woodcutters', "Woodcutters' hut", 'east-thornwood', { minX: 168, maxX: 174, minZ: -67, maxZ: -61, h: 3.0 }, { side: 's', at: 171, width: 1.4 }, ['ulric']),
  // the three Ashford houses the source puts Garrow, Ilse and Corwin beside at night
  hh_garrow: kept('hh_garrow', 'Ashford house', 'east-ashford', { minX: 278, maxX: 292, minZ: -24, maxZ: -14, h: 3.6 }, { side: 's', at: 285, width: 1.4 }, ['garrow']),
  hh_ilse: kept('hh_ilse', 'Ashford house', 'east-ashford', { minX: 230, maxX: 238, minZ: -22, maxZ: -10, h: 3.6 }, { side: 'e', at: -16, width: 1.4 }, ['ilse']),
  hh_hale: kept('hh_hale', 'Ashford house', 'east-ashford', { minX: 288, maxX: 296, minZ: -2, maxZ: 7, h: 3.6 }, { side: 's', at: 292, width: 1.4 }, ['corwin']),
  // eq3: Sela is "at the market square by day, her house by night"; the source also puts Kit inside this house every night.
  // No relationship between them is stated anywhere, and none is written here.
  hh_brask: kept('hh_brask', 'Ashford house', 'east-ashford', { minX: 232, maxX: 240, minZ: 36, maxZ: 44, h: 3.6 }, { side: 'n', at: 236, width: 1.4 }, ['sela', 'kit']),
};
