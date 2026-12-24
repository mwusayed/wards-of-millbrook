// The Story plan: the quest chain to the true ending (the wards settled, the debt cleared). Its choices, preparation
// and dungeon tactics are the original bot's, moved here unchanged (P03).
import { chapterTask } from './works';
declare const __WARDS_LOWGLASS__: boolean | undefined;   // checked here and not through a shared constant: only then does an ordinary build drop the code
import * as B from '../../../src/sim/balance';
import { bot, ready, Task, unreachable, VALE_SITES, W } from './state';
import { mem, learn } from './memory';
import { areaAt } from './nav';
import { bind, tap } from './input';
import { say } from './overlay';
import { click, enemiesNear, folkById, itPos, night, objectives, pressable, resolve, rounds } from './world';
import { ledgerTask, payTask, prepFor, prepTask, shopping, shopTask, talkTask, useTask } from './actions';
import type { Decision, PlanCtx, Planner } from './planner';
import { hand, opts } from './hand';
/** 0.11.0: who gets a ward-stone cannot be undone, so it is the player's, unless they have said Story may choose (always, or this once). */
const mayGive = (stone: string) => opts.choices === 'story' || hand.stoneOnce.includes(stone);
const STONE = /Decide who gets the (Ember|Censer)/;

/** Pick among talk choices: the stage's own subject first; for the ward-stones, the Tower (debt relief) unless
 *  stalls taught otherwise. */
export function chooseKeys(g: any, npc: string, questId: string | null): string[] {
  const all: { key: string; label: string }[] = (g.S.talkChoices(g.s, npc) as { key: string; label: string }[]).filter(c => pressable(g, c.key, c.label));
  let mine = questId ? all.filter(c => c.key.includes(':' + questId + ':') || c.key === 'offer:' + questId) : all;
  if (!mine.length) mine = all;
  const shift = mem.stalls[npc + ':' + (questId ?? '')] ?? 0;
  const pref = (c: { label: string }) => /Tower/.test(c.label) ? 0 : /Chapel/.test(c.label) ? 1 : /keep/i.test(c.label) ? 2 : 0;
  mine = [...mine].sort((a, b) => pref(a) - pref(b));
  if (shift && mine.length > 1) mine = [...mine.slice(shift % mine.length), ...mine.slice(0, shift % mine.length)];
  return mine.map(c => c.key);
}
/** Where the ward-stones go: the Tower (50 and 60 off the debt; both there and Aldric voids the rest), unless that
 *  stalled before, then the Chapel. */
export function stoneFate(): 'tower' | 'chapel' { const n = Object.entries(mem.stalls).filter(([k]) => /^mq[13]:4$/.test(k)).reduce((a, [, v]) => a + v, 0); return n % 2 ? 'chapel' : 'tower'; }

/** One quest stage, turned into something to do. */
export function questTask(g: any, o: { id: string; kind: string; stage: number; text: string; where: string | null }, want: ReturnType<typeof prepFor> | null, big: string | null, h: number): Task | null {
  const s = g.s, key = `${o.id}:${o.stage}`;
  // a stage the bot keeps failing to move: count it (it then tries other choices), and give it a rest
  bot.stageSeen[key] = bot.stageSeen[key] ?? s.minutes;
  if (s.minutes - bot.stageSeen[key] > 2 * 1440 && !bot.cooldown['stall:' + key]) { mem.stalls[key] = (mem.stalls[key] ?? 0) + 1; bot.cooldown['stall:' + key] = bot.bt + 600; learn(`"${o.text.slice(0, 60)}" stalled: trying something different`); }
  const label = (o.kind === 'main' ? '◆ ' : '◇ ') + o.text;
  // Playtest pass: after the true ending (free play) the main line is the Charter's (mbx_m01–mbx_m12). Before this
  // the Story plan skipped every main quest that was not mq*, so from a post-ending save it patrolled forever.
  const charterMain = o.kind === 'main' && o.id.startsWith('mbx_') && !!s.story.freePlay;
  if (o.kind === 'main' && !o.id.startsWith('mq') && !charterMain) return null;
  if (!o.id.startsWith('mq') && !charterMain && (/at night|after dark|after 20:00/i.test(o.text) || h >= 18 || h < 6 || s.hp < 60 || (mem.stalls[key] ?? 0) >= 2)) return null;
  if (charterMain && (s.hp < 45 || h >= 22 || h < 6)) return null;                 // the Charter's people keep day hours
  // the very first stage: eat and drink at home (bread counts as eating)
  if (o.id === 'mq0' && o.stage === 0) {
    if (!g.GS.tally(s, 'ate')) { if ((s.inventory.bread ?? 0) > 0) { if (ready('eat')) { tap(bind(g, 'quickEat')); bot.cooldown.eat = bot.bt + 4; say('Ate a loaf (first quest)'); } return null; } return shopTask(g, ['bread', 'bread'], label + ': buying bread'); }
    return useTask(g, label, 'cistern', undefined, undefined, 'drink', 8);
  }
  if (o.id === 'mq0' && /Earn some coin/.test(o.text)) return null;           // the notices below do it
  if (o.id === 'mq0' && /instalment/.test(o.text)) return s.crowns >= 10 && ready('clerk') ? payTask(g, false) : null;
  // conversations this stage wants
  const where = o.where; if (!where) return null;
  const r = resolve(g, where);
  // the gate wants us after dark: from late afternoon, get ready and wait by it rather than wander the Vale
  if (o.id === 'mq4' && /After 20:00/.test(o.text) && !night(h) && h >= 16) { const gp = g.world.places.gate; return prepTask(g, want, label + ' (waiting for 20:00)', { x: gp.x + 1.5, z: gp.z - 5 }); }
  const has = (f: any) => f.present && ready('talk:' + f.def.id) && g.S.talkChoices(s, f.def.id).some((c: any) => (c.key.startsWith(`stage:${o.id}:${o.stage}:`) || c.key === 'offer:' + o.id) && pressable(g, c.key, c.label));
  // who gets a ward-stone: the Tower (debt relief; both there and Aldric voids the debt) unless stalls taught otherwise
  const st0 = STONE.exec(o.text); if (st0 && !mayGive(st0[1])) return null;   // the rest of the day's work goes on meanwhile
  const stone = /Decide who gets the/.test(o.text), towerFirst = stoneFate() === 'tower';
  const order = stone ? (towerFirst ? ['tolan', 'maren'] : ['maren', 'tolan']) : null;
  const anyTalk = order ? order.map(id => folkById(g, id)).find((f: any) => f && has(f)) : g.folk.find(has);
  if (stone && !anyTalk) { const f = folkById(g, order![0]); if (f && f.present && areaAt(f.pos.x, f.pos.z)) return { label: label + ' (finding ' + f.def.name + ')', x: f.pos.x, z: f.pos.z, near: 2.5 }; }
  // Playtest pass: a stage whose only step left is a one-way choice (TalkOpt.commit) is the player's to make. The bot
  // goes to the person, says so once, and waits there; it never presses it (world.ts pressable) and never wanders off
  // to retry it. Answering it in the normal talk window (two presses) moves the stage on and the bot carries on.
  if (!anyTalk && charterMain) {
    const wait = decisionWaiting(g, o);
    if (wait) {
      const f = wait.npc ? folkById(g, wait.npc) : null, spot = wait.at ? itPos(g, wait.at) : null;
      if (bot.waitWhy !== wait.label) { bot.waitWhy = wait.label; say(`Waiting for you: ${wait.label} (${f?.def?.name ?? wait.at ?? wait.npc})`); learn(`Left a decision for the player: ${wait.label}`); }
      const here = f && f.present && areaAt(f.pos.x, f.pos.z) ? { x: f.pos.x, z: f.pos.z } : spot;
      if (here) return { label: `Waiting for your decision: ${wait.label}`, x: here.x, z: here.z, near: 3, hold: () => decisionWaiting(g, o)?.label === wait.label };
      return null;
    }
  }
  if (anyTalk) {
    bot.waitWhy = '';
    // a night-time subject (the gate): wait for the dark, ready and rested
    if (/After 20:00|after dark/i.test(o.text)) {
      const gp = g.world.places.gate, waitAt = { x: gp.x + 1.5, z: gp.z - 5 };
      const p = prepTask(g, want, label + (night(h) ? '' : ' (waiting for 20:00)'), waitAt);
      if (!p) return null;
      if (!p.label.endsWith('ready') || !night(h)) return p;
    }
    return talkTask(g, anyTalk, chooseKeys(g, anyTalk.def.id, o.id), label);
  }
  if (!r) return null;
  if (r.npc) return null;                                                     // they have nothing to say yet
  if (!charterMain && areaAt(r.x, r.z)?.id !== 'vale') return null;           // beyond Millbrook and the Vale: not on the ending's road
  if (charterMain && !areaAt(r.x, r.z)) return null;
  // the big fights: ready first
  if (big && want && /mill_door|chapel_door|gate/.test(where)) {
    const p = prepTask(g, want, label); if (!p || !p.label.endsWith('ready')) return p;
    if (where !== 'gate' && h >= 17) return { label: label + ' (going in by daylight tomorrow)', x: g.world.places.home.x, z: g.world.places.home.z, near: 3 };
  }
  if (where === 'gate') return { label, x: r.x, z: r.z + 4, near: 3, hold: () => !g.S.flag(g.s, 'gateHeld'), fightR: 40 };
  if (o.id === 'well' && /After dark/.test(o.text) && !night(h)) return null;
  if (r.use) { const id = productiveUse(g, key, r.use); return id ? useTask(g, label + (id !== r.use ? ' (looking nearby)' : ''), id, undefined, undefined, 'q:' + id, 20) : null; }
  return { label, x: r.x, z: r.z, near: 3 };
}

/** Playtest pass: the one-way choice a Charter stage is waiting on, if that is all that is left of it: the person who
 *  offers it is on hand, and nothing else for this stage can be pressed. */
export function decisionWaiting(g: any, o: { id: string; stage: number }): { npc: string; at?: string; label: string } | null {
  const q = g.S.quest(o.id), st = q?.stages?.[o.stage]; if (!st?.talks) return null;
  const open = st.talks.map((t: any, i: number) => ({ t, key: `stage:${o.id}:${o.stage}:${i}` })).filter(({ t }: any) => !t.cond || t.cond(g.s));
  const pressNow = open.filter(({ t, key }: any) => pressable(g, key, t.label));
  const commit = open.find(({ t }: any) => t.commit);
  if (!commit) {
    // a decision made in a dialog of its own (M12's closing, at home): the stage is a decision stage whose place is a thing
    const w = typeof st.where === 'function' ? st.where(g.s) : st.where;
    if (st.decision && w && !w.startsWith('npc:') && !pressNow.length) return { npc: '', at: w, label: typeof st.text === 'function' ? st.text(g.s) : st.text };
    return null;
  }
  if (pressNow.some(({ t }: any) => !t.preview && !/another day|not today|later|withdraw/i.test(t.label))) return null;
  const all = open.filter(({ t }: any) => t.commit && t.npc === commit.t.npc).map(({ t }: any) => t.label.replace(/ \(final\)$/, '').replace(/\.$/, ''));
  return { npc: commit.t.npc, label: all.join(' / ') };
}

/** Playtest pass: bounded retries for a quest's "use this" step. The baseline showed the bot using the Whisper Stones'
 *  cairn every 1.2 s for four game days: Widow Cael's ring stage points its compass at the cairn, but the ring is
 *  under the offering stone beside it. A use that leaves the quests, the pack and the story flags exactly as they were
 *  counts as a miss; after two misses the bot tries the other things within 8 m of it, nearest first; when those
 *  miss too it leaves the stage alone until something changes (the next game day, or the stage). */
const useTrack: { key: string; id: string; sig: string; misses: number; tried: string[]; restUntil: number; at0: number } = { key: '', id: '', sig: '', misses: 0, tried: [], restUntil: 0, at0: 0 };
// Progress is what the story records: quest stages and states, story flags (a remembered value that changes counts, as
// the sluice's third turn does), notes read, a crate carried. Not the pack: picking a herb on the way is not progress
// (a stage that finishes on an item, as the ring does, shows up in its quest's own state).
const sigOf = (g: any) => { const s = g.s; return JSON.stringify([Object.entries(s.quests).map(([k, v]: any) => k + v.state + v.stage), Object.keys(s.story.flags).length, Object.values(s.story.flags).reduce((a: number, b: any) => a + (+b || 0), 0), s.flags.notesRead.length, s.carryingCrate]); };
/** Gatherables are never what a stage is pointing at (herbs, moonpetals, berries, shellfish, ore, notes, crates). */
const PICKUP = /^(herb|moon|heather|shroom|mussel|bilberry|berry|samphire|ore|mine_ore|[a-z]+_note|[a-z]+_crate)_?\d+$/;
export function productiveUse(g: any, key: string, id: string): string | null {
  const t = useTrack, now = g.s.minutes;
  if (t.key !== key) Object.assign(t, { key, id, sig: sigOf(g), misses: 0, tried: [id], restUntil: 0, at0: bot.lastUsedAt });
  if (now < t.restUntil) return null;
  const sig = sigOf(g);
  if (bot.lastUsed === t.id && bot.lastUsedAt > t.at0) { if (sig === t.sig) t.misses++; else t.misses = 0; t.sig = sig; t.at0 = bot.lastUsedAt; }
  if (t.misses < 2) return t.id;
  const it = g.world.interactables.find((i: any) => i.id === id), near = it ? g.world.interactables.filter((i: any) => !i.hidden && !PICKUP.test(i.id) && !t.tried.includes(i.id) && i.pos.distanceTo(it.pos) < 8).sort((a: any, b: any) => a.pos.distanceTo(it.pos) - b.pos.distanceTo(it.pos)) : [];
  if (near.length) { t.id = near[0].id; t.tried.push(t.id); t.misses = 0; say(`Using ${id} changed nothing twice: trying ${t.id} beside it`); return t.id; }
  // the main line rests five hours, not a day: a step that opens at set hours (M08's trial, 09:00–17:00) tried once in the
  // evening was otherwise tried every evening, for good
  t.restUntil = now + (/^mbx_m\d/.test(key) ? 300 : 1440); t.id = id; t.tried = [id]; t.misses = 0; learn(`"${key}": nothing here answers yet; leaving it for a while`); return null;
}

/** Between the Charter's main quests nothing is active: the next one is offered in a conversation. Without this the bot
 *  took notice after notice from the board and never got round to asking (M03 after M02, 22 Dec 2026). */
export function charterOffer(g: any): { id: string; npc: string; label: string; f: any } | null {
  const s = g.s; if (!s.story.freePlay) return null;
  const mains = g.S.QUESTS.filter((q: any) => q.kind === 'main' && q.id.startsWith('mbx_'));
  if (mains.some((q: any) => s.quests[q.id]?.state === 'active')) return null;
  const q = mains.find((q: any) => !s.quests[q.id] && q.offer && (!q.available || q.available(s)) && (!q.offer.cond || q.offer.cond(s))); if (!q) return null;
  const f = g.folk.find((f: any) => f.def.id === q.offer.npc && f.present);
  return f ? { id: q.id, npc: q.offer.npc, label: q.offer.label, f } : null;
}

/** The decision it was waiting on is made (or its person has gone home for the night): stop saying so. */
export function clearSettledWait(g: any, objs: { id: string; stage: number }[]) {
  if (bot.waitWhy && !objs.some(o => decisionWaiting(g, o)?.label === bot.waitWhy || bot.waitWhy.includes((STONE.exec((o as any).text ?? '') ?? [])[1] ?? '\u0000'))) bot.waitWhy = '';
}

/** What the Story needs from safety: the main quest, whether it is a night stage, the big fight ahead and what to
 *  bring, the instalment held back until the wards are settled (then the whole debt is paid). */
function context(g: any): PlanCtx {
  const s = g.s, G = g.GS, h = G.hour(s), day = G.day(s);
  const objs = objectives(g), main = objs.find(o => o.id.startsWith('mq'));
  clearSettledWait(g, objs);
  for (const o of objs) { const m = STONE.exec(o.text); if (m && !mayGive(m[1])) { const w = `who gets the ${m[1]}: the Tower (Tolan), the Chapel (Maren), or you`; if (bot.waitWhy !== w) { bot.waitWhy = w; say(`Yours to decide: ${w}`); } } }
  const nightStage = !!main && /20:00|after dark|tonight|Hold the South Gate/i.test(main.text);
  const big = main && /Old Mill|mill|Patriarch|Sunken Chapel|Wraith|sluice|South Gate|gate/i.test(main.text + (main.where ?? '')) ? (/[Cc]hapel|Wraith|sluice/.test(main.text) ? 'chapel' : /[Gg]ate/.test(main.text) ? 'gate' : 'mill') : null;
  const want = big ? prepFor(big) : null;
  const buy = shopping(s, want);
  const owedNow = Math.max(0, B.INSTALMENT - s.paidThisCycle), reserve = s.debt > 0 && !s.story.wardsDone ? Math.min(owedNow, s.debt) : 0, spare = Math.max(0, s.crowns - reserve);
  const payAll = s.story.wardsDone && s.debt > 0 && s.crowns >= Math.min(s.debt, 20);
  const payEarly = main?.id === 'mq0' && /instalment/.test(main.text);
  return { h, day, objs, main, nightStage, big, want, buy, owedNow, reserve, spare, payAll, payEarly };
}

/** The gate fight is on: nothing else matters until it holds. */
function committed(g: any): Decision {
  const s = g.s;
  if (g.S.questActive(s, 'mq4') && g.S.flag(s, 'gateStarted') && !g.S.flag(s, 'gateHeld')) {
    if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('packBandage') && !enemiesNear(g, 18).length) { bot.cooldown.packBandage = bot.bt + 6; bot.packUse = 'bandage'; bot.packTries = 0; g.openPack(); return null; }
    const gp = g.world.places.gate; return { label: `◆ Hold the South Gate (wave ${Math.max(1, g.S.flag(s, 'gateWave'))} of 3)`, x: gp.x, z: gp.z + 4, near: 3, hold: () => !g.S.flag(g.s, 'gateHeld'), fightR: 45 };
  }
  return undefined;
}

/** Inside the Old Mill or the Sunken Chapel (after dungeon safety): the levers, valves and waystones in order, the
 *  supply crates, the halls cleared, then the boss. */
function dungeon(g: any, d: 'mill' | 'chapel'): Task | null {
  const s = g.s, S = g.S, w = g.world;
  const looted = (id: string) => s.flags.notesRead.includes('loot:' + id);
  const steps = d === 'mill'
    ? [['mill_lever', 'Pull the lever that lifts the flooded gate', () => s.flags.notesRead.includes('gate')], ['mill_waystone', 'Light the mill waystone', () => s.flags.millCheckpoint], ['mill_crate_1', 'Search the crates', () => looted('mill_crate_1')], ['mill_crate_2', 'Search the crates', () => looted('mill_crate_2')]]
    : [['chapel_valve_a', 'Open the first sluice valve', () => S.flag(s, 'valveA')], ['chapel_valve_b', 'Open the second sluice valve', () => S.flag(s, 'valveB')], ['chapel_waystone', 'Light the chapel waystone', () => S.flag(s, 'chapelCheckpoint')], ['chapel_crate_1', 'Search the crates', () => looted('chapel_crate_1')], ['chapel_crate_2', 'Search the crates', () => looted('chapel_crate_2')]];
  for (const [id, why, ok] of steps as [string, string, () => boolean][]) if (!ok() && itPos(g, id)) return useTask(g, why, id, undefined, undefined, 'q:' + id, 9999);
  // clear the halls first, one at a time, so nothing follows us into the boss's room
  if (s.hp >= 60 && (rounds(s) >= 12 || s.mana >= 40)) {
    const P = g.player.pos, left = g.enemies.list.filter((e: any) => e.alive && !e.external && e.tag === d && !unreachable.has(e) && Math.abs(e.pos.z - (d === 'mill' ? w.mill.arena.z : w.chapel.arena.z)) > 8 && e.pos.distanceTo(d === 'mill' ? w.mill.checkpoint : w.chapel.checkpoint) < 16).sort((a: any, b: any) => a.pos.distanceTo(P) - b.pos.distanceTo(P));
    if (left.length) {
      const e = left[0]; if (bot.clearT.e !== e) bot.clearT = { e, t: bot.bt };
      if (bot.bt - bot.clearT.t > 40) { unreachable.add(e); say('That one cannot be reached: leaving it'); }   // behind a wall or across the water
      return { label: `Clearing the halls before the boss (${left.length} left)`, x: e.pos.x, z: e.pos.z, near: 3, hold: () => e.alive && bot.bt - bot.clearT.t < 40 };
    }
  }
  // not enough left for the boss itself: go up, restock, come back (the waystone keeps our place)
  const bossNeed = d === 'chapel' ? 36 : 24;
  if (rounds(s) >= bossNeed && s.hp < 65 && s.needs.hydration > 1400 && !enemiesNear(g, 22).length) {   // patch up by the waystone first
    if (s.mana >= (B.SPELLS as any).heal.mana && bot.bt > bot.healAt) { bot.healAt = bot.bt + 2; g.slot('heal'); g.attack(); say('Casting Mend'); }
    else if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('packBandage')) { bot.cooldown.packBandage = bot.bt + 6; bot.packUse = 'bandage'; bot.packTries = 0; g.openPack(); }
    else if (s.hp < 40 && (s.inventory.draught ?? 0) > 0 && bot.bt > bot.healAt) { bot.healAt = bot.bt + 3; bot.packUse = 'draught'; bot.packTries = 0; g.openPack(); }
    return { label: 'Patching up before the boss', x: g.player.pos.x, z: g.player.pos.z, near: 99, hold: () => true };
  }
  if (rounds(s) < bossNeed || s.hp < 40) { const inArena = d === 'mill' ? w.inArena(g.player.pos) : w.inChapelArena(g.player.pos); if (!inArena) {
      if (rounds(s) < bossNeed) { (mem.short ??= {})[d] = (mem.short[d] ?? 0) + 1; learn(`Ran short of rounds before the ${d === 'mill' ? 'Patriarch' : 'Wraith'}: bringing ${prepFor(d).rounds} next time`); }
      bot.retreating = 'spent'; bot.breathUntil = bot.bt + 60; return null; } }
  // the boss: walk into the arena and hold it until it is down
  const ar = d === 'mill' ? w.mill.arena : w.chapel.arena;
  return { label: d === 'mill' ? 'Face the Shade Patriarch' : 'Face the Cinder Wraith', x: ar.x, z: ar.z + 3, near: 4, hold: () => !(d === 'mill' ? g.s.flags.millCleared : g.S.flag(g.s, 'chapelCleared')), fightR: 40 };
}

/** Supplies, steady pay, the quest chain, notices from the board, anyone with something to say, then patrol. */
function plan(g: any, ctx: PlanCtx): Task | null {
  const s = g.s, G = g.GS, h = ctx.h, { objs, nightStage, big, want, buy, reserve, spare } = ctx;
  // ---- supplies (more before the big fights) ----
  if (buy.length && spare >= 4 && ready('market')) { const t = shopTask(g, buy, big ? `Getting ready for the ${big === 'gate' ? 'South Gate' : big === 'mill' ? 'Old Mill' : 'Sunken Chapel'}: shopping` : 'Restocking at the market', spare); if (t) return t; }
  // ---- steady pay: a ledger shift for Brannic when coin is short (a clerk who knows double entry) ----
  if (g.GS.canStartShift(s).ok && s.crowns < reserve + 90 + (want ? 60 : 0) && ready('desk') && !(nightStage && night(h))) return ledgerTask(g);
  // ---- the quest chain (the next main quest's offer first, when no main quest is under way) ----
  { const o = s.hp >= 45 && h >= 6 && h < 22 ? charterOffer(g) : null;
    if (o && ready('talk:' + o.npc) && areaAt(o.f.pos.x, o.f.pos.z)) { const t = talkTask(g, o.f, ['offer:' + o.id], `◆ Asking ${o.f.def.name}: ${o.label}`); if (t) return t; } }
  // The Weight of Rain (a build that has it) is the main line once the Charter is done: after the older main lines, before side work
  const below = typeof __WARDS_LOWGLASS__ !== 'undefined' && __WARDS_LOWGLASS__ ? chapterTask(g) : null;
  for (const o of objs) { if (below && !(o.kind === 'main' && (o.id.startsWith('mq') || o.id.startsWith('mbx_')))) return below; const t = questTask(g, o, want, big, h); if (t) return t; }
  if (below) return below;
  // ---- coin: notices from the board ----
  const c = s.active;
  if (c && G.contractReady(s) && (c.kind !== 'recovery' || s.carryingCrate)) return useTask(g, `Notice done: collecting ${G.contractPay(s, c)} crowns`, 'board', () => 'done');
  if (c && c.kind === 'recovery' && s.carryingCrate) return useTask(g, 'Carrying the goods back to the board', 'board', () => 'done');
  if (c && s.hp >= 45 && h >= 6 && h < 19) {
    if (c.kind === 'sweep') { const p = g.world.sites[c.site]; if (p && VALE_SITES.includes(c.site)) return { label: `Notice: ${c.title} (${c.progress}/${c.count})`, x: p.x, z: p.z, near: 6, hold: () => !G.contractReady(g.s) }; }
    else if (VALE_SITES.includes(c.site)) return useTask(g, `Notice: ${c.title}`, 'cairn_' + c.site);
  }
  if (!c && h >= 7 && h < 18 && s.hp >= 60 && ready('board')) return useTask(g, 'Looking for work at the contract board', 'board', (m, step) => {
    if (step === 0) { const pick = (g.s.board as any[]).find(x => VALE_SITES.includes(x.site)); if (pick && click(m, `[data-take="${pick.id}"]`)) { say(`Took the notice: ${pick.title}`); return true; } bot.cooldown.board = bot.bt + 120; say('Nothing on the board for the Vale'); }
    return 'done';
  }, undefined, 'board', 20);
  // ---- anyone with something to say ----
  if (h >= 7 && h < 20) for (const f of g.folk) if (f.present && areaAt(f.pos.x, f.pos.z)?.id === 'vale' && ready('talk:' + f.def.id) && g.S.hasBusiness(s, f.def.id)) { const t = talkTask(g, f, chooseKeys(g, f.def.id, null), `${f.def.name} has something to say`); if (t) return t; }
  // ---- otherwise patrol the Vale by day, stroll in town ----
  if ((h >= 18 || h < 7) && bot.wanderTo && bot.wanderTo.z > 32) bot.wanderTo = null;     // the Vale after dark is for the Watch
  if (h >= 7 && h < 18 && s.hp >= 60 && rounds(s) >= 8) { if (!bot.wanderTo || Math.hypot(bot.wanderTo.x - g.player.pos.x, bot.wanderTo.z - g.player.pos.z) < 7) { const k = VALE_SITES[Math.floor(Math.random() * 3)], p = g.world.sites[k]; bot.wanderTo = { x: p.x, z: p.z, label: 'Patrolling the Vale: ' + k.replace('_', ' ') }; } }
  else if (!bot.wanderTo || Math.hypot(bot.wanderTo.x - g.player.pos.x, bot.wanderTo.z - g.player.pos.z) < 3) { const ks = ['well', 'board', 'tavern', 'smithy', 'chapel', 'gate', 'home'], k = ks[Math.floor(Math.random() * ks.length)], p = g.world.places[k]; bot.wanderTo = { x: p.x, z: p.z, label: 'Strolling to the ' + k }; }
  return { label: bot.wanderTo.label, x: bot.wanderTo.x, z: bot.wanderTo.z, near: 2.5 };
}

/** A conversation's story buttons this plan may press: the main chain and the Vale's side stories (the roads beyond
 *  the Vale are not the ending's road), the ward-stone to where stoneFate says, never the gate's timing question. */
function storyButtons(m: HTMLElement): HTMLElement[] {
  return ([...m.querySelectorAll('[data-story]')] as HTMLElement[]).filter(b => {
    const l = b.textContent ?? '';
    if (/Give the .* to the/.test(l)) { const w = /Ember|Censer/.exec(l)?.[0] ?? ''; if (!mayGive(w)) return false; }
    if (/Give the .* to the/.test(l)) return stoneFate() === 'tower' ? /Tower/.test(l) : /Chapel/.test(l);
    if (/When do you need me/.test(l)) return false;
    const qid = b.dataset.story!.split(':')[1], q = W.__game.S.quest(qid);
    if (!pressable(W.__game, b.dataset.story!, l)) return false;     // N03: never a preview, never an unaccepted one-way choice
    return qid.startsWith('mq') || q?.kind === 'side' || (qid.startsWith('mbx_') && !!W.__game.s.story.freePlay);   // the Charter after the ending
  }).sort((a, b) => (/stage:mq|offer:mq/.test(b.dataset.story!) ? 1 : 0) - (/stage:mq|offer:mq/.test(a.dataset.story!) ? 1 : 0));
}

export const story: Planner = { id: 'story', context, committed, dungeon, plan, storyButtons };
