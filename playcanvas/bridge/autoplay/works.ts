// The Weight of Rain, J02: Auto Play in the works under the mill (Story mode only, and only in a build that has the chapter). It
// walks from door to door by the rooms' own plans, does every machine by hand the way the third hint says, steps aside from what
// winds up at it, and never strikes a blow. It never makes a permanent choice: at the account, the margin and the outlet it says
// so and hands the controls back. Reads the game; acts only with keys and the real buttons.
import { bot, type Task } from './state';
import { bind, key, releaseAll, tap } from './input';
import { say, ui } from './overlay';
import { face } from './combat';
import { click } from './world';
import { useTask } from './actions';
interface Box2 { minX: number; maxX: number; minZ: number; maxZ: number; h: number }
const MAIN = ['lg_lg01', 'lg_lg02', 'lg_lg03', 'lg_lg04', 'lg_lg05', 'lg_lg06', 'lg_lg07', 'lg_lg08', 'lg_lg09', 'lg_lg10'];
const main = (g: any) => { for (const id of MAIN) { const p = g.s.quests[id]; if (p?.state === 'active') { const st = g.S.quest(id).stages[p.stage]; if (st) return { id, n: p.stage as number, where: (typeof st.where === 'function' ? st.where(g.s) : st.where) as string, text: (typeof st.text === 'function' ? st.text(g.s) : st.text) as string }; } } return null; };
const offered = (g: any, id: string) => !g.s.quests[id] && !!g.S.quest(id)?.available(g.s);
const mech = (g: any, id: string): number => g.s.story.flags['lg:mechanism:' + id] ?? 0;
/** Stages where the machine itself says what to touch next. */
const BY_HAND: Record<string, string> = { 'lg_lg03:2': 'PU03', 'lg_lg04:1': 'PU04', 'lg_lg05:0': 'PU05', 'lg_lg05:1': 'PU05', 'lg_lg06:0': 'PU06', 'lg_lg06:1': 'PU06', 'lg_lg07:0': 'PU07', 'lg_lg07:1': 'PU07', 'lg_lg07:2': 'PU07', 'lg_lg08:0': 'PU08', 'lg_lg09:1': 'PU09' };
/** A person who is off shift: the note that does as well, and where they sit after hours. */
const NOTE: Record<string, string> = { lg_nessa3: 'lg_card3', lg_berrit4: 'lg_table4', lg_veya: 'lg_pull' };

// ───────────── above ground ─────────────
/** The chapter's next step when it is above ground (or the way down), as an ordinary task of the Story plan. */
export function chapterTask(g: any): Task | null {
  if (!g.lowglass || g.lowglass.inside || g.s.hp < 60 || g.s.needs.fatigue > 75) return null; const h = g.GS.hour(g.s), o = main(g), L = '◆ ', go = (m: HTMLElement) => click(m, '[data-go]') || 'done' as const;
  if (offered(g, 'lg_lg01')) return h >= 6 && h < 20 ? useTask(g, L + 'Something is knocking in the kitchen', 'lg_cup', go, undefined, 'q:lg_cup', 6) : null; if (!o && !offered(g, 'lg_lg02')) return null; if (h < 6 || h >= 21) return null;
  if (o?.id === 'lg_lg01') { if (o.n === 3) return useTask(g, L + 'Tapping out the knock: one, three, two', 'lg_knock_' + ([1, 3, 2][g.lowglass.play.pu01.prefix] ?? 1), undefined, undefined, 'q:lg_knock', 1); return useTask(g, L + o.text, o.where, go, undefined, 'q:' + o.where, 4); }
  if (o?.id === 'lg_lg10') { if (o.n === 2) return useTask(g, L + 'Sleeping on it', 'bed', undefined, undefined, 'q:lg_bed', 4); if (o.n === 3) return useTask(g, L + o.text, 'lg_cup', go, undefined, 'q:lg_cup', 4); }
  return useTask(g, L + (o?.text ?? 'Going down to the landing'), 'lg_arch', undefined, undefined, 'q:lg_arch', 6);
}

// ───────────── below ─────────────
/** Which room has a thing in it. */
const roomOf = (g: any, id: string): string | null => { for (const [z, e] of Object.entries(g.lowglass.rooms) as [string, any][]) if ([...e.def.sockets, ...e.def.doors].some((k: any) => k.id === id)) return z; return null; };
/** The door to take toward a room, through doors that are open now. */
function doorTo(g: any, from: string, to: string): string | null {
  const seen = new Set([from]), q: [string, string | null][] = [[from, null]]; while (q.length) { const [z, first] = q.shift()!; for (const d of g.lowglass.rooms[z]?.def.doors ?? []) { if (d.open && !d.open(g.s)) continue; const t = d.to.room; if (t === to) return first ?? d.id; if (seen.has(t) || t === 'Z0') continue; seen.add(t); q.push([t, first ?? d.id]); } } return null;
}
interface Goal { id: string; label: string }
/** What to do next down here, or why to stop. */
export function goal(g: any): Goal | { stop: string } {
  const L = g.lowglass, w = L.play.works, s = g.s, o = main(g), room = L.room as string, door = (z: string, why: string): Goal | { stop: string } => { const d = doorTo(g, room, z); return d ? { id: d, label: why } : { stop: `The way to ${z === 'Z0' ? 'the siding' : g.lowglass.rooms[z]?.def.name ?? z} is shut from here. The nearest way out is ${L.stage.live.def.doors.find((q: any) => !q.open || q.open(s))?.label ?? 'behind you'}.` }; };
  if (s.hp < 30) return { stop: 'You are badly hurt. Auto play stops here: rest, eat or mend first.' }; if (s.needs.fatigue > 88 || s.needs.hydration < 300 || s.needs.calories < 200) return door('Z0', 'Going up: you need sleep, food or water');
  if (!o) { if (offered(g, 'lg_lg02')) return room === 'Z1' ? { id: 'lg_veya', label: '◆ Asking the painter what she is watching' } : door('Z1', '◆ Going back to the landing'); return door('Z0', 'Nothing more to do down here: going up'); }
  const at = `${o.id}:${o.n}`, label = '◆ ' + o.text; if (at === 'lg_lg05:3' && room === 'Z4') return { stop: 'How the account is filed is yours to decide, at Berrit\'s table. Auto play stops here; start it again once you have chosen.' }; if (at === 'lg_lg09:3' && room === 'Z7') return { stop: 'Where the weight goes is yours to decide, at the choice desk. Auto play stops here; start it again once you have chosen.' };
  if (o.id === 'lg_lg10' && o.n >= 2) return door('Z0', label); let id = o.where; const pu = BY_HAND[at];
  if (o.id === 'lg_lg02') { const c = L.play.pu02; if (o.n === 1) id = c.shoe === 3 ? 'lg_lower' : 'lg_shoe_3'; if (o.n === 1 && c.moving || o.n === 2 && c.moving) id = 'lg_board'; }
  const z = roomOf(g, id); if (!z) return { stop: `Auto play does not know where "${o.text}" is.` }; if (z !== room) return door(z, label);
  if (pu && w.puzzle() === pu) { const n = w.next(pu); if (n) id = 'lg_' + n; if (pu === 'PU09' && !w.foes.gov?.g.running) { if (!w.slots7.four) id = 'lg_slot4'; else if (!w.slots7.six) id = 'lg_slot6'; } else if (pu === 'PU09' && !w.foes.gov.g.geared) id = 'lg_gear';   // with the gear in, the bearing waits: one blow a section to step aside from
  }
  if (at === 'lg_lg06:2') id = mech(g, 'H7') & 1 ? 'lg_rel_east' : 'lg_rel_west'; if (at === 'lg_lg09:2') id = 'lg_out_rota';
  const it = g.world.interactables.find((k: any) => k.id === id); if ((!it || it.hidden) && NOTE[id]) id = NOTE[id]; return { id, label };
}
interface Foe { x: number; z: number; yaw: number }
/** Those that come at you in a line: how near a body must be to the line to be struck. The others are judged by distance alone. */
const LINE: Record<string, number> = { ox: 1.4, hound: 1.1 };
/** How far a point stands to the side of the way it faces, and how far ahead. */
const across = (h: Foe, x: number, z: number) => { const ux = -Math.sin(h.yaw), uz = -Math.cos(h.yaw), dx = x - h.x, dz = z - h.z; return { off: dx * uz - dz * ux, on: dx * ux + dz * uz }; };
const inLine = (kind: string, h: Foe, x: number, z: number) => { const a = across(h, x, z); return Math.abs(a.off) < LINE[kind] && a.on > -0.6 && a.on < 7.8; };
/** What is up and has begun its blow, with the ticks left before it lands. A solid thing between it and you stops the two that charge. */
function winding(g: any, me: readonly [number, number], solids: Box2[]): { kind: string; h: any; left: number }[] {
  const L = g.lowglass, w = L.play.works, foes = w.foes.list.filter((f: any) => !f.still && f.h.up).map((f: any) => [f.kind, f.h]); if (L.play.foe?.h.up) foes.push(['hound', L.play.foe.h]); const y = L.stage.local(g.player.pos)[2] ?? 0;
  return foes.filter(([kind, h]: [string, any]) => (h.mode === 'windup' || (kind === 'ox' && h.mode === 'strike')) && !(LINE[kind] && !L.ways.rayClear(solids, [h.x, 0.9, h.z], [me[0], y + 0.9, me[1]]))).map(([kind, h]: [string, any]) => ({ kind, h, left: h.mode === 'strike' ? 0 : h.p.windup - h.t }));
}
/** Something is about to land on you. Step aside now. */
function danger(g: any, me: readonly [number, number], up: { kind: string; h: any; left: number }[]): Foe | null {
  const w = g.lowglass.play.works, [x, z] = me;
  for (const { kind, h, left } of up) { const d = Math.hypot(h.x - x, h.z - z), far = { hound: 4, ox: 8, diver: 4.6, kite: 20, tender: 9.6, clerk: 6.8, keeper: 5.8 }[kind] ?? 4; if (d < far && left <= (kind === 'ox' ? 8 : kind === 'kite' ? 1 : 4) && (!LINE[kind] || inLine(kind, h, x, z))) return h; }
  const G = w.foes.gov?.g; return G && G.mode === 'windup' && G.t >= 32 && (G.shape === 'bolt' || G.reaches([x, z])) ? G : null;
}
/** You stand clear of a charge that is coming, and the next step would walk back into it: wait for it to pass. */
const wait = (me: readonly [number, number], to: readonly [number, number], up: { kind: string; h: any; left: number }[]) => { const l = Math.hypot(to[0] - me[0], to[1] - me[1]) || 1, k = Math.min(1.2, l) / l, x = me[0] + (to[0] - me[0]) * k, z = me[1] + (to[1] - me[1]) * k; return up.some(u => u.kind === 'ox' && u.left <= 12 && !inLine('ox', u.h, me[0], me[1]) && inLine('ox', u.h, x, z)); };
/** Which way out of its line: across it, on the side you already are, where there is floor to land on, and not into the arms of another. (Until 0.11.0
 *  this was left or right by the parity of the clock: half the time along the charge, or into a wall.) */
function aside(g: any, h: Foe, me: readonly [number, number], solids: Box2[]): 'left' | 'right' | 'forward' | 'back' {
  const L = g.lowglass, def = L.stage.live.def, yaw = g.player.yaw, now = across(h, me[0], me[1]).off, dirs = { forward: [-Math.sin(yaw), -Math.cos(yaw)], back: [Math.sin(yaw), Math.cos(yaw)], left: [-Math.cos(yaw), Math.sin(yaw)], right: [Math.cos(yaw), -Math.sin(yaw)] } as const;
  const bodies: Foe[] = L.play.works.foes.list.filter((f: any) => f.h.up).map((f: any) => f.h); if (L.play.foe?.h.up) bodies.push(L.play.foe.h); if (!bodies.includes(h)) bodies.push(h);
  let best: keyof typeof dirs = 'right', most = -Infinity; for (const k of ['left', 'right', 'back', 'forward'] as const) { const [dx, dz] = dirs[k]; let far = 0; while (far < 2.6 && L.ways.discClear(def, solids, me[0] + dx * (far + 0.2), me[1] + dz * (far + 0.2), 0.3, 0.2)) far += 0.2;
    const end = across(h, me[0] + dx * far, me[1] + dz * far).off, near = Math.min(...bodies.map(b => { const t = Math.max(0, Math.min(far, (b.x - me[0]) * dx + (b.z - me[1]) * dz)); return Math.hypot(me[0] + dx * t - b.x, me[1] + dz * t - b.z) - (t > 0 ? 0 : 9); }).map(q => q < 0 ? 9 : q));
    const v = Math.min(2, Math.abs(end)) - (Math.sign(end) !== Math.sign(now) && Math.abs(now) > 0.2 ? 0.8 : 0) - (near < 1.4 ? 2 : 0) + far * 0.05; if (v > most) { most = v; best = k; } }
  return best;
}
let swing = 0, stepAt = 0, dodging = false, pressed = 0, lost = 0, side = '', still = { x: 0, z: 0, at: 0, n: 0 };
/** One tick of the bot below. Returns why it stopped, or null. */
export function worksTick(g: any, dt: number): string | null {
  const L = g.lowglass, P = g.player, w = L.play.works; if (L.ctl.owner || w.walk || P.action && !P.action.upper) { releaseAll(); return null; }
  if (bot.mode !== 'story') return 'Only the Story mode knows these rooms. You have the controls.';
  if (side && bot.bt > swing) { key(side, false); side = ''; dodging = false; } if (side && dodging) return null;
  const a = goal(g); if ('stop' in a) return a.stop; ui(true, a.label);
  // hands on a wheel: stay, unless a blow is coming that the stone does not stop
  const here0 = L.stage.local(P.pos) as [number, number], walls: Box2[] = [...L.stage.live.boxes.keys()], up = winding(g, here0, walls), blow = danger(g, here0, up);
  if (blow && bot.bt > stepAt) { const ready = P.dodgeCd <= 0 && g.s.stamina > 16; if (side) key(side, false); dodging = true; stepAt = bot.bt + 0.3; swing = bot.bt + (ready ? 0.27 : 0.4); side = bind(g, aside(g, blow, here0, walls)); key(bind(g, 'forward'), false); key(side, true); if (ready) tap(bind(g, 'dodge')); return null; } if (side) return null; if (w.work || w.lift) { releaseAll(); return null; }
  const it = g.world.interactables.find((k: any) => k.id === a.id && !k.hidden); if (!it) { releaseAll(); return null; } const def = L.stage.live.def, me = L.stage.local(P.pos) as [number, number], to = L.stage.local(it.pos) as [number, number];
  const solids: Box2[] = [...L.stage.live.boxes.keys()]; for (const q of def.slips ?? []) { const dry = solids.filter(b => b.h < 0.4 && b.minZ < q.box.minZ && b.maxZ > q.box.maxZ).sort((m, n) => m.minX - n.minX); let x0 = q.box.minX; for (const t of dry) { solids.push({ ...q.box, minX: x0, maxX: t.minX + 0.05, h: 1 }); x0 = t.maxX - 0.05; } solids.push({ ...q.box, minX: x0, h: 1 }); }
  const d = Math.hypot(to[0] - me[0], to[1] - me[1]), here = d <= Math.min(0.4, it.radius * 0.5);
  if (here) { key(bind(g, 'forward'), false); const off = face(g, P.pos.x - Math.sin(it.facing ?? P.yaw), P.pos.y + 1.5, P.pos.z - Math.cos(it.facing ?? P.yaw), dt, 8); if (off < 0.2 && bot.bt > pressed + 0.9) { const f = g.focus(); if (f === a.id) { pressed = bot.bt; tap(bind(g, 'interact')); } else if (bot.bt > pressed + 4) { pressed = bot.bt; say(`Something else is in reach (${f}): shifting a little`); swing = bot.bt + 0.2; side = bind(g, 'left'); key(side, true); } } return null; }
  let p: readonly [number, number] | null = null; for (const r of [0.42, 0.38, 0.34, 0.3]) { p = L.ways.nextStep(def, solids, me, to, r); if (p) break; } if (p) lost = bot.bt; else p = [...def.pads].map((k: any) => k.at as [number, number]).sort((m, n) => Math.hypot(m[0] - me[0], m[1] - me[1]) - Math.hypot(n[0] - me[0], n[1] - me[1]))[0];   // up on something, or in a corner: back to known floor
  if (!p || bot.bt - lost > 8) return `There is no way to "${it.label}" from here. The nearest door out is ${def.doors.find((q: any) => !q.open || q.open(g.s))?.label ?? 'behind you'}.`;
  if (wait(me, p as [number, number], up)) { key(bind(g, 'forward'), false); still.at = bot.bt; return null; }
  const q = L.stage.point(p[0], p[1]), off = face(g, q.x, P.pos.y + 1.62, q.z, dt, 7); P.pitch += (0 - P.pitch) * Math.min(1, dt * 4); key(bind(g, 'forward'), off < 0.6);
  if (bot.bt - still.at > 1.2) { if (Math.hypot(me[0] - still.x, me[1] - still.z) < 0.3) { if (++still.n > 12) { still.n = 0; return `Stuck on the way to "${it.label}". You have the controls.`; } swing = bot.bt + 0.3; side = bind(g, still.n % 2 ? 'left' : 'right'); key(side, true); } else still.n = 0; still = { x: me[0], z: me[1], at: bot.bt, n: still.n }; } return null;
}
/** A panel below. The real buttons, never one that decides something for good. Returns why it stopped, or null. */
export function worksMenu(g: any): string | null {
  const wraps = document.querySelectorAll('.modal-wrap'), m = wraps[wraps.length - 1]?.querySelector('.modal') as HTMLElement | undefined; if (!m) return null;
  if (m.querySelector('[data-pick],[data-sure]')) { const t = m.querySelector('h2')?.textContent ?? 'This'; if (!click(m, '[data-close]')) g.closeModal(); const a = goal(g); return 'stop' in a ? a.stop : `"${t}" is yours to answer. Auto play stops here.`; }
  const talk = [...m.querySelectorAll('[data-story]')].find(b => b.classList.contains('primary')) as HTMLElement | undefined; if (talk) { say((talk.textContent ?? '').replace('◆', '').trim().slice(0, 60)); talk.click(); return null; }
  if (click(m, '[data-go]')) return null; if (!click(m, '[data-close]')) g.closeModal(); return null;
}
