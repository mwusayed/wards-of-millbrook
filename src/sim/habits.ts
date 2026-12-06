// Species night and day habits and perception interruption (P17). Pure. Habits change presentation and where ambient
// enemies idle; they add no stat buffs, no spawns and no rewards. Ambient variety uses a derived stream, never the
// gameplay stream.
import { hashString, mulberry32 } from './rng';

export type Habit = 'den' | 'roam' | 'campfire' | 'patrol';
const DEN_FROM = 7, DEN_TO = 17;      // hounds and wolves rest in their dens by day (inclusive start, exclusive end)
const FIRE_FROM = 20, FIRE_TO = 5;    // raiders and bandits keep campfires overnight (wraps midnight)

export function habitFor(kind: string, hour: number): Habit {
  const h = ((hour % 24) + 24) % 24;
  if (kind === 'hound' || kind === 'wolf') return h >= DEN_FROM && h < DEN_TO ? 'den' : 'roam';
  if (kind === 'raider' || kind === 'bandit') return h >= FIRE_FROM || h < FIRE_TO ? 'campfire' : 'patrol';
  return 'patrol';
}

/** Ambient variety for one enemy on one day: derived from its id, kind and day, never from the gameplay stream. */
export function ambientRoll(enemyId: number, kind: string, day: number): number {
  return mulberry32(hashString(`ambient:${kind}:${enemyId}:${day}`))();
}

/** Perception interruption: a hit or a sight always interrupts an idle or resting pose on the same tick, so a sleeping or
 *  den-resting enemy can never conceal an instant hit. */
export function interruptsPose(hit: boolean, sighted: boolean): boolean { return hit || sighted; }
