// P09 tool: Bram's walk from the bakery doorway to his stall on the dumped colliders (P08 world.json) with the doorway
// opened, A* on 0.1 m cells, then string-pulled so every straight leg keeps 0.5 m from anything solid. Read-only.
// Run: node playcanvas/audit/p09/tools/commute.cjs
const fs = require('fs'), path = require('path');
const W = JSON.parse(fs.readFileSync(path.join(__dirname, '../../p08/world.json'), 'utf8'));
const CS = 0.1, X0 = -12, X1 = 16, Z0 = 0, Z1 = 16, GW = Math.round((X1 - X0) / CS), GH = Math.round((Z1 - Z0) / CS);
let boxes = W.colliders.map(([minX, maxX, minZ, maxZ, h]) => ({ minX, maxX, minZ, maxZ, h })).filter(b => b.h > 0.05);
const wall = boxes.find(b => b.minX === 11.85 && b.maxX === 12.15 && b.minZ === 6 && b.maxZ === 13);
boxes = boxes.filter(b => b !== wall).concat([{ ...wall, maxZ: 8.9 }, { ...wall, minZ: 10.1 }]);
const grid = pad => { const g = new Uint8Array(GW * GH); for (const b of boxes) for (let z = Math.max(0, Math.floor((b.minZ - pad - Z0) / CS)); z <= Math.min(GH - 1, Math.floor((b.maxZ + pad - Z0) / CS)); z++) for (let x = Math.max(0, Math.floor((b.minX - pad - X0) / CS)); x <= Math.min(GW - 1, Math.floor((b.maxX + pad - X0) / CS)); x++) g[z * GW + x] = 1; return g; };
const walk = grid(0.35), los = grid(0.5);
const cell = ([x, z]) => Math.floor((z - Z0) / CS) * GW + Math.floor((x - X0) / CS), ctr = i => [X0 + (i % GW + 0.5) * CS, Z0 + (Math.floor(i / GW) + 0.5) * CS];
function astar(a, b) { const S = cell(a), T = cell(b), d = new Float64Array(GW * GH).fill(Infinity), from = new Int32Array(GW * GH).fill(-1), h = []; d[S] = 0; h.push([0, S]);
  const pop = () => { let bi = 0; for (let i = 1; i < h.length; i++) if (h[i][0] < h[bi][0]) bi = i; return h.splice(bi, 1)[0]; };
  while (h.length) { const [du, u] = pop(); if (du > d[u]) continue; if (u === T) break; const ux = u % GW, uz = (u / GW) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const x = ux + dx, z = uz + dz; if (x < 0 || z < 0 || x >= GW || z >= GH) continue; const v = z * GW + x; if (walk[v] || (dx && dz && (walk[uz * GW + x] || walk[z * GW + ux]))) continue; const nd = du + (dx && dz ? Math.SQRT2 : 1); if (nd < d[v]) { d[v] = nd; from[v] = u; h.push([nd, v]); } } }
  const p = []; for (let i = T; i !== -1; i = from[i]) p.push(ctr(i)); return { len: d[T] * CS, pts: p.reverse() }; }
const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (los[cell([x, z])]) return false; } return true; };
const pull = pts => { const out = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; } return out; };
const inside = [12.9, 9.5], outside = [11.2, 9.5], stall = [-7, 6.4];
const r = astar(outside, stall), via = pull(r.pts).map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
let len = Math.hypot(outside[0] - inside[0], outside[1] - inside[1]); for (let i = 1; i < via.length; i++) len += Math.hypot(via[i][0] - via[i - 1][0], via[i][1] - via[i - 1][1]);
console.log(JSON.stringify({ astarMetres: +r.len.toFixed(2), via: [inside, outside, ...via.slice(1)], polylineMetres: +len.toFixed(2), gameMinutesAt16: +(len / 1.6).toFixed(1) }));
