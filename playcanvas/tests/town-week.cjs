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
const D = 1440, DAY = 3;
const hm = m => `${String(Math.floor((m % D) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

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
        pinned: L.env.pinned(), kind: L.block?.kind ?? null, anchor: L.block?.anchor ?? null, phase: L.phase, hidden: !!t.hidden }; },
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
};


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
