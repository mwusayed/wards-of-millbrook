// Ranged cover and fear (P16). Pure: no three, PlayCanvas, DOM or bot bridge.
import * as B from './balance';

export interface CoverPoint { x: number; z: number; reachable: boolean; hidden: boolean; routeCost: number }
/** The cover point a ranged enemy uses: reachable, and actually hidden from the threat (occluded), cheapest by route then
 *  by distance to the target. Null when none qualifies: the enemy then engages in the open. It never hides at an
 *  unreachable or unoccluded point, and never fires from cover the rules did not validate. */
export function chooseCover(points: CoverPoint[], threat: { x: number; z: number }): CoverPoint | null {
  let best: CoverPoint | null = null, bestScore = Infinity;
  for (const p of points) {
    if (!p.reachable || !p.hidden || !Number.isFinite(p.routeCost)) continue;
    const score = p.routeCost + 0.1 * Math.hypot(p.x - threat.x, p.z - threat.z);
    if (score < bestScore || (score === bestScore && best && (p.x < best.x || (p.x === best.x && p.z < best.z)))) { best = p; bestScore = score; }
  }
  return best;
}

/** Fear with hysteresis: enters at or below FEAR_ENTER_HP for eligible kinds, exits only at or above FEAR_EXIT_HP and
 *  after FEAR_COMMIT_S. Undead and other kinds never enter fear. */
export interface FearState { fleeing: boolean; since: number }
export function updateFear(kind: string, hpFrac: number, now: number, s: FearState, enabled: boolean = B.FEAR_ENABLED): FearState {
  if (!B.FEAR_KINDS.includes(kind) || !enabled) return { fleeing: false, since: now };
  if (!s.fleeing) return hpFrac <= B.FEAR_ENTER_HP ? { fleeing: true, since: now } : s;
  if (hpFrac >= B.FEAR_EXIT_HP && now - s.since >= B.FEAR_COMMIT_S) return { fleeing: false, since: now };
  return s;
}

/** One payout per (encounter, entity). Retreat, region reentry and a kill after retreat never pay twice. */
export class RewardLedger {
  private paid = new Set<string>();
  pay(encounterId: string, entityId: number): boolean {
    const k = `${encounterId}:${entityId}`;
    if (this.paid.has(k)) return false;
    this.paid.add(k); return true;
  }
}

/** F8: the points a gunner considers for cover, in tiers. First P16's own ring (8 bearings at 3 m); only if none of
 *  those is both reachable and hidden, 12 bearings at 2 m and at 4.5 m. A single ring often had no point clear of the
 *  wall and hidden behind it, depending on where the gunner stood; the fallback finds one without changing any choice
 *  the P16 ring already made. */
export function coverRing(x: number, z: number): { x: number; z: number; r: number }[][] {
  const ring = (r: number, n: number) => Array.from({ length: n }, (_, k) => ({ x: x + Math.cos(k * 2 * Math.PI / n) * r, z: z + Math.sin(k * 2 * Math.PI / n) * r, r }));
  return [ring(3, 8), [...ring(2, 12), ...ring(4.5, 12)]];
}
