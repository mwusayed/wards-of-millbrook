// A drop-in for THREE.WebGLRenderer that draws with PlayCanvas.
// The game builds and animates its scene graph exactly as before; on every render() this mirrors the visible graph
// (meshes, instanced meshes, points, lines, sprites, lights, fog, sky, camera) into PlayCanvas entities, and
// PlayCanvas draws them. Geometry and materials are converted once and cached; transforms and the few material
// values the game animates (colour, emissive, opacity) are copied each frame only when they change.
import { watchGraphics } from './lost';
import * as THREE from 'three';
declare const pc: any;

const tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();
const srgb = (c: THREE.Color, k = 1) => { c.getRGB(tmpC as any, THREE.SRGBColorSpace as any); return new pc.Color(tmpC.r * k, tmpC.g * k, tmpC.b * k); };

interface Entry { g?: THREE.BufferGeometry; gv?: number; gf?: boolean; ge?: GeoEntry; obj: THREE.Object3D; ent: any; mi: any; geoKey: string; matUuid: string; seen: number; enabled: boolean; m: Float64Array; kind: string; instVer?: number; instCount?: number; instVb?: any }
interface GeoEntry { mesh: any; ver: number; count: number; alive?: boolean }
interface MatEntry { pm: any; sig: string; seen: number; v?: Float64Array }

// PlayCanvas applies a light's intensity in gamma space (linear ≈ intensity^2.2); three.js lights are linear and its
// Lambert term divides by π. These convert three.js light values to the PlayCanvas intensity that gives the same light.
const GAMMA = 2.2;
const pcIntensity = (linear: number) => Math.pow(Math.max(0, linear), 1 / GAMMA);
/** Point lights: three.js falls off as d^-decay, PlayCanvas as 16/(d²+1) (same window); matched at a typical 3 m. */
const D0 = 3;
const pointK = (decay: number) => Math.pow(D0, -decay) * (D0 * D0 + 1) / 16;
export class PCRenderer {
  domElement: HTMLCanvasElement;
  shadowMap = { enabled: true, type: 1, autoUpdate: true, needsUpdate: false };
  outputColorSpace: any = 'srgb'; toneMapping: any = 0; toneMappingExposure = 1;
  info = { render: { calls: 0, triangles: 0, frame: 0 }, memory: { geometries: 0, textures: 0 }, programs: [] as any[], autoReset: true, reset() { } };
  capabilities = { isWebGL2: true, maxTextureSize: 4096, getMaxAnisotropy: () => 8, precision: 'highp' };
  debug = { checkShaderErrors: false };
  app: any; device: any; root: any; camEnt: any; sunEnt: any = null; fillEnt: any = null;
  private entries = new Map<THREE.Object3D, Entry>();
  private geos = new Map<string, GeoEntry>();
  private mats = new Map<string, MatEntry>();
  private texs = new Map<THREE.Texture, { t: any; ver: number }>();
  private lights = new Map<THREE.Light, { ent: any; seen: number }>();
  private frame = 0;
  private skels = new Map<THREE.Skeleton, { skin: any; bones: any[]; frame: number }>();
  /** One PlayCanvas skin per three.js skeleton; its bone nodes copy the joints' world matrices once a frame. */
  private skeleton(sk: THREE.Skeleton) {
    let e = this.skels.get(sk);
    if (!e) {
      const ibp = sk.boneInverses.map(m => { const pm = new pc.Mat4(); pm.set(Array.from(m.elements)); return pm; });
      const names = sk.bones.map((_, i) => 'b' + i);
      const skin = new pc.Skin(this.device, ibp, names);
      const bones = sk.bones.map((_, i) => { const n = new pc.GraphNode(names[i]); this.root.addChild(n); return n; });
      e = { skin, bones, frame: -1 }; this.skels.set(sk, e);
    }
    if (e.frame !== this.frame) {
      e.frame = this.frame;
      for (let i = 0; i < sk.bones.length; i++) { sk.bones[i].matrixWorld.decompose(tmpP, tmpQ, tmpS); const n = e.bones[i]; n.setLocalPosition(tmpP.x, tmpP.y, tmpP.z); n.setLocalRotation(tmpQ.x, tmpQ.y, tmpQ.z, tmpQ.w); n.setLocalScale(tmpS.x, tmpS.y, tmpS.z); }
    }
    return e;
  }
  private quad: any = null;

  constructor(opts: { canvas?: HTMLCanvasElement } = {}) {
    this.app = pc.Application.getApplication(); this.device = this.app.graphicsDevice; watchGraphics(this.device);
    const c = opts.canvas ?? document.createElement('canvas');
    // The game's own canvas stays on top, transparent: it keeps receiving the mouse and pointer lock, as before.
    c.style.cssText += ';position:fixed;inset:0;width:100%;height:100%;background:transparent;z-index:1';
    this.domElement = c;
    const pcCanvas = this.device.canvas as HTMLCanvasElement; pcCanvas.style.position = 'fixed'; pcCanvas.style.inset = '0'; pcCanvas.style.zIndex = '0';
    this.root = new pc.Entity('three-mirror'); this.app.root.addChild(this.root);
    // PlayCanvas draws when the game calls render() (same frame, no lag; the game's FPS cap applies), not on its own loop.
    this.app.autoRender = false;
    this.camEnt = new pc.Entity('camera'); this.camEnt.addComponent('camera', { clearColor: new pc.Color(0.6, 0.7, 0.8), fov: 72, nearClip: 0.05, farClip: 400 });
    this.app.root.addChild(this.camEnt);
    const sc = this.app.scene;
    sc.gammaCorrection = pc.GAMMA_SRGB;
    // three.js fades linear fog with smoothstep(near, far, viewDepth); PlayCanvas's linear fog is a straight ramp.
    try {
      const glsl = pc.ShaderChunks.get(this.device, 'glsl'), f = glsl.get('fogPS');
      if (f && f.includes('fogFactor = (fog_end - depth) / (fog_end - fog_start);')) glsl.set('fogPS', f.replace('fogFactor = (fog_end - depth) / (fog_end - fog_start);', 'fogFactor = 1.0 - smoothstep(fog_start, fog_end, depth);'));
      else console.warn('[bridge] fog chunk not patched');
      // three.js mixes fog after tone mapping and sRGB output, using the fog colour in sRGB. Same order here.
      const end = glsl.get('endPS'), endFrom = 'gl_FragColor.rgb = addFog(gl_FragColor.rgb);\n\tgl_FragColor.rgb = toneMap(gl_FragColor.rgb);\n\tgl_FragColor.rgb = gammaCorrectOutput(gl_FragColor.rgb);';
      if (end && end.includes(endFrom)) glsl.set('endPS', end.replace(endFrom, 'gl_FragColor.rgb = toneMap(gl_FragColor.rgb);\n\tgl_FragColor.rgb = gammaCorrectOutput(gl_FragColor.rgb);\n\t#if (FOG != NONE)\n\tgl_FragColor.rgb = mix(gammaCorrectOutput(fog_color * dBlendModeFogFactor), gl_FragColor.rgb, getFogFactor());\n\t#endif'));
      else console.warn('[bridge] end chunk not patched');
      const wgsl = pc.ShaderChunks.get(this.device, 'wgsl'), fm = wgsl.get('fogMathPS') ?? wgsl.get('fogMath');
      const lin = 'return clamp((fogEnd - depth) / (fogEnd - fogStart), 0.0, 1.0);';
      if (fm && fm.includes(lin)) wgsl.set(wgsl.get('fogMathPS') ? 'fogMathPS' : 'fogMath', fm.replace(lin, 'return 1.0 - smoothstep(fogStart, fogEnd, depth);'));
    } catch (err) { console.warn('[bridge] fog chunk', err); }
    try { sc.toneMapping = pc.TONEMAP_ACES2; } catch { }
    try { if (this.camEnt.camera.toneMapping !== undefined) { this.camEnt.camera.toneMapping = pc.TONEMAP_ACES2; this.camEnt.camera.gammaCorrection = pc.GAMMA_SRGB; } } catch { }
  }
  setPixelRatio(r: number) { if (this.device.maxPixelRatio === r) return; this.device.maxPixelRatio = r; this.app.resizeCanvas?.(); }
  getPixelRatio() { return this.device.maxPixelRatio; }
  setSize(_w: number, _h: number, _style?: boolean) { /* PlayCanvas fills the window itself */ }
  getSize(v: THREE.Vector2) { return v.set(innerWidth, innerHeight); }
  compile() { }
  dispose() { }
  getContext() { return (this.device as any).gl; }
  setClearColor() { }
  setAnimationLoop() { }

  // ---------------- conversion ----------------
  private texture(t: THREE.Texture): any {
    let e = this.texs.get(t);
    const ver = t.version;
    if (!e) { const pt = new pc.Texture(this.device, { mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE }); e = { t: pt, ver: -1 }; this.texs.set(t, e); }
    if (e.ver !== ver && t.image) { e.t.setSource(t.image); e.ver = ver; }
    return e.t;
  }
  private geometry(g: THREE.BufferGeometry, flat: boolean, prim: number): GeoEntry {
    const key = g.uuid + (flat ? ':f' : '') + ':' + prim;
    const pos = g.attributes.position as THREE.BufferAttribute;
    const ver = pos ? pos.version : 0;
    let e = this.geos.get(key);
    if (e && e.ver === ver) return e;
    let src = g;
    if (flat && prim === pc.PRIMITIVE_TRIANGLES) { src = g.index ? g.toNonIndexed() : g.clone(); src.computeVertexNormals(); }
    const A = src.attributes as any;
    const count = A.position ? A.position.count : 0, icount = src.index ? src.index.count : -1;
    // a vertex buffer is sized on first upload: geometry that grows or shrinks gets a new mesh
    const reuse = !!e && e.count === count * 1e7 + icount;
    const mesh = reuse ? e!.mesh : new pc.Mesh(this.device);
    const arr = (a: any) => a.isInterleavedBufferAttribute ? Float32Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize)) : a.array;
    if (A.position) mesh.setPositions(arr(A.position), A.position.itemSize);
    if (prim === pc.PRIMITIVE_TRIANGLES) { if (!A.normal) src.computeVertexNormals(); mesh.setNormals(arr((src.attributes as any).normal)); }
    if (A.uv) mesh.setUvs(0, arr(A.uv));
    if (A.color) { const c = arr(A.color), n = A.color.itemSize; const out = new Float32Array((c.length / n) * 4); for (let i = 0, j = 0; i < c.length; i += n, j += 4) { out[j] = c[i]; out[j + 1] = c[i + 1]; out[j + 2] = c[i + 2]; /* PlayCanvas reads vertex colours as linear, like three.js */ out[j + 3] = n === 4 ? c[i + 3] : 1; } mesh.setColors(out, 4); }
    if (A.skinIndex && A.skinWeight) {
      const si = arr(A.skinIndex), sw = arr(A.skinWeight);
      mesh.setVertexStream(pc.SEMANTIC_BLENDINDICES, Float32Array.from(si), 4, undefined, pc.TYPE_FLOAT32, false);
      mesh.setVertexStream(pc.SEMANTIC_BLENDWEIGHT, Float32Array.from(sw), 4, undefined, pc.TYPE_FLOAT32, false);
    }
    if (src.index) mesh.setIndices(src.index.array as any);
    try { mesh.update(prim); } catch (err) { console.error('[bridge] mesh', g.name, g.type, Object.entries(A).map(([k, a]: any) => k + ':' + a.count + 'x' + a.itemSize + (a.isInterleavedBufferAttribute ? 'I' : '') + ':' + a.array.constructor.name).join(' '), 'idx', icount); throw err; }
    // The cache owns one reference, so freeing an entity that used this mesh never destroys it while others still
    // can (shared geometry: puffs, shells, loot). It is released when the game disposes the geometry.
    if (!reuse) { mesh.incRefCount(); if (e) this.releaseMesh(e.mesh); }
    if (!e) {
      e = { mesh, ver, count: count * 1e7 + icount }; this.geos.set(key, e);
      g.addEventListener('dispose', () => { const c = this.geos.get(key); if (c) { c.alive = false; this.geos.delete(key); this.releaseMesh(c.mesh); } });
    } else { e.ver = ver; e.mesh = mesh; e.count = count * 1e7 + icount; }
    return e;
  }
  private releaseMesh(m: any) { m.decRefCount(); if (m.refCount <= 0) m.destroy(); }
  private material(tm: THREE.Material, kind: string): any {
    let e = this.mats.get(tm.uuid + kind);
    if (!e) { const pm = new pc.StandardMaterial(); pm.name = tm.name || tm.type; pm.useSkybox = false; e = { pm, sig: '', seen: 0 }; this.mats.set(tm.uuid + kind, e); }
    if (e.seen === this.frame) return e.pm; e.seen = this.frame;
    const m: any = tm, pm = e.pm;
    const unlit = !m.isMeshStandardMaterial;
    const col = m.color as THREE.Color | undefined, em = m.emissive as THREE.Color | undefined;
    // what the game can change at run time, as numbers: compared in place each frame (no strings, no garbage)
    const v = e.v ?? (e.v = new Float64Array(20).fill(NaN)); let same = true; let i = 0;
    const put = (x: number) => { if (v[i] !== x) { v[i] = x; same = false; } i++; };
    put(m.version); put(col ? col.r : -1); put(col ? col.g : -1); put(col ? col.b : -1); put(em ? em.r : -1); put(em ? em.g : -1); put(em ? em.b : -1);
    put(m.emissiveIntensity ?? 0); put(m.opacity); put(m.transparent ? 1 : 0); put(m.side); put(m.depthWrite ? 1 : 0); put(m.depthTest ? 1 : 0);
    put(m.map ? m.map.version : -1); put(m.roughness ?? -1); put(m.metalness ?? -1); put(m.blending); put(m.vertexColors ? 1 : 0); put(m.fog === false ? 0 : 1);
    if (same && e.sig === 'ok') return pm; e.sig = 'ok';
    if (unlit) {
      pm.useLighting = false; pm.diffuse = new pc.Color(0, 0, 0); pm.emissive = col ? srgb(col) : new pc.Color(1, 1, 1); pm.emissiveIntensity = 1;
      pm.emissiveVertexColor = !!m.vertexColors;
      if (m.map) { pm.emissiveMap = this.texture(m.map); pm.opacityMap = pm.emissiveMap; pm.opacityMapChannel = 'a'; }
    } else {
      pm.useLighting = true; pm.diffuse = col ? srgb(col) : new pc.Color(1, 1, 1); pm.diffuseVertexColor = !!m.vertexColors;
      pm.useMetalness = true; pm.metalness = m.metalness ?? 0; pm.gloss = 1 - (m.roughness ?? 1); pm.glossInvert = false;
      pm.emissive = em ? srgb(em) : new pc.Color(0, 0, 0); pm.emissiveIntensity = em ? m.emissiveIntensity : 0;
      if (m.map) pm.diffuseMap = this.texture(m.map);
    }
    pm.useFog = m.fog !== false;
    pm.opacity = m.opacity;
    const additive = m.blending === THREE.AdditiveBlending;
    pm.blendType = additive ? pc.BLEND_ADDITIVEALPHA : (m.transparent || m.opacity < 1) ? pc.BLEND_NORMAL : pc.BLEND_NONE;
    pm.depthWrite = m.depthWrite !== false && !additive; pm.depthTest = m.depthTest !== false;
    pm.cull = m.side === THREE.DoubleSide ? pc.CULLFACE_NONE : m.side === THREE.BackSide ? pc.CULLFACE_FRONT : pc.CULLFACE_BACK;
    pm.update();
    return pm;
  }

  // ---------------- per-object mirroring ----------------
  private entryFor(o: THREE.Object3D, kind: string): Entry | null {
    let e = this.entries.get(o);
    const mo = o as any;
    const tmat: THREE.Material = Array.isArray(mo.material) ? mo.material[0] : mo.material;
    if (!tmat) return null;
    const prim = kind === 'lines' ? pc.PRIMITIVE_LINES : kind === 'linestrip' ? pc.PRIMITIVE_LINESTRIP : pc.PRIMITIVE_TRIANGLES;
    let geo: THREE.BufferGeometry = mo.geometry;
    if (kind === 'sprite' || kind === 'points') geo = this.spriteGeo();
    const flat = !!(tmat as any).flatShading;
    // fast path: same geometry object, unchanged vertices, same material flatness → the cached mesh is still right
    const pv = (geo.attributes.position as any)?.version ?? 0;
    const ge = e && e.g === geo && e.gv === pv && e.gf === flat && e.ge && e.ge.alive !== false && e.ge.mesh === e.mi.mesh ? e.ge : this.geometry(geo, flat, prim);
    const pm = this.material(tmat, kind);
    if (!e) {
      const ent = new pc.Entity(o.name || o.type);
      const mi = new pc.MeshInstance(ge.mesh, pm);
      if (kind === 'skinned') { const k = this.skeleton((o as THREE.SkinnedMesh).skeleton); const si = new pc.SkinInstance(k.skin); si.bones = k.bones; ge.mesh.skin = k.skin; mi.skinInstance = si; }
      ent.addComponent('render', { meshInstances: [mi] });
      ent.render.castShadows = !!o.castShadow; ent.render.receiveShadows = !!o.receiveShadow;
      this.root.addChild(ent);
      e = { obj: o, ent, mi, geoKey: '', matUuid: tmat.uuid, seen: 0, enabled: true, m: new Float64Array(16).fill(NaN), kind };
      this.entries.set(o, e);
    } else {
      if (e.mi.mesh !== ge.mesh) e.mi.mesh = ge.mesh;
      if (e.mi.material !== pm) e.mi.material = pm;
      const cs = !!o.castShadow, rs = !!o.receiveShadow;
      if (e.ent.render.castShadows !== cs) e.ent.render.castShadows = cs;
      if (e.ent.render.receiveShadows !== rs) e.ent.render.receiveShadows = rs;
    }
    if (o.renderOrder) e.mi.drawOrder = o.renderOrder;
    e.g = geo; e.gv = pv; e.gf = flat; e.ge = ge;
    return e;
  }
  private spriteGeo(): THREE.BufferGeometry { if (!this.quad) { this.quad = new THREE.PlaneGeometry(1, 1); } return this.quad; }
  // Compare at Three.js source precision. Rounding cached transforms to float32 defeats reuse.
  private place(e: Entry, mw: THREE.Matrix4, camera: THREE.Camera) {
    const a = mw.elements; let same = true;
    for (let i = 0; i < 16; i++) if (e.m[i] !== a[i]) { same = false; break; }
    if (same && e.kind !== 'sprite') return;
    e.m.set(a);
    mw.decompose(tmpP, tmpQ, tmpS);
    if (e.kind === 'sprite') { camera.getWorldQuaternion(tmpQ); const rot = (e.obj as any).material.rotation || 0; if (rot) tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rot)); }
    e.ent.setLocalPosition(tmpP.x, tmpP.y, tmpP.z);
    e.ent.setLocalRotation(tmpQ.x, tmpQ.y, tmpQ.z, tmpQ.w);
    e.ent.setLocalScale(tmpS.x, tmpS.y, e.kind === 'sprite' ? 1 : tmpS.z);
  }
  private instancing(e: Entry, im: THREE.InstancedMesh) {
    const ver = im.instanceMatrix.version, n = im.count;
    if (e.instVer === ver && e.instCount === n && e.instVb) return;
    const data = new Float32Array(im.instanceMatrix.array.buffer, im.instanceMatrix.array.byteOffset, n * 16).slice();
    if (e.instVb) e.instVb.destroy();
    const fmt = pc.VertexFormat.getDefaultInstancingFormat(this.device);
    e.instVb = new pc.VertexBuffer(this.device, fmt, Math.max(1, n), { data });
    e.mi.setInstancing(e.instVb); e.mi.instancingCount = n;
    // bounds over every instance, so PlayCanvas culls (and casts shadows for) the whole set, not the base mesh at the origin
    if (!im.boundingBox) im.computeBoundingBox();
    const bb = im.boundingBox!, mn = bb.min, mx = bb.max;
    const ab = new pc.BoundingBox(); ab.setMinMax(new pc.Vec3(mn.x, mn.y, mn.z), new pc.Vec3(mx.x, mx.y, mx.z));
    e.mi.setCustomAabb(ab);
    e.instVer = ver; e.instCount = n;
  }
  /** three.js draws a point as a screen square of size × tan(fov/2) world units (sizeAttenuation); here each point
   *  is an instanced camera-facing quad of that size. */
  private pointsInstancing(e: Entry, pts: THREE.Points, camera: THREE.Camera) {
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute, n = pos.count;
    const pm: any = pts.material, cam = camera as THREE.PerspectiveCamera;
    const side = pm.sizeAttenuation === false ? 0 : pm.size * Math.tan((cam.fov ?? 72) * Math.PI / 360);
    camera.getWorldQuaternion(tmpQ);
    const data = new Float32Array(Math.max(1, n) * 16), m = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const camPos = camera.getWorldPosition(new THREE.Vector3());
    const H = this.device.height || innerHeight;
    const mn = new THREE.Vector3(Infinity, Infinity, Infinity), mx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(pts.matrixWorld);
      // a fixed pixel size (no attenuation) becomes a world size that grows with distance
      const s = side || pm.size * 2 * v.distanceTo(camPos) * Math.tan((cam.fov ?? 72) * Math.PI / 360) / H;
      m.compose(v, tmpQ, sc.set(s, s, s)); m.toArray(data, i * 16);
      mn.min(v); mx.max(v);
    }
    if (e.instVb && e.instCount === n) e.instVb.setData(data);
    else { if (e.instVb) e.instVb.destroy(); e.instVb = new pc.VertexBuffer(this.device, pc.VertexFormat.getDefaultInstancingFormat(this.device), Math.max(1, n), { data }); e.mi.setInstancing(e.instVb); e.instCount = n; }
    e.mi.instancingCount = n;
    const ab = new pc.BoundingBox(); ab.setMinMax(new pc.Vec3(mn.x - 1, mn.y - 1, mn.z - 1), new pc.Vec3(mx.x + 1, mx.y + 1, mx.z + 1)); e.mi.setCustomAabb(ab);
  }
  private light(l: THREE.Light) {
    let e = this.lights.get(l);
    const L: any = l;
    if (!e) {
      const ent = new pc.Entity(l.type);
      if (L.isDirectionalLight) ent.addComponent('light', { type: 'directional', castShadows: !!l.castShadow, shadowResolution: 2048, shadowDistance: 64, numCascades: 2, shadowBias: 0.25, normalOffsetBias: 0.04 });
      else if (L.isPointLight) ent.addComponent('light', { type: 'omni', castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
      else if (L.isSpotLight) ent.addComponent('light', { type: 'spot', castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
      if (ent.light) this.app.root.addChild(ent);
      e = { ent, seen: 0 }; this.lights.set(l, e);
    }
    e.seen = this.frame;
    const ent = e.ent; if (!ent.light) return;
    l.matrixWorld.decompose(tmpP, tmpQ, tmpS);
    ent.setPosition(tmpP.x, tmpP.y, tmpP.z);
    ent.light.color = srgb(l.color);
    if (L.isDirectionalLight) {
      const t = L.target.getWorldPosition(new THREE.Vector3());
      ent.lookAt(t.x, t.y, t.z); ent.rotateLocal(90, 0, 0);
      ent.light.intensity = pcIntensity(l.intensity / Math.PI);
      const cs = !!l.castShadow && this.shadowMap.enabled; if (ent.light.castShadows !== cs) ent.light.castShadows = cs;
      const res = L.shadow?.mapSize?.x ?? 2048; if (ent.light.shadowResolution !== res) ent.light.shadowResolution = res;
      const near = !!l.userData.near, casc = near ? 1 : 2; if (ent.light.numCascades !== casc) { ent.light.numCascades = casc; ent.light.shadowDistance = near ? 34 : 64; }   // "near": one map instead of two, for phones
    } else {
      ent.light.range = L.distance > 0 ? L.distance : 30;
      ent.light.intensity = pcIntensity(l.intensity * pointK(L.decay ?? 2) / Math.PI);
    }
  }

  // ---------------- render ----------------
  render(scene: THREE.Scene, camera: THREE.Camera) {
    this.frame++;
    if (scene.matrixWorldAutoUpdate !== false) scene.updateMatrixWorld();
    if (!camera.parent) camera.updateMatrixWorld();
    const sc = this.app.scene;
    // sky and fog
    const bg = scene.background as THREE.Color | null;
    if (bg && (bg as any).isColor) this.camEnt.camera.clearColor = srgb(bg);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      const fc = srgb(fog.color);
      if (sc.fog && typeof sc.fog === 'object') { sc.fog.type = pc.FOG_LINEAR; sc.fog.color = fc; sc.fog.start = fog.near; sc.fog.end = fog.far; }
      else { sc.fog = pc.FOG_LINEAR; sc.fogColor = fc; sc.fogStart = fog.near; sc.fogEnd = fog.far; }
    }
    // camera
    const cam = camera as THREE.PerspectiveCamera;
    camera.matrixWorld.decompose(tmpP, tmpQ, tmpS);
    this.camEnt.setPosition(tmpP.x, tmpP.y, tmpP.z); this.camEnt.setRotation(tmpQ.x, tmpQ.y, tmpQ.z, tmpQ.w);
    if (cam.isPerspectiveCamera) { const c = this.camEnt.camera; if (c.fov !== cam.fov) c.fov = cam.fov; if (c.nearClip !== cam.near) c.nearClip = cam.near; if (c.farClip !== cam.far) c.farClip = cam.far; }
    sc.exposure = this.toneMappingExposure;
    // the graph
    let amb = new THREE.Color(0, 0, 0), fill = new THREE.Color(0, 0, 0), calls = 0;
    const visit = (o: THREE.Object3D) => {
      if (!o.visible) return;
      const a: any = o;
      if (a.isLight) {
        if (a.isHemisphereLight) {
          // three.js: irradiance = mix(ground, sky, 0.5 + 0.5·n.y). Here: (sky+ground)/2 as ambient, plus (sky−ground)/2
          // from a shadowless light straight down, which is exact for floors and walls (n.y ≥ 0).
          const k = a.intensity, s0 = a.color, g0 = a.groundColor;
          amb.r += (s0.r + g0.r) / 2 * k; amb.g += (s0.g + g0.g) / 2 * k; amb.b += (s0.b + g0.b) / 2 * k;
          fill.r += Math.max(0, s0.r - g0.r) / 2 * k; fill.g += Math.max(0, s0.g - g0.g) / 2 * k; fill.b += Math.max(0, s0.b - g0.b) / 2 * k;
        }
        else if (a.isAmbientLight) { amb.r += a.color.r * a.intensity; amb.g += a.color.g * a.intensity; amb.b += a.color.b * a.intensity; }
        else this.light(a);
      } else if (a.isMesh || a.isPoints || a.isLine || a.isSprite) {
        const kind = a.isSprite ? 'sprite' : a.isPoints ? 'points' : a.isLineSegments ? 'lines' : a.isLine ? 'linestrip' : a.isSkinnedMesh ? 'skinned' : 'mesh';
        if (a.isSkinnedMesh) this.skeleton(a.skeleton);
        const mat = Array.isArray(a.material) ? a.material[0] : a.material;
        const pos = a.geometry?.attributes?.position, dr = a.geometry?.drawRange;
        const drawable = a.isSprite || (pos && pos.count > 0 && (!dr || dr.count > 0));
        if (mat && mat.visible !== false && drawable && (!a.isInstancedMesh || a.count > 0)) {
          const e = this.entryFor(o, kind);
          if (e) {
            e.seen = this.frame; if (!e.enabled) { e.ent.enabled = true; e.enabled = true; }
            if (kind !== 'skinned' && kind !== 'points') this.place(e, o.matrixWorld, camera);
            if (a.isInstancedMesh) this.instancing(e, a);
            if (kind === 'points') this.pointsInstancing(e, a, camera);
            calls++;
          }
        }
      }
      const ch = o.children; for (let i = 0; i < ch.length; i++) visit(ch[i]);
    };
    visit(scene); if (!camera.parent) visit(camera);
    amb.multiplyScalar(1 / Math.PI); sc.ambientLight = srgb(amb);
    if (!this.fillEnt) { this.fillEnt = new pc.Entity('hemi-fill'); this.fillEnt.addComponent('light', { type: 'directional', castShadows: false, intensity: 0 }); this.fillEnt.setEulerAngles(0, 0, 0); this.app.root.addChild(this.fillEnt); }
    const fm = Math.max(fill.r, fill.g, fill.b);
    if (fm > 0) { this.fillEnt.light.color = srgb(new THREE.Color(fill.r / fm, fill.g / fm, fill.b / fm)); this.fillEnt.light.intensity = pcIntensity(fm / Math.PI); } else this.fillEnt.light.intensity = 0;
    // anything not drawn this frame is switched off; things gone for a while are freed
    for (const [o, e] of this.entries) {
      if (e.seen === this.frame) continue;
      if (e.enabled) { e.ent.enabled = false; e.enabled = false; }
      if (this.frame - e.seen > 600 && !o.parent) { e.ent.destroy(); if (e.instVb) e.instVb.destroy(); this.entries.delete(o); }
    }
    for (const [l, e] of this.lights) { const on = e.seen === this.frame; if (e.ent.enabled !== on) e.ent.enabled = on; if (!on && !l.parent) { e.ent.destroy(); this.lights.delete(l); } }
    // the game's performance overlay (F3) reads these: PlayCanvas's own count for this very frame (its public total is of everything
    // since its last tick, which is none or several of ours: that was the draw count of zero seen now and then before 0.11.0)
    const before = this.device._drawCallsPerFrame; this.app.render(); const after = this.device._drawCallsPerFrame;
    this.info.render.calls = Number.isFinite(after) && Number.isFinite(before) ? after - before : this.app.stats.drawCalls?.total ?? calls; this.info.render.triangles = this.app.stats.frame?.triangles ?? 0; this.info.render.frame = this.frame;
  }
}
