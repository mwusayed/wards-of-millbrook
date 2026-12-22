// Stage B (P22, P23): the Westmarch and southern-coast homes as data, built the way P21 built the Eastern Reach's
// (render/east-homes.ts): existing open houses kept exactly as west.ts and south.ts build them, furnished with the shared
// home kit. Who lives where is where the source puts each resident at 02:00 (playcanvas/audit/P22_WEST.md,
// P23_SOUTH.md). Pure: no three.js.
import { cottage, type HomeLayout } from './homekit';

// Include Osric's jetty (-309) and a walker's approach on both sides of Cadoc's road waypoint (-236).
export const WEST_FLOORS = { 'west-fernhollow': { x0: -311, x1: -234, z0: -30, z1: 60 } } as const;
export const SOUTH_FLOORS = { 'south-gullhaven': { x0: -24, x1: 156, z0: 300, z1: 392 } } as const;

const kept = (id: string, name: string, floor: string, shell: { minX: number; maxX: number; minZ: number; maxZ: number; h: number },
  door: { side: 'n' | 's' | 'e' | 'w'; at: number; width: number }, residents: string[]): HomeLayout =>
  cottage({ id, name, kind: 'kept', floor, shell, door, residents, span: 7.7 });

export const WEST_HOMES: Record<string, HomeLayout> = {
  // Gammer Thrush's cottage is not here: the source already furnishes it as her workroom (a 5 m bench, the chest she sits
  // by at night), so a bed means rearranging it (owner decision D22-2).
  // west.ts: house('A cottage', -296, -290, 26, 32, { doors: [['e', 29, 1.3]], h: 3.0 }). Marra and Ebba are both inside it at
  // 02:00 in the source; no relationship between them is stated, and none is written here.
  hh_quill: kept('hh_quill', 'A cottage', 'west-fernhollow', { minX: -296, maxX: -290, minZ: 26, maxZ: 32, h: 3.0 }, { side: 'e', at: 29, width: 1.3 }, ['marra', 'ebba']),
  // west.ts: house('A cottage', -252, -246, 22, 28, { doors: [['w', 25, 1.3]], h: 3.0 }), across the lane from Crake's smithy
  hh_crake: kept('hh_crake', 'A cottage', 'west-fernhollow', { minX: -252, maxX: -246, minZ: 22, maxZ: 28, h: 3.0 }, { side: 'w', at: 25, width: 1.3 }, ['tobin']),
};

export const SOUTH_HOMES: Record<string, HomeLayout> = {
  // south.ts: the Gullhaven cottages, house('Cottage', ..., { doors: [['s', x, 1.2]], h: 3.0 }). Pairs share a cottage where
  // the source puts both inside it at 02:00; no relationship is written for them.
  hh_calloway: kept('hh_calloway', 'Cottage', 'south-gullhaven', { minX: 58, maxX: 64, minZ: 322, maxZ: 328, h: 3.0 }, { side: 's', at: 61, width: 1.2 }, ['bree', 'lowdy']),
  hh_vosper: kept('hh_vosper', 'Cottage', 'south-gullhaven', { minX: 68, maxX: 74, minZ: 320, maxZ: 326, h: 3.0 }, { side: 's', at: 71, width: 1.2 }, ['jago']),
  hh_kitto: kept('hh_kitto', 'Cottage', 'south-gullhaven', { minX: 98, maxX: 104, minZ: 322, maxZ: 328, h: 3.0 }, { side: 's', at: 101, width: 1.2 }, ['morwenna']),
  hh_marrow: kept('hh_marrow', 'Cottage', 'south-gullhaven', { minX: 108, maxX: 114, minZ: 324, maxZ: 330, h: 3.0 }, { side: 's', at: 111, width: 1.2 }, ['marrow', 'pasco']),
  hh_polgreen: kept('hh_polgreen', 'Cottage', 'south-gullhaven', { minX: 126, maxX: 132, minZ: 328, maxZ: 334, h: 3.0 }, { side: 's', at: 129, width: 1.2 }, ['nan', 'tegen']),
  // The Keeper's cottage is not here: the source furnishes it (the table Trewin sits at by night stands where a bed would go;
  // owner decision D23-2).
};
