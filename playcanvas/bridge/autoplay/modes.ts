// The planner for each mode. Story is the original bot's plan (story.ts); Self-care and Explore came in P05, Fortune
// in P06, Side Stories in P07. placeholder() remains for a mode added later before its planner exists: they say so in the banner and keep the
// player at home under the shared safety layer, out of dungeons, away from every story choice, and still earn the
// week's instalment when it would be short. A placeholder never claims a mode's objectives are done.
import { modeInfo, type ModeId } from './modeinfo';
import { atHome, climbOut, earnInstalment, keepSolvent, plainContext } from './common';
import { evening, upkeep } from './selfcare';
import type { Planner } from './planner';
import { story } from './story';
import { selfcare } from './selfcare';
import { explore } from './explore';
import { fortune } from './fortune';
import { side } from './sidestories';

export function placeholder(id: ModeId): Planner {
  const m = modeInfo(id);
  return {
    id, context: plainContext,
    committed: () => undefined,
    dungeon: climbOut,
    plan: (g, ctx) => {
      let u = evening(g, ctx, m.name); if (u !== undefined) return u;
      u = upkeep(g, ctx, true, m.name); if (u !== undefined) return u;
      return earnInstalment(g, ctx) ?? keepSolvent(g, ctx) ?? atHome(g, `${m.name} is not built yet (${m.phase}): keeping safe at home`);
    },
    storyButtons: () => [], avoidFights: true,
  };
}
export const PLANNERS: Record<ModeId, Planner> = {
  story, side, fortune, selfcare, explore,
};
