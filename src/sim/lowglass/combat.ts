// The Weight of Rain, E01: what a blow does. One order for every hit: a dodge first, then Return Plate (MX03), then Stone Ward,
// then difficulty. Pure: the caller says who struck, from where and with what, and applies the answer once.
import { rayClear } from './fork';
import type { Box2 } from './rooms';
import type { P3 } from './travel';
export const PLATE = { active: 24, perfect: 6, arc: 110, absorb: 18, back: 16, breath: 5 } as const;
/** `from`: where it came from on the floor, or null when it has no side. `area`: a floor pulse, a slam, a fall: no plate stops
 *  it. `light`: a perfect plate throws the striker off. `returned`: already sent back once. */
export interface Hit { token: string; amount: number; from: [number, number] | null; kind: 'melee' | 'bolt' | 'area'; light: boolean; returned?: boolean }
/** The square brass fan. It faces the way you faced when it went up, and answers one hit. */
export class Plate {
  private at = -1e9; private yaw = 0; private spent = true;
  raise(tick: number, yaw: number) { this.at = tick; this.yaw = yaw; this.spent = false; }
  drop() { this.spent = true; }
  /** Ticks 1 to 6 after it lands are perfect, 7 to 24 late. */
  state(tick: number): 'perfect' | 'late' | null { const a = tick - this.at; return this.spent || a < 1 || a > PLATE.active ? null : a <= PLATE.perfect ? 'perfect' : 'late'; }
  covers(me: readonly [number, number], from: readonly [number, number]): boolean { const dx = from[0] - me[0], dz = from[1] - me[1], l = Math.hypot(dx, dz); return l < 1e-6 || (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / l >= Math.cos(PLATE.arc / 2 * Math.PI / 180); }
  /** Whole ticks left, for the drawing. */
  left(tick: number) { return this.state(tick) ? PLATE.active - (tick - this.at) : 0; }
}
export interface Defence { dodging: boolean; plate: Plate | null; ward: number; /** the game's own damage-taken multiplier */ taken: number }
export interface Answer { outcome: 'dodged' | 'perfect' | 'late' | 'hit'; /** taken off by the plate, then by the ward */ plate: number; ward: number; /** what reaches you, after difficulty, not rounded */ taken: number; interrupt: boolean; /** damage of the bolt sent back, 0 for none */ reflect: number }
export function resolve(h: Hit, tick: number, me: readonly [number, number], d: Defence): Answer {
  const out: Answer = { outcome: 'hit', plate: 0, ward: 0, taken: 0, interrupt: false, reflect: 0 }; if (d.dodging) return { ...out, outcome: 'dodged' };
  let left = h.amount; const st = h.kind !== 'area' && h.from && d.plate?.covers(me, h.from) ? d.plate.state(tick) : null;
  if (st) {
    d.plate!.drop();
    if (st === 'perfect' && (h.kind === 'bolt' || h.light)) return { ...out, outcome: 'perfect', plate: h.amount, interrupt: h.kind === 'melee', reflect: h.kind === 'bolt' && !h.returned ? PLATE.back : 0 };
    out.outcome = 'late'; out.plate = Math.min(PLATE.absorb, left); left -= out.plate;
  }
  out.ward = Math.min(d.ward, left); left -= out.ward; out.taken = left * d.taken; return out;
}
/** Whether a swing or a leap lands: in reach, in front of the striker, and nothing solid between the two at chest height. */
export function struck(from: P3, to: P3, yaw: number, reach: number, solids: readonly Box2[]): boolean {
  const dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz); if (l > reach) return false;
  if (l > 1e-6 && (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / l <= 0.3) return false;
  return rayClear(solids, [from[0], from[1] + 0.8, from[2]], [to[0], to[1] + 0.9, to[2]]);
}
