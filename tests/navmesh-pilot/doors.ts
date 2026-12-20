// Playtest pass: does each home's door, locked, actually close the home? For every door in the game's navigation
// (main.ts: a 1.2 m box on the threshold, 'open' in the shipped game), look for points within 6 m that the open floor
// reaches from 8 m outside and the locked floor does not. None found means locking that door would not seal the home
// (a second opening, or the box misses the doorway). Grid only (the game's own). npx tsx tests/navmesh-pilot/doors.ts <geometry.json>
import fs from 'node:fs';
import { buildGrid, findPath, nearestFree } from '../../src/sim/nav';
const geo = JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/geometry.json', 'utf8'));
const out: any[] = [];
for (const d of geo.doors) {
  const b = d.box, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, area = { x0: cx - 14, x1: cx + 14, z0: cz - 14, z1: cz + 14 };
  const bs = geo.colliders.filter((c: any) => c.maxX > area.x0 && c.minX < area.x1 && c.maxZ > area.z0 && c.minZ < area.z1);
  const open = buildGrid(bs, area, 0.3), shut = buildGrid(bs.concat([b]), area, 0.3);
  // an outside start: the free point 8 m away that the most points can be reached from
  let start: [number, number] | null = null;
  for (let k = 0; k < 16 && !start; k++) { const p = nearestFree(open, cx + Math.cos(k / 8 * Math.PI) * 8, cz + Math.sin(k / 8 * Math.PI) * 8, 1); if (p) start = p; }
  let sealed = 0, inside = 0;
  for (let r = 2; r <= 6; r += 0.4) for (let k = 0; k < 24; k++) { const c: [number, number] = [cx + Math.cos(k / 12 * Math.PI) * r, cz + Math.sin(k / 12 * Math.PI) * r];
    if (!start || !findPath(open, start, c).ok) continue; inside++; const l = findPath(shut, start, c); if (!l.ok && l.reason === 'no-route') sealed++; }   // 2 m+ from the door, and truly cut off
  out.push({ door: d.id, floor: d.floor, reachableNear: inside, closedOffWhenLocked: sealed });
}
console.table(out); fs.writeFileSync(process.argv[3] || '/tmp/doors.json', JSON.stringify(out, null, 1));
