// Exercise the bridge's real entry allocation and transform comparison without a GPU.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PCRenderer } from '../playcanvas/bridge/pcrenderer';
let writes = 0;
class Entity {
  render = {};
  addComponent() {}
  setLocalPosition() { writes++; }
  setLocalRotation() {}
  setLocalScale() {}
}
const old = (globalThis as any).pc;
try {
  (globalThis as any).pc = { Entity, MeshInstance: class {} };
  const r = Object.assign(Object.create(PCRenderer.prototype), {
    entries: new Map(), root: { addChild() {} }, geometry: () => ({}), material: () => ({}),
  });
  const camera = new THREE.PerspectiveCamera();
  const mesh = new THREE.Mesh();
  mesh.position.set(1.1, 0.3, -12.34);
  mesh.rotation.y = 0.73;
  mesh.updateMatrixWorld();
  const entry = r.entryFor(mesh, 'mesh');
  const place = () => r.place(entry, mesh.matrixWorld, camera);
  place();
  assert.equal(writes, 1);
  for (let i = 0; i < 100; i++) place();
  console.log('extra static writes', writes - 1);
  assert.equal(writes, 1, 'stationary mesh must not dirty its entity every frame');
  mesh.position.x += 1e-9;
  mesh.updateMatrixWorld();
  place(); place();
  assert.equal(writes, 2, 'a real sub-float movement must propagate exactly once');
  const sprite = new THREE.Sprite();
  const billboard = r.entryFor(sprite, 'sprite');
  r.place(billboard, sprite.matrixWorld, camera);
  camera.rotation.y += 0.25;
  r.place(billboard, sprite.matrixWorld, camera);
  assert.equal(writes, 4, 'sprites must still face the camera');
  console.log('bridge transform checks passed');
} finally { (globalThis as any).pc = old; }
