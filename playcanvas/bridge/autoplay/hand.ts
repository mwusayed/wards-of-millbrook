// Handing the body over and back (0.11.0). Auto Play is off, playing, or PAUSED: you have the body, and it keeps its mode, its
// journey and its errand for when you say "carry on". Three things pause it: you touch a control; a fight, if you asked for
// those; and the end of an errand. It never plays while the page is hidden: a browser stops the page then, and on return it
// says how long that was. What it was doing is kept in this browser, so a page that was thrown away can offer to carry on.
import * as B from '../../../src/sim/balance';
import { DEFS } from '../../../src/render/enemies';
import { bot, W } from './state';
import { say } from './overlay';
import { enemiesNear, folkById, itPos } from './world';
import { areaAt } from './nav';
import * as safety from './safety';
import { plainContext } from './common';
import { SELFCARE } from './selfcare';
import type { ModeId } from './modeinfo';
import type { Decision } from './planner';

// ───────────── what you asked of it ─────────────
export interface Opts { /** who fights */ fights: 'auto' | 'mine'; /** the story's one-way choices */ choices: 'ask' | 'story'; /** a touch on a control takes the body */ takes: boolean; /** after the page was out of sight */ back: 'carry' | 'wait'; /** the strip over the game */ strip: 'small' | 'hidden' }
const KEY = 'wards-autoplay-options', SESSION = 'wards-autoplay-session', DEF: Opts = { fights: 'auto', choices: 'ask', takes: true, back: 'carry', strip: 'small' };
const ALLOWED: Record<keyof Opts, unknown[]> = { fights: ['auto', 'mine'], choices: ['ask', 'story'], takes: [true, false], back: ['carry', 'wait'], strip: ['small', 'hidden'] };
/** Saved options, checked one by one: a value this build does not know is the ordinary one. */
export function readOpts(raw: unknown): Opts { const o = { ...DEF } as any; if (raw && typeof raw === 'object') for (const k of Object.keys(DEF)) if (ALLOWED[k as keyof Opts].includes((raw as any)[k])) o[k] = (raw as any)[k]; return o; }
export const opts: Opts = (() => { try { return readOpts(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return { ...DEF }; } })();
export function setOpt<K extends keyof Opts>(k: K, v: Opts[K]) { if (!ALLOWED[k]?.includes(v)) return; opts[k] = v; try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch { /* not kept */ } }

// ───────────── a journey ─────────────
/** Somewhere to walk to and hand the body back: a place, a person or a thing. */
export interface Trip { label: string; x: number; z: number; near: number; npc?: string; since: number; miss: number; deadline: number }
/** An errand: do one thing, then hand the body back. */
export interface Errand { kind: 'well' | 'coin'; label: string; want: number; back: ModeId; since: number }
export const hand = { paused: false, why: '', /** paused by a fight: it carries on by itself when that is over */ fight: false, calm: 0, trip: null as Trip | null, errand: null as Errand | null, hiddenAt: 0, note: '', noteAt: -1e9, stoneOnce: '' };
/** A line for the player that stays a few seconds in the strip, whatever the bot is saying. */
export function tell(text: string) { hand.note = text; hand.noteAt = performance.now(); say(text); }

/** People and beasts that are coming for you now, near enough to matter. */
export function onYou(g: any, r = 16): any[] { return enemiesNear(g, r).filter((f: any) => ['chase', 'windup', 'strike'].includes(f.state) && f.pos.distanceTo(g.player.pos) < Math.max(r * 0.75, ((DEFS as any)[f.kind]?.reach ?? 3) + 4)); }

export function setTrip(t: { label: string; x: number; z: number; near?: number; npc?: string }): boolean {
  const g = W.__game; if (!g || !Number.isFinite(t.x) || !Number.isFinite(t.z)) return false; const p = g.player.pos;
  if (g.world.dungeon || !areaAt(p.x, p.z) || !areaAt(t.x, t.z)) { tell(g.world.dungeon ? 'A journey starts above ground.' : `Auto Play has no road to ${t.label}.`); return false; }
  const far = Math.hypot(t.x - p.x, t.z - p.z); hand.trip = { label: t.label, x: t.x, z: t.z, near: t.near ?? 2.2, npc: t.npc, since: bot.bt, miss: bot.navFailures, deadline: bot.bt + 90 + far * 1.2 }; hand.errand = null; bot.task = null; bot.path = []; bot.nextThink = 0; return true;
}
/** The journey's next step; 'there' when it is over (and why it ended, if it was cut short). */
export function tripStep(g: any): Decision | { over: string } {
  const t = hand.trip!, s = g.s, P = g.player.pos; if (g.world.dungeon) return { over: 'You are underground now: the journey ends here.' };
  if (t.npc) { const f = folkById(g, t.npc); if (!f?.present) return { over: `${t.label} is not to be found now.` }; t.x = f.pos.x; t.z = f.pos.z; }
  if (Math.hypot(t.x - P.x, t.z - P.z) <= t.near + 0.15) return { over: `Here: ${t.label}. You have control.` };
  if (bot.navFailures - t.miss >= 3) return { over: `No way through to ${t.label} from here. You have control.` }; if (bot.bt > t.deadline) return { over: `${t.label} is taking too long to reach. You have control.` };
  const d = safety.anywhere(g); if (d !== undefined) return d;
  if (s.needs.hydration < 350 || s.needs.calories < 250) { const b = safety.body(g, plainContext(g)); if (b !== undefined) return b; }   // only what would bring you down on the road
  return { label: `Walking to ${t.label}`, x: t.x, z: t.z, near: t.near };
}
export function endTrip(why = '') { hand.trip = null; bot.task = null; bot.path = []; if (why) tell(why); }

// ───────────── an errand ─────────────
const LOW = ['hydration', 'calories', 'hygiene', 'comfort'];
/** What still wants seeing to, by Self-care's own measure (a wound first). */
export function unwell(g: any): string[] {
  const s = g.s, out: string[] = []; if (s.wounds.length) out.push('a wound'); if (s.hp < g.GS.maxHp(s) - 12) out.push('your health');
  for (const [k, [d]] of Object.entries(SELFCARE) as [string, [number, number, number]][]) if (LOW.includes(k) ? s.needs[k] < d : s.needs[k] > d) out.push(({ hydration: 'thirst', calories: 'hunger', bladder: 'the privy', bowel: 'the privy', hygiene: 'a wash', comfort: 'comfort', fatigue: 'sleep', stress: 'calm' } as Record<string, string>)[k]);
  return [...new Set(out)];
}
export function startErrand(kind: Errand['kind']): Errand | null {
  const g = W.__game; if (!g) return null; const s = g.s, owed = Math.max(0, B.INSTALMENT - s.paidThisCycle), back = bot.mode;
  if (kind === 'coin') { if (s.debt <= 0) { tell('You owe nothing: there is no instalment to earn.'); return null; } const want = owed || B.INSTALMENT; if (s.crowns >= want + 5) { tell(`You already have ${s.crowns} crowns: enough for the ${want} due.`); return null; } return hand.errand = { kind, label: `Earning ${want} crowns for the instalment`, want: want + 5, back, since: s.minutes }; }
  if (!unwell(g).length) { tell('You are well: nothing to see to.'); return null; } return hand.errand = { kind, label: 'Looking after you', want: 0, back, since: s.minutes };
}
/** Whether the errand is done, and the words for it. An errand never runs past two days: then it says what is left. */
export function errandDone(g: any): string | null {
  const e = hand.errand; if (!e) return null; const s = g.s, long = s.minutes - e.since > 2 * 1440;
  if (e.kind === 'coin') return s.crowns >= e.want ? `${s.crowns} crowns: the instalment is earned. You have control.` : long ? `Two days' work and ${s.crowns} crowns: still short. You have control.` : null;
  const u = unwell(g); return !u.length ? 'You are fed, washed, rested and whole. You have control.' : long ? `As well as two days could make you (still: ${u.join(', ')}). You have control.` : null;
}

// ───────────── places to walk to ─────────────
const TOWN: [string, string][] = [['home', 'Home'], ['board', 'The notice board'], ['market', 'The market'], ['well', 'The well'], ['clerk', 'The Counting House'], ['smithy', 'The smithy'], ['tavern', 'The Tankard'], ['chapel', 'The chapel'], ['gate', 'The South Gate']];
/** What you are after first (the quest, the notice), then Millbrook. Read from the game's own markers and places. */
export function places(): { label: string; x: number; z: number; goal: boolean; far: number }[] {
  const g = W.__game; if (!g || g.world.dungeon) return []; const P = g.player.pos, out: { label: string; x: number; z: number; goal: boolean; far: number }[] = [], add = (label: string, p: any, goal = false) => { if (p && areaAt(p.x, p.z)) out.push({ label, x: p.x, z: p.z, goal, far: Math.round(Math.hypot(p.x - P.x, p.z - P.z)) }); };
  for (const m of g.goals?.() ?? []) if (m.kind === 'quest' || m.kind === 'job') add(m.label, m, true);
  for (const [k, name] of TOWN) { const it = itPos(g, k), p = it ?? g.world.places[k]; if (p) add(name, p); }
  return out;
}
// ───────────── across a closed page ─────────────
export interface Session { v: 1; on: boolean; mode: ModeId; trip: { label: string; x: number; z: number; near: number; npc?: string } | null; errand: Errand['kind'] | null; at: number }
export function keepSession(on: boolean) { const t = hand.trip; try { localStorage.setItem(SESSION, JSON.stringify({ v: 1, on, mode: hand.errand?.back ?? bot.mode, trip: t && { label: t.label, x: t.x, z: t.z, near: t.near, npc: t.npc }, errand: hand.errand?.kind ?? null, at: Date.now() } satisfies Session)); } catch { /* not kept */ } }
export function readSession(raw: unknown, now: number): Session | null {
  const o = raw as any; if (!o || typeof o !== 'object' || o.v !== 1 || o.on !== true || typeof o.at !== 'number' || !(now - o.at < 7 * 864e5) || !['story', 'side', 'fortune', 'selfcare', 'explore'].includes(o.mode)) return null;
  const t = o.trip, trip = t && typeof t.label === 'string' && Number.isFinite(t.x) && Number.isFinite(t.z) ? { label: t.label.slice(0, 60), x: t.x, z: t.z, near: Number.isFinite(t.near) ? t.near : 2.2, ...(typeof t.npc === 'string' ? { npc: t.npc } : {}) } : null;
  return { v: 1, on: true, mode: o.mode, trip, errand: o.errand === 'well' || o.errand === 'coin' ? o.errand : null, at: o.at };
}
export function lastSession(): Session | null { try { return readSession(JSON.parse(localStorage.getItem(SESSION) || 'null'), Date.now()); } catch { return null; } }
export const ago = (ms: number) => ms < 5e3 ? 'a moment' : ms < 90e3 ? `${Math.round(ms / 1000)} seconds` : ms < 5400e3 ? `${Math.round(ms / 60e3)} minutes` : ms < 1728e5 ? `${Math.round(ms / 3600e3)} hours` : `${Math.round(ms / 864e5)} days`;
