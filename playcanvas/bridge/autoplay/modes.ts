// The planner for each mode. Story is the original bot's plan (story.ts). The others arrive in P05–P07; until then
// each is a safe placeholder that says so in the banner and keeps the player at home under the shared safety layer
// (water, food, wounds, sleep, instalments), out of dungeons and away from every story choice. A placeholder never
// claims a mode's objectives are done.
import * as B from '../../../src/sim/balance';
import type { Task } from './state';
import { modeInfo, type ModeId } from './modeinfo';
import { shopping, useTask } from './actions';
import type { Planner, PlanCtx } from './planner';
import { story } from './story';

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

function placeholder(id: ModeId): Planner {
  const m = modeInfo(id);
  return {
    id, context: plainContext,
    committed: () => undefined,
    dungeon: climbOut,
    plan: g => atHome(g, `${m.name} is not built yet (${m.phase}): keeping safe at home`),
    storyButtons: () => [],
  };
}
export const PLANNERS: Record<ModeId, Planner> = {
  story, side: placeholder('side'), fortune: placeholder('fortune'), selfcare: placeholder('selfcare'), explore: placeholder('explore'),
};
