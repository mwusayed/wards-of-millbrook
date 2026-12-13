// P21-P23: the regional homes (Eastern Reach, Westmarch, southern coast), checked against the world as built (World(), with
// the regions' houses and their furniture). The same checks run for every region. Run: npm run test:regions
import assert from 'node:assert/strict';
import { World } from '../src/render/world';
import { EAST_HOMES, EAST_FLOORS } from '../src/render/east-homes';
import { WEST_HOMES, WEST_FLOORS, SOUTH_HOMES, SOUTH_FLOORS } from '../src/render/region-homes';
import { EAST_NPCS } from '../src/render/npcs_east';
import { WEST_NPCS } from '../src/render/npcs_west';
import { SOUTH_NPCS } from '../src/render/npcs_south';
import type { HomeLayout } from '../src/render/homekit';
import type { NpcDef } from '../src/render/npcs';
import { buildGrid, findPath, fits, type NavGrid } from '../src/sim/nav';
import * as B from '../src/sim/balance';
import * as RES from '../src/sim/residents';
import type { ResidentRoutine } from '../src/sim/residents';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const w = new World();
const grids = new Map<string, NavGrid>();
const ALL_FLOORS: Record<string, { x0: number; x1: number; z0: number; z1: number }> = { ...EAST_FLOORS, ...WEST_FLOORS, ...SOUTH_FLOORS };
const grid = (floor: string) => { let g = grids.get(floor); if (!g) { g = buildGrid(w.colliders.filter(b => !Object.values(w.homes).some(h => h.privyDoor.box === b)), ALL_FLOORS[floor]); grids.set(floor, g); } return g; };
const inside = (p: { x: number; z: number }, r: { minX: number; maxX: number; minZ: number; maxZ: number }, m = 0) => p.x >= r.minX - m && p.x <= r.maxX + m && p.z >= r.minZ - m && p.z <= r.maxZ + m;
const REGIONS: { name: string; homes: Record<string, HomeLayout>; npcs: NpcDef[]; routines: Record<string, ResidentRoutine> | undefined }[] = [
  { name: 'east', homes: EAST_HOMES, npcs: EAST_NPCS, routines: (RES as Record<string, unknown>).EAST_ROUTINES as Record<string, ResidentRoutine> | undefined },
  { name: 'west', homes: WEST_HOMES, npcs: WEST_NPCS, routines: (RES as Record<string, unknown>).WEST_ROUTINES as Record<string, ResidentRoutine> | undefined },
  { name: 'south', homes: SOUTH_HOMES, npcs: SOUTH_NPCS, routines: (RES as Record<string, unknown>).SOUTH_ROUTINES as Record<string, ResidentRoutine> | undefined },
];
const homes = REGIONS.flatMap(R => Object.values(R.homes));
const ALL_NPCS = REGIONS.flatMap(R => R.npcs);
const residentOf = new Map(homes.flatMap(L => L.residents.map(r => [r, L] as const)));

t('P18: every home, Millbrook and regions, knows its own window panes, which stay out of the static merge', () => {
  const all = Object.keys(w.homes);
  assert.equal(all.length, 22);
  for (const id of all) {
    // two homes have no window of their own: the bakery's back room (its walls are the bakery's, no window drawn) and
    // the woodcutters' hut (east.ts built it windowless); they stay dark, as in the source
    const panes = w.homeWindows.get(id) ?? [], none = ['hh_bakery', 'hh_woodcutters'];
    assert.ok(none.includes(id) ? panes.length === 0 : panes.length >= 1, `${id}: ${panes.length} window panes`);
    for (const m of panes) assert.ok(m.parent, `${id}: a pane was merged away`);
  }
});
t('every regional home matches a building its region built, footprint for footprint', () => {
  for (const L of homes) {
    const b = w.buildings.find(x => Math.abs(x.minX - L.shell.minX) < 1e-6 && Math.abs(x.maxX - L.shell.maxX) < 1e-6 && Math.abs(x.minZ - L.shell.minZ) < 1e-6 && Math.abs(x.maxZ - L.shell.maxZ) < 1e-6);
    assert.ok(b, `${L.id}: no building at its footprint`); assert.equal(b!.name, L.name);
  }
});

t('each home is furnished in the world (its privy door and bed covers exist)', () => {
  for (const L of homes) { const h = w.homes[L.id]; assert.ok(h, L.id); assert.ok(h.privyDoor.box); assert.equal(Object.keys(h.covers).length, L.residents.length); }
});

t('the doorway is the one east.ts cut: the approach is outside and the threshold in the wall gap', () => {
  for (const L of homes) {
    const [ax, az] = L.door.approach; assert.ok(!inside({ x: ax, z: az }, L.shell), `${L.id}: approach inside the house`);
    const [tx, tz] = L.door.threshold;
    assert.ok(!w.colliders.some(b => b.h > 1 && tx > b.minX && tx < b.maxX && tz > b.minZ && tz < b.maxZ), `${L.id}: threshold inside a wall`);
  }
});

t('inside each home the walk from bed to privy and from privy to basin is short (at most 8 m): the planner allows minutes, not a crossing', () => {
  for (const L of homes) {
    const g = grid(L.floor!), privy = L.spots[`${L.id}.privy`].approach!, wash = L.spots[`${L.id}.wash`];
    for (const r of L.residents) {
      const bed = L.spots[`${L.id}.bed.${r}`].approach!;
      const a = findPath(g, bed, privy) as { ok: boolean; length: number }; assert.ok(a.ok && a.length <= 8, `${L.id}: bed of ${r} to privy ${a.ok ? a.length.toFixed(1) : 'none'} m`);
    }
    const b = findPath(g, privy, wash.approach ?? [wash.x, wash.z]) as { ok: boolean; length: number }; assert.ok(b.ok && b.length <= 8, `${L.id}: privy to basin ${b.ok ? b.length.toFixed(1) : 'none'} m`);
  }
});

t('every resident has exactly one bed, in their own home; nobody shares a bed', () => {
  const beds = new Map<string, string>();
  for (const L of homes) for (const r of L.residents) {
    const f = L.furniture.filter(f => f.id === `bed.${r}`); assert.equal(f.length, 1, `${r} beds in ${L.id}`);
    const key = `${L.id}/${f[0].id}`; assert.ok(!beds.has(key)); beds.set(key, r);
  }
});

t('furniture stands inside the interior and nothing overlaps (privy walls may meet)', () => {
  for (const L of homes) {
    for (const f of L.furniture) assert.ok(inside({ x: f.minX, z: f.minZ }, L.interior, 1e-6) && inside({ x: f.maxX, z: f.maxZ }, L.interior, 1e-6), `${L.id}: ${f.id} outside`);
    for (let i = 0; i < L.furniture.length; i++) for (let j = i + 1; j < L.furniture.length; j++) {
      const a = L.furniture[i], b = L.furniture[j]; if (a.privyWall && b.privyWall) continue;
      const ov = a.minX < b.maxX - 1e-6 && b.minX < a.maxX - 1e-6 && a.minZ < b.maxZ - 1e-6 && b.minZ < a.maxZ - 1e-6;
      assert.ok(!ov, `${L.id}: ${a.id} overlaps ${b.id}`);
    }
  }
});

t("the kit's furniture never overlaps what east.ts already put inside (the Varleys' hearth stays where it is)", () => {
  for (const L of homes) {
    const mine = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) => L.furniture.some(f => Math.abs(f.minX - b.minX) < 1e-3 && Math.abs(f.maxX - b.maxX) < 1e-3 && Math.abs(f.minZ - b.minZ) < 1e-3 && Math.abs(f.maxZ - b.maxZ) < 1e-3);
    const theirs = w.colliders.filter(b => b.h > 0.05 && b.minX >= L.interior.minX - 0.01 && b.maxX <= L.interior.maxX + 0.01 && b.minZ >= L.interior.minZ - 0.01 && b.maxZ <= L.interior.maxZ + 0.01 && !mine(b) && !Object.values(w.homes).some(h => h.privyDoor.box === b));
    for (const f of L.furniture) for (const b of theirs)
      assert.ok(!(f.minX < b.maxX - 1e-6 && b.minX < f.maxX - 1e-6 && f.minZ < b.maxZ - 1e-6 && b.minZ < f.maxZ - 1e-6), `${L.id}: ${f.id} overlaps an existing piece at ${[b.minX, b.maxX, b.minZ, b.maxZ].map(v => v.toFixed(2))}`);
  }
});

t('no furniture stands on or in front of the doorway, and nothing blocks the way in', () => {
  for (const L of homes) {
    const g = grid(L.floor!);
    const r = findPath(g, L.door.approach, L.door.exit);
    assert.ok(r.ok, `${L.id}: cannot walk in through the door`);
  }
});

t('every home spot is reachable from the street doorway on its floor', () => {
  for (const L of homes) {
    const g = grid(L.floor!);
    for (const [id, sp] of Object.entries(L.spots)) {
      const goal: [number, number] = sp.approach ?? [sp.x, sp.z];
      const r = findPath(g, L.door.approach, goal);
      assert.ok(r.ok, `${L.id}: ${id} unreachable (${goal.map(v => v.toFixed(2))})`);
    }
  }
});

t("every resident's day stops are reachable from their door on the same floor", () => {
  for (const n of ALL_NPCS) {
    const L = residentOf.get(n.id); if (!L) continue;
    const g = grid(L.floor!);
    for (const [k, st] of n.stops.entries()) {
      if (st.to > 26 && st.from >= 17) continue;   // the night stop is replaced by home
      assert.ok(st.x >= g.area.x0 && st.x <= g.area.x1 && st.z >= g.area.z0 && st.z <= g.area.z1, `${n.id} stop ${k} off the floor`);
      const r = findPath(g, L.door.approach, [st.x, st.z]);
      assert.ok(r.ok, `${n.id}: stop ${k} (${st.x}, ${st.z}) unreachable from ${L.id}`);
    }
  }
});

t("walking minutes cover the routes at the resident's own walking speed (m per game minute) with 15% to spare: door to first stop, stop to stop, last stop home", () => {
  for (const R of REGIONS) for (const r of Object.values(R.routines ?? {})) {
    const L = R.homes[r.household], g = grid(L.floor!), n = R.npcs.find(x => x.id === r.id)!;
    const at = (a: string): [number, number] => { const st = n.stops[+a.slice(5)]; return [st.x, st.z]; };
    const speed = n.speed ?? 1.6, need = (len: number) => (len / speed) * 1.15;
    let prev: [number, number] = L.door.approach;
    for (const w of r.work) {
      const p = findPath(g, prev, at(w.anchor)); assert.ok(p.ok);
      const len = (p as { length: number }).length;
      assert.ok(w.walk >= need(len), `${r.id} ${w.anchor}: ${w.walk} min for ${len.toFixed(1)} m at ${speed} m/min (needs ${Math.ceil(need(len))})`);
      prev = at(w.anchor);
    }
    const p = findPath(g, prev, L.door.approach); assert.ok(p.ok);
    const len = (p as { length: number }).length;
    assert.ok(r.walkHome >= need(len), `${r.id} home: ${r.walkHome} min for ${len.toFixed(1)} m at ${speed} m/min (needs ${Math.ceil(need(len))})`);
  }
});

t('the Varleys can still reach the farm hearth the player uses (in front of it, inside its radius)', () => {
  const it = w.interactables.find(i => i.id === 'farm_hearth')!, L = EAST_HOMES.hh_varley;
  const p = findPath(grid('east-farm'), L.door.approach, [it.pos.x, it.pos.z]); assert.ok(p.ok, 'farm hearth unreachable');
});

t('every resident with a home has a routine, and every routine a home in its region', () => {
  for (const R of REGIONS) {
    assert.ok(R.routines, `${R.name}: no routines`);
    const housed = Object.values(R.homes).flatMap(L => L.residents).sort();
    assert.deepEqual(Object.keys(R.routines!).sort(), housed, R.name);
  }
});

t('the floors are separate: no regional floor overlaps another or Millbrook', () => {
  const fs = Object.entries(ALL_FLOORS).map(([id, a]) => ({ id, ...a })).concat([{ id: 'town', ...B.TOWN_AREA }]);
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j];
    assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, `${a.id} overlaps ${b.id}`);
  }
});

console.log(`${passed} passed`);
