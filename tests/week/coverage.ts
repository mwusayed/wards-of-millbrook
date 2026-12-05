// Stage B (P12): reads a seven-day trace from playcanvas/tests/week.cjs (or a fixture's day slice) and checks what town
// life actually did, against the game's own data: completed activities and the spots they used, beds at 02:00, private
// acts in private spots, washing only after waking, and stalls. Pure: no browser, no three.js scene.
import { ROUTINES, type ResidentRoutine } from '../../src/sim/residents';
import { wakeAt } from '../../src/sim/routine';
import { HOMES, PUBLIC_SPOTS } from '../../src/render/town-homes';
import type { HomeSpot } from '../../src/render/homekit';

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
}
export type DayKind = 'ordinary' | 'rain' | 'gate' | 'pinned' | 'no-home';
export interface Row {
  id: string; day: number; kind: DayKind; from: number; to: number;
  meals: number; privy: number; wash: number; moment: number; missed: number;
  bed0200: boolean | null; spotsOk: boolean; privateOk: boolean; washMorning: boolean | null; maxStall: number; notes: string[];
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

/** The anchors a resident may complete each kind of activity at. */
function allowed(r: ResidentRoutine, kind: string, anchor: string): boolean {
  const work = r.work.map(w => w.anchor);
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

export function analyse(t: Trace): Report {
  const rows: Row[] = [], failures: string[] = [], exceptions: Report['exceptions'] = [];
  const col = (id: string) => t.ids.indexOf(id);
  const at = (id: string, minute: number) => { const s = t.samples[minute - t.start]; return s ? s[col(id)] : null; };
  const decode = (s: number[]) => ({ x: s[0], z: s[1], posed: !!s[2], hidden: !!s[3], present: !!s[4], kind: t.codes.kind[s[5]] ?? null, anchor: t.codes.anchor[s[6]] ?? null, phase: t.codes.phase[s[7]] ?? null });
  const stallIn = (id: string, from: number, to: number) => Math.max(0, ...t.stalls.filter(s => s.id === id && s.hour * 60 > from && s.hour * 60 - 60 < to).map(s => s.seconds));
  const dayInfo = (day: number) => t.days.find(d => d.day === day);

  for (const id of t.life) {
    const r = ROUTINES[id], home = HOMES[r.household];
    for (const pd of planDays(r, t.gameSeed, t.start, t.end)) {
      const info = dayInfo(pd.day), pinned = t.slice === 'pinned' && t.pinned.includes(id);
      const kind: DayKind = pinned ? 'pinned' : t.slice === 'gate' || info?.gate ? 'gate' : t.slice === 'rain' || info?.wet ? 'rain' : 'ordinary';
      const evs = (t.events[id] ?? []).filter(e => (e.start ?? e.minute) >= pd.from && (e.start ?? e.minute) < pd.to), ok = evs.filter(e => e.ok);
      const count = (k: string) => ok.filter(e => e.kind === k).length;
      const notes: string[] = [];
      // spots: each completion at an anchor the resident is assigned, and where that spot is
      let spotsOk = true;
      for (const e of ok) {
        if (!allowed(r, e.kind, e.anchor)) { spotsOk = false; notes.push(`${e.kind} at ${e.anchor}, not one of ${id}'s`); continue; }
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
      const missed = evs.filter(e => !e.ok);
      for (const e of missed) notes.push(`missed ${e.kind} at ${e.anchor} (${e.why ?? 'no reason'}) ${hhmm(e.start ?? e.minute)}`);
      const row: Row = { id, day: pd.day, kind, from: pd.from, to: pd.to, meals: count('meal'), privy: count('privy'), wash: count('wash'), moment: count('moment'),
        missed: missed.length, bed0200, spotsOk, privateOk, washMorning, maxStall: stallIn(id, pd.from, pd.to), notes };
      rows.push(row);
      const tag = `${id} day ${pd.day} (${kind})`;
      if (kind !== 'pinned') {
        if (row.meals < 2) failures.push(`${tag}: ${row.meals} meal${row.meals === 1 ? '' : 's'}`);
        if (row.privy < 2) failures.push(`${tag}: ${row.privy} privy visits`);
        if (row.wash < 1) failures.push(`${tag}: no wash`);
        if (row.moment < 1) failures.push(`${tag}: no optional moment`);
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
      rows.push({ id, day, kind: 'no-home', from: day * D, to: (day + 1) * D, meals: 0, privy: 0, wash: 0, moment: 0, missed: 0, bed0200: null, spotsOk: true, privateOk: true, washMorning: null,
        maxStall: stallIn(id, day * D, (day + 1) * D), notes: present ? [] : ['not present (source presence rule)'] });
    }
    exceptions.push({ id, what: 'beds, meals, privy, wash and moments', why: NO_HOME[id] ?? 'no home assigned' });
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
    '| Resident | Day | Kind | Meals | Privy | Wash | Moment | Missed | 02:00 bed | Spots | Private | Washed after waking | Longest stall (s) | Notes |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const r of rep.rows) {
    const life = r.kind !== 'no-home';
    lines.push(`| ${r.id} | ${r.day} | ${r.kind} | ${life ? r.meals : '—'} | ${life ? r.privy : '—'} | ${life ? r.wash : '—'} | ${life ? r.moment : '—'} | ${life ? r.missed : '—'} | ${yes(r.bed0200)} | ${life ? yes(r.spotsOk) : '—'} | ${life ? yes(r.privateOk) : '—'} | ${yes(r.washMorning)} | ${r.maxStall} | ${r.notes.join('; ').replace(/\|/g, '/')} |`);
  }
  lines.push('', '### Permitted exceptions', '', ...rep.exceptions.map(e => `- **${e.id}**: ${e.what} not applicable: ${e.why}.`));
  lines.push('', `### Failures (${rep.failures.length})`, '', ...(rep.failures.length ? rep.failures.map(f => `- ${f}`) : ['None.']));
  return lines.join('\n') + '\n';
}
