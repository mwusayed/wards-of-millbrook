// Auto play's memory, kept in this browser between sessions under its own key, never in the game save.
// Version 2 (P04): the shared lessons every mode learns from (defeats, rounds run short, trap spots, stalled quest
// stages, debt losses, endings) stay at the top level, exactly as version 1 kept them; each mode gets its own
// namespace for what it alone learns; the last mode used is remembered (never auto-started).
// Loading never fails: unknown or damaged data falls back to defaults field by field, and anything that is not a
// version this build understands is kept aside in a backup key before it is replaced.
import { say } from './overlay';
import { isMode, MODES, type ModeId } from './modeinfo';

export interface ModeMem { lessons: string[]; data: Record<string, unknown> }
export interface Memory {
  v: 2; sessions: number; mode: ModeId;
  defeats: Record<string, number>; short: Record<string, number>; stuck: Record<string, number[]>; stalls: Record<string, number>;
  lessons: string[]; debtLost: number; endings: number;
  modes: Record<ModeId, ModeMem>;
}
export const MEM_KEY = 'wards-autoplay-memory';
/** where memory this build cannot read is kept (once) instead of being thrown away */
export const MEM_BACKUP_KEY = 'wards-autoplay-memory-unreadable';

const freshMode = (): ModeMem => ({ lessons: [], data: {} });
const freshModes = () => Object.fromEntries(MODES.map(m => [m.id, freshMode()])) as Record<ModeId, ModeMem>;
export const freshMem = (): Memory => ({ v: 2, sessions: 0, mode: 'story', defeats: {}, short: {}, stuck: {}, stalls: {}, lessons: [], debtLost: 0, endings: 0, modes: freshModes() });

const isObj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o);
const count = (x: unknown) => typeof x === 'number' && isFinite(x) && x >= 0 ? Math.min(x, 1e9) : 0;
const counts = (o: unknown) => { const r: Record<string, number> = {}; if (isObj(o)) for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && isFinite(v) && v >= 0) r[k] = Math.min(v, 1e9); return r; };
const texts = (a: unknown, cap: number) => Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string').map(x => x.slice(0, 300)).slice(-cap) : [];
const cells = (o: unknown) => { const r: Record<string, number[]> = {}; if (isObj(o)) for (const [k, v] of Object.entries(o)) if (Array.isArray(v)) r[k] = v.filter(n => Number.isInteger(n) && n >= 0).slice(-400); return r; };
/** a mode's own data: plain JSON, size-capped (20 kB), otherwise reset */
const modeData = (o: unknown): Record<string, unknown> => { if (!isObj(o)) return {}; try { const s = JSON.stringify(o); return s.length <= 20000 ? JSON.parse(s) : {}; } catch { return {}; } };

/** Version 1 or 2 in, a clean version 2 out; null when it is neither (or not memory at all). */
export function migrate(raw: unknown): Memory | null {
  if (!isObj(raw) || (raw.v !== 1 && raw.v !== 2)) return null;
  const m = freshMem();
  m.sessions = count(raw.sessions); m.defeats = counts(raw.defeats); m.short = counts(raw.short); m.stuck = cells(raw.stuck); m.stalls = counts(raw.stalls);
  m.lessons = texts(raw.lessons, 40); m.debtLost = count(raw.debtLost); m.endings = count(raw.endings);
  if (raw.v === 2) {
    if (isMode(raw.mode)) m.mode = raw.mode;
    const ms = isObj(raw.modes) ? raw.modes : {};
    for (const { id } of MODES) { const x = ms[id]; if (isObj(x)) m.modes[id] = { lessons: texts(x.lessons, 20), data: modeData(x.data) }; }
  }
  return m;
}
export function loadMem(): Memory {
  let text: string | null = null;
  try { text = localStorage.getItem(MEM_KEY); } catch { return freshMem(); }
  if (text === null) return freshMem();
  let raw: unknown = undefined; try { raw = JSON.parse(text); } catch { }
  const m = migrate(raw);
  if (m) return m;
  try { if (localStorage.getItem(MEM_BACKUP_KEY) === null) localStorage.setItem(MEM_BACKUP_KEY, text.slice(0, 200000)); } catch { }
  return freshMem();
}
export let mem = loadMem();
export const saveMem = () => { try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch { } };
/** A lesson every mode shares (the Story bot's lessons, unchanged). */
export function learn(text: string) { mem.lessons.push(text); if (mem.lessons.length > 40) mem.lessons.shift(); saveMem(); say('Learned: ' + text); }
/** A lesson only this mode uses. */
export function learnFor(mode: ModeId, text: string) { const l = mem.modes[mode].lessons; l.push(text); if (l.length > 20) l.shift(); saveMem(); say('Learned: ' + text); }
/** Lessons that steer this mode: the shared ones and its own. */
export const lessonsFor = (mode: ModeId) => [...mem.lessons, ...mem.modes[mode].lessons];
/** Read the memory again from storage (a new session, or after forget()). */
export function reloadMem() { mem = loadMem(); }
/** Forget: everything (no scope), only what every mode shares ('shared'), or one mode's own namespace. Never touches
 *  the game save. Returns false for a scope it does not know. */
export function forget(scope?: string): boolean {
  if (scope === undefined) { try { localStorage.removeItem(MEM_KEY); } catch { } reloadMem(); return true; }
  if (scope === 'shared') { const keep = { sessions: mem.sessions, mode: mem.mode, modes: mem.modes }; mem = { ...freshMem(), ...keep }; saveMem(); return true; }
  if (isMode(scope)) { mem.modes[scope] = freshMode(); saveMem(); return true; }
  return false;
}
