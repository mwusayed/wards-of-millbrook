// The Weight of Rain, C01: the lip catch (TR1) and the fixed line (TR2), as rules. No browser, no body: positions in, positions out.
import './lowglass_helpers';
import assert from 'node:assert/strict';
import { planLip, planLine, Travel, LIP, LINE, type Lip, type Line, type Feet, type Ground } from '../src/sim/lowglass/travel';
import type { Box2 } from '../src/sim/lowglass/rooms';
let n = 0; const ok = (name: string, f: () => void) => { f(); n++; console.log('ok   ' + name); };

// a 1.1 m chalk block, 3 m wide, climbed northward (-Z) from its south edge at z = 0; its back half carries a taller wall
const TOP: Box2 = { minX: -1.5, maxX: 1.5, minZ: -2, maxZ: 0, h: 1.1 };
const LEDGE: Lip = { id: 'ledge', top: TOP, dir: [0, -1] };
const g = (more: Box2[] = [], busy: [number, number][] = [], ceiling = 4): Ground => ({ solids: [TOP, ...more], ceiling, occupied: (x, z, r) => busy.some(b => Math.hypot(b[0] - x, b[1] - z) < r) });
const falling = (over: Partial<Feet> = {}): Feet => ({ x: 0, y: 0.8, z: 0.45, vy: -2, yaw: 0, onGround: false, stamina: 50, spent: false, ...over });   // yaw 0 looks north
const lip = (f: Partial<Feet> = {}, gr = g()) => planLip(falling(f), [LEDGE], gr);
const why = (r: ReturnType<typeof planLip> | ReturnType<typeof planLine>) => r.ok ? 'ok' : r.why;

ok('lip: caught falling, facing it, within reach; the landing stands on the block', () => {
  const r = lip(); assert(r.ok); assert.equal(r.plan.kind, 'lip'); assert.deepEqual(r.plan.to.map(v => +v.toFixed(2)), [0, 1.1, -0.45]); assert.equal(LIP.stamina, 8);
});
ok('lip: each limit from both sides: height 0.45, reach 0.55, facing 0.65, stamina 8, rising, on the ground', () => {
  assert.equal(why(lip({ y: 0.66 })), 'ok'); assert.equal(why(lip({ y: 0.64 })), 'none'); assert.equal(why(lip({ y: 1.12 })), 'none');
  assert.equal(why(lip({ z: 0.55 })), 'ok'); assert.equal(why(lip({ z: 0.57 })), 'none');
  assert.equal(why(lip({ yaw: Math.acos(0.66) })), 'ok'); assert.equal(why(lip({ yaw: Math.acos(0.64) })), 'none'); assert.equal(why(lip({ yaw: Math.PI })), 'none');
  assert.equal(why(lip({ stamina: 8 })), 'ok'); assert.equal(why(lip({ stamina: 7.9 })), 'tired'); assert.equal(why(lip({ spent: true })), 'tired');
  assert.equal(why(lip({ vy: 0.5 })), 'none'); assert.equal(why(lip({ onGround: true })), 'none');
});
ok('lip: not from behind or the side, not onto a wall, an occupied top or under a low ceiling; a corner shifts you in', () => {
  assert.equal(why(lip({ z: -2.4, yaw: Math.PI })), 'none'); assert.equal(why(lip({ x: 1.9, z: -1, yaw: Math.PI / 2 })), 'none');
  assert.equal(why(lip({}, g([{ minX: -1.5, maxX: 1.5, minZ: -2, maxZ: -0.6, h: 3 }]))), 'blocked'); assert.equal(why(lip({}, g([], [[0, -0.5]]))), 'occupied'); assert.equal(why(lip({}, g([], [], 2.8))), 'blocked');
  const c = lip({ x: 1.4 }); assert(c.ok); assert.equal(+c.plan.to[0].toFixed(2), 1.1);
  assert.equal(why(planLip(falling(), [{ ...LEDGE, top: { ...TOP, h: 1.3 } }], g())), 'none');   // taller than the game's walkable limit is a wall
});
ok('lip: 3 ticks held, 9 pulled, 4 settling; paid once at the pull; feet on the top with no speed', () => {
  const r = lip(); assert(r.ok); const t = new Travel(), paid: number[] = []; t.start(r.plan, [0, 0, 0.45]); const seen: string[] = [];
  for (let i = 1; i <= 16; i++) { const o = t.tick(g(), () => { paid.push(i); return null; }); seen.push(o.phase); if (i <= 3) assert.equal(o.pos[1], 0.8); if (i >= 12) assert.deepEqual(o.pos.map(v => +v.toFixed(3)), [0, 1.1, -0.45]); assert.equal(o.done, i === 16); }
  assert.deepEqual(seen, [...Array(3).fill('acquire'), ...Array(9).fill('committed'), ...Array(4).fill('settle')]); assert.deepEqual(paid, [3]); assert.equal(t.plan, null);
});
ok('lip: something in the way during the hold drops you, free; during the pull it puts you back where you last stood', () => {
  const r = lip(), wall: Box2 = { minX: -1.5, maxX: 1.5, minZ: -0.6, maxZ: -0.1, h: 3 }; assert(r.ok); let paid = 0; const t = new Travel(); t.start(r.plan, [0.2, 0, 1.5]);
  t.tick(g(), () => (paid++, null)); t.tick(g(), () => (paid++, null)); let o = t.tick(g([wall]), () => (paid++, null)); assert.equal(o.end, 'let go'); assert.equal(paid, 0); assert(o.done); assert.equal(o.pos[1], 0.8);
  t.start(r.plan, [0.2, 0, 1.5]); for (let i = 0; i < 6; i++) o = t.tick(g(), () => null); assert.equal(o.phase, 'committed'); o = t.tick(g([wall]), () => null); assert.equal(o.end, 'put back'); assert.deepEqual(o.pos, [0.2, 0, 1.5]);
  // and refused at the pull by the payer: nothing moves
  t.start(r.plan, [0, 0, 1]); t.tick(g(), () => 'tired'); t.tick(g(), () => 'tired'); o = t.tick(g(), () => 'tired'); assert.equal(o.end, 'let go'); assert.equal(o.why, 'tired');
});

const ROPE: Line = { id: 'rope', name: 'Test line', a: { at: [-3, 0], y: 0, ring: [-3.4, 2.2, 0] }, b: { at: [3, 0], y: 0, ring: [3.4, 2.2, 0] } };
const hall = (more: Box2[] = [], busy: [number, number][] = []): Ground => ({ solids: more, ceiling: 4, occupied: (x, z, r) => busy.some(b => Math.hypot(b[0] - x, b[1] - z) < r) });
const at = (x: number, z = 0): Feet => ({ x, y: 0, z, vy: 0, yaw: 0, onGround: true, stamina: 0, spent: true });
const run = (t: Travel, k: number, gr: Ground, pay: () => string | null = () => null) => { let o = t.tick(gr, pay); for (let i = 1; i < k; i++) o = t.tick(gr, pay); return o; };
ok('line: from either end, by hand with no stamina at all; too far from a cleat, too long or uneven a line is refused', () => {
  const r = planLine(at(-3.2, 0.3), ROPE, 'crank', hall()); assert(r.ok); assert.equal(r.plan.kind, 'line'); assert.deepEqual(r.plan.to, [3, 0, 0]);
  const q = planLine(at(3), ROPE, 'cast', hall()); assert(q.ok); assert.deepEqual(q.plan.to, [-3, 0, 0]);
  assert.equal(why(planLine(at(0), ROPE, 'crank', hall())), 'far'); assert.equal(why(planLine({ ...at(-3), onGround: false }, ROPE, 'crank', hall())), 'far');
  assert.equal(why(planLine(at(-3), { ...ROPE, b: { ...ROPE.b, at: [5.1, 0] } }, 'crank', hall())), 'line'); assert.equal(why(planLine(at(-3), { ...ROPE, b: { ...ROPE.b, y: 0.31 } }, 'crank', hall())), 'line');
});
ok('line: the way is swept: a post, a shut gate or someone standing at the far end refuses it; a kerb under the arc does not', () => {
  assert.equal(why(planLine(at(-3), ROPE, 'cast', hall([{ minX: 0, maxX: 0.1, minZ: -1, maxZ: 1, h: 1 }]))), 'blocked'); assert.equal(why(planLine(at(-3), ROPE, 'cast', hall([{ minX: 0, maxX: 0.04, minZ: 0.3, maxZ: 1, h: 3 }]))), 'blocked');
  assert.equal(why(planLine(at(-3), ROPE, 'cast', hall([], [[3.2, 0]]))), 'occupied'); assert.equal(why(planLine(at(-3), ROPE, 'cast', hall([{ minX: -0.5, maxX: 0.5, minZ: -1, maxZ: 1, h: 0.12 }]))), 'ok');
});
ok('line: a cast commits and pays on tick 9, the windlass on tick 90 for nothing; 24 ticks across, 5 to settle; a 0.18 m arc', () => {
  for (const [how, w] of [['cast', LINE.cast], ['crank', LINE.crank]] as const) { const r = planLine(at(-3), ROPE, how, hall()); assert(r.ok); const t = new Travel(), paid: number[] = []; t.start(r.plan, [-3, 0, 0]); let top = 0, prev = [-3, 0, 0], step = 0;
    for (let i = 1; i <= w + 29; i++) { const o = t.tick(hall(), () => (paid.push(i), null)); if (i <= w) assert.deepEqual(o.pos, [-3, 0, 0]); top = Math.max(top, o.pos[1]); step = Math.max(step, Math.hypot(o.pos[0] - prev[0], o.pos[2] - prev[2])); prev = o.pos; if (i === w + 24) assert.deepEqual(o.pos.map(v => +v.toFixed(6)), [3, 0, 0]); assert.equal(o.done, i === w + 29, how + i); }
    assert.deepEqual(paid, [w]); assert(Math.abs(top - 0.18) < 0.005, 'arc ' + top); assert(step < 0.5, 'step ' + step); assert.equal(LINE.cast, 9); assert.equal(LINE.crank, 90); }
});
ok('line: letting go before it takes is free; after it takes you cannot let go', () => {
  const r = planLine(at(-3), ROPE, 'crank', hall()); assert(r.ok); const t = new Travel(); let paid = 0; t.start(r.plan, [-3, 0, 0]); run(t, 60, hall(), () => (paid++, null)); assert(t.letGo()); assert.equal(t.plan, null); assert.equal(paid, 0);
  t.start(r.plan, [-3, 0, 0]); run(t, 95, hall()); assert.equal(t.letGo(), false); assert(t.plan);
});
ok('line: blocked at the moment it takes: free, you have not moved; blocked on the way: the nearer clear end', () => {
  const r = planLine(at(-3), ROPE, 'cast', hall()); assert(r.ok); const t = new Travel(), post = (x: number): Box2 => ({ minX: x, maxX: x + 0.2, minZ: -1, maxZ: 1, h: 2 }); let paid = 0;
  t.start(r.plan, [-3, 0, 0]); run(t, 8, hall()); let o = t.tick(hall([], [[3, 0]]), () => (paid++, null)); assert.equal(o.end, 'let go'); assert.equal(o.why, 'occupied'); assert.equal(paid, 0); assert.deepEqual(o.pos, [-3, 0, 0]);
  t.start(r.plan, [-3, 0, 0]); run(t, 9 + 6, hall()); o = t.tick(hall([post(0)]), () => null); for (let i = 0; i < 20 && !o.end; i++) o = t.tick(hall([post(0)]), () => null); assert.equal(o.end, 'put back'); assert.deepEqual(o.pos, [-3, 0, 0]);
  // past the middle, the far end is nearer
  t.start(r.plan, [-3, 0, 0]); run(t, 9 + 16, hall()); o = t.tick(hall([post(2)]), () => null); for (let i = 0; i < 20 && !o.end; i++) o = t.tick(hall([post(2)]), () => null); assert.equal(o.end, 'put back'); assert.deepEqual(o.pos, [3, 0, 0]);
  // unless someone stands on it: then back to the start
  t.start(r.plan, [-3, 0, 0]); run(t, 9 + 16, hall()); o = t.tick(hall([], [[3, 0]]), () => null); assert.equal(o.end, 'put back'); assert.deepEqual(o.pos, [-3, 0, 0]);
  // and if both ends are taken, where you began
  const q = planLine(at(-2.6, 0.4), ROPE, 'cast', hall()); assert(q.ok); t.start(q.plan, [-2.6, 0, 0.4]); run(t, 9 + 16, hall()); o = t.tick(hall([], [[3, 0], [-3.4, -0.4]]), () => null); assert.deepEqual(o.pos, [-2.6, 0, 0.4]);
});
ok('the same start and the same ground give the same positions, tick for tick', () => {
  const go = () => { const r = planLine(at(-3), ROPE, 'cast', hall()); assert(r.ok); const t = new Travel(), out: string[] = []; t.start(r.plan, [-3, 0, 0]); for (let i = 0; i < 38; i++) out.push(JSON.stringify(t.tick(hall(), () => null))); return out.join(); }; assert.equal(go(), go());
});
console.log(n + ' passed');
