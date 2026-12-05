// Safety: what keeps the player alive and the house theirs, whatever the plan. The order and thresholds are the
// original bot's, moved here unchanged (P03); a plan only tells safety what it needs (see PlanCtx), never skips it.
import * as B from '../../../src/sim/balance';
import { bot, ready } from './state';
import { mem } from './memory';
import { bind, tap } from './input';
import { say } from './overlay';
import { enemiesNear, itPos, night, rounds } from './world';
import { payTask, shopTask, useTask } from './actions';
import type { Decision, PlanCtx } from './planner';

/** Anywhere, in any plan: a wound dressed from the pack when away from home or underground. */
export function anywhere(g: any): Decision {
  const s = g.s, dungeon = g.world.dungeon as string | null;
  // a wound dressed from the pack, wherever we are (the medical kit at home is the same bandage)
  const farHome = Math.hypot(g.player.pos.x - g.world.places.home.x, g.player.pos.z - g.world.places.home.z) > 25;
  if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && (farHome || dungeon) && ready('packBandage') && !enemiesNear(g, 18).length) { bot.cooldown.packBandage = bot.bt + 6; bot.packUse = 'bandage'; bot.packTries = 0; g.openPack(); say(`Dressing a wound from the pack (${s.wounds.length} open)`); return null; }
  return undefined;
}

/** Underground: leave once the boss is down (claiming the hoard on the way), eat, Mend, and climb out when spent,
 *  beaten, parched or the instalment is due. */
export function inDungeon(g: any, d: 'mill' | 'chapel'): Decision {
  const s = g.s, S = g.S;
  const looted = (id: string) => s.flags.notesRead.includes('loot:' + id);
  const done = d === 'mill' ? s.flags.millCleared : S.flag(s, 'chapelCleared');
  if (done && (s.needs.hydration < 1200 || s.hp < 50)) bot.retreating = bot.retreating || 'done';
  if (done && !bot.retreating && !looted(d + '_crate_3') && itPos(g, d + '_crate_3')) return useTask(g, 'Claiming the hoard behind the boss', d + '_crate_3', undefined, undefined, 'q:' + d + '_crate_3', 9999);
  if (done && (s.needs.hydration < 1200 || s.hp < 50)) bot.retreating = bot.retreating || 'done';   // weak on the way out: run, don't trade blows
  if (done) return useTask(g, d === 'mill' ? 'The Patriarch is down: climbing out of the mill' : 'The Wraith is at rest: climbing out of the chapel', d + '_exit');
  if ((s.inventory.bread ?? 0) > 0 && s.needs.calories < 1500 && ready('eat')) { tap(bind(g, 'quickEat')); bot.cooldown.eat = bot.bt + 4; }
  if (s.hp < 55 && s.needs.hydration > 600 && s.mana >= (B.SPELLS as any).heal.mana && bot.bt > bot.healAt && !enemiesNear(g, 20).length) { bot.healAt = bot.bt + 3; g.slot('heal'); g.attack(); say('Casting Mend'); }
  // out of means (or beaten here once already): climb out, restock, come back
  const parched = s.needs.hydration < 1300 || (s.needs.calories < 500 && !(s.inventory.bread ?? 0));
  const owed = Math.max(0, B.INSTALMENT - s.paidThisCycle);
  if (owed > 0 && s.debt > 0 && g.GS.day(s) >= s.nextDueDay - 1 && s.crowns + 20 >= owed && !bot.retreating) { bot.retreating = 'debt'; say('The instalment is due today: going up to pay'); }
  if ((rounds(s) === 0 && s.mana < 8) || (s.hp < 40 && !(s.inventory.bandage ?? 0)) || bot.fellHere || parched) bot.retreating = bot.retreating || (parched ? 'parched' : bot.fellHere ? 'fell' : 'spent');
  // before walking out through what is left down here: catch breath (mana comes back fast; Mend turns it into health)
  if (bot.retreating && !done && (s.mana < 60 || s.hp < 60) && s.needs.hydration > 900 && bot.bt < bot.breathUntil && !enemiesNear(g, 22).length) return { label: 'Catching breath before the climb out', x: g.player.pos.x, z: g.player.pos.z, near: 99, hold: () => true };
  if (bot.retreating && !done) return useTask(g, bot.retreating === 'fell' ? 'Beaten down here: climbing out to recover and restock' : bot.retreating === 'parched' ? 'Water and food running out: climbing out' : bot.retreating === 'debt' ? 'Instalment due: climbing out to pay it' : 'Out of supplies: climbing out to restock', d + '_exit', undefined, undefined, 'q:' + d + '_exit', 30);
  return undefined;
}

/** The body: water and food first (with none, health drains away), wounds, health, the privy, sleep, washing. */
export function body(g: any, ctx: PlanCtx): Decision {
  const s = g.s, n = s.needs, h = ctx.h, nightStage = ctx.nightStage;
  // ---- stay alive: water and food before anything ----
  if (s.needs.hydration < 500 && ready('drink')) { const p = g.player.pos, home = Math.hypot(p.x + 28.5, p.z + 13), well = Math.hypot(p.x, p.z - 1.6); return useTask(g, 'Parched: drinking', home < well ? 'cistern' : 'well', undefined, undefined, 'drink', 6); }
  if (s.needs.calories < 400) { if ((s.inventory.bread ?? 0) > 0) { if (ready('eat') && !g.player.action) { tap(bind(g, 'quickEat')); bot.cooldown.eat = bot.bt + 4; say('Starving: eating'); } return null; } if (s.crowns >= 4 && ready('market')) { const t = shopTask(g, ['bread', 'bread', 'bread'], 'Starving: buying bread'); if (t) return t; } }
  if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('medical')) return useTask(g, `Wounded (${s.wounds.length}): dressing wounds at home`, 'medical', undefined, undefined, 'medical', 3);
  if (s.wounds.length && (s.inventory.bandage ?? 0) <= 0 && ready('market')) { const t = shopTask(g, Array(Math.min(6, s.wounds.length + 1)).fill('bandage'), 'Wounded and out of bandages: shopping', ctx.spare); if (t) return t; }   // P14: never with this week's instalment (only starving may dip into it)
  const hurt = s.hp < 45 && s.hp < g.GS.maxHp(s) - 5;
  if (hurt && ready('bed') && !(nightStage && night(h))) return useTask(g, 'Hurt: resting at home to heal', 'bed', undefined, undefined, 'bed', 25);
  // ---- the body ----
  if ((n.bladder > 270 || n.bowel > 200) && ready('privy')) return useTask(g, 'Needs the privy', 'privy');
  if (n.hydration < 1300 && ready('drink')) { const p = g.player.pos, home = Math.hypot(p.x + 28.5, p.z + 13), well = Math.hypot(p.x, p.z - 1.6); return useTask(g, 'Thirsty: ' + (home < well ? 'drinking from the cistern' : 'drinking at the well'), home < well ? 'cistern' : 'well', undefined, undefined, 'drink'); }
  if (n.calories < 1400 && (s.inventory.bread ?? 0) > 0 && !g.player.action && ready('eat')) { tap(bind(g, 'quickEat')); bot.cooldown.eat = bot.bt + 4; say('Ate a loaf from the pack'); return null; }
  if (!(nightStage && (night(h) || h >= 18) && n.fatigue < 90) && (h >= 22 || h < 5 || n.fatigue > 75) && ready('bed')) return useTask(g, h >= 22 || h < 5 ? 'Late: going to bed' : 'Exhausted: going to bed', 'bed', undefined, undefined, 'bed', 25);
  if (n.hygiene < 30 && ready('shower')) return useTask(g, 'Grubby: taking a shower', 'shower');
  return undefined;
}

/** The debt: every instalment on time (a day early after losing the house once); all of it when the plan says so. */
export function debt(g: any, ctx: PlanCtx): Decision {
  const s = g.s, owedNow = ctx.owedNow, payAll = ctx.payAll;
  const dueSoon = ctx.day >= s.nextDueDay - 1 - (mem.debtLost ? 1 : 0);
  if (s.debt > 0 && ready('clerk') && (payAll || (owedNow > 0 && s.crowns >= Math.min(owedNow, 10) && (dueSoon || s.crowns >= owedNow + 25 || ctx.payEarly))))
    return payTask(g, payAll);
  return undefined;
}
