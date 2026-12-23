// The world, read through the game's own data (read-only: nothing here changes the game).
import { bot, W } from './state';
import { Area, areaAt, CS } from './nav';
import { say } from './overlay';
export const rounds = (s: any) => s.ammo.mag + s.ammo.reserve + 6 * ((s.inventory.ammo ?? 0) + (s.inventory.silverammo ?? 0));
export const canReload = (s: any) => s.ammo.reserve > 0 || (s.inventory.ammo ?? 0) > 0 || (s.inventory.silverammo ?? 0) > 0;
export const itPos = (g: any, id: string) => { const it = g.world.interactables.find((i: any) => i.id === id && !i.hidden); return it ? { x: it.pos.x, z: it.pos.z, r: it.radius, facing: it.facing } : null; };
export const folkById = (g: any, id: string) => g.folk.find((f: any) => f.def.id === id);
export const night = (h: number) => h >= 20 || h < 4;
/** Can a shot get from the player to there? Sampled against the tall colliders (walls, pillars, not crates). */
export let wallCache: { a: Area; at: number; boxes: any[] } | null = null;
export function los(x0: number, z0: number, x1: number, z1: number) {
  const a = areaAt(x0, z0); if (!a) return true;
  if (!wallCache || wallCache.a !== a || wallCache.at !== a.at) wallCache = { a, at: a.at ?? 0, boxes: W.__game.world.colliders.filter((b: any) => b.h > 1.4 && b.maxX >= a.X0 && b.minX <= a.X0 + a.GW * CS && b.maxZ >= a.Z0 && b.minZ <= a.Z0 + a.GH * CS) };
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2);
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (wallCache.boxes.some((b: any) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)) return false; }
  return true;
}
/** Who to shoot first: whatever is about to hit us, then the boss, then the nearest. */
export function threat(e: any, p: any) { const d = e.pos.distanceTo(p); return (['windup', 'strike'].includes(e.state) && d < 12 ? 300 : 0) + (e.external ? 100 : 0) + (e.state === 'chase' && d < 10 ? 50 : 0) - d; }
export function enemiesNear(g: any, r: number) {
  const p = g.player.pos;
  return g.enemies.list.filter((e: any) => e.alive && e.pos.distanceTo(p) < r && (e.external || los(p.x, p.z, e.pos.x, e.pos.z)) && (['chase', 'windup', 'strike', 'recover', 'hit'].includes(e.state) || (!bot.retreating && (e.external || e.pos.distanceTo(p) < 9)))).sort((a: any, b: any) => threat(b, p) - threat(a, p));
}
export const click = (m: HTMLElement, sel: string) => {
  const b = [...m.querySelectorAll(sel)].find((e: any) => !e.disabled) as HTMLElement | undefined; if (!b) return false;
  const title = (m.querySelector('h2')?.textContent ?? '').trim().slice(0, 40), what = (b.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 48);
  say(`${title || 'Menu'} → ${what}`); b.click(); return true;
};
/** What the game itself says the quest wants: [quest id, stage index, stage text, where]. Main quests first. */
/** N03: one-way choices marked in the quest data (TalkOpt.commit) are pressed only if COMMIT_POLICY names them, and
 *  previews (TalkOpt.preview) never: they change nothing. No policy for the Charter's decisions has been accepted, so
 *  the bot stops at each of them and leaves it to the player. */
export const COMMIT_POLICY: Record<string, RegExp> = {};
/** The Weight of Rain's jobs (preview builds only): the bot does not know those rooms or machines, and leaves the jobs to you. */
const CHAPTER = 'lg_';
export function pressable(g: any, key: string, label = ''): boolean {
  const [kind, id, st, ti] = key.split(':'); if (id?.startsWith(CHAPTER)) return false; if (kind !== 'stage') return true;
  const t = g.S.quest(id)?.stages?.[Number(st)]?.talks?.[Number(ti)];
  if (!t) return true;
  if (t.preview) return false;
  if (t.commit) return !!COMMIT_POLICY[id]?.test(label.replace(/^[^A-Za-z"']+/, ''));
  // playtest pass: on a stage that only a commitment ends, every other step is pressed once (M10's "Change the draft"
  // would otherwise be pressed round and round); what is left is the player's
  if (g.S.quest(id)?.stages?.[Number(st)]?.decision && bot.pressed.has(key)) return false;
  return true;
}
export function objectives(g: any) {
  const S = g.S, s = g.s, out: { id: string; kind: string; stage: number; text: string; where: string | null }[] = [];
  for (const q of S.QUESTS) {
    const p = s.quests[q.id]; if (!p || p.state !== 'active' || q.id.startsWith(CHAPTER)) continue;
    const st = q.stages[p.stage]; if (!st) continue;
    const text = typeof st.text === 'function' ? st.text(s) : st.text, where = typeof st.where === 'function' ? st.where(s) : (st.where ?? null);
    out.push({ id: q.id, kind: q.kind, stage: p.stage, text, where });
  }
  // the base main line first, then (playtest pass) the Charter's main line once the game is in free play, then side stories
  const rank = (o: { id: string; kind: string }) => o.id.startsWith('mq') ? 0 : o.kind === 'main' ? (s.story.freePlay ? 0.5 : 2) : 1;
  return out.sort((a, b) => rank(a) - rank(b));
}
/** Where a quest's "where" is on the map (as the game's compass resolves it): a person, a place or a thing to use. */
export function resolve(g: any, w: string): { x: number; z: number; npc?: string; use?: string } | null {
  if (w.startsWith('npc:')) { const f = folkById(g, w.slice(4)); return f && f.present ? { x: f.pos.x, z: f.pos.z, npc: f.def.id } : null; }
  const it = itPos(g, w); if (it) return { x: it.x, z: it.z, use: w };
  const p = g.world.places[w]; return p ? { x: p.x, z: p.z } : null;
}
