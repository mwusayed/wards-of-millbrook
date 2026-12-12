// Headless tests for the resident day planner (Stage B, P09). Run: npm run test:routine
// Expected times are the template literals from the P08 data plan (playcanvas/audit/p08/data-plan.json, bram):
// wake 04:30, breakfast 05:00, stall snack 12:00, supper 20:20, bed 21:30, stall 06:00-20:00, walk >= 14 game minutes.
import assert from 'node:assert/strict';
import { planDay, blockAt, townPlans, wakeAt, type LifeBlock, type LifeCond } from '../src/sim/routine';
import { BRAM, ROUTINES, APPROVED, NEIGHBOURS, EAST_ROUTINES, WEST_ROUTINES, SOUTH_ROUTINES, type ResidentRoutine } from '../src/sim/residents';
import { QUESTS } from '../src/sim/story';
import { NPCS } from '../src/render/npcs';
import * as B from '../src/sim/balance';
import { readFileSync } from 'node:fs';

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

// ---- P10: several work windows, a night shift and every approved resident ----
t("Bram's plans are unchanged by the generalisation (recorded from the P09 planner)", () => {
  const want = JSON.parse(readFileSync(new URL('./fixtures/bram-plans.json', import.meta.url), 'utf8')) as Record<string, LifeBlock[]>;
  for (const [k, plan] of Object.entries(want)) {
    const [seed, day, c] = k.split(':');
    assert.deepEqual(planDay(BRAM, +seed, +day, { wet: c[0] === '1', shelter: c[1] === '1' }), plan, `plan ${k}`);
  }
});

const R = (id: string) => ROUTINES[id];
const anchorAt = (r: ResidentRoutine, seed: number, m: number) => blockAt(r, seed, m, dry);

t('Renn: gate 06-10, square 10-14, gate 14-23, walking at 10:00 and 14:00, in bed at 02:00', () => each((seed, day) => {
  const r = R('renn'), D = day * 1440, [g1, sq, g2] = r.work;
  assert.deepEqual([g1.from, g1.to, sq.from, sq.to, g2.from, g2.to], [360, 600, 600, 840, 840, 1380]);
  assert.equal(anchorAt(r, seed, D + 420).anchor, g1.anchor);
  const at10 = anchorAt(r, seed, D + 600), at14 = anchorAt(r, seed, D + 840);
  assert.equal(at10.kind, 'walk'); assert.equal(at10.anchor, sq.anchor);
  assert.equal(at14.kind, 'walk'); assert.equal(at14.anchor, g2.anchor);
  assert.equal(anchorAt(r, seed, D + 720).anchor, sq.anchor);
  const night = anchorAt(r, seed, D + 1440 + 120);
  assert.equal(night.kind, 'sleep'); assert.equal(night.anchor, r.anchors.bed);
}));

t('Vole: on the gate 17:30-10:00 including 02:00, home in his bunk at 14:00 (or at its privy)', () => each((seed, day) => {
  const r = R('vole'), D = day * 1440, w = r.work[0];
  assert.deepEqual([w.from, w.to], [1050, 2040]);
  for (const m of [D + 1050, D + 1440 + 120, D + 1440 + 600 - 1]) assert.equal(anchorAt(r, seed, m).anchor, w.anchor, `at ${hhmm(m)}`);
  const day2 = anchorAt(r, seed, D + 1440 + 840);
  assert.ok((day2.kind === 'sleep' && day2.anchor === r.anchors.bed) || (day2.kind === 'privy' && day2.anchor === r.anchors.privy), `${day2.kind} at ${day2.anchor}`);
}));

t('Fenn: at his Tankard table 09:00-23:00 with two meals there, breakfast at home', () => each((seed, day) => {
  const r = R('fenn'), w = r.work[0], meals = planDay(r, seed, day, DRY).filter(b => b.kind === 'meal');
  assert.deepEqual([w.from, w.to], [540, 1380]);
  assert.deepEqual(meals.map(b => b.anchor), [r.anchors.seat, w.anchor, w.anchor]);
}));

const inWindow = (r: ResidentRoutine, day: number, b: LifeBlock) => r.work.some(w => b.start < day * 1440 + w.to && b.end > day * 1440 + w.from);
/** The block at minute m in a resident's plans (from waking to waking), for any planner. */
const blockIn = (r: ResidentRoutine, seed: number, m: number, planOf: (day: number) => LifeBlock[]) => {
  const today = Math.floor(m / 1440), p = planOf(m < wakeAt(r, seed, today) ? today - 1 : today);
  return p.find(b => b.start <= m && m < b.end) ?? p[p.length - 1];
};
/** The P10 daily invariants for one resident's day, from whichever planner made it. */
function keepsInvariants(r: ResidentRoutine, seed: number, day: number, planOf: (day: number) => LifeBlock[]) {
  const id = r.id, p = planOf(day), next = planOf(day + 1), D = day * 1440, tag = `${id} seed ${seed} day ${day}`;
  for (let i = 1; i < p.length; i++) assert.equal(p[i].start, p[i - 1].end, `${tag}: gap before ${p[i].kind} at ${hhmm(p[i].start)}`);
  assert.equal(p[p.length - 1].end, next[0].start, `${tag}: night ends at the next waking`);
  assert.ok(p.every(b => b.end > b.start), `${tag}: empty block`);
  for (const w of r.work) for (let m = D + w.from; m < D + w.to; m += 5)
    assert.equal(blockIn(r, seed, m, planOf).anchor, w.anchor, `${tag}: away from ${w.anchor} at ${hhmm(m)}`);
  const privy = p.filter(b => b.kind === 'privy');
  assert.ok(privy.length >= 2 && privy.length <= 4, `${tag}: ${privy.length} privy visits`);
  for (const b of privy) { assert.equal(b.anchor, r.anchors.privy); assert.ok(!inWindow(r, day, b), `${tag}: privy in a work window at ${hhmm(b.start)}`); }
  const meals = p.filter(b => b.kind === 'meal');
  assert.equal(meals.length, 3, `${tag}: meals`);
  meals.forEach((b, i) => assert.ok(Math.abs(b.start - (D + r.meals[i].at)) <= B.LIFE_JITTER, `${tag}: meal ${i} at ${hhmm(b.start)}, template ${hhmm(r.meals[i].at)}`));
  const wash = p.filter(b => b.kind === 'wash');
  assert.equal(wash.length, 1, `${tag}: wash`); assert.equal(wash[0].anchor, r.anchors.wash);
  const moment = p.filter(b => b.kind === 'moment');
  assert.equal(moment.length, 1, `${tag}: moment`); assert.ok(moment[0].end - moment[0].start >= B.LIFE_MOMENT_SHORTEST, `${tag}: moment too short`);
  for (const b of p) if (b.kind === 'homework' || b.kind === 'rest') assert.ok(b.end - b.start >= B.LIFE_FILLER_MIN, `${tag}: ${b.kind} of ${b.end - b.start} min`);
  const at2 = blockIn(r, seed, D + 1440 + 120, planOf);
  if (r.nightRole) assert.equal(at2.anchor, r.work[0].anchor, `${tag}: night role at 02:00`);
  else { assert.equal(at2.kind, 'sleep', `${tag}: ${at2.kind} at 02:00`); assert.equal(at2.anchor, r.anchors.bed); }
}

t('P21: every Eastern Reach resident with a home keeps the same daily invariants over 5 seeds and 8 days', () => {
  assert.deepEqual(Object.keys(EAST_ROUTINES).sort(), ['corwin', 'garrow', 'hobb', 'ilse', 'kit', 'nell', 'sela', 'ulric']);
  for (const r of Object.values(EAST_ROUTINES)) for (const seed of SEEDS) for (const day of DAYS.slice(0, 8)) keepsInvariants(r, seed, day, d => planDay(r, seed, d, DRY));
  for (const r of Object.values(EAST_ROUTINES)) for (const seed of SEEDS.slice(0, 2)) for (const day of [3, 4]) keepsInvariants(r, seed, day, d => planDay(r, seed, d, WET));
});
t('P22/P23: every Westmarch and southern-coast resident with a home keeps the daily invariants over 5 seeds and 8 days', () => {
  assert.deepEqual(Object.keys(WEST_ROUTINES).sort(), ['ebba', 'marra', 'tobin']);
  assert.deepEqual(Object.keys(SOUTH_ROUTINES).sort(), ['bree', 'jago', 'lowdy', 'marrow', 'morwenna', 'nan', 'pasco', 'tegen']);
  for (const r of [...Object.values(WEST_ROUTINES), ...Object.values(SOUTH_ROUTINES)]) {
    for (const seed of SEEDS) for (const day of DAYS.slice(0, 8)) keepsInvariants(r, seed, day, d => planDay(r, seed, d, DRY));
    for (const seed of SEEDS.slice(0, 2)) for (const day of [3, 4]) keepsInvariants(r, seed, day, d => planDay(r, seed, d, WET));
  }
});
const REGIONS = [EAST_ROUTINES, WEST_ROUTINES, SOUTH_ROUTINES].map(x => Object.values(x));
const COND3 = [[DRY, DRY], [WET, WET], [DRY, WET], [GATE, DRY]] as const;
t('housemates never use the privy or the basin at the same time (town plans, every shared household)', () => {
  const ALL = [...Object.values(ROUTINES), ...REGIONS.flat()];
  assert.deepEqual(ALL.filter(r => r.shared).map(r => r.id).sort(), ['bree', 'ebba', 'hobb', 'kit', 'lowdy', 'marra', 'marrow', 'nan', 'nell', 'pasco', 'sela', 'tegen']);
  let pairs = 0;
  for (const rs of REGIONS) for (const seed of [...SEEDS, 61, 62]) for (const day of DAYS) for (const [c, n] of COND3) {
    const plans = townPlans(rs, seed, day, c, n), byHome = new Map<string, ResidentRoutine[]>();
    for (const r of rs) if (r.shared) byHome.set(r.household, [...(byHome.get(r.household) ?? []), r]);
    for (const [, hs] of byHome) for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      const uses = (r: ResidentRoutine) => plans[r.id].filter(b => b.kind === 'privy' || b.kind === 'wash');
      for (const a of uses(hs[i])) for (const b of uses(hs[j])) {
        pairs++;
        assert.ok(a.anchor !== b.anchor || a.end <= b.start || b.end <= a.start,
          `seed ${seed} day ${day}: ${hs[i].id} ${a.kind} ${hhmm(a.start)}-${hhmm(a.end)} and ${hs[j].id} ${b.kind} ${hhmm(b.start)}-${hhmm(b.end)}`);
      }
    }
  }
  assert.ok(pairs > 1000, `only ${pairs} pairs checked`);
});
t('housemates never share the privy or the basin across midnight either (a night visit against the next morning)', () => {
  let nights = 0;
  for (const rs of REGIONS) for (const seed of [...SEEDS, 61, 62]) for (let day = 1; day <= 12; day++) {
    const today = townPlans(rs, seed, day, DRY, DRY), tomorrow = townPlans(rs, seed, day + 1, DRY, DRY);
    const homes = new Map<string, ResidentRoutine[]>();
    for (const r of rs) if (r.shared) homes.set(r.household, [...(homes.get(r.household) ?? []), r]);
    for (const hs of homes.values()) for (const a of hs) for (const b of hs) {
      if (a === b) continue;
      const night = today[a.id].filter((x, i, p) => x.kind === 'privy' && p[i - 1]?.kind === 'sleep');
      const morning = tomorrow[b.id].filter(x => x.kind === 'privy' || x.kind === 'wash');
      for (const n of night) for (const m of morning) {
        nights++;
        assert.ok(n.anchor !== m.anchor || n.end <= m.start || m.end <= n.start, `seed ${seed} day ${day}: ${a.id} night privy ${hhmm(n.start)}-${hhmm(n.end)}, ${b.id} ${m.kind} ${hhmm(m.start)}-${hhmm(m.end)}`);
      }
    }
  }
  assert.ok(nights > 100, `only ${nights} night visits checked`);
});
t('a rest after the moment is long enough to walk back from the doorstep (LIFE_AFTER_MOMENT_MIN x pace), or there is none', () => {
  for (const r of [...Object.values(ROUTINES), ...REGIONS.flat()]) for (const seed of SEEDS) for (const day of DAYS) for (const [c, n] of COND3) {
    const p = planDay(r, seed, day, c, n), i = p.findIndex(b => b.kind === 'moment'), after = p[i + 1];
    if (after?.kind !== 'rest') continue;
    const need = Math.round(B.LIFE_AFTER_MOMENT_MIN * (r.pace ?? 1));
    assert.ok(after.end - after.start >= need, `${r.id} seed ${seed} day ${day}: rest ${hhmm(after.start)}-${hhmm(after.end)} after the moment`);
  }
});
t('a slow walker sits down before a third privy visit instead of walking to it from the doorstep', () => {
  for (const r of REGIONS.flat().filter(x => x.pace)) for (const seed of SEEDS) for (const day of DAYS) {
    const p = planDay(r, seed, day, DRY), i = p.findIndex(b => b.kind === 'moment');
    const k = p.findIndex((b, j) => j > i && b.kind === 'privy' && p[j + 1]?.kind === 'sleep' && p[j - 1]?.kind !== 'sleep');
    if (k < 0) continue;
    assert.equal(p[k - 1].kind, 'rest', `${r.id} seed ${seed} day ${day}: ${p[k - 1].kind} before the third privy visit`);
  }
});
t('regions: no short rest straight after the privy or the basin (the walk to the table fits; Millbrook keeps its recorded plans)', () => {
  assert.ok(REGIONS.flat().every(r => r.roomy) && Object.values(ROUTINES).every(r => !r.roomy), 'roomy is the regions, exactly');
  for (const r of REGIONS.flat()) for (const seed of SEEDS) for (const day of DAYS) for (const [c, n] of COND3) {
    const p = planDay(r, seed, day, c, n), need = Math.round(B.LIFE_AFTER_MOMENT_MIN * (r.pace ?? 1));
    p.forEach((b, i) => {
      const before = p[i - 1];
      if (b.kind === 'rest' && before && (before.kind === 'privy' || before.kind === 'wash'))
        assert.ok(b.end - b.start >= need, `${r.id} seed ${seed} day ${day}: ${before.kind} then rest ${hhmm(b.start)}-${hhmm(b.end)}`);
    });
  }
});
t('a privy visit keeps its own length for everyone, housemates and slow walkers included (nobody hidden past the limit)', () => {
  // a block may be stretched by a filler shorter than LIFE_FILLER_MIN after it (planDay's fill), never shortened
  for (const rs of [Object.values(ROUTINES), ...REGIONS]) for (const seed of SEEDS.slice(0, 3)) for (const day of [2, 3, 5]) for (const [c, n] of COND3) {
    const plans = townPlans(rs, seed, day, c, n);
    for (const r of rs) for (const b of plans[r.id].filter(b => b.kind === 'privy' || b.kind === 'wash')) {
      const len = b.end - b.start;
      // a wash in a region's house may run on at the basin (planDay's fill, `roomy`); a privy visit never does
      const most = b.kind === 'wash' && r.roomy ? 8 + Math.round(B.LIFE_AFTER_MOMENT_MIN * (r.pace ?? 1)) : 8 + B.LIFE_FILLER_MIN;
      assert.ok(len >= 8 && len < most, `${r.id} ${b.kind} at ${hhmm(b.start)}: ${len} min`);
    }
  }
});
t('the household pass keeps every plan whole: invariants hold on the town plans of every region', () => {
  for (const rs of REGIONS) for (const seed of [SEEDS[0], 61, 62]) for (const day of DAYS.slice(0, 6)) for (const r of rs)
    keepsInvariants(r, seed, day, d => townPlans(rs, seed, d, DRY)[r.id]);
});
t('slow walkers: pace is 1.6 / their speed, and their short home blocks are stretched by it', () => {
  const slow: Record<string, number> = {};
  for (const d of NPCS) if (d.speed && d.speed < 1.6) slow[d.id] = 1.6 / d.speed;
  for (const r of [...Object.values(ROUTINES), ...REGIONS.flat()]) {
    if (slow[r.id]) assert.ok(Math.abs((r.pace ?? 1) - slow[r.id]) < 0.05, `${r.id}: pace ${r.pace} for speed ${1.6 / slow[r.id]}`);
    else assert.equal(r.pace, undefined, `${r.id}: pace set but walks at the usual speed`);
  }
  for (const id of ['jago', 'marrow', 'nan']) {
    const r = REGIONS.flat().find(x => x.id === id)!;
    for (const seed of SEEDS) for (const day of [2, 3]) {
      const d = planDay(r, seed, day, DRY).find(b => b.kind === 'drink' && b.anchor === r.anchors.seat)!;
      assert.ok(d.end - d.start >= Math.round(B.LIFE_DRINK_HOME_MIN * r.pace!), `${id}: home drink ${d.end - d.start} min`);
    }
  }
});
t('every shared household is marked: two or more under one roof share, one alone never does', () => {
  const ALL = [...Object.values(EAST_ROUTINES), ...Object.values(WEST_ROUTINES), ...Object.values(SOUTH_ROUTINES)];
  const byHome = new Map<string, ResidentRoutine[]>(); for (const r of ALL) byHome.set(r.household, [...(byHome.get(r.household) ?? []), r]);
  for (const [h, rs] of byHome) { if (rs.length < 2) { assert.ok(rs.every(r => !r.shared), `${h}: alone but shared`); continue; } assert.ok(rs.every(r => r.shared), `${h}: housemates not marked shared`); }
});
t("every pin names a quest stage that talks to that resident (story.ts), in every region", () => {
  for (const r of [...Object.values(ROUTINES), ...Object.values(EAST_ROUTINES), ...Object.values(WEST_ROUTINES), ...Object.values(SOUTH_ROUTINES)])
    for (const [q, st] of r.pins) {
      const quest = QUESTS.find(x => x.id === q); assert.ok(quest, `${r.id}: no quest ${q}`);
      const stage = quest!.stages[st] as { talks?: { npc: string }[]; where?: unknown }; assert.ok(stage, `${r.id}: ${q} has no stage ${st}`);
      const names = (stage.talks ?? []).some(t => t.npc === r.id) || stage.where === `npc:${r.id}`;
      assert.ok(names, `${r.id}: ${q} stage ${st} does not talk to them`);
    }
});
t('P21: east work windows are the source stops exactly, and the night stop is never a window', () => {
  for (const r of [...Object.values(EAST_ROUTINES), ...Object.values(WEST_ROUTINES), ...Object.values(SOUTH_ROUTINES)]) {
    for (const w of r.work) assert.match(w.anchor, /^stop:\d+$/);
    assert.ok(r.work.every(w => w.to <= 24 * 60), `${r.id}: a window runs past midnight`);
  }
});

t('every approved resident keeps the daily invariants over 5 seeds and 8 days', () => {
  assert.deepEqual([...APPROVED].sort(), ['bram', 'cael', 'dorran', 'fenn', 'maren', 'petch', 'renn', 'sera', 'vole', 'yara']);
  for (const id of APPROVED) for (const seed of SEEDS) for (const day of DAYS.slice(0, 8)) keepsInvariants(R(id), seed, day, d => planDay(R(id), seed, d, DRY));
});

// ---- P11: optional moments (bench naps) and neighbour chats, paired by a town-level pass ----
const ALL_RS = APPROVED.map(R);
const CHAT_DAYS = Array.from({ length: 40 }, (_, i) => i + 1);
const town = new Map<string, Record<string, LifeBlock[]>>();
const tp = (seed: number, day: number, cond: LifeCond = DRY) => { const k = `${seed}:${day}:${+cond.wet}${+cond.shelter}`; let v = town.get(k); if (!v) { v = townPlans(ALL_RS, seed, day, cond); town.set(k, v); } return v; };

t('chats are symmetric and bounded', () => {
  const near = new Set(NEIGHBOURS.map(([a, b]) => [a, b].sort().join('|')));
  let chats = 0;
  for (const seed of SEEDS) for (const day of CHAT_DAYS) {
    const plans = tp(seed, day), byAnchor = new Map<string, [string, LifeBlock][]>();
    for (const r of ALL_RS) {
      const mine = plans[r.id].filter(b => b.anchor.startsWith('chat:'));
      assert.ok(mine.length <= 1, `${r.id} in ${mine.length} chats (seed ${seed} day ${day})`);
      for (const b of mine) byAnchor.set(b.anchor, [...(byAnchor.get(b.anchor) ?? []), [r.id, b]]);
    }
    for (const [anchor, both] of byAnchor) {
      chats++;
      const ids = anchor.slice(5).split('+'), tag = `${anchor} seed ${seed} day ${day}`;
      assert.deepEqual(ids, [...ids].sort(), `${tag}: ids sorted`);
      assert.deepEqual(both.map(([id]) => id).sort(), ids, `${tag}: both residents have it`);
      const [[, a], [, b]] = both;
      assert.equal(a.kind, 'moment'); assert.equal(a.start, b.start, `${tag}: same start`); assert.equal(a.end, b.end, `${tag}: same end`);
      assert.ok(a.end - a.start >= B.LIFE_CHAT_MIN && a.end - a.start <= B.LIFE_CHAT_MAX, `${tag}: ${a.end - a.start} minutes`);
      assert.ok(near.has([R(ids[0]).household, R(ids[1]).household].sort().join('|')), `${tag}: not neighbours`);
      for (const id of ids) {   // inside both residents' own optional moments
        const own = planDay(R(id), seed, day, DRY).find(x => x.kind === 'moment')!;
        assert.ok(a.start >= own.start && a.end <= own.end, `${tag}: outside ${id}'s moment ${hhmm(own.start)}-${hhmm(own.end)}`);
      }
    }
  }
  assert.ok(chats >= 20, `chats happen (${chats} over ${SEEDS.length * CHAT_DAYS.length} town days)`);
  for (const seed of SEEDS) for (const cond of [WET, GATE])
    assert.ok(Object.values(tp(seed, 3, cond)).flat().every(b => !b.anchor.startsWith('chat:')), 'no chats when wet or sheltering');
});

t('every resident still keeps the daily invariants under townPlans', () => {
  for (const r of ALL_RS) for (const seed of SEEDS) for (const day of CHAT_DAYS.slice(0, 12)) keepsInvariants(r, seed, day, d => tp(seed, d)[r.id]);
});

t("Bram's townPlans day equals his planDay day when he is not paired", () => {
  for (const seed of SEEDS) for (const day of CHAT_DAYS) {
    const p = tp(seed, day).bram;
    if (!p.some(b => b.anchor.startsWith('chat:'))) assert.deepEqual(p, planDay(BRAM, seed, day, DRY), `seed ${seed} day ${day}`);
  }
  for (const seed of SEEDS) for (const cond of [WET, GATE]) assert.deepEqual(tp(seed, 5, cond).bram, planDay(BRAM, seed, 5, cond));
});

t('bench naps: chosen by the daily seed from role lists; residents without a list keep the doorstep', () => {
  const seen = new Map<string, Set<string>>();
  for (const r of ALL_RS) for (const seed of SEEDS) for (const day of CHAT_DAYS) {
    const m = planDay(r, seed, day, DRY).find(b => b.kind === 'moment')!;
    assert.ok([r.moments.dry, ...(r.moments.extra ?? [])].includes(m.anchor), `${r.id}: ${m.anchor}`);
    if (!seen.has(r.id)) seen.set(r.id, new Set()); seen.get(r.id)!.add(m.anchor);
  }
  assert.equal(BRAM.moments.extra, undefined);
  const nappers = ALL_RS.filter(r => r.moments.extra?.length);
  assert.ok(nappers.length >= 2, 'at least two residents nap on the bench');
  for (const r of nappers) assert.equal(seen.get(r.id)!.size, 1 + r.moments.extra!.length, `${r.id}: every choice occurs`);
  for (const r of ALL_RS) for (const cond of [WET, GATE]) assert.equal(planDay(r, 7, 4, cond).find(b => b.kind === 'moment')!.anchor, r.moments.wet, `${r.id}: indoors when wet`);
});

t("a moment after midnight takes the next day's conditions (the night role); before midnight it keeps the day's", () => {
  const vole = ROUTINES.vole;
  each((seed, day) => {
    const m = (c: LifeCond, n?: LifeCond) => planDay(vole, seed, day, c, n).find(b => b.kind === 'moment')!, mo = m(DRY, WET);
    assert.ok(mo.start >= (day + 1) * 1440, `Vole's moment is after midnight (${hhmm(mo.start)})`);
    assert.equal(mo.anchor, vole.moments.wet, `dry day, wet next morning: indoors (seed ${seed} day ${day})`);
    assert.notEqual(m(WET, DRY).anchor, vole.moments.wet, `wet day, dry next morning: the dry-day moment (seed ${seed} day ${day})`);
    assert.equal(m(DRY, GATE).anchor, vole.moments.wet, 'sheltering next morning: indoors');
    assert.deepEqual(planDay(vole, seed, day, DRY), planDay(vole, seed, day, DRY, DRY), 'no next: the same day\'s conditions');
  });
  each((seed, day) => {
    assert.deepEqual(planDay(BRAM, seed, day, DRY, WET), planDay(BRAM, seed, day, DRY), 'a moment before midnight ignores tomorrow');
  });
});

t('a moment that runs past midnight into a wet or sheltering day is indoors', () => {
  const fenn = ROUTINES.fenn; let crossing = 0;
  for (let seed = 1; seed <= 400; seed++) for (const day of [3, 4]) {
    const m = (c: LifeCond, n?: LifeCond) => planDay(fenn, seed, day, c, n).find(b => b.kind === 'moment')!, dry = m(DRY, DRY);
    if (dry.start < (day + 1) * 1440 && dry.end > (day + 1) * 1440) {
      crossing++;
      assert.equal(m(DRY, WET).anchor, fenn.moments.wet, `seed ${seed} day ${day}: ${hhmm(dry.start)}-${hhmm(dry.end)} into a wet day`);
      assert.equal(m(DRY, GATE).anchor, fenn.moments.wet, 'into a sheltering day');
    } else if (dry.end <= (day + 1) * 1440) assert.deepEqual(planDay(fenn, seed, day, DRY, WET), planDay(fenn, seed, day, DRY), `seed ${seed} day ${day}: ends before midnight`);
  }
  assert.ok(crossing > 0, 'some seed has Fenn\'s moment crossing midnight');
});

t('no chat is paired from a moment that is indoors because the next day is wet or sheltering', () => {
  // real routines never pair a moment that crosses midnight: only Fenn's evening runs that late, and no neighbour's
  // overlaps it. Two test neighbours living Fenn's day (labelled test routines, one per household of a neighbour pair) do.
  const [ha, hb] = NEIGHBOURS[0], fenn = ROUTINES.fenn;
  const a: ResidentRoutine = { ...fenn, id: 'late_a', household: ha }, b: ResidentRoutine = { ...fenn, id: 'late_b', household: hb };
  let chatsDry = 0, checked = 0;
  for (let seed = 1; seed <= 400; seed++) for (const day of [2, 3, 4]) {
    const dry = townPlans([a, b], seed, day, DRY), chat = dry[a.id].find(x => x.anchor.startsWith('chat:'));
    if (!chat || chat.end <= (day + 1) * 1440) continue;               // a chat running past midnight on a dry night
    chatsDry++;
    for (const next of [WET, GATE]) {
      checked++;
      const mixed = townPlans([a, b], seed, day, DRY, next);
      for (const r of [a, b]) assert.ok(!mixed[r.id].some(x => x.anchor.startsWith('chat:')), `seed ${seed} day ${day}: ${r.id} chats outdoors into a ${next.wet ? 'wet' : 'sheltering'} day`);
    }
  }
  assert.ok(chatsDry > 0, 'the late neighbours do chat across midnight on a dry night');
  assert.ok(checked > 0);
});

t("blockAt plans each day with the next day's conditions", () => {
  const vole = ROUTINES.vole, cond = (d: number) => (d === 4 ? WET : DRY);
  for (const seed of SEEDS) {
    const m = planDay(vole, seed, 3, DRY, WET).find(b => b.kind === 'moment')!, b = blockAt(vole, seed, m.start + 1, cond);
    assert.equal(b.kind, 'moment'); assert.equal(b.anchor, vole.moments.wet, `seed ${seed}: ${hhmm(m.start)} on wet day 4`);
  }
});

t('town planning never touches Math.random', () => {
  const real = Math.random; Math.random = () => { throw new Error('Math.random called'); };
  try { townPlans(ALL_RS, 3, 9, DRY); } finally { Math.random = real; }
});

console.log(`\n${passed} routine tests passed`);
