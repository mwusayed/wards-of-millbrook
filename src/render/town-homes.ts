// Stage B (P10): every approved Millbrook home as data. Sites are the P08 survey's best free sites
// (playcanvas/audit/p08/geometry.json), each doorway facing the street its resident walks to. Pure: no three.js.
// Not here, and so still on their source schedules: Pip (owner choice O1), Tomlin, Tolan, Brannic, the man with no
// name, Aldric and Lira (O2, upper floors or ground-floor alternatives) and Garth (O3).
import { BAKERY } from './bakery';
import { cottage, homeWalls, WALL, type HomeLayout, type HomeBox, type HomeSpot } from './homekit';

export const HOMES: Record<string, HomeLayout> = {
  hh_bakery: BAKERY,
  // existing closed shells, opened and furnished (doorways where P08 found clear ground)
  hh_cael: cottage({ id: 'hh_cael', name: "Widow Cael's house", kind: 'shell', shell: { minX: 24, maxX: 31, minZ: -6, maxZ: 2, h: 3.0 }, door: { side: 'w', at: -2 }, residents: ['cael'] }),
  // the store's east side faces a 1.7 m alley behind the Tankard for z 12..15, so its doorway is beyond z 15.6 (P08)
  hh_store: cottage({ id: 'hh_store', name: "Sera's store", kind: 'shell', shell: { minX: -30, maxX: -22, minZ: 12, maxZ: 19, h: 3.0 }, door: { side: 'e', at: 17.2 }, residents: ['sera'] }),
  // Maren's cell leans on the chapel's west wall; its doorway is cut through that wall, south of the pews
  hh_chapel_cell: cottage({ id: 'hh_chapel_cell', name: "Maren's cell", kind: 'annex', shell: { minX: -21.75, maxX: -18, minZ: -22, maxZ: -17.5, h: 3.0 }, door: { side: 'e', at: -20.4 }, residents: ['maren'], walls: ['n', 's', 'w'] }),
  // new buildings at the P08 sites
  hh_smith_cottage: cottage({ id: 'hh_smith_cottage', name: "Dorran's cottage", kind: 'new', shell: { minX: 33, maxX: 39, minZ: 13.5, maxZ: 18.5, h: 3.0 }, door: { side: 'w', at: 16 }, residents: ['dorran'] }),
  hh_petch_cottage: cottage({ id: 'hh_petch_cottage', name: "Old Petch's cottage", kind: 'new', shell: { minX: -7, maxX: -1, minZ: -14.75, maxZ: -9.75, h: 3.0 }, door: { side: 's', at: -4 }, residents: ['petch'] }),
  hh_fenn_cottage: cottage({ id: 'hh_fenn_cottage', name: "Fenn's cottage", kind: 'new', shell: { minX: -40.5, maxX: -35.5, minZ: -23, maxZ: -17, h: 3.0 }, door: { side: 's', at: -38 }, residents: ['fenn'] }),
  hh_herb_cottage: cottage({ id: 'hh_herb_cottage', name: "Yara's herb cottage", kind: 'new', shell: { minX: -9, maxX: -3, minZ: -22.5, maxZ: -17.5, h: 3.0 }, door: { side: 's', at: -6 }, residents: ['yara'] }),
  hh_watch_barracks: cottage({ id: 'hh_watch_barracks', name: 'Watch barracks', kind: 'new', shell: { minX: 1.75, maxX: 6.75, minZ: 15.5, maxZ: 23.5, h: 3.2 }, door: { side: 's', at: 4.25 }, residents: ['renn', 'vole'] }),
};

/** Public seats for optional moments (P11): the two seats of the source's bench south of the square (world.ts, a
 *  2 x 0.5 m block 0.45 m high centred on (3, -8)). Sitters face the square (+z) with the hips just ahead of the middle,
 *  as the source seats its bench sitters (npcs.ts alignStops), and step onto the seat from the square side. */
export const PUBLIC_SPOTS: Record<string, HomeSpot> = {
  'public.bench.w': { x: 2.5, z: -7.94, yaw: Math.PI, clip: 'nap', approach: [2.5, -7.1], outdoors: true },
  'public.bench.e': { x: 3.5, z: -7.94, yaw: Math.PI, clip: 'nap', approach: [3.5, -7.1], outdoors: true },
};

/** Where two neighbours stand to chat (P11), CHAT_APART metres apart. */
export const CHAT_APART = 1.2;
export interface StandPlace { x: number; z: number; yaw: number }
/** Two standing places CHAT_APART apart on the line between the homes' doorways (their outside approach points), facing
 *  each other, the first on `a`'s side: at the middle of the line when both are `free`, else at the free point nearest
 *  the middle (a line between two doors can cross a house). Null when the line has no such point. */
export function chatPlaces(a: HomeLayout, b: HomeLayout, free: (x: number, z: number) => boolean): [StandPlace, StandPlace] | null {
  const [ax, az] = a.door.approach, [bx, bz] = b.door.approach, L = Math.hypot(bx - ax, bz - az);
  if (L < CHAT_APART) return null;
  const dx = (bx - ax) / L, dz = (bz - az) / L, h = CHAT_APART / 2;
  for (let k = 0; k <= L / 2 - h + 1e-9; k += 0.25) for (const sgn of k ? [-1, 1] : [1]) {
    const c = L / 2 + sgn * k, p = { x: ax + dx * (c - h), z: az + dz * (c - h) }, q = { x: ax + dx * (c + h), z: az + dz * (c + h) };
    if (!free(p.x, p.z) || !free(q.x, q.z) || !free((p.x + q.x) / 2, (p.z + q.z) / 2)) continue;
    return [{ x: p.x, z: p.z, yaw: Math.atan2(-dx, -dz) }, { x: q.x, z: q.z, yaw: Math.atan2(dx, dz) }];
  }
  return null;
}

/** Which existing wall an annex's doorway is cut through: the parent building's wall on the annex's door side. */
export const ANNEX_PARENT: Record<string, string> = { hh_chapel_cell: 'Chapel of the Quiet Flame' };

const overlaps = (a: { minX: number; maxX: number; minZ: number; maxZ: number }, b: typeof a) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;

/** The town's colliders once the homes are built, from colliders taken before P09 (the P08 dump): opened shells lose
 *  their old closed walls, an annex's doorway is cut through its parent's wall, and every home adds its walls and
 *  furniture. Used by the layout tests; the game builds the same walls with World.shell. */
export function townColliders(before: { minX: number; maxX: number; minZ: number; maxZ: number; h: number }[]): HomeBox[] {
  let out: HomeBox[] = before.map((b, i) => ({ id: `p08.${i}`, ...b, collide: true }));
  for (const L of Object.values(HOMES)) {
    const s = L.shell;
    if (L.kind === 'shell') out = out.filter(b => !(b.minX >= s.minX - WALL && b.maxX <= s.maxX + WALL && b.minZ >= s.minZ - WALL && b.maxZ <= s.maxZ + WALL));
    if (L.kind === 'annex') {
      const d = L.door, along = d.side === 'n' || d.side === 's', line = d.side === 'e' ? s.maxX : d.side === 'w' ? s.minX : d.side === 'n' ? s.minZ : s.maxZ;
      const gap = along ? { minX: d.at - d.width / 2, maxX: d.at + d.width / 2, minZ: line - WALL, maxZ: line + WALL } : { minX: line - WALL, maxX: line + WALL, minZ: d.at - d.width / 2, maxZ: d.at + d.width / 2 };
      out = out.flatMap(b => {
        if (!overlaps(b, gap)) return [b];
        return along ? [{ ...b, id: `${b.id}a`, maxX: gap.minX }, { ...b, id: `${b.id}b`, minX: gap.maxX }].filter(p => p.maxX - p.minX > 0.05)
          : [{ ...b, id: `${b.id}a`, maxZ: gap.minZ }, { ...b, id: `${b.id}b`, minZ: gap.maxZ }].filter(p => p.maxZ - p.minZ > 0.05);
      });
    }
    out.push(...homeWalls(L), ...L.furniture.filter(f => f.collide));
  }
  return out;
}
