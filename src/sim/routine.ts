// Stage B: deterministic resident day planner (pure TS: no three, PlayCanvas or DOM).
// A day plan runs from one waking to the next and is rebuilt from (save seed, day, resident) alone, so a reload at any
// minute finds the same activity without new save fields. Each decision draws its own number (lifeRand), never
// Math.random or the gameplay stream, so planning cannot shift combat or cosmetic randomness.
import * as B from './balance';
import { hashString, mulberry32 } from './rng';
import { NEIGHBOURS, type ResidentRoutine } from './residents';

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
/** `next` is the following day's conditions (default: this day's). The optional moment is indoors when any part of it
 *  falls on a wet or sheltering day, so the night role's moment the morning after his shift, and a late moment running
 *  past midnight, stay indoors when the next day is wet (P12). */
export function planDay(r: ResidentRoutine, seed: number, day: number, cond: LifeCond, next: LifeCond = cond): LifeBlock[] {
  const D = day * 1440, out: LifeBlock[] = [], j = (key: string) => jitter(seed, day, r.id, key);
  const W = r.work, first = W[0], last = W[W.length - 1];
  const wake = wakeAt(r, seed, day), nextWake = wakeAt(r, seed, day + 1), bed = D + r.bed + j('bed');
  const workFrom = D + first.from, workTo = D + last.to, depart = workFrom - first.walk - B.LIFE_DEPART_MARGIN;
  const [vMin, vMax] = B.LIFE_PRIVY_VISITS, visits = vMin + Math.floor(lifeRand(seed, day, r.id, 'privy') * (vMax - vMin + 1));
  const fillKind: LifeKind = r.homework ? 'homework' : 'rest', fillAt = r.homework ?? r.anchors.seat;
  // P21-P23: housemates on similar hours get twice the time at the shared privy and basin (one may wait for the other)
  const PRIVY = r.shared ? 2 * B.LIFE_PRIVY_MIN : B.LIFE_PRIVY_MIN, WASH = r.shared ? 2 * B.LIFE_WASH_MIN : B.LIFE_WASH_MIN;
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
  add('privy', t + PRIVY, r.anchors.privy);
  add('wash', t + WASH, r.anchors.wash);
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
  add('privy', t + PRIVY, r.anchors.privy);
  const suppers = [1, 2].filter(k => !windowOf(r.meals[k].at));
  suppers.forEach((k, n) => {
    const after = (suppers.length - 1 - n) * B.LIFE_MEAL_HOME_MIN;
    const at = clamp(D + r.meals[k].at + j(`meal${k}`), t, bed - B.LIFE_MEAL_HOME_MIN - after - B.LIFE_DRINK_HOME_MIN - B.LIFE_MOMENT_SHORTEST);
    fill('rest', at, r.anchors.seat);
    add('meal', at + B.LIFE_MEAL_HOME_MIN, r.meals[k].where);
  });
  add('drink', t + B.LIFE_DRINK_HOME_MIN, r.anchors.seat);
  const third = visits >= 3 && bed - t >= B.LIFE_MOMENT_SHORTEST + PRIVY;
  // indoors when any part of the moment falls on a wet or sheltering day: this day's before midnight, the next day's after
  const mEnd = Math.min(t + B.LIFE_MOMENT_MIN, bed - (third ? PRIVY : 0)), midnight = D + 1440;
  const indoors = (t < midnight && (cond.wet || cond.shelter)) || (mEnd > midnight && (next.wet || next.shelter));
  add('moment', mEnd, indoors ? r.moments.wet : dryMoment(r, seed, day));
  fill('rest', bed - (third ? PRIVY : 0), r.anchors.seat);
  if (third) add('privy', bed, r.anchors.privy);

  // Night: one seeded privy visit on four-visit days, kept clear of 01:30-02:30 and of bed and waking by an hour.
  if (visits >= 4) {
    const lo = bed + 60, hi = nextWake - 60 - PRIVY, qs = D + 1440 + B.LIFE_NIGHT_QUIET[0] - PRIVY, qe = D + 1440 + B.LIFE_NIGHT_QUIET[1];
    const a = Math.max(0, Math.min(qs, hi) - lo), b = Math.max(0, hi - Math.max(qe, lo));
    if (a + b > 0) {
      const u = Math.floor(lifeRand(seed, day, r.id, 'nightPrivy') * (a + b)), at = u < a ? lo + u : Math.max(qe, lo) + (u - a);
      add('sleep', at, r.anchors.bed);
      add('privy', at + PRIVY, r.anchors.privy);
    }
  }
  add('sleep', nextWake, r.anchors.bed);
  return out;
}

/** The day's dry-weather moment: the doorstep, or one of the resident's extra moments (a bench nap), seeded. */
function dryMoment(r: ResidentRoutine, seed: number, day: number): string {
  const all = r.moments.extra?.length ? [r.moments.dry, ...r.moments.extra] : null;
  return all ? all[Math.floor(lifeRand(seed, day, r.id, 'moment') * all.length)] : r.moments.dry;
}

/** Every resident's plan for `day` (planDay), then the town-level pass (P11): neighbours whose dry-day moments overlap
 *  by LIFE_CHAT_MIN or more are paired with chance LIFE_CHAT_CHANCE, in a seeded order, each resident in one pair at
 *  most. The chat takes the start of the overlap for at most LIFE_CHAT_MAX minutes, at anchor `chat:<a>+<b>` (ids
 *  sorted), with the same times in both plans; the rest of each moment is rest at home. Pure in (seed, day, cond). */
export function townPlans(rs: ResidentRoutine[], seed: number, day: number, cond: LifeCond, next: LifeCond = cond): Record<string, LifeBlock[]> {
  const plans: Record<string, LifeBlock[]> = {};
  for (const r of rs) plans[r.id] = planDay(r, seed, day, cond, next);
  if (cond.wet || cond.shelter) return plans;
  const near = new Set(NEIGHBOURS.map(([a, b]) => [a, b].sort().join('|')));
  const moment = (id: string) => plans[id].find(b => b.kind === 'moment')!;
  const cands: { a: ResidentRoutine; b: ResidentRoutine; from: number; to: number; order: number; key: string }[] = [];
  const sorted = [...rs].sort((x, y) => (x.id < y.id ? -1 : 1));
  for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) {
    const a = sorted[i], b = sorted[j];
    if (!near.has([a.household, b.household].sort().join('|'))) continue;
    const ma = moment(a.id), mb = moment(b.id), from = Math.max(ma.start, mb.start), to = Math.min(ma.end, mb.end);
    if (ma.anchor === a.moments.wet || mb.anchor === b.moments.wet) continue;   // indoors (the next day is wet or sheltering)
    if (to - from < B.LIFE_CHAT_MIN) continue;
    const key = `${a.id}+${b.id}`;
    cands.push({ a, b, from, to, order: lifeRand(seed, day, key, 'chatOrder'), key });
  }
  cands.sort((x, y) => x.order - y.order || (x.key < y.key ? -1 : 1));   // seeded order; ties by the pair's ids
  const taken = new Set<string>();
  for (const c of cands) {
    if (taken.has(c.a.id) || taken.has(c.b.id) || lifeRand(seed, day, c.key, 'chat') >= B.LIFE_CHAT_CHANCE) continue;
    taken.add(c.a.id); taken.add(c.b.id);
    const end = Math.min(c.to, c.from + B.LIFE_CHAT_MAX), anchor = `chat:${c.key}`;
    plans[c.a.id] = withChat(plans[c.a.id], c.a, c.from, end, anchor);
    plans[c.b.id] = withChat(plans[c.b.id], c.b, c.from, end, anchor);
  }
  return plans;
}

/** The plan with its moment replaced by rest at home, the chat, and rest at home. A rest shorter than LIFE_FILLER_MIN
 *  joins the activity beside it (the drink before, the activity after), never the chat, whose times both plans share. */
function withChat(plan: LifeBlock[], r: ResidentRoutine, from: number, end: number, anchor: string): LifeBlock[] {
  const out = plan.map(b => ({ ...b })), i = out.findIndex(b => b.kind === 'moment'), m = out[i];
  const rest = (s: number, e: number): LifeBlock => ({ kind: 'rest', start: s, end: e, anchor: r.anchors.seat });
  const mid: LifeBlock[] = [];
  if (from > m.start) mid.push(rest(m.start, from));
  mid.push({ kind: 'moment', start: from, end, anchor });
  if (end < m.end) mid.push(rest(end, m.end));
  out.splice(i, 1, ...mid);
  let c = out.findIndex(b => b.anchor === anchor);
  const same = (x: LifeBlock | undefined, y: LifeBlock) => !!x && x.kind === y.kind && x.anchor === y.anchor && !x.from && !y.from;
  const before = out[c - 1];
  if (from > m.start && before) {                                 // the rest before the chat
    const prev = out[c - 2];
    if (prev && (same(prev, before) || before.end - before.start < B.LIFE_FILLER_MIN && prev.kind !== 'walk')) { prev.end = before.end; out.splice(c - 1, 1); c--; }
  }
  const after = out[c + 1];
  if (end < m.end && after) {                                     // the rest after the chat
    const next = out[c + 2];
    if (next && (same(next, after) || after.end - after.start < B.LIFE_FILLER_MIN && next.kind !== 'walk')) { next.start = after.start; out.splice(c + 1, 1); }
  }
  return out;
}

/** The town's plans for each day, made once per (seed, day, conditions) and shared by every resident's driver, so the
 *  two partners of a chat always read the same pairing. A cache only: everything is rebuilt from the clock and seed. */
export class TownPlanner {
  private cache = new Map<string, Record<string, LifeBlock[]>>();
  constructor(readonly rs: ResidentRoutine[]) {}
  plans(seed: number, day: number, cond: LifeCond, next: LifeCond = cond): Record<string, LifeBlock[]> {
    const key = `${seed}:${day}:${+cond.wet}${+cond.shelter}${+next.wet}${+next.shelter}`;
    let p = this.cache.get(key);
    if (!p) { p = townPlans(this.rs, seed, day, cond, next); this.cache.set(key, p); if (this.cache.size > 8) this.cache.delete(this.cache.keys().next().value!); }
    return p;
  }
}

/** The block at a given minute, found from the clock alone (the reload checkpoint). `cond` gives each day's conditions;
 *  each day is planned with its own and the next day's. */
export function blockAt(r: ResidentRoutine, seed: number, minutes: number, cond: (day: number) => LifeCond): LifeBlock {
  const today = Math.floor(minutes / 1440), day = minutes < wakeAt(r, seed, today) ? today - 1 : today;
  const plan = planDay(r, seed, day, cond(day), cond(day + 1));
  return plan.find(b => b.start <= minutes && minutes < b.end) ?? plan[plan.length - 1];
}
