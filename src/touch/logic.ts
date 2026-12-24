// Touch controls, the part that needs no page: what a thumb on the stick means, which finger does what, where the buttons go,
// and the arithmetic of the aiming help. src/touch/layer.ts puts it on the screen; tests/touch.test.ts runs it on its own.
// Sizes are CSS pixels. The layouts are made for the right hand and mirrored for the left.

// ───────────── the stick ─────────────
export interface Push { /** right is 1 */ x: number; /** forward is -1, as on the screen */ y: number; /** the thumb's distance over the ring's radius: past 1 it is outside */ push: number }
/** Past this many ring widths the thumb asks to run; past the second, letting go keeps you walking. */
export const RUN_PUSH = 1.3, LOCK_PUSH = 2.2;
/** The push for a thumb (dx, dy) from the stick's centre, on a ring of radius R with a dead zone (a share of R). */
export function stick(dx: number, dy: number, R: number, dead: number): Push {
  const d = Math.hypot(dx, dy); if (!Number.isFinite(d) || !(R > 0)) return { x: 0, y: 0, push: 0 };
  const push = d / R, m = Math.min(1, Math.max(0, (push - dead) / Math.max(0.05, 1 - dead)));
  return m > 0 ? { x: dx / d * m, y: dy / d * m, push } : { x: 0, y: 0, push };
}
/** Running is for going forward: within 60° of it, as W with A or D is on a keyboard (45°), and a little kinder to a thumb. */
export const wantsRun = (p: Push) => p.push >= RUN_PUSH && -p.y > 0.5;

// ───────────── fingers ─────────────
export type Job = { kind: 'stick' } | { kind: 'look' } | { kind: 'pad'; id: string };
/** Who holds what. A finger keeps the job it came down with until it lifts, is cancelled, or the page is lost. */
export class Fingers {
  private on = new Map<number, { job: Job; ox: number; oy: number; x: number; y: number }>();
  /** False if the job is taken (one stick, one view) and the finger is to be left alone. */
  down(id: number, job: Job, x: number, y: number): boolean {
    this.on.delete(id);   // the same finger again: the browser never told us it had lifted
    if (job.kind !== 'pad') for (const f of this.on.values()) if (f.job.kind === job.kind) return false;
    this.on.set(id, { job, ox: x, oy: y, x, y }); return true;
  }
  move(id: number, x: number, y: number): { kind: 'stick'; dx: number; dy: number } | { kind: 'look'; dx: number; dy: number } | { kind: 'pad'; id: string; dx: number; dy: number } | null {
    const f = this.on.get(id); if (!f) return null; const dx = x - f.x, dy = y - f.y; f.x = x; f.y = y;
    return f.job.kind === 'pad' ? { kind: 'pad', id: f.job.id, dx, dy } : { kind: f.job.kind, dx, dy };
  }
  up(id: number): Job | null { const f = this.on.get(id); if (!f) return null; this.on.delete(id); return f.job; }
  /** Let go of everything; returns the pads that were held. */
  clear(): string[] { const pads: string[] = []; for (const f of this.on.values()) if (f.job.kind === 'pad') pads.push(f.job.id); this.on.clear(); return pads; }
  held(pad: string): boolean { for (const f of this.on.values()) if (f.job.kind === 'pad' && f.job.id === pad) return true; return false; }
  has(id: number) { return this.on.has(id); }
  /** Where the stick's finger came down and where it is now. */
  stickAt(): { ox: number; oy: number; x: number; y: number } | null { for (const f of this.on.values()) if (f.job.kind === 'stick') return { ox: f.ox, oy: f.oy, x: f.x, y: f.y }; return null; }
  /** Bring the stick's centre along, so that a thumb far outside the ring can turn back at once. */
  drag(max: number) { for (const f of this.on.values()) if (f.job.kind === 'stick') { const dx = f.x - f.ox, dy = f.y - f.oy, d = Math.hypot(dx, dy); if (d > max) { f.ox = f.x - dx / d * max; f.oy = f.y - dy / d * max; } } }
  looking(): boolean { for (const f of this.on.values()) if (f.job.kind === 'look') return true; return false; }
  get count() { return this.on.size; }
}

// ───────────── where things go ─────────────
export interface Safe { l: number; t: number; r: number; b: number }
export interface Pad { id: string; /** the centre */ x: number; y: number; w: number; h: number; round: boolean; /** pressed all the time, so never small */ often: boolean }
export interface PadPrefs { hand: 'right' | 'left'; /** 0.85 .. 1.3 */ size: number; /** buttons put elsewhere: their centre as a share of the screen */ moved: Record<string, [number, number]> }
/** From the bottom corner under the thumb: across, up, radius. The first four are what a fight needs; the rest sit round them. */
const LYING: Record<string, [number, number, number]> = { attack: [68, 72, 38], use: [58, 158, 32], dodge: [146, 46, 27], jump: [142, 112, 27], melee: [210, 78, 26], wheel: [130, 178, 27], reload: [205, 137, 23], heal: [196, 193, 23], lock: [58, 222, 23] };
const STANDING: Record<string, [number, number, number]> = { attack: [62, 74, 38], use: [54, 160, 32], dodge: [138, 46, 27], jump: [136, 112, 27], melee: [130, 176, 26], wheel: [54, 230, 27], reload: [120, 236, 23], heal: [54, 290, 23], lock: [114, 292, 23] };
const OFTEN = new Set(['attack', 'use', 'dodge', 'jump', 'melee', 'wheel']);
/** Along the top edge on the thumb's side, from the corner in. */
const BAR = ['menu', 'more', 'pack', 'journal', 'map', 'auto'], BAR_S = 40, BAR_GAP = 6, EDGE = 6;
export const MOVABLE = Object.keys(LYING);
const span = (t: Record<string, [number, number, number]>, i: 0 | 1) => Math.max(...Object.values(t).map(p => p[i] + p[2]));
const flip = (s: Safe): Safe => ({ l: s.r, t: s.t, r: s.l, b: s.b });
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
/** The size the cluster can have here: what you asked for, or what leaves the bar and the stick their room. */
function fit(W: number, H: number, safe: Safe, size: number) {
  const T = W > H ? LYING : STANDING, h = H - safe.t - safe.b - (2 * EDGE + BAR_S), w = W - safe.l - safe.r - STICK_W;
  return { T, k: Math.min(size, h / (span(T, 1) + 4), w / (span(T, 0) + 4)) };
}
const STICK_R = 48, STICK_W = 2 * STICK_R + 16;
/** Every button on this screen: on it, inside the safe area, and clear of one another. */
export function padLayout(W: number, H: number, safe: Safe, prefs: PadPrefs): Pad[] {
  const left = prefs.hand === 'left', s = left ? flip(safe) : safe, { T, k } = fit(W, H, s, prefs.size), out: Pad[] = [];
  for (const [id, [dx, dy, r]] of Object.entries(T)) out.push({ id, x: W - s.r - dx * k, y: H - s.b - dy * k, w: 2 * r * k, h: 2 * r * k, round: true, often: OFTEN.has(id) });
  BAR.forEach((id, i) => out.push({ id, x: W - s.r - EDGE - BAR_S / 2 - i * (BAR_S + BAR_GAP), y: s.t + EDGE + BAR_S / 2, w: BAR_S, h: BAR_S, round: false, often: false }));
  if (left) for (const p of out) p.x = W - p.x;
  for (const p of out) { const m = prefs.moved[p.id]; if (m && p.round) { p.x = clamp(m[0] * W, safe.l + p.w / 2, W - safe.r - p.w / 2); p.y = clamp(m[1] * H, safe.t + p.h / 2, H - safe.b - p.h / 2); } }
  return out;
}
/** Where a thumb becomes the stick, the ring's radius, and where the ring waits when it is fixed. */
export function stickZone(W: number, H: number, safe: Safe, hand: 'right' | 'left', size = 1): { x: number; y: number; w: number; h: number; R: number; rest: { x: number; y: number } } {
  const left = hand === 'left', s = left ? flip(safe) : safe, { T, k } = fit(W, H, s, size), lying = W > H;
  const w = Math.min((W - s.l - s.r) * (lying ? 0.44 : 0.5), W - s.l - s.r - span(T, 0) * k - 4), top = lying ? s.t + 64 : H * 0.45, R = STICK_R;
  const rx = s.l + Math.max(12 + R, Math.min(w / 2, 92)), ry = H - s.b - Math.max(20 + R, Math.min(98, H * 0.2)), x = left ? W - s.l - w : s.l;
  return { x, y: top, w, h: H - s.b - top, R, rest: { x: left ? W - rx : rx, y: ry } };
}
/** The six (or so) places of the weapon ring, opened round a point and pushed in from the edges. The first is at the top. */
export function ringLayout(cx: number, cy: number, n: number, W: number, H: number, safe: Safe): Pad[] {
  const w = 54, R = Math.max(64, (w + 5) / (2 * Math.sin(Math.PI / n))), m = R + w / 2 + 2, x = clamp(cx, safe.l + m, W - safe.r - m), y = clamp(cy, safe.t + m, H - safe.b - m);
  return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return { id: String(i), x: x + Math.sin(a) * R, y: y - Math.cos(a) * R, w, h: w, round: true, often: true }; });
}
/** A saved arrangement, checked: known buttons, two numbers each, on the screen. Anything else is dropped. */
export function clampMoved(raw: unknown): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {}; if (!raw || typeof raw !== 'object') return out;
  for (const id of MOVABLE) { const v = (raw as any)[id]; if (Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number' && Number.isFinite(n))) out[id] = [clamp(v[0], 0, 1), clamp(v[1], 0, 1)]; }
  return out;
}

// ───────────── which controls to show ─────────────
export type Controls = 'touch' | 'mouse';
/** What you chose; else what you last used; else what the device mainly has. */
export const controlsFor = (choice: 'auto' | Controls, dev: { coarse: boolean; fine: boolean; points: number }, last: Controls | null): Controls => choice !== 'auto' ? choice : last ?? (dev.coarse || (!dev.fine && dev.points > 0) ? 'touch' : 'mouse');

// ───────────── aiming help ─────────────
// Yaw grows to the left and is not kept within one turn; pitch grows upward. A target is the middle of a body and its half width.
export interface Point { x: number; y: number; z: number }
export interface Target extends Point { id: number; r: number }
const turn = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** How far a target is from where you look (left and up are positive), and how wide it looks. */
export function offTo(yaw: number, pitch: number, eye: Point, t: Target) { const dx = t.x - eye.x, dy = t.y - eye.y, dz = t.z - eye.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy); return { yaw: turn(Math.atan2(-dx, -dz) - yaw), pitch: Math.atan2(dy, flat) - pitch, d, wide: Math.atan2(t.r, Math.max(0.1, d)) }; }
/** At the press: if the nearest target is within `max` of the middle of the view but not under it, the look that is on it. */
export function nudgeAim(yaw: number, pitch: number, eye: Point, targets: Target[], max: number): { yaw: number; pitch: number } | null {
  let best: ReturnType<typeof offTo> | null = null, bo = max; if (!(max > 0)) return null;
  for (const t of targets) { const o = offTo(yaw, pitch, eye, t), off = Math.hypot(o.yaw, o.pitch); if (off <= bo) { bo = off; best = o; } }
  return best && bo > best.wide * 0.5 ? { yaw: yaw + best.yaw, pitch: pitch + best.pitch } : null;
}
/** How much of a swipe to keep: all of it, or less while the middle of the view is over a target. */
export function slowNear(yaw: number, pitch: number, eye: Point, targets: Target[], strength: number): number {
  let k = 1; if (strength > 0) for (const t of targets) { const o = offTo(yaw, pitch, eye, t), lim = o.wide * 1.6 + 0.02, off = Math.hypot(o.yaw, o.pitch); if (off < lim) k = Math.min(k, 1 - strength * (1 - off / lim)); } return k;
}
/** The target nearest the middle of the view within `range`; with `from` and a side, the next one that way (or the same, if there is none). */
export function pickTarget(yaw: number, eye: Point, targets: Target[], range: number, from?: number, side?: 'left' | 'right'): Target | null {
  const near = targets.filter(t => Math.hypot(t.x - eye.x, t.z - eye.z) <= range), now = near.find(t => t.id === from) ?? null, base = now && side ? yaw + offTo(yaw, 0, eye, now).yaw : yaw; let best: Target | null = null, bo = Infinity;
  for (const t of near) { const o = offTo(base, 0, eye, t).yaw; if (now && side) { const s = side === 'left' ? o : -o; if (t === now || s <= 0 || s >= bo) continue; bo = s; best = t; } else if (Math.abs(o) < bo) { bo = Math.abs(o); best = t; } }
  return best ?? (side ? now : null);
}
/** One frame of a locked view: toward the target, quick at first, never faster than 5 rad/s. */
export function lockTurn(yaw: number, pitch: number, eye: Point, t: Target, dt: number): { yaw: number; pitch: number } {
  const o = offTo(yaw, pitch, eye, t), k = Math.min(1, dt * 9), cap = 5 * dt; return { yaw: yaw + clamp(o.yaw * k, -cap, cap), pitch: pitch + clamp(o.pitch * k, -cap, cap) };
}
/** The vertical field of view for a screen this shape: what you chose, unless that would show less than 56° across (a phone held
 *  upright) or more than 105° (one lying down; 16:9 at the ordinary setting is that), where things at the edges stretch and everything is small. */
export function fovFor(aspect: number, chosen: number): number {
  const rad = Math.PI / 180, up = (across: number) => 2 * Math.atan(Math.tan(across * rad / 2) / Math.max(0.2, aspect)) / rad; return Math.min(Math.max(chosen, Math.min(92, up(56))), Math.max(45, up(105)));
}
