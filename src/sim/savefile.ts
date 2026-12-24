// Saves as a file, so a game can move between browsers, and from a browser tab to an installed game (which keep their storage
// apart). The file holds each slot's text exactly as the browser had it, with a checksum. Reading one never throws, never
// changes anything by itself, and says why when it will not do.
import * as G from './state';
import { hashString } from './rng';
export const FORMAT = 'wards-of-millbrook-saves', SLOTS = ['auto', '1', '2', '3'] as const;
export type SlotName = typeof SLOTS[number];
export interface ReadSave { id: SlotName; raw: string; day: number; time: string; crowns: number; debt: number; where: string; at: number }
export type ReadResult = { ok: true; saves: ReadSave[]; /** slots that were in the file and could not be used */ damaged: number } | { ok: false; why: string };
export const saveFileName = (d: Date) => `${FORMAT}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
export function packSaves(slots: Partial<Record<SlotName, string | null>>, game: string, at: number): string {
  const out: Record<string, { raw: string; sum: number }> = {}; for (const id of SLOTS) { const raw = slots[id]; if (raw) out[id] = { raw, sum: hashString(raw) }; }
  return JSON.stringify({ format: FORMAT, v: 1, game, at, slots: out });
}
/** One slot's text, looked at closely: does this game read it, and is it plain (a save never holds page code). */
function look(id: SlotName, raw: unknown): ReadSave | null {
  if (typeof raw !== 'string' || raw.length > 4e6 || /<[a-z/!]/i.test(raw)) return null;
  try { const o = G.deserialize(raw); if (!o) return null; const e = o.extra ?? {}; return { id, raw, day: G.day(o.s), time: G.clock(o.s), crowns: Number(o.s.crowns) || 0, debt: Number(o.s.debt) || 0, where: typeof e.where === 'string' ? e.where.slice(0, 80) : 'Millbrook', at: Number(e.savedAt) || 0 }; } catch { return null; }
}
export function readSaves(text: string): ReadResult {
  let o: any; try { o = JSON.parse(text); } catch { return { ok: false, why: 'This is not a save file, or part of it is missing.' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, why: 'This is not a save file.' };
  if (o.s && typeof o.s === 'object') { const one = look('auto', text); return one ? { ok: true, saves: [one], damaged: 0 } : { ok: false, why: 'This save is damaged, or was made by a newer game than this one.' }; }
  if (o.format !== FORMAT) return { ok: false, why: 'This is not a Wards of Millbrook save file.' };
  if (o.v !== 1) return { ok: false, why: 'This file was made by a newer game than this one. Update this one first.' };
  const saves: ReadSave[] = []; let damaged = 0, held = 0; for (const id of SLOTS) { const q = o.slots && Object.prototype.hasOwnProperty.call(o.slots, id) ? o.slots[id] : null; if (q === null) continue; held++; const got = q && typeof q.raw === 'string' && q.sum === hashString(q.raw) ? look(id, q.raw) : null; if (got) saves.push(got); else damaged++; }
  return saves.length ? { ok: true, saves, damaged } : { ok: false, why: held ? 'The saves in this file are damaged. Try making the file again.' : 'There is no save in this file.' };
}
