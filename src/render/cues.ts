// Stage B (P11): residents' quiet sound cues, bounded (pure: no three.js, audio or DOM). The life drivers name each
// occurrence (a creak at one sit-down, the third snore of a night); the game plays a cue only close by, through a gate
// that lets each occurrence through once and only a few a second, so no cue can repeat frame after frame.
import * as B from '../sim/balance';
import { hashString, mulberry32 } from '../sim/rng';

export type CueKind = 'snore' | 'splash' | 'creak' | 'latch' | 'clink';
const FORGET_S = 120;

/** Lets each cue id through once (remembered for 120 s) and at most `maxPerSecond` cues in any one second. A cue held
 *  back for the rate is not remembered, so it may still play a moment later. */
export class CueGate {
  private seen = new Map<string, number>();
  private recent: number[] = [];
  constructor(readonly maxPerSecond: number) {}
  allow(id: string, now: number): boolean {
    for (const [k, at] of this.seen) if (now - at >= FORGET_S) this.seen.delete(k);
    if (this.seen.has(id)) return false;
    this.recent = this.recent.filter(at => now - at < 1);
    if (this.recent.length >= this.maxPerSecond) return false;
    this.seen.set(id, now); this.recent.push(now);
    return true;
  }
}

/** How loud a cue is at `d` metres: 1 at the source, falling to 0 at its radius (snores 4 m, the rest 6 m). */
export function cueVolume(kind: CueKind, d: number): number {
  const r = kind === 'snore' ? B.LIFE_CUE_RADIUS.snore : B.LIFE_CUE_RADIUS.other;
  return d >= r ? 0 : 1 - d / r;
}

/** A sleeper's breath, in seconds: 3.5 to 5, the same every night for each resident. */
export const snorePeriod = (id: string) => 3.5 + 1.5 * mulberry32(hashString(`snore:${id}`))();
