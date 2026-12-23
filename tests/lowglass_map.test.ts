// The Weight of Rain, G01: the plans themselves. Every room is sound with each of its gates open and shut, every pad, door and
// socket can be walked to, and the places above ground keep clear of what was already there.
import './lowglass_helpers';
import { fixture } from './lowglass_fix';
import assert from 'node:assert/strict';
import { faults, walkFrom, discClear, wayBack } from '../src/sim/lowglass/rooms';
import { moveFaults } from '../src/sim/lowglass/travel';
import { ROOM_DEFS, Z0, Z1, Z1_GRILLE, Z1_PALLET, SIDING, solidsNow } from '../src/sim/lowglass/map';
let n = 0; const ok = (name: string, f: () => void) => { f(); n++; console.log('ok   ' + name); };
const gap = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number) => Math.hypot(x - Math.max(b.minX, Math.min(x, b.maxX)), z - Math.max(b.minZ, Math.min(z, b.maxZ)));
ok('every plan is sound with its gates open and shut, and its lines work from both ends', () => { for (const d of Object.values(ROOM_DEFS)) for (const g of [false, true]) for (const p of [false, true]) assert.deepEqual([...faults(d!, solidsNow(d!, { grille: g, parcel: p })), ...moveFaults(d!, solidsNow(d!, { grille: g, parcel: p }))], []); });
ok('Chalk Landing: 36 by 26, its design anchors within a metre or so, every socket and bench reached from the arrival', () => {
  assert.deepEqual(Z1.size, [36, 26]); const from = Z1.pads.find(p => p.id === 'south')!.at, can = walkFrom(Z1, solidsNow(Z1), from); for (const s of [...Z1.sockets, ...Z1.doors]) assert(can(s.at[0], s.at[1], 0.5), s.id);
  assert(can(-10, -6), 'the pen is open'); const shut = walkFrom(Z1, solidsNow(Z1, { grille: true }), from); assert.equal(shut(-10, -6, 1), false, 'the grille closes it'); for (const s of [...Z1.sockets, ...Z1.doors]) assert(shut(s.at[0], s.at[1], 0.5), s.id + ' with the grille down');
});
ok('the way home is always open, and nothing in the refuge or by the arrival is behind the grille', () => { const s = fixture('after'); assert(wayBack(Z1, s)); assert(Z1.refuge.every(r => r.minZ > Z1_GRILLE.maxZ)); });
ok('no two things to use share a spot: from where you stand for one, it is the nearest', () => { for (const a of Z1.sockets) for (const b of Z1.sockets) if (a.id < b.id) assert(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) >= 0.8, a.id + ' ' + b.id); const k = Object.entries(Z0); for (const [i, a] of k) for (const [j, b] of k) if (i < j) assert(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) >= 0.85, i + ' ' + j); });
ok('bodies fit: a carrier (0.55 m) can go from the arch to the cradle, the bench, both gates and the stair', () => { const can = walkFrom(Z1, solidsNow(Z1), [0, 10.4], 0.55); for (const [x, z] of [[-6, 6.4], [2.6, 7.2], [-15.4, 0], [15.2, 0], [0, -8.6]]) assert(can(x, z, 0.5), `${x},${z}`); });
ok('above ground: clear of the hearth, the first-aid table, the well\'s water, its two marks, the Spire door, the map table and the mill door', () => {
  const old: [string, number, number, number][] = [['hearth', -32.7, -5.4, 1.7], ['medical', -28.5, -4.9, 1.3], ['chair', -31.2, -7.9, 1.3], ['well', 0, 1.6, 1.6], ['mbx_toolmark', 1.8, 0, 1.2], ['mbx_wellhook', -1.4, 0.6, 0.9], ['spire_door', -32.2, 22, 1.4], ['mbx_maptable', -27.4, 22.5, 1.2], ['mill_door', -41.5, 66, 1.4], ['mbx_m_stone', -39.2, 62, 1], ['mbx_f_junction', -38.2, 60.4, 1.1]];
  for (const [k, z] of Object.entries(Z0)) for (const [o, x, y, r] of old) assert(Math.hypot(z.at[0] - x, z.at[1] - y) > r, `${k} stands inside ${o}`);
  assert(Math.hypot(SIDING.at[0] - Z0.arch.at[0], SIDING.at[1] - Z0.arch.at[1]) < 1.3);
});
ok('the pallet is clear floor, and no gate drops on it', () => { assert(gap(Z1_GRILLE, (Z1_PALLET.minX + Z1_PALLET.maxX) / 2, (Z1_PALLET.minZ + Z1_PALLET.maxZ) / 2) > 2); assert(discClear(Z1, solidsNow(Z1), -6, 2.5, 0.4)); });
console.log(n + ' passed');
