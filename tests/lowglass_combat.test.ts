// The Weight of Rain, E01: what happens when a blow lands. Dodge, then Return Plate (MX03), then Stone Ward, then difficulty; one
// hit per token; cover before the body. No browser: numbers in, numbers out.
import './lowglass_helpers';
import assert from 'node:assert/strict';
import { Plate, PLATE, resolve, struck, type Hit, type Defence } from '../src/sim/lowglass/combat';
import type { Box2 } from '../src/sim/lowglass/rooms';
let n = 0; const ok = (name: string, f: () => void) => { f(); n++; console.log('ok   ' + name); };
const bearing = (deg: number, r = 2): [number, number] => { const a = deg * Math.PI / 180; return [r * Math.sin(a), -r * Math.cos(a)]; };   // from straight ahead when looking north
const hit = (o: Partial<Hit> = {}): Hit => ({ token: 'g/hound/1/lunge/player', amount: 24, from: bearing(0), kind: 'melee', light: true, ...o });
const up = (tick = 100) => { const p = new Plate(); p.raise(tick, 0); return p; };
const def = (o: Partial<Defence> = {}): Defence => ({ dodging: false, ward: 0, taken: 1, plate: null, ...o });

ok('the plate is up for 24 ticks after it lands: 1 to 6 perfect, 7 to 24 late, then down', () => {
  const p = up(); assert.equal(p.state(100), null); for (const [t, s] of [[101, 'perfect'], [106, 'perfect'], [107, 'late'], [124, 'late'], [125, null]] as const) assert.equal(p.state(t), s, String(t)); assert.equal(PLATE.active, 24); assert.equal(PLATE.perfect, 6);
});
ok('it covers 110 degrees in front, by where the blow comes from and the way you faced as it went up: 54.5 yes, 55.5 no, behind no', () => {
  for (const [d, yes] of [[54.5, true], [-54.5, true], [55.5, false], [-55.5, false], [180, false]] as const) assert.equal(up().covers([0, 0], bearing(d)), yes, String(d)); const p = new Plate(); p.raise(0, Math.PI / 2); assert(p.covers([5, 5], [3, 5])); assert.equal(p.covers([5, 5], [7, 5]), false);
});
ok('a late plate takes 18 of a 24 hit and leaves 6 for the ward, once; the ward takes what is left before difficulty', () => {
  const p = up(); let r = resolve(hit(), 110, [0, 0], def({ plate: p, ward: 0, taken: 1.25 })); assert.deepEqual([r.plate, r.ward, r.taken, r.outcome], [18, 0, 7.5, 'late']); r = resolve(hit({ token: 'second' }), 111, [0, 0], def({ plate: p })); assert.equal(r.outcome, 'hit'); assert.equal(r.taken, 24);
  r = resolve(hit(), 110, [0, 0], def({ plate: up(), ward: 30 })); assert.deepEqual([r.plate, r.ward, r.taken], [18, 6, 0]); r = resolve(hit({ amount: 12 }), 110, [0, 0], def({ plate: up(), ward: 30 })); assert.deepEqual([r.plate, r.ward, r.taken], [12, 0, 0]);
});
ok('perfect: a light blow is stopped and its striker thrown off; a bolt goes back at 16, once; a heavy blow is only blunted', () => {
  let r = resolve(hit(), 103, [0, 0], def({ plate: up(), ward: 30 })); assert.deepEqual([r.taken, r.ward, r.outcome, r.interrupt, r.reflect], [0, 0, 'perfect', true, 0]);
  r = resolve(hit({ kind: 'bolt', amount: 15 }), 103, [0, 0], def({ plate: up() })); assert.deepEqual([r.taken, r.outcome, r.interrupt, r.reflect], [0, 'perfect', false, 16]);
  r = resolve(hit({ light: false }), 103, [0, 0], def({ plate: up() })); assert.deepEqual([r.outcome, r.plate, r.taken], ['late', 18, 6]); r = resolve(hit({ kind: 'bolt', returned: true }), 103, [0, 0], def({ plate: up() })); assert.equal(r.reflect, 0, 'never back and forth');
});
ok('a dodge comes first and costs neither plate nor ward; an area hit, or one from behind, passes the plate', () => {
  const p = up(); let r = resolve(hit(), 103, [0, 0], def({ dodging: true, plate: p, ward: 30 })); assert.deepEqual([r.taken, r.ward, r.plate, r.outcome], [0, 0, 0, 'dodged']); assert.equal(p.state(103), 'perfect');
  r = resolve(hit({ kind: 'area' }), 103, [0, 0], def({ plate: p })); assert.equal(r.taken, 24); assert.equal(p.state(103), 'perfect'); r = resolve(hit({ from: bearing(180) }), 103, [0, 0], def({ plate: p, ward: 10 })); assert.deepEqual([r.outcome, r.ward, r.taken], ['hit', 10, 14]); r = resolve(hit({ from: null }), 103, [0, 0], def({ plate: p })); assert.equal(r.taken, 24);
});
ok('with nothing up, a blow is exactly the game\'s own: ward, then difficulty', () => { for (const [amount, ward, taken] of [[24, 0, 0.75], [24, 10, 1], [10, 30, 1.25]] as const) { const r = resolve(hit({ amount }), 5, [0, 0], def({ ward, taken })); assert.equal(r.ward, Math.min(ward, amount)); assert.equal(r.taken, (amount - Math.min(ward, amount)) * taken); assert.equal(r.outcome, 'hit'); } });
ok('cover comes before the body: a door or a grille between you stops a blow; beside or behind you it does not', () => {
  const door: Box2 = { minX: -1, maxX: 1, minZ: -1.2, maxZ: -1, h: 3 }; assert.equal(struck([0, 0, -2], [0, 0, 0], 0, 2.4, [door]), false); assert.equal(struck([0, 0, -2], [0, 0, 0], Math.PI, 2.4, []), true); assert.equal(struck([0, 0, -2], [0, 0, 0], Math.PI, 1.6, []), false, 'out of reach'); assert.equal(struck([0, 0, -2], [0, 0, 0], 0, 2.4, []), false, 'facing away'); assert.equal(struck([0, 0, -2], [0, 0, 0], Math.PI, 2.4, [{ ...door, minZ: 1, maxZ: 1.2 }]), true);
});
console.log(n + ' passed');
