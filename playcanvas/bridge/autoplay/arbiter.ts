// The arbiter: safety first, then the plan, in the original bot's order (P03 keeps every step where it was).
//   1. anywhere: a wound dressed from the pack away from home
//   2. underground: dungeon safety (leave when done, eat, Mend, climb out), then the plan's dungeon goals
//   3. the plan's commitment (the gate fight under way)
//   4. the body (water, food, wounds, health, privy, sleep, washing), with the plan's needs (a night stage) in view
//   5. the debt (instalments; the whole debt only when the plan says so)
//   6. the plan (supplies, work, quests, notices, talk, patrol)
import type { Task } from './state';
import * as safety from './safety';
import type { Planner } from './planner';

/** Which layer made the last decision (read by the diagnostics). */
export let lastLayer = '';
export function decide(g: any, planner: Planner): Task | null {
  let d = safety.anywhere(g); if (d !== undefined) return lastLayer = 'safety', d;
  const dungeon = g.world.dungeon as string | null;
  if (dungeon === 'mill' || dungeon === 'chapel') {
    d = safety.inDungeon(g, dungeon); if (d !== undefined) return lastLayer = 'safety', d;
    return lastLayer = planner.id, planner.dungeon(g, dungeon);
  }
  d = planner.committed(g); if (d !== undefined) return lastLayer = planner.id, d;
  const ctx = planner.context(g);
  d = safety.body(g, ctx); if (d !== undefined) return lastLayer = 'safety', d;
  d = safety.debt(g, ctx); if (d !== undefined) return lastLayer = 'safety', d;
  return lastLayer = planner.id, planner.plan(g, ctx);
}
