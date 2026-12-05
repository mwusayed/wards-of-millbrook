// Headless checks of the pilot home layout (Stage B, P09): Bram's bakery as data, before it becomes meshes and colliders.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { BAKERY } from '../src/render/bakery';
import { BRAM, ROUTINES, APPROVED, NEIGHBOURS } from '../src/sim/residents';
import { HOMES, townColliders, PUBLIC_SPOTS, chatPlaces } from '../src/render/town-homes';
import { homeWalls, privyWidth, isAlongX, type HomeLayout, type HomeBox } from '../src/render/homekit';
import { buildGrid, findPath, fits, nearestFit, type NavBox } from '../src/sim/nav';
import * as Bal from '../src/sim/balance';
import { readFileSync } from 'node:fs';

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
  const d = BAKERY.door, z0 = d.at - d.width / 2, z1 = d.at + d.width / 2;
  assert.equal(d.side, 'w'); assert.ok(d.width >= 1.0); assert.ok(z0 >= BAKERY.shell.minZ + 0.5 && z1 <= BAKERY.shell.maxZ - 0.5);
  assert.ok(privyWidth(BAKERY.privyDoor) >= 0.7);
});

t('every indoor spot is reachable from the doorway on a 0.1 m grid with 0.3 m clearance', () => {
  const C = 0.1, NX = Math.round((I.maxX - I.minX) / C), NZ = Math.round((I.maxZ - I.minZ) / C), g = new Uint8Array(NX * NZ);
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    const px = I.minX + (x + 0.5) * C, pz = I.minZ + (z + 0.5) * C;
    const doorway = px < I.minX + 0.3 && pz > BAKERY.door.at - BAKERY.door.width / 2 + 0.3 && pz < BAKERY.door.at + BAKERY.door.width / 2 - 0.3;
    if (!doorway && (px < I.minX + 0.3 || px > I.maxX - 0.3 || pz < I.minZ + 0.3 || pz > I.maxZ - 0.3)) g[z * NX + x] = 1;
    for (const b of F) if (b.collide && inBox(b, px, pz, 0.3)) g[z * NX + x] = 1;
  }
  const cell = (x: number, z: number) => Math.floor((z - I.minZ) / C) * NX + Math.floor((x - I.minX) / C);
  const seen = new Uint8Array(NX * NZ), q = [cell(BAKERY.door.exit[0], BAKERY.door.exit[1])];
  assert.equal(g[q[0]], 0, 'the inside door point is free'); seen[q[0]] = 1;
  while (q.length) { const u = q.pop()!, ux = u % NX, uz = (u / NX) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = ux + dx, z = uz + dz; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; const v = z * NX + x; if (!g[v] && !seen[v]) { seen[v] = 1; q.push(v); } } }
  for (const [id, s] of Object.entries(BAKERY.spots)) if (!s.outdoors) {
    const [ax, az] = s.approach ?? [s.x, s.z];
    assert.ok(seen[cell(ax, az)], `approach to ${id} (${ax}, ${az}) is reachable`);
  }
});

t('the privy spot is hidden behind the privy door and approached from outside it', () => {
  const s = BAKERY.spots[BRAM.anchors.privy], d = BAKERY.privyDoor as { x0: number; x1: number; z: number };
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

// ---- P10: every approved home, in the town as built ----
const fx = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));
const WORLD = JSON.parse(readFileSync(new URL('../playcanvas/audit/p08/world.json', import.meta.url), 'utf8'));
const GEO = JSON.parse(readFileSync(new URL('../playcanvas/audit/p08/geometry.json', import.meta.url), 'utf8'));
const P08_BOXES: NavBox[] = WORLD.colliders.map(([minX, maxX, minZ, maxZ, h]: number[]) => ({ minX, maxX, minZ, maxZ, h }));
const ALL = Object.values(HOMES);
const ov = (a: { minX: number; maxX: number; minZ: number; maxZ: number }, b: typeof a, e = 0.01) => Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > e && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > e;
const TOWN = townColliders(P08_BOXES);
const grid = buildGrid(TOWN, Bal.TOWN_AREA, Bal.NAV_NPC_RADIUS);

t("the bakery's spots and furniture are the P09 pilot's, unchanged", () => {
  const p09 = fx('bakery-p09.json');
  assert.deepEqual(BAKERY.spots, p09.spots); assert.deepEqual(BAKERY.furniture, p09.furniture);
  assert.equal(HOMES.hh_bakery, BAKERY);
});

t('every approved resident has exactly one bed, in their own home, and no two residents share one', () => {
  const beds = new Map<string, string>();
  for (const id of APPROVED) {
    const r = ROUTINES[id], L = HOMES[r.household];
    assert.ok(L, `${id}: no home ${r.household}`); assert.ok(L.residents.includes(id), `${id} not listed in ${L.id}`);
    const mine = Object.keys(L.spots).filter(k => L.spots[k].clip === 'sleep' && k.endsWith(`.${id}`));
    assert.deepEqual(mine, [r.anchors.bed], `${id}'s beds`);
    const on = L.spots[r.anchors.bed].on!; assert.ok(!beds.has(`${L.id}/${on}`), `${on} shared`); beds.set(`${L.id}/${on}`, id);
  }
  for (const L of ALL) assert.equal(L.residents.length, Object.values(L.spots).filter(s => s.clip === 'sleep').length, `${L.id}: one bed per resident`);
});

t("every home anchor in every approved routine has a spot in that resident's own home", () => {
  for (const id of APPROVED) {
    const r = ROUTINES[id], L = HOMES[r.household];
    const ids = [...Object.values(r.anchors), r.moments.dry, r.moments.wet, ...r.meals.map(m => m.where).filter(w => w.startsWith(r.household)), ...(r.homework ? [r.homework] : [])];
    for (const a of ids) assert.ok(L.spots[a], `${id}: missing spot ${a}`);
    for (const a of r.moments.extra ?? []) assert.ok(PUBLIC_SPOTS[a], `${id}: missing public spot ${a}`);   // P11: optional moments out in the town
  }
});

t('in every home: furniture inside the interior, nothing overlapping (privy walls may meet)', () => {
  for (const L of ALL) {
    const I = L.interior, F = L.furniture;
    for (const b of F) assert.ok(b.minX >= I.minX - 1e-9 && b.maxX <= I.maxX + 1e-9 && b.minZ >= I.minZ - 1e-9 && b.maxZ <= I.maxZ + 1e-9, `${L.id}: ${b.id} outside`);
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++)
      assert.ok(!ov(F[i], F[j]) || (F[i].privyWall && F[j].privyWall), `${L.id}: ${F[i].id} overlaps ${F[j].id}`);
  }
});

t('every doorway is at least 1.2 m wide and 0.5 m from the corners; every privy door at least 0.7 m', () => {
  for (const L of ALL) {
    const d = L.door, s = L.shell, along = d.side === 'n' || d.side === 's', lo = along ? s.minX : s.minZ, hi = along ? s.maxX : s.maxZ;
    assert.ok(d.width >= 1.2, `${L.id} door ${d.width}`); assert.ok(d.at - d.width / 2 >= lo + 0.5 && d.at + d.width / 2 <= hi - 0.5, `${L.id} door near a corner`);
    assert.ok(privyWidth(L.privyDoor) >= 0.7, `${L.id} privy door`);
  }
});

t('beds fit a resident (1.0 x 2.0 m at least) with the sleep spot over its own bed; privy spots hide behind their door', () => {
  for (const L of ALL) for (const [id, s] of Object.entries(L.spots)) {
    if (s.clip === 'sleep') {
      const b = L.furniture.find(f => f.id === s.on)!; assert.ok(b, `${id} on ${s.on}`);
      assert.ok(Math.min(b.maxX - b.minX, b.maxZ - b.minZ) >= 1.0 && Math.max(b.maxX - b.minX, b.maxZ - b.minZ) >= 2.0, `${id} bed size`);
      assert.ok(inBox(b, s.x, s.z), `${id} not over its bed`);
    }
    if (s.hidden) {
      const d = L.privyDoor, a = s.approach!;
      if (isAlongX(d)) { assert.ok(s.x > d.x0 && s.x < d.x1, `${id} in line`); assert.ok(Math.sign(s.z - d.z) !== Math.sign(a[1] - d.z), `${id}: approach on the same side`); }
      else { assert.ok(s.z > d.z0 && s.z < d.z1, `${id} in line`); assert.ok(Math.sign(s.x - d.x) !== Math.sign(a[0] - d.x), `${id}: approach on the same side`); }
    }
  }
});

t('spots stand clear of furniture that is not theirs', () => {
  for (const L of ALL) for (const [id, s] of Object.entries(L.spots)) {
    const hits = L.furniture.filter(b => b.collide && b.id !== s.on && !(s.hidden && b.id === 'privy_seat') && inBox(b, s.x, s.z, 0.15));
    assert.equal(hits.length, 0, `${id} inside ${hits.map(b => b.id).join(', ')}`);
  }
});

t('new buildings stand clear of every existing collider (an annex leans only on its parent wall); opened shells keep their footprint', () => {
  const p08 = WORLD.buildings as { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
  for (const L of ALL) {
    if (L.kind === 'shell') { const b = p08.find(x => x.name === L.name)!; assert.ok(b, L.name); assert.deepEqual([L.shell.minX, L.shell.maxX, L.shell.minZ, L.shell.maxZ], [b.minX, b.maxX, b.minZ, b.maxZ]); continue; }
    const grown = { minX: L.shell.minX - 0.15, maxX: L.shell.maxX + 0.15, minZ: L.shell.minZ - 0.15, maxZ: L.shell.maxZ + 0.15 };
    const hits = P08_BOXES.filter(b => b.h > 0.05 && ov(grown, b));
    if (L.kind === 'annex') assert.ok(hits.every(b => (b.maxX - b.minX) <= 0.31 || (b.maxZ - b.minZ) <= 0.31), `${L.id} overlaps more than a wall: ${JSON.stringify(hits)}`);
    else assert.deepEqual(hits, [], `${L.id} overlaps`);
  }
});

t('on the town grid with the homes built: door anchors stand clear and every spot is reachable from the street door', () => {
  for (const L of ALL) {
    for (const k of ['approach', 'threshold', 'exit', 'wait'] as const) assert.ok(fits(grid, ...L.door[k]), `${L.id} door ${k} ${L.door[k]}`);
    for (const [id, s] of Object.entries(L.spots)) {
      const to = s.approach ?? [s.x, s.z], r = findPath(grid, L.door.approach, to);
      assert.ok(r.ok, `${id} from the door: ${JSON.stringify(r)}`);
    }
  }
});

t('the 18 P08 town routes stay open and grow by at most 10% or 2 m', () => {
  const HUBS: Record<string, [number, number]> = { houseDoor: [-21, -6.4], well: [0, 1.6], board: [5.6, -2.9], countingDoor: [14, -4.2], clerk: [16.3, -10], tankardDoor: [-16, 7.4], chapelDoor: [-14.5, -15.2], smithy: [21.5, 16],
    spireDoor: [-32.2, 22], southGateIn: [0, 30.5], westGateIn: [-40.6, 4.5], eastGateIn: [40.6, 4.5], market: [-7, 3.4], bakeryWest: [11, 9.5], caelWest: [23, -2], seraEast: [-21, 15.5] };
  const before = buildGrid(P08_BOXES, Bal.TOWN_AREA, Bal.NAV_NPC_RADIUS);
  for (const { from, to } of GEO.routes as { from: string; to: string }[]) {
    const a = nearestFit(grid, ...HUBS[from], 1)!, b = nearestFit(grid, ...HUBS[to], 1)!;
    const was = findPath(before, a, b), now = findPath(grid, a, b);
    assert.ok(was.ok, `${from}-${to} before`); assert.ok(now.ok, `${from}-${to} is blocked by a home: ${JSON.stringify(now)}`);
    if (was.ok && now.ok) assert.ok(now.length <= Math.max(was.length * 1.1, was.length + 2), `${from}-${to}: ${was.length.toFixed(1)} -> ${now.length.toFixed(1)} m`);
  }
});

t("walking minutes cover the routes at 1.6 m per game minute: door to first stop, stop to stop, last stop home", () => {
  for (const id of APPROVED) {
    const r = ROUTINES[id], L = HOMES[r.household], folk = WORLD.folk.find((f: { id: string }) => f.id === id);
    const at = (anchor: string): [number, number] => { const n = anchor.startsWith('stop:') ? +anchor.slice(5) : 0, s = folk.stops[n]; return nearestFit(grid, s.x, s.z, 1.5)!; };
    const leg = (a: [number, number], b: [number, number], mins: number, what: string) => {
      assert.ok(a && b, `${id} ${what}: no standable point`);
      const p = findPath(grid, a, b); assert.ok(p.ok, `${id} ${what}: ${JSON.stringify(p)}`);
      if (p.ok) assert.ok(mins * 1.6 >= p.length, `${id} ${what}: ${mins} min for ${p.length.toFixed(1)} m (needs ${Math.ceil(p.length / 1.6)})`);
    };
    leg(L.door.approach, at(r.work[0].anchor), r.work[0].walk, 'to work');
    for (let i = 1; i < r.work.length; i++) if (r.work[i].anchor !== r.work[i - 1].anchor) leg(at(r.work[i - 1].anchor), at(r.work[i].anchor), r.work[i].walk, `window ${i}`);
    leg(at(r.work[r.work.length - 1].anchor), L.door.approach, r.walkHome, 'home');
  }
});

// ---- P11: neighbours, chat places and the public bench ----
const BUILDINGS = [...(WORLD.buildings as { minX: number; maxX: number; minZ: number; maxZ: number }[]).filter(b => b.minX < 60 && b.maxX > -60), ...ALL.map(L => L.shell)];
const outdoors = (x: number, z: number) => !BUILDINGS.some(b => inBox(b, x, z, 0.5));
const free = (x: number, z: number) => fits(grid, x, z) && outdoors(x, z);
const yawTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

t('NEIGHBOURS are exactly the households whose doors are within 25 m of each other with somewhere to meet between them', () => {
  const want: string[] = [], within: string[] = [];
  for (let i = 0; i < ALL.length; i++) for (let j = i + 1; j < ALL.length; j++) {
    const a = ALL[i].door.approach, b = ALL[j].door.approach, k = [ALL[i].id, ALL[j].id].sort().join('|');
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 25) continue;
    within.push(k); if (chatPlaces(ALL[i], ALL[j], free)) want.push(k);
  }
  assert.deepEqual(NEIGHBOURS.map(p => [...p].sort().join('|')).sort(), want.sort());
  assert.deepEqual(within.filter(k => !want.includes(k)), ['hh_chapel_cell|hh_herb_cottage'], 'the only pair left out: its line runs through the chapel');
});

t('every neighbour pair has chat places: outdoors, 1.2 m apart on the line between the doors, facing each other', () => {
  for (const [ha, hb] of NEIGHBOURS) {
    const A = HOMES[ha], Bh = HOMES[hb], pl = chatPlaces(A, Bh, free), tag = `${ha}+${hb}`;
    assert.ok(pl, `${tag}: no chat places`);
    const [p, q] = pl!, da = A.door.approach, db = Bh.door.approach;
    assert.ok(free(p.x, p.z) && free(q.x, q.z), `${tag}: not free`);
    assert.ok(Math.abs(Math.hypot(p.x - q.x, p.z - q.z) - 1.2) < 1e-6, `${tag}: ${Math.hypot(p.x - q.x, p.z - q.z)} m apart`);
    for (const c of [p, q]) assert.ok(segDist([c.x, c.z], da, db) < 1e-6, `${tag}: off the door line`);
    assert.ok(Math.hypot(p.x - da[0], p.z - da[1]) < Math.hypot(q.x - da[0], q.z - da[1]), `${tag}: the first place is on the first door's side`);
    assert.ok(turn(p.yaw, yawTo(p, q)) < 1e-6 && turn(q.yaw, yawTo(q, p)) < 1e-6, `${tag}: not facing each other`);
    assert.ok(findPath(grid, da, [p.x, p.z]).ok && findPath(grid, db, [q.x, q.z]).ok, `${tag}: a place cannot be reached from its door`);
  }
});

t('the public bench seats: over the bench at (3, -8), facing the square, each stepped onto from a standable point', () => {
  const bench = P08_BOXES.find(b => Math.abs((b.minX + b.maxX) / 2 - 3) < 0.01 && Math.abs((b.minZ + b.maxZ) / 2 + 8) < 0.01 && b.h < 0.6);
  assert.ok(bench, 'the bench collider');
  const ids = Object.keys(PUBLIC_SPOTS);
  assert.equal(ids.length, 2);
  for (const id of ids) {
    const s = PUBLIC_SPOTS[id];
    assert.ok(inBox(bench!, s.x, s.z), `${id}: root over the seat`); assert.equal(s.y ?? 0, 0);
    assert.equal(s.clip, 'nap'); assert.ok(s.outdoors);
    assert.ok(turn(s.yaw, Math.PI) < 1e-6, `${id}: faces +z (the square)`);
    assert.ok(s.approach && fits(grid, ...s.approach), `${id}: approach standable`);
    assert.ok(s.approach![1] > bench!.maxZ, `${id}: approached from the square side`);
  }
  const [a, b] = ids.map(i => PUBLIC_SPOTS[i]);
  assert.ok(Math.abs(a.x - b.x) >= 0.9, 'two seats side by side');
});

function segDist(p: [number, number], a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, k = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)) : 0;
  return Math.hypot(a[0] + k * dx - p[0], a[1] + k * dz - p[1]);
}

console.log(`\n${passed} home layout tests passed`);
