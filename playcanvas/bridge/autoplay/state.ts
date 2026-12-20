// The bot's shared state (one object, so every module reads and writes the same fields) and the task shape.
import type { ModeId } from './modeinfo';
export const W: any = window;
export interface Task { label: string; x: number; z: number; near: number; use?: boolean; faceX?: number; faceZ?: number; menu?: (m: HTMLElement, step: number) => boolean | 'done'; after?: () => void; cd?: string; cdFor?: number; hold?: () => boolean; fightR?: number;
  /** lifecycle (P03): set when the loop adopts the task */
  id?: number; layer?: string; since?: number;
  /** give up after this many seconds of bot time (none of the Story's tasks sets one: they keep the original behaviour) */
  timeout?: number; deadline?: number }
export const bot = { on: false, bt: 0, task: null as Task | null, pending: null as Task | null, pendingUntil: 0, path: [] as { x: number; z: number }[], pathFor: '', lastPos: { x: 0, z: 0, t: 0 }, stuck: 0, lastFoe: null as any, reloadAt: 0, usedAt: 0, menuAt: 0, menuStep: 0, menuSeen: false, cooldown: {} as Record<string, number>, fireT: 0, nextThink: 0, wanderTo: null as { x: number; z: number; label: string } | null, clearT: { e: null, t: 0 } as { e: any; t: number }, fleeing: false, meleeAt: 0, backing: false, dodgeAt: 0, breathUntil: 0, strafing: false, packTries: 0, retreating: '', packUse: '', escSide: '', escMid: 0, escEnd: 0, fellHere: false, talkClicks: 0, hits: 0, slotIdx: 0, wardAt: 0, healAt: 0, lastCollapses: -1, stageSeen: {} as Record<string, number>, lastArea: '',
  // lifecycle and diagnostics (P03; observation only, nothing here steers the bot)
  taskSeq: 0, history: [] as TaskRecord[], navFailures: 0, lastNavFailure: null as null | { x: number; z: number; tx: number; tz: number; area: string; at: number }, stuckEvents: 0,
  /** playtest pass: the portal the current path walks to (a target in another region's grid), and the bot's own account
   *  of why it is idle or waiting (read by diag) */
  legVia: null as string | null, waitWhy: '', lastOutcome: '', lastUsed: '', lastUsedAt: -1,
  /** TEST DRIVER (playtest harness only): with driverOn, the plan and safety are not consulted and menus are left to
   *  the harness; `driven` is the one destination to walk to (and use, if `use`), through the same movement, facing,
   *  input and combat code as the bot's own tasks; drivenDone says how it ended. */
  driverOn: false, driven: null as Task | null, drivenDone: '',
  /** playtest pass: conversation keys pressed this session (a decision stage's other steps are pressed once each) */
  pressed: new Set<string>(),
  /** playtest pass: optional route trace (__autoplay.trace): per task, the planned path, where the body actually went,
   *  stuck events, path failures and how it ended. Off unless asked for; at most 60 entries. */
  traceOn: false, traceLog: [] as any[], traceAt: 0,
  // modes (P04): the active mode plans; a requested mode waits for the current atomic action (switchWait says which)
  mode: 'story' as ModeId, requested: null as ModeId | null, requestedAt: 0, switchWait: '', switchAfter: '', switches: [] as { from: ModeId; to: ModeId; at: number; waited: number; after: string }[] };
/** How a task ended: done (reached, or used and its menu followed), replaced (the plan moved on), preempted (safety
 *  took over), dropped (no task this think), failed (stuck), timeout (its deadline passed), cancelled (stop),
 *  menu-timeout (it was used but the menu it needed never answered). */
export type Outcome = 'done' | 'replaced' | 'preempted' | 'dropped' | 'failed' | 'timeout' | 'cancelled' | 'menu-timeout';
export interface TaskRecord { id: number; label: string; layer: string; outcome: Outcome; why: string; from: number; to: number }
export const unreachable = new WeakSet<object>();
export const VALE_SITES = ['mill_road', 'raider_camp', 'whisper_stones'];
export const ready = (k: string) => !bot.cooldown[k] || bot.cooldown[k] < bot.bt;
