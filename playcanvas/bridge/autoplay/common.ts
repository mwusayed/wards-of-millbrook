// Pieces every mode that is not Story shares: its view for the safety layer, getting out of a dungeon, waiting at
// home, and earning the week's instalment when it would otherwise be short ("keep the house" holds in every mode).
import * as B from '../../../src/sim/balance';
import type { Task } from './state';
import { ready } from './state';
import { ledgerTask, shopping, useTask } from './actions';
import type { PlanCtx } from './planner';

/** What safety needs in a mode with no story of its own: no night stage, no big fight, the instalment held back,
 *  and never the whole debt at once (D08: paying it all can end the game; only Story may, by its fixed policy). */
export function plainContext(g: any): PlanCtx {
  const s = g.s, G = g.GS;
  const owedNow = Math.max(0, B.INSTALMENT - s.paidThisCycle), reserve = s.debt > 0 ? Math.min(owedNow, s.debt) : 0;
  return { h: G.hour(s), day: G.day(s), objs: [], main: undefined, nightStage: false, big: null, want: null, buy: shopping(s, null), owedNow, reserve, spare: Math.max(0, s.crowns - reserve), payAll: false, payEarly: false };
}
/** Underground in a mode that has no business there: climb out first. */
export const climbOut = (g: any, d: 'mill' | 'chapel'): Task | null => useTask(g, `Leaving the ${d === 'mill' ? 'Old Mill' : 'Sunken Chapel'} first`, d + '_exit', undefined, undefined, 'q:' + d + '_exit', 30);
/** Go home and wait there. */
export function atHome(g: any, label: string): Task {
  const h = g.world.places.home;
  return { label, x: h.x, z: h.z, near: 2.5, hold: () => true };
}
/** A ledger shift when this week's instalment is short and due within three days (one shift a day, 08:00–15:00). */
export function earnInstalment(g: any, ctx: PlanCtx): Task | null {
  const s = g.s;
  if (s.debt <= 0 || ctx.owedNow <= 0 || s.crowns >= ctx.owedNow + 5) return null;
  if (ctx.day < s.nextDueDay - 3 || !g.GS.canStartShift(s).ok || !ready('desk')) return null;
  return beforeShift(g) ?? ledgerTask(g);
}
/** A ledger shift when there is too little spare coin to keep bread in (any day; one shift a day, 08:00–15:00). */
export function keepSolvent(g: any, ctx: PlanCtx, minSpare = 12): Task | null {
  const s = g.s;
  if (ctx.spare >= minSpare || s.needs.fatigue > 70 || !g.GS.canStartShift(s).ok || !ready('desk')) return null;
  return beforeShift(g) ?? ledgerTask(g);
}
/** A shift is four hours at a desk: the privy and a drink first, so nothing runs into the red while working. */
function beforeShift(g: any): Task | null {
  const n = g.s.needs;
  if ((n.bladder > 80 || n.bowel > 60) && ready('privy')) return useTask(g, 'Before the shift: the privy', 'privy');
  if (n.hydration < 1500 && ready('drink')) return useTask(g, 'Before the shift: a drink of water', 'cistern', undefined, undefined, 'drink', 8);
  return null;
}
