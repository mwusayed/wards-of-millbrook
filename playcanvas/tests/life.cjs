// Stage B pilot (P09): Bram's day and his bakery in the running game. Deterministic pages (det.cjs).
// FIXTURE SETUP ONLY uses test hooks: the clock is set (g.s.minutes), the player is placed (teleport) and kept fed so a
// long run cannot collapse him. Bram himself is never placed or edited by a test; he must get everywhere on his own.
// Run: node playcanvas/tests/life.cjs [fixture ...]
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');

const BED = { x: 19.2, z: 7.65 }, STALL = { x: -7, z: 6.4 }, INTERIOR = { minX: 12.15, maxX: 19.85, minZ: 6.15, maxZ: 12.85 };
// FAR: Ashford's square, over 75 m (Manhattan) from both the bakery and the stall, and safe at night (the Vale is not)
const SQUARE = [2, 6], FAR = [255, 10], BY_BED = [18.0, 9.0], BAKERY_FLOOR = [16.6, 9.5];
// samples are taken after each game minute runs, so the sample for the minute starting at 06:00 reads 06:01
const atMinute = (s, m) => s && Math.floor(s.minute) === m;   // the clock really is where the fixture put it (no collapse, no jump)
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inside = s => s.x > INTERIOR.minX && s.x < INTERIOR.maxX && s.z > INTERIOR.minZ && s.z < INTERIOR.maxZ;

// in-page helpers, installed once per page
const helpers = () => {
  const g = window.__game, V = window.__vclock;
  window.__t = {
    bram: () => { const t = g.folk.find(f => f.def.id === 'bram'), L = g.life && g.life.find(l => l.t === t);
      return { x: +t.pos.x.toFixed(3), z: +t.pos.z.toFixed(3), y: +t.root.position.y.toFixed(3), visible: t.root.visible, hidden: !!t.hidden, hipsX: +t.h.j.hips.rotation.x.toFixed(2),
        stuck: +(t.stuckT || 0).toFixed(2), kind: L && L.block ? L.block.kind : null, anchor: L && L.block ? L.block.anchor : null, phase: L ? L.phase : null, minute: g.s.minutes % 1440 }; },
    /** FIXTURE: set the game clock (absolute game minutes), then let one step pass */
    clock: m => { g.s.minutes = m; g.step(0.1); V.advance(100); },
    /** FIXTURE: put the player somewhere and keep him fed and rested */
    place: (x, z) => { g.teleport(x, z); },
    feed: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; n.hygiene = 90; n.comfort = 80; },
    /** run whole game minutes; sample Bram once a minute */
    run: (minutes, sample) => { const out = []; for (let m = 0; m < minutes; m++) { if (m % 30 === 0) window.__t.feed(); for (let i = 0; i < 10; i++) { g.step(0.1); V.advance(100); } if (sample) out.push(window.__t.bram()); } return out; },
    press: code => { g.press(code); g.step(0.1); V.advance(100); g.step(0.1); V.advance(100); return { modal: g.modalOpen(), title: document.querySelector('.modal h2')?.textContent || '', offer: !!document.querySelector('[data-story="offer:bakers"]') }; },
  };
};
async function page(b, seed = 61) { const { p, errs } = await detPage(b, seed); await virtualStart(p); await p.evaluate(helpers); return { p, errs }; }
const ev = (p, fn, arg) => p.evaluate(fn, arg);

const T = {

  // P10: every spot Bram uses is reachable through the game's own navigation, along legs that cross no blocked cell
  async navRoutesBram(b) {
    const { p, errs } = await page(b);
    const out = await ev(p, () => {
      const g = window.__game; if (!g.nav || !g.navLib) return { missing: true };
      const L = g.life.find(l => l.t.def.id === 'bram'), H = L.home, grid = g.nav.grid('town'), door = H.door.approach;
      const goals = Object.entries(H.spots).map(([id, s]) => [id, s.approach || [s.x, s.z]]).concat([['stall', (w => [w.x, w.z])(L.workAt(L.r.work[0].anchor))]]);
      return goals.map(([id, to]) => { const r = g.nav.route({ floor: 'town', x: door[0], z: door[1] }, { floor: 'town', x: to[0], z: to[1] });
        if (!r.ok) return { id, ok: false, reason: r.reason };
        const pts = r.legs[0].points; let bad = 0; for (let i = 2; i < pts.length - 1; i++) if (!g.navLib.clearLine(grid, pts[i - 1], pts[i])) bad++;
        return { id, ok: true, bad, n: pts.length, len: +r.length.toFixed(1) }; });
    });
    await p.close();
    return { pass: Array.isArray(out) && out.every(r => r.ok && r.bad === 0), detail: out, errors: errs };
  },
  async bedAt0200(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(3 * 1440 + 100); }, [BAKERY_FLOOR]);
    await ev(p, () => window.__t.run(20));
    const s = await ev(p, () => window.__t.bram()); await p.close();
    return { pass: s.kind === 'sleep' && dist(s, BED) < 0.15 && Math.abs(s.y - 0.2) < 0.01 && s.hipsX > 1.2 && s.visible, detail: s, errors: errs };
  },
  async stallWindow(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(2 * 1440 + 320); }, [SQUARE]);
    const morning = await ev(p, () => window.__t.run(55, true));            // 05:20 .. 06:15
    const atWork = morning.slice(40);                                        // 06:00 .. 06:14
    await ev(p, () => window.__t.clock(2 * 1440 + 1190));                    // 19:50, then on through the walk home
    const evening = await ev(p, () => window.__t.run(30, true));             // 19:50 .. 20:20
    await p.close();
    const far = atWork.filter(s => dist(s, STALL) >= 1.0), lateWork = evening.slice(0, 9).filter(s => dist(s, STALL) >= 1.0), home = evening[evening.length - 1];
    const stuck = Math.max(...morning.map(s => s.stuck), ...evening.map(s => s.stuck));
    return { pass: atMinute(atWork[0], 361) && atMinute(home, 1220) && !far.length && !lateWork.length && inside(home) && stuck < 3, detail: { at0600: atWork[0], away: far.length + lateWork.length, home, stuck }, errors: errs };
  },
  async talkAsleep(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(3 * 1440 + 1380); window.__t.run(2); }, [BY_BED]);
    const s = await ev(p, () => window.__t.bram()), talk = await ev(p, () => window.__t.press('KeyE'));
    await p.close();
    return { pass: s.kind === 'sleep' && talk.modal && /Bram/.test(talk.title) && talk.offer, detail: { s, talk }, errors: errs };
  },
  async privyHidden(b) {
    const { p, errs } = await page(b);
    const plan = await ev(p, () => window.__game.life[0].plan(2));
    const v = plan.find(x => x.kind === 'privy' && x.start % 1440 >= 1200);
    if (!v) { await p.close(); return { pass: false, detail: 'no evening privy block in the plan', errors: errs }; }
    await ev(p, ([pl, m]) => { window.__t.place(...pl); window.__t.clock(m - 40); }, [[16.0, 10.2], v.start]);
    await ev(p, n => window.__t.run(n), 40);
    // wait (a game minute at a time) until he is inside: the walk in from the street door takes part of the visit
    let during = null;
    for (let i = 0; i < v.end - v.start; i++) { during = await ev(p, () => { window.__t.run(1); return { ...window.__t.bram(), door: window.__game.world.bakery.privyDoor.closed }; }); if (during.kind === 'privy' && during.phase === 'loop') break; }
    await ev(p, () => window.__t.place(19.15, 10.3));
    const talk = await ev(p, () => window.__t.press('KeyE'));
    if (talk.modal) await ev(p, () => window.__game.closeModal());
    await ev(p, n => window.__t.run(n), 4);
    const after = await ev(p, () => ({ ...window.__t.bram(), door: window.__game.world.bakery.privyDoor.closed })); await p.close();
    return { pass: during.kind === 'privy' && during.phase === 'loop' && during.hidden && !during.visible && during.door && !talk.modal && !after.hidden && after.kind !== 'privy' && !after.door,
      detail: { block: v, during, talk, after }, errors: errs };
  },
  async privyOccupied(b) {
    const { p, errs } = await page(b);
    const plan = await ev(p, () => window.__game.life[0].plan(2));
    const v = plan.find(x => x.kind === 'privy' && x.start % 1440 >= 1200);
    await ev(p, ([pl, m]) => { window.__t.place(...pl); window.__t.clock(m - 20); }, [[16.0, 10.2], v.start]);
    // FIXTURE: someone else holds the privy from just before his visit until four minutes before it ends (P11: walking
    // in and shutting the door takes about two seconds, two game minutes)
    await ev(p, ([a, e]) => window.__game.reservations.claim('hh_bakery.privy', 'fixture', a, e), [v.start - 1, v.end - 3]);
    await ev(p, n => window.__t.run(n), 20);                                     // to the start of the visit
    // minute by minute: first he waits at the approach (the privy is held), then, once the claim lapses, he goes in
    const { waiting, inPrivy } = await ev(p, () => { let waiting = null, inPrivy = null;
      for (let k = 0; k < 9 && !inPrivy; k++) { window.__t.run(1); const s = window.__t.bram(); if (!waiting && s.phase === 'wait') waiting = s; if (waiting && s.hidden && s.phase === 'loop') inPrivy = s; }
      return { waiting: waiting || window.__t.bram(), inPrivy: inPrivy || window.__t.bram() }; });
    await p.close();
    const approach = { x: 19.15, z: 10.5 };
    return { pass: waiting.kind === 'privy' && waiting.phase === 'wait' && !waiting.hidden && waiting.visible && dist(waiting, approach) < 0.5 && inPrivy.kind === 'privy' && inPrivy.phase === 'loop' && inPrivy.hidden,
      detail: { block: v, waiting, inPrivy }, errors: errs };
  },
  async fullDay(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(2 * 1440 + 240); }, [SQUARE]);   // 04:00 on day 2
    const samples = [];
    for (let h = 0; h < 24; h++) samples.push(...await ev(p, () => window.__t.run(60, true)));
    const events = await ev(p, () => window.__game.life[0].events.slice()), navFails = await ev(p, () => (window.__game.life[0].navFails || []).slice());
    await p.close();
    const ok = k => events.filter(e => e.kind === k && e.ok), missed = events.filter(e => !e.ok);
    const at0200 = samples.find(s => Math.floor(s.minute) === 120), stuck = Math.max(...samples.map(s => s.stuck));
    const jumps = samples.filter((s, i) => i && ((Math.floor(s.minute) - Math.floor(samples[i - 1].minute) + 1440) % 1440) !== 1).length;
    const meals = ok('meal'), privy = ok('privy'), wash = ok('wash'), moment = ok('moment');
    return { pass: samples.length === 1440 && !jumps && meals.length >= 2 && privy.length >= 2 && wash.length === 1 && moment.length === 1 && !missed.length && !navFails.length && at0200 && at0200.kind === 'sleep' && dist(at0200, BED) < 0.15 && stuck < 3,
      detail: { minutes: samples.length, navFails, jumps, meals: meals.length, privy: privy.length, wash: wash.length, moment: moment.length, missed, at0200, stuck, events: events.length }, errors: errs };
  },
  async farMode(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(2 * 1440 + 320); }, [FAR]);
    const morning = await ev(p, () => window.__t.run(45, true));               // 05:20 .. 06:05
    await ev(p, () => window.__t.clock(2 * 1440 + 1195));
    const evening = await ev(p, () => window.__t.run(25, true));               // 19:55 .. 20:20
    await ev(p, () => window.__t.clock(3 * 1440 + 110));
    const night = await ev(p, () => window.__t.run(10, true));                 // 01:50 .. 02:00
    await p.close();
    const at0600 = morning[40], home = evening[evening.length - 1], at0200 = night[night.length - 1];
    return { pass: atMinute(at0600, 361) && dist(at0600, STALL) < 1.0 && atMinute(home, 1220) && inside(home) && atMinute(at0200, 120) && at0200.kind === 'sleep' && dist(at0200, BED) < 0.15, detail: { at0600, home, at0200 }, errors: errs };
  },
  async reload(b) {
    const { p, errs } = await page(b), cases = [];
    for (const [from, upto] of [[2 * 1440 + 1200, 2 * 1440 + 1230], [2 * 1440 + 1400, 2 * 1440 + 1439]]) {   // mid-supper, then 23:59
      await ev(p, ([pl, m]) => { window.__t.place(...pl); window.__t.clock(m); }, [BAKERY_FLOOR, from]);
      await ev(p, n => window.__t.run(n), upto - from);
      const before = await ev(p, () => { window.__game.save(); return window.__t.bram(); });
      await ev(p, () => sessionStorage.setItem('det-keep', '1'));
      await p.reload(); await p.waitForFunction(() => window.__game && window.__game.sim, null, { timeout: 90000 });
      await virtualStart(p); await p.evaluate(helpers);
      const after = await ev(p, () => { window.__game.load(); window.__t.place(16.6, 9.5); window.__t.run(0); window.__game.step(0.1); window.__vclock.advance(100); return window.__t.bram(); });
      const later = await ev(p, () => window.__t.run(2, true)).then(a => a[a.length - 1]);   // across midnight for the 23:59 case
      cases.push({ before, after, later });
    }
    await ev(p, () => sessionStorage.removeItem('det-keep')); await p.close();
    // a save made during the half-second step into a spot ('enter') loads at the spot itself ('loop'): up to a step away
    // (seen once the game seed moved with P18: Bram was stepping into the privy at 23:59)
    const same = c => c.after.kind === c.before.kind && c.after.anchor === c.before.anchor && dist(c.after, c.before) < (c.before.phase === 'enter' && c.after.phase === 'loop' ? 0.6 : 0.15);
    return { pass: cases.every(same) && cases[1].later.kind === 'sleep', detail: cases, errors: errs };
  },
  async shelterMidMoment(b) {
    const { p, errs } = await page(b);
    // a dry day with a long moment, so he is out on the doorstep for a while before the town shelters
    const { day, m } = await ev(p, () => { const g = window.__game; for (let d = 2; d < 60; d++) { const w = g.GS.today({ ...g.s, minutes: d * 1440 + 600 }).weather; if (w === 'rain' || w === 'storm') continue;
      const m = g.life[0].plan(d).find(x => x.kind === 'moment'); if (m.end - m.start >= 20) return { day: d, m }; } return { day: -1, m: null }; });
    await ev(p, ([pl, t]) => { window.__t.place(...pl); window.__t.clock(t); }, [[8.6, 11.2], m.start - 5]);
    const out = await ev(p, () => window.__t.run(11, true)).then(a => a[a.length - 1]);          // six minutes into the moment
    // FIXTURE: the gate attack begins while he is out on the doorstep (the flag alone starts no fight)
    await ev(p, () => window.__game.S.setFlag(window.__game.s, 'gateStarted', 1));
    const after = await ev(p, () => window.__t.run(8, true)).then(a => a[a.length - 1]);           // still inside the moment's time
    await p.close();
    return { pass: out.anchor === 'hh_bakery.moment.doorstep' && !inside(out) && after.kind === 'moment' && after.anchor === 'hh_bakery.seat.bram' && inside(after), detail: { day, moment: m, out, after }, errors: errs };
  },
  async sameSeed(b) {
    const run = async () => { const { p, errs } = await page(b, 77);
      await ev(p, ([pl]) => { window.__t.place(...pl); window.__t.clock(2 * 1440 + 330); }, [SQUARE]);
      const s = await ev(p, () => window.__t.run(40, true)); await p.close(); return { s, errs }; };
    const a = await run(), c = await run();
    const diff = a.s.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(c.s[i]));
    return { pass: diff === -1 && a.s.length === 40, detail: { firstDifference: diff, last: a.s[a.s.length - 1] }, errors: [...a.errs, ...c.errs] };
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await T[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 400), errors: [] }; }
    if (!r.pass || r.errors?.length) bad++;
    console.log(`${r.pass && !r.errors?.length ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail).slice(0, 1500)}${r.errors?.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`);
  }
  await b.close();
  console.log(`${names.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
