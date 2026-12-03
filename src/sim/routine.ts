// Stage B: deterministic resident day planner (pure TS: no three, PlayCanvas or DOM).
// A day plan runs from one waking to the next and is rebuilt from (save seed, day, resident) alone, so a reload at any
// minute finds the same activity without new save fields. Each decision draws its own number (lifeRand), never
// Math.random or the gameplay stream, so planning cannot shift combat or cosmetic randomness.
import * as B from './balance';
import { hashString, mulberry32 } from './rng';
import type { ResidentRoutine } from './residents';

export type LifeKind = 'sleep' | 'privy' | 'wash' | 'meal' | 'drink' | 'work' | 'homework' | 'walk' | 'moment' | 'rest';
/** One activity from `start` to `end` (absolute game minutes) at `anchor`; a walk goes from `from` to `anchor`. */
export interface LifeBlock { kind: LifeKind; start: number; end: number; anchor: string; from?: string }
/** What the day is like: wet weather or a sheltering night keeps the optional moment indoors. */
export interface LifeCond { wet: boolean; shelter: boolean }

/** A number in [0, 1) for one decision. Keyed, not sequential: adding a decision never changes another one. */
export function lifeRand(seed: number, day: number, id: string, key: string): number {
  return mulberry32(hashString(`life:${seed}:${day}:${id}:${key}`))();
}
const jitter = (seed: number, day: number, id: string, key: string) => Math.round((lifeRand(seed, day, id, key) * 2 - 1) * B.LIFE_JITTER);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

/** When the resident wakes on `day` (absolute game minutes). */
export const wakeAt = (r: ResidentRoutine, seed: number, day: number) => day * 1440 + r.wake + jitter(seed, day, r.id, 'wake');

/** The plan from waking on `day` to waking on `day + 1`: back-to-back blocks, the work window held for its whole length. */
export function planDay(r: ResidentRoutine, seed: number, day: number, cond: LifeCond): LifeBlock[] {
  const D = day * 1440, out: LifeBlock[] = [], j = (key: string) => jitter(seed, day, r.id, key);
  const wake = wakeAt(r, seed, day), nextWake = wakeAt(r, seed, day + 1), bed = D + r.bed + j('bed');
  const workFrom = D + r.work.from, workTo = D + r.work.to, depart = workFrom - r.commute - B.LIFE_DEPART_MARGIN;
  const [vMin, vMax] = B.LIFE_PRIVY_VISITS, visits = vMin + Math.floor(lifeRand(seed, day, r.id, 'privy') * (vMax - vMin + 1));
  let t = wake;
  const add = (kind: LifeKind, end: number, anchor: string, from?: string) => {
    if (end <= t) return;
    out.push(from ? { kind, start: t, end, anchor, from } : { kind, start: t, end, anchor }); t = end;
  };
  // a short filler stretches the activity before it, so nobody walks across the room for a minute
  const fill = (kind: LifeKind, end: number, anchor: string) => {
    const last = out[out.length - 1];
    if (end > t && end - t < B.LIFE_FILLER_MIN && last && last.kind !== 'walk') { last.end = end; t = end; } else add(kind, end, anchor);
  };

  // Morning at home: privy, wash, breakfast, then work at home until it is time to leave.
  add('privy', t + B.LIFE_PRIVY_MIN, r.anchors.privy);
  add('wash', t + B.LIFE_WASH_MIN, r.anchors.wash);
  const breakfast = clamp(D + r.meals[0].at + j('meal0'), t, depart - B.LIFE_MEAL_HOME_MIN);
  fill('homework', breakfast, r.homework);
  add('meal', breakfast + B.LIFE_MEAL_HOME_MIN, r.meals[0].where);
  fill('homework', depart, r.homework);
  add('walk', depart + r.commute, r.work.anchor, r.anchors.door);

  // The protected work window: the midday meal and a drink are taken in place.
  const noon = clamp(D + r.meals[1].at + j('meal1'), workFrom, workTo - B.LIFE_MEAL_WORK_MIN - B.LIFE_DRINK_WORK_MIN);
  const drink = clamp(D + r.workDrink.at + j('drink'), noon + B.LIFE_MEAL_WORK_MIN, workTo - B.LIFE_DRINK_WORK_MIN);
  add('work', noon, r.work.anchor);
  add('meal', noon + B.LIFE_MEAL_WORK_MIN, r.meals[1].where);
  add('work', drink, r.work.anchor);
  add('drink', drink + B.LIFE_DRINK_WORK_MIN, r.workDrink.where);
  add('work', workTo, r.work.anchor);
  add('walk', workTo + r.commute, r.anchors.door, r.work.anchor);

  // Evening at home: privy, supper (waiting at the table if home early), a drink, the optional moment, bed.
  add('privy', t + B.LIFE_PRIVY_MIN, r.anchors.privy);
  const supper = clamp(D + r.meals[2].at + j('meal2'), t, bed - B.LIFE_MEAL_HOME_MIN - B.LIFE_DRINK_HOME_MIN - B.LIFE_MOMENT_SHORTEST);
  fill('rest', supper, r.anchors.seat);
  add('meal', supper + B.LIFE_MEAL_HOME_MIN, r.meals[2].where);
  add('drink', t + B.LIFE_DRINK_HOME_MIN, r.anchors.seat);
  const third = visits >= 3 && bed - t >= B.LIFE_MOMENT_SHORTEST + B.LIFE_PRIVY_MIN;
  add('moment', Math.min(t + B.LIFE_MOMENT_MIN, bed - (third ? B.LIFE_PRIVY_MIN : 0)), cond.wet || cond.shelter ? r.moments.wet : r.moments.dry);
  fill('rest', bed - (third ? B.LIFE_PRIVY_MIN : 0), r.anchors.seat);
  if (third) add('privy', bed, r.anchors.privy);

  // Night: one seeded privy visit on four-visit days, kept clear of 01:30-02:30 and of bed and waking by an hour.
  if (visits >= 4) {
    const lo = bed + 60, hi = nextWake - 60 - B.LIFE_PRIVY_MIN, qs = D + 1440 + B.LIFE_NIGHT_QUIET[0] - B.LIFE_PRIVY_MIN, qe = D + 1440 + B.LIFE_NIGHT_QUIET[1];
    const a = Math.max(0, Math.min(qs, hi) - lo), b = Math.max(0, hi - Math.max(qe, lo));
    if (a + b > 0) {
      const u = Math.floor(lifeRand(seed, day, r.id, 'nightPrivy') * (a + b)), at = u < a ? lo + u : Math.max(qe, lo) + (u - a);
      add('sleep', at, r.anchors.bed);
      add('privy', at + B.LIFE_PRIVY_MIN, r.anchors.privy);
    }
  }
  add('sleep', nextWake, r.anchors.bed);
  return out;
}

/** The block at a given minute, found from the clock alone (the reload checkpoint). `cond` gives each day's conditions. */
export function blockAt(r: ResidentRoutine, seed: number, minutes: number, cond: (day: number) => LifeCond): LifeBlock {
  const today = Math.floor(minutes / 1440), day = minutes < wakeAt(r, seed, today) ? today - 1 : today;
  const plan = planDay(r, seed, day, cond(day));
  return plan.find(b => b.start <= minutes && minutes < b.end) ?? plan[plan.length - 1];
}
