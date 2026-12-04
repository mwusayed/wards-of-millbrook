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

/** The plan from waking on `day` to waking on `day + 1`: back-to-back blocks, every work window held for its whole
 *  length. Between consecutive windows the resident walks at the boundary, as the source walker does. */
export function planDay(r: ResidentRoutine, seed: number, day: number, cond: LifeCond): LifeBlock[] {
  const D = day * 1440, out: LifeBlock[] = [], j = (key: string) => jitter(seed, day, r.id, key);
  const W = r.work, first = W[0], last = W[W.length - 1];
  const wake = wakeAt(r, seed, day), nextWake = wakeAt(r, seed, day + 1), bed = D + r.bed + j('bed');
  const workFrom = D + first.from, workTo = D + last.to, depart = workFrom - first.walk - B.LIFE_DEPART_MARGIN;
  const [vMin, vMax] = B.LIFE_PRIVY_VISITS, visits = vMin + Math.floor(lifeRand(seed, day, r.id, 'privy') * (vMax - vMin + 1));
  const fillKind: LifeKind = r.homework ? 'homework' : 'rest', fillAt = r.homework ?? r.anchors.seat;
  let t = wake;
  const add = (kind: LifeKind, end: number, anchor: string, from?: string) => {
    if (end <= t) return;
    out.push(from ? { kind, start: t, end, anchor, from } : { kind, start: t, end, anchor }); t = end;
  };
  // a short filler stretches the activity before it, so nobody walks across the room for a minute
  const fill = (kind: LifeKind, end: number, anchor: string) => {
    const lastBlock = out[out.length - 1];
    if (end > t && end - t < B.LIFE_FILLER_MIN && lastBlock && lastBlock.kind !== 'walk') { lastBlock.end = end; t = end; } else add(kind, end, anchor);
  };
  const windowOf = (at: number) => W.find(w => at >= w.from && at < w.to);

  // Morning at home: privy, wash, breakfast, then work at home (or sit at the table) until it is time to leave.
  add('privy', t + B.LIFE_PRIVY_MIN, r.anchors.privy);
  add('wash', t + B.LIFE_WASH_MIN, r.anchors.wash);
  const breakfast = clamp(D + r.meals[0].at + j('meal0'), t, depart - B.LIFE_MEAL_HOME_MIN);
  fill(fillKind, breakfast, fillAt);
  add('meal', breakfast + B.LIFE_MEAL_HOME_MIN, r.meals[0].where);
  fill(fillKind, depart, fillAt);
  add('walk', depart + first.walk, first.anchor, r.anchors.door);

  // The protected work windows: meals and drinks whose time falls in a window are taken there, in place.
  type Item = { kind: LifeKind; at: number; key: string; dur: number };
  W.forEach((w, i) => {
    if (i > 0) add('walk', D + w.from + w.walk, w.anchor, W[i - 1].anchor);
    const items: Item[] = [];
    for (const k of [1, 2]) if (windowOf(r.meals[k].at) === w) items.push({ kind: 'meal', at: r.meals[k].at, key: `meal${k}`, dur: B.LIFE_MEAL_WORK_MIN });
    r.drinks.forEach((d, k) => { if (windowOf(d.at) === w) items.push({ kind: 'drink', at: d.at, key: k ? `drink${k}` : 'drink', dur: B.LIFE_DRINK_WORK_MIN }); });
    items.sort((a, b) => a.at - b.at);
    items.forEach((it, k) => {
      const rest = items.slice(k).reduce((n, x) => n + x.dur, 0), s = clamp(D + it.at + j(it.key), t, D + w.to - rest);
      add('work', s, w.anchor);
      add(it.kind, s + it.dur, w.anchor);
    });
    add('work', D + w.to, w.anchor);
  });
  add('walk', workTo + r.walkHome, r.anchors.door, last.anchor);

  // Evening at home: privy, supper (waiting at the table if home early), a drink, the optional moment, bed.
  add('privy', t + B.LIFE_PRIVY_MIN, r.anchors.privy);
  const suppers = [1, 2].filter(k => !windowOf(r.meals[k].at));
  suppers.forEach((k, n) => {
    const after = (suppers.length - 1 - n) * B.LIFE_MEAL_HOME_MIN;
    const at = clamp(D + r.meals[k].at + j(`meal${k}`), t, bed - B.LIFE_MEAL_HOME_MIN - after - B.LIFE_DRINK_HOME_MIN - B.LIFE_MOMENT_SHORTEST);
    fill('rest', at, r.anchors.seat);
    add('meal', at + B.LIFE_MEAL_HOME_MIN, r.meals[k].where);
  });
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
