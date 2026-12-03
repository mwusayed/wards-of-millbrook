// Areas and walk grids: quarter-metre cells built from the game's colliders, A* with line-of-sight smoothing.
import { bot } from './state';
import { mem } from './memory';
export interface Area { id: string; X0: number; Z0: number; GW: number; GH: number; cells?: Uint8Array; at?: number; g?: Float32Array; st?: Uint32Array; shut?: Uint32Array; from?: Int32Array; stamp: number; temp: Map<number, number> }
export const CS = 0.25, R = 0.30;   // quarter-metre cells; clearance just under the player's 0.35 m (the bathroom door is 0.93 m)
export const mk = (id: string, x0: number, x1: number, z0: number, z1: number): Area => ({ id, X0: x0, Z0: z0, GW: Math.round((x1 - x0) / CS), GH: Math.round((z1 - z0) / CS), stamp: 0, temp: new Map() });
export const AREAS: Area[] = [mk('vale', -72, 100, -36, 140), mk('mill', -40, 40, -385, -285), mk('chapel', 120, 200, -385, -285)];
export const areaAt = (x: number, z: number) => AREAS.find(a => x >= a.X0 && x < a.X0 + a.GW * CS && z >= a.Z0 && z < a.Z0 + a.GH * CS) ?? null;
export function buildGrid(g: any, a: Area, useMem = true) {
  const c = new Uint8Array(a.GW * a.GH);
  for (const b of g.world.colliders) {
    if (b.h <= 0.62) continue;                                              // steps and low ledges are walked over
    const x0 = Math.max(0, Math.ceil((b.minX - R - a.X0) / CS - 0.5)), x1 = Math.min(a.GW - 1, Math.floor((b.maxX + R - a.X0) / CS - 0.5));
    const z0 = Math.max(0, Math.ceil((b.minZ - R - a.Z0) / CS - 0.5)), z1 = Math.min(a.GH - 1, Math.floor((b.maxZ + R - a.Z0) / CS - 0.5));
    if (x1 < x0 || z1 < z0) continue;                                       // outside (a negative fill end would wrap)
    for (let z = z0; z <= z1; z++) c.fill(1, z * a.GW + x0, z * a.GW + x1 + 1);
  }
  if (useMem && a.id === 'vale') {                                          // spots learned the hard way (three times over)
    const n = new Map<number, number>(); for (const i of mem.stuck.vale ?? []) n.set(i, (n.get(i) ?? 0) + 1);
    for (const [i, k] of n) if (k >= 3 && i >= 0 && i < c.length) c[i] = 1;
  }
  a.cells = c; a.at = performance.now();
}
export const cellOf = (a: Area, x: number, z: number): [number, number] => [Math.floor((x - a.X0) / CS), Math.floor((z - a.Z0) / CS)];
export function free(a: Area, cx: number, cz: number) {
  if (cx < 0 || cz < 0 || cx >= a.GW || cz >= a.GH || a.cells![cz * a.GW + cx]) return false;
  if (a.temp.size) { const k = cz * a.GW + cx, e = a.temp.get(k); if (e !== undefined) { if (e > bot.bt) return false; a.temp.delete(k); } }
  return true;
}
export function nearestFree(a: Area, cx: number, cz: number): [number, number] | null {
  if (free(a, cx, cz)) return [cx, cz];
  for (let r = 1; r < 28; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && free(a, cx + dx, cz + dz)) return [cx + dx, cz + dz];
  return null;
}
export function findPath(a: Area, sx: number, sz: number, tx: number, tz: number): { x: number; z: number }[] | null {
  const N = a.GW * a.GH;
  if (!a.g) { a.g = new Float32Array(N); a.st = new Uint32Array(N); a.shut = new Uint32Array(N); a.from = new Int32Array(N); }
  const s0 = nearestFree(a, ...cellOf(a, sx, sz)), t0 = nearestFree(a, ...cellOf(a, tx, tz)); if (!s0 || !t0) return null;
  const st = ++a.stamp, G = a.g!, ST = a.st!, SH = a.shut!, FR = a.from!, GW = a.GW;
  const S = s0[1] * GW + s0[0], T = t0[1] * GW + t0[0];
  const heap: number[] = [], hf: number[] = [];
  const push = (n: number, f: number) => { heap.push(n); hf.push(f); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [hf[p], hf[i]] = [hf[i], hf[p]]; i = p; } };
  const pop = () => { const n = heap[0], ln = heap.pop()!, lf = hf.pop()!; if (heap.length) { heap[0] = ln; hf[0] = lf; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && hf[l] < hf[m]) m = l; if (r < heap.length && hf[r] < hf[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [hf[m], hf[i]] = [hf[i], hf[m]]; i = m; } } return n; };
  const h = (n: number) => { const dx = Math.abs((n % GW) - t0[0]), dz = Math.abs(((n / GW) | 0) - t0[1]); return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)) * 1.2; };
  ST[S] = st; G[S] = 0; FR[S] = -1; push(S, h(S));
  let found = false;
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.length) {
    const n = pop(); if (n === T) { found = true; break; }
    if (SH[n] === st) continue; SH[n] = st;                                  // a stale duplicate in the heap
    const cx = n % GW, cz = (n / GW) | 0, gn = G[n];
    for (const [dx, dz, c] of D) {
      const nx = cx + dx, nz = cz + dz; if (!free(a, nx, nz)) continue;
      if (dx && dz && (!free(a, cx + dx, cz) || !free(a, cx, cz + dz))) continue;   // no squeezing past corners
      const m = nz * GW + nx, ng = gn + c;
      if (ST[m] === st && G[m] <= ng) continue;
      ST[m] = st; G[m] = ng; FR[m] = n; push(m, ng + h(m));
    }
  }
  if (!found) return null;
  const cells: number[] = []; for (let n = T; n !== -1; n = FR[n]) cells.push(n); cells.reverse();
  const sight = (p: number, q: number) => { let x0 = p % GW, z0 = (p / GW) | 0; const x1 = q % GW, z1 = (q / GW) | 0, dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0), sx = x0 < x1 ? 1 : -1, sz = z0 < z1 ? 1 : -1; let err = dx - dz; for (;;) { if (!free(a, x0, z0)) return false; if (x0 === x1 && z0 === z1) return true; const e2 = 2 * err; if (e2 > -dz) { err -= dz; x0 += sx; } if (e2 < dx) { err += dx; z0 += sz; } } };
  const out = [cells[0]]; let i = 0;
  while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !sight(cells[i], cells[j])) j--; out.push(cells[j]); i = j; }
  return out.slice(1).map(n => ({ x: a.X0 + ((n % GW) + 0.5) * CS, z: a.Z0 + (((n / GW) | 0) + 0.5) * CS }));
}
