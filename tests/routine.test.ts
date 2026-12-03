// Headless tests for the resident day planner (Stage B, P09). Run: npm run test:routine
// Expected times are the template literals from the P08 data plan (playcanvas/audit/p08/data-plan.json, bram):
// wake 04:30, breakfast 05:00, stall snack 12:00, supper 20:20, bed 21:30, stall 06:00-20:00, walk >= 14 game minutes.
import assert from 'node:assert/strict';
import { planDay, blockAt, type LifeBlock } from '../src/sim/routine';
import { BRAM } from '../src/sim/residents';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

const DRY = { wet: false, shelter: false }, WET = { wet: true, shelter: false }, GATE = { wet: false, shelter: true };
const dry = () => DRY;
const STALL = 'market.stall.bram', BED = 'hh_bakery.bed.bram', SEAT = 'hh_bakery.seat.bram', PRIVY = 'hh_bakery.privy',
  WASH = 'hh_bakery.wash', DOORSTEP = 'hh_bakery.moment.doorstep', DOOR = 'hh_bakery.door';
const SEEDS = [1, 2, 7, 2041, 987654], DAYS = [1, 2, 3, 5, 8, 13, 21, 34];
const each = (fn: (seed: number, day: number) => void) => { for (const seed of SEEDS) for (const day of DAYS) fn(seed, day); };
const hhmm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

t('same seed and day give the same plan, and the wake time moves from day to day', () => {
  assert.deepEqual(planDay(BRAM, 7, 3, DRY), planDay(BRAM, 7, 3, DRY));
  const wakes = new Set(DAYS.map(d => planDay(BRAM, 7, d, DRY)[0].start - d * 1440));
  assert.ok(wakes.size >= 3, `wake minutes seen: ${[...wakes]}`);
});

t('wake, meals and bed stay within 30 minutes of 04:30, 05:00, 12:00, 20:20 and 21:30', () => each((seed, day) => {
  const p = planDay(BRAM, seed, day, DRY), D = day * 1440;
  const near = (got: number, want: number, what: string) => assert.ok(Math.abs(got - want) <= 30, `${what} at ${hhmm(got)}, template ${hhmm(want)} (seed ${seed} day ${day})`);
  near(p[0].start, D + 270, 'wake');
  const meals = p.filter(b => b.kind === 'meal');
  assert.equal(meals.length, 3, 'three meal opportunities');
  near(meals[0].start, D + 300, 'breakfast'); near(meals[1].start, D + 720, 'stall snack'); near(meals[2].start, D + 1220, 'supper');
  const sleep = p.find(b => b.kind === 'sleep');
  assert.ok(sleep, 'a sleep block'); near(sleep!.start, D + 1290, 'bed');
}));

t('blocks run back to back from waking to the next waking', () => each((seed, day) => {
  const p = planDay(BRAM, seed, day, DRY), next = planDay(BRAM, seed, day + 1, DRY);
  assert.ok(p.length > 0);
  for (let i = 1; i < p.length; i++) assert.equal(p[i].start, p[i - 1].end, `gap or overlap before ${p[i].kind} at ${hhmm(p[i].start)}`);
  assert.ok(p.every(b => b.end > b.start), 'no empty block');
  assert.equal(p[p.length - 1].end, next[0].start, 'the night ends when the next day starts');
}));

t('at the market stall for every minute from 06:00 to 20:00', () => each((seed, day) => {
  for (let m = day * 1440 + 360; m < day * 1440 + 1200; m++) {
    const b = blockAt(BRAM, seed, m, dry);
    assert.equal(b.anchor, STALL, `${b.kind} at ${b.anchor} at ${hhmm(m)} (seed ${seed} day ${day})`);
  }
}));

t('walks at least 14 minutes each way: arrives at the stall by 06:00 and leaves it at 20:00', () => each((seed, day) => {
  const p = planDay(BRAM, seed, day, DRY);
  const out = p.find(b => b.kind === 'walk' && b.anchor === STALL), back = p.find(b => b.kind === 'walk' && b.anchor === DOOR);
  assert.ok(out && back, 'a walk to the stall and a walk home');
  assert.ok(out!.end - out!.start >= 14 && out!.end <= day * 1440 + 360, `out ${hhmm(out!.start)}-${hhmm(out!.end)}`);
  assert.ok(back!.start === day * 1440 + 1200 && back!.end - back!.start >= 14, `home ${hhmm(back!.start)}-${hhmm(back!.end)}`);
}));

t('two to four privy visits a day, all at his own privy and none between 06:00 and 20:00', () => {
  const counts = new Set<number>();
  each((seed, day) => {
    const v = planDay(BRAM, seed, day, DRY).filter(b => b.kind === 'privy'); counts.add(v.length);
    assert.ok(v.length >= 2 && v.length <= 4, `${v.length} visits (seed ${seed} day ${day})`);
    for (const b of v) {
      assert.equal(b.anchor, PRIVY);
      assert.ok(b.end <= day * 1440 + 360 || b.start >= day * 1440 + 1200, `privy at ${hhmm(b.start)}`);
    }
  });
  assert.ok(counts.size >= 2, `the seed varies the number of visits (seen ${[...counts]})`);
});

t('breakfast and supper at his table, the noon meal at the stall', () => each((seed, day) => {
  const meals = planDay(BRAM, seed, day, DRY).filter(b => b.kind === 'meal');
  assert.deepEqual(meals.map(b => b.anchor), [SEAT, STALL, SEAT]);
  assert.ok(meals.every(b => b.end - b.start >= 10), 'each meal lasts at least 10 minutes');
}));

t('one wash at his basin before work', () => each((seed, day) => {
  const w = planDay(BRAM, seed, day, DRY).filter(b => b.kind === 'wash');
  assert.equal(w.length, 1); assert.equal(w[0].anchor, WASH); assert.ok(w[0].end <= day * 1440 + 360);
}));

t('a drink at the stall during work and one at home in the evening', () => each((seed, day) => {
  const d = planDay(BRAM, seed, day, DRY).filter(b => b.kind === 'drink');
  assert.ok(d.some(b => b.anchor === STALL && b.start >= day * 1440 + 360 && b.end <= day * 1440 + 1200), 'drink at work');
  assert.ok(d.some(b => b.anchor === SEAT && b.start >= day * 1440 + 1200), 'drink at home');
}));

t('one optional moment: the doorstep on dry days, his table when wet or sheltering', () => each((seed, day) => {
  for (const [cond, want] of [[DRY, DOORSTEP], [WET, SEAT], [GATE, SEAT]] as const) {
    const p = planDay(BRAM, seed, day, cond), m = p.filter(b => b.kind === 'moment');
    assert.equal(m.length, 1, 'one moment'); assert.equal(m[0].anchor, want); assert.ok(m[0].end - m[0].start >= 10, 'at least 10 minutes');
    if (cond !== DRY) assert.ok(!p.some(b => b.anchor === DOORSTEP), 'no outdoor anchor when wet or sheltering');
  }
}));

t('no filler (dough work or rest) shorter than 5 minutes: no walking across the room for a minute', () => each((seed, day) => {
  for (const b of planDay(BRAM, seed, day, DRY)) if (b.kind === 'homework' || b.kind === 'rest')
    assert.ok(b.end - b.start >= 5, `${b.kind} ${hhmm(b.start)}-${hhmm(b.end)} (seed ${seed} day ${day})`);
}));

t('asleep in his bed at 02:00', () => each((seed, day) => {
  const b = blockAt(BRAM, seed, day * 1440 + 120, dry);
  assert.equal(b.kind, 'sleep', `${b.kind} at 02:00 (seed ${seed} day ${day})`); assert.equal(b.anchor, BED);
}));

t('a night privy visit never touches 01:30-02:30, over 3,000 seeded nights', () => {
  let nightVisits = 0;
  for (let seed = 1; seed <= 300; seed++) for (let day = 1; day <= 10; day++) {
    const quiet0 = (day + 1) * 1440 + 90, quiet1 = (day + 1) * 1440 + 150;
    for (const b of planDay(BRAM, seed, day, DRY)) if (b.kind === 'privy' && b.start >= day * 1440 + 1200) {
      if (b.start >= (day + 1) * 1440 - 300) nightVisits++;
      assert.ok(b.end <= quiet0 || b.start >= quiet1, `privy ${hhmm(b.start)}-${hhmm(b.end)} (seed ${seed} day ${day})`);
    }
  }
  assert.ok(nightVisits > 100, `night visits happen (${nightVisits})`);
});

t('the block found from the clock alone matches the day plans, across midnight and mid-activity', () => {
  for (const seed of SEEDS) {
    const plans = [planDay(BRAM, seed, 4, DRY), planDay(BRAM, seed, 5, DRY), planDay(BRAM, seed, 6, DRY)].flat();
    const probes: number[] = [5 * 1440 - 1, 5 * 1440, 6 * 1440 - 1, 6 * 1440]; for (let m = 5 * 1440; m < 6 * 1440; m += 7) probes.push(m);
    for (const m of probes) {
      const want = plans.find(b => b.start <= m && m < b.end) as LifeBlock;
      assert.deepEqual(blockAt(BRAM, seed, m, dry), want, `minute ${hhmm(m)} (seed ${seed})`);
    }
  }
});

t('planning never touches Math.random (combat and cosmetic streams stay untouched)', () => {
  const real = Math.random; Math.random = () => { throw new Error('Math.random called'); };
  try { planDay(BRAM, 3, 9, DRY); blockAt(BRAM, 3, 9 * 1440 + 500, dry); } finally { Math.random = real; }
});

console.log(`\n${passed} routine tests passed`);
