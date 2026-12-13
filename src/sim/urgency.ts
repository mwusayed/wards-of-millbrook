// QoL item 4 (owner decision, 13 Dec 2026): each need past its urge gets a severity (1 urgent, 2 nearly an accident or
// a collapse) and the kind of place that relieves it, so the HUD can point to the nearest one. Pure; changes no numbers.
import * as B from './balance';

export type Relief = 'privy' | 'well' | 'bed' | 'food' | 'basin';
export interface Urgent { need: string; level: 1 | 2; relief: Relief }
type Needs = { calories: number; hydration: number; fatigue: number; bladder: number; bowel: number; hygiene: number };

export function urgentNeeds(n: Needs): Urgent[] {
  const T = B.T, out: Urgent[] = [];
  const add = (need: string, past: boolean, worse: boolean, relief: Relief) => { if (past) out.push({ need, level: worse ? 2 : 1, relief }); };
  add('bladder', n.bladder > T.bladderUrge, n.bladder > T.bladderAccident - 50, 'privy');
  add('bowel', n.bowel > T.bowelUrge, n.bowel > T.bowelAccident - 40, 'privy');
  add('hydration', n.hydration < T.dehydrated, n.hydration < T.dehydrated / 3, 'well');
  add('calories', n.calories < T.starving, n.calories < T.famished, 'food');
  add('fatigue', n.fatigue > T.exhausted, n.fatigue > T.collapseFatigue - 8, 'bed');
  add('hygiene', n.hygiene < T.filthy, false, 'basin');
  return out.sort((a, b) => b.level - a.level);
}

export function nearestRelief(kind: Relief, x: number, z: number, pts: { kind: string; x: number; z: number }[]) {
  let best: { x: number; z: number; d: number } | null = null;
  for (const p of pts) if (p.kind === kind) { const d = Math.hypot(p.x - x, p.z - z); if (!best || d < best.d) best = { x: p.x, z: p.z, d }; }
  return best;
}

/** The eight-point compass word from (x, z) to (tx, tz); north is -z. */
export function bearingWord(x: number, z: number, tx: number, tz: number): string {
  const a = (Math.atan2(tx - x, -(tz - z)) * 180 / Math.PI + 360) % 360;
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(a / 45) % 8];
}
