// Self-care (P05): keep the character well. Stays in Millbrook, never goes looking for a fight, and works one ledger
// shift only when the week's instalment would otherwise be short. Every threshold here is gentler than the safety
// layer's emergency ones (which still run first); when a need still reaches the red (critical) band, the first one
// to fail gets its threshold moved one step earlier, within a cap, and that lesson is kept for this mode only.
import * as B from '../../../src/sim/balance';
import { bot, ready, type Task } from './state';
import { mem, learnFor } from './memory';
import { bind, tap } from './input';
import { say } from './overlay';
import { click } from './world';
import { shopTask, useTask } from './actions';
import { atHome, climbOut, earnInstalment, keepSolvent, plainContext } from './common';
import type { Planner, PlanCtx } from './planner';

type Need = 'hydration' | 'calories' | 'bladder' | 'bowel' | 'hygiene' | 'comfort' | 'fatigue' | 'stress';
/** When to act on each need: [default, one learning step, the furthest a lesson may move it]. Below for the "low"
 *  needs (water, food, hygiene, comfort), above for the "high" ones (bladder, bowel, fatigue, stress). */
export const SELFCARE: Record<Need, [number, number, number]> = {
  hydration: [1800, 200, 2600], calories: [1500, 200, 2200], hygiene: [55, 10, 80], comfort: [55, 5, 75],
  bladder: [220, -30, 120], bowel: [160, -25, 100], fatigue: [60, -5, 40], stress: [35, -5, 15],
};
const LOW: Need[] = ['hydration', 'calories', 'hygiene', 'comfort'];
const ORDER: Need[] = ['hydration', 'calories', 'bladder', 'bowel', 'fatigue', 'hygiene', 'stress', 'comfort'];
const NAME: Record<Need, string> = { hydration: 'Water', calories: 'Food', bladder: 'The bladder', bowel: 'The bowels', hygiene: 'Hygiene', comfort: 'Comfort', fatigue: 'Tiredness', stress: 'Stress' };
/** Comfort stock kept in the pack. */
export const STOCK = { bread: 3, bandage: 2 };

const data = () => mem.modes.selfcare.data as { th?: Partial<Record<Need, number>>; fails?: Partial<Record<Need, number>> };
/** This mode's threshold for a need: the default, moved by lessons (never past the cap). */
export function th(k: Need): number {
  const [d, step, cap] = SELFCARE[k], v = data().th?.[k];
  if (typeof v !== 'number' || !isFinite(v)) return d;
  return step > 0 ? Math.min(cap, Math.max(d, v)) : Math.max(cap, Math.min(d, v));
}
let failing = false;
/** Watch for a need in the red: the first to get there is acted on earlier from now on. */
function watch(g: any) {
  const n = g.s.needs, red = ORDER.filter(k => B.needBand(k, n[k]) === 'critical');
  if (!red.length) { failing = false; return; }
  if (failing) return;
  failing = true;
  const k = red[0], [, step, cap] = SELFCARE[k], d = data();
  (d.fails ??= {})[k] = (d.fails[k] ?? 0) + 1;
  const now = th(k), next = step > 0 ? Math.min(cap, now + step) : Math.max(cap, now + step);
  if (next !== now) { (d.th ??= {})[k] = next; learnFor('selfcare', `${NAME[k]} ran into the red first: acting on it sooner (${LOW.includes(k) ? 'below' : 'above'} ${next})`); }
}

function eatNow(g: any, why: string): Task | null | undefined {
  const s = g.s;
  if ((s.inventory.bread ?? 0) > 0) { if (ready('eat') && !g.player.action) { tap(bind(g, 'quickEat')); bot.cooldown.eat = bot.bt + 4; say(why + ': a loaf from the pack'); } return null; }
  return undefined;
}
const chair = (g: any, why: string, what: 'sit' | 'meditate'): Task | null => useTask(g, why, 'chair', m => click(m, `[data-a="${what}"]`) || 'done', undefined, 'chair', 45);

/** Looser thresholds other modes use to stay out of the red without becoming Self-care (Explore, the placeholders). */
export const LIGHT: Record<Need, number> = { hydration: 1300, calories: 1000, bladder: 260, bowel: 190, hygiene: 40, comfort: 35, fatigue: 65, stress: 55 };
/** Food: a loaf from the pack, else a loaf from the market with coin that is not the instalment. */
function food(g: any, ctx: PlanCtx, why: string): Task | null | undefined {
  const e = eatNow(g, why); if (e !== undefined) return e;
  if (ctx.spare >= g.GS.priceOf(g.s, 'bread') && ready('market')) { const t = shopTask(g, ['bread', 'bread', 'bread'], `${why}: buying bread`, ctx.spare); if (t) return t; }
  return undefined;
}
/** The evening (21:00–22:00, or from 19:00 when already tired): top up before the night, then bed. The safety layer
 *  sends everyone to bed at 22:00, or earlier when exhausted, without the top-ups: this gets there first. */
export function evening(g: any, ctx: PlanCtx, who: string): Task | null | undefined {
  const n = g.s.needs;
  if (!((ctx.h >= 21 && ctx.h < 22) || (ctx.h >= 19 && ctx.h < 22 && n.fatigue > 65))) return undefined;
  if (n.hydration < 2400 && ready('drink')) return useTask(g, 'Before bed: a drink of water', 'cistern', undefined, undefined, 'drink', 8);
  if (n.calories < 1800) { const f = food(g, ctx, 'Before bed'); if (f !== undefined) return f; }
  if ((n.bladder > 100 || n.bowel > 80) && ready('privy')) return useTask(g, 'Before bed: the privy', 'privy');
  if (ready('bed')) return useTask(g, `${who}: an early night`, 'bed', undefined, undefined, 'bed', 25);
  return undefined;
}
/** Keep every need out of trouble: Self-care's own thresholds (learned), or the LIGHT ones for other modes. */
export function upkeep(g: any, ctx: PlanCtx, light: boolean, who: string): Task | null | undefined {
  const s = g.s, n = s.needs, h = ctx.h, T = (k: Need) => light ? LIGHT[k] : th(k), hurt = s.hp < g.GS.maxHp(s) - 15;
  if (n.hydration < T('hydration') && ready('drink')) return useTask(g, `${who}: a drink of water`, 'cistern', undefined, undefined, 'drink', 8);
  if (n.calories < T('calories')) { const f = food(g, ctx, who); if (f !== undefined) return f; }
  if ((n.bladder > T('bladder') || n.bowel > T('bowel')) && ready('privy')) return useTask(g, `${who}: the privy`, 'privy');
  if (n.hygiene < T('hygiene') && ready('shower')) return useTask(g, `${who}: a shower`, 'shower');
  // a nap is two hours, but a bed taken from 18:00 sleeps till morning: naps only before 17:00 (the evening routine
  // handles the night)
  if ((n.fatigue > T('fatigue') || (!light && hurt)) && h >= 7 && h < 17 && ready('bed')) { if ((n.bladder > 150 || n.bowel > 110) && ready('privy')) return useTask(g, `${who}: the privy before a nap`, 'privy'); return useTask(g, hurt ? `${who}: resting to heal` : `${who}: a nap`, 'bed', undefined, undefined, 'bed', 25); }
  if (n.stress > T('stress') && ready('chair')) { const t = chair(g, `${who}: easing the stress by the fire`, n.stress > T('stress') + 15 && n.hydration > 1200 ? 'meditate' : 'sit'); if (t) return t; }
  if (n.comfort < T('comfort') && ready('chair')) { const t = chair(g, `${who}: sitting by the fire`, 'sit'); if (t) return t; }
  return undefined;
}

function plan(g: any, ctx: PlanCtx): Task | null {
  const s = g.s, n = s.needs, h = ctx.h;
  let d = evening(g, ctx, 'Self-care'); if (d !== undefined) return d;
  d = upkeep(g, ctx, false, 'Self-care'); if (d !== undefined) return d;
  const earn = earnInstalment(g, ctx) ?? keepSolvent(g, ctx); if (earn) return earn;
  // comfort stock, from coin that is not this week's instalment
  const want: string[] = [];
  for (let i = s.inventory.bread ?? 0; i < STOCK.bread; i++) want.push('bread');
  for (let i = s.inventory.bandage ?? 0; i < STOCK.bandage; i++) want.push('bandage');
  if (want.length && ctx.spare >= 6 && ready('market') && h >= 7 && h < 20) { const t = shopTask(g, want, 'Self-care: keeping bread and bandages in', ctx.spare); if (t) return t; }
  if (n.comfort < 80 && ready('chair') && h >= 7) { const t = chair(g, 'Self-care: resting by the fire', 'sit'); if (t) return t; }
  return atHome(g, 'All is well: resting at home');
}

export const selfcare: Planner = {
  // the watch runs with every think, before safety, so a need that safety is already rescuing still teaches
  id: 'selfcare', context: g => { watch(g); return plainContext(g); }, committed: () => undefined, dungeon: climbOut, plan, storyButtons: () => [], avoidFights: true,
};
