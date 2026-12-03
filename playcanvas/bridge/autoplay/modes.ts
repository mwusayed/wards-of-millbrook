// The planner for each mode. Story is the original bot's plan (story.ts); Self-care and Explore arrive in P05. The
// others (Side Stories P07, Fortune P06) are safe placeholders until then: they say so in the banner and keep the
// player at home under the shared safety layer, out of dungeons, away from every story choice, and still earn the
// week's instalment when it would be short. A placeholder never claims a mode's objectives are done.
import { modeInfo, type ModeId } from './modeinfo';
import { atHome, climbOut, earnInstalment, keepSolvent, plainContext } from './common';
import { evening, upkeep } from './selfcare';
import type { Planner } from './planner';
import { story } from './story';
import { selfcare } from './selfcare';
import { explore } from './explore';

function placeholder(id: ModeId): Planner {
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
  story, side: placeholder('side'), fortune: placeholder('fortune'), selfcare, explore,
};
