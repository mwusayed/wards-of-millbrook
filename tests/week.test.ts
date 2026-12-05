// Headless tests for the seven-day coverage analyser (Stage B, P12), on synthetic traces built from the planner itself:
// a resident who does exactly what the plan says, then the same trace with one thing wrong.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { analyse, access, hhmm, planDays, dayOf, windowOf, type Trace, type LifeEvent } from './week/coverage';
import { planDay, wakeAt } from '../src/sim/routine';
import { ROUTINES } from '../src/sim/residents';
import { HOMES, PUBLIC_SPOTS } from '../src/render/town-homes';
import { NPCS } from '../src/render/npcs';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const DRY = { wet: false, shelter: false }, SEED = 4242;

/** Every walker's source stops (the recorder writes the game's, after alignStops; here the data's own). */
const STOPS = Object.fromEntries(NPCS.map(d => [d.id, d.stops.map(s => ({ x: s.x, z: s.z, from: s.from, to: s.to }))]));
/** Where a plan anchor is: a work anchor is the resident's own source stop; otherwise a home or public spot. */
const where = (id: string, anchor: string) => anchor.startsWith('stop:') ? STOPS[id][+anchor.slice(5)] : anchor === 'market.stall.bram' ? STOPS[id][0]
  : HOMES[ROUTINES[id].household].spots[anchor] ?? PUBLIC_SPOTS[anchor] ?? { x: 0, z: 0 };
/** A trace of `ids` doing exactly their plans from `start` to `end`: at each spot, hidden in the privy, events logged. */
/** `wet` lists calendar days with wet weather; each plan day is planned with its own and the next day's conditions. */
function synthetic(ids: string[], start: number, end: number, wet: number[] = []): Trace {
  const cond = (d: number) => ({ wet: wet.includes(d), shelter: false });
  const codes = { kind: [] as string[], anchor: [] as string[], phase: [] as string[] };
  const code = (book: 'kind' | 'anchor' | 'phase', v: string) => { let i = codes[book].indexOf(v); if (i < 0) { codes[book].push(v); i = codes[book].length - 1; } return i; };
  const events: Record<string, LifeEvent[]> = {};
  const plans = new Map<string, ReturnType<typeof planDay>>();
  for (const id of ids) {
    const r = ROUTINES[id], all = [];
    for (let day = Math.floor(start / 1440) - 1; day <= Math.ceil(end / 1440); day++) all.push(...planDay(r, SEED, day, cond(day), cond(day + 1)));
    plans.set(id, all);
    events[id] = all.filter(b => b.kind !== 'walk' && b.start >= start && b.start < end).map(b => {
      const s = where(id, b.anchor);
      return { minute: b.start + 1, kind: b.kind, anchor: b.anchor, ok: true, x: s.x, z: s.z, start: b.start };
    });
  }
  const samples: number[][][] = [];
  for (let m = start; m < end; m++) samples.push(ids.map(id => {
    const b = plans.get(id)!.find(x => x.start <= m && m < x.end)!, s = where(id, b.anchor);
    return [s.x, s.z, 1, b.kind === 'privy' ? 1 : 0, 1, code('kind', b.kind), code('anchor', b.anchor), code('phase', 'loop')];
  }));
  const days = []; for (let d = Math.floor(start / 1440) - 1; d <= Math.ceil(end / 1440); d++) days.push({ day: d, weather: wet.includes(d) ? 'rain' : 'clear', wet: wet.includes(d), gate: false });
  return { seed: 61, gameSeed: SEED, start, end, days, ids: [...ids], life: [...ids], samples, codes, stalls: [], events, navFails: {}, pinned: [], errors: [], stops: Object.fromEntries(ids.map(id => [id, STOPS[id]])) };
}
/** A walker following the source schedule from minute `from`: standing at stopAt and, when the stop changes, walking the
 *  straight line to the next stop at 1.6 m per game minute. Writes column k (appending it when k is the next column). */
function sourceWalk(tr: Trace, id: string, k: number, from: number) {
  const st = STOPS[id], at = (m: number) => { const h = (m % 1440) / 60, hh = h < 6 ? h + 24 : h; return st.find(s => hh >= s.from && hh < s.to) ?? st[0]; };
  let pos = k < tr.samples[0].length ? { x: tr.samples[from - tr.start][k][0], z: tr.samples[from - tr.start][k][1] } : { x: at(from).x, z: at(from).z };
  tr.samples.forEach((row, i) => { if (tr.start + i < from) return; const s = at(tr.start + i), d = Math.hypot(s.x - pos.x, s.z - pos.z), q = Math.min(1, 1.6 / Math.max(d, 1e-9));
    pos = { x: pos.x + (s.x - pos.x) * q, z: pos.z + (s.z - pos.z) * q }; row[k] = [pos.x, pos.z, 0, 0, 1, -1, -1, -1]; });
}
/** Adds a source-schedule walker (no home). */
function withSource(tr: Trace, id: string): Trace {
  sourceWalk(tr, id, tr.ids.length, tr.start); tr.ids.push(id); tr.stops![id] = STOPS[id];
  return tr;
}
const W = (d: number, h: number, m = 0) => d * 1440 + h * 60 + m;

t('partial days are not full days', () => {
  const start = W(2, 3), end = W(3, 5, 30);
  const bram = planDays(ROUTINES.bram, SEED, start, end), fenn = planDays(ROUTINES.fenn, SEED, start, end);
  assert.deepEqual(bram.map(d => d.day), [2], 'Bram wakes between 04:00 and 05:00, so day 2 is whole');
  assert.deepEqual(fenn, [], 'Fenn wakes about 07:20: neither day is whole');
  const rep = analyse(synthetic(['bram'], start, end));
  assert.equal(rep.rows.length, 1); assert.equal(rep.denominators.ordinary, 1);
});

t('days and windows across midnight', () => {
  const vole = ROUTINES.vole, began = wakeAt(vole, SEED, 4);
  assert.ok(began % 1440 > 15 * 60 && began % 1440 < 17 * 60, 'Vole gets up in the late afternoon');
  for (const m of [W(4, 23, 59), W(5, 0, 0), W(5, 0, 1)]) {
    assert.equal(dayOf(vole, SEED, m), 4, `minute ${m % 1440} belongs to the plan day that began the evening before`);
    const w = windowOf(vole, SEED, m)!;
    assert.ok(w, 'inside his shift'); assert.equal(w.start, W(4, 17, 30)); assert.equal(w.end, W(5, 10, 0));
  }
});

t('the planner\'s own day passes, with every count from real events', () => {
  const rep = analyse(synthetic(['bram'], W(2, 3), W(3, 17)));
  assert.deepEqual(rep.failures, []);
  const row = rep.rows[0];
  assert.ok(row.meals >= 2 && row.privy >= 2 && row.wash === 1 && row.moment === 1, JSON.stringify(row));
  assert.equal(row.bed0200, true); assert.equal(row.spotsOk, true); assert.equal(row.privateOk, true); assert.equal(row.washMorning, true);
});

t('a missing meal is a gap only below two', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), [d2] = planDays(ROUTINES.bram, SEED, tr.start, tr.end);
  const meals = tr.events.bram.filter(e => e.kind === 'meal' && e.start! >= d2.from && e.start! < d2.to);
  assert.equal(meals.length, 3, 'his plan day 2 has three meals');
  tr.events.bram = tr.events.bram.filter(e => e !== meals[0]);
  assert.deepEqual(analyse(tr).failures, [], 'two meals still pass');
  tr.events.bram = tr.events.bram.filter(e => e !== meals[1]);
  assert.ok(analyse(tr).failures.some(f => f.startsWith('bram day 2 (ordinary): 1 meal')), analyse(tr).failures.join('\n'));
});

t("a privy visit outside the resident's own privy fails", () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), e = tr.events.bram.find(x => x.kind === 'privy')!;
  e.anchor = 'hh_cael.privy';
  assert.ok(analyse(tr).failures.some(f => f.includes('hh_cael.privy')), analyse(tr).failures.join('\n'));
});

t('anyone visible while in the privy fails', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), k = tr.codes.kind.indexOf('privy');
  const i = tr.samples.findIndex(s => s[0][5] === k); tr.samples[i][0][3] = 0;
  assert.ok(analyse(tr).failures.some(f => f.includes('visible in the privy')), analyse(tr).failures.join('\n'));
});

t('access: a resident 3 m off their stop inside a spot window is lost access', () => {
  const tr = synthetic(['dorran'], W(2, 3), W(3, 17));
  assert.deepEqual(access(tr).lost, [], 'the planner\'s own day loses nothing');
  for (let m = W(2, 10); m < W(2, 10, 3); m++) tr.samples[m - tr.start][0][0] += 3;
  const a = access(tr);
  assert.ok(a.lost.some(l => l.id === 'dorran' && l.minute === W(2, 10) && /off/.test(l.why)), JSON.stringify(a.lost.slice(0, 3)));
  assert.ok(analyse(tr).failures.some(f => f.includes('lost access')), analyse(tr).failures.join('\n'));
});

const privyStart = (tr: Trace, id: string, day: number) => tr.events[id].find(e => e.kind === 'privy' && e.start! >= W(day, 12))!.start!;
t('access: bed and privy are not lost access (asleep on the bed; hidden 8 minutes)', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), p = privyStart(tr, 'bram', 2), row = tr.samples[p - tr.start][0];
  for (let m = p; m < p + 8; m++) tr.samples[m - tr.start][0] = [...row.slice(0, 3), 1, ...row.slice(4)];
  const a = access(tr);
  assert.deepEqual(a.lost, []);
  assert.ok(a.checked.bram > 0 && a.asleep.bram > 0, JSON.stringify({ checked: a.checked.bram, asleep: a.asleep.bram }));
});

t('access: 13 minutes hidden is lost access', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), p = privyStart(tr, 'bram', 2), row = tr.samples[p - tr.start][0];
  for (let m = p; m < p + 13; m++) tr.samples[m - tr.start][0] = [...row.slice(0, 3), 1, ...row.slice(4)];
  const a = access(tr);
  assert.deepEqual(a.lost.map(l => [l.minute - p, /hidden/.test(l.why)]), [[12, true]]);
});

t("access: Vole's window is sampled at 23:59, 00:00 and 00:01", () => {
  const tr = synthetic(['vole'], W(4, 12), W(6, 12)), a = access(tr);
  for (const m of [W(4, 17, 30), W(4, 17, 31), W(4, 23, 59), W(5, 0, 0), W(5, 0, 1), W(5, 9, 59)]) assert.ok(a.sampled.vole.includes(m), `not sampled: day ${Math.floor(m / 1440)} ${hhmm(m)}`);
  assert.deepEqual(a.lost, []);
});

t('access: a source-schedule walker must be at the stop once the walk there is over', () => {
  const tr = withSource(synthetic(['bram'], W(2, 3), W(3, 17)), 'brannic');
  assert.deepEqual(access(tr).lost, [], 'standing and walking as the source does');
  // his stop changes at 06:00 (hours 6-8 fall back to his first stop, the desk); he stays at home until 07:00
  const k = tr.ids.indexOf('brannic'), home = tr.samples[W(2, 5, 59) - tr.start][k];
  for (let m = W(2, 6); m < W(2, 7); m++) tr.samples[m - tr.start][k] = home.slice();
  const lost = access(tr).lost.filter(l => l.id === 'brannic');
  assert.ok(lost.length > 0 && lost[0].minute > W(2, 6, 5) && lost[0].minute < W(2, 6, 30) && /off/.test(lost[0].why), JSON.stringify(lost.slice(0, 2)));
});

t('the night role washes after waking, before the shift (his own plan passes)', () => {
  const rep = analyse(synthetic(['vole'], W(4, 12), W(5, 20))), full = rep.rows.filter(r => r.id === 'vole');
  assert.ok(full.length >= 1, JSON.stringify(rep.rows.map(r => [r.id, r.day])));
  assert.deepEqual(rep.failures, []);
  for (const row of full) assert.equal(row.washMorning, true, JSON.stringify(row));
});

t('a night-role wash after the shift fails the cold-night rule', () => {
  const tr = synthetic(['vole'], W(4, 12), W(5, 20)), [d] = planDays(ROUTINES.vole, SEED, tr.start, tr.end), e = tr.events.vole.find(x => x.kind === 'wash' && x.start! >= d.from && x.start! < d.to)!;
  e.start = d.to - 60; e.minute = d.to - 59;
  assert.ok(analyse(tr).failures.some(f => f.includes('cold-night rule')), analyse(tr).failures.join('\n'));
});

t('a wash in the evening fails the cold-night rule', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), e = tr.events.bram.find(x => x.kind === 'wash')!;
  e.start = W(2, 19); e.minute = W(2, 19, 1);
  assert.ok(analyse(tr).failures.some(f => f.includes('cold-night rule')), analyse(tr).failures.join('\n'));
});

t('not in bed at 02:00 fails', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), s = tr.samples[W(3, 2) - tr.start][0];
  s[5] = tr.codes.kind.indexOf('rest');
  assert.ok(analyse(tr).failures.some(f => f.includes('not in bed at 02:00')), analyse(tr).failures.join('\n'));
});

t('a stall over ten seconds fails; ten passes', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17));
  tr.stalls = [{ id: 'bram', hour: 2 * 24 + 9, seconds: 10 }];
  assert.deepEqual(analyse(tr).failures, []);
  tr.stalls = [{ id: 'bram', hour: 2 * 24 + 9, seconds: 11 }];
  assert.ok(analyse(tr).failures.some(f => f.startsWith('bram: stuck 11 s')), analyse(tr).failures.join('\n'));
});

t('a missed activity is a gap, with its reason', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17));
  tr.events.bram.push({ minute: W(2, 12), kind: 'drink', anchor: 'hh_bakery.seat.bram', ok: false, x: 0, z: 0, why: 'occupied', start: W(2, 12) });
  assert.ok(analyse(tr).failures.some(f => f.includes('1 missed (drink: occupied)')), analyse(tr).failures.join('\n'));
});

t('an unknown fixture slice kind is refused', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)) as Trace & { slice: string };
  tr.slice = 'snow';
  assert.throws(() => analyse(tr), /unknown fixture slice kind: snow/);
});

t('a dry moment on a wet calendar day fails; planned wet, it passes', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17));
  tr.days.find(d => d.day === 2)!.wet = true;
  assert.ok(analyse(tr).failures.some(f => f.includes('outdoors on a wet day')), analyse(tr).failures.join('\n'));
  assert.deepEqual(analyse(synthetic(['bram'], W(2, 3), W(3, 17), [2])).failures, []);
});

t("the night role's moment after midnight follows that morning's weather", () => {
  const tr = synthetic(['vole'], W(3, 3), W(5, 17), [4]);
  const m = tr.events.vole.find(e => e.kind === 'moment' && Math.floor(e.start! / 1440) === 4)!;
  assert.equal(m.anchor, ROUTINES.vole.moments.wet, `moment at ${hhmm(m.start!)} on wet day 4`);
  assert.deepEqual(analyse(tr).failures, []);
});

t('a moment outdoors after the gate starts fails, and the day counts under gate', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17));
  tr.slice = 'gate'; tr.gateFrom = W(2, 12);
  const rep = analyse(tr);
  assert.equal(rep.rows[0].kind, 'gate');
  assert.ok(rep.failures.some(f => f.includes('outdoors after the gate')), rep.failures.join('\n'));
});

t('a live pin counts the day as pinned in any slice; the pinned resident keeps the source schedule', () => {
  const tr = synthetic(['petch'], W(3, 3), W(4, 17));
  tr.slice = 'gate'; tr.gateFrom = W(4, 23); tr.pinned = ['petch']; tr.pinFrom = { petch: W(3, 3) };
  let rep = analyse(tr);
  assert.equal(rep.rows[0].kind, 'pinned');
  assert.ok(rep.failures.some(f => f.startsWith('petch: lost access') && f.includes('pinned')), rep.failures.join('\n'));
  sourceWalk(tr, 'petch', 0, W(3, 3));
  rep = analyse(tr);
  assert.deepEqual(rep.failures, []);
});

t("a pinned resident's work at a source stop (pin:N) is theirs; without a live pin it is not", () => {
  const tr = synthetic(['petch'], W(3, 3), W(4, 17)), st = STOPS.petch[0];
  tr.slice = 'pinned'; tr.pinned = ['petch']; tr.pinFrom = { petch: W(3, 3) };
  sourceWalk(tr, 'petch', 0, W(3, 3));
  tr.events.petch.push({ minute: W(3, 9), kind: 'work', anchor: 'pin:0', ok: true, x: st.x, z: st.z, start: W(3, 8) });
  assert.deepEqual(analyse(tr).failures, []);
  const plain = synthetic(['petch'], W(3, 3), W(4, 17));
  plain.events.petch.push({ minute: W(3, 9), kind: 'work', anchor: 'pin:0', ok: true, x: st.x, z: st.z, start: W(3, 8) });
  assert.ok(analyse(plain).failures.some(f => f.includes("work at pin:0, not one of petch's")), analyse(plain).failures.join('\n'));
  tr.events.petch.push({ minute: W(3, 10), kind: 'work', anchor: 'pin:7', ok: true, x: st.x, z: st.z, start: W(3, 9) });
  assert.ok(analyse(tr).failures.some(f => f.includes('pin:7')), 'a stop the resident does not have');
});

t('a moment still outdoors once the town shelters fails, even one that began before', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17)), m = tr.events.bram.find(e => e.kind === 'moment')!;
  tr.slice = 'gate'; tr.gateFrom = m.start! + 5;
  const f = analyse(tr).failures;
  assert.ok(f.some(x => x.includes('still outdoors at a moment')), f.join('\n'));
});

t('a full day without a completed sleep fails', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17));
  tr.events.bram = tr.events.bram.filter(e => e.kind !== 'sleep');
  assert.ok(analyse(tr).failures.some(f => f.includes('no sleep')), analyse(tr).failures.join('\n'));
});

t('rain days are a separate denominator', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17));
  tr.days.find(d => d.day === 2)!.wet = true;
  const rep = analyse(tr);
  assert.equal(rep.denominators.rain, 1); assert.equal(rep.denominators.ordinary, 0); assert.equal(rep.rows[0].kind, 'rain');
});

t('residents without a home are permitted exceptions, by name, and still checked for stalls', () => {
  const tr = synthetic(['bram'], W(2, 3), W(3, 17));
  tr.ids = ['bram', 'brannic']; tr.samples = tr.samples.map(s => [s[0], [9.4, -11, 0, 0, 1, -1, -1, -1]]);
  tr.stalls = [{ id: 'brannic', hour: 2 * 24 + 10, seconds: 30 }];
  const rep = analyse(tr);
  assert.ok(rep.exceptions.some(e => e.id === 'brannic' && e.why.includes('O2')));
  assert.ok(rep.failures.some(f => f.startsWith('brannic: stuck 30 s')));
});

console.log(`\n${passed} coverage tests passed`);
