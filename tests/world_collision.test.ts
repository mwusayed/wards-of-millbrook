import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { walkTop, mantleTop } from '../src/sim/climb';
import * as W from '../src/render/world';
const wall = (x: number, z: number, h = 2) => ({ minX: x, maxX: x + 1, minZ: z, maxZ: z + 2, h });
const door = wall(-8, -4, 0);
const boxes = [door, wall(8, 0), wall(8.9, 0), wall(0, 0, 0.4)];
let reads = 0;
for (let i = 0; i < 1200; i++) boxes.push({ ...wall(i % 120, 80 + (i % 10)), get h() { reads++; return 2; } });
const indexed = new W.WorldColliders();
indexed.push(...boxes);
W.collide(indexed, -200, -200, 0.35);
reads = 0;
for (let i = 0; i < 100; i++) W.collide(indexed, -200, -200, 0.35);
console.log('distant height reads across 100 clear steps', reads);
assert.equal(reads, 0);
reads = 0;
walkTop(indexed, -200, -200, 0.6);
mantleTop(indexed, -200, -200, 0);
console.log('distant height reads for a step and mantle', reads);
assert.equal(reads, 0);
function check(x: number, z: number, r = 0.35, y = 0, step = 0) {
  assert.equal(walkTop(indexed,x,z,y + step),walkTop(boxes,x,z,y + step));
  assert.deepEqual(W.collide(indexed, x, z, r, y, step), W.collide(boxes, x, z, r, y, step));
}
check(-8.2, -3);
door.h = 2; check(-8.2, -3);
door.h = 0; check(-8.2, -3);
for (const a of [boxes, indexed]) { a.splice(1, 1); a.push(wall(-200, -200)); }
check(-200, -200); check(7.9, 1); check(0.2, 0.4, 0.4, 0, 0.5);
for (const a of [boxes, indexed]) a.splice(1, 1, wall(-100, 10));
check(-100.1, 10); check(-102, 10, 3);
if (process.argv[2]) {
  const captured = JSON.parse(readFileSync(process.argv[2], 'utf8')).colliders;
  for (const a of [boxes, indexed]) a.splice(0, a.length, ...captured);
}
let seed = 352;
const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
for (let i = 0; i < 5000; i++) {
  const b = boxes[i % boxes.length];
  check(b.minX + rand() * 3 - 1, b.minZ + rand() * 3 - 1, rand() * 1.3, rand(), i % 2 ? 0.55 : 0);
}
console.log('5000 collision comparisons passed across', boxes.length, 'boxes');
