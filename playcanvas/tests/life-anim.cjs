// Stage B (P11): residents' activity sequences, props, covers, concealment, completion counting and interruptions in the
// running game, sampled every simulation tick (30 Hz). Deterministic pages (det.cjs).
// FIXTURE SETUP ONLY uses test hooks: the clock, the player's place and needs, and clearly labelled scenario hooks (a
// walker held in place, a door locked, a policy switched). Residents are never placed by a test.
// Run: node playcanvas/tests/life-anim.cjs [fixture ...]
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');

const SQUARE = [2, 6];
const helpers = () => {
  const g = window.__game, V = window.__vclock;
  const L = id => g.life.find(l => l.r.id === id);
  window.__a = {
    L,
    unpin: () => { for (const d of g.life) d.env.pinned = () => false; },
    clock: m => { g.s.minutes = m; g.step(0.1); V.advance(100); },
    place: (x, z) => g.teleport(x, z),
    feed: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; n.hygiene = 90; n.comfort = 80; },
    /** one sample of a resident: phase, step, root, state the sequence drives */
    snap: id => { const d = L(id), t = d.t, q = d.seq, home = g.world.homes[d.r.household];
      return { m: +g.s.minutes.toFixed(3), phase: d.phase, step: q ? q.steps[q.i]?.name ?? null : null, act: d.act, loop: d.loopClip, kind: d.block?.kind, anchor: d.block?.anchor,
        x: +t.root.position.x.toFixed(3), y: +t.root.position.y.toFixed(3), z: +t.root.position.z.toFixed(3), hidden: !!t.hidden, door: home.privyDoor.closed,
        cover: Object.values(home.covers).some(c => c.visible), robe: t.h.robe ? t.h.robe.visible : null, prop: d.propName, posed: !!t.pose,
        yaw: +t.root.rotation.y.toFixed(4), chat: d.chat ? d.chat.state : null, role: d.chatRole, spot: d.spot ? d.spot.id : null }; },
    /** run n ticks (1/30 s each), sampling one resident every tick */
    ticks: (id, n, until) => { const out = []; for (let k = 0; k < n; k++) { g.step(1 / 30); V.advance(1000 / 30); const s = window.__a.snap(id); out.push(s); if (until && until(s)) break; } return out; },
    /** talk to a resident through the game's own talk action, then close the dialogue (the game pauses while it is open) */
    talk: id => { window.__game.talkTo(id); const open = window.__game.modalOpen(); while (window.__game.modalOpen()) window.__game.closeModal(); return open; },
    /** the first day with a chat for one of `ids` (from the shared town plans) */
    chatDay: (ids, from = 2) => { for (let day = from; day < 80; day++) for (const id of ids) { const blk = L(id).plan(day).find(x => x.anchor.startsWith('chat:')); if (blk) return { day, blk, ids: blk.anchor.slice(5).split('+') }; } return null; },
    /** run n ticks sampling two residents together */
    ticks2: (a, b, n) => { const out = []; for (let k = 0; k < n; k++) { g.step(1 / 30); V.advance(1000 / 30); out.push([window.__a.snap(a), window.__a.snap(b)]); } return out; },
    /** run in 0.1-minute steps until `until` (game minutes) or `stop` says so, sampling residents */
    tenths: (ids, until, stop) => { const out = []; while (g.s.minutes < until) { g.step(0.1); V.advance(100); const s = ids.map(id => window.__a.snap(id)); out.push(s); if (stop && stop(s)) break; } return out; },
    held: () => [...g.reservations.held.entries()].filter(([, v]) => v.until > g.s.minutes).map(([k, v]) => [k, v.who]),
    minutes: n => { for (let m = 0; m < n; m++) { if (m % 30 === 0) window.__a.feed(); for (let i = 0; i < 10; i++) { g.step(0.1); V.advance(100); } } },
  };
};
async function page(b, seed = 61) { const { p, errs } = await detPage(b, seed); await virtualStart(p); await p.evaluate(helpers); await p.evaluate(() => window.__a.unpin()); return { p, errs }; }
const ev = (p, fn, arg) => p.evaluate(fn, arg);
const jumps = (ss, lim = 0.12) => ss.filter((s, i) => i && Math.hypot(s.x - ss[i - 1].x, s.z - ss[i - 1].z) > lim).map(s => [s.m, s.phase, s.step]);
const runs = (ss, key) => { const out = []; for (const s of ss) { const v = s[key]; if (!out.length || out[out.length - 1][0] !== v) out.push([v, 1]); else out[out.length - 1][1]++; } return out; };
const block = (p, id, day, pred) => ev(p, ([id, day, pred]) => window.__a.L(id).plan(day).find(new Function('b', `return ${pred}`)), [id, day, pred]);

const T = {
  // getting into bed (2 s) and out of it, without a jump, the cover over the sleeper only while lying
  async bedSequence(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 2, `b.kind === 'sleep' && b.start > 2 * 1440 + 1000`);
    await ev(p, ([m]) => { window.__a.place(16, 9.5); window.__a.clock(m); }, [blk.start - 1]);
    const into = await ev(p, () => window.__a.ticks('bram', 4000, s => s.phase === 'loop' && s.act === 'bed'));
    const more = await ev(p, () => window.__a.ticks('bram', 30));
    await ev(p, ([m]) => window.__a.clock(m), [blk.end - 1]);
    const out = await ev(p, () => window.__a.ticks('bram', 3000, s => s.phase === 'travel' && s.kind !== 'sleep'));
    await p.close();
    const enter = into.filter(s => s.phase === 'enter'), exit = out.filter(s => s.phase === 'exit');
    const coverEarly = into.filter(s => s.cover && s.phase === 'enter' && s.step !== 'settle').length;
    const end = out[out.length - 1];
    const pass = Math.abs(enter.length / 30 - 2.0) <= 0.1 && Math.abs(exit.length / 30 - 2.0) <= 0.1 && !jumps(into).length && !jumps(out).length
      && !coverEarly && more.every(s => s.cover && s.posed) && exit.length && !exit[exit.length - 1].cover && !end.posed && end.y === 0;
    return { pass, detail: { enterS: enter.length / 30, exitS: exit.length / 30, steps: runs(enter, 'step'), exitSteps: runs(exit, 'step'), coverEarly, jumps: [...jumps(into), ...jumps(out)].slice(0, 5), end }, errors: errs };
  },
  // private acts stay concealed: on every tick the privy door is shut exactly while Bram is hidden
  async privyConcealed(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 2, `b.kind === 'privy' && b.start > 2 * 1440 + 1100`);
    await ev(p, ([m]) => { window.__a.place(16, 9.5); window.__a.clock(m); }, [blk.start - 2]);
    const ss = await ev(p, ([n]) => window.__a.ticks('bram', n), [Math.round((blk.end - blk.start + 4) * 30)]);
    await p.close();
    const bad = ss.filter(s => s.hidden !== s.door), hiddenLoop = ss.filter(s => s.hidden && s.phase === 'loop').length;
    return { pass: !bad.length && hiddenLoop > 30 && !ss[ss.length - 1].door && !jumps(ss).length, detail: { ticks: ss.length, hiddenLoop, bad: bad.slice(0, 3), steps: runs(ss.filter(s => s.step), 'step') }, errors: errs };
  },
  // washing: sleeves rolled for about a second, the wash, hands dried
  async washSequence(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 3, `b.kind === 'wash'`);
    await ev(p, ([m]) => { window.__a.place(16, 9.5); window.__a.clock(m); }, [blk.start - 1]);
    const ss = await ev(p, ([n]) => window.__a.ticks('bram', n), [Math.round((blk.end - blk.start + 3) * 30)]);
    await p.close();
    const r = runs(ss.filter(s => s.step || s.phase === 'loop'), 'step'), sleeves = r.find(x => x[0] === 'sleeves');
    const order = r.map(x => x[0] ?? 'loop').filter((v, i, a) => a.indexOf(v) === i);
    const pass = sleeves && Math.abs(sleeves[1] / 30 - 1.0) <= 0.07 && ['sleeves', 'lean', 'loop', 'dry', 'stepOut'].every(k => order.includes(k)) && order.indexOf('dry') > order.indexOf('loop') && !jumps(ss).length;
    return { pass, detail: { order, sleevesS: sleeves && sleeves[1] / 30, jumps: jumps(ss).slice(0, 4) }, errors: errs };
  },
  // the spoon is in the hand only while eating at the table, and put away after
  async spoonMeal(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 2, `b.kind === 'meal' && b.anchor === 'hh_bakery.seat.bram' && b.start > 2 * 1440 + 900`);
    await ev(p, ([m]) => { window.__a.place(16, 9.5); window.__a.clock(m); }, [blk.start - 1]);
    const ss = await ev(p, ([n]) => window.__a.ticks('bram', n), [Math.round((blk.end - blk.start + 3) * 30)]);
    const spoonVisible = await ev(p, () => { const o = window.__a.L('bram').propObj.spoon; return o ? o.visible : null; });
    await p.close();
    const inLoop = ss.filter(s => s.phase === 'loop' && s.kind === 'meal'), outside = ss.filter(s => !(s.kind === 'meal' && (s.phase === 'loop' || s.phase === 'enter' && s.step === null)) && s.prop === 'spoon' && s.phase !== 'exit');
    return { pass: inLoop.length > 100 && inLoop.every(s => s.prop === 'spoon' && s.loop === 'spoon') && !outside.length && spoonVisible === false && ss[ss.length - 1].prop !== 'spoon',   // the drink that follows at the stool brings out the mug
      detail: { loopTicks: inLoop.length, notSpoon: inLoop.filter(s => s.prop !== 'spoon' || s.loop !== 'spoon').slice(0, 2), outside: outside.slice(0, 3), spoonVisibleAfter: spoonVisible, last: ss[ss.length - 1] }, errors: errs };
  },
  // one completion per block for everyone over a full day
  async noDuplicateEvents(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__a.place(...pl); window.__a.clock(2 * 1440 + 240); }, [SQUARE]);
    for (let h = 0; h < 24; h++) await ev(p, () => window.__a.minutes(60));
    const ev_ = await ev(p, () => Object.fromEntries(window.__game.life.map(d => [d.r.id, d.events.filter(e => e.ok).map(e => `${e.start}:${e.kind}:${e.anchor}`)])));
    await p.close();
    const dup = {}; let total = 0;
    for (const [id, keys] of Object.entries(ev_)) { total += keys.length; const seen = new Set(); for (const k of keys) { if (seen.has(k)) (dup[id] ??= []).push(k); seen.add(k); } }
    return { pass: !Object.keys(dup).length && total > 120 /* about 16 completions a resident a day; walks are not counted */, detail: { okEvents: total, duplicates: dup }, errors: errs };
  },
  // Review Focus 2: a reload half-way into bed, and a reload in the privy, put everything back as the activity leaves it
  async reloadMidSequence(b) {
    const out = {};
    for (const [name, pred, want] of [['bed', `b.kind === 'sleep' && b.start > 2 * 1440 + 1000`, 'swing'], ['privy', `b.kind === 'privy' && b.start > 2 * 1440 + 1100`, null]]) {
      const { p, errs } = await page(b);
      const blk = await block(p, 'bram', 2, pred);
      await ev(p, ([m]) => { window.__a.place(16, 9.5); window.__a.clock(m); }, [blk.start - 1]);
      const at = await ev(p, ([want]) => window.__a.ticks('bram', 6000, s => want ? s.step === want : s.hidden && s.phase === 'loop').pop(), [want]);
      await ev(p, () => { window.__game.save(); sessionStorage.setItem('det-keep', '1'); });
      await p.reload(); await p.waitForFunction(() => window.__game && window.__game.sim, null, { timeout: 90000 });
      await virtualStart(p); await p.evaluate(helpers); await p.evaluate(() => window.__a.unpin());
      const after = await ev(p, () => { window.__game.load(); window.__a.place(16, 9.5); window.__game.step(0.1); window.__vclock.advance(100); return window.__a.ticks('bram', 15); });
      await ev(p, () => sessionStorage.removeItem('det-keep')); await p.close();
      out[name] = { at, after: after[after.length - 1], errs };
    }
    const bed = out.bed.after, privy = out.privy.after;
    const pass = out.bed.at.step === 'swing' && bed.phase === 'loop' && bed.act === 'bed' && bed.cover && !bed.hidden && !bed.door && bed.posed
      && privy.phase === 'loop' && privy.hidden && privy.door && !out.bed.errs.length && !out.privy.errs.length;
    return { pass, detail: { bed: [out.bed.at.step, bed], privy }, errors: [...out.bed.errs, ...out.privy.errs] };
  },
  // Review Focus 3: held back (labelled) so he reaches his breakfast stool as breakfast ends (work at the dough table
  // comes next): the exit begins from the pose on screen, the meal is not counted, nothing jumps
  async lateArrival(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 3, `b.kind === 'meal' && b.anchor === 'hh_bakery.seat.bram' && b.start < 3 * 1440 + 600`);
    await ev(p, ([m]) => { window.__a.place(16, 9.5); window.__a.clock(m); }, [blk.start - 1]);
    // FIXTURE (labelled): Bram is held where he stands until there is just time to reach the stool before the meal ends
    const ss = await ev(p, ([end]) => {
      const g = window.__game, d = window.__a.L('bram'), t = d.t, out = [];
      for (let k = 0; k < 40 * 30; k++) {
        const left = end - g.s.minutes, ap = d.home.spots['hh_bakery.seat.bram'].approach, dist = Math.hypot(t.pos.x - ap[0], t.pos.z - ap[1]);
        if (d.phase === 'travel' && d.block.kind === 'meal' && left > dist / 1.6 + 0.35) t.holdAt = [t.pos.x, t.pos.z]; else if (t.holdAt && d.phase === 'travel') t.holdAt = null;
        g.step(1 / 30); window.__vclock.advance(1000 / 30); out.push(window.__a.snap('bram'));
        if (out.length > 30 && out[out.length - 1].kind !== 'meal' && out[out.length - 1].phase === 'travel') break;
      }
      return out;
    }, [blk.end]);
    const events = await ev(p, ([s]) => window.__a.L('bram').events.filter(e => e.start === s), [blk.start]);
    await p.close();
    const sawEnter = ss.some(s => s.kind === 'meal' && s.phase === 'enter'), loops = ss.filter(s => s.kind === 'meal' && s.phase === 'loop').length;
    return { pass: sawEnter && !loops && !jumps(ss).length && events.filter(e => e.ok).length === 0 && events.some(e => !e.ok) && ss.some(s => s.phase === 'exit' && s.kind !== 'meal'),
      detail: { sawEnter, loopTicks: loops, events, phases: runs(ss, 'phase').slice(-6), jumps: jumps(ss).slice(0, 3) }, errors: errs };
  },
  // after a refused route (labelled locked door), a conversation and a reload, every reservation belongs to a resident's
  // current spot or to a doorway being crossed
  async reservationsAudit(b) {
    const { p, errs } = await page(b);
    await ev(p, ([pl]) => { window.__a.place(...pl); window.__a.clock(2 * 1440 + 1250); }, [SQUARE]);
    await ev(p, () => window.__a.minutes(20));
    // FIXTURE (labelled): the bakery doorway locked for ten minutes, then open again
    await ev(p, () => { window.__game.nav.setDoor('door:hh_bakery', 'locked'); window.__a.minutes(10); window.__game.nav.setDoor('door:hh_bakery', 'open'); window.__a.minutes(5); });
    const audit = () => { const g = window.__game, held = [...g.reservations.held.entries()], bad = [];
      for (const [k, v] of held) { if (v.until <= g.s.minutes) continue; const d = g.life.find(l => l.r.id === v.who);
        const chat = k.startsWith('chatting:') && v.who.startsWith('chat:') && v.who.slice(5).split('+').includes(k.slice(9)) && v.who.slice(5).split('+').every(id => { const q = g.life.find(l => l.r.id === id); return q && q.block && q.block.anchor === v.who && q.chat; });
        const ok = d && (d.spot && (d.spot.id === k) || k.startsWith('door:') && d.phase === 'travel') || chat; if (!ok) bad.push([k, v.who, d && d.spot && d.spot.id, d && d.phase]); }
      return { held: held.filter(([, v]) => v.until > g.s.minutes).length, bad }; };
    // and an interruption: the player talks to Bram (he keeps his spot while he answers)
    await ev(p, () => { window.__a.talk('bram'); window.__a.ticks('bram', 60); });
    const during = await ev(p, audit);
    await ev(p, () => window.__a.minutes(2));
    const before = await ev(p, audit);
    await ev(p, () => { window.__game.save(); sessionStorage.setItem('det-keep', '1'); });
    await p.reload(); await p.waitForFunction(() => window.__game && window.__game.sim, null, { timeout: 90000 });
    await virtualStart(p); await p.evaluate(helpers); await p.evaluate(() => window.__a.unpin());
    await ev(p, () => { window.__game.load(); window.__a.place(2, 6); window.__a.minutes(3); });
    const after = await ev(p, audit);
    await ev(p, () => sessionStorage.removeItem('det-keep')); await p.close();
    return { pass: !during.bad.length && !before.bad.length && !after.bad.length && before.held > 0, detail: { during, before, after }, errors: errs };
  },
  // walking residents stop, face you, and walk on afterwards
  async talkWalking(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 3, `b.kind === 'walk' && b.anchor === 'market.stall.bram'`);
    await ev(p, ([m]) => { window.__a.place(4, 8); window.__a.clock(m); window.__a.minutes(4); }, [blk.start]);
    const before = await ev(p, () => window.__a.snap('bram'));
    const opened = await ev(p, () => window.__a.talk('bram'));
    const during = await ev(p, () => window.__a.ticks('bram', 9 * 30));
    const after = await ev(p, () => { window.__a.minutes(25); return window.__a.snap('bram'); });
    const stall = await ev(p, () => window.__a.L('bram').workAt('market.stall.bram'));
    await p.close();
    const still = during.slice(9, 5 * 30), moved = Math.max(...still.map((x, i) => i ? Math.hypot(x.x - still[i - 1].x, x.z - still[i - 1].z) : 0));
    return { pass: opened && before.phase === 'travel' && moved < 0.01 && Math.hypot(after.x - stall.x, after.z - stall.z) < 1.2 && !jumps(during).length,
      detail: { before: [before.phase, before.x, before.z], moved, after: [after.kind, after.x, after.z] }, errors: errs };
  },
  // asleep: sits up on the edge of the bed to talk, then lies down again; still one sleep, nothing new counted
  async talkAsleep(b) {
    const { p, errs } = await page(b);
    await ev(p, () => { window.__a.place(17.6, 7.5); window.__a.clock(3 * 1440 + 120); window.__a.minutes(1); });
    const n0 = await ev(p, () => window.__a.L('bram').events.length);
    await ev(p, () => window.__a.talk('bram'));
    const ss = await ev(p, () => window.__a.ticks('bram', 12 * 30));
    const n1 = await ev(p, () => window.__a.L('bram').events.length);
    await p.close();
    const sat = ss.filter(x => x.step === 'talk' && Math.abs(x.y - 0.15) < 0.02).length, end = ss[ss.length - 1];
    return { pass: sat > 60 && end.phase === 'loop' && end.act === 'bed' && end.cover && n1 === n0 && !jumps(ss).length,
      detail: { steps: runs(ss, 'step'), satTicks: sat, end, newEvents: n1 - n0 }, errors: errs };
  },
  async talkSeated(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 2, `b.kind === 'meal' && b.anchor === 'hh_bakery.seat.bram' && b.start > 2 * 1440 + 900`);
    await ev(p, ([m]) => { window.__a.place(16, 10); window.__a.clock(m + 5); window.__a.minutes(1); }, [blk.start]);
    await ev(p, () => window.__a.talk('bram'));
    const ss = await ev(p, () => window.__a.ticks('bram', 8 * 30));
    await p.close();
    const talking = ss.filter(x => x.step === 'talk');
    return { pass: talking.length > 60 && ss.every(x => x.posed && Math.hypot(x.x - 16.8, x.z - 11.25) < 0.01 && x.y === 0) && ss[ss.length - 1].phase === 'loop' && ss[ss.length - 1].prop === 'spoon' && talking.every(x => x.prop === null),
      detail: { steps: runs(ss, 'step'), last: ss[ss.length - 1] }, errors: errs };
  },
  // Review Focus 1: talked to while getting into bed: the entry finishes first, then he sits up to talk
  async talkDuringBedIn(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 2, `b.kind === 'sleep' && b.start > 2 * 1440 + 1000`);
    await ev(p, ([m]) => { window.__a.place(16, 9.5); window.__a.clock(m - 1); }, [blk.start]);
    await ev(p, () => window.__a.ticks('bram', 4000, s => s.step === 'sitDown'));
    await ev(p, () => window.__a.talk('bram'));
    const ss = await ev(p, () => window.__a.ticks('bram', 14 * 30));
    await p.close();
    const order = runs(ss, 'step').map(x => x[0]), firstTalk = order.indexOf('talk');
    return { pass: firstTalk > order.indexOf('swing') && order.indexOf('swing') >= 0 && order.indexOf('sitUp') < firstTalk && !jumps(ss).length && ss[ss.length - 1].phase === 'loop',
      detail: { order }, errors: errs };
  },
  // Review Focus 5: talked to twice in quick succession: one conversation, timers not stacked, nothing counted twice
  async talkTwice(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 2, `b.kind === 'meal' && b.anchor === 'hh_bakery.seat.bram' && b.start > 2 * 1440 + 900`);
    await ev(p, ([m]) => { window.__a.place(16, 10); window.__a.clock(m + 5); window.__a.minutes(1); }, [blk.start]);
    const n0 = await ev(p, () => window.__a.L('bram').events.length);
    await ev(p, () => window.__a.talk('bram'));
    const a = await ev(p, () => window.__a.ticks('bram', 30));
    await ev(p, () => window.__a.talk('bram'));
    const c = await ev(p, () => window.__a.ticks('bram', 10 * 30));
    const n1 = await ev(p, () => window.__a.L('bram').events.length);
    await p.close();
    const talkS = [...a, ...c].filter(x => x.step === 'talk').length / 30;
    return { pass: talkS > 6 && talkS < 7.6 && n1 === n0 && c[c.length - 1].phase === 'loop', detail: { talkS, newEvents: n1 - n0, last: c[c.length - 1].step }, errors: errs };
  },
  // the sleepy-trade policy: off (labelled), a sleeper is not offered for talk; an awake resident still is
  async sleepyTradeOff(b) {
    const { p, errs } = await page(b);
    // FIXTURE (labelled policy switch): sleepy trading off, as the owner may choose (D17)
    await ev(p, () => { window.__game.lifePolicy.sleepyTrade = false; window.__a.place(18.1, 7.6); window.__a.clock(3 * 1440 + 120); window.__a.minutes(1); });
    const asleep = await ev(p, () => window.__game.prompt());
    await ev(p, () => { window.__game.lifePolicy.sleepyTrade = true; window.__game.step(0.1); });
    const allowed = await ev(p, () => window.__game.prompt());
    await ev(p, () => { window.__game.lifePolicy.sleepyTrade = false; window.__a.clock(3 * 1440 + 720); window.__a.minutes(2); const w = window.__a.L('bram').workAt('market.stall.bram'); window.__a.place(w.x + 1, w.z + 0.5); window.__game.step(0.1); });
    const awake = await ev(p, () => window.__game.prompt());
    await p.close();
    return { pass: !/Bram/.test(asleep || '') && /Bram/.test(allowed || '') && /Bram/.test(awake || ''), detail: { asleep, allowed, awake }, errors: errs };
  },
  // ---- P11 Task 5: bench naps and neighbour chats ----
  // a napper sits down on the town bench, nods, wakes and stands; the root stays over the seat at a fixed height
  async benchNap(b) {
    const { p, errs } = await page(b);
    const c = await ev(p, () => { for (let day = 2; day < 80; day++) for (const id of ['petch', 'yara']) { const blk = window.__a.L(id).plan(day).find(x => x.kind === 'moment' && x.anchor.startsWith('public.')); if (blk) return { day, id, blk }; } return null; });
    if (!c) { await p.close(); return { pass: false, detail: 'no bench day', errors: errs }; }
    await ev(p, ([pl, m]) => { window.__a.place(...pl); window.__a.clock(m); }, [SQUARE, c.blk.start - 1]);
    const into = await ev(p, ([id]) => window.__a.ticks(id, 900 * 30, s => s.phase === 'loop' && s.act === 'nap'), [c.id]);
    const loop = await ev(p, ([id]) => window.__a.ticks(id, 15 * 30), [c.id]);
    const heldIn = await ev(p, () => window.__a.held());
    await ev(p, ([m]) => { while (window.__game.s.minutes < m) { window.__game.step(0.1); window.__vclock.advance(100); } }, [c.blk.end - 0.5]);
    const out = await ev(p, ([id]) => window.__a.ticks(id, 120 * 30, s => s.phase === 'travel' && s.kind !== 'moment'), [c.id]);
    const heldOut = await ev(p, () => window.__a.held());
    await p.close();
    const enter = runs(into.filter(s => s.phase === 'enter'), 'step').map(x => x[0]), exit = runs(out.filter(s => s.phase === 'exit'), 'step').map(x => x[0]);
    const seat = { minX: 2, maxX: 4, minZ: -8.25, maxZ: -7.75 }, over = s => s.x > seat.minX && s.x < seat.maxX && s.z > seat.minZ && s.z < seat.maxZ;
    const sitting = [...loop, ...out.filter(s => s.phase === 'loop')];
    const all = [...into, ...loop, ...out];
    const pass = enter.join() === 'turn,sitDown' && exit.join() === 'wake,stand' && loop.every(s => s.loop === 'nap' && s.act === 'nap' && s.posed) && sitting.every(over)
      && all.every(s => s.y === 0) && !jumps(all).length && heldIn.some(([k, w]) => k === c.blk.anchor && w === c.id) && !heldOut.some(([k]) => k === c.blk.anchor);
    return { pass, detail: { who: c.id, day: c.day, anchor: c.blk.anchor, enter, exit, loopTicks: loop.length, notOver: sitting.filter(s => !over(s)).slice(0, 2), ys: [...new Set(all.map(s => s.y))].slice(0, 4), jumps: jumps(all).slice(0, 4), heldIn, heldOut }, errors: errs };
  },
  // a seeded day with a pair: both come out, face each other, take turns talking and listening, wave and go home
  async neighbourChat(b) {
    const { p, errs } = await page(b);
    const c = await ev(p, () => window.__a.chatDay(['petch', 'cael']));
    if (!c) { await p.close(); return { pass: false, detail: 'no chat day', errors: errs }; }
    const [A, Bn] = c.ids;
    await ev(p, ([pl, m]) => { window.__a.place(...pl); window.__a.clock(m); }, [SQUARE, c.blk.start - 1]);
    const meet = await ev(p, ([a, b, u]) => window.__a.tenths([a, b], u, s => s.every(x => x.chat === 'on')), [A, Bn, c.blk.end - 2]);
    const met = meet[meet.length - 1].every(x => x.chat === 'on');
    const talk = await ev(p, ([a, b]) => window.__a.ticks2(a, b, 8 * 30), [A, Bn]);   // one 8 s chat cycle (8 game minutes)
    const during = await ev(p, () => window.__a.held());
    await ev(p, ([m]) => { while (window.__game.s.minutes < m) { window.__game.step(0.1); window.__vclock.advance(100); } }, [c.blk.end - 0.5]);
    const end = await ev(p, ([a, b]) => window.__a.ticks2(a, b, 3 * 30), [A, Bn]);
    await ev(p, () => window.__a.minutes(3));
    const after = await ev(p, () => window.__a.held());
    const evs = await ev(p, ([a, b, an]) => [a, b].map(id => window.__a.L(id).events.filter(e => e.anchor === an && e.ok).length), [A, Bn, c.blk.anchor]);
    const next = await ev(p, ([a, b]) => [a, b].map(id => { const d = window.__a.L(id); return [d.block.kind, d.block.anchor, d.phase]; }), [A, Bn]);
    await p.close();
    const facing = talk.map(([a, b]) => { const f = s => [-Math.sin(s.yaw), -Math.cos(s.yaw)], d = (s, o) => { const v = [o.x - s.x, o.z - s.z], L = Math.hypot(...v), q = f(s); return Math.acos(Math.max(-1, Math.min(1, (q[0] * v[0] + q[1] * v[1]) / L))) * 180 / Math.PI; }; return Math.max(d(a, b), d(b, a)); });
    const apart = talk.map(([a, b]) => Math.hypot(a.x - b.x, a.z - b.z));
    const opposite = talk.filter(([a, b]) => a.role && b.role && a.role !== b.role).length / talk.length;
    const roles = [0, 1].map(i => [...new Set(talk.map(x => x[i].role))].sort().join());
    const waved = [0, 1].map(i => end.some(x => x[i].step === 'wave'));
    const home = next.every(([k, an], i) => k !== 'moment' && an.startsWith(i ? 'hh_' : 'hh_'));
    const chatKeys = after.filter(([k]) => /^chat/.test(k));
    const pass = met && talk.every(x => x[0].chat === 'on' && x[1].chat === 'on') && Math.max(...facing) < 15 && apart.every(d => Math.abs(d - 1.2) < 0.05)
      && opposite > 0.8 && roles.every(r => r === 'listen,talk') && waved.every(Boolean) && home && !chatKeys.length && evs.every(n => n === 1)
      && during.filter(([k, w]) => k.startsWith(c.blk.anchor) || w === c.blk.anchor).length === 4 && !jumps(talk.map(x => x[0])).length && !jumps(talk.map(x => x[1])).length;
    return { pass, detail: { day: c.day, anchor: c.blk.anchor, met, meetAt: meet.length / 10, facingMax: +Math.max(...facing).toFixed(2), apart: [Math.min(...apart), Math.max(...apart)].map(v => +v.toFixed(3)), opposite: +opposite.toFixed(2), roles, waved, next, during, chatKeysAfter: chatKeys, completions: evs }, errors: errs };
  },
  // Review Focus 4: the partner never comes (FIXTURE, labelled: pinned by a quest stage); the other waits at most five
  // minutes, then has their own doorstep moment, and nothing is held after
  async chatPartnerAbsent(b) {
    // each partner in turn is the one who never comes: the near one waits at the place, the far one gives up on the way
    const one = async w => {
      const { p, errs } = await page(b);
      const c = await ev(p, () => window.__a.chatDay(['petch', 'cael']));
      if (!c) { await p.close(); return { pass: false, detail: 'no chat day', errors: errs }; }
      const A = c.ids[w], Bn = c.ids[1 - w];
      await ev(p, ([b]) => { window.__a.L(b).env.pinned = () => true; }, [Bn]);   // FIXTURE (labelled): the partner is pinned
      await ev(p, ([pl, m]) => { window.__a.place(...pl); window.__a.clock(m); }, [SQUARE, c.blk.start - 1]);
      const doorstep = await ev(p, ([a]) => { const d = window.__a.L(a), s = d.home.spots[d.r.moments.dry]; return { id: d.r.moments.dry, x: s.x, z: s.z }; }, [A]);
      const ss = await ev(p, ([a, u, door]) => window.__a.tenths([a], u, s => s[0].spot === door && s[0].phase === 'loop'), [A, c.blk.end, doorstep.id]);
      const held = await ev(p, () => window.__a.held());
      const evs = await ev(p, ([a, an]) => window.__a.L(a).events.filter(e => e.anchor === an), [A, c.blk.anchor]);
      await p.close();
      const s = ss.map(x => x[0]), began = s.findIndex(x => x.chat !== null), off = began < 0 ? null : s.find((x, i) => i > began && x.chat === null);
      const gaveUp = off ? +(off.m - c.blk.start).toFixed(1) : null, last = s[s.length - 1], waitedThere = s.filter(x => x.chat === 'wait').length / 10;
      const atDoor = Math.hypot(last.x - doorstep.x, last.z - doorstep.z) < 0.6 && last.spot === doorstep.id && last.phase === 'loop' && last.m < c.blk.end;
      const ok = evs.filter(e => e.ok);
      const pass = gaveUp !== null && gaveUp <= 5.1 && gaveUp >= 4.9 && !s.some(x => x.chat === 'on') && atDoor && !held.some(([k]) => /^chat/.test(k))
        && ok.length === 1 && evs.length === 1 && Math.hypot(ok[0].x - doorstep.x, ok[0].z - doorstep.z) < 0.6;
      return { pass, detail: { day: c.day, anchor: c.blk.anchor, waiter: A, gaveUp, waitedThere, atDoor, last: [last.phase, last.spot, last.x, last.z], held, events: evs }, errors: errs };
    };
    const r = [await one(0), await one(1)];
    return { pass: r.every(x => x.pass) && r.some(x => x.detail.waitedThere > 1), detail: r.map(x => x.detail), errors: r.flatMap(x => x.errors) };
  },
  // talking to one of them ends the chat for both: everything released, each goes to their own doorstep
  async chatInterrupted(b) {
    const { p, errs } = await page(b);
    const c = await ev(p, () => window.__a.chatDay(['petch', 'cael']));
    if (!c) { await p.close(); return { pass: false, detail: 'no chat day', errors: errs }; }
    const [A, Bn] = c.ids;
    await ev(p, ([pl, m]) => { window.__a.place(...pl); window.__a.clock(m); }, [SQUARE, c.blk.start - 1]);
    const meet = await ev(p, ([a, b, u]) => window.__a.tenths([a, b], u, s => s.every(x => x.chat === 'on')), [A, Bn, c.blk.end - 4]);
    const met = meet[meet.length - 1].every(x => x.chat === 'on');
    await ev(p, ([a]) => { const d = window.__a.L(a); window.__a.place(d.t.pos.x + 1.5, d.t.pos.z + 1.5); window.__game.step(0.1); }, [A]);
    const opened = await ev(p, ([a]) => window.__a.talk(a), [A]);
    const right = await ev(p, ([a, b]) => window.__a.ticks2(a, b, 3), [A, Bn]);
    const heldNow = await ev(p, () => window.__a.held());
    await ev(p, () => window.__a.minutes(4));
    const later = await ev(p, ([a, b]) => [window.__a.snap(a), window.__a.snap(b)], [A, Bn]);
    const heldLater = await ev(p, () => window.__a.held());
    const steps = await ev(p, ([a, b]) => [a, b].map(id => { const d = window.__a.L(id); return { door: d.r.moments.dry, evs: d.events.filter(e => e.anchor === d.block.anchor && e.ok).length }; }), [A, Bn]);
    await p.close();
    const [ra, rb] = right[right.length - 1];
    const pass = met && opened && ra.chat === null && rb.chat === null && !heldNow.some(([k]) => /^chat/.test(k))
      && later[0].spot === steps[0].door && later[1].spot === steps[1].door && !heldLater.some(([k]) => /^chat/.test(k)) && steps.every(x => x.evs === 1);
    return { pass, detail: { day: c.day, anchor: c.blk.anchor, met, opened, right: [ra.chat, rb.chat, ra.spot, rb.spot], heldNow, later: later.map(x => [x.phase, x.spot]), steps }, errors: errs };
  },
  // ---- P11 Task 6: quiet, bounded cues ----
  // beside a sleeper for 60 s: 12-18 snores; from 5 m away none; no cue id ever twice; nothing heard beyond its radius
  async cueRate(b) {
    const { p, errs } = await page(b);
    const blk = await block(p, 'bram', 2, `b.kind === 'sleep' && b.start > 2 * 1440 + 1000`);
    const bed = await ev(p, () => { const d = window.__a.L('bram'), s = d.home.spots[d.r.anchors.bed]; return { x: s.x, z: s.z, ap: s.approach }; });
    await ev(p, ([m, ap]) => { window.__a.clock(m); window.__a.place(...ap); window.__game.step(0.1); window.__game.cues.length = 0; }, [blk.start + 120, bed.ap]);
    const near = await ev(p, () => { const t0 = window.__game.cues.length; window.__a.ticks('bram', 60 * 30); return window.__game.cues.slice(t0); });
    const where = await ev(p, ([x, z]) => { window.__a.place(x - 5, z); window.__game.step(0.1); const q = window.__game.player.pos; return { x: q.x, z: q.z }; }, [bed.x, bed.z]);
    const far = await ev(p, () => { const t0 = window.__game.cues.length; window.__a.ticks('bram', 30 * 30); return window.__game.cues.slice(t0); });
    // and the other cues over a morning at home, heard from the middle of the room: out of bed (creak), the privy
    // (latch), the basin (splash), breakfast on the stool (creak, the spoon's clinks)
    const morning = await ev(p, () => { const d = window.__a.L('bram'), n = d.plan(2); return { wake: n[n.length - 1].end, meal: d.plan(3).find(b => b.kind === 'meal') }; });
    await ev(p, ([m]) => { window.__a.clock(m); window.__a.place(16, 9.5); }, [morning.wake - 1]);
    await ev(p, ([n]) => window.__a.minutes(n), [morning.meal.end - morning.wake + 2]);
    const all = await ev(p, () => window.__game.cues.slice());
    await p.close();
    const snores = near.filter(c => c.kind === 'snore'), farD = Math.hypot(where.x - bed.x, where.z - bed.z);
    const ids = all.map(c => c.id), dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    const kinds = [...new Set(all.map(c => c.kind))].sort(), beyond = all.filter(c => c.d > (c.kind === 'snore' ? 4 : 6) || c.vol <= 0 || c.vol > 1);
    const perSecond = Math.max(0, ...all.map(c => all.filter(o => o.t >= c.t && o.t < c.t + 1).length));
    const pass = snores.length >= 12 && snores.length <= 18 && farD >= 4.9 && !far.some(c => c.kind === 'snore') && !dup.length && !beyond.length && perSecond <= 4
      && ['clink', 'creak', 'latch', 'snore', 'splash'].every(k => kinds.includes(k));
    return { pass, detail: { snores: snores.length, period: snores.length > 1 ? +((snores[snores.length - 1].t - snores[0].t) / (snores.length - 1)).toFixed(2) : null, farD: +farD.toFixed(2), far: far.length, cues: all.length, kinds, dup: dup.slice(0, 3), beyond: beyond.slice(0, 3), perSecond }, errors: errs };
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await T[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 400), errors: [] }; }
    if (!r.pass || r.errors?.length) bad++;
    console.log(`${r.pass && !r.errors?.length ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail).slice(0, 2500)}${r.errors?.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`);
  }
  await b.close();
  console.log(`${names.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
