// Headless tests for the rig's clips (Stage B, P11): the residents' new activity clips are smooth and modest, and every
// clip that existed before P11 (the player's, combat, work poses) returns exactly what it did at fedbe1f.
// Run: npm run test:routine
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stationaryPose, gaitPose, clip, blendPose, layerSeated, Humanoid, type ClipName, type Pose, type Joint } from '../src/render/rig';
import { loopPose } from '../src/render/acts';
import { HOMES } from '../src/render/town-homes';
import { ROUTINES, APPROVED } from '../src/sim/residents';
import { NPCS } from '../src/render/npcs';
import * as THREE from 'three';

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
    assert.ok((p.hy ?? 0) >= (n === 'lieSide' ? -0.62 : -0.5) && (p.hy ?? 0) <= -0.45, `${n} hy ${p.hy}`);   // turned over, a sleeper settles deeper into the mattress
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

t('asleep in bed, no part of any resident rises through the cover: on the back, turned over, or anywhere between', () => {
  // the cover runs from the foot of the bed to 0.55 m short of its head, its top at 0.88 m (homes.ts bedCover); every
  // vertex of each resident's own skinned body (their look: bulk, scale, robe) is checked where the cover is
  const high: string[] = [];
  for (const id of APPROVED) {
    const r = ROUTINES[id], L = HOMES[r.household], s = L.spots[r.anchors.bed], bed = L.furniture.find(f => f.id === s.on)!, look = NPCS.find(n => n.id === id)!.look;
    const alongX = bed.maxX - bed.minX > bed.maxZ - bed.minZ, back = [Math.sin(s.yaw), Math.cos(s.yaw)];
    const sign = alongX ? Math.sign(back[0]) : Math.sign(back[1]), headEnd = alongX ? (sign > 0 ? bed.maxX : bed.minX) : (sign > 0 ? bed.maxZ : bed.minZ);
    for (const w of [0, 0.25, 0.5, 0.75, 1]) {
      const h = new Humanoid(look);
      h.root.position.set(s.x, s.y ?? 0, s.z); h.root.rotation.y = s.yaw; h.apply(blendPose(clip('lie', 0), clip('lieSide', 0), w), 0.05, 10, 'act'); h.root.updateMatrixWorld(true);
      let top = 0;
      h.root.traverse(o => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || !m.visible) return; m.skeleton.update(); const pos = m.geometry.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld);
          if (sign * (headEnd - (alongX ? v.x : v.z)) > 0.58) top = Math.max(top, v.y); } });
      if (top > 0.875) high.push(`${id} turned ${w}: ${top.toFixed(3)} m`);
    }
  }
  assert.deepEqual(high.slice(0, 6), []);
});

t("every resident sleeps inside their own bed: head on the pillow end the cover leaves open, boots inside the foot end", () => {
  // the cover runs from the foot to 0.55 m short of the head end (homes.ts bedCover)
  const bad: string[] = [];
  for (const id of APPROVED) {
    const r = ROUTINES[id], L = HOMES[r.household], s = L.spots[r.anchors.bed], bed = L.furniture.find(f => f.id === s.on)!;
    const alongX = bed.maxX - bed.minX > bed.maxZ - bed.minZ, back = [Math.sin(s.yaw), Math.cos(s.yaw)];
    const sign = alongX ? Math.sign(back[0]) : Math.sign(back[1]), headEnd = alongX ? (sign > 0 ? bed.maxX : bed.minX) : (sign > 0 ? bed.maxZ : bed.minZ);
    const len = alongX ? bed.maxX - bed.minX : bed.maxZ - bed.minZ, fromHead = (v: THREE.Vector3) => sign * (headEnd - (alongX ? v.x : v.z));
    for (const tt of [0, 30, 75]) {
      const h = new Humanoid({ skin: 0xc8a080, shirt: 0x445566, pants: 0x333333, boots: 0x222222 });
      h.root.position.set(s.x, s.y ?? 0, s.z); h.root.rotation.y = s.yaw; h.apply(loopPose('bed', 'lie', tt, 7), 0.05, 10, 'act'); h.root.updateMatrixWorld(true);
      const J = (h as unknown as { j: Record<string, THREE.Object3D> }).j, at = (o: THREE.Object3D) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return fromHead(v); };
      const head = at(J.head), feet = Math.max(at(J.footL), at(J.footR));
      const hv = new THREE.Vector3(); J.head.getWorldPosition(hv); const across = alongX ? hv.z - (bed.minZ + bed.maxZ) / 2 : hv.x - (bed.minX + bed.maxX) / 2;
      if (head < 0.1 || head > 0.5) bad.push(`${id}: head ${head.toFixed(2)} m from the head end (t ${tt})`);
      if (Math.abs(across) > 0.15) bad.push(`${id}: head ${across.toFixed(2)} m off the middle of the pillow (t ${tt})`);   // a turnover rolls the body, it does not lay it across the bed
      if (feet > len - 0.15) bad.push(`${id}: feet ${feet.toFixed(2)} m along a ${len.toFixed(2)} m bed (t ${tt})`);
    }
  }
  assert.deepEqual(bad.slice(0, 4), []);
});

t('standing and turning carriers keep both arms braced without walking in place', () => {
  const walk = gaitPose(0, 1.6, false, { carry: true });
  for (const turn of [-1, 0, 1]) {
    const bare = stationaryPose(1.2, 0.8, turn, false);
    const held = stationaryPose(1.2, 0.8, turn, true);
    assert.deepEqual(bare, turn ? gaitPose(0.8, 1, false, { dir: turn * Math.PI / 2 }) : clip('idle', 1.2));
    for (const j of ['shoulderR','shoulderL','elbowL','elbowR'] as Joint[]) assert.deepEqual(held.r[j], walk.r[j]);
    for (const j of ['thighL','thighR','footR','footL'] as Joint[]) assert.deepEqual(held.r[j], bare.r[j]);
    assert.equal(held.hy, bare.hy);
  }
});

console.log(`${passed} rig tests passed`);
