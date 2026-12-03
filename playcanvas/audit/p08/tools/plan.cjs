// P08 audit tool: write the proposed Stage B data plan (data-plan.json) and the full registry table (REGISTRY.md)
// from the audit inputs. Everything written here is a PROPOSAL for owner review; nothing in the game is changed.
// Run after analyse.cjs: node playcanvas/audit/p08/tools/plan.cjs
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const W = read('world.json'), REG = read('registry.json').registry, Q = read('quest-deps.json'), GEO = read('geometry.json');
const byId = Object.fromEntries(REG.map(r => [r.id, r]));
const site = id => { const s = GEO.sites.find(x => x.id === id); return s && s.best[0] ? { minX: s.best[0].minX, maxX: s.best[0].maxX, minZ: s.best[0].minZ, maxZ: s.best[0].maxZ, candidates: s.candidates, attach: s.attach || null } : null; };
const bld = name => { const b = W.buildings.find(x => x.name === name); return b ? { name, minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, roofY: b.roofY } : null; };
const m = t => { const [h, mm] = t.split(':').map(Number); return h * 60 + mm; };

// ------------------------------------------------------------------ quest text that names a place for a resident
// Each entry is checked against QUESTS by validate-plan.cjs (the excerpt must occur in that stage's text).
const PINS = [
  ['tolan', 'mq0', 2, 'at the Counting House'], ['petch', 'mq1', 0, 'in the square'], ['lira', 'mq2', 0, "at the foot of Aldric's Spire"],
  ['renn', 'mq4', 0, 'at the South Gate'], ['renn', 'mq4', 1, 'After 20:00, tell Renn'], ['renn', 'mq4', 2, 'After 20:00'], ['aldric', 'mq4', 3, 'come down from the Spire'],
  ['renn', 'wq1', 0, 'the South Gate by day, the square at midday'], ['tomlin', 'bakers', 0, 'at the Gilded Tankard'], ['fenn', 'lure', 1, 'at the Tankard'],
  ['dorran', 'sq1', 0, 'at the smithy'], ['garrow', 'eq1', 1, "in the Reeve's Hall, on the square"], ['ilse', 'eq2', 0, 'the apothecary on the main street'],
  ['tam', 'eq2', 1, 'by the dock warehouses'], ['sela', 'eq3', 0, 'the market square by day, her house by night'], ['nell', 'eq5', 1, 'at Brookfield'],
  ['hesk', 'wq1', 3, 'the longhouse on the green'], ['cadoc', 'wq2', 0, 'the Ring of Nine at dusk'], ['vane', 'wq2', 1, 'at his dig on the Downs'],
  ['osric', 'wq4', 1, 'on the jetty'], ['liss', 'wq5', 1, 'the Heron and Reed'], ['bree', 'sq1', 3, 'the harbour office on the quay'],
  ['trewin', 'sq2', 0, 'the lighthouse on the headland'], ['marrow', 'sq2', 6, 'the customs house'], ['elowen', 'sq4', 1, 'at the sea chapel'],
].map(([npc, quest, stage, excerpt]) => ({ npc, quest, stage, excerpt, rule: 'while this stage is active the resident keeps the exact source schedule (no home or private time)' }));

// ------------------------------------------------------------------ Millbrook proposals (U2 homes + routine targets)
// Times are targets before the daily jitter (wake, meals and bed move by at most 30 game minutes; service windows never move).
// protect: spot = stay within 1 m of the source stop; place = stay inside the named building; available = present, reachable and
// talkable (asleep counts; private acts are short and only outside spot/place windows, per guide D09).
const H = {
  hh_bakery: { building: "Bram's bakery", kind: 'existing closed shell', work: 'open a west doorway (z 8.9..10.1, where the closed door is drawn) and furnish', members: ['bram'], status: 'PILOT (P09)' },
  hh_store: { building: "Sera's store", kind: 'existing closed shell', work: 'doorway on the east wall north of z 15.6 (the Tankard alley is 1.7 m wide for z 12..15); furnish back room', members: ['sera'], status: 'P10' },
  hh_cael: { building: "Widow Cael's house", kind: 'existing closed shell', work: 'doorway on the west wall near z -2 (her stops stand there); furnish', members: ['cael'], status: 'P10' },
  hh_tankard: { building: 'The Gilded Tankard', kind: 'existing enterable inn', work: 'U2 upstairs needs a roof raise (eaves 3.4 m) and floor ids; ground-floor alternative: detached rooms', site: 'tankard_rooms_detached', members: ['tomlin', 'tolan'], status: 'P10, owner choice O2' },
  hh_tankard_stable: { building: '(new) inn stable', kind: 'new building', work: 'U2 says stable loft; a loft needs floor ids; ground-level hay loft alternative', site: 'inn_stable', members: ['noname'], status: 'P10, owner choice O2' },
  hh_chapel_cell: { building: '(new) cell on the chapel west wall', kind: 'new annex', work: 'annex sharing the chapel west wall; the east-wall option overlaps the herb cottage site', site: 'maren_cell', members: ['maren'], status: 'P10' },
  hh_counting: { building: 'Counting House', kind: 'existing enterable office', work: 'U2 rooms above need a roof raise (eaves 3.6 m) and floor ids; ground-floor alternative: annex on the north wall', site: 'counting_annex', members: ['brannic'], status: 'P10, owner choice O2' },
  hh_smith_cottage: { building: '(new) cottage behind the smithy', kind: 'new cottage', work: 'free ground between the smithy east wall and the palisade', site: 'dorran_cottage', members: ['dorran'], status: 'P10' },
  hh_spire: { building: "Aldric's Spire", kind: 'existing solid tower (6 x 6 m collider, 12 m)', work: 'needs a hollow ground floor; separate rooms need floor ids or a ground-floor partition', members: ['aldric', 'lira'], status: 'P10, owner choice O2' },
  hh_watch_barracks: { building: '(new) South Gate Watch barracks', kind: 'new building', work: 'two bunks (three if Garth joins), mess table, shared privy and trough', site: 'watch_barracks', members: ['renn', 'vole'], status: 'P10, shift default D10' },
  hh_petch_cottage: { building: '(new) cottage near the square', kind: 'new cottage', site: 'petch_cottage', members: ['petch'], status: 'P10' },
  hh_fenn_cottage: { building: '(new) cottage by the west wall', kind: 'new cottage', work: 'pelts on a rack outside, clear of the route to the west gate', site: 'fenn_cottage', members: ['fenn'], status: 'P10' },
  hh_herb_cottage: { building: '(new) herb cottage by the chapel garden', kind: 'new cottage', site: 'yara_cottage', members: ['yara'], status: 'P10' },
};
const MB = {
  bram: { hh: 'hh_bakery', template: 'baker', wake: '04:30', bed: '21:30', meals: [['05:00', 'home table'], ['12:00', 'stall snack in place'], ['20:20', 'home table']], privy: [2, 3, 'home'], wash: ['04:45', 'home basin'], moments: ['sweep the doorstep (dry days)', 'sit at the table (wet days)'],
    protect: [['06:00', '20:00', 'spot', 'market stall stop; leaves home by 05:40 (walk about 19 m, 12-15 game minutes)'], ['20:00', '06:00', 'available', 'source night stop is outside the bakery; at home inside it, reachable through the new doorway']] },
  sera: { hh: 'hh_store', template: 'shopkeeper', wake: '05:00', bed: '22:30', meals: [['05:15', 'home'], ['12:00', 'by the well, in place'], ['19:30', 'home']], privy: [2, 4, 'home'], wash: ['05:25', 'home'],
    protect: [['06:00', '19:00', 'available', 'market and well stops kept as routine (no quest names her place); cart and sq1 need her talkable'], ['19:00', '06:00', 'available', 'home in the store']] },
  brannic: { hh: 'hh_counting', template: 'clerk', wake: '05:00', bed: '22:00', meals: [['05:15', 'home'], ['12:30', 'desk, in place'], ['18:00', 'home']], privy: [2, 4, 'home'], wash: ['05:30', 'home'],
    protect: [['06:00', '17:00', 'spot', 'desk (declared 08-17; 06-08 is the first-stop fallback, kept); ledger shifts start 08:00-15:00'], ['17:00', '06:00', 'available', 'source night stop stands in the square']] },
  tolan: { hh: 'hh_tankard', template: 'clerk (renter)', wake: '05:15', bed: '23:00', meals: [['05:30', 'Tankard'], ['13:00', 'counter, in place'], ['19:30', 'Tankard']], privy: [2, 4, 'Tankard'], wash: ['05:40', 'Tankard'],
    protect: [['06:00', '19:00', 'spot', 'clerk counter; mq0 "Ask Tolan at the Counting House"'], ['19:00', '06:00', 'available', 'source keeps him at the counter all night; proposed: rented room at the Tankard']], note: 'absent after tolanGone' },
  vole: { hh: 'hh_watch_barracks', template: 'watch (night sergeant)', wake: '17:00', bed: '10:30', meals: [['17:15', 'barracks'], ['00:30', 'gate, in place'], ['07:30', 'barracks']], privy: [2, 4, 'barracks'], wash: ['17:30', 'barracks'], nightRole: 'Watch night shift: on the gate overnight',
    protect: [['17:30', '10:00', 'spot', 'South Gate'], ['10:00', '17:30', 'available', 'asleep in the barracks bunk; eq1 offer still reachable (proposed shift, default D10)']] },
  petch: { hh: 'hh_petch_cottage', template: 'retired', wake: '05:00', bed: '21:00', meals: [['05:30', 'home'], ['12:30', 'bench, in place'], ['18:30', 'home']], privy: [2, 4, 'home'], wash: ['05:40', 'home'],
    protect: [['06:00', '18:00', 'spot', 'bench in the square (declared 08-18; 06-08 fallback kept); mq1 "in the square"'], ['18:00', '06:00', 'available', 'source evening stop at the Tankard north door']] },
  maren: { hh: 'hh_chapel_cell', template: 'priestess', wake: '05:30', bed: '22:00', meals: [['05:45', 'cell'], ['12:30', 'cell'], ['19:00', 'cell']], privy: [2, 4, 'cell'], wash: ['05:50', 'cell'],
    protect: [['06:00', '22:00', 'place', 'Chapel of the Quiet Flame; healing is talk-menu only'], ['22:00', '06:00', 'available', 'cell opens off the chapel; she stays reachable for healing']] },
  dorran: { hh: 'hh_smith_cottage', template: 'smith', wake: '05:15', bed: '22:00', meals: [['05:30', 'home'], ['12:30', 'forge, in place'], ['18:30', 'home']], privy: [2, 4, 'home'], wash: ['18:15', 'home'],
    protect: [['06:00', '18:00', 'spot', 'anvil (declared 07-18; 06-07 fallback kept); sq1 "at the smithy"'], ['18:00', '06:00', 'available', 'source night stop is inside the smithy; cottage is behind it']] },
  tomlin: { hh: 'hh_tankard', template: 'innkeeper', wake: '07:00', bed: '01:00', meals: [['07:15', 'Tankard'], ['15:00', 'Tankard'], ['23:00', 'Tankard']], privy: [2, 4, 'Tankard'], wash: ['07:20', 'Tankard'], nightRole: 'late closing',
    protect: [['07:30', '01:00', 'place', 'The Gilded Tankard; bakers "at the Gilded Tankard"'], ['01:00', '07:30', 'available', 'rooms at the Tankard']] },
  fenn: { hh: 'hh_fenn_cottage', template: 'hunter (regular)', wake: '08:00', bed: '23:30', meals: [['08:15', 'home'], ['13:00', 'Tankard'], ['20:00', 'Tankard']], privy: [2, 4, 'home'], wash: ['08:20', 'home'],
    protect: [['09:00', '23:00', 'place', 'his Tankard table; lure "at the Tankard" (pinned to the full source day while lure:1 is active)'], ['23:00', '09:00', 'available', 'home']] },
  noname: { hh: 'hh_tankard_stable', template: 'fence', wake: '05:30', bed: '00:30', meals: [['05:45', 'stable'], ['13:00', 'corner, in place'], ['19:00', 'Tankard']], privy: [2, 4, 'Tankard or stable'], wash: ['05:50', 'stable'], nightRole: 'trades quietly in the Tankard until late',
    protect: [['06:00', '16:00', 'available', 'day corner by the palisade (U2: existing role exception by day)'], ['16:00', '00:30', 'available', 'Tankard; fence is talk-menu only'], ['00:30', '06:00', 'available', 'stable loft (proposed)']] },
  renn: { hh: 'hh_watch_barracks', template: 'watch (captain, day)', wake: '05:00', bed: '23:00', meals: [['05:15', 'barracks'], ['12:00', 'square, in place'], ['19:00', 'gate, in place']], privy: [2, 4, 'barracks'], wash: ['05:30', 'barracks'], nightRole: 'gate nights and mq4: on the gate 20:00-04:00',
    protect: [['06:00', '10:00', 'spot', 'South Gate'], ['10:00', '14:00', 'spot', 'square by the board (wq1 "the square at midday")'], ['14:00', '23:00', 'spot', 'South Gate (wq1 "by day")'], ['23:00', '06:00', 'available', 'barracks; pinned to the gate 20:00-04:00 while mq4 stage 1 or 2 is active']] },
  lira: { hh: 'hh_spire', template: 'scholar', wake: '05:45', bed: '22:30', meals: [['06:00', 'Spire'], ['13:00', 'Spire foot, in place'], ['20:15', 'Spire']], privy: [2, 4, 'Spire'], wash: ['06:00', 'Spire'], nightRole: 'stays at the Spire foot until the Spire has a usable ground floor',
    protect: [['06:00', '20:00', 'spot', 'foot of the Spire (declared 07-20; 06-07 fallback kept); mq2 "at the foot of Aldric\'s Spire"'], ['20:00', '06:00', 'available', 'source night stop beside the Spire door']] },
  aldric: { hh: 'hh_spire', template: 'mage', wake: '06:00', bed: '23:30', meals: [['06:30', 'Spire'], ['13:00', 'Spire'], ['19:30', 'Spire']], privy: [2, 4, 'Spire'], wash: ['06:15', 'Spire'], nightRole: 'stays at the Spire foot until the Spire has a usable ground floor',
    protect: [['all day', '', 'place', 'foot of the Spire, only after gateHeld; mq4:3']], note: 'present only after gateHeld' },
  pip: { hh: null, template: 'child', open: 'D16: household not decided; keep the source schedule (night stop outside the Tankard) until the owner chooses',
    protect: [['all day', '', 'available', 'no quest depends on Pip; source schedule unchanged']] },
  yara: { hh: 'hh_herb_cottage', template: 'herbalist', wake: '05:30', bed: '21:30', meals: [['05:45', 'home'], ['12:15', 'market, in place'], ['18:30', 'home']], privy: [2, 4, 'home'], wash: ['05:50', 'home'],
    protect: [['all day', '', 'available', 'no quest depends on Yara; chapel-side and market stops kept as routine']] },
  cael: { hh: 'hh_cael', template: 'widow', wake: '06:00', bed: '21:00', meals: [['06:30', 'home'], ['12:30', 'home'], ['19:15', 'home']], privy: [2, 4, 'home'], wash: ['06:45', 'home'],
    protect: [['all day', '', 'available', 'ring needs her talkable; vigil by her door kept as routine (declared 08-19)']] },
};
// Garth is in WEST_NPCS but stands at Millbrook's West Gate: a registry discrepancy with a default proposal.
const GARTH = { hh: 'hh_watch_barracks?', template: 'watch (gate guard)', confirm: 'O3: U2 does not list him among Millbrook homes; default proposal is a third barracks bunk', protect: [['all day', '', 'available', 'present only after westGateOpen; guard stop unchanged until O3']] };

// ------------------------------------------------------------------ the pilot: Bram's bakery interior (interior x 12.15..19.85, z 6.15..12.85)
// yaw convention (rig.ts): forward = (-sin yaw, -cos yaw); yaw 0 faces north (-z), PI faces south (+z), -PI/2 faces east (+x).
const PI = Math.PI;
const PILOT = {
  household: 'hh_bakery', resident: 'bram', shell: bld("Bram's bakery"), interior: { minX: 12.15, maxX: 19.85, minZ: 6.15, maxZ: 12.85 },
  door: { wall: 'w', gap: { z0: 8.9, z1: 10.1 }, outside: { x: 11.2, z: 9.5 }, threshold: { x: 12.0, z: 9.5 }, inside: { x: 12.9, z: 9.5 } },
  furniture: [
    { id: 'oven', minX: 12.3, maxX: 14.0, minZ: 6.3, maxZ: 7.4, h: 1.3, decor: true },
    { id: 'dough_table', minX: 15.0, maxX: 16.6, minZ: 6.4, maxZ: 7.2, h: 0.85 },
    { id: 'bed', minX: 18.85, maxX: 19.75, minZ: 6.3, maxZ: 8.3, h: 0.45 },
    { id: 'chest', minX: 18.85, maxX: 19.75, minZ: 8.45, maxZ: 8.95, h: 0.5, decor: true },
    { id: 'basin', minX: 19.45, maxX: 19.85, minZ: 9.4, maxZ: 10.2, h: 0.85 },
    { id: 'table', minX: 16.4, maxX: 17.2, minZ: 11.7, maxZ: 12.6, h: 0.75 },
    { id: 'privy_wall_n_a', minX: 18.3, maxX: 18.75, minZ: 11.05, maxZ: 11.2, h: 2.1, privy: true },
    { id: 'privy_wall_n_b', minX: 19.55, maxX: 19.85, minZ: 11.05, maxZ: 11.2, h: 2.1, privy: true },
    { id: 'privy_wall_w', minX: 18.3, maxX: 18.45, minZ: 11.05, maxZ: 12.85, h: 2.1, privy: true },
    { id: 'privy_seat', minX: 18.85, maxX: 19.45, minZ: 12.35, maxZ: 12.85, h: 0.45, privy: true },
  ],
  privyDoor: { x0: 18.75, x1: 19.55, z: 11.12, note: 'door leaf closed and latched while occupied; resident hidden inside for the private phase' },
  anchors: [
    { id: 'hh_bakery.bed.bram', kind: 'bed', x: 19.3, z: 7.3, yaw: PI, approach: { x: 18.35, z: 7.3 }, clip: 'sleep', onFurniture: 'bed' },
    { id: 'hh_bakery.seat.bram', kind: 'seat', x: 16.8, z: 11.25, yaw: PI, approach: { x: 16.8, z: 10.6 }, clip: 'sit', faces: 'table' },
    { id: 'hh_bakery.privy', kind: 'privy', x: 19.15, z: 12.1, yaw: 0, approach: { x: 19.15, z: 10.55 }, clip: 'hidden', inside: 'privy' },
    { id: 'hh_bakery.wash', kind: 'wash', x: 19.0, z: 9.8, yaw: -PI / 2, approach: { x: 18.4, z: 9.8 }, clip: 'wash', faces: 'basin' },
    { id: 'hh_bakery.work.dough', kind: 'work', x: 15.8, z: 7.75, yaw: 0, approach: { x: 15.8, z: 8.4 }, clip: 'stir', faces: 'dough_table' },
    { id: 'hh_bakery.moment.doorstep', kind: 'moment', x: 11.0, z: 9.5, yaw: -PI / 2, outdoors: true, clip: 'sweep', dryOnly: true },
  ],
  stall: { x: -7, z: 6.4, radius: 1.0, window: ['06:00', '20:00'], source: 'NPCS bram stop 0 (after alignStops)' },
};

// role labels for residents outside Millbrook, read off their titles and source stops (descriptive, not a schedule)
const ROLE = { garrow: 'official (Reeve)', wenna: 'innkeeper', jory: 'inn regular', merrin: 'travelling bard', dace: 'official (Lodge)', ilse: 'shopkeeper (apothecary)', corwin: 'craft (gunsmith)', tamsin: 'shopkeeper (curios)',
  oskar: 'fisher and fishmonger', aldous: 'cleric (shrine)', greta: 'keeper (bathhouse)', joss: 'coachman', tam: 'miner (idle)', sela: 'townsperson', harl: 'retired miner', kit: 'child', edda: 'watch (bridge)', pell: 'watch (Ashford gate)',
  hobb: 'farmer', nell: 'farm worker', ulric: 'woodcutter', mags: 'pedlar', hesk: 'official (headwoman)', teague: 'innkeeper', liss: 'inn worker', cadoc: 'warden (barrows)', thrush: 'wise woman', marra: 'craft (boatwright)',
  osric: 'fisher', ebba: 'craft (smokehouse)', tobin: 'craft (smith)', wynn: 'shepherd', vane: 'scholar (dig)', sully: 'digger', nettle: 'charcoal burner', gorse: 'charcoal burner', gorse_lost: 'charcoal burner (entry used before wq3: "staring at nothing")',
  bree: 'official (harbourmaster)', jowan: 'innkeeper', trewin: 'keeper (lighthouse)', marrow: 'official (customs)', morwenna: 'trader (fish auction)', nan: 'craft (nets)', tegen: 'craft (shipwright)', elowen: 'cleric (sea chapel)',
  jago: 'retired captain', pasco: 'shopkeeper (chandlery)', lowdy: 'forager (mussels)', treloar: 'retired carter' };

// ------------------------------------------------------------------ build the plan
const winRows = r => r.windows.map(w => ({ from: w.from, to: w.to, stop: w.stop, clip: w.clip, at: w.at }));
const residents = REG.map(r => {
  const base = { id: r.id, name: r.name, group: r.group, fileRegion: r.fileRegion, presence: r.presence, sourceWindows: winRows(r), at0200: r.at0200.at, quests: r.quests, offers: r.offers, services: r.services, counters: r.counters, simCoupling: r.simCoupling, pins: PINS.filter(p => p.npc === r.id).map(p => `${p.quest}:${p.stage}`) };
  const p = MB[r.id] || (r.id === 'garth' ? GARTH : null);
  if (p) {
    const hh = p.hh && H[p.hh.replace('?', '')] ? p.hh : p.hh;
    return { ...base, scope: 'Stage B (Millbrook)', household: hh, template: p.template, bed: p.hh ? `${p.hh.replace('?', '')}.bed.${r.id}` : null, seat: p.hh ? `${p.hh.replace('?', '')}.seat.${r.id}` : null,
      privy: p.hh ? `${p.hh.replace('?', '')}.privy` : null, wash: p.hh ? `${p.hh.replace('?', '')}.wash` : null, routine: p.wake ? { wake: p.wake, bed: p.bed, meals: p.meals, privy: p.privy, wash: p.wash, moments: p.moments || ['sit outside', 'chat with a free neighbour', 'tea at the Tankard'] } : null,
      nightRole: p.nightRole || null, protect: p.protect.map(([from, to, cls, why]) => ({ from, to, class: cls, why })), open: p.open || p.confirm || null, note: p.note || null };
  }
  const autoProtect = (r.quests.length || r.services) ? 'available' : 'routine';
  // configuration preparation only: a role label from the source schedule and title, and the building the source already sends them to at 02:00
  const role = ROLE[r.id] || 'unclassified';
  const inn = /Drowned Lantern|Heron and Reed|Anchor and Gull/.test(r.at0200.at);
  const s02 = r.stops[r.windows.find(w => w.from !== 'all day' && (w.fromMin <= w.toMin ? 120 >= w.fromMin && 120 < w.toMin : 120 >= w.fromMin || 120 < w.toMin))?.stop ?? r.windows[0].stop];
  const near = W.buildings.map(b => [b, Math.hypot(Math.max(b.minX - s02.x, 0, s02.x - b.maxX), Math.max(b.minZ - s02.z, 0, s02.z - b.maxZ))]).filter(([b, d]) => d <= 3 && !/Drowned Lantern|Heron and Reed|Anchor and Gull/.test(b.name)).sort((a, c) => a[1] - c[1])[0];
  const candidateHome = near ? (near[1] === 0 ? near[0].name : `${near[0].name} (stands ${near[1].toFixed(1)} m outside it at 02:00)`) : null;
  const awake = !/sit|sitGround|idle/.test(r.at0200.clip) || r.allDay ? `awake at 02:00 in the source (${r.at0200.clip}${r.allDay ? ', all-day stop' : ''})` : null;
  return { ...base, scope: 'registry only (household outside Stage B Millbrook scope)', household: null, template: null, bed: null, seat: null, privy: null, wash: null, routine: null,
    nightRole: r.allDay ? 'all-day stop in the source' : null, protect: r.windows.map(w => ({ from: w.from, to: w.to, class: r.id === 'marrow' && w.stop === 0 ? 'spot' : autoProtect, why: r.id === 'marrow' && w.stop === 0 ? 'sim marrowAtDesk 07:00-19:00' : autoProtect === 'available' ? 'quest or talk-only service: keep present, reachable and talkable' : 'no quest or talk service' })),
    roleSuggestion: role, candidateHome: candidateHome || (inn ? 'none: spends 02:00 in an inn (no home building identified in the source)' : 'none identified'), nightException: awake,
    householdNote: 'U2 gives no regional home table; no household is proposed here (inventing one is out of scope). Bed, seat, privy and wash are assigned with the household in a later stage.',
    nightAnchor: { at: r.at0200.at, building: r.at0200.building, inside: r.at0200.inside }, rentalBedNearby: /Drowned Lantern|Heron and Reed|Anchor and Gull/.test(r.at0200.at) ? 'night anchor shares a building with a player rental bed; keep resident beds distinct' : null };
});
// the Spire is not a roofed building: world.ts draws it with cyl(-36, 22, r 3, h 12), a solid box collider
const spireBox = W.colliders.find(([a, b, c, d, h]) => a === -39 && b === -33 && c === 19 && d === 25 && h === 12);
const SPIRE = spireBox ? { name: "Aldric's Spire (solid cylinder, no interior)", minX: spireBox[0], maxX: spireBox[1], minZ: spireBox[2], maxZ: spireBox[3], height: spireBox[4] } : null;
const households = Object.entries(H).map(([id, h]) => ({ id, ...h, shell: id === 'hh_spire' ? SPIRE : bld(h.building) || null, site: h.site ? { id: h.site, ...site(h.site) } : null }));
const OWNER = [
  { id: 'O1', decision: 'Pip household (guide D16)', blocks: 'Pip only (P10); nothing in P09', default: 'keep the source schedule' },
  { id: 'O2', decision: 'Upper floors: Tankard rooms (Tomlin, Tolan), Counting House rooms (Brannic), stable loft (no-name man), Spire rooms (Aldric, Lira)', blocks: 'those five homes (P10); nothing in P09',
    default: 'no building in Millbrook has headroom for a second storey (eaves 3.0-4.2 m) and there are no stairs or floor ids; use the ground-floor sites listed, or approve roof raises plus floor ids' },
  { id: 'O3', decision: "Garth (WEST_NPCS, stands at Millbrook's West Gate) household", blocks: 'Garth only', default: 'third bunk in the Watch barracks' },
];
const CONFIRM = [
  { id: 'D10', item: 'Watch shift pattern', default: 'Renn day captain (gate/square as source, barracks 23:00-05:00, gate 20:00-04:00 on mq4 nights); Vole night sergeant (gate 17:30-10:00, bunk by day)' },
  { id: 'D17', item: 'Shop hours and sleepy trading', default: 'unchanged: every counter trades at any hour; residents stay talkable in bed; no closing hours until chosen' },
  { id: 'D09', item: 'Private acts and breaks', default: 'only outside spot/place windows; short (privy 3-5 game minutes) and hidden behind a closed door' },
  { id: 'weather', item: 'Cold-night washing', default: 'no temperature or season data exists (days.ts has daily weather only); wash in the morning; rain/storm sends optional moments indoors' },
];
const plan = {
  meta: { phase: 'P08', status: 'PROPOSED - nothing here is approved or implemented', generated: new Date().toISOString().slice(0, 10), sources: ['src/render/npcs*.ts (runtime dump)', 'src/sim/story.ts QUESTS', 'src/main.ts openTalk/presentNow/interactables', 'src/render/world.ts geometry'],
    proposedFiles: { residentData: 'src/sim/residents.ts (proposed)', planner: 'src/sim/routine.ts (proposed, pure TS)', tunables: 'src/sim/balance.ts (existing)', presentation: 'src/render/life.ts (proposed)', homeKit: 'src/render/homes.ts (proposed)' } },
  conventions: { time: 'HH:MM game time; a window whose end is earlier than its start crosses midnight; "all day" = 24 h', protect: { spot: 'within 1 m of the source stop for the whole window', place: 'inside the named building for the whole window', available: 'present, reachable and talkable (in bed counts); private acts allowed only here', routine: 'no protection required' },
    jitter: 'wake, meals and bed move by at most 30 game minutes, from a per-resident per-day stream (mulberry32 of seed, day and id), never from combat randomness', privy: 'seeded 2-4 opportunities per day, all outside spot/place windows', saves: 'no new save fields: the day plan and checkpoints derive from seed, day and clock' },
  owner: OWNER, confirmDefaults: CONFIRM, pins: PINS, households, residents, pilot: PILOT,
};
fs.writeFileSync(path.join(DIR, 'data-plan.json'), JSON.stringify(plan, null, 1));

// ------------------------------------------------------------------ REGISTRY.md: one row per resident
const esc = s => String(s ?? '').replace(/\|/g, '/');
const lines = ['# P08 resident registry (67 entries)', '', 'Generated by `tools/plan.cjs` from the runtime dump and QUESTS. Windows are the **effective** source windows: `Townsfolk.stopAt` maps hours before 06:00 to 24+ and falls back to the first stop when no stop covers an hour. "Protect" is the P08 proposal (see `data-plan.json` conventions).', ''];
for (const g of ['Millbrook', 'East', 'West', 'South']) {
  const rs = residents.filter(r => r.group === g);
  lines.push(`## ${g} (${rs.length})`, '', '| id | name | presence | effective source windows | 02:00 | quests (offers) | services / counters | household proposal | protect (proposal) |', '|---|---|---|---|---|---|---|---|---|');
  for (const r of rs) lines.push(`| ${r.id} | ${esc(r.name)} | ${esc(r.presence)} | ${esc(r.sourceWindows.map(w => `${w.from}${w.to ? '-' + w.to : ''} ${w.clip} ${w.at}`).join('; '))} | ${esc(r.at0200)} | ${esc(r.quests.join(', '))}${r.offers.length ? ' (' + r.offers.join(', ') + ')' : ''}${r.pins.length ? '; pins ' + r.pins.join(', ') : ''} | ${esc([r.services, (r.counters || []).join(', ')].filter(Boolean).join('; '))} | ${esc(r.household ? `${r.household} (${r.template})` : r.open ? 'OPEN: ' + r.open : `none proposed; role ${r.roleSuggestion}; candidate home: ${r.candidateHome}${r.nightException ? '; ' + r.nightException : ''}`)} | ${esc(r.protect.map(p => `${p.from}${p.to ? '-' + p.to : ''} ${p.class}`).join('; '))} |`);
  lines.push('');
}
fs.writeFileSync(path.join(DIR, 'REGISTRY.md'), lines.join('\n'));
console.log(`plan: ${residents.length} residents (${residents.filter(r => r.household).length} with a household proposal), ${households.length} households, ${PINS.length} quest pins, ${OWNER.length} owner choices`);
