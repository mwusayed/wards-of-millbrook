// Auto play's memory, kept in this browser between sessions (its own key, separate from the game save).
import { say } from './overlay';
export interface Memory { v: 1; sessions: number; defeats: Record<string, number>; short?: Record<string, number>; stuck: Record<string, number[]>; stalls: Record<string, number>; lessons: string[]; debtLost: number; endings: number }
export const MEM_KEY = 'wards-autoplay-memory';
export function loadMem(): Memory { try { const m = JSON.parse(localStorage.getItem(MEM_KEY) ?? ''); if (m && m.v === 1) return m; } catch { } return { v: 1, sessions: 0, defeats: {}, stuck: {}, stalls: {}, lessons: [], debtLost: 0, endings: 0 }; }
export let mem = loadMem();
export const saveMem = () => { try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch { } };
export function learn(text: string) { mem.lessons.push(text); if (mem.lessons.length > 40) mem.lessons.shift(); saveMem(); say('Learned: ' + text); }
/** Read the memory again from storage (a new session, or after forget()). */
export function reloadMem() { mem = loadMem(); }
