// Headless checks of the pilot home layout (Stage B, P09): Bram's bakery as data, before it becomes meshes and colliders.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { BAKERY } from '../src/render/bakery';
import { BRAM } from '../src/sim/residents';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const I = BAKERY.interior, F = BAKERY.furniture;
const inBox = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number, pad = 0) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;

t('the bakery keeps its footprint: shell 12..20 x 6..13, 0.3 m walls', () => {
  assert.deepEqual([BAKERY.shell.minX, BAKERY.shell.maxX, BAKERY.shell.minZ, BAKERY.shell.maxZ], [12, 20, 6, 13]);
  assert.deepEqual([I.minX, I.maxX, I.minZ, I.maxZ], [12.15, 19.85, 6.15, 12.85]);
});

t('every piece of furniture stands inside the interior', () => {
  for (const b of F) assert.ok(b.minX >= I.minX && b.maxX <= I.maxX && b.minZ >= I.minZ && b.maxZ <= I.maxZ, b.id);
});

t('no two pieces of furniture overlap (the privy walls may meet each other)', () => {
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const a = F[i], b = F[j], ov = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 0.01 && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 0.01;
    assert.ok(!ov || (a.privyWall && b.privyWall), `${a.id} overlaps ${b.id}`);
  }
});

t("every home anchor in Bram's routine has a spot in the bakery", () => {
  const ids = [...Object.values(BRAM.anchors), BRAM.homework, BRAM.moments.dry, BRAM.moments.wet, BRAM.meals[0].where, BRAM.meals[2].where];
  for (const id of ids) assert.ok(BAKERY.spots[id], `missing spot ${id}`);
});

t('the doorway is at least 1 m wide, in the west wall and clear of the corners; the privy door is at least 0.7 m', () => {
  const d = BAKERY.door;
  assert.equal(d.side, 'w'); assert.ok(d.z1 - d.z0 >= 1.0); assert.ok(d.z0 >= BAKERY.shell.minZ + 0.5 && d.z1 <= BAKERY.shell.maxZ - 0.5);
  assert.ok(BAKERY.privyDoor.x1 - BAKERY.privyDoor.x0 >= 0.7);
});

t('every indoor spot is reachable from the doorway on a 0.1 m grid with 0.3 m clearance', () => {
  const C = 0.1, NX = Math.round((I.maxX - I.minX) / C), NZ = Math.round((I.maxZ - I.minZ) / C), g = new Uint8Array(NX * NZ);
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    const px = I.minX + (x + 0.5) * C, pz = I.minZ + (z + 0.5) * C;
    const doorway = px < I.minX + 0.3 && pz > BAKERY.door.z0 + 0.3 && pz < BAKERY.door.z1 - 0.3;
    if (!doorway && (px < I.minX + 0.3 || px > I.maxX - 0.3 || pz < I.minZ + 0.3 || pz > I.maxZ - 0.3)) g[z * NX + x] = 1;
    for (const b of F) if (b.collide && inBox(b, px, pz, 0.3)) g[z * NX + x] = 1;
  }
  const cell = (x: number, z: number) => Math.floor((z - I.minZ) / C) * NX + Math.floor((x - I.minX) / C);
  const seen = new Uint8Array(NX * NZ), q = [cell(BAKERY.door.inside[0], BAKERY.door.inside[1])];
  assert.equal(g[q[0]], 0, 'the inside door point is free'); seen[q[0]] = 1;
  while (q.length) { const u = q.pop()!, ux = u % NX, uz = (u / NX) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = ux + dx, z = uz + dz; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; const v = z * NX + x; if (!g[v] && !seen[v]) { seen[v] = 1; q.push(v); } } }
  for (const [id, s] of Object.entries(BAKERY.spots)) if (!s.outdoors) {
    const [ax, az] = s.approach ?? [s.x, s.z];
    assert.ok(seen[cell(ax, az)], `approach to ${id} (${ax}, ${az}) is reachable`);
  }
});

t('the privy spot is hidden behind the privy door and approached from outside it', () => {
  const s = BAKERY.spots[BRAM.anchors.privy], d = BAKERY.privyDoor;
  assert.equal(s.hidden, true);
  assert.ok(s.z > d.z && s.x > d.x0 && s.x < d.x1, 'inside the cubicle, in line with the door');
  assert.ok(s.approach && s.approach[1] < d.z, 'approach outside the door');
});

t('the bed fits Bram (at least 1.0 x 2.0 m) and his sleep spot is on it', () => {
  const bed = F.find(b => b.id === 'bed')!, s = BAKERY.spots[BRAM.anchors.bed];
  assert.ok(bed.maxX - bed.minX >= 1.0 && bed.maxZ - bed.minZ >= 2.0);
  assert.ok(inBox(bed, s.x, s.z), 'sleep spot over the bed'); assert.equal(s.clip, 'sleep');
});

t('spots stand clear of furniture that is not theirs', () => {
  for (const [id, s] of Object.entries(BAKERY.spots)) {
    const hits = F.filter(b => b.collide && b.id !== s.on && inBox(b, s.x, s.z, 0.15));
    assert.equal(hits.length, 0, `${id} inside ${hits.map(b => b.id).join(', ')}`);
  }
});

console.log(`\n${passed} home layout tests passed`);
