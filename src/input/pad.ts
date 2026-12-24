// A game controller, clipped to a phone or on a desk. It is a second pair of thumbs: the left stick is the touch stick's own [right, back, run]
// and every button is a verb the keyboard already has, so nothing in the game knows a controller exists. In a panel it moves a highlight.
import type { Action } from '../render/settings';

export type PadVerb = Action | 'attack';
export interface PadHost {
  /** in the world, with no panel in the way */ playing(): boolean;
  verb(v: PadVerb): void; hold(a: 'jump' | 'charge', on: boolean): void; look(left: number, up: number): void;
  menu(): void; back(): void; /** press a button in a panel */ press(e: HTMLElement): void; step(by: 1 | -1): void; lock(): void; mend(): void; speed(): number; fork(): boolean;
  /** the first thing done on it since something else was used */ used(): void; /** a hand on the body: a stick pushed, or a button that is a deed and not a page */ deed(): void;
}
/** The buttons of a "standard" controller, by the browsers' own numbers. */
export const PAD: Record<number, { does: string; name: string }> = {
  7: { does: 'Attack, cast (hold for Peal)', name: 'Right trigger' }, 6: { does: 'Lock on, and let go', name: 'Left trigger' }, 5: { does: 'Next weapon, spell or technique', name: 'Right shoulder' }, 4: { does: 'The one before', name: 'Left shoulder' },
  2: { does: 'Use, talk, take', name: 'Left face button (X, □)' }, 0: { does: 'Jump and climb; choose, in a panel', name: 'Bottom face button (A, ✕)' }, 1: { does: 'Dodge; close, in a panel', name: 'Right face button (B, ○)' }, 3: { does: 'Reload', name: 'Top face button (Y, △)' },
  12: { does: 'Mend', name: 'D-pad up' }, 13: { does: 'Pack', name: 'D-pad down' }, 14: { does: 'Holster', name: 'D-pad left' }, 15: { does: 'Rain fork', name: 'D-pad right' },
  8: { does: 'Map', name: 'View / Share' }, 9: { does: 'Pause', name: 'Menu / Options' }, 10: { does: 'Lantern', name: 'Press the left stick' }, 11: { does: 'Strike', name: 'Press the right stick' },
};
const VERB: Record<number, PadVerb> = { 7: 'attack', 2: 'interact', 1: 'dodge', 3: 'reload', 13: 'inventory', 14: 'holster', 15: 'forkBank', 8: 'map', 10: 'lantern', 11: 'melee' };
/** A stick with its slack taken out: 0 inside the dead zone, then from 0 to 1 without a jump, never past 1, its direction kept. */
export function stick(x: number, y: number, dead = 0.16): [number, number] { const n = Math.hypot(x, y); if (!(n > dead)) return [0, 0]; const k = Math.min(1, (n - dead) / (0.96 - dead)) / n; return [x * k, y * k]; }
/** How fast a push on the right stick turns you, radians a second: fine near the middle, quick at the edge. */
export const turn = (v: number, speed = 1) => Math.sign(v) * (0.35 * Math.abs(v) + 0.65 * v * v) * 3.1 * speed;
/** The part of a browser's Gamepad that is read. */
export interface Raw { id: string; connected: boolean; mapping: string; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] }
export interface Reading { down: Set<number>; left: [number, number]; right: [number, number] }
interface Known { id: string; /** both sticks and both triggers, as first seen */ first: [number, number][]; live: boolean[]; down: Set<number>; push: boolean }
/** Which of the things plugged in is being played, and what is down on it.
 *  Only one whose layout the browser knows ("standard") is heard: on any other, button 7 could be anything, and a pedal or a throttle rests at full tilt.
 *  A stick or a trigger counts once it has been seen at rest, or seen to move: one that has done neither is broken, or has not been touched yet (some say "one half" until they are). */
export class Sticks {
  /** Something is plugged in whose layout the browser does not know. */ unknown = false;
  private at = -1; private known = new Map<number, Known>();
  /** Once a frame. Null while nothing is being played with. */
  read(list: readonly (Raw | null | undefined)[]): Reading | null {
    this.unknown = false; let now: Reading | null = null, other: Reading | null = null, otherAt = -1, busy = false; const here = new Set<number>(), n = (v: number | undefined) => Number.isFinite(v) ? v! : 0;
    list.forEach((p, i) => {
      if (!p?.connected) return; if (p.mapping !== 'standard') { this.unknown = true; return; } here.add(i);
      const an: [number, number][] = [[n(p.axes[0]), n(p.axes[1])], [n(p.axes[2]), n(p.axes[3])], [n(p.buttons[6]?.value), 0], [n(p.buttons[7]?.value), 0]];
      let k = this.known.get(i); if (!k || k.id !== p.id) this.known.set(i, k = { id: p.id, first: an, live: [false, false, false, false], down: new Set(), push: false }); const K = k;
      an.forEach(([x, y], j) => { if (Math.hypot(x, y) < 0.3 || Math.hypot(x - K.first[j]![0], y - K.first[j]![1]) > 0.08) K.live[j] = true; });
      const down = new Set<number>(); p.buttons.forEach((b, j) => { if (j === 6 || j === 7 ? K.live[j - 4] && n(b.value) > (K.down.has(j) ? 0.2 : 0.35) : b.pressed || b.value > 0.5) down.add(j); });
      const left: [number, number] = K.live[0] ? stick(...an[0]!) : [0, 0], right: [number, number] = K.live[1] ? stick(...an[1]!, 0.12) : [0, 0], far = Math.max(Math.hypot(...left), Math.hypot(...right));
      const fresh = far > 0 && !K.push || [...down].some(j => !K.down.has(j)), r = { down, left, right }; K.down = down; K.push = far > 0;
      if (i === this.at) { now = r; busy = far > 0.4 || down.size > 0; } else if (fresh && !other) { other = r; otherAt = i; }
    });
    for (const i of [...this.known.keys()]) if (!here.has(i)) this.known.delete(i);
    if (other && !busy) { this.at = otherAt; return other; }   // the one in hand is put down and another picked up. A copy of the same one, a frame behind, never is: the first is still down when it is
    if (!now) this.at = -1; return now;
  }
}
export interface Box { x: number; y: number; w: number; h: number }
/** The next thing in a direction, as the eye would pick it: ahead first, then least off to the side. -1 when there is nothing that way. */
export function nextIn(from: Box, all: Box[], dx: number, dy: number): number {
  let best = -1, least = Infinity; const cx = from.x + from.w / 2, cy = from.y + from.h / 2;
  all.forEach((b, i) => { const gapX = Math.max(b.x - (from.x + from.w), from.x - (b.x + b.w), 0), gapY = Math.max(b.y - (from.y + from.h), from.y - (b.y + b.h), 0), px = b.x + b.w / 2 - cx, py = b.y + b.h / 2 - cy;
    const ahead = dx * px + dy * py; if (ahead < 2 || (dx ? gapX === 0 && Math.abs(py) > Math.abs(px) : gapY === 0 && Math.abs(px) > Math.abs(py))) return; const d = (dx ? gapX + 3 * gapY : gapY + 2 * gapX) + (dx ? Math.abs(py) : Math.abs(px)) * 0.2; if (d < least) { least = d; best = i; } });
  return best;
}

const CAN = 'summary,button:not([disabled]),select:not([disabled]),input:not([disabled]):not([type=file]),[tabindex="0"],a[href]';
export class GamePad {
  private sticks = new Sticks(); private was = new Set<number>(); private stepped = 0; private lit: HTMLElement | null = null; private m: [number, number, 0 | 1] | null = null; private swallow = new Set<number>(); private playing = false; private pushed = false;
  /** a controller was the last thing used */ active = false;
  constructor(private h: PadHost) {
    const other = () => { if (this.active) { this.active = false; document.body.classList.remove('padded'); this.light(null); } }; for (const t of ['pointerdown', 'keydown']) addEventListener(t, e => { if (e.isTrusted) other(); }, true);
    const st = document.createElement('style'); st.textContent = '.padlit{outline:3px solid #ffd27a!important;outline-offset:2px;scroll-margin:64px 0 76px}body.padded #touch .tpad:not(.tr),body.padded #touch .tstick{opacity:.35}body.padded #touch .tstick{display:none}'; document.head.appendChild(st);
  }
  push() { return this.m; }
  /** Something is plugged in that cannot be used here: the browser does not know which of its buttons is which. */ get unknown() { return this.sticks.unknown; }
  private held = new Set<'jump' | 'charge'>();
  /** Holds only what it holds: a key on the keyboard is never let go from here. */
  private hold(a: 'jump' | 'charge', on: boolean) { if (on === this.held.has(a)) return; if (on) this.held.add(a); else this.held.delete(a); this.h.hold(a, on); }
  /** Once a drawn frame. */
  frame(dt: number) {
    let g: Reading | null = null; try { g = this.sticks.read(Array.from(navigator.getGamepads?.() ?? [])); } catch { /* a page inside a page may not ask */ }
    if (!g || document.hidden) { this.letGo(); return; }
    const down = g.down, [lx, ly] = g.left, [rx, ry] = g.right, hit = [...down].filter(i => !this.was.has(i)), up = [...this.was].filter(i => !down.has(i)); this.was = down;
    if (!this.active && (hit.length || lx || ly || rx || ry)) { this.active = true; document.body.classList.add('padded'); this.h.used(); }
    const playing = this.h.playing(); if (playing !== this.playing) { this.playing = playing; this.swallow = new Set(down); this.light(null); this.hold('jump', false); this.hold('charge', false); }   // the press that closed a panel is not also a jump
    for (const i of up) { this.swallow.delete(i); if (i === 0) this.hold('jump', false); if (i === 7) this.hold('charge', false); }
    if (playing) {
      const n = Math.hypot(lx, ly), push = n > 0 || !!rx || !!ry; if (push && !this.pushed || hit.some(i => i !== 9 && i !== 8 && i !== 13)) this.h.deed(); this.pushed = push; this.m = n > 0 ? [lx, ly, n > 0.93 ? 1 : 0] : null; if (rx || ry) { const v = this.h.speed(); this.h.look(-turn(rx, v) * dt, -turn(ry, v) * 0.7 * dt); }
      for (const i of hit) { if (i === 0) { this.hold('jump', true); this.h.verb('jump'); } else if (i === 9) this.h.menu(); else if (i === 6) this.h.lock(); else if (i === 12) this.h.mend(); else if (i === 5) this.h.step(1); else if (i === 4) this.h.step(-1); else if (VERB[i]) { if (i === 7 && this.h.fork()) this.hold('charge', true); this.h.verb(VERB[i]); } }
      return;
    }
    this.m = null; const box = this.panel(); if (!box) return;
    if (ry) (box.matches('.modal') ? box : box.querySelector<HTMLElement>('.modal') ?? box).scrollBy(0, ry * 900 * dt);
    for (const i of hit) { if (this.swallow.has(i)) continue; if (i === 1 || i === 9) this.h.back(); else if (i === 0) this.choose(box); else if (i >= 12 && i <= 15) this.go(box, i === 15 ? 1 : i === 14 ? -1 : 0, i === 13 ? 1 : i === 12 ? -1 : 0); }
    this.stepped -= dt; const big = Math.max(Math.abs(lx), Math.abs(ly)); if (big < 0.4) this.stepped = 0; else if (this.stepped <= 0) { this.stepped = 0.22; if (Math.abs(lx) > Math.abs(ly)) this.go(box, Math.sign(lx), 0); else this.go(box, 0, Math.sign(ly)); }
  }
  private letGo() { if (this.m || this.was.size) { this.m = null; this.was = new Set(); this.hold('jump', false); this.hold('charge', false); } }
  /** The panel in front, or the title. */
  private panel(): HTMLElement | null { const M = document.querySelectorAll<HTMLElement>('.modal'); return M.length ? M[M.length - 1]! : document.querySelector<HTMLElement>('#intro'); }
  private choices(box: HTMLElement) { return Array.from(box.querySelectorAll<HTMLElement>(CAN)).filter(e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; }); }
  private light(e: HTMLElement | null) { this.lit?.classList.remove('padlit'); this.lit = e; if (e) { e.classList.add('padlit'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); e.focus?.({ preventScroll: true }); } }
  private first(box: HTMLElement, list: HTMLElement[]) { if (box.scrollHeight > box.clientHeight + 40 && box.matches('.modal')) return list.find(e => !e.matches('.mx') && e.getBoundingClientRect().top >= box.getBoundingClientRect().top) ?? list[0]; return list.find(e => e.matches('.primary') && !e.matches('.tabs *')) ?? list.find(e => !e.matches('.mx')) ?? list[0] ?? null; }
  private go(box: HTMLElement, dx: number, dy: number) {
    const L = this.choices(box); if (!L.length) return; if (!this.lit?.isConnected || !L.includes(this.lit)) { this.light(this.first(box, L)); return; }
    const at = this.lit; if (dx && this.turnValue(at, dx)) return;
    const R = L.map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), i = nextIn(R[L.indexOf(at)], R, dx, dy); if (i >= 0) this.light(L[i]);
  }
  /** Left and right change a list or a slider where it stands; the browser's own pop-up list cannot be opened by a page. */
  private turnValue(e: HTMLElement, by: number) {
    if (e instanceof HTMLSelectElement) { const i = Math.max(0, Math.min(e.options.length - 1, e.selectedIndex + by)); if (i !== e.selectedIndex) { const key = e.dataset.k, box = this.panel(); e.selectedIndex = i; e.dispatchEvent(new Event('change', { bubbles: true })); if (key && !e.isConnected) this.light(box?.isConnected ? box.querySelector<HTMLElement>(`[data-k="${key}"]`) : this.panel()?.querySelector<HTMLElement>(`[data-k="${key}"]`) ?? null); } return true; }
    if (e instanceof HTMLInputElement && e.type === 'range') { if (by > 0) e.stepUp(); else e.stepDown(); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    return false;
  }
  private choose(box: HTMLElement) { const L = this.choices(box); if (!this.lit?.isConnected || !L.includes(this.lit)) { this.light(this.first(box, L)); return; } if (this.lit instanceof HTMLSelectElement) { this.turnValue(this.lit, 1); return; } this.h.press(this.lit); }
}
