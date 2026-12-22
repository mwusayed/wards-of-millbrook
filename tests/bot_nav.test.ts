// Regression checks for the actual Auto Play grid and the West Gate from the P08 world capture.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
(globalThis as any).window = globalThis;
const { mk, buildGrid, findPath } = await import('../playcanvas/bridge/autoplay/nav');
let passed = 0;
function test(name: string, fn: () => void) {
  try { fn(); passed++; console.log('ok  ', name); }
  catch (e) { console.error('FAIL', name, e); process.exitCode = 1; }
}
const small = () => { const a = mk('test', 0, 1, 0, 1); a.cells = new Uint8Array(16); return a; };

test('two positions in one free cell give the movement loop a waypoint', () => {
  assert.deepEqual(findPath(small(), 0.01, 0.01, 0.21, 0.2), [{ x: 0.21, z: 0.2 }]);
});
test('a blocked goal snapping back to the starting cell never returns an empty route', () => {
  const a = small(); a.cells!.fill(1); a.cells![0] = 0;
  assert.equal(findPath(a, 0.125, 0.125, 0.875, 0.875), null);
});
test('smoothing keeps the turn around a blocked diagonal corner', () => {
  const a = small(); a.cells![1] = 1;
  assert.deepEqual(findPath(a, 0.125, 0.125, 0.375, 0.375), [{ x: 0.125, z: 0.375 }, { x: 0.375, z: 0.375 }]);
});
test('smoothing checks the two columns crossed by a shallow line', () => {
  const a = small(); a.cells![1] = 1;
  const route = findPath(a, 0.125, 0.125, 0.625, 0.375);
  assert.ok(route && route.length > 1);
});
test('the West Road reconnects only after removing the captured gate collider', () => {
  const raw = JSON.parse(readFileSync('playcanvas/audit/p08/world.json', 'utf8'));
  const colliders = raw.colliders.map(([minX, maxX, minZ, maxZ, h]: number[]) => ({ minX, maxX, minZ, maxZ, h }));
  const gate = colliders.findIndex((c: any) => c.minX === -42.35 && c.maxX === -41.65 && c.minZ === 1.5 && c.maxZ === 7.5);
  assert.ok(gate >= 0);
  const a = mk('west-road', -49, -35, -4, 14);
  const route = () => { buildGrid({ world: { colliders } }, a); return findPath(a, -39, 4.5, -46, 4.5); };
  assert.equal(route(), null);
  colliders.splice(gate, 1);
  assert.ok(route()?.length);
});
console.log('bot navigation:', passed, 'passed');
