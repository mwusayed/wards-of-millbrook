// Explore (P05): see Millbrook and the Vale. Visits the places on the list below that it can reach and has not been
// to; a visit counts only on real arrival (the player within a few metres of the place), never by setting a flag.
// Chats once with each Millbrook villager it can reach (the Chat button, nothing else). Never takes a story button,
// a notice, a dungeon door or a boss. The Vale only by day, healthy and armed; a place that got it hurt only before
// mid-afternoon at full health. With everything seen, a fixed safe daytime circuit of the town, nights at home
// (D05, a proposed policy).
import { ready, type Task } from './state';
import { mem, saveMem, learnFor } from './memory';
import { areaAt, buildGrid, findPath } from './nav';
import { say } from './overlay';
import { click, itPos, rounds } from './world';
import { talkTask } from './actions';
import { atHome, climbOut, earnInstalment, keepSolvent, plainContext } from './common';
import { evening, upkeep } from './selfcare';
import type { Planner, PlanCtx } from './planner';

export interface Spot { id: string; name: string; where: 'town' | 'vale'; r: number }
/** The defined list (P05): every Millbrook place and every Vale place a player can walk to without opening a door
 *  that starts a fight. The dungeon doors count as visited from outside; the bot never uses them in this mode. */
export const SPOTS: Spot[] = [
  { id: 'well', name: 'the well', where: 'town', r: 4 }, { id: 'market', name: 'the market stall', where: 'town', r: 4 },
  { id: 'board', name: 'the contract board', where: 'town', r: 4 }, { id: 'ledger_desk', name: 'the Counting House', where: 'town', r: 4 },
  { id: 'clerk', name: "Aldric's clerk", where: 'town', r: 4 }, { id: 'tavern', name: 'the Gilded Tankard', where: 'town', r: 5 },
  { id: 'chapel', name: 'the chapel of the Quiet Flame', where: 'town', r: 5 }, { id: 'smithy', name: "Dorran's forge", where: 'town', r: 5 },
  { id: 'spire', name: "Aldric's Spire", where: 'town', r: 5 }, { id: 'gate', name: 'the South Gate', where: 'town', r: 5 },
  { id: 'west_gate', name: 'the West Gate', where: 'town', r: 5 }, { id: 'east_gate', name: 'the East Gate', where: 'town', r: 5 },
  { id: 'coach_mb', name: 'the coach stop', where: 'town', r: 5 }, { id: 'home', name: 'home', where: 'town', r: 5 },
  { id: 'cairn_mill_road', name: 'the mill road cairn', where: 'vale', r: 5 }, { id: 'site:mill_road', name: 'the mill road', where: 'vale', r: 7 },
  { id: 'mill_door', name: 'the Old Mill (outside)', where: 'vale', r: 6 }, { id: 'pond', name: 'the reed pond', where: 'vale', r: 6 },
  { id: 'cairn_raider_camp', name: 'the raider camp cairn', where: 'vale', r: 5 }, { id: 'site:raider_camp', name: 'the raider camp', where: 'vale', r: 8 },
  { id: 'cart', name: 'the wrecked cart', where: 'vale', r: 6 }, { id: 'cairn_whisper_stones', name: 'the whispering stones cairn', where: 'vale', r: 5 },
  { id: 'site:whisper_stones', name: 'the whispering stones', where: 'vale', r: 8 }, { id: 'offering', name: 'the tallest stone', where: 'vale', r: 6 },
  { id: 'chapel_door', name: 'the Sunken Chapel (outside)', where: 'vale', r: 6 },
];
export function spotPos(g: any, sp: Spot): { x: number; z: number } | null {
  if (sp.id.startsWith('site:')) { const p = g.world.sites[sp.id.slice(5)]; return p ? { x: p.x, z: p.z } : null; }
  const p = g.world.places[sp.id]; if (p) return { x: p.x, z: p.z };
  const it = itPos(g, sp.id); return it ? { x: it.x, z: it.z } : null;
}
interface ExploreData { visited?: Record<string, number>; talked?: Record<string, number>; hurt?: Record<string, number> }
const data = () => mem.modes.explore.data as ExploreData;
/** Which spots can be walked to from the square (checked once per page; the rest are reported, not visited). */
let access: Record<string, boolean> | null = null;
export function accessible(g: any): Record<string, boolean> {
  if (access) return access;
  access = {};
  const from = g.world.places.well;
  for (const sp of SPOTS) { const p = spotPos(g, sp), a = p && areaAt(p.x, p.z); if (!p || !a) { access[sp.id] = false; continue; } if (!a.cells) buildGrid(g, a); access[sp.id] = !!findPath(a, from.x, from.z, p.x, p.z); }
  return access;
}
let lastHp = -1, circuit = 0;
/** Record what the player has actually reached (and what hurt them). */
function observe(g: any, day: number) {
  const d = data(), P = g.player.pos, s = g.s;
  for (const sp of SPOTS) {
    const p = spotPos(g, sp); if (!p) continue;
    const dist = Math.hypot(p.x - P.x, p.z - P.z);
    if (dist <= sp.r && !(d.visited ??= {})[sp.id]) { d.visited[sp.id] = day; say(`Explored: ${sp.name}`); saveMem(); }
    if (sp.where === 'vale' && dist < 25 && lastHp >= 0 && lastHp - s.hp >= 25) { const n = ((d.hurt ??= {})[sp.id] = (d.hurt[sp.id] ?? 0) + 1); if (n === 1) learnFor('explore', `Got hurt near ${sp.name}: going back only by day at full health`); }
  }
  lastHp = s.hp;
}
const townsfolk = (g: any) => g.folk.filter((f: any) => f.present && f.pos.z < 32 && Math.abs(f.pos.x) < 45 && areaAt(f.pos.x, f.pos.z)?.id === 'vale');

function plan(g: any, ctx: PlanCtx): Task | null {
  const s = g.s, h = ctx.h, P = g.player.pos, d = data();
  // looked after, but lightly: the evening routine, then only what would otherwise go into the red
  let u = evening(g, ctx, 'Exploring'); if (u !== undefined) return u;
  u = upkeep(g, ctx, true, 'Exploring'); if (u !== undefined) return u;
  const earn = earnInstalment(g, ctx) ?? keepSolvent(g, ctx); if (earn) return earn;
  if (h >= 21 || h < 7) return atHome(g, 'Exploring: home for the night');
  const acc = accessible(g), visited = d.visited ?? {}, hurt = d.hurt ?? {};
  const valeOK = h < 17 && s.hp >= 60 && (rounds(s) >= 8 || s.mana >= 40);
  const ok = (sp: Spot) => acc[sp.id] && !visited[sp.id] && (sp.where === 'town' || (hurt[sp.id] ? valeOK && h < 15 && s.hp >= g.GS.maxHp(s) - 10 : valeOK));
  const dist = (p: { x: number; z: number }) => Math.hypot(p.x - P.x, p.z - P.z);
  let best: { t: () => Task | null; d: number } | null = null;
  for (const sp of SPOTS) if (ok(sp)) { const p = spotPos(g, sp)!; const dd = dist(p); if (!best || dd < best.d) best = { d: dd, t: () => ({ label: `Exploring: ${sp.name}`, x: p.x, z: p.z, near: sp.r * 0.6 }) }; }
  // a chat with each villager in town, the Chat button only (no story, no service)
  if (h >= 8 && h < 19) for (const f of townsfolk(g)) {
    if ((d.talked ?? {})[f.def.id] || !ready('talk:' + f.def.id)) continue;
    const dd = dist(f.pos); if (best && dd >= best.d) continue;
    const short = String(f.def.name).split(',')[0];
    best = { d: dd, t: () => { const t = talkTask(g, f, [], `Exploring: a word with ${short}`); if (!t) return null;
      t.menu = (m, step) => { if (step === 0) { if ((m.querySelector('h2')?.textContent ?? '').startsWith(short)) { (d.talked ??= {})[f.def.id] = ctx.day; saveMem(); } return click(m, '[data-q="chat"]') || 'done'; } return 'done'; };
      return t; } };
  }
  if (best) { const t = best.t(); if (t) return t; }
  // all seen that can be seen now: the safe daytime circuit of the town
  if (SPOTS.every(sp => !acc[sp.id] || visited[sp.id])) {
    const town = SPOTS.filter(sp => sp.where === 'town' && acc[sp.id]), sp = town[circuit % town.length], p = spotPos(g, sp)!;
    if (dist(p) <= sp.r) circuit++;
    const nx = town[circuit % town.length], q = spotPos(g, nx)!;
    return { label: `Explored everything: a walk round the town (${nx.name})`, x: q.x, z: q.z, near: nx.r * 0.6 };
  }
  return atHome(g, 'Exploring: nothing to see safely right now, waiting at home');
}

export const explore: Planner = {
  // arrivals are noted with every think, before safety, so a place passed on the way to a drink still counts
  id: 'explore', context: g => { const c = plainContext(g); observe(g, c.day); return c; }, committed: () => undefined, dungeon: climbOut, plan, storyButtons: () => [], avoidFights: true,
};
/** For tests and the banner: how much of the list has been seen. */
export function coverage(g: any) { const acc = accessible(g), v = data().visited ?? {}; const list = SPOTS.filter(sp => acc[sp.id]); return { seen: list.filter(sp => v[sp.id]).map(sp => sp.id), missing: list.filter(sp => !v[sp.id]).map(sp => sp.id), unreachable: SPOTS.filter(sp => !acc[sp.id]).map(sp => sp.id), talked: Object.keys(data().talked ?? {}) }; }
