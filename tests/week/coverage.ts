// Stage B (P12): reads a seven-day trace from playcanvas/tests/week.cjs (or a fixture's day slice) and checks what town
// life actually did, against the game's own data: completed activities and the spots they used, beds at 02:00, private
// acts in private spots, washing only after waking, and stalls. Pure: no browser, no three.js scene.
import { readFileSync } from 'node:fs';
import { ROUTINES as TOWN_ROUTINES, EAST_ROUTINES, WEST_ROUTINES, SOUTH_ROUTINES, type ResidentRoutine } from '../../src/sim/residents';
import { EAST_HOMES, EAST_FLOORS as EAST_ONLY } from '../../src/render/east-homes';
import { WEST_HOMES, WEST_FLOORS, SOUTH_HOMES, SOUTH_FLOORS } from '../../src/render/region-homes';
/** P21-P23: every regional floor (the name kept from P21). */
const EAST_FLOORS = { ...EAST_ONLY, ...WEST_FLOORS, ...SOUTH_FLOORS };
import type { HomeLayout } from '../../src/render/homekit';
import { wakeAt } from '../../src/sim/routine';
import { HOMES as TOWN_HOMES, PUBLIC_SPOTS, townColliders } from '../../src/render/town-homes';
/** P21: every region's residents and homes (Millbrook's and the Eastern Reach's). */
const ROUTINES: Record<string, ResidentRoutine> = { ...TOWN_ROUTINES, ...EAST_ROUTINES, ...WEST_ROUTINES, ...SOUTH_ROUTINES };
const HOMES: Record<string, HomeLayout> = { ...TOWN_HOMES, ...EAST_HOMES, ...WEST_HOMES, ...SOUTH_HOMES };
import type { HomeSpot } from '../../src/render/homekit';
import { buildGrid, findPath, type NavBox, type NavGrid } from '../../src/sim/nav';
import * as Bal from '../../src/sim/balance';

export interface LifeEvent { minute: number; kind: string; anchor: string; ok: boolean; x: number; z: number; why?: string; start?: number }
export interface Trace {
  seed: number; gameSeed: number; start: number; end: number; firstDay?: number; nDays?: number;
  days: { day: number; weather: string; wet: boolean; gate: boolean }[];
  ids: string[]; life: string[];
  samples: number[][][];                                   // [minute - start][walker] = [x, z, posed, hidden, present, kind, anchor, phase]
  codes: { kind: string[]; anchor: string[]; phase: string[] };
  stalls: { id: string; hour: number; seconds: number }[];
  events: Record<string, LifeEvent[]>; navFails: Record<string, unknown[]>;
  pinned: string[]; errors: string[];
  /** a fixture's slice: every plan day in it counts under this kind instead of the weather's */
  slice?: 'rain' | 'gate' | 'pinned';
  /** every walker's source stops as the game ran them (after alignStops), for the quest-access check */
  stops?: Record<string, SourceStop[]>;
  /** a gate slice: the minute the gate attack began (moments after it must be indoors) */
  gateFrom?: number;
  /** a fixture's live quest pins: the minute each resident's pin took hold (they keep the source schedule from then) */
  pinFrom?: Record<string, number>;
}
/** The fixture slice kinds the analyser files under their own denominators. */
export const SLICES = ['rain', 'gate', 'pinned'] as const;
export interface SourceStop { x: number; z: number; from: number; to: number }
export type DayKind = 'ordinary' | 'rain' | 'gate' | 'pinned' | 'no-home';
export interface Row {
  id: string; day: number; kind: DayKind; from: number; to: number;
  meals: number; privy: number; wash: number; moment: number; sleep: number; missed: number;
  bed0200: boolean | null; spotsOk: boolean; privateOk: boolean; washMorning: boolean | null; maxStall: number; notes: string[];
  /** minutes of lost quest access in this day (access()) */
  lost: number;
}
export interface Report {
  rows: Row[]; denominators: Record<DayKind, number>; failures: string[];
  exceptions: { id: string; what: string; why: string }[];
}

/** Over ten real seconds at normal speed (one game minute per second) without progress is a stuck walker. */
export const STALL_LIMIT = 10;
/** Residents without a home yet (P10 section 3): their source schedules are kept until the owner decides. */
export const NO_HOME: Record<string, string> = {
  brannic: 'no home yet: rooms above the Counting House need an upper floor or the north-wall annex (O2)',
  tolan: 'no home yet: Tankard upstairs or a rented room (O2)',
  tomlin: 'no home yet: Tankard upstairs (O2)',
  noname: 'no home yet: the stable loft or a ground-level hay loft (O2)',
  lira: 'no home yet: the Spire needs floors or a partition (O2)',
  aldric: 'no home yet: the Spire needs floors or a partition (O2)',
  pip: 'no household decided; no invented biography (O1)',
  garth: 'not in U2\'s Millbrook homes; default proposal a third barracks bunk (O3)',
};

const D = 1440;
/** The resident's plan days wholly inside [start, end): from waking to the next waking. */
export function planDays(r: ResidentRoutine, gameSeed: number, start: number, end: number): { day: number; from: number; to: number }[] {
  const out = [];
  for (let day = Math.floor(start / D) - 1; day <= Math.ceil(end / D) + 1; day++) {
    const from = wakeAt(r, gameSeed, day), to = wakeAt(r, gameSeed, day + 1);
    if (from >= start && to <= end) out.push({ day, from, to });
  }
  return out;
}
/** The plan day a minute belongs to (it began at the last waking). */
export function dayOf(r: ResidentRoutine, gameSeed: number, minute: number): number {
  const today = Math.floor(minute / D);
  return minute < wakeAt(r, gameSeed, today) ? today - 1 : today;
}
/** The protected work window holding a minute, if any; windows may run past midnight (Vole's 17:30–34:00). */
export function windowOf(r: ResidentRoutine, gameSeed: number, minute: number) {
  const day = dayOf(r, gameSeed, minute);
  for (const w of r.work) { const a = day * D + w.from, b = day * D + w.to; if (minute >= a && minute < b) return { ...w, day, start: a, end: b }; }
  return null;
}

const near = (x: number, z: number, p: [number, number] | { x: number; z: number }, tol: number) =>
  Math.hypot(x - (Array.isArray(p) ? p[0] : p.x), z - (Array.isArray(p) ? p[1] : p.z)) <= tol;
const inShell = (s: { x: number; z: number }, sh: { minX: number; maxX: number; minZ: number; maxZ: number }) => s.x > sh.minX && s.x < sh.maxX && s.z > sh.minZ && s.z < sh.maxZ;

/** The anchors a resident may complete each kind of activity at. A resident pinned by a quest (`stops`: their source
 *  stops) also works at `pin:N`, their own source stop N. */
function allowed(r: ResidentRoutine, kind: string, anchor: string, stops?: SourceStop[]): boolean {
  const work = r.work.map(w => w.anchor);
  if (stops && anchor.startsWith('pin:')) { const n = +anchor.slice(4); return kind === 'work' && Number.isInteger(n) && n >= 0 && n < stops.length; }
  switch (kind) {
    case 'sleep': return anchor === r.anchors.bed;
    case 'privy': return anchor === r.anchors.privy;
    case 'wash': return anchor === r.anchors.wash;
    case 'meal': return anchor === r.anchors.seat || work.includes(anchor) || r.meals.some(m => m.where === anchor);
    case 'drink': return anchor === r.anchors.seat || work.includes(anchor) || (r.drinks ?? []).some(m => m.where === anchor);
    case 'moment': return anchor === r.moments.dry || anchor === r.moments.wet || (r.moments.extra ?? []).includes(anchor)
      || anchor.startsWith('chat:') && anchor.slice(5).split('+').includes(r.id);
    case 'rest': case 'homework': return Object.values(r.anchors).includes(anchor) || anchor === r.homework;
    case 'work': return work.includes(anchor);
    default: return false;
  }
}
/** Where an anchor is, when it is a home or public spot (work stops and chat places are checked by anchor alone). */
function spotOf(r: ResidentRoutine, anchor: string): HomeSpot | null {
  return HOMES[r.household]?.spots[anchor] ?? PUBLIC_SPOTS[anchor] ?? null;
}

// ------------------------------------------------------------------ quest access (P12 Task 3)
/** A work window sample further than this from the source stop is lost access (P08 spot: 1 m, plus sampling slack). */
export const WINDOW_NEAR = 1.2;
/** A source-schedule resident further than this from their source stop, once the walk there is over, is lost access. */
export const SOURCE_NEAR = 0.75;
/** Hidden longer than this in a row (a privy visit is at most about 10 minutes) is lost access. */
export const HIDE_LIMIT = 12;
/** Talkable: within this of a walk-grid cell reachable from the square. */
export const REACH = 2.4;
const SQUARE: [number, number] = [2, 6];
export interface Lost { id: string; minute: number; why: string }
export interface Access {
  lost: Lost[];
  /** the window sample minutes, per life resident */
  sampled: Record<string, number[]>;
  /** minutes checked, minutes asleep in bed among them, minutes absent by the story's presence rule */
  checked: Record<string, number>; asleep: Record<string, number>; absent: Record<string, number>;
}
/** The source walker's stop for an hour of the day: the game's stopAt rule (hours before 06:00 count as 24+). */
export function stopAt(stops: SourceStop[], hour: number): SourceStop {
  const h = hour < 6 ? hour + 24 : hour;
  return stops.find(s => h >= s.from && h < s.to) ?? stops[0];
}
let townCache: { grid: NavGrid; near: Uint8Array } | null = null;
/** The town walk grid as built (the P08 colliders plus every home, tests/homes.test.ts) and which cells lie within REACH
 *  of a cell reachable from the square. */
export function town() {
  if (townCache) return townCache;
  const world = JSON.parse(readFileSync(new URL('../../playcanvas/audit/p08/world.json', import.meta.url), 'utf8'));
  const boxes: NavBox[] = world.colliders.map(([minX, maxX, minZ, maxZ, h]: number[]) => ({ minX, maxX, minZ, maxZ, h }));
  const grid = buildGrid(townColliders(boxes), Bal.TOWN_AREA, Bal.NAV_NPC_RADIUS), { w, h, cell, area } = grid;
  const seen = new Uint8Array(w * h), q: number[] = [];
  const si = Math.floor((SQUARE[0] - area.x0) / cell), sj = Math.floor((SQUARE[1] - area.z0) / cell);
  seen[sj * w + si] = 1; q.push(sj * w + si);
  while (q.length) { const k = q.pop()!, i = k % w, j = (k - i) / w;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj, n = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && !seen[n] && !grid.blocked[n]) { seen[n] = 1; q.push(n); } } }
  const near = new Uint8Array(w * h), r = Math.ceil(REACH / cell);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (seen[j * w + i])
    for (let b = Math.max(0, j - r); b <= Math.min(h - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(w - 1, i + r); a++) if ((a - i) ** 2 + (b - j) ** 2 <= r * r) near[b * w + a] = 1;
  return (townCache = { grid, near });
}
/** P21: the Eastern Reach floors, built from the world as the game builds it (World() runs headless), each flooded from a
 *  point everyone there can walk to: Ashford's market, the Varley yard, the woodcutters' clearing. */
const EAST_SEED: Record<string, [number, number]> = { 'east-ashford': [258, 10], 'east-farm': [100, 0], 'east-thornwood': [166, -58], 'west-fernhollow': [-262, 10], 'south-gullhaven': [80, 338] };
const eastCache = new Map<string, { grid: NavGrid; near: Uint8Array }>();
let eastBoxes: NavBox[] | null = null;
export function setEastBoxes(boxes: NavBox[]) { eastBoxes = boxes; eastCache.clear(); }
function floorGrid(floor: string): { grid: NavGrid; near: Uint8Array } {
  if (floor === 'town') return town();
  let c = eastCache.get(floor); if (c) return c;
  if (!eastBoxes) throw new Error('east colliders not set (setEastBoxes)');
  const grid = buildGrid(eastBoxes, (EAST_FLOORS as Record<string, { x0: number; x1: number; z0: number; z1: number }>)[floor], Bal.NAV_NPC_RADIUS), { w, h, cell, area } = grid;
  const seen = new Uint8Array(w * h), q: number[] = [], [sx, sz] = EAST_SEED[floor];
  const si = Math.floor((sx - area.x0) / cell), sj = Math.floor((sz - area.z0) / cell); seen[sj * w + si] = 1; q.push(sj * w + si);
  while (q.length) { const k = q.pop()!, i = k % w, j = (k - i) / w;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj, n = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && !seen[n] && !grid.blocked[n]) { seen[n] = 1; q.push(n); } } }
  const near = new Uint8Array(w * h), r = Math.ceil(REACH / cell);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (seen[j * w + i])
    for (let b = Math.max(0, j - r); b <= Math.min(h - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(w - 1, i + r); a++) if ((a - i) ** 2 + (b - j) ** 2 <= r * r) near[b * w + a] = 1;
  c = { grid, near }; eastCache.set(floor, c); return c;
}
/** The floor a point lies on: Millbrook's, an east one, or null (the open road between them). */
export function floorAt(x: number, z: number): string | null {
  const inA = (a: { x0: number; x1: number; z0: number; z1: number }) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1;
  if (inA(Bal.TOWN_AREA)) return 'town';
  for (const [id, a] of Object.entries(EAST_FLOORS)) if (inA(a)) return id;
  return null;
}
/** Talkable: within REACH of a cell reachable on the floor the point lies on. Off every floor (the open road), there is no
 *  grid to measure against: null, counted as unverified rather than lost. */
const reachableOrNull = (x: number, z: number): boolean | null => {
  const f = floorAt(x, z); if (!f) return null;
  const { grid: g, near } = floorGrid(f), i = Math.floor((x - g.area.x0) / g.cell), j = Math.floor((z - g.area.z0) / g.cell);
  return i >= 0 && j >= 0 && i < g.w && j < g.h && near[j * g.w + i] === 1;
};
const reachable = (x: number, z: number) => reachableOrNull(x, z) !== false;
/** Walking minutes at 1.6 m per game minute along the town route (the straight line when there is none) plus 5. */
const walkAllowance = (a: [number, number], b: [number, number]) => { const f = floorAt(a[0], a[1]); const r = f && f === floorAt(b[0], b[1]) ? findPath(floorGrid(f).grid, a, b) : { ok: false as const }; return Math.ceil((r.ok ? r.length : Math.hypot(b[0] - a[0], b[1] - a[1])) / 1.6) + 5; };

/** Quest access against the old working windows. Life residents: every protected work window sampled at its start, the
 *  minute after, its last minute, every 15 minutes inside and at 23:59, 00:00 and 00:01 of any midnight it crosses; each
 *  sample within WINDOW_NEAR of the source stop for that hour, or on the planned walk into a second or later window.
 *  Every minute, every resident: present (or absent by the story's own presence rule, counted apart), hidden no longer
 *  than HIDE_LIMIT in a row, and within REACH of the walk grid reachable from the square. Source-schedule residents: within
 *  SOURCE_NEAR of their source stop, or walking there for at most the route at 1.6 m/min plus 5 minutes. */
export function access(t: Trace): Access {
  if (!t.stops) throw new Error('trace has no source stops (recorder older than P12 Task 3)');
  const out: Access = { lost: [], sampled: {}, checked: {}, asleep: {}, absent: {} };
  const col = (id: string) => t.ids.indexOf(id);
  for (const id of t.ids) {
    const k = col(id), life = t.life.includes(id), stops = t.stops[id], r = ROUTINES[id];
    out.checked[id] = 0; out.asleep[id] = 0; out.absent[id] = 0;
    // who follows the source schedule, from when: source-schedule walkers all along; a pinned resident from the pin
    const src = !life ? { from: t.start, near: SOURCE_NEAR, tag: '' } : t.pinFrom?.[id] !== undefined ? { from: t.pinFrom[id], near: WINDOW_NEAR, tag: ' while pinned' } : null;
    let hiddenRun = 0, stopIdx = -1, changed = t.start, allow = 0;
    for (let m = t.start; m < t.end; m++) {
      const s = t.samples[m - t.start][k], x = s[0], z = s[1], hidden = !!s[3], present = !!s[4];
      const lose = (why: string) => out.lost.push({ id, minute: m, why });
      if (!present) { if (life) lose('not present'); else out.absent[id]++; hiddenRun = 0; continue; }
      out.checked[id]++;
      if (life && t.codes.kind[s[5]] === 'sleep' && s[2]) out.asleep[id]++;
      hiddenRun = hidden ? hiddenRun + 1 : 0;
      if (hiddenRun > HIDE_LIMIT) lose(`hidden ${hiddenRun} min in a row`);
      if (!hidden && !reachable(x, z)) lose(`unreachable at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (src && stops && m >= src.from) {
        const st = stopAt(stops, (m % D) / 60), i = stops.indexOf(st);
        if (i !== stopIdx) { stopIdx = i; changed = m; allow = walkAllowance([x, z], [st.x, st.z]); }
        const d = Math.hypot(st.x - x, st.z - z);
        if (d > src.near && m >= changed + allow) lose(`off source stop ${i} by ${d.toFixed(2)} m${src.tag} (walk allowance ${allow} min)`);
      }
    }
    if (!life || !r) continue;
    // the protected windows of every plan day that touches the trace
    const mins: number[] = [];
    for (let day = dayOf(r, t.gameSeed, t.start) - 1; day <= dayOf(r, t.gameSeed, t.end) + 1; day++) r.work.forEach((w, wi) => {
      const a = day * D + w.from, b = day * D + w.to, set = new Set<number>([a, a + 1, b - 1]);
      for (let m = a; m < b; m += 15) set.add(m);
      for (let n = Math.ceil(a / D); n * D < b; n++) if (n * D > a) { set.add(n * D - 1); set.add(n * D); set.add(n * D + 1); }
      for (const m of [...set].sort((p, q) => p - q)) {
        if (m < t.start || m >= t.end || m < a || m >= b || (src && m >= src.from)) continue;
        mins.push(m);
        const s = t.samples[m - t.start][k], st = stopAt(stops, (m % D) / 60), d = Math.hypot(st.x - s[0], st.z - s[1]);
        if (d > WINDOW_NEAR && !(wi > 0 && m < a + w.walk)) out.lost.push({ id, minute: m, why: `off ${w.anchor} by ${d.toFixed(2)} m in the ${w.cls} window ${hhmm(a)}-${hhmm(b)}` });
      }
    });
    out.sampled[id] = mins;
  }
  out.lost.sort((a, b) => a.minute - b.minute || a.id.localeCompare(b.id));
  return out;
}

export function analyse(t: Trace): Report {
  // P21: only the walkers this trace sampled (an east week samples the Reach; Millbrook's life residents are elsewhere)
  t = { ...t, life: t.life.filter(id => t.ids.includes(id)) };
  if (t.slice !== undefined && !(SLICES as readonly string[]).includes(t.slice)) throw new Error(`unknown fixture slice kind: ${t.slice}`);
  const rows: Row[] = [], failures: string[] = [], exceptions: Report['exceptions'] = [];
  const col = (id: string) => t.ids.indexOf(id);
  const at = (id: string, minute: number) => { const s = t.samples[minute - t.start]; return s ? s[col(id)] : null; };
  const decode = (s: number[]) => ({ x: s[0], z: s[1], posed: !!s[2], hidden: !!s[3], present: !!s[4], kind: t.codes.kind[s[5]] ?? null, anchor: t.codes.anchor[s[6]] ?? null, phase: t.codes.phase[s[7]] ?? null });
  const stallIn = (id: string, from: number, to: number) => Math.max(0, ...t.stalls.filter(s => s.id === id && s.hour * 60 > from && s.hour * 60 - 60 < to).map(s => s.seconds));
  const dayInfo = (day: number) => t.days.find(d => d.day === day);
  const acc = t.stops ? access(t) : null;
  if (!acc) failures.push('quest access not checked: the trace has no source stops');
  const lostIn = (id: string, from: number, to: number) => acc ? new Set(acc.lost.filter(l => l.id === id && l.minute >= from && l.minute < to).map(l => l.minute)).size : 0;

  for (const id of t.life) {
    const r = ROUTINES[id], home = HOMES[r.household];
    for (const pd of planDays(r, t.gameSeed, t.start, t.end)) {
      const info = dayInfo(pd.day), pinned = t.slice !== undefined && t.pinned.includes(id);
      const kind: DayKind = pinned ? 'pinned' : t.slice === 'gate' || info?.gate ? 'gate' : t.slice === 'rain' || info?.wet ? 'rain' : 'ordinary';
      const evs = (t.events[id] ?? []).filter(e => (e.start ?? e.minute) >= pd.from && (e.start ?? e.minute) < pd.to), ok = evs.filter(e => e.ok);
      const count = (k: string) => ok.filter(e => e.kind === k).length;
      const notes: string[] = [];
      // spots: each completion at an anchor the resident is assigned, and where that spot is
      let spotsOk = true;
      for (const e of ok) {
        if (!allowed(r, e.kind, e.anchor, pinned ? t.stops?.[id] : undefined)) { spotsOk = false; notes.push(`${e.kind} at ${e.anchor}, not one of ${id}'s`); continue; }
        const s = spotOf(r, e.anchor);
        if (s && !near(e.x, e.z, s, 0.6) && !(s.approach && near(e.x, e.z, s.approach, 0.6))) { spotsOk = false; notes.push(`${e.kind} logged at ${e.x}, ${e.z}, not at ${e.anchor}`); }
      }
      // private acts in private spots: the own privy, hidden, in the own home; washing indoors at home; hidden while in the privy
      let privateOk = true;
      const privy = home.spots[r.anchors.privy], wash = home.spots[r.anchors.wash];
      if (!privy?.hidden || !inShell(privy, home.shell)) { privateOk = false; notes.push(`${id}'s privy spot is not a hidden spot in the home`); }
      if (!wash || wash.outdoors || !inShell(wash, home.shell)) { privateOk = false; notes.push(`${id}'s wash spot is not inside the home`); }
      for (const e of ok) if ((e.kind === 'privy' || e.kind === 'wash') && e.anchor !== (e.kind === 'privy' ? r.anchors.privy : r.anchors.wash)) { privateOk = false; notes.push(`${e.kind} away from home`); }
      for (let m = pd.from; m < pd.to; m++) {
        const s = at(id, m); if (!s) continue; const d = decode(s);
        if (d.kind === 'privy' && d.phase === 'loop' && !d.hidden) { privateOk = false; notes.push(`visible in the privy at ${hhmm(m)}`); break; }
      }
      // 02:00: in their own bed, lying in it (not for the night role, nor a pinned day)
      let bed0200: boolean | null = null;
      if (!r.nightRole && kind !== 'pinned') {
        const m = (pd.day + 1) * D + 120, s = at(id, m), bed = home.spots[r.anchors.bed];
        if (s && m < pd.to) { const d = decode(s); bed0200 = d.kind === 'sleep' && d.anchor === r.anchors.bed && d.phase === 'loop' && near(d.x, d.z, bed, 0.5); if (!bed0200) notes.push(`02:00: ${d.kind} at ${d.anchor}, ${d.phase}`); }
      }
      // cold nights (every night: no temperature data exists): washing only after waking and before the first work window,
      // for everyone; the night role's plan day begins when he wakes in the afternoon, so his wash comes before the shift
      let washMorning: boolean | null = null;
      const washes = ok.filter(e => e.kind === 'wash');
      if (washes.length) {
        const first = pd.day * D + r.work[0].from;
        washMorning = washes.every(e => { const s = e.start ?? e.minute; return s >= pd.from && s < first; });
        if (!washMorning) notes.push(`washed at ${washes.map(e => hhmm(e.start ?? e.minute)).join(', ')}`);
      }
      // moments indoors whenever the moment falls on a wet calendar day (the night role's after midnight too) or after the
      // gate attack began
      for (const e of ok.filter(e => e.kind === 'moment' && e.anchor !== r.moments.wet)) {
        const at = e.start ?? e.minute, why = dayInfo(Math.floor(at / D))?.wet ? 'outdoors on a wet day' : t.slice === 'gate' && t.gateFrom !== undefined && at >= t.gateFrom ? 'outdoors after the gate attack began' : null;
        if (why) { notes.push(`moment ${why}: ${e.anchor} at ${hhmm(at)}`); failures.push(`${id} day ${pd.day} (${kind}): moment ${why} (${e.anchor} at day ${Math.floor(at / D)} ${hhmm(at)})`); }
      }
      const missed = evs.filter(e => !e.ok);
      for (const e of missed) notes.push(`missed ${e.kind} at ${e.anchor} (${e.why ?? 'no reason'}) ${hhmm(e.start ?? e.minute)}`);
      const row: Row = { id, day: pd.day, kind, from: pd.from, to: pd.to, meals: count('meal'), privy: count('privy'), wash: count('wash'), moment: count('moment'), sleep: count('sleep'),
        missed: missed.length, bed0200, spotsOk, privateOk, washMorning, maxStall: stallIn(id, pd.from, pd.to), notes, lost: lostIn(id, pd.from, pd.to) };
      rows.push(row);
      const tag = `${id} day ${pd.day} (${kind})`;
      if (kind !== 'pinned') {
        if (row.meals < 2) failures.push(`${tag}: ${row.meals} meal${row.meals === 1 ? '' : 's'}`);
        if (row.privy < 2) failures.push(`${tag}: ${row.privy} privy visits`);
        if (row.wash < 1) failures.push(`${tag}: no wash`);
        if (row.moment < 1) failures.push(`${tag}: no optional moment`);
        if (row.sleep < 1) failures.push(`${tag}: no sleep`);
        if (bed0200 === false) failures.push(`${tag}: not in bed at 02:00 (${notes.find(n => n.startsWith('02:00'))})`);
        if (missed.length) failures.push(`${tag}: ${missed.length} missed (${missed.map(e => `${e.kind}: ${e.why ?? 'no reason'}`).join('; ')})`);
      }
      if (!spotsOk) failures.push(`${tag}: ${notes.filter(n => n.includes('not one of') || n.includes('logged at')).join('; ')}`);
      if (!privateOk) failures.push(`${tag}: private act not private (${notes.filter(n => n.includes('privy') || n.includes('wash')).join('; ')})`);
      if (washMorning === false) failures.push(`${tag}: cold-night rule (${notes.find(n => n.startsWith('washed'))})`);
    }
  }
  // residents without a home: presence and stalls only, one row per calendar day
  for (const id of t.ids.filter(i => !t.life.includes(i))) {
    for (let day = Math.ceil(t.start / D); (day + 1) * D <= t.end; day++) {
      let present = 0; for (let m = day * D; m < (day + 1) * D; m++) { const s = at(id, m); if (s && s[4]) present++; }
      rows.push({ id, day, kind: 'no-home', from: day * D, to: (day + 1) * D, meals: 0, privy: 0, wash: 0, moment: 0, sleep: 0, missed: 0, bed0200: null, spotsOk: true, privateOk: true, washMorning: null,
        maxStall: stallIn(id, day * D, (day + 1) * D), notes: present ? [] : ['not present (source presence rule)'], lost: lostIn(id, day * D, (day + 1) * D) });
    }
    exceptions.push({ id, what: 'beds, meals, privy, wash and moments', why: NO_HOME[id] ?? 'no home assigned' });
  }
  // sheltering (a wet calendar day, or the gate attack under way): no resident at an outdoor moment, minute by minute, so
  // a moment that began before the town started sheltering must have moved indoors
  for (const id of t.life) {
    const k = col(id), wet = ROUTINES[id].moments.wet; let run: { from: number; to: number; anchor: string } | null = null;
    const flush = () => { if (run) failures.push(`${id}: still outdoors at a moment while sheltering, ${run.to - run.from + 1} min from day ${Math.floor(run.from / D)} ${hhmm(run.from)} (${run.anchor})`); run = null; };
    for (let m = t.start; m < t.end; m++) {
      const s = t.samples[m - t.start][k], kindNow = t.codes.kind[s[5]], anchor = t.codes.anchor[s[6]];
      const shelter = !!dayInfo(Math.floor(m / D))?.wet || (t.slice === 'gate' && t.gateFrom !== undefined && m >= t.gateFrom);
      if (shelter && kindNow === 'moment' && anchor && anchor !== wet) { if (run && run.to === m - 1) run.to = m; else { flush(); run = { from: m, to: m, anchor }; } }
    }
    flush();
  }
  // lost quest access, anywhere in the trace (whole days or not), as runs of consecutive minutes
  if (acc) {
    const runs: { id: string; from: number; to: number; why: string }[] = [];
    for (const l of acc.lost) { const last = runs.findLast(r => r.id === l.id); if (last && l.minute <= last.to + 1) last.to = l.minute; else runs.push({ id: l.id, from: l.minute, to: l.minute, why: l.why }); }
    for (const r of runs) failures.push(`${r.id}: lost access ${r.to - r.from + 1} min from day ${Math.floor(r.from / D)} ${hhmm(r.from)} (${r.why})`);
  }
  // stalls, for every walker over the whole trace
  for (const s of t.stalls) if (s.seconds > STALL_LIMIT) failures.push(`${s.id}: stuck ${s.seconds} s (hour ending ${hhmm(s.hour * 60)} day ${Math.floor(s.hour / 24)})`);
  for (const e of t.errors) failures.push(`page error: ${e}`);
  const denominators = { ordinary: 0, rain: 0, gate: 0, pinned: 0, 'no-home': 0 } as Record<DayKind, number>;
  for (const r of rows) denominators[r.kind]++;
  return { rows, denominators, failures: [...new Set(failures)], exceptions };
}

export function hhmm(m: number): string { const x = ((m % D) + D) % D; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(Math.floor(x % 60)).padStart(2, '0')}`; }

export function markdown(rep: Report, title = 'Coverage'): string {
  const yes = (v: boolean | null) => (v === null ? '—' : v ? 'yes' : '**no**');
  const lines = [`## ${title}`, '', `Denominators (resident-days): ${Object.entries(rep.denominators).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '',
    '| Resident | Day | Kind | Meals | Privy | Wash | Moment | Sleep | Missed | 02:00 bed | Spots | Private | Washed after waking | Longest stall (s) | Lost access (min) | Notes |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const r of rep.rows) {
    const life = r.kind !== 'no-home';
    lines.push(`| ${r.id} | ${r.day} | ${r.kind} | ${life ? r.meals : '—'} | ${life ? r.privy : '—'} | ${life ? r.wash : '—'} | ${life ? r.moment : '—'} | ${life ? r.sleep : '—'} | ${life ? r.missed : '—'} | ${yes(r.bed0200)} | ${life ? yes(r.spotsOk) : '—'} | ${life ? yes(r.privateOk) : '—'} | ${yes(r.washMorning)} | ${r.maxStall} | ${r.lost} | ${r.notes.join('; ').replace(/\|/g, '/')} |`);
  }
  lines.push('', '### Permitted exceptions', '', ...rep.exceptions.map(e => `- **${e.id}**: ${e.what} not applicable: ${e.why}.`));
  lines.push('', `### Failures (${rep.failures.length})`, '', ...(rep.failures.length ? rep.failures.map(f => `- ${f}`) : ['None.']));
  return lines.join('\n') + '\n';
}
