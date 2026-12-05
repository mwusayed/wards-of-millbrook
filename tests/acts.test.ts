// Headless tests for the activity sequences (Stage B, P11): each activity is a chain of timed steps whose positions and
// poses meet without a snap, with the documented durations and with private acts concealed behind a shut door.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { enterSteps, exitSteps, loopPose, bedEdge, actOf, type ActKind, type Step, type Place, type ActGeom } from '../src/render/acts';
import { clip, type Pose, type Joint, type ClipName } from '../src/render/rig';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const JOINTS: Joint[] = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR', 'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR'];
const rot = (p: Pose, j: Joint) => p.r[j] ?? [0, 0, 0];
const gap = (a: Pose, b: Pose) => Math.max(...JOINTS.flatMap(j => [0, 1, 2].map(k => Math.abs(rot(a, j)[k] - rot(b, j)[k]))), Math.abs((a.hy ?? 0) - (b.hy ?? 0)) * 3);
const yawGap = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };

// Bram's bed (P09 layout): spot over the bed, approach beside it on the west
const BED = { minX: 18.65, maxX: 19.75, minZ: 6.3, maxZ: 8.4 };
const START: Place = { x: 17.6, z: 7.4, y: 0, yaw: -Math.PI / 2 };        // walked in from the west, facing east
const G: Record<ActKind, { g: ActGeom; loop: ClipName }> = {
  bed: { g: { spot: { x: 19.2, z: 7.65, y: 0.2, yaw: Math.PI }, approach: [18.2, 7.5], edge: bedEdge({ x: 19.2, z: 7.65, y: 0.2, yaw: Math.PI }, [18.2, 7.5], BED) }, loop: 'lie' },
  seat: { g: { spot: { x: 16.8, z: 11.25, y: 0, yaw: Math.PI }, approach: [16.8, 10.55] }, loop: 'spoon' },
  privy: { g: { spot: { x: 19.15, z: 12.0, y: 0, yaw: 0 }, approach: [19.15, 10.5], door: [19.15, 11.12] }, loop: 'sit' },
  wash: { g: { spot: { x: 19.0, z: 9.8, y: 0, yaw: -Math.PI / 2 }, approach: [18.4, 9.8] }, loop: 'wash' },
  nap: { g: { spot: { x: 2.5, z: -8.0, y: 0, yaw: Math.PI }, approach: [2.5, -7.2] }, loop: 'nap' },
  stand: { g: { spot: { x: 11.1, z: 8.5, y: 0, yaw: Math.PI / 2 }, approach: [11.1, 8.5] }, loop: 'sweep' },
};
const chain = (kind: ActKind) => {
  const { g, loop } = G[kind], en = enterSteps(kind, g, START, loop), lp = loopPose(kind, loop, 0, 7);
  const ex = exitSteps(kind, g, lp, loop);
  return { en, ex, lp };
};
const total = (s: Step[]) => s.reduce((n, x) => n + x.dur, 0);
const events = (s: Step[]) => s.flatMap(x => [...(x.start ?? []), ...(x.end ?? [])]);

t('chains are continuous: each step starts where the last ended, without a pose snap', () => {
  for (const kind of ['bed', 'seat', 'privy', 'wash', 'nap'] as ActKind[]) {
    const { en, ex, lp } = chain(kind);
    assert.deepEqual([en[0].from.x, en[0].from.z], [START.x, START.z], `${kind} starts where the resident stands`);
    for (const steps of [en, ex]) for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1], b = steps[i];
      assert.ok(Math.hypot(a.to.x - b.from.x, a.to.z - b.from.z) < 1e-6 && Math.abs(a.to.y - b.from.y) < 1e-6, `${kind}: ${a.name} -> ${b.name} position`);
      assert.ok(yawGap(a.to.yaw, b.from.yaw) < 1e-6, `${kind}: ${a.name} -> ${b.name} facing`);
      const hidden = (a.end ?? []).includes('hide') || (b.start ?? []).includes('show');
      if (!a.walk && !b.walk && !hidden) assert.ok(gap(a.pose(a.dur), b.pose(0)) <= 0.06, `${kind}: ${a.name} -> ${b.name} pose snaps by ${gap(a.pose(a.dur), b.pose(0)).toFixed(3)}`);
    }
    const last = en[en.length - 1];
    if (!(last.end ?? []).includes('hide')) assert.ok(gap(last.pose(last.dur), lp) <= 0.06, `${kind}: entry -> loop pose snaps by ${gap(last.pose(last.dur), lp).toFixed(3)}`);
    assert.ok(gap(ex[0].pose(0), lp) <= 1e-9, `${kind}: exit starts from the loop pose`);
    assert.ok(Math.hypot(ex[0].from.x - en[en.length - 1].to.x, ex[0].from.z - en[en.length - 1].to.z) < 1e-6, `${kind}: exit starts in the spot`);
  }
});

t('bed entry takes 2.0 s and bed exit 2.0 s; sleeve rolling 1.0 s; ordinary blends 0.3 s or more', () => {
  const b = chain('bed');
  assert.ok(Math.abs(total(b.en.slice(b.en.findIndex(s => s.name === 'turn'))) - 2.0) < 1e-9, `bed entry ${total(b.en)}`);
  assert.ok(Math.abs(total(b.ex) - 2.0) < 1e-9, `bed exit ${total(b.ex)}`);
  assert.equal(chain('wash').en.find(s => s.name === 'sleeves')!.dur, 1.0);
  for (const k of ['bed', 'seat', 'privy', 'wash', 'nap'] as ActKind[]) for (const s of [...chain(k).en, ...chain(k).ex]) assert.ok(s.dur >= 0.3 - 1e-9, `${k} ${s.name} ${s.dur}`);
});

t('private acts stay concealed: hidden only while the privy door is shut, from the moment it shuts', () => {
  const { en, ex } = chain('privy');
  let door = 'open', hidden = false;
  const apply = (e: string) => { if (e === 'doorShut') door = 'shut'; if (e === 'doorOpen') door = 'open'; if (e === 'hide') hidden = true; if (e === 'show') hidden = false; assert.ok(!hidden || door === 'shut', `hidden with the door ${door} at ${e}`); };
  for (const s of en) { (s.start ?? []).forEach(apply); (s.end ?? []).forEach(apply); }
  assert.ok(hidden && door === 'shut', 'in the loop: hidden behind the shut door');
  for (const s of ex) { (s.start ?? []).forEach(apply); (s.end ?? []).forEach(apply); }
  assert.ok(!hidden && door === 'open', 'after: shown, door open');
  assert.deepEqual(events(en).filter(e => e === 'doorShut' || e === 'hide'), ['doorShut', 'hide']);
});

t('the bed covers and uncovers the sleeper, and the robe comes off and back on', () => {
  const { en, ex } = chain('bed');
  assert.ok(events(en).includes('robeOff') && events(en).includes('cover'));
  assert.ok(events(ex).includes('uncover') && events(ex).includes('robeOn'));
  assert.ok(events(en).indexOf('robeOff') < events(en).indexOf('cover'));
});

t('every exit ends at the approach, standing', () => {
  for (const kind of ['bed', 'seat', 'privy', 'wash', 'nap'] as ActKind[]) {
    const { ex } = chain(kind), end = ex[ex.length - 1], a = G[kind].g.approach;
    assert.ok(Math.hypot(end.to.x - a[0], end.to.z - a[1]) < 1e-6 && end.to.y === 0, `${kind} ends at ${end.to.x},${end.to.z},${end.to.y}`);
    if (!end.walk) assert.ok(gap(end.pose(end.dur), clip('idle', 0)) <= 0.2, `${kind} ends standing`);
  }
});

t('the bed edge is on the mattress edge nearest the approach, facing it, at sitting height', () => {
  const e = G.bed.g.edge!;
  assert.ok(e.x > BED.minX && e.x < BED.minX + 0.2, `x ${e.x}`); assert.ok(Math.abs(e.z - 7.5) < 1e-9, `z ${e.z}`);
  assert.equal(e.y, 0.15); assert.ok(yawGap(e.yaw, Math.PI / 2) < 1e-9, `facing west ${e.yaw}`);
});

t('sleepers turn over now and then: 5 to 10 times in 10 minutes, smoothly', () => {
  let turns = 0, side = false, prev = loopPose('bed', 'lie', 0, 3);
  for (let k = 1; k <= 600 * 30; k++) {
    const p = loopPose('bed', 'lie', k / 30, 3), now = rot(p, 'hips')[1] > 0.4;   // rolled about the body's length (hips y)
    if (now && !side) turns++; side = now;
    assert.ok(gap(p, prev) <= 0.12, `turnover snaps at ${(k / 30).toFixed(1)} s`); prev = p;
  }
  assert.ok(turns >= 5 && turns <= 10, `${turns} turnovers`);
});

t('activities are recognised from the spot', () => {
  assert.equal(actOf('sleep', true, false), 'bed'); assert.equal(actOf('sit', false, true), 'privy'); assert.equal(actOf('wash', false, false), 'wash');
  assert.equal(actOf('nap', false, false), 'nap'); assert.equal(actOf('sit', false, false), 'seat'); assert.equal(actOf('drinkMug', false, false), 'seat');
  assert.equal(actOf('sweep', false, false), 'stand');
});

console.log(`${passed} activity sequence tests passed`);
