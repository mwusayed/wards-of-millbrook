// P08 audit tool: validate data-plan.json against the runtime dump, QUESTS and the survey. Prints PASS/WARN/FAIL lines
// and exits non-zero on any FAIL. Read-only.  Run: npx tsx playcanvas/audit/p08/tools/validate-plan.cjs
// (tsx so QUESTS can be read straight from src/sim/story.ts for the pin checks)
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const W = read('world.json'), REG = read('registry.json'), P = read('data-plan.json'), GEO = read('geometry.json');
const GR = (() => { const [x0, x1, z0, z1] = GEO.grid.bounds, CS = GEO.grid.CS; return { CS, X0: x0, Z0: z0, GW: Math.round((x1 - x0) / CS), GH: Math.round((z1 - z0) / CS) }; })();   // same grid as analyse.cjs
const { QUESTS } = require('../../../../src/sim/story.ts');
let fails = 0, warns = 0;
const out = (k, msg) => { if (k === 'FAIL') fails++; if (k === 'WARN') warns++; console.log(`${k.padEnd(4)} ${msg}`); };
const check = (ok, msg, warn = false) => out(ok ? 'PASS' : warn ? 'WARN' : 'FAIL', msg);
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const span = (from, to) => { if (from === 'all day') return [...Array(1440).keys()]; const a = mins(from), b = mins(to), r = []; for (let k = a; k !== b; k = (k + 1) % 1440) r.push(k); return r; };

// 1. coverage of the documented roster
const ids = W.folk.map(f => f.id), counts = REG.counts;
check(ids.length === 67, `registry entries: ${ids.length} (documented 67)`);
for (const [g, n] of [['Millbrook', 17], ['East', 22], ['West', 16], ['South', 12]]) check(counts[g] === n, `${g}: ${counts[g]} entries (documented ${n})`);
check(new Set(ids).size === ids.length, 'every NPC id is unique');
check(P.residents.length === ids.length && ids.every(id => P.residents.some(r => r.id === id)), 'every registry entry has a plan row');
const people = new Set(W.folk.map(f => f.name.replace(/, staring at nothing$/, ', charcoal burner')));
check(people.size === 66, `distinct people: ${people.size} (gorse and gorse_lost are one person in two states)`, true);

// 2. homes: every Millbrook resident has a proposal or an explicit open item; U2 rows all accounted for
const mb = P.residents.filter(r => r.group === 'Millbrook');
for (const r of mb) check(!!r.household || !!r.open, `${r.id}: ${r.household ? 'household ' + r.household : 'OPEN ' + r.open}`);
const U2 = ['bram', 'sera', 'cael', 'tomlin', 'maren', 'brannic', 'dorran', 'aldric', 'lira', 'tolan', 'renn', 'vole', 'petch', 'fenn', 'yara', 'pip', 'noname'];
check(U2.every(id => mb.some(r => r.id === id)), `all ${U2.length} residents named in the U2 home table have rows`);
const hh = Object.fromEntries(P.households.map(h => [h.id, h]));
for (const h of P.households) {
  const ok = h.shell || (h.site && h.site.minX !== undefined);
  check(!!ok, `${h.id}: ${h.shell ? 'existing ' + h.shell.name : h.site && h.site.minX !== undefined ? `site ${h.site.id} x ${h.site.minX}..${h.site.maxX} z ${h.site.minZ}..${h.site.maxZ}` : 'NO building or free site'}`);
  for (const m of h.members) check(P.residents.find(r => r.id === m)?.household === h.id, `${h.id}: member ${m} points back to it`);
}
const beds = mb.filter(r => r.bed).map(r => r.bed);
check(new Set(beds).size === beds.length, `beds are unique per resident (${beds.length} beds)`);

// 3. quest pins come from real QUESTS text
for (const p of P.pins) {
  const q = QUESTS.find(x => x.id === p.quest), st = q && q.stages[p.stage];
  const text = st ? (typeof st.text === 'function' ? st.text.toString() : st.text) : '';
  const npcs = st ? [...(st.talks || []).map(t => t.npc), ...String(typeof st.where === 'function' ? st.where.toString() : st.where || '').match(/npc:([a-z_]+)/g)?.map(s => s.slice(4)) || []] : [];
  check(!!st && text.includes(p.excerpt) && npcs.includes(p.npc), `pin ${p.npc} ${p.quest}:${p.stage} "${p.excerpt}"`);
}

// 4. protected windows: a full day with no overlap; spot windows sit inside the source window of the same stop
const fol = Object.fromEntries(W.folk.map(f => [f.id, f]));
const stopAtMin = (f, m) => { const h = m / 60, hh = h < 6 ? h + 24 : h; const i = f.stops.findIndex(s => hh >= s.from && hh < s.to); return i < 0 ? 0 : i; };
for (const r of P.residents) {
  const cover = new Uint8Array(1440); let overlap = 0;
  for (const p of r.protect) for (const k of span(p.from, p.to)) { if (cover[k]) overlap++; cover[k] = 1; }
  const gaps = cover.reduce((a, v) => a + (v ? 0 : 1), 0);
  if (gaps || overlap) check(false, `${r.id}: protect windows cover the day (gaps ${gaps} min, overlap ${overlap} min)`);
}
check(true, 'protect windows of all 67 rows cover 24 h with no overlap (failures listed above if any)');
for (const r of mb) {
  const f = fol[r.id];
  for (const p of r.protect.filter(p => p.class === 'spot')) {
    const ks = span(p.from, p.to), stops = new Set(ks.map(k => stopAtMin(f, k)));
    const pos = [...stops].map(i => f.stops[i]), same = pos.every(s => Math.hypot(s.x - pos[0].x, s.z - pos[0].z) < 1.0);
    check(same, `${r.id}: spot ${p.from}-${p.to} uses one source position (${pos.map(s => `${s.x},${s.z}`).join(' / ')})`);
  }
  // minutes where the source has the resident at a working stop but the proposal only promises "available"
  const src = new Uint8Array(1440), prop = new Uint8Array(1440);
  for (const p of r.protect) for (const k of span(p.from, p.to)) prop[k] = p.class === 'spot' || p.class === 'place' ? 1 : 0;
  // compare by position, not stop index: a second stop at the same spot (Tolan's night stop) counts as the same place
  const workPos = [...new Set(r.protect.filter(p => p.class === 'spot' || p.class === 'place').flatMap(p => span(p.from, p.to).map(k => stopAtMin(f, k))))].map(i => f.stops[i]);
  const atWork = k => { const s = f.stops[stopAtMin(f, k)]; return workPos.some(w => Math.hypot(w.x - s.x, w.z - s.z) < 1.0); };
  let moved = 0; for (let k = 0; k < 1440; k++) if (atWork(k) && !prop[k]) moved++;
  if (moved) check(false, `${r.id}: ${moved} source minutes at a protected stop become "available" (${r.protect.filter(p => p.class === 'available').map(p => p.why).join('; ')})`, true);
}
// the six residents the guide names: their source working hours stay spot/place
for (const id of ['petch', 'tolan', 'renn', 'lira', 'aldric', 'maren']) { const r = mb.find(x => x.id === id); check(r.protect.some(p => p.class === 'spot' || p.class === 'place'), `${id}: named working location protected (${r.protect.filter(p => p.class !== 'available').map(p => `${p.from}${p.to ? '-' + p.to : ''} ${p.class}`).join(', ')})`); }
// Renn must be on the gate for mq4's 20:00-04:00 talks: covered by a spot window or by the mq4 pin
const renn = mb.find(r => r.id === 'renn');
check(renn.pins.includes('mq4:1') && renn.pins.includes('mq4:2'), 'renn: mq4 stages 1-2 (nightNow 20:00-04:00) are pinned to the source schedule');

// 5. the pilot household geometry
const pl = P.pilot, I = pl.interior, F = pl.furniture;
const inBox = (b, x, z, pad = 0) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;
for (const b of F) check(b.minX >= I.minX && b.maxX <= I.maxX && b.minZ >= I.minZ && b.maxZ <= I.maxZ, `pilot furniture ${b.id} inside the interior`);
for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const a = F[i], b = F[j];
  const ov = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 0.01 && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 0.01;
  if (ov && !(a.privy && b.privy)) check(false, `pilot furniture ${a.id} overlaps ${b.id}`); }
check(pl.door.gap.z1 - pl.door.gap.z0 >= 1.0, `pilot doorway ${(pl.door.gap.z1 - pl.door.gap.z0).toFixed(2)} m wide (>= 1.0)`);
check(pl.privyDoor.x1 - pl.privyDoor.x0 >= 0.7, `pilot privy door ${(pl.privyDoor.x1 - pl.privyDoor.x0).toFixed(2)} m wide (>= 0.7; the player's bathroom door is 0.93)`);
// interior walk grid (0.1 m cells, 0.3 m actor radius) with the furniture as obstacles
const C = 0.1, NX = Math.round((I.maxX - I.minX) / C), NZ = Math.round((I.maxZ - I.minZ) / C), g = new Uint8Array(NX * NZ);
for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const px = I.minX + (x + 0.5) * C, pz = I.minZ + (z + 0.5) * C;
  if (px < I.minX + 0.3 || px > I.maxX - 0.3 || pz < I.minZ + 0.3 || pz > I.maxZ - 0.3) g[z * NX + x] = 1;
  for (const b of F) if (inBox(b, px, pz, 0.3)) g[z * NX + x] = 1; }
const pathLen = (g, NX, NZ, ox, oz, c, a, b) => {   // Dijkstra over 8 neighbours (no corner cutting) with a binary heap; metres or null
  const cell = (x, z) => [Math.floor((x - ox) / c), Math.floor((z - oz) / c)], [sx, sz] = cell(a.x, a.z), [tx, tz] = cell(b.x, b.z);
  if (sx < 0 || sz < 0 || sx >= NX || sz >= NZ || tx < 0 || tz < 0 || tx >= NX || tz >= NZ || g[sz * NX + sx] || g[tz * NX + tx]) return null;
  const d = new Float64Array(NX * NZ).fill(Infinity), T = tz * NX + tx, heap = [];
  const push = (k, v) => { heap.push([k, v]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  d[sz * NX + sx] = 0; push(0, sz * NX + sx);
  while (heap.length) { const [du, u] = pop(); if (du > d[u]) continue; if (u === T) return +(du * c).toFixed(1);
    const ux = u % NX, uz = (u / NX) | 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const x = ux + dx, z = uz + dz; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; const v = z * NX + x; if (g[v]) continue;
      if (dx && dz && (g[uz * NX + x] || g[z * NX + ux])) continue; const nd = du + (dx && dz ? Math.SQRT2 : 1); if (nd < d[v]) { d[v] = nd; push(nd, v); } } }
  return null; };
const inside = pl.door.inside;
for (const a of pl.anchors.filter(a => !a.outdoors)) {
  check(a.x > I.minX && a.x < I.maxX && a.z > I.minZ && a.z < I.maxZ, `pilot anchor ${a.id} inside the interior`);
  const blockers = F.filter(b => b.id !== a.onFurniture && !(a.inside === 'privy' && b.privy) && inBox(b, a.x, a.z, 0.15));
  check(!blockers.length, `pilot anchor ${a.id} clear of other furniture${blockers.length ? ' (hits ' + blockers.map(b => b.id).join(', ') + ')' : ''}`);
  const L = pathLen(g, NX, NZ, I.minX, I.minZ, C, inside, a.approach);
  check(L !== null, `pilot approach for ${a.id} reachable from the doorway (${L} m)`);
}
// privy: the approach is outside the enclosure and the seat inside it, through the door gap
const pd = pl.privyDoor, pa = pl.anchors.find(a => a.kind === 'privy');
check(pa.approach.z < pd.z && pa.z > pd.z && pa.x > pd.x0 && pa.x < pd.x1, 'pilot privy: approach outside, seat inside, in line with the door');
// world route from the new doorway to the stall, on the bot's grid rules with the west wall split at the gap
const CS = GR.CS, X0 = GR.X0, Z0 = GR.Z0, GW = GR.GW, GH = GR.GH, R = 0.30;
const boxes = W.colliders.map(([minX, maxX, minZ, maxZ, h]) => ({ minX, maxX, minZ, maxZ, h })).filter(b => b.h > 0.62);
const sh = pl.shell, wall = boxes.find(b => Math.abs(b.minX - (sh.minX - 0.15)) < 0.02 && Math.abs(b.maxX - (sh.minX + 0.15)) < 0.02 && b.minZ <= sh.minZ + 0.01 && b.maxZ >= sh.maxZ - 0.01);
check(!!wall, `pilot: bakery west wall collider found (${wall ? [wall.minX, wall.maxX, wall.minZ, wall.maxZ].join(',') : 'missing'})`);
const world = boxes.filter(b => b !== wall).concat(wall ? [{ ...wall, maxZ: pl.door.gap.z0 }, { ...wall, minZ: pl.door.gap.z1 }] : []).concat(F.filter(b => b.h > 0.62));
const wg = new Uint8Array(GW * GH);
for (const b of world) { const x0 = Math.max(0, Math.ceil((b.minX - R - X0) / CS - 0.5)), x1 = Math.min(GW - 1, Math.floor((b.maxX + R - X0) / CS - 0.5)), z0 = Math.max(0, Math.ceil((b.minZ - R - Z0) / CS - 0.5)), z1 = Math.min(GH - 1, Math.floor((b.maxZ + R - Z0) / CS - 0.5));
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) wg[z * GW + x] = 1; }
const walkL = pathLen(wg, GW, GH, X0, Z0, CS, { x: pl.door.inside.x, z: pl.door.inside.z }, { x: pl.stall.x, z: pl.stall.z + 0.4 });
check(walkL !== null, `pilot: walk from inside the bakery to the stall ${walkL} m (${walkL ? (walkL / 1.6).toFixed(1) : '?'} game minutes at 1.6 m/s, 1 game minute per real second)`);
const bedL = pathLen(wg, GW, GH, X0, Z0, CS, { x: 18.35, z: 7.3 }, { x: pl.door.outside.x, z: pl.door.outside.z });
check(bedL !== null, `pilot: bed to outside the doorway ${bedL} m on the world grid`);
// morning critical path with the worst wake jitter (+30 min): privy, wash, breakfast and the walk must fit before 06:00
const wake = mins(mb.find(r => r.id === 'bram').routine.wake) + 30, need = 4 + 6 + 15 + Math.ceil((walkL || 30) / 1.6) + 5;
check(wake + need <= 360, `pilot morning: latest wake ${Math.floor(wake / 60)}:${String(wake % 60).padStart(2, '0')} + ${need} min (privy 4, wash 6, breakfast 15, walk, margin 5) fits before 06:00; dough work fills what is left`);
const eve = 1200 + Math.ceil((walkL || 30) / 1.6), bedT = mins(mb.find(r => r.id === 'bram').routine.bed) - 30;
check(eve + 4 + 20 <= bedT, `pilot evening: home ${Math.floor(eve / 60)}:${String(eve % 60).padStart(2, '0')}, privy and supper fit before the earliest bed time`);
// 6. new building sites stay clear of solid geometry and inside the palisade
for (const h of P.households.filter(h => h.site && h.site.minX !== undefined)) {
  const s = h.site, par = s.attach ? W.buildings.find(b => b.name === s.attach) : null;
  const own = ([a, b, c, d]) => par && a >= par.minX - 0.31 && b <= par.maxX + 0.31 && c >= par.minZ - 0.31 && d <= par.maxZ + 0.31;   // the shared wall of an annex
  const hit = W.colliders.filter(cb => { const [a, b, c, d, hh] = cb; return hh > 0.05 && !own(cb) && Math.min(b, s.maxX) - Math.max(a, s.minX) > 0 && Math.min(d, s.maxZ) - Math.max(c, s.minZ) > 0; });
  const touches = !par || Math.abs(s.maxX - par.minX) <= 0.3 || Math.abs(s.minX - par.maxX) <= 0.3 || Math.abs(s.maxZ - par.minZ) <= 0.3 || Math.abs(s.minZ - par.maxZ) <= 0.3;
  check(!hit.length && touches && s.minX > -42 && s.maxX < 42 && s.minZ > -26 && s.maxZ < 32, `${h.id}: site ${s.id} x ${s.minX}..${s.maxX} z ${s.minZ}..${s.maxZ} inside the palisade, over no collider${par ? ', sharing a wall of ' + par.name : ''} (${s.candidates} candidates)`);
}
console.log(`\n${fails} FAIL, ${warns} WARN`);
process.exit(fails ? 1 : 0);
