// P08 audit tool: build the resident registry, the protected quest-service windows and the Millbrook geometry survey
// from the runtime dump (world.json) and the QUESTS extraction (quest-deps.json). Read-only; writes audit files only.
// Run: node playcanvas/audit/p08/tools/analyse.cjs
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..');
const W = JSON.parse(fs.readFileSync(path.join(DIR, 'world.json'), 'utf8'));
const Q = JSON.parse(fs.readFileSync(path.join(DIR, 'quest-deps.json'), 'utf8'));

// ---------------------------------------------------------------- facts copied from source (with line references)
// src/main.ts:2257 presentNow
const PRESENCE = {
  aldric: 'only after gateHeld (mq4)', tolan: 'until tolanGone (redink outcome)', garth: 'only after westGateOpen',
  gorse_lost: 'until gorseFreed (wq3)', gorse: 'only after gorseFreed (wq3)', vane: 'while crownFate !== 2', sully: 'while crownFate !== 2',
  lowdy: 'when the tidal flats are exposed, or 10-18, or 22-06 (hidden 06-10 and 18-22 otherwise)', marrow: 'while collectorFate !== 1',
};
// src/main.ts:1696-1722 openTalk services (talk menu); counters are separate interactables (see COUNTERS)
const NPC_SERVICES = {
  tomlin: 'food & drink; dice', maren: 'healing, blessing, draughts (talk menu only)', dorran: 'gear & repairs; blasting charge (sq1)',
  sera: 'buy & sell', bram: 'buy & sell', noname: 'fence: trade quietly (talk menu only)', vole: 'raider-tag bounty (talk only)', renn: 'raider-tag bounty (talk only)',
  tolan: 'debt book & Trust', lira: 'debt book & Trust after audit=3', hobb: 'farm shop (talk only)', ilse: 'apothecary (talk only)', corwin: 'gunsmith shop (talk only)',
  oskar: 'fishmonger (talk only)', tamsin: 'curios (talk only)', mags: 'pedlar (talk only)', wenna: 'food, drink, bed', dace: 'Lodge notices; Lodge stores',
  aldous: 'healing & blessing (talk menu)', joss: 'coach to Millbrook', merrin: 'song (talk only)', jowan: 'food & drink', pasco: 'chandlery', morwenna: 'fish auction',
  tegen: 'sea boots & tackle', elowen: "fishermen's blessing", bree: 'harbour notices after saltGapOpen', edda: 'Ash Road tag bounty (talk only)', pell: 'Ash Road tag bounty (talk only)',
};
// interactables that trade or serve in a keeper's name at any hour (src/main.ts interact/reachInteract/westInteract/southInteract)
const COUNTERS = {
  bram: ['market'], sera: ['market'], tomlin: ['bar', 'dice'], dorran: ['anvil'], maren: ['flame (blessing only)'], tolan: ['clerk'], brannic: ['ledger_desk (shift starts 08:00-15:00 only)'],
  wenna: ['inn_bar', 'inn_bed'], greta: ['bath'], dace: ['lodge_board', 'lodge_stores'], aldous: ['shrine'], corwin: ['gun_bench (cleaning)'], joss: ['coach_ash', 'coach_mb'],
  teague: ['inn_bar_w', 'inn_bed_w'], liss: ['inn_bed_w'], tobin: ['smithy_west', 'smithy_bench'], ebba: ['smokehouse'], marra: ['slipway'], thrush: ['thrush'], nettle: ['burner_trade'],
  jowan: ['inn_bar_s', 'inn_bed_s'], pasco: ['chandlery'], morwenna: ['auction'], tegen: ['shipwright'], elowen: ['sea_chapel'], bree: ['notice_coast', 'tide_table'], trewin: ['keeper_log'],
  marrow: ['customs_desk (src/sim/south.ts:111 marrowAtDesk = 07:00-19:00 decides the sq2 outcome)'],
};
// hour rules inside the simulation that assume where a resident is (protected in both directions)
const SIM_COUPLING = {
  marrow: 'src/sim/south.ts:111 marrowAtDesk() is true 07:00-19:00; the customs desk text says "come back when he has gone home (after 19:00)"',
  lowdy: 'src/sim/south.ts:49 lowdyOnFlats = flatsExposed (low water 08:00 and 20:00, about two hours either side); presence rule in src/main.ts:2257',
  renn: 'src/sim/story.ts:27 nightNow (20:00-04:00) gates mq4 stages 1-2 ("After 20:00, tell Renn you are ready")',
  cadoc: 'quest text wq2:0 "the Ring of Nine at dusk"; his 15:00-20:00 stop kneels at the Ring',
  brannic: 'src/sim/state.ts:589 canStartShift: shifts start 08:00-15:00 at his desk',
};
// the U2 Millbrook home proposals as carried by the guide (section 6); nothing here is approved
const U2_HOMES = {
  bram: ['Room behind bakery', 'Furnish closed shell'], sera: ['Store back room', 'Furnish closed shell'], cael: ['Her house', 'Furnish closed shell'],
  tomlin: ['Gilded Tankard upstairs', 'Stair and loft'], maren: ['Cell beside chapel', 'Small annex'], brannic: ['Counting House rooms above', 'Loft'],
  dorran: ['Cottage behind smithy', 'New cottage'], aldric: ["Aldric's Spire, separate rooms", 'Open usable ground-floor access; verify vertical route'],
  lira: ["Aldric's Spire, separate rooms", 'Open usable ground-floor access; verify vertical route'], tolan: ['Rented inn room', 'Assign a specific bed'],
  renn: ['South Gate Watch barracks', 'Two beds/bunks, mess, shared privy and trough; shifts'], vole: ['South Gate Watch barracks', 'Two beds/bunks, mess, shared privy and trough; shifts'],
  petch: ['Cottage near square', 'New cottage'], fenn: ['Cottage by west wall', 'New cottage; pelts outside'], yara: ['Herb cottage by chapel garden', 'New cottage'],
  pip: ['Not decided', 'Owner must choose household; no invented biography'], noname: ['Inn stable loft at night', 'Existing role exception by day'],
};
const GROUP = { town: 'Millbrook', east: 'East', march: 'West', west: 'West', coast: 'South' };

// ---------------------------------------------------------------- helpers
const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const stopIndex = (stops, hour) => { const h = hour < 6 ? hour + 24 : hour; const i = stops.findIndex(s => h >= s.from && h < s.to); return i < 0 ? 0 : i; };   // npcs.ts Townsfolk.stopAt
const ALLDAY = 1440;
const windowsOf = stops => {   // minute-exact windows starting at 06:00, the stopAt day boundary
  const out = []; let cur = null;
  for (let k = 0; k < 1440; k++) { const m = (k + 360) % 1440, i = stopIndex(stops, m / 60);
    if (!cur || cur.i !== i) { cur = { i, start: m, end: m + 1 }; out.push(cur); } else cur.end = m + 1; }
  return out.map(w => { const minutes = ((w.end - w.start) + 1440) % 1440 || 1440, mid = (w.start + Math.floor(minutes / 2)) % 1440, h = mid / 60, hh = h < 6 ? h + 24 : h, s = stops[w.i];
    return { stop: w.i, from: minutes === ALLDAY ? 'all day' : hm(w.start), to: minutes === ALLDAY ? '' : hm(w.end % 1440), fromMin: w.start, toMin: w.end % 1440, minutes, fallback: !(hh >= s.from && hh < s.to) }; });
};
// minutes where no stop matches and stopAt falls back to the first stop
const fallbackMinutes = stops => { let n = 0; for (let m = 0; m < 1440; m++) { const h = m / 60, hh = h < 6 ? h + 24 : h; if (!stops.some(s => hh >= s.from && hh < s.to)) n++; } return n; };
const area = (x, z) => x >= -42 && x <= 42 && z >= -26 && z <= 32 ? 'Millbrook' : z > 190 ? 'Coast' : x < -42 ? 'West' : x >= 200 && z < -90 ? 'Copper Hollow' : x >= 200 ? 'Ashford' : x > 42 ? 'East road' : 'Vale';
const inside = (b, x, z) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
const rectDist = (b, x, z) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
const side = (b, x, z) => { const d = { w: Math.abs(x - b.minX), e: Math.abs(x - b.maxX), n: Math.abs(z - b.minZ), s: Math.abs(z - b.maxZ) }; return Object.entries(d).sort((a, c) => a[1] - c[1])[0][0]; };
const SKIP_IT = /^(herb|moon|heather|bilberry|mussel|samphire|ore|shroom|berry)_/;
function where(x, z) {
  const b = W.buildings.find(b => inside(b, x, z)); if (b) return { label: `in ${b.name}`, building: b.name, inside: true };
  const nb = W.buildings.map(b => [b, rectDist(b, x, z)]).sort((a, c) => a[1] - c[1])[0];
  const it = W.interactables.filter(i => !SKIP_IT.test(i.id)).map(i => [i, Math.hypot(i.x - x, i.z - z)]).sort((a, c) => a[1] - c[1])[0];
  if (nb && nb[1] < 2.0) return { label: `outside ${nb[0].name} (${side(nb[0], x, z)} side, ${nb[1].toFixed(1)} m)`, building: nb[0].name, inside: false };
  if (it && it[1] < 3.5) return { label: `by ${it[0].label} [${it[0].id}] (${it[1].toFixed(1)} m)`, building: null, inside: false };
  const pl = Object.entries(W.places).map(([k, v]) => [k, Math.hypot(v.x - x, v.z - z)]).sort((a, c) => a[1] - c[1])[0];
  if (pl && pl[1] < 10) return { label: `near ${pl[0]} (${pl[1].toFixed(1)} m), ${area(x, z)}`, building: null, inside: false };
  return { label: `${area(x, z)} (${x}, ${z})`, building: null, inside: false };
}

// ---------------------------------------------------------------- registry
const deps = Q.byNpc;
const registry = W.folk.map(f => {
  const wins = windowsOf(f.stops), used = new Set(wins.map(w => w.stop));
  const stops = f.stops.map((s, i) => ({ ...s, i, at: where(s.x, s.z).label, area: area(s.x, s.z), building: where(s.x, s.z).building, inside: where(s.x, s.z).inside, used: used.has(i) }));
  const at02 = stops[stopIndex(f.stops, 2)], at12 = stops[stopIndex(f.stops, 12)];
  const d = deps[f.id];
  return {
    id: f.id, name: f.name, group: GROUP[f.region], fileRegion: f.region, faction: f.faction, presence: PRESENCE[f.id] || 'always', presentAtNewGame: f.present,
    allDay: wins.length === 1, fallbackMinutes: fallbackMinutes(f.stops), windows: wins.map(w => ({ ...w, at: stops[w.stop].at, clip: stops[w.stop].clip })), deadStops: stops.filter(s => !s.used).map(s => `${s.from}-${s.to} ${s.at}`),
    at0200: { at: at02.at, clip: at02.clip, inside: at02.inside, building: at02.building }, at1200: { at: at12.at, clip: at12.clip },
    quests: d ? d.quests : [], offers: d ? d.offers : [], questTalks: d ? d.talks : 0, timed: d ? d.timed : [], simCoupling: SIM_COUPLING[f.id] || null,
    services: NPC_SERVICES[f.id] || null, counters: COUNTERS[f.id] || null, u2Home: U2_HOMES[f.id] || null, stops,
  };
});
const counts = {}; for (const r of registry) counts[r.group] = (counts[r.group] || 0) + 1;

// ---------------------------------------------------------------- Millbrook geometry survey (bot grid rules: 0.25 m cells, 0.30 m clearance, colliders over 0.62 m)
const CS = 0.25, R = 0.30, X0 = -42, X1 = 42, Z0 = -26, Z1 = 32, GW = Math.round((X1 - X0) / CS), GH = Math.round((Z1 - Z0) / CS);
const boxes = W.colliders.map(([minX, maxX, minZ, maxZ, h]) => ({ minX, maxX, minZ, maxZ, h }));
const grid = (filter, pad) => { const c = new Uint8Array(GW * GH);
  for (const b of boxes) { if (!filter(b)) continue;
    const x0 = Math.max(0, Math.ceil((b.minX - pad - X0) / CS - 0.5)), x1 = Math.min(GW - 1, Math.floor((b.maxX + pad - X0) / CS - 0.5));
    const z0 = Math.max(0, Math.ceil((b.minZ - pad - Z0) / CS - 0.5)), z1 = Math.min(GH - 1, Math.floor((b.maxZ + pad - Z0) / CS - 0.5));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) c[z * GW + x] = 1; }
  return c; };
const walk = grid(b => b.h > 0.62, R);                     // what the bot's planner treats as blocked
const solid = grid(b => b.h > 0.05, 0);                   // anything physical (NPC walkers collide with all of these)
const cellOf = (x, z) => [Math.floor((x - X0) / CS), Math.floor((z - Z0) / CS)];
const ctr = (cx, cz) => [X0 + (cx + 0.5) * CS, Z0 + (cz + 0.5) * CS];
function nearestFree(c, cx, cz) { if (!c[cz * GW + cx]) return [cx, cz]; for (let r = 1; r < 24; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const x = cx + dx, z = cz + dz; if (x >= 0 && z >= 0 && x < GW && z < GH && !c[z * GW + x]) return [x, z]; } return null; }
function astar(c, a, b) {   // 8-connected, no corner cutting
  const s = nearestFree(c, ...cellOf(...a)), t = nearestFree(c, ...cellOf(...b)); if (!s || !t) return null;
  const N = GW * GH, g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), shut = new Uint8Array(N), open = [];
  const S = s[1] * GW + s[0], T = t[1] * GW + t[0], hh = i => { const x = i % GW, z = (i / GW) | 0; const dx = Math.abs(x - t[0]), dz = Math.abs(z - t[1]); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  g[S] = 0; open.push([hh(S), S]);
  while (open.length) { let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i; const [, u] = open.splice(bi, 1)[0]; if (shut[u]) continue; shut[u] = 1; if (u === T) break;
    const ux = u % GW, uz = (u / GW) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const x = ux + dx, z = uz + dz; if (x < 0 || z < 0 || x >= GW || z >= GH) continue; const v = z * GW + x; if (c[v] || shut[v]) continue;
      if (dx && dz && (c[uz * GW + x] || c[z * GW + ux])) continue; const ng = g[u] + (dx && dz ? 1.414 : 1); if (ng < g[v]) { g[v] = ng; from[v] = u; open.push([ng + hh(v), v]); } } }
  if (g[T] === Infinity) return null; const p = []; for (let i = T; i !== -1; i = from[i]) p.push(i); return p.reverse(); }
// clearance: distance from each cell centre to the nearest solid cell (brute force within 3 m is enough here)
const clearanceAt = (cx, cz) => { let best = 3; for (let dz = -12; dz <= 12; dz++) for (let dx = -12; dx <= 12; dx++) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= GW || z >= GH) continue; if (solid[z * GW + x]) best = Math.min(best, Math.hypot(dx, dz) * CS); } return best; };
const HUBS = {
  houseDoor: [-21, -6.4], well: [0, 1.6], board: [5.6, -2.9], countingDoor: [14, -4.2], clerk: [16.3, -10], tankardDoor: [-16, 7.4], chapelDoor: [-14.5, -15.2], smithy: [21.5, 16],
  spireDoor: [-32.2, 22], southGateIn: [0, 30.5], westGateIn: [-40.6, 4.5], eastGateIn: [40.6, 4.5], market: [-7, 3.4], bakeryWest: [11, 9.5], caelWest: [23, -2], seraEast: [-21, 15.5],
};
const ROUTES = [['houseDoor', 'well'], ['houseDoor', 'countingDoor'], ['houseDoor', 'tankardDoor'], ['houseDoor', 'chapelDoor'], ['houseDoor', 'southGateIn'], ['houseDoor', 'westGateIn'], ['well', 'eastGateIn'], ['well', 'southGateIn'],
  ['well', 'smithy'], ['well', 'spireDoor'], ['well', 'chapelDoor'], ['well', 'tankardDoor'], ['countingDoor', 'clerk'], ['market', 'bakeryWest'], ['well', 'caelWest'], ['tankardDoor', 'seraEast'], ['southGateIn', 'smithy'], ['southGateIn', 'spireDoor']];
const corridor = new Uint8Array(GW * GH), routes = [];
for (const [a, b] of ROUTES) { const p = astar(walk, HUBS[a], HUBS[b]); if (!p) { routes.push({ from: a, to: b, ok: false }); continue; }
  let minC = 9, pinch = null; for (const i of p) { corridor[i] = 1; const c = clearanceAt(i % GW, (i / GW) | 0); if (c < minC) { minC = c; pinch = ctr(i % GW, (i / GW) | 0); } }
  routes.push({ from: a, to: b, ok: true, length: +(p.length * CS).toFixed(1), minClearance: +minC.toFixed(2), pinch: pinch.map(v => +v.toFixed(2)) }); }
// keep-out: corridors (1.5 m), interactables (radius + 0.5 m), NPC stops and via points (1.0 m), palisade margin (1.5 m), anything solid (0.8 m)
const keep = grid(b => b.h > 0.05, 0.8);
const stamp = (x, z, r) => { const [cx, cz] = cellOf(x, z), n = Math.ceil(r / CS); for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) { const X = cx + dx, Z = cz + dz; if (X >= 0 && Z >= 0 && X < GW && Z < GH && Math.hypot(dx, dz) * CS <= r) keep[Z * GW + X] = 1; } };
for (let i = 0; i < GW * GH; i++) if (corridor[i]) stamp(...ctr(i % GW, (i / GW) | 0), 1.5);
for (const it of W.interactables) if (area(it.x, it.z) === 'Millbrook') stamp(it.x, it.z, (it.radius || 1) + 0.5);
for (const f of W.folk) for (const s of f.stops) { if (area(s.x, s.z) === 'Millbrook') stamp(s.x, s.z, 1.0); for (const v of s.via || []) if (area(v[0], v[1]) === 'Millbrook') stamp(v[0], v[1], 1.0); }
for (let cz = 0; cz < GH; cz++) for (let cx = 0; cx < GW; cx++) { const [x, z] = ctr(cx, cz); if (x < X0 + 1.5 || x > X1 - 1.5 || z < Z0 + 1.5 || z > Z1 - 1.5) keep[cz * GW + cx] = 1; }
// summed-area table for fast rectangle tests
const sat = new Int32Array((GW + 1) * (GH + 1)); for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) sat[(z + 1) * (GW + 1) + x + 1] = keep[z * GW + x] + sat[z * (GW + 1) + x + 1] + sat[(z + 1) * (GW + 1) + x] - sat[z * (GW + 1) + x];
const rectFree = (cx0, cz0, w, h) => cx0 >= 0 && cz0 >= 0 && cx0 + w <= GW && cz0 + h <= GH && (sat[(cz0 + h) * (GW + 1) + cx0 + w] - sat[cz0 * (GW + 1) + cx0 + w] - sat[(cz0 + h) * (GW + 1) + cx0] + sat[cz0 * (GW + 1) + cx0]) === 0;
// proposed structures from U2 (sizes are proposals: cottage 6 x 5 m, annex 3 x 3.5 m, barracks 8 x 5 m, stable 5 x 4 m, loft annex 4 x 4 m).
// An annex (`attach`) must share a wall with its parent: the parent's own wall boxes are left out of the keep-out for it,
// and the rectangle must touch that wall (within 0.3 m) from outside.
const SITES = [
  { id: 'dorran_cottage', who: 'dorran', what: 'Cottage behind smithy', anchor: [36, 16], w: 6, d: 5, within: 12 },
  { id: 'petch_cottage', who: 'petch', what: 'Cottage near square', anchor: [-6, -10], w: 6, d: 5, within: 16 },
  { id: 'fenn_cottage', who: 'fenn', what: 'Cottage by west wall', anchor: [-38, -20], w: 6, d: 5, within: 30 },
  { id: 'yara_cottage', who: 'yara', what: 'Herb cottage by chapel garden', anchor: [-6, -20], w: 6, d: 5, within: 12 },
  { id: 'maren_cell', who: 'maren', what: 'Cell beside chapel (annex sharing a chapel wall)', anchor: [-14.5, -19], w: 3, d: 3.5, within: 9, attach: 'Chapel of the Quiet Flame' },
  { id: 'watch_barracks', who: 'renn,vole', what: 'South Gate Watch barracks', anchor: [0, 26], w: 8, d: 5, within: 18 },
  { id: 'tankard_annex', who: 'tomlin,tolan', what: 'Ground-floor alternative to the Tankard upstairs (rear annex)', anchor: [-16, 11.5], w: 4, d: 4, within: 9, attach: 'The Gilded Tankard' },
  { id: 'counting_annex', who: 'brannic', what: 'Ground-floor alternative to the Counting House loft (rear annex)', anchor: [14, -9.5], w: 4, d: 4, within: 10, attach: 'Counting House' },
  { id: 'inn_stable', who: 'noname', what: 'Inn stable with a ground-level hay loft', anchor: [-9, 13], w: 5, d: 4, within: 10 },
  { id: 'tankard_annex_small', who: 'tomlin,tolan', what: 'Smaller attached annex to the Tankard (3 x 3 m)', anchor: [-16, 11.5], w: 3, d: 3, within: 9, attach: 'The Gilded Tankard' },
  { id: 'tankard_rooms_detached', who: 'tomlin,tolan', what: 'Detached inn rooms beside the Tankard (4 x 4 m)', anchor: [-16, 18], w: 4, d: 4, within: 8 },
];
function keepWithout(parent) {   // the keep-out grid with the parent's own wall boxes removed (for an annex built against it)
  if (!parent) return keep;
  const k = grid(b => b.h > 0.05 && !(b.minX >= parent.minX - 0.31 && b.maxX <= parent.maxX + 0.31 && b.minZ >= parent.minZ - 0.31 && b.maxZ <= parent.maxZ + 0.31), 0.8);
  const solidOnly = grid(b => b.h > 0.05, 0.8);
  for (let i = 0; i < GW * GH; i++) if (keep[i] && !solidOnly[i]) k[i] = 1;   // corridors, stops, interactables and the palisade margin still apply
  return k;
}
const satOf = g => { const t = new Int32Array((GW + 1) * (GH + 1)); for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) t[(z + 1) * (GW + 1) + x + 1] = g[z * GW + x] + t[z * (GW + 1) + x + 1] + t[(z + 1) * (GW + 1) + x] - t[z * (GW + 1) + x]; return t; };
const sites = SITES.map(S => { const out = [], parent = S.attach ? W.buildings.find(b => b.name === S.attach) : null, T = parent ? satOf(keepWithout(parent)) : sat;
  const free = (cx0, cz0, w, h) => cx0 >= 0 && cz0 >= 0 && cx0 + w <= GW && cz0 + h <= GH && (T[(cz0 + h) * (GW + 1) + cx0 + w] - T[cz0 * (GW + 1) + cx0 + w] - T[(cz0 + h) * (GW + 1) + cx0] + T[cz0 * (GW + 1) + cx0]) === 0;
  for (const [w, d] of [[S.w, S.d], [S.d, S.w]]) { const cw = Math.round(w / CS), cd = Math.round(d / CS);
    for (let cz = 0; cz + cd <= GH; cz += 1) for (let cx = 0; cx + cw <= GW; cx += 1) { if (!free(cx, cz, cw, cd)) continue;
      const minX = X0 + cx * CS, minZ = Z0 + cz * CS, maxX = minX + w, maxZ = minZ + d, c = [minX + w / 2, minZ + d / 2], dist = Math.hypot(c[0] - S.anchor[0], c[1] - S.anchor[1]);
      if (parent) { const overlapX = Math.min(maxX, parent.maxX) - Math.max(minX, parent.minX), overlapZ = Math.min(maxZ, parent.maxZ) - Math.max(minZ, parent.minZ);
        const touches = (overlapZ >= 2 && (Math.abs(minX - parent.maxX) <= 0.3 || Math.abs(parent.minX - maxX) <= 0.3)) || (overlapX >= 2 && (Math.abs(minZ - parent.maxZ) <= 0.3 || Math.abs(parent.minZ - maxZ) <= 0.3));
        if (!touches) continue; }
      if (dist <= S.within) out.push({ minX, maxX, minZ, maxZ, dist: +dist.toFixed(1) }); } }
  out.sort((a, b) => a.dist - b.dist); return { ...S, candidates: out.length, best: out.slice(0, 3) }; });
// door fronts of the three closed shells U2 wants furnished: is the 1.5 m strip in front of the proposed door walkable?
const DOORS = [{ id: 'bakery', b: "Bram's bakery", side: 'w' }, { id: 'cael', b: "Widow Cael's house", side: 'w' }, { id: 'store', b: "Sera's store", side: 'e' }];
const doors = DOORS.map(D => { const b = W.buildings.find(x => x.name === D.b), cz = (b.minZ + b.maxZ) / 2, cx = (b.minX + b.maxX) / 2;
  const pts = []; for (let t = -0.6; t <= 0.61; t += 0.3) for (let o = 0.3; o <= 1.5; o += 0.3) pts.push(D.side === 'w' ? [b.minX - o, cz + t] : D.side === 'e' ? [b.maxX + o, cz + t] : D.side === 'n' ? [cx + t, b.minZ - o] : [cx + t, b.maxZ + o]);
  const blocked = pts.filter(([x, z]) => { const [i, j] = cellOf(x, z); return walk[j * GW + i]; });
  const interior = boxes.filter(c => c.minX > b.minX - 0.01 && c.maxX < b.maxX + 0.01 && c.minZ > b.minZ - 0.01 && c.maxZ < b.maxZ + 0.01 && c.h > 0.05 && (c.maxX - c.minX < (b.maxX - b.minX) - 0.5) && (c.maxZ - c.minZ < (b.maxZ - b.minZ) - 0.5));
  return { ...D, bounds: [b.minX, b.maxX, b.minZ, b.maxZ], roofY: b.roofY, frontBlockedSamples: blocked.length, frontSamples: pts.length, interiorColliders: interior.length,
    interiorArea: +((b.maxX - b.minX - 0.3) * (b.maxZ - b.minZ - 0.3)).toFixed(1) }; });

const geometry = { grid: { CS, R, bounds: [X0, X1, Z0, Z1] }, floors: W.buildings.map(b => ({ name: b.name, roofY: b.roofY, area: area((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2) })),
  routes, sites: sites.map(({ anchor, ...s }) => ({ anchor, ...s })), doors };
fs.writeFileSync(path.join(DIR, 'registry.json'), JSON.stringify({ counts, total: registry.length, registry }, null, 1));
const b64 = a => Buffer.from(a).toString('base64');
fs.writeFileSync(path.join(DIR, 'grids.json'), JSON.stringify({ CS, X0, Z0, GW, GH, walk: b64(walk), corridor: b64(corridor), keep: b64(keep), hubs: HUBS }));
fs.writeFileSync(path.join(DIR, 'geometry.json'), JSON.stringify(geometry, null, 1));
// a compact CSV, one row per resident
const csvq = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const rows = [['id', 'name', 'group', 'file_region', 'presence', 'windows', 'at_0200', 'quests', 'offers', 'npc_services', 'counters', 'u2_home', 'sim_coupling'].join(',')];
for (const r of registry) rows.push([r.id, r.name, r.group, r.fileRegion, r.presence, r.windows.map(w => `${w.from}-${w.to} ${w.clip} ${w.at}`).join(' | '), r.at0200.at, r.quests.join(' '), r.offers.join(' '), r.services, (r.counters || []).join(' '), r.u2Home ? r.u2Home.join(': ') : '', r.simCoupling].map(csvq).join(','));
fs.writeFileSync(path.join(DIR, 'registry.csv'), rows.join('\n') + '\n');
console.log('counts', JSON.stringify(counts), 'total', registry.length);
console.log('routes ok', routes.filter(r => r.ok).length, '/', routes.length, ' min clearance', Math.min(...routes.filter(r => r.ok).map(r => r.minClearance)));
for (const s of sites) console.log('site', s.id.padEnd(16), 'candidates', String(s.candidates).padStart(4), s.best[0] ? `best x ${s.best[0].minX}..${s.best[0].maxX} z ${s.best[0].minZ}..${s.best[0].maxZ} (${s.best[0].dist} m from anchor)` : 'NONE');
for (const d of doors) console.log('door', d.id, JSON.stringify(d));
