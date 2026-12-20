// Playtest pass: a bounded navigation-mesh pilot on the game's own geometry, compared with the game's walk grid.
//   npx tsx tests/navmesh-pilot/pilot.ts <geometry.json> [out.json]
// geometry.json comes from playcanvas/tests/playtest/dump-geometry.cjs (the colliders, home doors and anchors exactly as
// the running game builds them). The same colliders feed both planners:
//   - grid: src/sim/nav.ts (the game's own; 0.25 m cells, actor radius 0.3 m, every collider above 0.05 m blocks);
//   - navmesh: Recast (recast-navigation 0.44.0, WASM), built from the same boxes as solids standing on a flat floor,
//     actor radius 0.3 m, height 1.8 m, climb 0.35 m, cell 0.1 m.
// Sites: (1) a road junction: Ashford high street and the hill road, with the stops of the walkers seen walking through
// walls in the npc-routes baseline; (2) two building entrances: the player's house (front door to the bed) and the
// Counting House (square to the ledger desk); (3) a door permission: the bakery's doorway open and locked. The shipped
// game has no stairs and no step-height colliders (checked from the dump), so a floor transition is reported as absent.
// Measured per route: found or not and why, length, the time per query (median of 50), and two checks on what comes
// back: how far the path comes to a blocking collider (clearance; below 0.3 m means the actor would touch it) and the
// number of path segments that pass through a collider. Bounded snapping: a goal inside a wall is moved at most 0.5 m
// to the walkable surface; a route that cannot reach its goal reports where it ends.
import fs from 'node:fs';
import { init, NavMeshQuery } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';
import { buildGrid, findPath, nearestFree, type NavBox } from '../../src/sim/nav';

const geo = JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/geometry.json', 'utf8'));
const OUT = process.argv[3] || '/tmp/navmesh-pilot.json';
const R = 0.3, CLIMB = 0.35;
type P = [number, number];
const boxesIn = (a: { x0: number; x1: number; z0: number; z1: number }, extra: NavBox[] = []) => [...geo.colliders, ...extra].filter((b: NavBox) => b.maxX > a.x0 - 1 && b.minX < a.x1 + 1 && b.maxZ > a.z0 - 1 && b.minZ < a.z1 + 1);
const blocking = (bs: NavBox[]) => bs.filter(b => b.h > 0.05);

function meshFor(a: { x0: number; x1: number; z0: number; z1: number }, bs: NavBox[]) {
  const pos: number[] = [], idx: number[] = [];
  const quad = (v: number[][]) => { const k = pos.length / 3; for (const p of v) pos.push(...p); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  quad([[a.x0, 0, a.z0], [a.x1, 0, a.z0], [a.x1, 0, a.z1], [a.x0, 0, a.z1]]);
  for (const b of bs) {
    const y = Math.max(b.h, 0.06), x0 = Math.max(a.x0, b.minX), x1 = Math.min(a.x1, b.maxX), z0 = Math.max(a.z0, b.minZ), z1 = Math.min(a.z1, b.maxZ);
    if (x1 <= x0 || z1 <= z0) continue;
    quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]);                       // top
    quad([[x0, 0, z0], [x0, y, z0], [x1, y, z0], [x1, 0, z0]]); quad([[x1, 0, z1], [x1, y, z1], [x0, y, z1], [x0, 0, z1]]);
    quad([[x0, 0, z1], [x0, y, z1], [x0, y, z0], [x0, 0, z0]]); quad([[x1, 0, z0], [x1, y, z0], [x1, y, z1], [x1, 0, z1]]);
  }
  const cs = 0.1, t0 = performance.now();
  const r = generateSoloNavMesh(new Float32Array(pos), new Uint32Array(idx), { cs, ch: 0.05, walkableRadius: Math.ceil(R / cs), walkableHeight: Math.ceil(1.8 / 0.05), walkableClimb: Math.floor(CLIMB / 0.05), walkableSlopeAngle: 45, maxEdgeLen: 12 / cs, maxSimplificationError: 1.1, minRegionArea: 8, mergeRegionArea: 20, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1 });
  if (!r.success) throw new Error('navmesh build failed: ' + (r as any).error);
  return { nm: r.navMesh, ms: performance.now() - t0, tris: idx.length / 3 };
}
function segBox(a: P, b: P, x: NavBox) {   // distance from segment ab to box x (2D)
  let best = Infinity;
  for (let k = 0; k <= 40; k++) { const t = k / 40, px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t;
    const dx = Math.max(x.minX - px, 0, px - x.maxX), dz = Math.max(x.minZ - pz, 0, pz - x.maxZ); best = Math.min(best, Math.hypot(dx, dz)); }
  return best;
}
function judge(pts: P[], bs: NavBox[]) {
  let clear = Infinity, through = 0;
  for (let i = 1; i < pts.length; i++) { let segMin = Infinity; for (const b of bs) segMin = Math.min(segMin, segBox(pts[i - 1], pts[i], b)); clear = Math.min(clear, segMin); if (segMin === 0) through++; }
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { length: +len.toFixed(2), clearance: +clear.toFixed(3), segmentsThroughColliders: through, points: pts.length };
}
const median = (f: () => void) => { const ts: number[] = []; for (let i = 0; i < 50; i++) { const t = performance.now(); f(); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return +ts[25].toFixed(3); };

await init();
const out: any = { recast: '0.44.0', radius: R, climb: CLIMB, stairsInShippedGame: 0, stepColliders: geo.colliders.filter((b: NavBox) => b.h > 0.05 && b.h <= CLIMB).length, sites: [] };
const SITES: { name: string; area: { x0: number; x1: number; z0: number; z1: number }; routes: [string, P, P][]; locked?: string }[] = [
  { name: 'junction: Ashford high street × hill road (east-ashford floor)', area: { x0: 205, x1: 310, z0: -32, z1: 52 }, routes: [
    ['high street west → hill road', [228, 12.5], [246.5, -28]], ['high street east → hill road', [300, 12.5], [246.5, -28]],
    ['dace: work (281,26.5) → evening (243,25.5)', [281, 26.5], [243, 25.5]], ['oskar: (224.2,28.5) → (243.5,26.5)', [224.2, 28.5], [243.5, 26.5]],
    ['mags: (258,17) → (242,25.5)', [258, 17], [242, 25.5]], ['tamsin: (253,2.1) → (270,16)', [253, 2.1], [270, 16]], ['goal inside a wall (snap test)', [250, 12.5], [0, 0]]] },
  { name: 'entrance: the player\'s house, front step to the bed', area: { x0: -46, x1: -10, z0: -20, z1: 4 }, routes: [['home step → bed', [-21, -6.4], [-32.2, -11.2]], ['home step → cistern', [-21, -6.4], [-28.5, -12.2]]] },
  { name: 'entrance: the Counting House, square to the ledger desk', area: { x0: -2, x1: 26, z0: -20, z1: 10 }, routes: [['square → ledger desk', [2, 6], [11, -8.4]], ['square → clerk counter', [2, 6], [16.3, -9.2]]] },
  { name: 'door permission: the bakery doorway open, then locked', area: { x0: -2, x1: 26, z0: -4, z1: 24 }, routes: [['square → bakery inside', [4, 6], [12, 12]]], locked: 'door:hh_bakery' },
];
for (const site of SITES) {
  const bs = boxesIn(site.area), blk = blocking(bs);
  const g = buildGrid(bs, site.area, R), m = meshFor(site.area, bs), q = new NavMeshQuery(m.nm);
  const res: any = { site: site.name, colliders: bs.length, gridCells: g.w * g.h, meshBuildMs: +m.ms.toFixed(1), meshTris: m.tris, routes: [] };
  for (const [label, a, b0] of site.routes) {
    let b = b0; if (label.startsWith('goal inside')) { const w = blk.find(x => x.minX > 240 && x.maxX < 262 && x.minZ > 14 && x.maxX - x.minX > 2); b = w ? [(w.minX + w.maxX) / 2, (w.minZ + w.maxZ) / 2] : [250, 20]; }
    const gr = findPath(g, a, b), gt = median(() => findPath(g, a, b));
    const near = q.findClosestPoint({ x: b[0], y: 0, z: b[1] }, { halfExtents: { x: 0.5, y: 2, z: 0.5 } });
    const snapped = near.success && near.point ? Math.hypot(near.point.x - b[0], near.point.z - b[1]) : null;
    const mr = q.computePath({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] }, { halfExtents: { x: 0.5, y: 2, z: 0.5 } });
    const mt = median(() => q.computePath({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] }, { halfExtents: { x: 0.5, y: 2, z: 0.5 } }));
    const mpts: P[] = mr.success ? mr.path.map(p => [p.x, p.z] as P) : [];
    const end = mpts.length ? mpts[mpts.length - 1] : null, endGap = end ? +Math.hypot(end[0] - b[0], end[1] - b[1]).toFixed(2) : null;
    res.routes.push({ label, from: a, to: b,
      grid: gr.ok ? { ok: true, ...judge(gr.points as P[], blk), ms: gt } : { ok: false, reason: gr.reason, ms: gt },
      navmesh: mr.success ? { ok: endGap !== null && endGap < 0.6, partialEndsAt: endGap !== null && endGap >= 0.6 ? end : null, endGap, snappedGoalBy: snapped === null ? 'no surface within 0.5 m' : +snapped.toFixed(2), ...judge(mpts, blk), ms: mt } : { ok: false, reason: (mr as any).error?.name ?? 'no path', snappedGoalBy: snapped, ms: mt } });
  }
  if (site.locked) {
    const d = geo.doors.find((x: any) => x.id === site.locked)?.box;
    if (d) {
      const bl = bs.concat([d]), gl = buildGrid(bl, site.area, R), ml = meshFor(site.area, bl), ql = new NavMeshQuery(ml.nm);
      // the inside: a point near the doorway the open grid reaches and the locked grid does not (found, not assumed)
      const [label0] = site.routes[0]; const cx = (d.minX + d.maxX) / 2, cz = (d.minZ + d.maxZ) / 2; let b: P | null = null, a: P = [cx, cz + 8];
      for (let k = 0; k < 16; k++) { const s0 = nearestFree(g, cx + Math.cos(k / 8 * Math.PI) * 8, cz + Math.sin(k / 8 * Math.PI) * 8, 1); if (s0) { a = s0; break; } }   // an outside start, 8 m off (as doors.ts)
      for (let r = 2; r <= 6 && !b; r += 0.4) for (let k = 0; k < 24 && !b; k++) { const c: P = [cx + Math.cos(k / 12 * Math.PI) * r, cz + Math.sin(k / 12 * Math.PI) * r]; const lr = findPath(gl, a, c); if (findPath(g, a, c).ok && !lr.ok && lr.reason === 'no-route') b = c; }   // a true inside: reachable open, 'no-route' locked (not merely beside the door)
      if (!b) { res.locked = { door: site.locked, note: 'no inside point found' }; out.sites.push(res); console.log(res.site, res.locked); continue; }
      const label = `outside (${a[0].toFixed(1)}, ${a[1].toFixed(1)}) → inside point (${b[0].toFixed(1)}, ${b[1].toFixed(1)})`; void label0;
      const go = findPath(g, a, b), mo = q.computePath({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] }, { halfExtents: { x: 0.5, y: 2, z: 0.5 } });
      const eo = mo.success && mo.path.length ? mo.path[mo.path.length - 1] : null;
      res.open = { grid: go.ok ? 'route' : 'refused: ' + (go as any).reason, navmesh: eo && Math.hypot(eo.x - b[0], eo.z - b[1]) < 0.6 ? 'route' : 'no route' };
      const gr = findPath(gl, a, b), mr = ql.computePath({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] }, { halfExtents: { x: 0.5, y: 2, z: 0.5 } });
      const end = mr.success && mr.path.length ? mr.path[mr.path.length - 1] : null;
      res.locked = { door: site.locked, label, grid: gr.ok ? 'route found (WRONG)' : 'refused: ' + gr.reason, navmesh: !end ? 'no path' : Math.hypot(end.x - b[0], end.z - b[1]) < 0.6 ? 'route found (WRONG)' : `partial: ends ${Math.hypot(end.x - b[0], end.z - b[1]).toFixed(1)} m short, at (${end.x.toFixed(1)}, ${end.z.toFixed(1)})` };
    }
  }
  out.sites.push(res);
  console.log(res.site); for (const r of res.routes) console.log('  ', r.label, '| grid', JSON.stringify(r.grid), '| mesh', JSON.stringify(r.navmesh)); if (res.locked) console.log('   open:', JSON.stringify(res.open), 'locked:', JSON.stringify(res.locked));
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
