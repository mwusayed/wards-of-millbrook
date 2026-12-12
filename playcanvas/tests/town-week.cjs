// Stage B (P12): fixtures for the seven-day proof, in the running game on deterministic pages (det.cjs).
// FIXTURE SETUP ONLY uses test hooks: the clock is set (g.s.minutes), the player is placed (teleport) and kept fed, and
// clearly labelled fixtures set a quest stage. Residents are never placed or edited by a test; they get everywhere on
// their own, and the game's own talk (talkTo) must find them.
// Run: node playcanvas/tests/town-week.cjs [fixture ...]
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');
const { record } = require('./week.cjs');
const ROOT = path.resolve(__dirname, '../..');
/** Where fixture slices and their coverage tables are written (evidence, outside the repository). */
const OUT = process.env.P12_SLICES || '/home/claude/evidence/p12/slices';

const SQUARE = [2, 6];
/** Every Millbrook walker: the 10 residents with homes and the 8 on source schedules. */
const WALKERS = ['bram', 'sera', 'brannic', 'tolan', 'vole', 'petch', 'maren', 'dorran', 'tomlin', 'fenn', 'noname', 'renn', 'lira', 'aldric', 'pip', 'yara', 'cael', 'garth'];
const D = 1440, DAY = 3;
const hm = m => { m = Math.floor(m); return `${String(Math.floor((m % D) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

const helpers = () => {
  const g = window.__game, V = window.__vclock;
  window.__w = {
    /** FIXTURE: set the game clock (absolute game minutes), then let one step pass */
    clock: m => { g.s.minutes = m; g.step(0.1); V.advance(100); },
    /** FIXTURE: keep the player fed, rested and alive */
    feed: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; n.hygiene = 90; n.comfort = 80; g.s.hp = Math.max(g.s.hp, 80); g.s.nextDueDay = 999; g.s.gameover = null; },
    /** run one game minute (normal speed: ten 0.1 s steps) */
    minute: () => { for (let i = 0; i < 10; i++) { g.step(0.1); V.advance(100); } while (g.modalOpen()) g.closeModal(); },
    life: id => g.life.find(l => l.r.id === id),
    /** where the resident is, and their source stop for this hour (the game's stops, after alignStops) */
    at: id => { const L = window.__w.life(id), t = L.t, hour = (g.s.minutes % 1440) / 60, st = t.stopAt(hour);
      return { minute: g.s.minutes, x: +t.pos.x.toFixed(3), z: +t.pos.z.toFixed(3), stop: [st.x, st.z], si: t.def.stops.indexOf(st), d: +Math.hypot(st.x - t.pos.x, st.z - t.pos.z).toFixed(2),
        pinned: L.env.pinned(), kind: L.block?.kind ?? null, anchor: L.block?.anchor ?? null, phase: L.phase, hidden: !!t.hidden, posed: !!t.pose, stuck: +(L.stuckMax || 0).toFixed(2) }; },
    /** a walking resident inside a solid box (one posed on a bed or stool is placed on purpose) */
    inWall: id => { const t = window.__w.life(id).t; return !t.pose && g.world.colliders.some(b => b.h > 0.05 && t.pos.x > b.minX + 0.02 && t.pos.x < b.maxX - 0.02 && t.pos.z > b.minZ + 0.02 && t.pos.z < b.maxZ - 0.02); },
    /** what a resident holds in the reservations right now */
    holds: id => [...g.reservations.held.entries()].filter(([, h]) => h.who === id && h.until > g.s.minutes).map(([k]) => k),
    /** the recorder's stall rule, per tick: wants to move (not posed, hidden or holding; target over 0.5 m) and moved < 5 cm */
    wants: t => { if (!t.present || t.pose || t.hidden || t.holdAt) return false; const q = t.viaQ && t.viaQ.length ? { x: t.viaQ[0][0], z: t.viaQ[0][1] } : (t.lifeStop || t.stopAt((g.s.minutes % 1440) / 60)); return Math.hypot(q.x - t.pos.x, q.z - t.pos.z) > 0.5; },
    /** route length on the town floor from where the resident is to the stop; a resident posed on a bed or stool starts
     *  from the nearest point they can stand (as the driver does). No route at all: NaN, so the case fails visibly. */
    routeLen: (id, stop) => { const L = window.__w.life(id), t = L.t, grid = g.nav.grid('town'), N = g.navLib;
      // start: where they stand, or (posed on a bed or stool) the nearest point they can stand
      const from = N.fits(grid, t.pos.x, t.pos.z) ? [t.pos.x, t.pos.z] : N.nearestFit(grid, t.pos.x, t.pos.z, 1.5) ?? L.home.door.threshold;
      // goal: the stop, or (a seat on a bench) the nearest point to it they can stand, as the driver's standable() does
      const to = N.fits(grid, stop[0], stop[1]) ? stop : N.nearestFit(grid, stop[0], stop[1], 1.5);
      if (!to) return NaN;
      const len = f => { const r = g.nav.route({ floor: 'town', x: f[0], z: f[1] }, { floor: 'town', x: to[0], z: to[1] }); return r.ok ? r.length + Math.hypot(f[0] - t.pos.x, f[1] - t.pos.z) : NaN; };
      // inside the privy stall (a pocket of the walk grid: walks end outside it and the driver steps in and out): the door
      const a = len(from); return Number.isFinite(a) ? a : len(L.home.door.threshold); },
    /** the game's own talk: the dialogue it opens, by its title */
    talk: id => { g.talkTo(id); const h = document.querySelector('.modal-wrap .modal h2'), title = h ? h.textContent : null; while (g.modalOpen()) g.closeModal(); return title; },
  };
};
async function page(b, seed = 61) { const { p, errs } = await detPage(b, seed); await virtualStart(p); await p.evaluate(helpers); return { p, errs }; }
const ev = (p, fn, arg) => p.evaluate(fn, arg);

/** The quest pins (P08, residents.ts): resident, quest, stage. */
const PINS = [['dorran', 'sq1', 0], ['petch', 'mq1', 0], ['fenn', 'lure', 1], ['renn', 'mq4', 0], ['renn', 'mq4', 1], ['renn', 'mq4', 2], ['renn', 'wq1', 0]];

/** Set a pin at `at` (absolute minutes): the resident must reach the source stop within route ÷ 1.6 m/min + 5 minutes,
 *  stay at the stop for this hour (walking again only when the source stop changes, within the same allowance) for 60
 *  minutes, and the game's talk must find them by name. */
async function pinCase(b, [id, q, stage], at) {
  const { p, errs } = await page(b);
  await ev(p, ([pl, m]) => { window.__game.teleport(...pl); window.__w.feed(); window.__w.clock(m - 30); for (let i = 0; i < 29; i++) { if (i % 10 === 0) window.__w.feed(); window.__w.minute(); } }, [SQUARE, at]);
  const before = await ev(p, x => window.__w.at(x), id);
  // FIXTURE (labelled quest stage): the quest is active at this stage, which pins the resident (residents.ts pins)
  await ev(p, ([qq, st]) => { const g = window.__game; g.s.quests[qq] = { stage: st, state: 'active', startDay: Math.floor(g.s.minutes / 1440), doneDay: 0 }; }, [q, stage]);
  const out = await ev(p, x => {
    const W = window.__w, rows = []; let s = W.at(x), allow = Math.ceil(W.routeLen(x, s.stop) / 1.6) + 5, since = 0, reached = null, lastStop = s.si;
    for (let m = 1; m <= 200 && (reached === null || m <= reached + 60); m++) {
      if (m % 10 === 0) W.feed(); W.minute(); s = W.at(x); rows.push(s);
      if (s.si !== lastStop) { lastStop = s.si; allow = Math.ceil(W.routeLen(x, s.stop) / 1.6) + 5; since = 0; } else since++;
      if (reached === null && s.d <= 1.2) reached = m;
      s.late = s.d > 1.2 && since >= allow; s.allow = allow;
    }
    return { rows, reached, firstAllow: rows.length ? rows[0].allow : null, title: W.talk(x), name: W.life(x).t.def.name };
  }, id);
  await p.close();
  const stay = out.reached === null ? [] : out.rows.slice(out.reached - 1, out.reached + 59), late = stay.filter(r => r.late), unpinned = out.rows.filter(r => !r.pinned);
  const pass = Number.isFinite(out.firstAllow) && out.reached !== null && out.reached <= out.firstAllow && stay.length === 60 && !late.length && !unpinned.length && out.title === out.name;
  return { pass, detail: { id, pin: `${q}:${stage}`, at: hm(at), before: [before.kind, before.anchor, before.d], reachedIn: out.reached, allow: out.firstAllow, late: late.slice(0, 2), unpinned: unpinned.length, talk: out.title }, errors: errs };
}

/** Save a fixture's trace slice and run the coverage analyser on it (tests/week/report.ts): exit code and the report. */
function analyseSlice(trace, name) {
  fs.mkdirSync(OUT, { recursive: true });
  const f = `${OUT}/${name}.json`; fs.writeFileSync(f, JSON.stringify(trace));
  const r = spawnSync('npx', ['tsx', 'tests/week/report.ts', f, `${OUT}/${name}.md`, `${OUT}/${name}.report.json`], { cwd: ROOT, encoding: 'utf8' });
  const rep = fs.existsSync(`${OUT}/${name}.report.json`) ? JSON.parse(fs.readFileSync(`${OUT}/${name}.report.json`, 'utf8')) : null;
  return { ok: r.status === 0, rep, err: r.status === 0 ? null : (r.stderr || r.stdout || '').split('\n').filter(Boolean).slice(-3).join(' / ') };
}
const col = (trace, id) => trace.ids.indexOf(id);
/** A walker's sample at a minute, decoded. */
const sampleAt = (trace, id, m) => { const s = trace.samples[m - trace.start][col(trace, id)]; return { x: s[0], z: s[1], kind: trace.codes.kind[s[5]] ?? null, anchor: trace.codes.anchor[s[6]] ?? null }; };
const offStop = (trace, id, m, si) => { const s = sampleAt(trace, id, m), st = trace.stops[id][si]; return +Math.hypot(st.x - s.x, st.z - s.z).toFixed(2); };
/** The first wet calendar day from day 2 on, by the game's own weather (GS.today). */
async function firstWetDay(b, seed = 61) {
  const { p } = await page(b, seed);
  const d = await ev(p, () => { const g = window.__game; for (let d = 2; d < 40; d++) { const w = g.GS.today({ ...g.s, minutes: d * 1440 + 720 }).weather; if (w === 'rain' || w === 'storm') return d; } return null; });
  await p.close(); return d;
}

const T = {
  // P12 Task 3: every pin, set at 06:00, mid-window, 23:59, 00:00 and 02:00; Renn at the gate through an mq4:1 night
  async questPins(b) {
    const cases = [], errors = [];
    for (const pin of PINS) {
      const first = await (async () => { const { p } = await page(b); const w = await ev(p, x => window.__w.life(x).r.work[0], pin[0]); await p.close(); return w; })();
      const mid = Math.round((first.from + first.to) / 2);
      for (const at of [DAY * D + 360, DAY * D + mid, DAY * D + 1439, (DAY + 1) * D, (DAY + 1) * D + 120]) {
        const r = await pinCase(b, pin, at); cases.push(r); errors.push(...r.errors);
      }
    }
    // mq4:1 (the gate attack): pinned from 19:30, Renn is at the gate at 20:00, 23:59, 00:00 and 03:59
    const { p, errs } = await page(b);
    await ev(p, ([pl, m]) => { window.__game.teleport(...pl); window.__w.feed(); window.__w.clock(m); }, [SQUARE, DAY * D + 1170]);
    // FIXTURE (labelled quest stage): mq4 at stage 1
    await ev(p, () => { const g = window.__game; g.s.quests.mq4 = { stage: 1, state: 'active', startDay: Math.floor(g.s.minutes / 1440), doneDay: 0 }; });
    const night = await ev(p, ([t0, checks]) => { const W = window.__w, got = {}; for (let m = t0 + 1; m <= checks[checks.length - 1]; m++) { if (m % 10 === 0) W.feed(); W.minute(); if (checks.includes(m)) got[m] = W.at('renn'); } return got; }, [DAY * D + 1170, [DAY * D + 1200, DAY * D + 1439, (DAY + 1) * D, (DAY + 1) * D + 239]]);
    await p.close(); errors.push(...errs);
    const gate = Object.entries(night).map(([m, s]) => ({ at: hm(+m), d: s.d, si: s.si, pinned: s.pinned }));
    const gateOk = gate.length === 4 && gate.every(s => s.d <= 1.2 && s.si === 2 && s.pinned);
    const bad = cases.filter(c => !c.pass);
    return { pass: !bad.length && gateOk, detail: { cases: cases.length, failed: bad.map(c => c.detail), all: cases.map(c => `${c.detail.id} ${c.detail.pin} ${c.detail.at} ${c.detail.before[0]}: ${c.detail.reachedIn}/${c.detail.allow} min, talk ${c.detail.talk === null ? 'none' : 'ok'}`), gate }, errors };
  },
  // P12 Task 4: the first wet day for seed 61, one whole plan day for everyone, counted under rain
  async rainDay(b) {
    const day = await firstWetDay(b);
    const { trace, problems } = await record(b, { start: day * D + 180, end: (day + 1) * D + 1020 });
    trace.slice = 'rain';
    const a = analyseSlice(trace, 'rainDay-61'), den = a.rep?.denominators;
    const moments = a.rep ? a.rep.rows.filter(r => r.kind === 'rain').map(r => r.moment) : [];
    return { pass: !problems.length && a.ok && den.rain === 10 && den.ordinary === 0, detail: { day, weather: trace.days.find(d => d.day === day)?.weather, denominators: den, moments, failures: a.rep?.failures.slice(0, 6), err: a.err, problems }, errors: [] };
  },
  // P12 Task 4: mq4 at stage 1 (which pins Renn), then the gate attack, at 20:00 on day 3 (labelled fixture)
  async gateNight(b) {
    const at20 = DAY * D + 1200;
    const { trace, problems } = await record(b, { start: DAY * D + 180, end: (DAY + 1) * D + 1020, keepPins: ['renn'],
      at: [[at20, () => { const g = window.__game;
        // FIXTURE (labelled quest stage and flag): mq4 at stage 1, then the gate attack begins
        g.s.quests.mq4 = { stage: 1, state: 'active', startDay: Math.floor(g.s.minutes / 1440), doneDay: 0 }; g.S.setFlag(g.s, 'gateStarted'); }]] });
    trace.slice = 'gate'; trace.gateFrom = at20; trace.pinned = ['renn']; trace.pinFrom = { renn: at20 };
    const a = analyseSlice(trace, 'gateNight-61'), den = a.rep?.denominators;
    // Renn at the gate (his source stop 2) every minute 20:00-01:00; Vole at his post at 02:00
    const rennOff = []; for (let m = at20; m <= at20 + 300; m++) { const d = offStop(trace, 'renn', m, 2); if (d > 1.2) rennOff.push([hm(m), d]); }
    const vole = sampleAt(trace, 'vole', (DAY + 1) * D + 120), voleOff = offStop(trace, 'vole', (DAY + 1) * D + 120, 0);
    const gateDays = trace.days.filter(d => d.gate).map(d => d.day);
    return { pass: !problems.length && a.ok && den.gate === 9 && den.pinned === 1 && !rennOff.length && vole.kind === 'work' && voleOff <= 1.2 && gateDays.includes(DAY),
      detail: { denominators: den, rennOff: rennOff.slice(0, 4), vole0200: [vole.kind, voleOff], gateDays, failures: a.rep?.failures.slice(0, 6), err: a.err, problems }, errors: [] };
  },
  // P12 Task 4: Petch pinned by mq1:0 all day (his pin left live); the day counts under pinned, not ordinary
  async pinnedDay(b) {
    const start = DAY * D + 180;
    const { trace, problems } = await record(b, { start, end: (DAY + 1) * D + 1020, keepPins: ['petch'],
      before: () => { const g = window.__game;
        // FIXTURE (labelled quest stage): mq1 at stage 0 all day, which pins Petch to his source schedule
        g.s.quests.mq1 = { stage: 0, state: 'active', startDay: Math.floor(g.s.minutes / 1440), doneDay: 0 }; } });
    trace.slice = 'pinned'; trace.pinned = ['petch']; trace.pinFrom = { petch: start };
    const a = analyseSlice(trace, 'pinnedDay-61'), den = a.rep?.denominators, row = a.rep?.rows.find(r => r.id === 'petch');
    return { pass: !problems.length && a.ok && den.pinned === 1 && row?.kind === 'pinned' && row?.lost === 0,
      detail: { denominators: den, petch: row && [row.kind, row.lost], failures: a.rep?.failures.slice(0, 6), err: a.err, problems }, errors: [] };
  },
  // P12 Task 4: Vole across two shifts: on duty at 02:00 both nights, and his own day (sleep, meals, privy, wash) whole
  async nightRole(b) {
    const { trace, problems } = await record(b, { start: DAY * D + 180, end: (DAY + 2) * D + 1020 });
    const a = analyseSlice(trace, 'nightRole-61'), rows = a.rep ? a.rep.rows.filter(r => r.id === 'vole') : [];
    const nights = [(DAY + 1) * D + 120, (DAY + 2) * D + 120].map(m => { const s = sampleAt(trace, 'vole', m); return { at: `day ${Math.floor(m / D)} ${hm(m)}`, kind: s.kind, off: offStop(trace, 'vole', m, 0) }; });
    const days = rows.map(r => ({ day: r.day, kind: r.kind, sleep: r.sleep, meals: r.meals, privy: r.privy, wash: r.wash, washedAfterWaking: r.washMorning }));
    const whole = rows.length === 2 && rows.every(r => r.sleep >= 1 && r.meals >= 2 && r.privy >= 2 && r.wash === 1 && r.washMorning === true);
    return { pass: !problems.length && a.ok && whole && nights.every(n => n.kind === 'work' && n.off <= 1.2),
      detail: { nights, days, failures: a.rep?.failures.slice(0, 6), err: a.err, problems }, errors: [] };
  },
  // P12 Task 5: Bram's stool is held when breakfast starts, for six minutes and then for the whole block (labelled)
  async occupiedStool(b) { return occupied(b, 'stool', L => L.plan(DAY).find(x => x.kind === 'meal' && x.anchor === L.r.meals[0].where), [6, null]); },
  // P12 Task 5: Bram's bed is held at bedtime for ten minutes (labelled); in bed and asleep by 02:00
  async occupiedBed(b) { return occupied(b, 'bed', L => L.plan(DAY).find(x => x.kind === 'sleep' && x.start > DAY * 1440 + 1080), [10]); },
  // P12 Task 5: the barracks door is locked 09:50-10:40, across Vole's walk home after his shift (labelled)
  async refusedRoute(b) {
    const { p, errs } = await page(b), t0 = (DAY + 1) * D + 590, lockFrom = t0, lockTo = (DAY + 1) * D + 640, end = (DAY + 1) * D + 1020;
    await ev(p, ([pl, m]) => { window.__game.teleport(...pl); window.__w.feed(); window.__w.clock(m - 10); for (let i = 0; i < 10; i++) window.__w.minute(); }, [SQUARE, t0]);
    const out = await ev(p, ([lockFrom, lockTo, end]) => {
      const g = window.__game, W = window.__w, L = W.life('vole'), t = L.t, V = window.__vclock, home = L.home.shell;
      const res = { claimsWhileLocked: [], inWall: [], monitorMax: 0, stuckMax: 0, homeBy: null, rows: [] };
      let run = 0, mark = [t.pos.x, t.pos.z];
      L.navFails.length = 0; L.events.length = 0;
      // FIXTURE (labelled door lock): the barracks doorway is locked for navigation
      g.nav.setDoor('door:hh_watch_barracks', 'locked');
      for (let m = lockFrom; m < end; m++) {
        if (m === lockTo) g.nav.setDoor('door:hh_watch_barracks', 'open');                  // FIXTURE: unlocked again
        if (m % 30 === 0) W.feed();
        for (let i = 0; i < 10; i++) { g.step(0.1); V.advance(100); }
        while (g.modalOpen()) g.closeModal();
        const moved = Math.hypot(t.pos.x - mark[0], t.pos.z - mark[1]); run = W.wants(t) && moved < 0.05 ? run + 1 : 0; res.monitorMax = Math.max(res.monitorMax, run); mark = [t.pos.x, t.pos.z];
        res.stuckMax = Math.max(res.stuckMax, L.stuckMax || 0);
        if (m < lockTo) { const h = W.holds('vole'); if (h.length) res.claimsWhileLocked.push([m, h]); }
        if (W.inWall('vole')) res.inWall.push([m, +t.pos.x.toFixed(2), +t.pos.z.toFixed(2)]);
        if (res.homeBy === null && m >= lockTo && t.pos.x > home.minX && t.pos.x < home.maxX && t.pos.z > home.minZ && t.pos.z < home.maxZ) res.homeBy = m;
        if ((m - lockFrom) % 10 === 0) res.rows.push([m % 1440, L.block?.kind, L.phase, +t.pos.x.toFixed(1), +t.pos.z.toFixed(1)]);
      }
      res.navFails = L.navFails.slice(0, 5); res.events = L.events.map(e => ({ kind: e.kind, ok: e.ok, why: e.why, at: e.start ?? e.minute }));
      return res;
    }, [lockFrom, lockTo, end]);
    await p.close();
    const noRoute = out.navFails.some(f => f.reason === 'no-route' && f.minute >= lockFrom && f.minute < lockTo);
    const missed = out.events.filter(e => !e.ok), washed = out.events.some(e => e.kind === 'wash' && e.ok && e.at >= lockTo);
    const pass = noRoute && !out.claimsWhileLocked.length && !out.inWall.length && out.monitorMax <= 10 && out.stuckMax <= 10 && out.homeBy !== null && washed && missed.length > 0 && missed.every(e => !!e.why);
    return { pass, detail: { noRoute, navFails: out.navFails, claimsWhileLocked: out.claimsWhileLocked.slice(0, 3), inWall: out.inWall.slice(0, 3), monitorMax: out.monitorMax, stuckMax: +out.stuckMax.toFixed(2), homeBy: out.homeBy === null ? null : hm(out.homeBy), washed, missed, rows: out.rows.slice(0, 8) }, errors: errs };
  },
  // P12 Task 5: Petch, Yara, Maren and Cael all get the same moment on public.bench.w at the same minutes (labelled,
  // through the shared town planner as in P10's twoWayDoorway): one sits, the rest queue apart and off the way in
  async crowdQueue(b) {
    const { p, errs } = await page(b), a = DAY * D + 1210, z = DAY * D + 1235, BENCH = 'public.bench.w', WHO = ['petch', 'yara', 'maren', 'cael'];
    await ev(p, ([pl, m]) => { window.__game.teleport(...pl); window.__w.feed(); window.__w.clock(m); window.__w.minute(); }, [SQUARE, a - 10]);
    await ev(p, ([a, z, day, bench, who]) => {
      // FIXTURE (labelled plan change, through the shared planner): the four residents' plans for the day get one moment
      // at the west bench from a to z; whatever they had then is cut around it
      const g = window.__game, L0 = window.__w.life(who[0]), T = L0.env.town, plans = T.plans(L0.seed, day, L0.cond(day), L0.cond(day + 1));
      // FIXTURE (labelled): the four residents' quest pins off, so they live the changed plan (as the week recorder does)
      for (const id of who) window.__w.life(id).env.pinned = () => false;
      for (const id of who) {
        const out = [];
        for (const x of plans[id]) {
          if (x.end <= a || x.start >= z) { out.push(x); continue; }
          if (x.start < a) out.push({ ...x, end: a });
          if (x.end > z) out.push({ ...x, start: z });
        }
        out.push({ kind: 'moment', start: a, end: z, anchor: bench });
        out.sort((u, v) => u.start - v.start);
        plans[id].splice(0, plans[id].length, ...out);
        window.__w.life(id).plans.clear();
      }
    }, [a, z, DAY, BENCH, WHO]);
    const out = await ev(p, ([a, z, bench, who]) => {
      const g = window.__game, W = window.__w, V = window.__vclock, R = g.reservations, Ls = who.map(id => W.life(id));
      const spot = Ls[0].spotOf({ kind: 'moment', anchor: bench, start: a, end: z }), ap = spot.approach;
      // the walking line: the way in to the bench, from its approach to the seat; a waiter keeps a walker's radius off it
      const offLine = (x, zz) => { const vx = spot.x - ap[0], vz = spot.z - ap[1], L2 = vx * vx + vz * vz, u = Math.max(0, Math.min(1, ((x - ap[0]) * vx + (zz - ap[1]) * vz) / L2)); return Math.hypot(x - (ap[0] + u * vx), zz - (ap[1] + u * vz)); };
      const res = { maxSitting: 0, tooClose: [], onApproach: [], waited: new Set(), monitorMax: 0, stuckMax: 0, afterEnd: null, queueKeys: new Set(), samples: [], settled: [] };
      const mon = Ls.map(L => ({ x: L.t.pos.x, z: L.t.pos.z, run: 0 }));
      for (const L of Ls) { L.events.length = 0; L.stuckMax = 0; }
      for (let k = 0; k < (z - a + 13) * 10; k++) {
        g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal();
        const m = g.s.minutes;
        if (k % 300 === 0) W.feed();
        let sitting = 0; const settled = [];
        Ls.forEach((L, i) => {
          const t = L.t, atBench = L.block?.anchor === bench;
          if (atBench && t.pose && (L.phase === 'enter' || L.phase === 'loop')) sitting++;
          if (atBench && L.phase === 'wait') { res.waited.add(L.r.id); const st = t.lifeStop; if (st && Math.hypot(st.x - t.pos.x, st.z - t.pos.z) <= 0.35) settled.push([L.r.id, t.pos.x, t.pos.z]); }   // standing where it was sent (the walker stops within 0.3 m)
          if (k % 10 === 9) { const q = mon[i], moved = Math.hypot(t.pos.x - q.x, t.pos.z - q.z); q.run = W.wants(t) && moved < 0.05 ? q.run + 1 : 0; res.monitorMax = Math.max(res.monitorMax, q.run); q.x = t.pos.x; q.z = t.pos.z; }
          res.stuckMax = Math.max(res.stuckMax, L.stuckMax || 0);
        });
        for (const k2 of R.held.keys()) if (k2.startsWith('queue:')) res.queueKeys.add(k2);
        res.maxSitting = Math.max(res.maxSitting, sitting);
        for (let i = 0; i < settled.length; i++) {
          const [id, x, zz] = settled[i];
          if (offLine(x, zz) < 0.3) res.onApproach.push([+(m % 1440).toFixed(1), id, +offLine(x, zz).toFixed(2)]);
          for (let j = i + 1; j < settled.length; j++) { const d = Math.hypot(x - settled[j][1], zz - settled[j][2]); if (d < 0.6) res.tooClose.push([+(m % 1440).toFixed(1), id, settled[j][0], +d.toFixed(2)]); }
        }
        if (settled.length) res.settled.push([+(m % 1440).toFixed(1), ...settled.map(([id, x, zz]) => `${id}@${x.toFixed(2)},${zz.toFixed(2)}`)]);
        if (k % 50 === 0) res.samples.push([+(m % 1440).toFixed(1), ...Ls.map(L => `${L.r.id}:${L.phase}${L.t.pose ? '*' : ''}@${L.t.pos.x.toFixed(1)},${L.t.pos.z.toFixed(1)}`)]);
        if (res.afterEnd === null && m >= z + 3) res.afterEnd = { still: Ls.filter(L => L.block?.anchor === bench).map(L => L.r.id), bench: R.holder(bench, m), queue: [...R.held.entries()].filter(([q, h]) => q.startsWith('queue:') && h.until > m).map(([q]) => q) };
      }
      return { ...res, waited: [...res.waited], queueKeys: [...res.queueKeys], events: Object.fromEntries(Ls.map(L => [L.r.id, L.events.filter(e => e.kind === 'moment' && e.anchor === bench /* the bench only: a resident's own moment cut short before it is theirs */).map(e => ({ ok: e.ok, why: e.why, anchor: e.anchor }))])), approach: ap, seat: [spot.x, spot.z] };
    }, [a, z, BENCH, WHO]);
    await p.close();
    const oneEach = WHO.every(id => out.events[id].length === 1 && (out.events[id][0].ok || out.events[id][0].why === 'occupied'));
    const after = out.afterEnd, pass = out.maxSitting === 1 && out.waited.length >= 2 && !out.tooClose.length && !out.onApproach.length && out.monitorMax <= 10 && out.stuckMax <= 10
      && after && !after.still.length && !WHO.includes(after.bench) && !after.queue.length && oneEach;
    return { pass, detail: { approach: out.approach, seat: out.seat, settled: out.settled.filter((r, i) => i % 40 === 0).slice(0, 6), maxSitting: out.maxSitting, waited: out.waited, tooClose: out.tooClose.slice(0, 4), onApproach: out.onApproach.slice(0, 4), monitorMax: out.monitorMax, stuckMax: +out.stuckMax.toFixed(2), afterEnd: after, events: out.events, queueKeys: out.queueKeys, samples: out.samples.slice(0, 6) }, errors: errs };
  },
  // P12 Task 6: the same hours lived without a break (page A) and saved, reloaded and loaded at T (page B), compared at
  // T + 1, 5, 30 and 120 for every Millbrook walker. Cases: 23:59, 00:00, mid-way through Bram's supper and through
  // Vole's privy visit after his shift. Plus: the save holds no top-level key a P11 save did not.
  async reloadCompare(b) {
    const KEY = 'wards-of-millbrook-save-v1', CHECKS = [1, 5, 30, 120];
    const { p: p0 } = await page(b);
    const mids = await ev(p0, day => { const W = window.__w, mid = x => x.start + Math.floor((x.end - x.start) / 2);
      const sup = W.life('bram').plan(day).find(x => x.kind === 'meal' && x.anchor === W.life('bram').r.anchors.seat && x.start % 1440 > 1080);
      const priv = W.life('vole').plan(day).find(x => x.kind === 'privy' && x.start >= (day + 1) * 1440 + 600);
      return { bram: mid(sup), vole: mid(priv), sup: [sup.start, sup.end], priv: [priv.start, priv.end] }; }, DAY);
    await p0.close();
    const cases = [['23:59', DAY * D + 1439], ['00:00', (DAY + 1) * D], ["Bram's supper", mids.bram], ["Vole's privy", mids.vole]];
    // in-page: every walker as it stands, and the run of minutes with feeding at the same marks on both pages
    const snap = () => { const g = window.__game, life = new Map(g.life.map(L => [L.r.id, L]));
      return g.folk.filter(t => window.__wk.includes(t.def.id)).map(t => { const L = life.get(t.def.id);
        return { id: t.def.id, life: !!L, present: t.present, kind: L?.block?.kind ?? null, anchor: L?.block?.anchor ?? null, phase: L?.phase ?? null, posed: !!t.pose, x: +t.pos.x.toFixed(3), z: +t.pos.z.toFixed(3) }; }); };
    // quest pins stay live on both pages, as in play (a quest that starts in the half hour before T pins its resident on
    // both); the reloaded page's own start continues the kept save, so nothing could be switched off before it rebuilds
    const prep = ([ids, pl]) => { const g = window.__game; window.__wk = ids; g.s.nextDueDay = 999; g.s.gameover = null; g.teleport(...pl); };
    const runTo = ([from, to, checks, snapSrc]) => { const W = window.__w, out = {}, snap = (0, eval)(snapSrc);
      for (let m = from; m < to; m++) { if (m % 30 === 0) W.feed(); W.minute(); if (checks.includes(m + 1)) out[m + 1] = snap(); } return out; };
    const results = [], errors = [];
    for (const [label, T] of cases) {
      const marks = CHECKS.map(c => T + c);
      // page A: T - 30 to T + 120 without a break
      const A = await page(b);
      await ev(A.p, prep, [WALKERS, SQUARE]); await ev(A.p, m => window.__w.clock(m), T - 30);
      const a = await ev(A.p, runTo, [T - 30, T + 120, marks, `(${snap})`]);
      const aEvents = await ev(A.p, () => Object.fromEntries(window.__game.life.map(L => [L.r.id, L.events.map(e => ({ kind: e.kind, anchor: e.anchor, ok: e.ok, start: e.start ?? null, minute: e.minute }))])));
      await A.p.close(); errors.push(...A.errs);
      // page B: the same to T, then save, reload the page, load, and on
      const B = await page(b);
      await ev(B.p, prep, [WALKERS, SQUARE]); await ev(B.p, m => window.__w.clock(m), T - 30);
      await ev(B.p, runTo, [T - 30, T, [], `(${snap})`]);
      const before = await ev(B.p, key => { const g = window.__game, ev = Object.fromEntries(g.life.map(L => [L.r.id, L.events.map(e => ({ kind: e.kind, anchor: e.anchor, ok: e.ok, start: e.start ?? null, minute: e.minute }))]));
        g.save(); sessionStorage.setItem('det-keep', '1'); return { ev, text: localStorage.getItem(key), minutes: g.s.minutes }; }, KEY);
      // the player's reload: the page comes back, the title screen offers Continue (the save just written, put back exactly
      // in case anything touched it), and the game goes on from it; no settling steps first (det.cjs virtualStart takes
      // 15, which would run past T and, at 23:59, let the game's own start-of-day autosave replace the save)
      await B.p.reload(); await B.p.waitForFunction(() => window.__game && window.__game.sim, null, { timeout: 90000 });
      const loaded = await ev(B.p, async ([ids, pl, key, text]) => {
        const g = window.__game, V = window.__vclock;
        g.sim.setExternalClock(true); V.base = V.RT.now(); V.on = true;
        await new Promise(r => V.RT.raf(() => V.RT.raf(r)));
        localStorage.setItem(key, text); g.start('standard');
        window.__wk = ids; g.s.nextDueDay = 999; g.s.gameover = null;
        return { ok: true, minutes: g.s.minutes, pinned: g.life.filter(L => L.env.pinned()).map(L => L.r.id), title: !!document.querySelector('#go') };
      }, [WALKERS, SQUARE, KEY, before.text]);
      await ev(B.p, helpers);
      const bb = await ev(B.p, runTo, [Math.round(loaded.minutes), T + 120, marks, `(${snap})`]);
      const after = await ev(B.p, () => { sessionStorage.removeItem('det-keep'); return Object.fromEntries(window.__game.life.map(L => [L.r.id, L.events.map(e => ({ kind: e.kind, anchor: e.anchor, ok: e.ok, start: e.start ?? null, minute: e.minute }))])); });
      await B.p.close(); errors.push(...B.errs);
      // compare
      const diffs = [];
      for (const c of CHECKS) {
        const sa = a[T + c] || [], sb = bb[T + c] || [];
        if (!sa.length || !sb.length) { diffs.push({ at: `T+${c}`, what: 'missing checkpoint' }); continue; }
        for (const x of sa) {
          const y = sb.find(q => q.id === x.id); if (!y) { diffs.push({ at: `T+${c}`, id: x.id, what: 'missing' }); continue; }
          const d = +Math.hypot(x.x - y.x, x.z - y.z).toFixed(2);
          if (!x.present && !y.present) continue;
          if (x.life) {
            if (x.kind !== y.kind || x.anchor !== y.anchor) diffs.push({ at: `T+${c}`, id: x.id, what: 'block', a: `${x.kind} ${x.anchor}`, b: `${y.kind} ${y.anchor}` });
            else if (c >= 5 && x.phase !== y.phase && !(['loop', 'enter'].includes(x.phase) && ['loop', 'enter'].includes(y.phase))) diffs.push({ at: `T+${c}`, id: x.id, what: 'phase', a: x.phase, b: y.phase });
            if (d > (x.posed && y.posed ? 0.3 : 2)) diffs.push({ at: `T+${c}`, id: x.id, what: 'place', d, a: [x.phase, x.posed, x.x, x.z], b: [y.phase, y.posed, y.x, y.z] });
          } else if (d > 0.5) diffs.push({ at: `T+${c}`, id: x.id, what: 'source place', d, a: [x.x, x.z], b: [y.x, y.z] });
        }
      }
      // events: nothing completed twice; the block rebuilt at the load is not counted
      const twice = [], rebuilt = [];
      for (const id of Object.keys(after)) {
        const pre = new Set(before.ev[id].filter(e => e.ok).map(e => `${e.kind}|${e.anchor}|${e.start}`));
        for (const e of after[id].filter(e => e.ok)) { const k = `${e.kind}|${e.anchor}|${e.start}`; if (pre.has(k)) twice.push([id, k]); if (e.start !== null && e.start < T) rebuilt.push([id, k]); }
      }
      results.push({ label, T: hm(T), loaded: loaded.ok, pinned: loaded.pinned, at: loaded.minutes, diffs, twice, rebuilt, save: before.text, marksA: Object.keys(a), marksB: Object.keys(bb) });
    }
    // the save's top-level keys against a save written by the P11 bundle (before P12)
    const p11 = await detPage(b, 61, { '/playcanvas/dist/game.js': require('path').resolve(process.env.P11_BUNDLE || '/home/claude/port/baseline/p11-game.js') });
    await virtualStart(p11.p);
    const oldKeys = await ev(p11.p, key => { window.__game.save(); return Object.keys(JSON.parse(localStorage.getItem(key))).sort(); }, KEY);
    await p11.p.close();
    const newKeys = Object.keys(JSON.parse(results[0].save)).sort(), extraKeys = newKeys.filter(k => !oldKeys.includes(k));
    const pass = results.every(r => r.loaded && !r.diffs.length && !r.twice.length && !r.rebuilt.length) && !extraKeys.length && newKeys.length === oldKeys.length;
    return { pass, detail: { mids: { bram: [hm(mids.sup[0]), hm(mids.sup[1])], vole: [hm(mids.priv[0]), hm(mids.priv[1])] }, cases: results.map(r => ({ label: r.label, T: r.T, loaded: r.loaded, loadedAt: r.at, pinned: r.pinned, marks: [r.marksA, r.marksB], diffs: r.diffs.length, first: r.diffs.slice(0, 12), twice: r.twice, rebuilt: r.rebuilt })), saveKeys: { p11: oldKeys, p12: newKeys, extra: extraKeys } }, errors };
  },
  // P12 Task 7: the P02 gate night on two pages with the same seed, the bot playing; on page B every resident is far
  // for the whole fight (folkEye). Combat randomness, the fight, the residents' plans and their completions must match.
  async nearFarRng(b) {
    const run = async far => {
      const { p, errs } = await page(b);
      await ev(p, far => { const g = window.__game, s = g.s;
        if (far) g.folkEye([500, 500]);          // TEST HOOK: townsfolk measure near and far from (500, 500): all far
        // FIXTURE (labelled, as P02 fixtures.cjs gate): mq0-mq3 done, mq4 at stage 1, a kit, the evening; the bot on
        for (const q of ['mq0', 'mq1', 'mq2', 'mq3']) s.quests[q] = { stage: 9, state: 'done', startDay: 1, doneDay: 1 }; s.flags.millCleared = true; s.story.ember = 'tower'; s.story.censer = 'tower'; g.S.setFlag(s, 'chapelCleared');
        g.S.updateQuests(s); s.quests.mq4.stage = 1; Object.assign(s.inventory, { bandage: 4, bread: 5, ammo: 8, draught: 2 }); s.crowns = 200; s.minutes += 13.5 * 60; s.nextDueDay = 999;
        g.teleport(1, 28); window.__autoplay.start(); window.__autoplay.fast = true; }, far);
      const out = await ev(p, () => {
        const g = window.__game, seq = []; let held = null, m0 = g.s.minutes;
        for (let k = 0; k < 1440 && (held === null || g.s.minutes < held + 10); k++) {
          for (let i = 0; i < 10; i++) window.__one();
          const c = g.sim.canonical();
          seq.push([Math.round(g.s.minutes - m0), c.rng, +g.s.hp.toFixed(3), c.e.length, c.e.map(e => `${e[0]}:${(+e[4]).toFixed(2)}`).join(' ')]);
          if (held === null && g.S.flag(g.s, 'gateHeld') > 0) held = g.s.minutes;
        }
        const plans = Object.fromEntries(g.life.map(L => [L.r.id, [2, 3, 4, 5, 6, 7, 8, 9].map(d => L.plan(d))]));
        const done = g.life.flatMap(L => L.events.filter(e => e.ok).map(e => `${L.r.id}|${e.kind}|${e.anchor}|${e.start ?? e.minute}`)).sort();
        const far = g.life.filter(L => !L.home.floor && !L.t.root.visible && L.t.present && !L.t.hidden).length;   // Millbrook's 10 (P21-P23: the regions' residents are on floors of their own)
        return { seq, held: held === null ? null : +(held - m0).toFixed(1), heldAt: held, plans, done, bot: window.__autoplay.on, notDrawn: far };
      });
      await p.close();
      return { ...out, errs };
    };
    const A = await run(false), B = await run(true);
    const firstDiff = A.seq.findIndex((r, i) => JSON.stringify(r) !== JSON.stringify(B.seq[i]));
    const plansSame = JSON.stringify(A.plans) === JSON.stringify(B.plans), doneSame = JSON.stringify(A.done) === JSON.stringify(B.done);
    const pass = A.held !== null && A.held === B.held && A.seq.length === B.seq.length && firstDiff < 0 && plansSame && doneSame && B.notDrawn === 10;
    return { pass, detail: { minutes: [A.seq.length, B.seq.length], gateHeld: [A.held, B.held], firstDiff: firstDiff < 0 ? null : { at: firstDiff, near: A.seq[firstDiff], far: B.seq[firstDiff] }, plansSame, doneSame, completions: [A.done.length, B.done.length],
      onlyNear: A.done.filter(x => !B.done.includes(x)).slice(0, 4), onlyFar: B.done.filter(x => !A.done.includes(x)).slice(0, 4), rngEnd: [A.seq.at(-1)?.[1], B.seq.at(-1)?.[1]],
      rngStates: new Set(A.seq.map(r => r[1])).size, maxEnemies: Math.max(...A.seq.map(r => r[3])), lowestHp: Math.min(...A.seq.map(r => r[2])), residentsNotDrawn: [A.notDrawn, B.notDrawn] }, errors: [...A.errs, ...B.errs] };
  },
};

/** Occupied furniture: a labelled reservation holds Bram's `what` from the start of the block `pick` finds, for each of
 *  `holds` minutes (null: the whole block). He waits at the approach (never a stall) and steps in once it is free, with
 *  exactly one completion; held all block, one `occupied` miss and nothing of his held afterwards. */
async function occupied(b, what, pick, holds) {
  const cases = [], errors = [];
  for (const hold of holds) {
    const { p, errs } = await page(b);
    const blk = await ev(p, src => (0, eval)(src)(window.__w.life('bram')), `(${String(pick).replace(/\bDAY\b/g, DAY)})`);
    await ev(p, ([pl, m]) => { window.__game.teleport(...pl); window.__w.feed(); window.__w.clock(m); }, [SQUARE, blk.start - 4]);
    // FIXTURE (labelled reservation): someone else holds Bram's spot from the start of the block
    await ev(p, ([blk, hold]) => window.__game.reservations.claim(blk.anchor, 'fixture:hold', blk.start - 4, hold === null ? blk.end + 1 : blk.start + hold), [blk, hold]);
    const until = what === 'bed' ? (DAY + 1) * D + 121 : blk.end + 3;
    const out = await ev(p, ([blk, until]) => {
      const g = window.__game, W = window.__w, L = W.life('bram'), t = L.t, V = window.__vclock, rows = [];
      let run = 0, mon = 0, mark = [t.pos.x, t.pos.z];
      L.events.length = 0; L.stuckMax = 0;
      for (let m = blk.start - 4; m < until; m++) {
        if (m % 30 === 0) W.feed();
        for (let i = 0; i < 10; i++) { g.step(0.1); V.advance(100); const moved = Math.hypot(t.pos.x - mark[0], t.pos.z - mark[1]); if (i === 9) { run = W.wants(t) && moved < 0.05 ? run + 1 : 0; mon = Math.max(mon, run); mark = [t.pos.x, t.pos.z]; } }
        while (g.modalOpen()) g.closeModal();
        const s = W.at('bram'); if (m < blk.end + 3) rows.push(`${String(m % 1440)} ${s.kind}/${s.phase}${s.posed ? '*' : ''}`);
      }
      const last = W.at('bram');
      return { rows, last, monitor: mon, stuck: L.stuckMax, events: L.events.filter(e => e.anchor === blk.anchor && (e.start ?? e.minute) >= blk.start - 1 && (e.start ?? e.minute) <= blk.start + 1).map(e => ({ ok: e.ok, why: e.why, kind: e.kind })),
        held: W.holds('bram'), cur: L.block?.anchor };
    }, [blk, until]);
    await p.close(); errors.push(...errs);
    const waited = out.rows.some(r => r.includes('/wait')), sat = out.rows.some(r => r.includes(`${blk.kind}/loop*`));
    const heldStale = out.held.filter(k => k === blk.anchor ? out.cur !== blk.anchor : !k.startsWith('door:') && k !== out.cur);
    let pass;
    if (hold === null) pass = out.events.length === 1 && !out.events[0].ok && out.events[0].why === 'occupied' && !heldStale.length && waited;
    else pass = waited && sat && out.events.length === 1 && out.events[0].ok && out.monitor <= 10 && out.stuck <= 10;
    if (what === 'bed') pass = pass && out.last.kind === 'sleep' && out.last.posed && out.last.phase === 'loop' && out.last.anchor === blk.anchor;
    cases.push({ pass, detail: { what, hold: hold === null ? 'all block' : `${hold} min`, block: `${hm(blk.start)}-${hm(blk.end)} ${blk.kind} ${blk.anchor}`, waited, sat, events: out.events, monitor: out.monitor, stuck: +out.stuck.toFixed(2), heldAfter: out.held, last: what === 'bed' ? [hm(out.last.minute), out.last.kind, out.last.phase, out.last.posed] : undefined, rows: out.rows.slice(0, 14) } });
  }
  return { pass: cases.every(c => c.pass), detail: cases.map(c => ({ pass: c.pass, ...c.detail })), errors };
}



if (require.main === module) (async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await T[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 400), errors: [] }; }
    if (!r.pass || r.errors?.length) bad++;
    console.log(`${r.pass && !r.errors?.length ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail).slice(0, 4000)}${r.errors?.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`);
  }
  await b.close();
  console.log(`${names.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
