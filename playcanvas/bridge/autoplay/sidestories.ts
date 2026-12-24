// Side Stories (P07): the eight Millbrook and Vale side quests, through the game's own QUESTS data and the real
// conversation buttons. Active quests first, then offers villagers are making. Regional chains stay off (D19).
// It never presses a main-quest button, never chooses who gets a ward-stone, never makes the audit decision, and
// makes no other one-way choice unless the policy table below names it (proposed defaults, for the owner to accept).
// A quest that will not move is recorded with its reason; after two stalls it waits for the next main-story step
// (U3). With nothing it can move, it says why and explores; with nothing safe to explore, Self-care (D04, proposed).
import { bot, ready, W, type Task } from './state';
import { mem, saveMem, learnFor } from './memory';
import { say } from './overlay';
import { folkById, itPos, pressable, rounds } from './world';
import { shopTask, talkTask, useTask } from './actions';
import { atHome, climbOut, earnInstalment, keepSolvent, plainContext } from './common';
import { evening, upkeep } from './selfcare';
import { explore } from './explore';
import { selfcare } from './selfcare';
import type { Planner, PlanCtx } from './planner';
import { opts } from './hand';

/** The base side quests of Millbrook and the Vale (their real ids). */
export const SIDE = ['bakers', 'ring', 'lure', 'coat', 'well', 'herbs', 'cart', 'redink'];
/** One-way choices inside side quests, and what this mode does there (PROPOSED, not accepted): null means wait for you. */
export const POLICY: Record<string, { stage: number; choose: RegExp | null; why: string }> = {
  lure: { stage: 1, choose: /^Found it\. Here\./, why: "return Fenn's lure (the default; keeping it is your choice to make)" },
  redink: { stage: 3, choose: null, why: 'the audit: confront Tolan, tell Renn or tell Lira is your decision' },
};
/** Talk buttons never pressed: the game counts them as the stage done although nothing was delivered. */
const NEVER = [/^About Bram's loaves/];
interface Stall { n: number; reason: string; day: number; main: string; sig: string; since: number }
interface SideData { stalls?: Record<string, Stall>; done?: Record<string, number> }
const data = () => mem.modes.side.data as SideData;
const mainSig = (s: any) => ['mq0', 'mq1', 'mq2', 'mq3', 'mq4'].map(id => s.quests[id] ? `${s.quests[id].state}${s.quests[id].stage}` : '-').join('');
const qSig = (s: any, id: string) => { const q = s.quests[id]; return q ? `${q.state}:${q.stage}:${s.inventory.pelt ?? 0}:${s.inventory.moonpetal ?? 0}:${s.inventory.bread ?? 0}` : 'none'; };
/** Why each quest is not moving right now (shown in the banner when nothing can). */
let why: Record<string, string> = {};

/** Is this side quest set aside? Two stalls: until the main story moves on (U3). */
function parked(s: any, id: string): string | null {
  const st = data().stalls?.[id]; if (!st) return null;
  if (st.n >= 2 && st.main === mainSig(s)) return `${st.reason} (set aside until the main story moves on)`;
  if (st.n >= 2) { st.n = 0; saveMem(); }                              // the main story moved: try it again
  return null;
}
/** Count a stall when a quest has been worked on without its state changing for a game day and a half. */
function watchStall(g: any, id: string, reason: string) {
  const s = g.s, d = data(), st = ((d.stalls ??= {})[id] ??= { n: 0, reason, day: 0, main: mainSig(s), sig: qSig(s, id), since: s.minutes });
  const sig = qSig(s, id);
  if (sig !== st.sig) { st.sig = sig; st.since = s.minutes; return; }
  if (s.minutes - st.since > 1.5 * 1440) { st.n++; st.reason = reason; st.day = g.GS.day(s); st.main = mainSig(s); st.since = s.minutes; saveMem(); learnFor('side', `${id} stalled (${reason})${st.n >= 2 ? ': waiting for the main story to move' : ''}`); }
}
const day = (h: number, s: any) => h >= 7 && h < 17 && s.hp >= 60 && (rounds(s) >= 12 || s.mana >= 40);
const night = (h: number, s: any) => (h >= 20 || h < 1) && s.hp >= 85 && rounds(s) >= 24 && (s.inventory.bandage ?? 0) >= 2;

/** Talk to whoever this stage wants, with an allowed button. */
function stageTalk(g: any, id: string, stage: number, label: string): Task | null | string {
  const s = g.s, q = g.S.quest(id), talks = q?.stages[stage]?.talks ?? [];
  let pol = POLICY[id]?.stage === stage ? POLICY[id] : null; if (pol?.choose && opts.choices === 'ask') pol = { ...pol, choose: null, why: id === 'lure' ? "Fenn's lure: give it back, or keep it" : pol.why };   // 0.11.0: yours, unless you have said otherwise
  if (pol && !pol.choose) return `waiting for you: ${pol.why}`;
  for (const npc of [...new Set(talks.map((t: any) => t.npc))] as string[]) {
    const keys = (g.S.talkChoices(s, npc) as { key: string; label: string }[]).filter(c => c.key.startsWith(`stage:${id}:${stage}:`) && !NEVER.some(r => r.test(c.label)) && (!pol || pol.choose!.test(c.label)) && pressable(g, c.key, c.label));
    if (!keys.length) continue;
    const f = folkById(g, npc);
    if (!f?.present) return `${npc} is not around`;
    if (!ready('talk:' + npc)) return `talked to ${npc} a moment ago`;
    return talkTask(g, f, keys.map(k => k.key), label) ?? `cannot reach ${npc}`;
  }
  return null;
}
/** One active side quest's current stage, turned into something to do (or the reason it cannot move now). */
function stageTask(g: any, ctx: PlanCtx, id: string): Task | null | string {
  const s = g.s, h = ctx.h, st = s.quests[id].stage, label = `◇ ${g.S.quest(id).name}`;
  if (id === 'redink' && st === 0) return 'Brannic\'s case files are a desk game the bot cannot play yet';
  if (id === 'redink' && st === 2) return 'the Voss audit is a desk game the bot cannot play yet';
  if (id === 'bakers' && st === 0 && (s.inventory.bread ?? 0) < 5) return ready('market') && ctx.spare + 0 >= g.GS.priceOf(s, 'bread') ? shopTask(g, Array(5 - (s.inventory.bread ?? 0)).fill('bread'), `${label}: buying back the loaves I ate`, ctx.spare) ?? 'no bread to be had' : 'short of loaves and coin';
  const talk = stageTalk(g, id, st, label); if (talk !== null) return talk;
  // the stages finished by doing something somewhere (the real interactables behind each quest's compass mark)
  if (id === 'ring' && st === 0) return day(h, s) ? useTask(g, `${label}: searching the tallest stone`, 'offering', undefined, undefined, 'q:offering', 30) : 'the Whisper Stones by day';
  if (id === 'lure' && st === 0) return day(h, s) ? useTask(g, `${label}: searching the reed pond`, 'pond', undefined, undefined, 'q:pond', 30) : 'the reed pond by day';
  if (id === 'cart' && st === 0) return day(h, s) && s.hp >= 80 ? useTask(g, `${label}: the wrecked cart`, 'cart', undefined, undefined, 'q:cart', 30) : 'the cart road by day, at full strength';
  if (id === 'herbs' && st === 0) {
    if (!night(h, s)) return 'moonpetals open only after dark (and only when well armed)';
    const P = g.player.pos, moon = g.world.interactables.filter((i: any) => i.id.startsWith('moon_') && !i.hidden).sort((a: any, b: any) => Math.hypot(a.pos.x - P.x, a.pos.z - P.z) - Math.hypot(b.pos.x - P.x, b.pos.z - P.z))[0];
    return moon ? useTask(g, `${label}: cutting a moonpetal (${s.inventory.moonpetal ?? 0}/3)`, moon.id, undefined, undefined, 'q:' + moon.id, 20) : 'no moonpetal open tonight';
  }
  if (id === 'well' && st === 1) {
    if (g.S.flag(s, 'wellFight')) { const w = g.world.places.well; return { label: `${label}: holding the well`, x: w.x, z: w.z + 2, near: 3, hold: () => !!g.S.flag(g.s, 'wellFight') && !g.S.flag(g.s, 'wellCleansed'), fightR: 30 }; }
    if (!((h >= 20 || h < 4) && s.hp >= 85 && rounds(s) >= 24)) return 'the well after dark, well armed';
    return useTask(g, `${label}: salt into the well`, 'well', undefined, undefined, 'q:well', 30);
  }
  if (id === 'coat' && st === 0) {
    const P = g.player.pos, sack = (g.pickups ?? []).map((p: any) => p.mesh.position).filter((p: any) => Math.hypot(p.x - P.x, p.z - P.z) < 30).sort((a: any, b: any) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
    if (sack) return { label: `${label}: picking up what the hound dropped`, x: sack.x, z: sack.z, near: 0.8 };
    if (!day(h, s)) return 'hound pelts by day';
    const den = g.world.sites.mill_road;
    return { label: `${label}: hunting hounds by the Mill Road (${s.inventory.pelt ?? 0}/3 pelts)`, x: den.x, z: den.z, near: 6, hold: () => (g.s.inventory.pelt ?? 0) < 3 && !(g.pickups ?? []).length, fightR: 28 };
  }
  return 'nothing the bot knows how to do for this step yet';
}

function plan(g: any, ctx: PlanCtx): Task | null {
  const s = g.s, h = ctx.h;
  let u = ctx.nightStage ? undefined : evening(g, ctx, 'Side Stories'); if (u !== undefined) return u;
  u = upkeep(g, ctx, true, 'Side Stories'); if (u !== undefined) return u;
  const earn = earnInstalment(g, ctx) ?? keepSolvent(g, ctx); if (earn) return earn;
  // rounds and bandages for the Vale, from spendable coin
  const want: string[] = []; let r = rounds(s);
  while (r < 30 && want.length < 5) { want.push('ammo'); r += 6; }
  for (let i = s.inventory.bandage ?? 0; i < 2; i++) want.push('bandage');
  if (want.length && ctx.spare >= 8 && ready('market') && h >= 7 && h < 20) { const t = shopTask(g, want, 'Side Stories: rounds and bandages for the Vale', ctx.spare - 4); if (t) return t; }
  why = {};
  // active side quests first
  for (const id of SIDE) {
    if (s.quests[id]?.state !== 'active') continue;
    const p = parked(s, id); if (p) { why[id] = p; continue; }
    const t = stageTask(g, ctx, id);
    if (typeof t === 'string') { why[id] = t; continue; }
    if (t) { watchStall(g, id, 'no progress for a day and a half'); return t; }
  }
  // then offers villagers are making (talk to them and accept; nothing else is pressed)
  if (h >= 7 && h < 20) for (const id of SIDE) {
    if (s.quests[id]) continue;
    const q = g.S.quest(id), npc = q?.offer?.npc; if (!npc) continue;
    if (!(g.S.talkChoices(s, npc) as { key: string }[]).some(c => c.key === 'offer:' + id)) continue;
    const f = folkById(g, npc);
    if (!f?.present || !ready('talk:' + npc)) { why[id] = `${npc} has work, but is not around`; continue; }
    const t = talkTask(g, f, ['offer:' + id], `◇ Asking about "${q.name}"`); if (t) return t;
  }
  // nothing a side quest can do now: say why, and explore (D04: Side Stories → Explore; nothing safe → Self-care)
  const reasons = Object.entries(why).map(([k, v]) => `${k}: ${v}`);
  if (reasons.length && ready('sideWhy')) { bot.cooldown.sideWhy = bot.bt + 120; say(`Side Stories: nothing can move now (${reasons.slice(0, 2).join('; ')})`); }
  const ex = explore.plan(g, ctx);
  if (ex && !/nothing to see safely|home for the night/.test(ex.label)) { ex.label = `No side quest can move: exploring (${ex.label.replace(/^Explor\w+( everything)?: /, '')})`; return ex; }
  const sc = selfcare.plan(g, ctx);
  if (sc) sc.label = `No side quest can move: ${sc.label}`;
  return sc ?? atHome(g, 'Side Stories: nothing to do safely, resting at home');
}
/** Conversation buttons this mode may press: offers and steps of the eight side quests, within the policy. */
function storyButtons(m: HTMLElement): HTMLElement[] {
  return ([...m.querySelectorAll('[data-story]')] as HTMLElement[]).filter(b => {
    const [kind, id, st] = (b.dataset.story ?? '').split(':'), l = b.textContent?.replace('◆', '').trim() ?? '';
    if (!SIDE.includes(id) || NEVER.some(r => r.test(l))) return false;
    if (!pressable(W.__game, b.dataset.story ?? '', l)) return false;
    if (kind === 'stage' && POLICY[id]?.stage === Number(st)) return !!POLICY[id].choose && POLICY[id].choose!.test(l);
    return kind === 'offer' || kind === 'stage';
  });
}

export const side: Planner = {
  id: 'side', committed: () => undefined, dungeon: climbOut, plan, storyButtons,
  // arrivals still count for Explore's list when Side Stories falls back to exploring; a night step that is ready
  // (the well in the square, or moonpetals when strong and well armed) keeps the player up past bedtime
  context: g => { const c = explore.context(g), s = g.s, h = c.h, nightOK = (h >= 18 || h < 1) && s.hp >= 85 && rounds(s) >= 24;
    c.nightStage = nightOK && ((s.quests.well?.state === 'active' && s.quests.well.stage === 1) || (s.quests.herbs?.state === 'active' && s.quests.herbs.stage === 0 && (s.inventory.bandage ?? 0) >= 2)); return c; },
};
/** For tests: what is done, what is set aside and why. */
export const sideReport = (g: any) => ({ done: SIDE.filter(id => g.s.quests[id]?.state === 'done'), active: SIDE.filter(id => g.s.quests[id]?.state === 'active').map(id => `${id}:${g.s.quests[id].stage}`), why: { ...why }, stalls: JSON.parse(JSON.stringify(data().stalls ?? {})) });
void itPos;
