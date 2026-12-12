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
  const PRIVY = B.LIFE_PRIVY_MIN, WASH = B.LIFE_WASH_MIN;
  // P23: a slow walker's evening drink and short fillers are stretched by its pace, so the steps across the room fit
  const pace = r.pace ?? 1, DRINK = Math.round(B.LIFE_DRINK_HOME_MIN * pace), FILLER = Math.round(B.LIFE_FILLER_MIN * pace);
  const AFTER = Math.round(B.LIFE_AFTER_MOMENT_MIN * pace);
  let t = wake;
  const add = (kind: LifeKind, end: number, anchor: string, from?: string) => {
    if (end <= t) return;
    out.push(from ? { kind, start: t, end, anchor, from } : { kind, start: t, end, anchor }); t = end;
  };
  // a short filler stretches the activity before it, so nobody walks across the room for a minute (a privy visit is never
  // stretched past the usual filler: nobody is hidden longer for walking slowly). P21-P23: in the regions' larger houses
  // (`roomy`) the walk from the privy or basin to the table takes a short filler's time, so a gap under AFTER there is
  // spent at the basin (the wash runs on) or at the door before the privy (the walk home's wait runs on)
  const fill = (kind: LifeKind, end: number, anchor: string) => {
    const lastBlock = out[out.length - 1], use = lastBlock && (lastBlock.kind === 'privy' || lastBlock.kind === 'wash'), gap = end - t;
    const before = out[out.length - 2];
    if (end > t && use && r.roomy && gap < AFTER) {
      if (lastBlock.kind === 'wash') { lastBlock.end = end; t = end; return; }
      if (before?.kind === 'walk') { before.end += gap; lastBlock.start += gap; lastBlock.end += gap; t = end; return; }
    }
    if (end > t && gap < (use ? B.LIFE_FILLER_MIN : FILLER) && lastBlock && lastBlock.kind !== 'walk') { lastBlock.end = end; t = end; } else add(kind, end, anchor);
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
    const at = clamp(D + r.meals[k].at + j(`meal${k}`), t, bed - B.LIFE_MEAL_HOME_MIN - after - DRINK - B.LIFE_MOMENT_SHORTEST);
    fill('rest', at, r.anchors.seat);
    add('meal', at + B.LIFE_MEAL_HOME_MIN, r.meals[k].where);
  });
  add('drink', t + DRINK, r.anchors.seat);
  // P21-P23: the rest after the moment includes the walk back, so it is AFTER long or the moment runs on instead; a slow
  // walker always sits down (AFTER) before a third privy visit rather than walking to it from the doorstep
  const sitFirst = pace > 1 ? AFTER : 0;
  const third = visits >= 3 && bed - t >= B.LIFE_MOMENT_SHORTEST + PRIVY + sitFirst;
  // indoors when any part of the moment falls on a wet or sheltering day: this day's before midnight, the next day's after
  const mEnd = Math.min(t + B.LIFE_MOMENT_MIN, bed - (third ? PRIVY + sitFirst : 0)), midnight = D + 1440;
  const indoors = (t < midnight && (cond.wet || cond.shelter)) || (mEnd > midnight && (next.wet || next.shelter));
  add('moment', mEnd, indoors ? r.moments.wet : dryMoment(r, seed, day));
  const restEnd = bed - (third ? PRIVY : 0);
  if (restEnd > t && restEnd - t < AFTER && out[out.length - 1].kind === 'moment') { out[out.length - 1].end = restEnd; t = restEnd; }
  else add('rest', restEnd, r.anchors.seat);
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
  staggerHouseholds(plans, rs);
  nightAroundMornings(plans, rs, seed, day, next);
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

/** P21-P23: housemates (`shared`) share one privy and one basin. Where two would use the same one at once, one waits
 *  for the other: its visit, with the wash or privy run on from it, moves to start when the other's ends; the minutes
 *  come from the next rest, homework, moment or sleep, and the block before runs on (a lie-in at the day's start, a
 *  minute more at the table, waiting at the door on the way home). Where the later visit cannot move, the earlier one
 *  moves after it, then either one moves before the other (the block before it gives the minutes). A clash none of
 *  these fits is left to the queue at the door (LifeDriver). Pure; households without `shared` are never touched. */
function staggerHouseholds(plans: Record<string, LifeBlock[]>, rs: ResidentRoutine[]) {
  const homes = new Map<string, ResidentRoutine[]>();
  for (const r of rs) if (r.shared) homes.set(r.household, [...(homes.get(r.household) ?? []), r]);
  const isUse = (b: LifeBlock | undefined) => !!b && (b.kind === 'privy' || b.kind === 'wash');
  const atWork = (b: LifeBlock) => b.kind === 'work' || b.kind === 'walk' || b.anchor.startsWith('stop:') || b.anchor.startsWith('pin:');
  const flex = (b: LifeBlock, d: number, r: ResidentRoutine) => (b.kind === 'sleep' || b.kind === 'rest' || b.kind === 'homework' || b.kind === 'moment') && !b.anchor.startsWith('chat:')
    && b.end - b.start - d >= (b.kind === 'moment' ? B.LIFE_MOMENT_SHORTEST : b.kind === 'sleep' ? 2 * B.LIFE_FILLER_MIN : Math.round(B.LIFE_AFTER_MOMENT_MIN * (r.pace ?? 1)));   // what is left is still worth walking to
  const run = (p: LifeBlock[], i: number) => { let a = i, z = i; while (isUse(p[a - 1])) a--; while (isUse(p[z + 1])) z++; return [a, z]; };
  // the visit's run moves d later: the blocks after it shift up to the first that can give d minutes
  const later = (plan: LifeBlock[], i: number, d: number, r: ResidentRoutine): LifeBlock[] | null => {
    const p = plan.map(b => ({ ...b })), [a, z] = run(p, i);
    let k = z + 1;
    for (; k < p.length && !flex(p[k], d, r); k++) if (atWork(p[k])) return null;
    if (k >= p.length) return null;
    for (let x = a; x < k; x++) { p[x].start += d; p[x].end += d; }
    p[k].start += d;
    if (a === 0) { p.unshift({ kind: 'sleep', start: plan[0].start, end: plan[0].start + d, anchor: r.anchors.bed }); return p; }
    const before = p[a - 1];
    if (before.kind === 'work' || before.anchor.startsWith('stop:') || (before.kind === 'walk' && before.anchor !== r.anchors.door)) return null;
    before.end += d;
    return p;
  };
  // the visit's run moves d earlier: the block before it gives the minutes, the block after it starts sooner
  const earlier = (plan: LifeBlock[], i: number, d: number, r: ResidentRoutine): LifeBlock[] | null => {
    const p = plan.map(b => ({ ...b })), [a, z] = run(p, i), before = p[a - 1], after = p[z + 1];
    if (!before || !flex(before, d, r) || !after || after.kind === 'work' || after.anchor.startsWith('stop:')) return null;
    before.end -= d;
    for (let x = a; x <= z; x++) { p[x].start -= d; p[x].end -= d; }
    after.start -= d;
    return p;
  };
  for (const hs of homes.values()) {
    if (hs.length < 2) continue;
    const left = new Set<string>();
    for (let guard = 0; guard < 40; guard++) {
      type U = { r: ResidentRoutine; i: number; b: LifeBlock };
      const uses: U[] = [];
      for (const r of hs) plans[r.id].forEach((b, i) => { if (isUse(b)) uses.push({ r, i, b }); });
      uses.sort((x, y) => x.b.start - y.b.start || (x.r.id < y.r.id ? -1 : 1));
      let clash: [U, U] | null = null;
      for (let x = 0; x < uses.length && !clash; x++) for (let y = x + 1; y < uses.length; y++) {
        const e = uses[x], l = uses[y];
        if (l.b.start >= e.b.end) break;
        if (e.r !== l.r && e.b.anchor === l.b.anchor && !left.has(`${e.r.id}${e.b.start}|${l.r.id}${l.b.start}`)) { clash = [e, l]; break; }
      }
      if (!clash) break;
      const [e, l] = clash;
      const tries: [ResidentRoutine, () => LifeBlock[] | null][] = [
        [l.r, () => later(plans[l.r.id], l.i, e.b.end - l.b.start, l.r)],
        [e.r, () => later(plans[e.r.id], e.i, l.b.end - e.b.start, e.r)],
        [l.r, () => earlier(plans[l.r.id], l.i, l.b.end - e.b.start, l.r)],
        [e.r, () => earlier(plans[e.r.id], e.i, e.b.end - l.b.start, e.r)],
      ];
      let done = false;
      for (const [r, f] of tries) { const p = f(); if (p) { plans[r.id] = p; done = true; break; } }
      if (!done) left.add(`${e.r.id}${e.b.start}|${l.r.id}${l.b.start}`);
    }
  }
}

/** P21-P23: a housemate's night privy visit (planned with this day) against the others' next morning (planned with the
 *  next day, after its own household pass, which never moves a night visit): where they meet, the night visit moves
 *  earlier, else later, within its night (clear of LIFE_NIGHT_QUIET, an hour from going to bed and from waking), else
 *  it is skipped (the sleep runs through; the day keeps its other visits). The next morning is planned with `next`
 *  for both days: a morning does not depend on the weather. */
function nightAroundMornings(plans: Record<string, LifeBlock[]>, rs: ResidentRoutine[], seed: number, day: number, next: LifeCond) {
  const homes = new Map<string, ResidentRoutine[]>();
  for (const r of rs) if (r.shared) homes.set(r.household, [...(homes.get(r.household) ?? []), r]);
  const D = day * 1440, qs = D + 1440 + B.LIFE_NIGHT_QUIET[0], qe = D + 1440 + B.LIFE_NIGHT_QUIET[1];
  for (const hs of homes.values()) {
    if (hs.length < 2) continue;
    const tomorrow: Record<string, LifeBlock[]> = {};
    for (const r of hs) tomorrow[r.id] = planDay(r, seed, day + 1, next, next);
    staggerHouseholds(tomorrow, hs);
    for (const r of hs) {
      const p = plans[r.id], i = p.findIndex((b, k) => b.kind === 'privy' && p[k - 1]?.kind === 'sleep' && p[k + 1]?.kind === 'sleep');
      if (i < 0) continue;
      const others = hs.filter(o => o !== r).flatMap(o => [...tomorrow[o.id], ...plans[o.id]].filter(b => b.anchor === p[i].anchor));
      const free = (s: number, e: number) => others.every(b => e <= b.start || b.end <= s)
        && s >= p[i - 1].start + 60 && e <= p[i + 1].end - 60 && (e <= qs || s >= qe);
      const len = p[i].end - p[i].start;
      if (free(p[i].start, p[i].end)) continue;
      const starts = [...others.map(b => b.start - len), ...others.map(b => b.end)].sort((x, y) => Math.abs(x - p[i].start) - Math.abs(y - p[i].start) || x - y);
      const at = starts.find(s => free(s, s + len));
      if (at !== undefined) { p[i - 1].end = at; p[i] = { ...p[i], start: at, end: at + len }; p[i + 1].start = at + len; continue; }
      p.splice(i - 1, 3, { kind: 'sleep', start: p[i - 1].start, end: p[i + 1].end, anchor: p[i - 1].anchor });
    }
  }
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
