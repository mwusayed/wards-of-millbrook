// Stage B: transient furniture and doorway reservations (pure TS). One holder per key; every claim carries an end time,
// so a stuck or interrupted resident cannot hold a spot or entrance forever. Nothing here is saved; residents reclaim
// their current place after a load (guide D12).
import * as B from './balance';
import { clearLine, findPath, fits, nearestFit, segmentClear, type NavGrid } from './nav';
export class Reservations {
  private held = new Map<string, { who: string; until: number }>();

  /** Claim `spot` for `who` until game minute `until`. True if `who` holds it afterwards (free, lapsed or already theirs). */
  claim(spot: string, who: string, now: number, until: number): boolean {
    const h = this.held.get(spot);
    if (h && h.who !== who && now < h.until) return false;
    this.held.set(spot, { who, until });
    return true;
  }
  /** Claim every key for `who` until `until`, or none of them: true if `who` holds them all afterwards (P11: both
   *  partners of a chat are taken together, so nobody is ever half in a conversation). */
  claimAll(keys: string[], who: string, now: number, until: number): boolean {
    for (const k of keys) { const h = this.held.get(k); if (h && h.who !== who && now < h.until) return false; }
    for (const k of keys) this.held.set(k, { who, until });
    return true;
  }
  /** Who holds `spot` at game minute `now`, if anyone. */
  holder(spot: string, now: number): string | null {
    const h = this.held.get(spot);
    return h && now < h.until ? h.who : null;
  }
  /** Give `spot` back; only its holder can. */
  release(spot: string, who: string) { if (this.held.get(spot)?.who === who) this.held.delete(spot); }
  /** Give back every spot `who` holds (a resident rebuilt after a load or a clock jump). */
  releaseAll(who: string) { for (const [k, h] of this.held) if (h.who === who) this.held.delete(k); }
}

/** P12: where waiter k (0..) stands for a held spot: LIFE_QUEUE_STEP × (k + 1) back from the approach, on the line from
 *  the spot through the approach (straight back, when the spot has no separate approach). Callers snap it to the walk
 *  grid. */
export function queuePlace(spot: [number, number], approach: [number, number], k: number, step = B.LIFE_QUEUE_STEP): [number, number] {
  let dx = approach[0] - spot[0], dz = approach[1] - spot[1], n = Math.hypot(dx, dz);
  if (n < 1e-6) { dx = 0; dz = 1; n = 1; }
  const d = step * (k + 1);
  return [approach[0] + (dx / n) * d, approach[1] + (dz / n) * d];
}

/** P12: queue place k for a held spot as a waiter will use it: queuePlace snapped to the walk grid, reached by a straight
 *  step when that line is clear (LIFE_QUEUE_STRAIGHT_R), otherwise by the route from the approach (waypoints between the
 *  ends). Null when there is no route, or the route is longer than the straight line by more than LIFE_QUEUE_DETOUR (the
 *  place lies round a wall or a bed): the waiter tries the next place instead. */
export function queueStand(g: NavGrid, spot: [number, number], approach: [number, number], k: number): { at: [number, number]; via: [number, number][] } | null {
  const raw = queuePlace(spot, approach, k), at = nearestFit(g, raw[0], raw[1], 1.5);
  if (!at) return null;
  if (segmentClear(g, approach, at, B.LIFE_QUEUE_STRAIGHT_R)) return { at, via: [] };      // a straight step back
  const r = findPath(g, approach, at);
  if (!r.ok || r.length > Math.hypot(at[0] - approach[0], at[1] - approach[1]) + B.LIFE_QUEUE_DETOUR) return null;
  return { at, via: r.points.slice(1, -1) };
}

/** Outside waiting places for a shared home doorway. The authored `wait` point stays first; additional places extend
 *  along the same clear side of the entrance. A place that needs a detour is not used because a doorway wait is a
 *  stationary hold, not a routed activity. */
export function doorQueueStands(g: NavGrid, threshold: [number, number], wait: [number, number], count = B.LIFE_QUEUE_PLACES): [number, number][] {
  if (count <= 0 || !fits(g, wait[0], wait[1]) || !findPath(g, threshold, wait).ok) return [];
  const out: [number, number][] = [[wait[0], wait[1]]];
  for (let k = 0; out.length < count && k < count - 1; k++) {
    const q = queueStand(g, threshold, wait, k);
    if (!q || q.via.length || !clearLine(g, wait, q.at)) continue;
    if (out.every(p => Math.hypot(p[0] - q.at[0], p[1] - q.at[1]) >= 2 * g.radius)) out.push(q.at);
  }
  return out;
}

/** A resident has passed the doorway only after holding its claim, coming within the near radius, then leaving the zone. */
export function doorPassed(holdingDoor: boolean, nearDoor: boolean, distance: number, zone: number): boolean {
  return holdingDoor && nearDoor && distance > zone;
}

export interface DoorWaitClaim { key: string; at: [number, number] }
/** Claim one distinct outside waiting place. `currentKey` renews a resident's existing place before trying another. */
export function claimDoorWait(reserve: Reservations, doorId: string, who: string, now: number, until: number,
  stands: [number, number][], currentKey: string | null = null): DoorWaitClaim | null {
  const prefix = `door-wait:${doorId}:`;
  if (currentKey?.startsWith(prefix)) {
    const i = Number(currentKey.slice(prefix.length));
    if (Number.isInteger(i) && i >= 0 && i < stands.length && reserve.claim(currentKey, who, now, until)) {
      return { key: currentKey, at: [stands[i][0], stands[i][1]] };
    }
  }
  for (let i = 0; i < stands.length; i++) {
    const key = `${prefix}${i}`;
    if (key !== currentKey && reserve.claim(key, who, now, until)) return { key, at: [stands[i][0], stands[i][1]] };
  }
  return null;
}
