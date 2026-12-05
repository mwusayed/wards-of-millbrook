// Headless tests for the seven-day coverage analyser (Stage B, P12), on synthetic traces built from the planner itself:
// a resident who does exactly what the plan says, then the same trace with one thing wrong.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { analyse, planDays, dayOf, windowOf, type Trace, type LifeEvent } from './week/coverage';
import { planDay, wakeAt } from '../src/sim/routine';
import { ROUTINES } from '../src/sim/residents';
import { HOMES } from '../src/render/town-homes';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const DRY = { wet: false, shelter: false }, SEED = 4242;

/** A trace of `ids` doing exactly their plans from `start` to `end`: at each spot, hidden in the privy, events logged. */
function synthetic(ids: string[], start: number, end: number): Trace {
  const codes = { kind: [] as string[], anchor: [] as string[], phase: [] as string[] };
  const code = (book: 'kind' | 'anchor' | 'phase', v: string) => { let i = codes[book].indexOf(v); if (i < 0) { codes[book].push(v); i = codes[book].length - 1; } return i; };
  const events: Record<string, LifeEvent[]> = {};
  const plans = new Map<string, ReturnType<typeof planDay>>();
  for (const id of ids) {
    const r = ROUTINES[id], all = [];
    for (let day = Math.floor(start / 1440) - 1; day <= Math.ceil(end / 1440); day++) all.push(...planDay(r, SEED, day, DRY));
    plans.set(id, all);
    events[id] = all.filter(b => b.kind !== 'walk' && b.start >= start && b.start < end).map(b => {
      const s = HOMES[r.household].spots[b.anchor] ?? { x: 0, z: 0 };
      return { minute: b.start + 1, kind: b.kind, anchor: b.anchor, ok: true, x: s.x, z: s.z, start: b.start };
    });
  }
  const samples: number[][][] = [];
  for (let m = start; m < end; m++) samples.push(ids.map(id => {
    const r = ROUTINES[id], b = plans.get(id)!.find(x => x.start <= m && m < x.end)!, s = HOMES[r.household].spots[b.anchor] ?? { x: 0, z: 0 };
    return [s.x, s.z, 1, b.kind === 'privy' ? 1 : 0, 1, code('kind', b.kind), code('anchor', b.anchor), code('phase', 'loop')];
  }));
  const days = []; for (let d = Math.floor(start / 1440) - 1; d <= Math.ceil(end / 1440); d++) days.push({ day: d, weather: 'clear', wet: false, gate: false });
  return { seed: 61, gameSeed: SEED, start, end, days, ids, life: ids, samples, codes, stalls: [], events, navFails: {}, pinned: [], errors: [] };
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
