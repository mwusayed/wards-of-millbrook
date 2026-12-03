// What a plan (Story now; Side Stories, Fortune, Self-care and Explore later) gives the arbiter, and what it gets back.
import type { Task } from './state';
import type { prepFor } from './actions';

/** A decision: a task to carry out; null when this think was handled without one (an instant action such as eating
 *  from the pack, or nothing possible right now); undefined when this layer has no opinion and the next one decides. */
export type Decision = Task | null | undefined;

/** What the safety layer needs to know about the plan before it judges the body and the purse. */
export interface PlanCtx {
  h: number; day: number;
  objs: { id: string; kind: string; stage: number; text: string; where: string | null }[];
  main: { id: string; kind: string; stage: number; text: string; where: string | null } | undefined;
  /** the plan needs the player up after dark (a night stage): no sleeping it away, no resting through it */
  nightStage: boolean;
  /** a big fight ahead and what to bring for it */
  big: string | null; want: ReturnType<typeof prepFor> | null; buy: string[];
  /** this week's instalment still owed, the coin held back for it, and what is left to spend */
  owedNow: number; reserve: number; spare: number;
  /** pay the whole debt now (the Story's true ending, once the wards are settled) */
  payAll: boolean;
  /** the plan itself asks for the instalment now (the first quest) */
  payEarly: boolean;
}

export interface Planner {
  id: string;
  /** what this plan needs from safety; computed once per think (reads only) */
  context(g: any): PlanCtx;
  /** a commitment that outranks ordinary safety (a fight already under way) */
  committed(g: any): Decision;
  /** inside a dungeon, after the dungeon safety (retreat, eat, mend) has had its say */
  dungeon(g: any, d: 'mill' | 'chapel'): Task | null;
  /** everything else: supplies, work, quests, notices, talk, patrol */
  plan(g: any, ctx: PlanCtx): Task | null;
  /** the story buttons in a conversation this plan may press, best first */
  storyButtons(m: HTMLElement): HTMLElement[];
  /** fight only what is about to hit (walk on past the rest): the modes that are not out looking for a fight */
  avoidFights?: boolean;
}
