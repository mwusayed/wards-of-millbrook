// Fortune (P06): earn coin and keep supplies up. Works the ledger, takes Vale notices from the board and loots dungeon
// crates it can already reach, choosing by measured net reward per game hour (reward minus supplies used, fees and
// losses, over all the time spent: travel, waiting, recovery). Every activity starts from a cautious prior and is
// shrunk towards it, so one lucky (or unlucky) result cannot settle the matter; an activity that keeps losing money
// is set aside for three days. This week's instalment is never spent (it is not "spendable"); the whole debt is never
// paid here (D08). Bosses and main-quest steps are never part of the plan.
// Savings target (D06, proposed): spendable savings = crowns − this week's instalment still owed. At the target
// (default 300, configurable) Fortune hands over to Self-care with a notice. Net wallet growth is measured separately.
import * as B from '../../../src/sim/balance';
import { bot, ready, VALE_SITES, type Task } from './state';
import { mem, saveMem, learnFor } from './memory';
import { say, toast } from './overlay';
import { click, itPos, rounds } from './world';
import { ledgerTask, shopTask, useTask } from './actions';
import { atHome, plainContext } from './common';
import { evening, upkeep } from './selfcare';
import type { Planner, PlanCtx } from './planner';

/** What a kind of work is expected to bring before any sample exists: net crowns and game hours (bot-only priors). */
export const PRIOR: Record<string, { net: number; hours: number }> = {
  ledger: { net: 45, hours: 4.8 }, courier: { net: 22, hours: 2.2 }, recovery: { net: 34, hours: 3 }, sweep: { net: 30, hours: 3.2 }, bounty: { net: 35, hours: 3 }, crates: { net: 25, hours: 2.5 },
};
const PRIOR_WEIGHT = 2;                                             // samples' worth of trust in the prior
export const STOCK = { bread: 3, bandage: 2, rounds: 30 };           // kept in the pack (bot-only constants)
export const DEFAULT_TARGET = 300;
const COMBAT = new Set(['sweep', 'recovery', 'bounty']);

interface Sample { n: number; sum: number; sum2: number; hours: number }
interface FortuneData { target?: number; samples?: Record<string, Sample>; dropped?: Record<string, number>; log?: { act: string; net: number; hours: number; day: number }[] }
const data = () => mem.modes.fortune.data as FortuneData;
export const target = () => { const t = data().target; return typeof t === 'number' && t > 0 && isFinite(t) ? t : DEFAULT_TARGET; };
export function setTarget(v: number) { if (v > 0 && isFinite(v)) { data().target = Math.round(v); saveMem(); } }

/** The value of what is in the pack that work uses up (so buying supplies is not counted as a loss). */
function stockValue(g: any) {
  const s = g.s, G = g.GS, ammo = G.priceOf(s, 'ammo') / 6;
  return rounds(s) * ammo + (s.inventory.bandage ?? 0) * G.priceOf(s, 'bandage') + (s.inventory.bread ?? 0) * G.priceOf(s, 'bread') + (s.inventory.draught ?? 0) * 12;
}
const wealth = (g: any) => g.s.crowns + stockValue(g);
/** Expected net crowns per game hour for an activity, from its samples shrunk towards the prior. */
export function rate(act: string): { perHour: number; net: number; hours: number; n: number; sd: number } {
  const p = PRIOR[act] ?? { net: 0, hours: 3 }, s = data().samples?.[act] ?? { n: 0, sum: 0, sum2: 0, hours: 0 }, k = PRIOR_WEIGHT;
  const net = (p.net * k + s.sum) / (k + s.n), hours = Math.max(0.5, (p.hours * k + s.hours) / (k + s.n));
  const sd = s.n > 1 ? Math.sqrt(Math.max(0, (s.sum2 - s.sum * s.sum / s.n) / (s.n - 1))) : 0;
  return { perHour: net / hours, net, hours, n: s.n, sd };
}
function dropped(act: string, day: number) { const d = data().dropped?.[act]; return d !== undefined && day < d + 3; }
/** What is being worked on now, to measure it when it ends. */
let cur: { act: string; t0: number; w0: number; id?: string } | null = null;
function begin(g: any, act: string, id?: string) { if (cur && cur.act === act && cur.id === id) return; cur = { act, t0: g.s.minutes, w0: wealth(g), id }; }
function finish(g: any, why: string) {
  if (!cur) return;
  const net = Math.round(wealth(g) - cur.w0), hours = Math.max(0.1, (g.s.minutes - cur.t0) / 60), d = data(), act = cur.act;
  const smp = ((d.samples ??= {})[act] ??= { n: 0, sum: 0, sum2: 0, hours: 0 }); smp.n++; smp.sum += net; smp.sum2 += net * net; smp.hours += hours;
  (d.log ??= []).push({ act, net, hours: +hours.toFixed(2), day: g.GS.day(g.s) }); if (d.log.length > 60) d.log.shift();
  say(`Fortune: ${act} ${why}, ${net >= 0 ? '+' : ''}${net} crowns in ${hours.toFixed(1)} h`);
  const r = rate(act);
  if (smp.n >= 3 && r.net < 0 && !dropped(act, g.GS.day(g.s))) { (d.dropped ??= {})[act] = g.GS.day(g.s); learnFor('fortune', `${act} keeps losing money (${r.net.toFixed(0)} a time): setting it aside for three days`); }
  saveMem(); cur = null;
}
/** Notice what ended since the last think: a shift paid out, a notice collected or lost. */
function observe(g: any) {
  const s = g.s;
  if (cur?.act === 'ledger' && !s.shift && s.job.lastShiftDay === g.GS.day(s) && !g.modalOpen()) finish(g, 'shift done');
  else if (cur && cur.act !== 'ledger' && cur.act !== 'crates' && (!s.active || s.active.id !== cur.id)) finish(g, s.active ? 'replaced' : 'done');
  else if (cur?.act === 'crates' && !g.world.dungeon && g.player.pos.z < 40) finish(g, 'run done');
  if (s.shift && cur?.act !== 'ledger') begin(g, 'ledger');
  if (s.active && (!cur || cur.id !== s.active.id)) begin(g, s.active.elite ? 'bounty' : s.active.kind, s.active.id);
}
/** Can this notice be taken now, and what is it worth an hour? */
function noticeScore(g: any, c: any, day: number): number | null {
  const s = g.s, act = c.elite ? 'bounty' : c.kind;
  if (!VALE_SITES.includes(c.site) || dropped(act, day)) return null;
  if (COMBAT.has(act) && (rounds(s) < 18 || (s.inventory.bandage ?? 0) < 1 || s.hp < 70)) return null;   // not equipped: fail safe, pick something else
  const r = rate(act), pay = g.GS.contractPay(s, c);
  return (r.net + (pay - (PRIOR[act]?.net ?? 0) - 10) * 0.5) / r.hours;                             // the notice's own pay nudges the estimate
}
/** Dungeon crates already within reach: a dungeon the player has entered before, crates before the boss unlooted. */
function crateRun(g: any, inside: 'mill' | 'chapel' | null): string[] {
  const s = g.s, list: string[] = [], looted = (id: string) => s.flags.notesRead.includes('loot:' + id);
  for (const d of ['mill', 'chapel'] as const) {
    if (inside && inside !== d) continue;
    const entered = d === 'mill' ? !!s.flags.millEntered : !!s.story.flags.chapelEntered;
    const bossDown = d === 'mill' ? !!s.flags.millCleared : !!g.S.flag(s, 'chapelCleared');
    if (!entered) continue;
    for (const id of [`${d}_crate_1`, `${d}_crate_2`, ...(bossDown ? [`${d}_crate_3`] : [])]) if (!looted(id) && (inside ? !!itPos(g, id) : true)) list.push(id);
  }
  return list;
}

function plan(g: any, ctx: PlanCtx): Task | null {
  const s = g.s, G = g.GS, h = ctx.h, day = ctx.day;
  let u = evening(g, ctx, 'Fortune'); if (u !== undefined) return u;
  u = upkeep(g, ctx, true, 'Fortune'); if (u !== undefined) return u;
  // the savings target: spendable coin beyond this week's instalment
  if (ctx.spare >= target() && !s.active) {
    if (bot.requested !== 'selfcare') { bot.requested = 'selfcare'; bot.requestedAt = bot.bt; say(`Fortune: ${ctx.spare} crowns saved beyond the instalment (target ${target()}): handing over to Self-care`); toast(`Fortune: target of ${target()} crowns reached — switching to Self-care`, '#7fdc8c', 3000); }
    return atHome(g, `Fortune: target reached (${ctx.spare}/${target()})`);
  }
  // a notice in hand: finish it (collect, carry back, sweep, deliver), by day and in health
  const c = s.active;
  if (c && G.contractReady(s) && (c.kind !== 'recovery' || s.carryingCrate)) return useTask(g, `Fortune: notice done, collecting ${G.contractPay(s, c)} crowns`, 'board', () => 'done');
  if (c && c.kind === 'recovery' && s.carryingCrate) return useTask(g, 'Fortune: carrying the goods back to the board', 'board', () => 'done');
  if (c && s.hp >= 45 && h >= 6 && h < 19 && VALE_SITES.includes(c.site)) {
    if (c.kind === 'sweep') { const p = g.world.sites[c.site]; if (p) return { label: `Fortune: ${c.title} (${c.progress}/${c.count})`, x: p.x, z: p.z, near: 6, hold: () => !G.contractReady(g.s) }; }
    else return useTask(g, `Fortune: ${c.title}`, 'cairn_' + c.site);
  }
  if (c) return atHome(g, `Fortune: ${c.title} waits for daylight and health`);
  // supplies for the work, from spendable coin only
  const want: string[] = []; let r = rounds(s);
  while (r < STOCK.rounds && want.length < 6) { want.push('ammo'); r += 6; }
  for (let i = s.inventory.bandage ?? 0; i < STOCK.bandage; i++) want.push('bandage');
  for (let i = s.inventory.bread ?? 0; i < STOCK.bread; i++) want.push('bread');
  if (want.length && ctx.spare >= 8 && ready('market') && h >= 7 && h < 20) { const t = shopTask(g, want, 'Fortune: stocking up for the work', ctx.spare - 4); if (t) return t; }
  // the best paying work available now, per game hour
  const options: { act: string; perHour: number; task: () => Task | null }[] = [];
  if (G.canStartShift(s).ok && ready('desk') && !dropped('ledger', day)) options.push({ act: 'ledger', perHour: rate('ledger').perHour, task: () => ledgerTask(g) });
  if (h >= 7 && h < 16 && s.hp >= 60 && ready('board')) {
    const best = (s.board as any[]).map(n => ({ n, sc: noticeScore(g, n, day) })).filter(x => x.sc !== null).sort((a, b) => b.sc! - a.sc!)[0];
    if (best) options.push({ act: best.n.elite ? 'bounty' : best.n.kind, perHour: best.sc!, task: () => useTask(g, `Fortune: taking "${best.n.title}" (${G.contractPay(s, best.n)} crowns)`, 'board', (m, step) => {
      if (step === 0) { const pick = (g.s.board as any[]).map(n => ({ n, sc: noticeScore(g, n, day) })).filter(x => x.sc !== null).sort((a, b) => b.sc! - a.sc!)[0]; if (pick && click(m, `[data-take="${pick.n.id}"]`)) return true; bot.cooldown.board = bot.bt + 90; }
      return 'done';
    }, undefined, 'board', 20) });
  }
  const crates = crateRun(g, null);
  if (crates.length && h >= 7 && h < 14 && s.hp >= 85 && rounds(s) >= 24 && (s.inventory.bandage ?? 0) >= 2 && !dropped('crates', day)) {
    const door = crates[0].startsWith('mill') ? 'mill_door' : 'chapel_door';
    options.push({ act: 'crates', perHour: rate('crates').perHour, task: () => { begin(g, 'crates'); return useTask(g, `Fortune: a crate run (${crates.length} left)`, door, undefined, undefined, 'q:' + door, 60); } });
  }
  options.sort((a, b) => b.perHour - a.perHour);
  for (const o of options) { const t = o.task(); if (t) return t; }
  return atHome(g, h >= 7 && h < 19 ? 'Fortune: no paying work right now, resting at home' : 'Fortune: home for the night');
}
/** Underground: loot the crates before the boss (and the hoard, once the boss is down), never the boss itself. */
function dungeon(g: any, d: 'mill' | 'chapel'): Task | null {
  const left = crateRun(g, d);
  if (left.length && g.s.hp >= 60 && rounds(g.s) >= 12) return useTask(g, `Fortune: the crates (${left.length} left)`, left[0], undefined, undefined, 'q:' + left[0], 9999);
  return useTask(g, `Fortune: climbing out of the ${d === 'mill' ? 'Old Mill' : 'Sunken Chapel'}`, d + '_exit', undefined, undefined, 'q:' + d + '_exit', 30);
}

export const fortune: Planner = {
  id: 'fortune', context: g => { observe(g); return plainContext(g); }, committed: () => undefined, dungeon, plan, storyButtons: () => [],
  /** fight what comes when sweeping a site or under a dungeon roof; otherwise only what is about to hit */
  get avoidFights() { const g = (window as any).__game, c = g?.s?.active; if (g?.world?.dungeon) return false; if (!c || c.kind !== 'sweep') return true; const p = g.world.sites[c.site]; return !p || Math.hypot(p.x - g.player.pos.x, p.z - g.player.pos.z) > 30; },
};
/** For tests and the curious: rates, samples and the target. */
export const fortuneReport = () => ({ target: target(), rates: Object.fromEntries(Object.keys(PRIOR).map(k => [k, rate(k)])), dropped: { ...(data().dropped ?? {}) }, log: [...(data().log ?? [])] });
void B;
