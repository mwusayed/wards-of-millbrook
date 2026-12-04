// Headless tests for the rig's clips (Stage B, P11): the residents' new activity clips are smooth and modest, and every
// clip that existed before P11 (the player's, combat, work poses) returns exactly what it did at fedbe1f.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clip, blendPose, layerSeated, Humanoid, type ClipName, type Pose, type Joint } from '../src/render/rig';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const FX = JSON.parse(readFileSync(new URL('./fixtures/clips-p10.json', import.meta.url), 'utf8')) as { names: ClipName[]; out: Record<string, Pose> };
const NEW: ClipName[] = ['lie', 'lieSide', 'spoon', 'sleeves', 'dryHands', 'nap', 'chat', 'listen'];
const JOINTS: Joint[] = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR', 'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR'];
const rot = (p: Pose, j: Joint) => p.r[j] ?? [0, 0, 0];

t('every clip that existed before P11 is unchanged (player, combat and work poses)', () => {
  for (const n of FX.names) for (const tt of [0, 0.13, 0.5, 1.1, 2.7, 6]) for (const v of [0, 2])
    assert.deepEqual(JSON.parse(JSON.stringify(clip(n, tt, v))), FX.out[`${n}@${tt}@${v}`], `${n} at ${tt} s, v ${v}`);
});

t('the new resident clips move smoothly (no joint jumps more than 0.12 rad between 60 Hz frames)', () => {
  for (const n of NEW) {
    let prev = clip(n, 0);
    for (let k = 1; k <= 8 * 60; k++) {
      const p = clip(n, k / 60);
      for (const j of JOINTS) for (let a = 0; a < 3; a++) assert.ok(Math.abs(rot(p, j)[a] - rot(prev, j)[a]) <= 0.12, `${n} ${j}[${a}] jumps at ${(k / 60).toFixed(2)} s`);
      for (const h of ['hy', 'hx', 'hz'] as const) assert.ok(Math.abs((p[h] ?? 0) - (prev[h] ?? 0)) <= 0.02, `${n} ${h} jumps at ${(k / 60).toFixed(2)} s`);
      prev = p;
    }
  }
});

t('lying clips keep the body flat on the bed with the arms down by it (no raised forearm)', () => {
  for (const n of ['lie', 'lieSide'] as ClipName[]) for (const tt of [0, 1, 4, 9]) {
    const p = clip(n, tt);
    assert.ok(Math.abs(rot(p, 'hips')[0] - Math.PI / 2) < 1e-9, `${n} hips`);
    assert.ok((p.hy ?? 0) >= -0.5 && (p.hy ?? 0) <= -0.45, `${n} hy ${p.hy}`);
    for (const j of ['shoulderL', 'shoulderR'] as Joint[]) assert.ok(Math.abs(rot(p, j)[0]) <= 0.35, `${n} ${j} raised ${rot(p, j)[0]}`);
  }
});

t('blendPose returns its inputs at 0 and 1, and the midpoint between them', () => {
  const a = clip('sit', 0.5), b = clip('lie', 0.5);
  const at = (p: Pose) => JOINTS.map(j => rot(p, j)).concat([[p.hy ?? 0, p.hx ?? 0, p.hz ?? 0]]);
  assert.deepEqual(at(blendPose(a, b, 0)), at(a));
  assert.deepEqual(at(blendPose(a, b, 1)), at(b));
  const m = blendPose(a, b, 0.5);
  assert.ok(Math.abs(rot(m, 'hips')[0] - (rot(a, 'hips')[0] + rot(b, 'hips')[0]) / 2) < 1e-12);
});

t('layerSeated keeps the seated legs and takes the arms from the given pose', () => {
  const p = layerSeated(clip('talk', 1.2), 1.2), sit = clip('sit', 1.2), talk = clip('talk', 1.2);
  assert.deepEqual(rot(p, 'thighL'), rot(sit, 'thighL')); assert.equal(p.hy, sit.hy);
  assert.deepEqual(rot(p, 'shoulderR'), rot(talk, 'shoulderR'));
});

t('a robed character keeps its robe as its own mesh; others have none', () => {
  const robed = new Humanoid({ skin: 0xc8a080, shirt: 0x445566, pants: 0x333333, boots: 0x222222, robe: true });
  const plain = new Humanoid({ skin: 0xc8a080, shirt: 0x445566, pants: 0x333333, boots: 0x222222 });
  assert.ok(robed.robe, 'robe found'); assert.equal(plain.robe, null);
  let attached = false; robed.root.traverse(o => { if (o === robed.robe) attached = true; });
  assert.ok(attached, 'the robe is still in the character after baking');
});

console.log(`${passed} rig tests passed`);
