// Auto play: press "]" to let the game play itself while you watch; "]" again to take over.
// It plays through the game's own controls: movement keys from your Settings, the camera, Use, fire, reload, and
// the real buttons in the real menus. It follows the quest chain to the ending (the wards settled, the debt
// cleared), keeps itself fed, watered, rested and supplied, and learns from what goes wrong: defeats raise its
// preparation, spots where it got stuck are avoided, and stalled quests make it try other conversation choices.
// That memory is kept in this browser between sessions.
import * as B from '../../src/sim/balance';
import { RESIST, DEFS } from '../../src/render/enemies';
const W: any = window;

// ---------------- memory (kept between sessions) ----------------
interface Memory { v: 1; sessions: number; defeats: Record<string, number>; short?: Record<string, number>; stuck: Record<string, number[]>; stalls: Record<string, number>; lessons: string[]; debtLost: number; endings: number }
const MEM_KEY = 'wards-autoplay-memory';
function loadMem(): Memory { try { const m = JSON.parse(localStorage.getItem(MEM_KEY) ?? ''); if (m && m.v === 1) return m; } catch { } return { v: 1, sessions: 0, defeats: {}, stuck: {}, stalls: {}, lessons: [], debtLost: 0, endings: 0 }; }
let mem = loadMem();
const saveMem = () => { try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch { } };
function learn(text: string) { mem.lessons.push(text); if (mem.lessons.length > 40) mem.lessons.shift(); saveMem(); say('Learned: ' + text); }

// ---------------- areas and walk grids ----------------
interface Area { id: string; X0: number; Z0: number; GW: number; GH: number; cells?: Uint8Array; at?: number; g?: Float32Array; st?: Uint32Array; shut?: Uint32Array; from?: Int32Array; stamp: number; temp: Map<number, number> }
const CS = 0.25, R = 0.30;   // quarter-metre cells; clearance just under the player's 0.35 m (the bathroom door is 0.93 m)
const mk = (id: string, x0: number, x1: number, z0: number, z1: number): Area => ({ id, X0: x0, Z0: z0, GW: Math.round((x1 - x0) / CS), GH: Math.round((z1 - z0) / CS), stamp: 0, temp: new Map() });
const AREAS: Area[] = [mk('vale', -72, 100, -36, 140), mk('mill', -40, 40, -385, -285), mk('chapel', 120, 200, -385, -285)];
const areaAt = (x: number, z: number) => AREAS.find(a => x >= a.X0 && x < a.X0 + a.GW * CS && z >= a.Z0 && z < a.Z0 + a.GH * CS) ?? null;
function buildGrid(g: any, a: Area, useMem = true) {
  const c = new Uint8Array(a.GW * a.GH);
  for (const b of g.world.colliders) {
    if (b.h <= 0.62) continue;                                              // steps and low ledges are walked over
    const x0 = Math.max(0, Math.ceil((b.minX - R - a.X0) / CS - 0.5)), x1 = Math.min(a.GW - 1, Math.floor((b.maxX + R - a.X0) / CS - 0.5));
    const z0 = Math.max(0, Math.ceil((b.minZ - R - a.Z0) / CS - 0.5)), z1 = Math.min(a.GH - 1, Math.floor((b.maxZ + R - a.Z0) / CS - 0.5));
    if (x1 < x0 || z1 < z0) continue;                                       // outside (a negative fill end would wrap)
    for (let z = z0; z <= z1; z++) c.fill(1, z * a.GW + x0, z * a.GW + x1 + 1);
  }
  if (useMem && a.id === 'vale') {                                          // spots learned the hard way (three times over)
    const n = new Map<number, number>(); for (const i of mem.stuck.vale ?? []) n.set(i, (n.get(i) ?? 0) + 1);
    for (const [i, k] of n) if (k >= 3 && i >= 0 && i < c.length) c[i] = 1;
  }
  a.cells = c; a.at = performance.now();
}
const cellOf = (a: Area, x: number, z: number): [number, number] => [Math.floor((x - a.X0) / CS), Math.floor((z - a.Z0) / CS)];
function free(a: Area, cx: number, cz: number) {
  if (cx < 0 || cz < 0 || cx >= a.GW || cz >= a.GH || a.cells![cz * a.GW + cx]) return false;
  if (a.temp.size) { const k = cz * a.GW + cx, e = a.temp.get(k); if (e !== undefined) { if (e > bt) return false; a.temp.delete(k); } }
  return true;
}
function nearestFree(a: Area, cx: number, cz: number): [number, number] | null {
  if (free(a, cx, cz)) return [cx, cz];
  for (let r = 1; r < 28; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && free(a, cx + dx, cz + dz)) return [cx + dx, cz + dz];
  return null;
}
function findPath(a: Area, sx: number, sz: number, tx: number, tz: number): { x: number; z: number }[] | null {
  const N = a.GW * a.GH;
  if (!a.g) { a.g = new Float32Array(N); a.st = new Uint32Array(N); a.shut = new Uint32Array(N); a.from = new Int32Array(N); }
  const s0 = nearestFree(a, ...cellOf(a, sx, sz)), t0 = nearestFree(a, ...cellOf(a, tx, tz)); if (!s0 || !t0) return null;
  const st = ++a.stamp, G = a.g!, ST = a.st!, SH = a.shut!, FR = a.from!, GW = a.GW;
  const S = s0[1] * GW + s0[0], T = t0[1] * GW + t0[0];
  const heap: number[] = [], hf: number[] = [];
  const push = (n: number, f: number) => { heap.push(n); hf.push(f); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [hf[p], hf[i]] = [hf[i], hf[p]]; i = p; } };
  const pop = () => { const n = heap[0], ln = heap.pop()!, lf = hf.pop()!; if (heap.length) { heap[0] = ln; hf[0] = lf; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && hf[l] < hf[m]) m = l; if (r < heap.length && hf[r] < hf[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [hf[m], hf[i]] = [hf[i], hf[m]]; i = m; } } return n; };
  const h = (n: number) => { const dx = Math.abs((n % GW) - t0[0]), dz = Math.abs(((n / GW) | 0) - t0[1]); return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)) * 1.2; };
  ST[S] = st; G[S] = 0; FR[S] = -1; push(S, h(S));
  let found = false;
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.length) {
    const n = pop(); if (n === T) { found = true; break; }
    if (SH[n] === st) continue; SH[n] = st;                                  // a stale duplicate in the heap
    const cx = n % GW, cz = (n / GW) | 0, gn = G[n];
    for (const [dx, dz, c] of D) {
      const nx = cx + dx, nz = cz + dz; if (!free(a, nx, nz)) continue;
      if (dx && dz && (!free(a, cx + dx, cz) || !free(a, cx, cz + dz))) continue;   // no squeezing past corners
      const m = nz * GW + nx, ng = gn + c;
      if (ST[m] === st && G[m] <= ng) continue;
      ST[m] = st; G[m] = ng; FR[m] = n; push(m, ng + h(m));
    }
  }
  if (!found) return null;
  const cells: number[] = []; for (let n = T; n !== -1; n = FR[n]) cells.push(n); cells.reverse();
  const sight = (p: number, q: number) => { let x0 = p % GW, z0 = (p / GW) | 0; const x1 = q % GW, z1 = (q / GW) | 0, dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0), sx = x0 < x1 ? 1 : -1, sz = z0 < z1 ? 1 : -1; let err = dx - dz; for (;;) { if (!free(a, x0, z0)) return false; if (x0 === x1 && z0 === z1) return true; const e2 = 2 * err; if (e2 > -dz) { err -= dz; x0 += sx; } if (e2 < dx) { err += dx; z0 += sz; } } };
  const out = [cells[0]]; let i = 0;
  while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !sight(cells[i], cells[j])) j--; out.push(cells[j]); i = j; }
  return out.slice(1).map(n => ({ x: a.X0 + ((n % GW) + 0.5) * CS, z: a.Z0 + (((n / GW) | 0) + 0.5) * CS }));
}

// ---------------- input, the way a player gives it ----------------
const held = new Set<string>();
const key = (code: string, down: boolean) => { if (down === held.has(code)) return; if (down) held.add(code); else held.delete(code); dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })); };
const tap = (code: string) => { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })), 60); };
const releaseAll = () => { for (const c of [...held]) key(c, false); };
const bind = (g: any, a: string) => g.cfg().bindings[a];

// ---------------- the overlay ----------------
let box: HTMLDivElement | null = null; const lines: string[] = [];
function ui(on: boolean, goal = '') {
  if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:40;pointer-events:none;font:600 13px/1.45 "Alegreya Sans",system-ui,sans-serif;color:#f3e6c4;background:rgba(20,16,12,.8);border:1px solid rgba(232,190,110,.55);border-radius:6px;padding:7px 14px;min-width:340px;max-width:560px;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.4)'; document.body.appendChild(box); }
  box.style.display = on ? 'block' : 'none';
  if (on) { const L = mem.lessons.length; box.innerHTML = `<div style="color:#e8be6e;letter-spacing:.12em">▶ AUTO PLAY</div><div>${goal}</div><div style="font-weight:400;opacity:.8;font-size:12px">${lines.slice(-3).join('<br>')}</div><div style="font-weight:400;opacity:.55;font-size:11px">${L ? `lessons learned: ${L} · ` : ''}press ] to take over</div>`; }
}
const say = (t: string) => { if (lines[lines.length - 1] === t) return; lines.push(t); if (lines.length > 120) lines.shift(); };

// ---------------- state ----------------
interface Task { label: string; x: number; z: number; near: number; use?: boolean; faceX?: number; faceZ?: number; menu?: (m: HTMLElement, step: number) => boolean | 'done'; after?: () => void; cd?: string; cdFor?: number; hold?: () => boolean; fightR?: number }
let on = false, bt = 0, task: Task | null = null, pending: Task | null = null, pendingUntil = 0, path: { x: number; z: number }[] = [], pathFor = '', lastPos = { x: 0, z: 0, t: 0 }, stuck = 0;
let lastFoe: any = null, reloadAt = 0, usedAt = 0, menuAt = 0, menuStep = 0, menuSeen = false, cooldown: Record<string, number> = {}, fireT = 0, nextThink = 0, wanderTo: { x: number; z: number; label: string } | null = null;
const unreachable = new WeakSet<object>(); let clearT: { e: any; t: number } = { e: null, t: 0 }; let fleeing = false, meleeAt = 0, backing = false, dodgeAt = 0, breathUntil = 0, strafing = false, packTries = 0, retreating = '', packUse = '', escSide = '', escMid = 0, escEnd = 0, fellHere = false, talkClicks = 0, hits = 0, slotIdx = 0, wardAt = 0, healAt = 0, lastCollapses = -1, stageSeen: Record<string, number> = {}, lastArea = '';
const VALE_SITES = ['mill_road', 'raider_camp', 'whisper_stones'];
const ready = (k: string) => !cooldown[k] || cooldown[k] < bt;

// ---------------- the world, read through the game's own data ----------------
const rounds = (s: any) => s.ammo.mag + s.ammo.reserve + 6 * ((s.inventory.ammo ?? 0) + (s.inventory.silverammo ?? 0));
const canReload = (s: any) => s.ammo.reserve > 0 || (s.inventory.ammo ?? 0) > 0 || (s.inventory.silverammo ?? 0) > 0;
const itPos = (g: any, id: string) => { const it = g.world.interactables.find((i: any) => i.id === id && !i.hidden); return it ? { x: it.pos.x, z: it.pos.z, r: it.radius } : null; };
const folkById = (g: any, id: string) => g.folk.find((f: any) => f.def.id === id);
const night = (h: number) => h >= 20 || h < 4;
/** Can a shot get from the player to there? Sampled against the tall colliders (walls, pillars, not crates). */
let wallCache: { a: Area; at: number; boxes: any[] } | null = null;
function los(x0: number, z0: number, x1: number, z1: number) {
  const a = areaAt(x0, z0); if (!a) return true;
  if (!wallCache || wallCache.a !== a || wallCache.at !== a.at) wallCache = { a, at: a.at ?? 0, boxes: W.__game.world.colliders.filter((b: any) => b.h > 1.4 && b.maxX >= a.X0 && b.minX <= a.X0 + a.GW * CS && b.maxZ >= a.Z0 && b.minZ <= a.Z0 + a.GH * CS) };
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2);
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (wallCache.boxes.some((b: any) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)) return false; }
  return true;
}
/** Who to shoot first: whatever is about to hit us, then the boss, then the nearest. */
function threat(e: any, p: any) { const d = e.pos.distanceTo(p); return (['windup', 'strike'].includes(e.state) && d < 12 ? 300 : 0) + (e.external ? 100 : 0) + (e.state === 'chase' && d < 10 ? 50 : 0) - d; }
function enemiesNear(g: any, r: number) {
  const p = g.player.pos;
  return g.enemies.list.filter((e: any) => e.alive && e.pos.distanceTo(p) < r && (e.external || los(p.x, p.z, e.pos.x, e.pos.z)) && (['chase', 'windup', 'strike', 'recover', 'hit'].includes(e.state) || (!retreating && (e.external || e.pos.distanceTo(p) < 9)))).sort((a: any, b: any) => threat(b, p) - threat(a, p));
}
const click = (m: HTMLElement, sel: string) => {
  const b = [...m.querySelectorAll(sel)].find((e: any) => !e.disabled) as HTMLElement | undefined; if (!b) return false;
  const title = (m.querySelector('h2')?.textContent ?? '').trim().slice(0, 40), what = (b.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 48);
  say(`${title || 'Menu'} → ${what}`); b.click(); return true;
};
/** What the game itself says the quest wants: [quest id, stage index, stage text, where]. Main quests first. */
function objectives(g: any) {
  const S = g.S, s = g.s, out: { id: string; kind: string; stage: number; text: string; where: string | null }[] = [];
  for (const q of S.QUESTS) {
    const p = s.quests[q.id]; if (!p || p.state !== 'active') continue;
    const st = q.stages[p.stage]; if (!st) continue;
    const text = typeof st.text === 'function' ? st.text(s) : st.text, where = typeof st.where === 'function' ? st.where(s) : (st.where ?? null);
    out.push({ id: q.id, kind: q.kind, stage: p.stage, text, where });
  }
  const rank = (o: { id: string; kind: string }) => o.id.startsWith('mq') ? 0 : o.kind === 'main' ? 2 : 1;
  return out.sort((a, b) => rank(a) - rank(b));
}
/** Where a quest's "where" is on the map (as the game's compass resolves it): a person, a place or a thing to use. */
function resolve(g: any, w: string): { x: number; z: number; npc?: string; use?: string } | null {
  if (w.startsWith('npc:')) { const f = folkById(g, w.slice(4)); return f && f.present ? { x: f.pos.x, z: f.pos.z, npc: f.def.id } : null; }
  const it = itPos(g, w); if (it) return { x: it.x, z: it.z, use: w };
  const p = g.world.places[w]; return p ? { x: p.x, z: p.z } : null;
}

// ---------------- what to do next ----------------
function useTask(g: any, label: string, id: string, menu?: Task['menu'], after?: () => void, cd = id, cdFor = 12): Task | null {
  const p = itPos(g, id); if (!p) return null;
  return { label, x: p.x, z: p.z, near: Math.max(0.5, p.r * 0.7), use: true, menu, after, cd, cdFor };
}
function talkSpot(g: any, f: any): { x: number; z: number } | null {
  const a = areaAt(f.pos.x, f.pos.z); if (!a) return null; if (!a.cells) buildGrid(g, a);
  const its = g.world.interactables.filter((i: any) => !i.hidden && Math.hypot(i.pos.x - f.pos.x, i.pos.z - f.pos.z) < 6);
  let best: { x: number; z: number } | null = null, bd = Infinity;
  for (const r of [1.3, 1.7, 2.1]) for (let k = 0; k < 12; k++) {
    const an = k / 12 * Math.PI * 2, x = f.pos.x + Math.cos(an) * r, z = f.pos.z + Math.sin(an) * r;
    const [cx, cz] = cellOf(a, x, z); if (!free(a, cx, cz)) continue;
    if (its.some((i: any) => Math.hypot(i.pos.x - x, i.pos.z - z) <= i.radius + 0.4)) continue;   // Use would pick the object, not the person
    const d = Math.hypot(x - g.player.pos.x, z - g.player.pos.z); if (d < bd) { bd = d; best = { x, z }; }
  }
  return best;
}
/** Talk to someone and raise a particular subject (a quest offer or a stage's conversation), by its key. */
function talkTask(g: any, f: any, keys: string[], why: string): Task | null {
  const spot = talkSpot(g, f); if (!spot) { cooldown['talk:' + f.def.id] = bt + 30; return null; }
  return { label: why, x: spot.x, z: spot.z, near: 0.45, use: true, faceX: f.pos.x, faceZ: f.pos.z, cd: 'talk:' + f.def.id, cdFor: 25,
    menu: (m, step) => {
      if (step < 8) {
        for (const k of keys) if (click(m, `[data-story="${k}"]`)) return true;
        if (click(m, '[data-opt]') || click(m, '[data-next]') || click(m, '[data-ok]')) return true;
      }
      return 'done';
    } };
}
/** Pick among talk choices: the stage's own subject first; for the ward-stones, the Tower (debt relief) unless
 *  stalls taught otherwise. */
function chooseKeys(g: any, npc: string, questId: string | null): string[] {
  const all: { key: string; label: string }[] = g.S.talkChoices(g.s, npc);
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
function stoneFate(): 'tower' | 'chapel' { const n = Object.entries(mem.stalls).filter(([k]) => /^mq[13]:4$/.test(k)).reduce((a, [, v]) => a + v, 0); return n % 2 ? 'chapel' : 'tower'; }
/** Preparation before a dungeon, a boss or the gate: grows with every defeat there. */
function prepFor(where: string) {
  const d = Math.min(3, mem.defeats[where] ?? 0);
  const boss = where === 'mill' || where === 'chapel' || where === 'gate';
  const short = Math.min(4, mem.short?.[where] ?? 0);           // trips cut short for want of rounds
  return { bread: 2 + (d >> 1), bandage: 2 + (d >> 1), rounds: Math.min(boss ? 90 : 48, (boss ? 48 : 24) + 6 * d + 12 * short), hp: Math.min(95, 85 + 3 * d), draught: boss ? Math.min(4, 3 + (d >> 1)) : 0,   // what more coin can buy, within what a week's wages pay for
    manadraught: boss ? 1 + (d >= 2 ? 1 : 0) : 0 };
}
function shopping(s: any, want: { bread: number; bandage: number; rounds: number } | null): string[] {
  const out: string[] = [];
  if (s.wounds.length && (s.inventory.bandage ?? 0) <= 0) out.push('bandage');
  if (want) {   // rounds first (the fight is won with them), then one bandage and a loaf, then the rest
    let r = rounds(s); const ammo = () => { if (r < want.rounds) { out.push('ammo'); r += 6; return true; } return false; };
    for (let i = 0; i < 6 && ammo(); i++);
    if ((s.inventory.bandage ?? 0) < 1) out.push('bandage'); if ((s.inventory.bread ?? 0) < 1) out.push('bread');
    while (ammo());
    for (let i = Math.max(1, s.inventory.bandage ?? 0); i < want.bandage; i++) out.push('bandage'); for (let i = Math.max(1, s.inventory.bread ?? 0); i < want.bread; i++) out.push('bread');
  }
  else { if ((s.inventory.bread ?? 0) === 0 && s.needs.calories < 1800) out.push('bread', 'bread'); if (rounds(s) < 12) out.push('ammo', 'ammo'); }
  return out.slice(0, 16);
}
/** Coin set aside for this week's instalment: never spent on anything else. */
function reserveOf(s: any) { return s.debt > 0 ? Math.min(s.debt, Math.max(0, B.INSTALMENT - s.paidThisCycle)) : 0; }
function ledgerTask(g: any): Task | null {
  return useTask(g, `Working a ledger shift for Brannic (${g.s.crowns} crowns in hand)`, 'ledger_desk', (m) => {
    if (m.querySelector('[data-shift]')) return click(m, '[data-shift]') || 'done';
    const post = m.querySelector('[data-post]') as HTMLElement | null, sh = g.s.shift;
    if (post && sh) { const e = sh.entries[sh.index], dr = m.querySelector('#dr') as HTMLSelectElement, cr = m.querySelector('#cr') as HTMLSelectElement; if (e && dr && cr) { dr.value = e.debit; cr.value = e.credit; } post.click(); return true; }
    if (m.querySelector('[data-done]')) { click(m, '[data-done]'); return 'done'; }
    return 'done';
  }, undefined, 'desk', 120);
}
function payTask(g: any, all: boolean): Task | null {
  const s = g.s;
  return useTask(g, all ? `Paying off the debt (${s.debt} left)` : `Paying this week's instalment (${Math.max(0, B.INSTALMENT - s.paidThisCycle)} due)`, 'clerk', (m, step) => {
    if (step > 0) return 'done';
    const bs = [...m.querySelectorAll('[data-pay]')] as HTMLElement[];
    const b = all ? bs[bs.length - 1] : bs[0]; if (!b || (b as any).disabled) return 'done';
    say(`Paid ${b.dataset.pay} crowns toward the debt`); b.click(); return true;
  }, undefined, 'clerk', 30);
}
function shopTask(g: any, want: string[], why: string, budget = Infinity): Task | null {
  const s = g.s, list: string[] = []; let spend = 0;
  for (const k of want) { const pr = g.GS.priceOf(s, k); if (spend + pr > Math.min(budget, s.crowns)) break; spend += pr; list.push(k); }
  if (!list.length) return null;
  return useTask(g, why, 'market', (m, step) => { if (step < list.length) { if (!click(m, `[data-buy="${list[step]}"]`)) say(`Could not afford ${list[step]}`); return true; } return 'done'; }, undefined, 'market', 40);
}

function decide(g: any): Task | null {
  const s = g.s, G = g.GS, n = s.needs, h = G.hour(s), day = G.day(s), area = areaAt(g.player.pos.x, g.player.pos.z)?.id ?? 'vale';
  const dungeon = g.world.dungeon as string | null;
  // a wound dressed from the pack, wherever we are (the medical kit at home is the same bandage)
  const farHome = Math.hypot(g.player.pos.x - g.world.places.home.x, g.player.pos.z - g.world.places.home.z) > 25;
  if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && (farHome || dungeon) && ready('packBandage') && !enemiesNear(g, 18).length) { cooldown.packBandage = bt + 6; packUse = 'bandage'; packTries = 0; g.openPack(); say(`Dressing a wound from the pack (${s.wounds.length} open)`); return null; }
  // ---- inside a dungeon: its own plan ----
  if (dungeon === 'mill' || dungeon === 'chapel') return dungeonPlan(g, dungeon);
  // ---- the gate fight is on: nothing else matters until it holds ----
  if (g.S.questActive(s, 'mq4') && g.S.flag(s, 'gateStarted') && !g.S.flag(s, 'gateHeld')) {
    if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('packBandage') && !enemiesNear(g, 18).length) { cooldown.packBandage = bt + 6; packUse = 'bandage'; packTries = 0; g.openPack(); return null; }
    const gp = g.world.places.gate; return { label: `◆ Hold the South Gate (wave ${Math.max(1, g.S.flag(s, 'gateWave'))} of 3)`, x: gp.x, z: gp.z + 4, near: 3, hold: () => !g.S.flag(g.s, 'gateHeld'), fightR: 45 };
  }
  // ---- stay alive: water and food before anything (with none, health drains away) ----
  if (s.needs.hydration < 500 && ready('drink')) { const p = g.player.pos, home = Math.hypot(p.x + 28.5, p.z + 13), well = Math.hypot(p.x, p.z - 1.6); return useTask(g, 'Parched: drinking', home < well ? 'cistern' : 'well', undefined, undefined, 'drink', 6); }
  if (s.needs.calories < 400) { if ((s.inventory.bread ?? 0) > 0) { if (ready('eat') && !g.player.action) { tap(bind(g, 'quickEat')); cooldown.eat = bt + 4; say('Starving: eating'); } return null; } if (s.crowns >= 4 && ready('market')) { const t = shopTask(g, ['bread', 'bread', 'bread'], 'Starving: buying bread'); if (t) return t; } }
  if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('medical')) return useTask(g, `Wounded (${s.wounds.length}): dressing wounds at home`, 'medical', undefined, undefined, 'medical', 3);
  const objs = objectives(g), main = objs.find(o => o.id.startsWith('mq'));
  const nightStage = !!main && /20:00|after dark|tonight|Hold the South Gate/i.test(main.text);
  const big = main && /Old Mill|mill|Patriarch|Sunken Chapel|Wraith|sluice|South Gate|gate/i.test(main.text + (main.where ?? '')) ? (/[Cc]hapel|Wraith|sluice/.test(main.text) ? 'chapel' : /[Gg]ate/.test(main.text) ? 'gate' : 'mill') : null;
  const want = big ? prepFor(big) : null;
  const buy = shopping(s, want);
  const owedNow = Math.max(0, B.INSTALMENT - s.paidThisCycle), reserve = s.debt > 0 && !s.story.wardsDone ? Math.min(owedNow, s.debt) : 0, spare = Math.max(0, s.crowns - reserve);
  if (s.wounds.length && (s.inventory.bandage ?? 0) <= 0 && ready('market')) { const t = shopTask(g, Array(Math.min(6, s.wounds.length + 1)).fill('bandage'), 'Wounded and out of bandages: shopping'); if (t) return t; }
  const hurt = s.hp < 45 && s.hp < g.GS.maxHp(s) - 5;
  if (hurt && ready('bed') && !(nightStage && night(h))) return useTask(g, 'Hurt: resting at home to heal', 'bed', undefined, undefined, 'bed', 25);
  // ---- the body ----
  if ((n.bladder > 270 || n.bowel > 200) && ready('privy')) return useTask(g, 'Needs the privy', 'privy');
  if (n.hydration < 1300 && ready('drink')) { const p = g.player.pos, home = Math.hypot(p.x + 28.5, p.z + 13), well = Math.hypot(p.x, p.z - 1.6); return useTask(g, 'Thirsty: ' + (home < well ? 'drinking from the cistern' : 'drinking at the well'), home < well ? 'cistern' : 'well', undefined, undefined, 'drink'); }
  if (n.calories < 1400 && (s.inventory.bread ?? 0) > 0 && !g.player.action && ready('eat')) { tap(bind(g, 'quickEat')); cooldown.eat = bt + 4; say('Ate a loaf from the pack'); return null; }
  if (!(nightStage && (night(h) || h >= 18) && n.fatigue < 90) && (h >= 22 || h < 5 || n.fatigue > 75) && ready('bed')) return useTask(g, h >= 22 || h < 5 ? 'Late: going to bed' : 'Exhausted: going to bed', 'bed', undefined, undefined, 'bed', 25);
  if (n.hygiene < 30 && ready('shower')) return useTask(g, 'Grubby: taking a shower', 'shower');
  // ---- the debt: every instalment on time; once the wards are settled, all of it ----
  const payAll = s.story.wardsDone && s.debt > 0 && s.crowns >= Math.min(s.debt, 20);
  const dueSoon = day >= s.nextDueDay - 1 - (mem.debtLost ? 1 : 0);
  if (s.debt > 0 && ready('clerk') && (payAll || (owedNow > 0 && s.crowns >= Math.min(owedNow, 10) && (dueSoon || s.crowns >= owedNow + 25 || (main?.id === 'mq0' && /instalment/.test(main.text))))))
    return payTask(g, payAll);
  // ---- supplies (more before the big fights) ----
  if (buy.length && spare >= 4 && ready('market')) { const t = shopTask(g, buy, big ? `Getting ready for the ${big === 'gate' ? 'South Gate' : big === 'mill' ? 'Old Mill' : 'Sunken Chapel'}: shopping` : 'Restocking at the market', spare); if (t) return t; }
  // ---- steady pay: a ledger shift for Brannic when coin is short (a clerk who knows double entry) ----
  if (g.GS.canStartShift(s).ok && s.crowns < reserve + 90 + (want ? 60 : 0) && ready('desk') && !(nightStage && night(h))) return ledgerTask(g);
  // ---- the quest chain ----
  for (const o of objs) { const t = questTask(g, o, want, big, h); if (t) return t; }
  // ---- coin: notices from the board ----
  const c = s.active;
  if (c && G.contractReady(s) && (c.kind !== 'recovery' || s.carryingCrate)) return useTask(g, `Notice done: collecting ${G.contractPay(s, c)} crowns`, 'board', () => 'done');
  if (c && c.kind === 'recovery' && s.carryingCrate) return useTask(g, 'Carrying the goods back to the board', 'board', () => 'done');
  if (c && s.hp >= 45 && h >= 6 && h < 19) {
    if (c.kind === 'sweep') { const p = g.world.sites[c.site]; if (p && VALE_SITES.includes(c.site)) return { label: `Notice: ${c.title} (${c.progress}/${c.count})`, x: p.x, z: p.z, near: 6, hold: () => !G.contractReady(g.s) }; }
    else if (VALE_SITES.includes(c.site)) return useTask(g, `Notice: ${c.title}`, 'cairn_' + c.site);
  }
  if (!c && h >= 7 && h < 18 && s.hp >= 60 && ready('board')) return useTask(g, 'Looking for work at the contract board', 'board', (m, step) => {
    if (step === 0) { const pick = (g.s.board as any[]).find(x => VALE_SITES.includes(x.site)); if (pick && click(m, `[data-take="${pick.id}"]`)) { say(`Took the notice: ${pick.title}`); return true; } cooldown.board = bt + 120; say('Nothing on the board for the Vale'); }
    return 'done';
  }, undefined, 'board', 20);
  // ---- anyone with something to say ----
  if (h >= 7 && h < 20) for (const f of g.folk) if (f.present && areaAt(f.pos.x, f.pos.z)?.id === 'vale' && ready('talk:' + f.def.id) && g.S.hasBusiness(s, f.def.id)) { const t = talkTask(g, f, chooseKeys(g, f.def.id, null), `${f.def.name} has something to say`); if (t) return t; }
  // ---- otherwise patrol the Vale by day, stroll in town ----
  if ((h >= 18 || h < 7) && wanderTo && wanderTo.z > 32) wanderTo = null;     // the Vale after dark is for the Watch
  if (h >= 7 && h < 18 && s.hp >= 60 && rounds(s) >= 8) { if (!wanderTo || Math.hypot(wanderTo.x - g.player.pos.x, wanderTo.z - g.player.pos.z) < 7) { const k = VALE_SITES[Math.floor(Math.random() * 3)], p = g.world.sites[k]; wanderTo = { x: p.x, z: p.z, label: 'Patrolling the Vale: ' + k.replace('_', ' ') }; } }
  else if (!wanderTo || Math.hypot(wanderTo.x - g.player.pos.x, wanderTo.z - g.player.pos.z) < 3) { const ks = ['well', 'board', 'tavern', 'smithy', 'chapel', 'gate', 'home'], k = ks[Math.floor(Math.random() * ks.length)], p = g.world.places[k]; wanderTo = { x: p.x, z: p.z, label: 'Strolling to the ' + k }; }
  void area;
  return { label: wanderTo.label, x: wanderTo.x, z: wanderTo.z, near: 2.5 };
}

/** One quest stage, turned into something to do. */
function questTask(g: any, o: { id: string; kind: string; stage: number; text: string; where: string | null }, want: ReturnType<typeof prepFor> | null, big: string | null, h: number): Task | null {
  const s = g.s, key = `${o.id}:${o.stage}`;
  // a stage the bot keeps failing to move: count it (it then tries other choices), and give it a rest
  stageSeen[key] = stageSeen[key] ?? s.minutes;
  if (s.minutes - stageSeen[key] > 2 * 1440 && !cooldown['stall:' + key]) { mem.stalls[key] = (mem.stalls[key] ?? 0) + 1; cooldown['stall:' + key] = bt + 600; learn(`"${o.text.slice(0, 60)}" stalled: trying something different`); }
  const label = (o.kind === 'main' ? '◆ ' : '◇ ') + o.text;
  if (o.kind === 'main' && !o.id.startsWith('mq')) return null;
  if (!o.id.startsWith('mq') && (/at night|after dark|after 20:00/i.test(o.text) || h >= 18 || h < 6 || s.hp < 60 || (mem.stalls[key] ?? 0) >= 2)) return null;
  // the very first stage: eat and drink at home (bread counts as eating)
  if (o.id === 'mq0' && o.stage === 0) {
    if (!g.GS.tally(s, 'ate')) { if ((s.inventory.bread ?? 0) > 0) { if (ready('eat')) { tap(bind(g, 'quickEat')); cooldown.eat = bt + 4; say('Ate a loaf (first quest)'); } return null; } return shopTask(g, ['bread', 'bread'], label + ': buying bread'); }
    return useTask(g, label, 'cistern', undefined, undefined, 'drink', 8);
  }
  if (o.id === 'mq0' && /Earn some coin/.test(o.text)) return null;           // the notices below do it
  if (o.id === 'mq0' && /instalment/.test(o.text)) return s.crowns >= 10 && ready('clerk') ? payTask(g, false) : null;
  // conversations this stage wants
  const where = o.where; if (!where) return null;
  const r = resolve(g, where);
  // the gate wants us after dark: from late afternoon, get ready and wait by it rather than wander the Vale
  if (o.id === 'mq4' && /After 20:00/.test(o.text) && !night(h) && h >= 16) { const gp = g.world.places.gate; return prepTask(g, want, label + ' (waiting for 20:00)', { x: gp.x + 1.5, z: gp.z - 5 }); }
  const has = (f: any) => f.present && ready('talk:' + f.def.id) && g.S.talkChoices(s, f.def.id).some((c: any) => c.key.startsWith(`stage:${o.id}:${o.stage}:`) || c.key === 'offer:' + o.id);
  // who gets a ward-stone: the Tower (debt relief; both there and Aldric voids the debt) unless stalls taught otherwise
  const stone = /Decide who gets the/.test(o.text), towerFirst = stoneFate() === 'tower';
  const order = stone ? (towerFirst ? ['tolan', 'maren'] : ['maren', 'tolan']) : null;
  const anyTalk = order ? order.map(id => folkById(g, id)).find((f: any) => f && has(f)) : g.folk.find(has);
  if (stone && !anyTalk) { const f = folkById(g, order![0]); if (f && f.present && areaAt(f.pos.x, f.pos.z)) return { label: label + ' (finding ' + f.def.name + ')', x: f.pos.x, z: f.pos.z, near: 2.5 }; }
  if (anyTalk) {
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
  if (areaAt(r.x, r.z)?.id !== 'vale') return null;                           // beyond Millbrook and the Vale: not on the ending's road
  // the big fights: ready first
  if (big && want && /mill_door|chapel_door|gate/.test(where)) {
    const p = prepTask(g, want, label); if (!p || !p.label.endsWith('ready')) return p;
    if (where !== 'gate' && h >= 17) return { label: label + ' (going in by daylight tomorrow)', x: g.world.places.home.x, z: g.world.places.home.z, near: 3 };
  }
  if (where === 'gate') return { label, x: r.x, z: r.z + 4, near: 3, hold: () => !g.S.flag(g.s, 'gateHeld'), fightR: 40 };
  if (o.id === 'well' && /After dark/.test(o.text) && !night(h)) return null;
  if (r.use) return useTask(g, label, r.use, undefined, undefined, 'q:' + r.use, 20);
  return { label, x: r.x, z: r.z, near: 3 };
}
/** Top up for a fight: health, food, water, rest. Returns a task, or one labelled "ready" when nothing is missing. */
function prepTask(g: any, want: ReturnType<typeof prepFor> | null, label: string, waitAt?: { x: number; z: number }): Task | null {
  const s = g.s, n = s.needs;
  if (want && s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('medical')) return useTask(g, label + ': dressing wounds first', 'medical', undefined, undefined, 'medical', 3);
  if (want && s.hp < Math.min(want.hp, g.GS.maxHp(s) - 3) && ready('bed')) return useTask(g, label + ': resting first', 'bed', undefined, undefined, 'bed', 25);
  if (n.hydration < 2600 && ready('drink')) return useTask(g, label + ': drinking first', 'cistern', undefined, undefined, 'drink', 8);
  if (n.calories < 1800 && (s.inventory.bread ?? 0) > 0 && ready('eat')) { tap(bind(g, 'quickEat')); cooldown.eat = bt + 4; return null; }
  const minimal = (s.inventory.bandage ?? 0) >= 1 && rounds(s) >= (want ? Math.round(want.rounds * 0.75) : 18) && (s.inventory.bread ?? 0) >= 1;
  if (want) { const buy = shopping(s, want); if (buy.length) { const t = ready('market') ? shopTask(g, buy, label + ': shopping first', Math.max(0, s.crowns - reserveOf(s) - 12)) : null; if (t || !minimal) return t; } }   // can't afford the rest: go with what we have
  if (want && ready('maren')) {
    const list: string[] = []; for (let i = s.inventory.draught ?? 0; i < want.draught; i++) list.push('draught'); for (let i = s.inventory.manadraught ?? 0; i < want.manadraught; i++) list.push('manadraught');
    const f = folkById(g, 'maren');
    if (list.length && f?.present && s.crowns - reserveOf(s) - 12 >= 14) { const t = talkTask(g, f, [], label + ': healing draughts from Maren'); if (t) { t.cd = 'maren'; t.cdFor = 60; t.menu = (m) => {
      if (m.querySelector('[data-svc="chapel"]')) return click(m, '[data-svc="chapel"]') || 'done';
      if (g.s.crowns - reserveOf(g.s) >= 14) for (const k of list) if (click(m, `[data-a="${k}"]`)) { list.splice(list.indexOf(k), 1); return true; }
      click(m, '[data-close]'); return 'done';
    }; return t; } }
  }
  return waitAt ? { label: label + ': ready', x: waitAt.x, z: waitAt.z, near: 2.5, hold: () => true } : { label: label + ': ready', x: g.player.pos.x, z: g.player.pos.z, near: 99 };
}

/** Inside the Old Mill or the Sunken Chapel: the levers, valves and waystones in order, the supply crates, the boss. */
function dungeonPlan(g: any, d: 'mill' | 'chapel'): Task | null {
  const s = g.s, S = g.S, w = g.world;
  const looted = (id: string) => s.flags.notesRead.includes('loot:' + id);
  const done = d === 'mill' ? s.flags.millCleared : S.flag(s, 'chapelCleared');
  if (done && (s.needs.hydration < 1200 || s.hp < 50)) retreating = retreating || 'done';
  if (done && !retreating && !looted(d + '_crate_3') && itPos(g, d + '_crate_3')) return useTask(g, 'Claiming the hoard behind the boss', d + '_crate_3', undefined, undefined, 'q:' + d + '_crate_3', 9999);
  if (done && (s.needs.hydration < 1200 || s.hp < 50)) retreating = retreating || 'done';   // weak on the way out: run, don't trade blows
  if (done) return useTask(g, d === 'mill' ? 'The Patriarch is down: climbing out of the mill' : 'The Wraith is at rest: climbing out of the chapel', d + '_exit');
  if ((s.inventory.bread ?? 0) > 0 && s.needs.calories < 1500 && ready('eat')) { tap(bind(g, 'quickEat')); cooldown.eat = bt + 4; }
  if (s.hp < 55 && s.needs.hydration > 600 && s.mana >= (B.SPELLS as any).heal.mana && bt > healAt && !enemiesNear(g, 20).length) { healAt = bt + 3; g.slot('heal'); g.attack(); say('Casting Mend'); }
  // out of means (or beaten here once already): climb out, restock, come back
  const parched = s.needs.hydration < 1300 || (s.needs.calories < 500 && !(s.inventory.bread ?? 0));
  const owed = Math.max(0, B.INSTALMENT - s.paidThisCycle);
  if (owed > 0 && s.debt > 0 && g.GS.day(s) >= s.nextDueDay - 1 && s.crowns + 20 >= owed && !retreating) { retreating = 'debt'; say('The instalment is due today: going up to pay'); }
  if ((rounds(s) === 0 && s.mana < 8) || (s.hp < 40 && !(s.inventory.bandage ?? 0)) || fellHere || parched) retreating = retreating || (parched ? 'parched' : fellHere ? 'fell' : 'spent');
  // before walking out through what is left down here: catch breath (mana comes back fast; Mend turns it into health)
  if (retreating && !done && (s.mana < 60 || s.hp < 60) && s.needs.hydration > 900 && bt < breathUntil && !enemiesNear(g, 22).length) return { label: 'Catching breath before the climb out', x: g.player.pos.x, z: g.player.pos.z, near: 99, hold: () => true };
  if (retreating && !done) return useTask(g, retreating === 'fell' ? 'Beaten down here: climbing out to recover and restock' : retreating === 'parched' ? 'Water and food running out: climbing out' : retreating === 'debt' ? 'Instalment due: climbing out to pay it' : 'Out of supplies: climbing out to restock', d + '_exit', undefined, undefined, 'q:' + d + '_exit', 30);
  const steps = d === 'mill'
    ? [['mill_lever', 'Pull the lever that lifts the flooded gate', () => s.flags.notesRead.includes('gate')], ['mill_waystone', 'Light the mill waystone', () => s.flags.millCheckpoint], ['mill_crate_1', 'Search the crates', () => looted('mill_crate_1')], ['mill_crate_2', 'Search the crates', () => looted('mill_crate_2')]]
    : [['chapel_valve_a', 'Open the first sluice valve', () => S.flag(s, 'valveA')], ['chapel_valve_b', 'Open the second sluice valve', () => S.flag(s, 'valveB')], ['chapel_waystone', 'Light the chapel waystone', () => S.flag(s, 'chapelCheckpoint')], ['chapel_crate_1', 'Search the crates', () => looted('chapel_crate_1')], ['chapel_crate_2', 'Search the crates', () => looted('chapel_crate_2')]];
  for (const [id, why, ok] of steps as [string, string, () => boolean][]) if (!ok() && itPos(g, id)) return useTask(g, why, id, undefined, undefined, 'q:' + id, 9999);
  // clear the halls first, one at a time, so nothing follows us into the boss's room
  if (s.hp >= 60 && (rounds(s) >= 12 || s.mana >= 40)) {
    const P = g.player.pos, left = g.enemies.list.filter((e: any) => e.alive && !e.external && e.tag === d && !unreachable.has(e) && Math.abs(e.pos.z - (d === 'mill' ? w.mill.arena.z : w.chapel.arena.z)) > 8 && e.pos.distanceTo(d === 'mill' ? w.mill.checkpoint : w.chapel.checkpoint) < 16).sort((a: any, b: any) => a.pos.distanceTo(P) - b.pos.distanceTo(P));
    if (left.length) {
      const e = left[0]; if (clearT.e !== e) clearT = { e, t: bt };
      if (bt - clearT.t > 40) { unreachable.add(e); say('That one cannot be reached: leaving it'); }   // behind a wall or across the water
      return { label: `Clearing the halls before the boss (${left.length} left)`, x: e.pos.x, z: e.pos.z, near: 3, hold: () => e.alive && bt - clearT.t < 40 };
    }
  }
  // not enough left for the boss itself: go up, restock, come back (the waystone keeps our place)
  const bossNeed = d === 'chapel' ? 36 : 24;
  if (rounds(s) >= bossNeed && s.hp < 65 && s.needs.hydration > 1400 && !enemiesNear(g, 22).length) {   // patch up by the waystone first
    if (s.mana >= (B.SPELLS as any).heal.mana && bt > healAt) { healAt = bt + 2; g.slot('heal'); g.attack(); say('Casting Mend'); }
    else if (s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('packBandage')) { cooldown.packBandage = bt + 6; packUse = 'bandage'; packTries = 0; g.openPack(); }
    else if (s.hp < 40 && (s.inventory.draught ?? 0) > 0 && bt > healAt) { healAt = bt + 3; packUse = 'draught'; packTries = 0; g.openPack(); }
    return { label: 'Patching up before the boss', x: g.player.pos.x, z: g.player.pos.z, near: 99, hold: () => true };
  }
  if (rounds(s) < bossNeed || s.hp < 40) { const inArena = d === 'mill' ? w.inArena(g.player.pos) : w.inChapelArena(g.player.pos); if (!inArena) {
      if (rounds(s) < bossNeed) { (mem.short ??= {})[d] = (mem.short[d] ?? 0) + 1; learn(`Ran short of rounds before the ${d === 'mill' ? 'Patriarch' : 'Wraith'}: bringing ${prepFor(d).rounds} next time`); }
      retreating = 'spent'; breathUntil = bt + 60; return null; } }
  // the boss: walk into the arena and hold it until it is down
  const ar = d === 'mill' ? w.mill.arena : w.chapel.arena;
  return { label: d === 'mill' ? 'Face the Shade Patriarch' : 'Face the Cinder Wraith', x: ar.x, z: ar.z + 3, near: 4, hold: () => !(d === 'mill' ? g.s.flags.millCleared : g.S.flag(g.s, 'chapelCleared')), fightR: 40 };
}

// ---------------- fighting ----------------
function face(g: any, x: number, y: number, z: number, dt: number, rate = 5) {
  const P = g.player, ex = P.pos.x, ey = P.pos.y + 1.62, ez = P.pos.z;
  const want = Math.atan2(-(x - ex), -(z - ez)); let d = want - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  P.yaw += Math.max(-rate * dt, Math.min(rate * dt, d));
  const wp = Math.atan2(y - ey, Math.hypot(x - ex, z - ez)); P.pitch += (wp - P.pitch) * Math.min(1, dt * 6);
  return Math.abs(d);
}
function weaponFor(g: any, e: any): string {
  const s = g.s, mana = s.mana, cost = (id: string) => (B.SPELLS as any)[id]?.mana ?? 99;
  const gun = rounds(s) > 0 ? 'carbine' : null;
  if (e.tag === 'patriarch') return mana >= cost('firebolt') ? 'firebolt' : gun ?? 'firebolt';      // "He fears the fire that made him"
  if (e.tag === 'wraith') {                                                                           // "Never the same blow three times"
    const kinds = ['carbine', 'firebolt', 'frost'].filter(k => k === 'carbine' ? !!gun : mana >= cost(k));
    if (!kinds.length) return gun ?? 'firebolt';
    if (hits >= 2) { hits = 0; slotIdx++; }
    return kinds[slotIdx % kinds.length];
  }
  // everything else: what it is weak to (imps shrug off fire, the drowned shrug off frost)
  const res: any = (RESIST as any)[e.kind] ?? {}, mult = (k: string) => res[k] ?? 1;
  const opts: [string, number][] = [];
  if (gun) opts.push(['carbine', mult('bullet') * 1.05]);
  for (const sp of ['firebolt', 'frost', ...(s.story.sparkLearned ? ['spark'] : [])]) if (mana >= cost(sp) + (gun ? 12 : 0)) opts.push([sp, mult(sp === 'firebolt' ? 'fire' : sp)]);
  opts.sort((a, b) => b[1] - a[1]);
  // spells cost water (mana refills from it): only worth it over the gun when the thing is truly weak to them
  if (gun && opts[0] && opts[0][0] !== 'carbine' && opts[0][1] < 1.5 * mult('bullet')) return 'carbine';
  return opts[0]?.[0] ?? (gun ?? 'firebolt');
}
function fight(g: any, dt: number, radius: number): boolean {
  let foes = enemiesNear(g, radius);
  // falling back out of a dungeon: run for the exit, turning only on what can actually reach us
  if (retreating && (rounds(g.s) < 6 || g.s.hp < 50)) return false;   // too weak to trade blows: just run (sprinting) for the exit
  if (retreating) foes = foes.filter((f: any) => { const df = (DEFS as any)[f.kind]; return ['windup', 'strike', 'chase'].includes(f.state) && f.pos.distanceTo(g.player.pos) < (df?.reach ?? 3) + 1.5; });
  if (!foes.length) return false;
  // nothing to shoot or cast with: strike with the staff what is on top of us, otherwise keep moving (run for it)
  { const s0 = g.s, noGun = rounds(s0) === 0, noMana = s0.mana < ((B.SPELLS as any).firebolt.mana ?? 8);
    if (noGun && noMana) { const f0 = foes[0], d0 = f0.pos.distanceTo(g.player.pos); if (d0 > 2.6 || f0.external) { fleeing = true; return false; } const c0 = f0.center ? f0.center() : f0.pos; face(g, c0.x, c0.y, c0.z, dt, 9); if (bt > meleeAt) { meleeAt = bt + 0.6; g.melee(); } return true; } }
  fleeing = false;
  const s = g.s, e = foes[0], c = e.center ? e.center() : { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z };
  key(bind(g, 'forward'), false); key(bind(g, 'sprint'), false);
  if (e !== lastFoe) { lastFoe = e; hits = 0; say(`Fighting ${e.tag === 'patriarch' ? 'the Shade Patriarch' : e.tag === 'wraith' ? 'the Cinder Wraith' : 'a ' + String(e.kind)}`); }
  // Mend when low; Stone Ward up against the Patriarch's voice
  const cost = (id: string) => (B.SPELLS as any)[id]?.mana ?? 99;
  if (s.hp < 35 && (s.inventory.draught ?? 0) > 0 && bt > healAt) { healAt = bt + 3; packUse = 'draught'; packTries = 0; g.openPack(); say('Drinking a healing draught'); return true; }
  if (e.external && s.mana < 10 && (s.inventory.manadraught ?? 0) > 0 && bt > healAt) { healAt = bt + 3; packUse = 'manadraught'; packTries = 0; g.openPack(); say('Drinking a mana draught'); return true; }
  if (s.hp < 40 && s.mana >= cost('heal') && bt > healAt) { healAt = bt + 6; g.slot('heal'); g.attack(); say('Casting Mend'); return true; }
  if (e.tag === 'patriarch' && g.player.shield <= 0 && s.mana >= cost('ward') + cost('firebolt') && bt > wardAt) { wardAt = bt + 10; g.slot('ward'); g.attack(); say('Raising Stone Ward'); return true; }
  // something with claws or a club closing in: back away from it, and dodge the blow when it winds up
  const P0 = g.player.pos, close = foes.find((f: any) => { const df = (DEFS as any)[f.kind]; return df && df.reach < 3 && f.pos.distanceTo(P0) < df.reach + 2.5 && ['chase', 'windup', 'strike'].includes(f.state); });
  // the Wraith telegraphs every blow: roll out of it just before it lands (a dodge makes you untouchable for a moment)
  const Wr = g.wraith;
  if (e.tag === 'wraith' && Wr?.atk && Wr.atk !== 'none') {
    const hitAt = ({ swipe: 0.7, burst: 0.8, reflect: 0.7, rain: 1.3, wave: 1.1, kindle: 0.9, bolt: 0.65, volley: 1.05 } as Record<string, number>)[Wr.atk];
    if (hitAt !== undefined && hitAt - Wr.t < 0.24 && hitAt - Wr.t > 0 && s.stamina >= 14 && g.player.dodgeCd <= 0 && bt > dodgeAt) { dodgeAt = bt + 0.4; tap(bind(g, 'dodge')); }
  }
  const bossClose = e.tag === 'wraith' && e.pos.distanceTo(P0) < 4.5;      // its swing reaches 3 m: stay outside it
  key(bind(g, 'back'), !!close || bossClose); backing = !!close || bossClose;
  if (bossClose && e.pos.distanceTo(P0) < 3.3 && s.stamina > 20 && bt > dodgeAt) { dodgeAt = bt + 1.0; tap(bind(g, 'dodge')); }
  if (close && close.state === 'windup' && s.stamina > 20 && bt > dodgeAt) { dodgeAt = bt + 1.2; tap(bind(g, 'dodge')); }
  // against a boss (or when hurt), keep moving sideways so its blows and fire land less often
  if (e.external || s.hp < 60) { const L = bind(g, 'left'), Rt = bind(g, 'right'), side = Math.floor(bt / 1.4) % 2; key(side ? L : Rt, true); key(side ? Rt : L, false); strafing = true; }
  else if (strafing) { key(bind(g, 'left'), false); key(bind(g, 'right'), false); strafing = false; }
  const want = weaponFor(g, e);
  if (g.holstered() || g.player.slot !== want) g.slot(want);
  const off = face(g, c.x, c.y, c.z, dt, 7);
  fireT -= dt;
  if (want === 'carbine' && s.ammo.mag === 0) { if (g.player.reloading <= 0 && fireT <= 0 && canReload(s)) { tap(bind(g, 'reload')); fireT = 0.5; } return true; }   // never pull the trigger on an empty gun
  if (want === 'carbine' && g.player.reloading > 0) return true;
  const dd = Math.hypot(c.x - g.player.pos.x, c.z - g.player.pos.z), tol = Math.max(0.05, Math.atan2(0.45, dd));
  if (off < tol && fireT <= 0) { g.attack(); fireT = want === 'carbine' ? 0.42 : 0.7; hits++; }
  return true;
}

// ---------------- menus ----------------
function handleMenu(g: any) {
  const wraps = document.querySelectorAll('.modal-wrap'); if (!wraps.length) return;
  const m = wraps[wraps.length - 1].querySelector('.modal') as HTMLElement; if (!m) return;
  if (m.querySelector('[data-save]')) { click(m, '[data-close]'); return; }                 // the pause menu: resume
  if (packUse) {                                                    // the pack is a grid: pick the item, then use it
    const u = packUse;
    if (click(m, `[data-use="${u}"]`)) { packUse = ''; return; }
    if (!m.querySelector(`[data-use="${u}"]`) && m.querySelector(`[data-sel="${u}"]`) && packTries++ < 3) { (m.querySelector(`[data-sel="${u}"]`) as HTMLElement).click(); return; }
    packUse = ''; packTries = 0;
  }
  // a conversation with story in it, whoever it is with (Use can pick a passer-by): raise it
  const story = ([...m.querySelectorAll('[data-story]')] as HTMLElement[]).filter(b => {
    const l = b.textContent ?? '';
    if (/Give the .* to the/.test(l)) return stoneFate() === 'tower' ? /Tower/.test(l) : /Chapel/.test(l);
    if (/When do you need me/.test(l)) return false;
    const qid = b.dataset.story!.split(':')[1], q = W.__game.S.quest(qid);
    return qid.startsWith('mq') || q?.kind === 'side';                // the roads beyond the Vale are not the ending's road
  }).sort((a, b) => (/stage:mq|offer:mq/.test(b.dataset.story!) ? 1 : 0) - (/stage:mq|offer:mq/.test(a.dataset.story!) ? 1 : 0));
  if (story.length && talkClicks < 6) { talkClicks++; say(`${(m.querySelector('h2')?.textContent ?? '').split(',')[0]} → ${(story[0].textContent ?? '').replace('◆', '').trim().slice(0, 50)}`); story[0].click(); if (pending) pendingUntil = bt + 4; return; }
  let r: boolean | 'done' = 'done';
  const owner = pending ?? task;
  if (owner?.menu && !menuSeen) { r = owner.menu(m, menuStep++); if (r === 'done') menuSeen = true; else if (pending) pendingUntil = bt + 4; }
  if (r === true) return;
  if (click(m, '[data-opt]') || click(m, '[data-next]') || click(m, '[data-ok]')) return;   // stories, visitors, results
  if (!click(m, '[data-close]')) g.closeModal();
}

// ---------------- the loop ----------------
function tick(dt: number) {
  const g = W.__game; if (!on || !g) return;
  bt += dt;
  const s = g.s, P = g.player;
  if (lastCollapses < 0) lastCollapses = s.stats.collapses;
  if (s.stats.collapses > lastCollapses) {                       // a defeat: remember where, prepare better next time
    lastCollapses = s.stats.collapses;
    const gateNight = g.S.questActive(s, 'mq4') && s.quests.mq4.stage === 2;
    const where = lastArea === 'mill' ? 'mill' : lastArea === 'chapel' ? 'chapel' : gateNight ? 'gate' : 'vale';
    if (where === 'mill' || where === 'chapel') { fellHere = true; breathUntil = bt + 90; }
    mem.defeats[where] = (mem.defeats[where] ?? 0) + 1; const p = prepFor(where);
    learn(`Collapsed in the ${where === 'gate' ? 'gate fight' : where}: next time bring ${p.bandage} bandages, ${p.bread} loaves and ${p.rounds} rounds`);
  }
  if (s.gameover === 'won' && !s.story.wardsDone) {      // the house is free, but the wards are not settled: go on
    if (g.modalOpen() && bt > menuAt + 0.8) { menuAt = bt; const wr = document.querySelectorAll('.modal-wrap'), m = wr[wr.length - 1]?.querySelector('.modal') as HTMLElement; if (m && !click(m, '[data-cont]')) click(m, '[data-next]'); }
    ui(true, 'The debt is paid early: going on to settle the wards'); return;
  }
  if (s.gameover) {
    if (s.gameover === 'won') { mem.endings++; saveMem(); stop(s.story.wardsDone ? 'The wards are settled and the debt is paid: the game is complete' : 'The debt is paid: an ending reached'); }
    else { mem.debtLost++; learn('Lost the house to the debt: pay the instalments earlier'); stop('Game over: ' + s.gameover); }
    return;
  }
  if (!g.modalOpen()) talkClicks = 0;
  if (g.modalOpen()) { releaseAll(); if (bt > menuAt + 0.45) { menuAt = bt; handleMenu(g); } return; }
  const a = areaAt(P.pos.x, P.pos.z); if (a) lastArea = a.id;
  if (a?.id === 'vale') { fellHere = false; retreating = ''; }
  if (a && (!a.cells || performance.now() - (a.at ?? 0) > (a.id === 'vale' ? 30000 : 8000))) buildGrid(g, a);
  if (P.action && !P.action.upper) { releaseAll(); return; }     // sleeping, washing, sitting: wait
  if (pending && bt > pendingUntil) pending = null;
  // falling back out of a dungeon: run for the exit, only turning on what is right on top of us
  if (fight(g, dt, task?.fightR ?? (g.world.dungeon ? 26 : 22))) { ui(true, task?.label ?? 'Fighting'); path = []; return; }
  if (strafing) { key(bind(g, 'left'), false); key(bind(g, 'right'), false); strafing = false; }
  if (backing) { key(bind(g, 'back'), false); backing = false; }
  if (s.ammo.mag === 0 && canReload(s) && !g.holstered() && g.player.slot === 'carbine' && bt > reloadAt) { tap(bind(g, 'reload')); reloadAt = bt + 3; }
  if (!g.holstered() && !g.world.dungeon && P.pos.z < 32 && Math.abs(P.pos.x) < 42 && !enemiesNear(g, 30).length) g.toggleHolster();   // folk dislike a drawn gun
  if (!task || bt > nextThink) {
    const nt = decide(g); nextThink = bt + 1.5;
    if (nt && (!task || nt.label !== task.label)) { task = nt; path = []; if (!pending) { menuStep = 0; menuSeen = false; } say(nt.label); }
    else if (nt && task) { task.x = nt.x; task.z = nt.z; task.faceX = nt.faceX; task.faceZ = nt.faceZ; task.hold = nt.hold; }
    if (!nt) task = null;
  }
  if (!task) { releaseAll(); ui(true, 'Thinking…'); return; }
  ui(true, task.label);
  if (!a) { releaseAll(); return; }
  const dist = Math.hypot(task.x - P.pos.x, task.z - P.pos.z);
  if (dist <= task.near) {
    key(bind(g, 'forward'), false); key(bind(g, 'sprint'), false);
    if (task.use) {
      const off = face(g, task.faceX ?? task.x, 1.0, task.faceZ ?? task.z, dt);
      if (off < 0.25 && bt > usedAt + 1.2) {
        usedAt = bt; tap(bind(g, 'interact'));
        if (task.cd) cooldown[task.cd] = bt + (task.cdFor ?? 12);
        task.after?.(); pending = task; pendingUntil = bt + 4; menuStep = 0; menuSeen = false; task = null; nextThink = bt + 1.2;
      }
    } else if (task.hold && task.hold()) { /* hold this ground: what we came for comes to us */ }
    else { task = null; nextThink = 0; }
    return;
  }
  if (bt < escEnd) { key(bind(g, 'forward'), false); key(bind(g, 'back'), bt < escMid); key(escSide, bt >= escMid); return; }
  if (escSide) { key(bind(g, 'back'), false); key(escSide, false); escSide = ''; }
  // walk the path (in this area; a target elsewhere is reached through its door, which the plan names)
  const want = `${a.id}:${Math.round(task.x)}:${Math.round(task.z)}`;
  if (!path.length || pathFor !== want) { path = findPath(a, P.pos.x, P.pos.z, task.x, task.z) ?? (a.temp.clear(), findPath(a, P.pos.x, P.pos.z, task.x, task.z)) ?? (buildGrid(g, a, false), findPath(a, P.pos.x, P.pos.z, task.x, task.z)) ?? [{ x: task.x, z: task.z }]; pathFor = want; }
  while (path.length > 1 && Math.hypot(path[0].x - P.pos.x, path[0].z - P.pos.z) < 0.7) path.shift();
  const wp = path[0], off = face(g, wp.x, P.pos.y + 1.62, wp.z, dt, 4);
  P.pitch += (0 - P.pitch) * Math.min(1, dt * 3);
  key(bind(g, 'forward'), off < 0.7);
  key(bind(g, 'sprint'), off < 0.3 && (dist > 25 || !!retreating || fleeing) && !s.staminaLocked && s.stamina > (retreating || fleeing ? 5 : 35));
  if (bt - lastPos.t > 1.5) {
    const moved = Math.hypot(P.pos.x - lastPos.x, P.pos.z - lastPos.z);
    if (moved < 0.4 && held.has(bind(g, 'forward'))) {
      stuck++; tap(bind(g, 'jump'));
      if (stuck > 1) {
        // something the map does not know about is in the way: block the cells just ahead (and remember them if it
        // keeps happening), step sideways, plan again
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
        for (let d = 0.4; d <= 1.0; d += 0.25) for (let sd = -0.5; sd <= 0.5; sd += 0.25) { const [cx, cz] = cellOf(a, P.pos.x + fx * d - fz * sd, P.pos.z + fz * d + fx * sd); if (cx >= 0 && cz >= 0 && cx < a.GW && cz < a.GH) { a.temp.set(cz * a.GW + cx, bt + 20); if (stuck > 3 && a.id === 'vale') { (mem.stuck[a.id] ??= []).push(cz * a.GW + cx); if (mem.stuck[a.id].length > 400) mem.stuck[a.id].splice(0, 50); } } }
        if (stuck === 4 && a.id === 'vale' && ready('learnStuck')) cooldown.learnStuck = bt + 900, learn(`A spot near ${Math.round(P.pos.x)}, ${Math.round(P.pos.z)} is a trap: noting it (three times and it is avoided for good)`);
        escSide = bind(g, stuck % 2 ? 'left' : 'right'); escMid = bt + 0.5; escEnd = bt + 1.0;      // back off, then sidestep
        path = []; if (stuck > 5) { say('Stuck: trying somewhere else'); wanderTo = null; task = null; nextThink = 0; stuck = 0; }
      }
    } else stuck = 0;
    lastPos = { x: P.pos.x, z: P.pos.z, t: bt };
  }
}
let last = 0, fast = false;
function frame(ts: number) { requestAnimationFrame(frame); const dt = Math.min(0.1, last ? (ts - last) / 1000 : 0.016); last = ts; if (!fast) tick(dt); }
function start() {
  if (!W.__game) return;
  on = true; task = null; pending = null; path = []; lines.length = 0; cooldown = {}; nextThink = 0; wanderTo = null; lastCollapses = -1; stageSeen = {};
  mem = loadMem(); mem.sessions++; saveMem();
  say(mem.sessions > 1 ? `Auto play on (session ${mem.sessions}, ${mem.lessons.length} lessons)` : 'Auto play on'); ui(true, 'Looking around…');
}
function stop(why = 'Auto play off') {
  on = false; releaseAll(); task = null; path = []; say(why); ui(false);
  if (why !== 'Auto play off' && box) { box.style.display = 'block'; box.innerHTML = `<div style="color:#e8be6e">AUTO PLAY STOPPED</div><div>${why}</div>`; setTimeout(() => ui(false), 6000); }
}
addEventListener('keydown', e => {
  if (e.code !== 'BracketRight' || e.repeat || !e.isTrusted) return;
  if (!W.__game || document.querySelector('#go')) return;              // still on the title screen
  e.preventDefault(); e.stopPropagation();
  if (on) stop(); else start();
}, true);
requestAnimationFrame(frame);
W.__autoplay = {
  start, stop, get on() { return on; }, get task() { return task; }, get log() { return [...lines]; }, get memory() { return mem; },
  forget() { localStorage.removeItem(MEM_KEY); mem = loadMem(); },
  /** Testing: drive the bot on the simulation clock (with __game.step), not on display frames. */
  tick, set fast(v: boolean) { fast = v; },
  path: (x: number, z: number, tx: number, tz: number) => { const a = areaAt(x, z); if (!a) return null; buildGrid(W.__game, a); return findPath(a, x, z, tx, tz); },
};
