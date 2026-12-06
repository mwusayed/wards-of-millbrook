// Pack roles for hounds and wolves (P15). Pure. One member presses the target; up to PACK_FLANK_SLOTS members take flank
// points PACK_FLANK_M from the target, each point checked by the caller's walkable(); a member with no valid point holds
// reserve. Roles hold for PACK_COMMIT_S unless the member is gone, separated beyond PACK_SEPARATION_M from its nearest
// packmate, or the target is lost. Navigation and collision stay authoritative: this only assigns intent.
import * as B from './balance';

export interface PackMember { id: number; x: number; z: number }
export interface PackAssignment { role: 'pressure' | 'flank' | 'reserve'; point: { x: number; z: number } | null; since: number }

export function assignPack(p: {
  packId: string; members: PackMember[]; target: { x: number; z: number } | null; now: number;
  walkable: (x: number, z: number) => boolean; prev: Map<number, PackAssignment>;
}): Map<number, PackAssignment> {
  const out = new Map<number, PackAssignment>();
  if (!p.target) return out;
  const ms = [...p.members].sort((a, b) => a.id - b.id);
  const near = (m: PackMember) => ms.filter(o => o.id !== m.id).reduce((d, o) => Math.min(d, Math.hypot(o.x - m.x, o.z - m.z)), Infinity);
  const live = ms.filter(m => ms.length === 1 || near(m) <= B.PACK_SEPARATION_M);
  if (!live.length) return out;
  const held = live.every(m => { const a = p.prev.get(m.id); return a && p.now - a.since < B.PACK_COMMIT_S; });
  if (held && live.every(m => p.prev.has(m.id))) {
    for (const m of live) out.set(m.id, p.prev.get(m.id)!);
    return out;
  }
  const pressurePrev = live.find(m => p.prev.get(m.id)?.role === 'pressure') ?? live[0];
  const others = live.filter(m => m.id !== pressurePrev.id);
  const slots = others.slice(0, B.PACK_FLANK_SLOTS);
  const assign = (m: PackMember, role: PackAssignment['role'], point: PackAssignment['point']): void => {
    const was = p.prev.get(m.id);
    out.set(m.id, { role, point, since: was && was.role === role ? was.since : p.now });
  };
  assign(pressurePrev, 'pressure', null);
  slots.forEach((m, k) => {
    const side = k % 2 === 0 ? 1 : -1;
    const base = Math.atan2(m.z - p.target!.z, m.x - p.target!.x);
    const ang = base + side * Math.PI / 2;
    const pt = { x: p.target!.x + Math.cos(ang) * B.PACK_FLANK_M, z: p.target!.z + Math.sin(ang) * B.PACK_FLANK_M };
    if (p.walkable(pt.x, pt.z)) assign(m, 'flank', pt); else assign(m, 'reserve', null);
  });
  for (const m of others.slice(B.PACK_FLANK_SLOTS)) assign(m, 'reserve', null);
  return out;
}
