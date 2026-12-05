// Townsfolk on their source schedules (pure TS, P12): the game's own stop rule, and where such a walker is when rebuilt
// from the clock. Stage B residents are rebuilt by their life drivers (P09 section 5); a source walker is rebuilt the same
// way on a load or a clock jump: at the stop for the hour, or, within the walk from the previous stop, on that walk at
// 1.6 m per game minute. Nothing here is saved.

export interface SourceStopLike { x: number; z: number; from: number; to: number; via?: [number, number][] }
type Pt = [number, number];

/** The stop for an hour of the day: hours before 06:00 count as 24+, and an hour no stop covers falls back to the
 *  first stop (the source's rule, Townsfolk.stopAt). */
export function sourceStopAt<S extends SourceStopLike>(stops: S[], hour: number): S {
  const h = hour < 6 ? hour + 24 : hour;
  return stops.find(s => h >= s.from && h < s.to) ?? stops[0];
}

const hourOf = (m: number) => (((m % 1440) + 1440) % 1440) / 60;

/** Where a source walker is at `minutes`: at the stop for the hour once the walk there is over, otherwise on the walk
 *  from the previous stop (its own `via`, or `route`'s waypoints, or the straight line) at `speed` m per game minute.
 *  `via` is what is still ahead of `at`. */
export function sourcePlace<S extends SourceStopLike>(stops: S[], minutes: number, route: (a: Pt, b: Pt) => Pt[] | null, speed = 1.6): { at: Pt; stop: S; via: Pt[] } {
  const stop = sourceStopAt(stops, hourOf(minutes)), end: Pt = [stop.x, stop.z];
  // when this stop began: the last minute at which the stop for the hour changed (none within a day: it never changes)
  let began = -1;
  for (let k = 0; k < 1440; k++) { const m = Math.floor(minutes) - k; if (sourceStopAt(stops, hourOf(m - 1)) !== stop) { began = m; break; } }
  if (began < 0) return { at: end, stop, via: [] };
  const prev = sourceStopAt(stops, hourOf(began - 1)), start: Pt = [prev.x, prev.z];
  const mid = stop.via ? stop.via.map(v => [v[0], v[1]] as Pt) : route(start, end) ?? [];
  const pts: Pt[] = [start, ...mid, end];
  let d = speed * Math.max(0, minutes - began);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < L) return { at: [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L], stop, via: pts.slice(i, -1) };
    d -= L;
  }
  return { at: end, stop, via: [] };
}
