// Chimney smoke (P18): soft puffs over the chimneys nearest the camera whose fires are lit. Drawing only: nothing here
// touches the simulation or its random numbers. At most SMOKE_POOL puffs, in three draw calls (young, middle, thin).
import * as THREE from 'three';
import { SmokePool, SMOKE_POOL, type ChimneyKind } from '../sim/envlife';
import { nightAmount } from './world';
import type { Weather } from '../sim/days';

/** `y` is the top of the stack; `home` is the household whose waking hours light a home's fire. */
export interface Chimney { x: number; y: number; z: number; kind: ChimneyKind; home?: string }
const LIFE = 6.5, NEAR = 95, BANDS = [0.8, 0.5, 0.22];

function puffTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.62)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

export class ChimneySmoke {
  private pool = new SmokePool();
  private puffs = Array.from({ length: SMOKE_POOL }, () => ({ on: false, age: 0, x: 0, y: 0, z: 0, turn: 0, size: 1 }));
  private bands: THREE.InstancedMesh[];
  private day = new THREE.Color(0xaeb0b2); private night = new THREE.Color(0x3a3d46);
  private wait = 0; private next = 0; private pick = 0; private near: Chimney[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private spin = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private AX = new THREE.Vector3(0, 0, 1);
  constructor(scene: THREE.Scene, private chimneys: Chimney[]) {
    const tex = puffTexture(), geo = new THREE.PlaneGeometry(1, 1);
    this.bands = BANDS.map(o => {
      const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: o, depthWrite: false }), SMOKE_POOL);
      im.count = 0; im.visible = false; im.frustumCulled = false; im.boundingBox = new THREE.Box3(); scene.add(im); return im;
    });
  }
  get active() { return this.pool.active; }
  /** Chimneys chosen just now (lit and near). */
  get burning() { return this.near.length; }
  /** `lit` says whether a chimney's fire burns now; `low` (the effects setting) halves the smoke. */
  update(dt: number, cam: THREE.Vector3, hour: number, weather: Weather, on: boolean, low: boolean, lit: (c: Chimney) => boolean, camQ: THREE.Quaternion) {
    if ((this.pick -= dt) <= 0) {
      this.pick = 1; const d = (c: Chimney) => (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2;
      this.near = !on ? [] : this.chimneys.filter(c => d(c) < NEAR * NEAR && lit(c)).sort((a, b) => d(a) - d(b)).slice(0, low ? 2 : 4);
    }
    if ((this.wait -= dt) <= 0 && this.near.length) {
      this.wait = LIFE / (low ? SMOKE_POOL / 2 : SMOKE_POOL) * 1.05;
      const c = this.near[this.next++ % this.near.length], i = this.pool.acquire();
      if (i >= 0) Object.assign(this.puffs[i], { on: true, age: 0, x: c.x + (Math.random() - 0.5) * 0.25, y: c.y + 0.1, z: c.z + (Math.random() - 0.5) * 0.25, turn: Math.random() * 6.28, size: 0.8 + Math.random() * 0.5 });
    }
    const wind = weather === 'storm' ? 2.4 : weather === 'rain' ? 1.1 : 0.55, n = [0, 0, 0], boxes = this.bands.map(b => b.boundingBox!.makeEmpty());
    this.puffs.forEach((f, i) => {
      if (!f.on) return;
      f.age += dt; const k = f.age / LIFE;
      if (k >= 1 || !on) { f.on = false; this.pool.release(i); return; }
      f.y += dt * (1.15 - 0.6 * k); f.x += dt * wind * (0.3 + k); f.z += dt * wind * 0.35 * (0.3 + k); f.turn += dt * 0.25;
      const b = k < 0.4 ? 0 : k < 0.72 ? 1 : 2, r = f.size * (0.55 + 2.1 * k) * Math.min(1, f.age * 3);
      this.p.set(f.x, f.y, f.z); this.q.copy(camQ).multiply(this.spin.setFromAxisAngle(this.AX, f.turn));
      this.bands[b].setMatrixAt(n[b]++, this.m.compose(this.p, this.q, this.s.setScalar(r))); boxes[b].expandByPoint(this.p);
    });
    this.bands.forEach((im, b) => {
      im.visible = n[b] > 0; im.count = n[b]; if (!n[b]) return;
      boxes[b].expandByScalar(2); im.instanceMatrix.needsUpdate = true;
      (im.material as THREE.MeshBasicMaterial).color.copy(this.day).lerp(this.night, nightAmount(hour));
    });
  }
}
