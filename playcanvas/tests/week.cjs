// Stage B (P12): seven game days of every Millbrook walker in the running game (deterministic page), written as one JSON
// trace for the coverage analyser (tests/week/report.ts). Window: 03:00 on `firstDay` to 17:00 on firstDay + days, so
// every resident's plan days firstDay .. firstDay + days - 1 are whole inside it (Fenn wakes about 07:20, Vole 16:10).
// FIXTURE SETUP ONLY (labelled): the clock is set once, the player stands in the square and is kept fed, the debt clock
// is put off (no instalment game over in a test week), quest pins are switched off (ordinary days; pinned days are
// Task 4's own fixture), and any window that opens is closed. Residents are never placed or edited.
// Run: node playcanvas/tests/week.cjs [seed=61] [days=7] [outFile] [firstDay=2]
// As a module (town-week.cjs): record(browser, opts) records any span with the same recorder and returns the trace.
const fs = require('fs');
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');

const [SEED = '61', DAYS = '7', OUT = `/home/claude/evidence/p12/week-${process.argv[2] || 61}.json`, FIRST = '2'] = process.argv.slice(2);
const MILLBROOK = ['bram', 'sera', 'brannic', 'tolan', 'vole', 'petch', 'maren', 'dorran', 'tomlin', 'fenn', 'noname', 'renn', 'lira', 'aldric', 'pip', 'yara', 'cael', 'garth'];
const SQUARE = [2, 6];
/** P21: the Eastern Reach's 22 walkers (render/npcs_east.ts); the player stands in Ashford's market for an east week. */
const EAST = ['garrow', 'wenna', 'jory', 'merrin', 'dace', 'ilse', 'corwin', 'tamsin', 'oskar', 'aldous', 'greta', 'joss', 'tam', 'sela', 'harl', 'kit', 'edda', 'pell', 'hobb', 'nell', 'ulric', 'mags'];
const ASHFORD = [258, 10];
/** P22/P23: Westmarch's 16 walkers (two of them Gorse Smeath before and after the barrow; Garth guards Millbrook's West Gate)
 *  with the player in Fernhollow, and the coast's 12 with the player on Gullhaven's quay. */
const WEST = ['hesk', 'teague', 'liss', 'cadoc', 'thrush', 'marra', 'osric', 'ebba', 'tobin', 'wynn', 'vane', 'sully', 'nettle', 'gorse', 'gorse_lost', 'garth'];
const FERNHOLLOW = [-262, 10];
const SOUTH = ['bree', 'jowan', 'trewin', 'marrow', 'morwenna', 'nan', 'tegen', 'elowen', 'jago', 'pasco', 'lowdy', 'treloar'];
const GULLHAVEN = [80, 338];
const REGION = process.env.WEEK_REGION || 'town';

const recorder = (ids) => {
  const g = window.__game, V = window.__vclock;
  const folk = ids.map(id => g.folk.find(f => f.def.id === id));
  const lifeOf = new Map(g.life.map(L => [L.r.id, L]));
  const codes = { kind: [], anchor: [], phase: [] }, code = (book, v) => { if (v == null) return -1; let i = codes[book].indexOf(v); if (i < 0) { codes[book].push(v); i = codes[book].length - 1; } return i; };
  const R = window.__rec = { samples: [], stalls: [], events: {}, navFails: {}, overflow: [], closed: 0, days: [], codes, gateDays: [] };
  for (const L of g.life) { R.events[L.r.id] = []; R.navFails[L.r.id] = []; }
  // the stall monitor: per walker, the start of the current 1 s window, the run of 1 s windows without progress while it
  // wants to move, and the longest run this hour
  const mon = folk.map(t => ({ x: t.pos.x, z: t.pos.z, run: 0, max: 0 }));
  const wants = (t, hour) => {
    if (!t.present || t.pose || t.hidden || t.holdAt) return false;
    const q = t.viaQ && t.viaQ.length ? { x: t.viaQ[0][0], z: t.viaQ[0][1] } : (t.lifeStop || t.stopAt(hour));
    return Math.hypot(q.x - t.pos.x, q.z - t.pos.z) > 0.5;
  };
  const drain = () => {
    for (const L of g.life) {
      if (L.events.length >= 300) R.overflow.push([L.r.id, g.s.minutes, L.events.length]);
      R.events[L.r.id].push(...L.events); L.events.length = 0;
      R.navFails[L.r.id].push(...L.navFails); L.navFails.length = 0;
    }
  };
  const feed = () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; n.hygiene = 90; n.comfort = 80; g.s.hp = Math.max(g.s.hp, 80); };
  R.minute = () => {
    const hour = (g.s.minutes % 1440) / 60;
    for (let s = 0; s < 10; s++) {
      g.step(0.1); V.advance(100);
      if (s === 9) folk.forEach((t, i) => { const m = mon[i], moved = Math.hypot(t.pos.x - m.x, t.pos.z - m.z);
        m.run = wants(t, hour) && moved < 0.05 ? m.run + 1 : 0; m.max = Math.max(m.max, m.run); m.x = t.pos.x; m.z = t.pos.z; });
    }
    while (g.modalOpen()) { g.closeModal(); R.closed++; }
    // the gate attack, by the calendar day it was under way on
    if (g.S.flag(g.s, 'gateStarted') > 0 && !(g.S.flag(g.s, 'gateHeld') > 0)) { const d = Math.floor(g.s.minutes / 1440); if (!R.gateDays.includes(d)) R.gateDays.push(d); }
    R.samples.push(folk.map(t => { const L = lifeOf.get(t.def.id);
      return [+t.pos.x.toFixed(2), +t.pos.z.toFixed(2), t.pose ? 1 : 0, t.hidden ? 1 : 0, t.present ? 1 : 0,
        L ? code('kind', L.block && L.block.kind) : -1, L ? code('anchor', L.block && L.block.anchor) : -1, L ? code('phase', L.phase) : -1]; }));
    if (Math.round(g.s.minutes) % 60 === 0) {
      folk.forEach((t, i) => { if (mon[i].max > 2) R.stalls.push({ id: t.def.id, hour: Math.round(g.s.minutes / 60), seconds: mon[i].max }); mon[i].max = 0; });
      drain();
    }
    if (Math.round(g.s.minutes) % 30 === 0) feed();
  };
  R.finish = () => { drain(); folk.forEach((t, i) => { if (mon[i].max > 2) R.stalls.push({ id: t.def.id, hour: Math.round(g.s.minutes / 60), seconds: mon[i].max }); }); };
};

/** Record [start, end) on a fresh deterministic page. Options (all fixture setup, labelled by the caller):
 *  keepPins: residents whose quest-pin check stays live (everyone else's is switched off);
 *  at: [[minute, fn, arg]] page functions run once the recording reaches that minute (a labelled quest stage, a flag);
 *  before: a page function run after setup, before the first minute. Returns { trace, problems }. */
async function record(b, { seed = 61, start, end, keepPins = [], at = [], before = null, arg = null, ids = MILLBROOK, square = SQUARE }) {
  const { p, errs } = await detPage(b, +seed);
  await virtualStart(p);
  const setup = await p.evaluate(([ids, start, square, keep]) => {
    const g = window.__game, missing = ids.filter(id => !g.folk.some(f => f.def.id === id));
    // FIXTURE: quest pins off except the ones a fixture keeps live, the debt clock put off, the player in the square
    const pinned = g.life.filter(L => L.env.pinned()).map(L => L.r.id); for (const L of g.life) if (!keep.includes(L.r.id)) L.env.pinned = () => false;
    g.s.nextDueDay = 999; g.s.gameover = null;
    g.teleport(square[0], square[1]); g.s.minutes = start;
    // the source stops as the game runs them (after alignStops), for the analyser's quest-access check
    const stops = Object.fromEntries(g.folk.filter(f => ids.includes(f.def.id)).map(f => [f.def.id, f.def.stops.map(st => ({ x: st.x, z: st.z, from: st.from, to: st.to }))]));
    return { missing, pinned, gameSeed: g.s.seed, life: g.life.map(L => L.r.id), hook: typeof g.folkEye, stops };
  }, [ids, start, square, keepPins]);
  if (before) await p.evaluate(before, arg);
  await p.evaluate(recorder, ids);
  const marks = [...at].sort((a, c) => a[0] - c[0]);
  for (let m = start; m < end;) {
    while (marks.length && marks[0][0] <= m) { const [, fn, a] = marks.shift(); await p.evaluate(fn, a); }
    const stop = Math.min(end, m + 60, marks.length ? marks[0][0] : Infinity);
    await p.evaluate(n => { for (let i = 0; i < n; i++) window.__rec.minute(); }, stop - m);
    m = stop;
  }
  const R = await p.evaluate(([d0, d1]) => {
    const g = window.__game, R = window.__rec; R.finish();
    const dayList = []; for (let d = d0; d <= d1; d++) { const w = g.GS.today({ ...g.s, minutes: d * 1440 + 720 }).weather; dayList.push({ day: d, weather: w, wet: w === 'rain' || w === 'storm', gate: R.gateDays.includes(d) }); }
    return { samples: R.samples, stalls: R.stalls, events: R.events, navFails: R.navFails, overflow: R.overflow, closed: R.closed, codes: R.codes, days: dayList };
  }, [Math.floor(start / 1440) - 1, Math.ceil(end / 1440)]);
  await p.close();
  const trace = { seed: +seed, gameSeed: setup.gameSeed, start, end, days: R.days, ids, life: setup.life, samples: R.samples, codes: R.codes,
    stalls: R.stalls, events: R.events, navFails: R.navFails, pinned: setup.pinned, windowsClosed: R.closed, errors: errs, stops: setup.stops };
  // self-check (Review Focus 2): every minute sampled, every walker present, no event log ever near its cap, no page errors
  const problems = [];
  if (R.samples.length !== end - start) problems.push(`samples ${R.samples.length}, expected ${end - start}`);
  if (setup.missing.length) problems.push(`walkers missing: ${setup.missing.join(', ')}`);
  if (setup.hook !== 'function') problems.push('no folkEye test hook on __game');
  if (ids.some(id => !setup.stops[id]?.length)) problems.push('source stops missing for some walkers');
  if (R.overflow.length) problems.push(`event log reached its cap: ${JSON.stringify(R.overflow.slice(0, 3))}`);
  if (errs.length) problems.push(`page errors: ${errs.slice(0, 3).join(' | ')}`);
  return { trace, problems, setup, R };
}

if (require.main === module) (async () => {
  const days = +DAYS, first = +FIRST, start = first * 1440 + 180, end = (first + days) * 1440 + 1020;
  const b = await launch();
  const region = REGION === 'east' ? { ids: EAST, square: ASHFORD } : REGION === 'west' ? { ids: WEST, square: FERNHOLLOW } : REGION === 'south' ? { ids: SOUTH, square: GULLHAVEN } : { ids: MILLBROOK, square: SQUARE };
  const { trace, problems, setup, R } = await record(b, { seed: SEED, start, end, ...region });
  trace.region = REGION;
  await b.close();
  trace.firstDay = first; trace.nDays = days;
  fs.writeFileSync(OUT, JSON.stringify(trace));
  if (problems.length) { console.log(`FAIL recorder self-check: ${problems.join('; ')}`); process.exit(1); }
  console.log(`recorder self-check ok: ${R.samples.length} minutes, ${region.ids.length} walkers, ${Object.values(R.events).reduce((a, e) => a + e.length, 0)} events, ${R.stalls.length} stall hours over 2 s, ${R.closed} windows closed, pinned at start: ${setup.pinned.join(', ') || 'none'} -> ${OUT}`);
})();

module.exports = { record, MILLBROOK, SQUARE, EAST, ASHFORD };
