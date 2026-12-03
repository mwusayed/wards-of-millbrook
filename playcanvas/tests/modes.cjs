// Mode control fixtures (P04): the bracket keys, the banner and toast, requested versus active modes, 50 seeded
// random switches, the placeholder modes, and the memory migration. Deterministic (det.cjs); keys are pressed with
// Playwright's keyboard, so they arrive as real (trusted) key events. Scenario set-up through hooks is labelled.
//   node playcanvas/tests/modes.cjs [name ...]        (BUNDLE=… to test a build other than playcanvas/dist)
const { launch } = require('./browser.cjs');
const { detPage, virtualStart, drive } = require('./det.cjs');
const SAVE_KEY = 'wards-of-millbrook-save-v1', MEM_KEY = 'wards-autoplay-memory';

const state = p => p.evaluate(() => { const A = window.__autoplay, b = document.querySelector('#autoplay-banner'), t = document.querySelector('#autoplay-toast');
  return { on: A.on, mode: A.mode, requested: A.requested, banner: b && b.style.display !== 'none' ? b.textContent : null, toast: t && t.style.display !== 'none' ? t.textContent : null }; });
const ticks = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) window.__one(); }, n);
// the game's own view of held keys on the next step (null while a menu pauses the game)
const gameKeys = p => p.evaluate(() => { const g = window.__game; if (g.modalOpen()) return null; g.sim.record(true); window.__one(); const r = g.sim.takeRecording(); return r && r[0] ? r[0].k : []; });
let rngState = 0x2545F491;
const rnd = () => { rngState = (rngState + 0x6D2B79F5) >>> 0; let t = rngState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const T = {
  // title screen: both keys do nothing. In play with the bot off, "[" shows the mode for two seconds, does not start
  // the bot and does not change the mode. "]" starts; "[" and Shift+[ step through the cycle; a toast says so.
  async keysAndBanner(b) {
    const { p, errs } = await detPage(b, 21); const out = {};
    await p.evaluate(() => { const V = window.__vclock; window.__game.sim.setExternalClock(true); V.base = V.RT.now(); V.on = true; });
    await p.keyboard.press('BracketRight'); await p.keyboard.press('BracketLeft');
    out.title = await state(p);
    await p.evaluate(() => { const g = window.__game; g.start('standard'); for (let i = 0; i < 15; i++) { g.step(0.1); window.__vclock.advance(100); } });
    await p.keyboard.press('BracketLeft'); out.preview = await state(p);
    await ticks(p, 21); out.afterPreview = await state(p);
    await p.keyboard.press('BracketRight'); await ticks(p, 2); out.started = await state(p);
    await p.keyboard.press('BracketLeft'); out.requested = await state(p);
    await ticks(p, 2); out.active = await state(p);
    await p.keyboard.press('Shift+BracketLeft'); await ticks(p, 2); out.back = await state(p);
    await p.keyboard.press('Shift+BracketLeft'); await ticks(p, 2); out.wrap = await state(p);
    await ticks(p, 25); out.toastGone = await state(p);
    await p.keyboard.press('BracketRight'); out.stopped = await state(p); out.keys = await gameKeys(p);
    await p.close();
    const ok = !out.title.on && !out.title.banner && out.title.mode === 'story'
      && !out.preview.on && /AUTO PLAY · STORY \(off\)/.test(out.preview.banner ?? '') && out.preview.mode === 'story'
      && !out.afterPreview.banner && !out.afterPreview.on
      && out.started.on && out.started.mode === 'story' && /AUTO PLAY · STORY/.test(out.started.banner ?? '')
      && out.requested.requested === 'side' && /Mode: Side Stories/.test(out.requested.toast ?? '')
      && out.active.mode === 'side' && !out.active.requested && /AUTO PLAY · SIDE STORIES/.test(out.active.banner ?? '')
      && out.back.mode === 'story' && out.wrap.mode === 'explore' && !out.toastGone.toast
      && !out.stopped.on && Array.isArray(out.keys) && !out.keys.length;
    return { pass: ok, detail: out, errors: errs };
  },
  // typing in a field, a held (repeating) key, a bracket bound to a game action, and the Settings "press a key"
  // prompt: none of them move the mode or toggle the bot
  async typingRepeatAndBindings(b) {
    const { p, errs } = await detPage(b, 22); await virtualStart(p); const out = {};
    await p.keyboard.press('BracketRight'); await ticks(p, 2);
    await p.evaluate(() => { const i = document.createElement('input'); i.id = 'test-typing'; i.type = 'text'; i.style.cssText = 'position:fixed;top:0;left:0;z-index:99'; document.body.appendChild(i); i.focus(); });
    await p.keyboard.press('BracketLeft'); await p.keyboard.press('BracketRight'); await ticks(p, 2);
    out.typing = await state(p); out.typed = await p.evaluate(() => document.querySelector('#test-typing').value);
    await p.evaluate(() => { const i = document.querySelector('#test-typing'); i.blur(); i.remove(); });
    await p.keyboard.down('BracketLeft'); await p.keyboard.down('BracketLeft'); await p.keyboard.down('BracketLeft'); await p.keyboard.up('BracketLeft'); await ticks(p, 2);
    out.held = await state(p);
    // fixture: the player binds "[" to the journal (labelled set-up through Settings data)
    const prior = await p.evaluate(() => { const c = window.__game.cfg(); const was = c.bindings.journal; c.bindings.journal = 'BracketLeft'; return was; });
    await p.keyboard.press('BracketLeft'); out.gameTookIt = await p.evaluate(() => window.__game.modalOpen());   // the game opened its journal (before the bot's next tick closes it)
    await ticks(p, 2); out.bound = await state(p);
    await p.evaluate(was => { const g = window.__game; g.cfg().bindings.journal = was; if (g.modalOpen()) g.closeModal(); }, prior);
    await ticks(p, 2);
    // the Settings key prompt takes the next key itself
    await p.keyboard.press('BracketRight'); await ticks(p, 1);               // bot off first, so a stray toggle would show
    await p.evaluate(() => { window.__game.openSettings(); });
    const priorMap = await p.evaluate(() => window.__game.cfg().bindings.map);
    const prompt = await p.evaluate(() => { const bt = document.querySelector('[data-bind="map"]'); bt?.click(); return document.querySelector('[data-bind="map"]')?.textContent; });
    await p.keyboard.press('BracketRight');
    out.prompt = { label: prompt, after: await state(p), mapKey: await p.evaluate(() => window.__game.cfg().bindings.map) };
    await p.evaluate(was => { const g = window.__game; g.cfg().bindings.map = was; while (g.modalOpen()) g.closeModal(); }, priorMap);
    await p.close();
    const ok = out.typing.on && out.typing.mode === 'story' && !out.typing.requested && out.typed === '[]'
      && out.held.mode === 'side'
      && out.bound.mode === 'side' && !out.bound.requested && out.gameTookIt && /bound to journal/.test(out.bound.toast ?? '')
      && /Press a key/.test(out.prompt.label ?? '') && !out.prompt.after.on && out.prompt.mapKey === 'BracketRight';
    return { pass: ok, detail: out, errors: errs };
  },
  // fifty seeded random switches (some pressed twice in a row) during a Story run: no crash, no key left held, no
  // menu left open, every switch active within 3 s unless it waited for an atomic action (reported), the last one wins
  async fiftySwitches(b) {
    const { p, errs } = await detPage(b, 23); await virtualStart(p);
    await p.evaluate(() => { const s = window.__game.s; s.crowns = 140; });   // fixture: enough coin that shops and the ledger come up
    await p.keyboard.press('BracketRight');
    const presses = [], stuck = [], modal = { longest: 0, cur: 0, at: null };
    for (let i = 0; i < 50; i++) {
      const gap = 5 + Math.floor(rnd() * 120);
      const r = await p.evaluate(n => { const g = window.__game, A = window.__autoplay; let open = 0, longest = 0, where = null;
        for (let k = 0; k < n - 1; k++) { window.__one(); if (g.modalOpen() && A.on) { open++; if (open > longest) { longest = open; where = document.querySelector('.modal-wrap:last-child h2')?.textContent ?? '?'; } } else open = 0; }
        // one more step, recorded: every key the game sees down must be one the bot holds or has just tapped
        g.sim.record(true); window.__one(); const rec = g.sim.takeRecording(), d = A.diag, own = new Set([...d.held, ...d.taps.map(t => t.code)]);
        const foreign = rec && rec[0] ? rec[0].k.filter(k => !own.has(k)) : [];
        return { longest, where, on: A.on, foreign }; }, gap);
      if (r.longest > modal.longest) { modal.longest = r.longest; modal.at = r.where; }
      if (r.foreign.length) stuck.push({ press: i, keys: r.foreign });
      const shift = rnd() < 0.3, twice = rnd() < 0.15;
      await p.keyboard.press(shift ? 'Shift+BracketLeft' : 'BracketLeft'); if (twice) await p.keyboard.press(shift ? 'Shift+BracketLeft' : 'BracketLeft');
      presses.push((shift ? '-' : '+') + (twice ? '2' : '1'));
    }
    await ticks(p, 60);
    const end = await p.evaluate(() => { const A = window.__autoplay, d = A.diag; return { on: A.on, mode: A.mode, requested: A.requested, switches: window.__autoplayAllSwitches ?? null, last: d.switches, held: d.held, gameover: window.__game.s.gameover }; });
    // the expected final mode from the presses: +1/-1 steps (twice = two steps), from Story
    const order = ['story', 'side', 'fortune', 'selfcare', 'explore']; let k = 0; for (const x of presses) k += (x[0] === '+' ? 1 : -1) * Number(x[1]);
    const expect = order[((k % 5) + 5) % 5];
    const all = await p.evaluate(() => window.__autoplay.switches);
    await p.keyboard.press('BracketRight'); const keys = await gameKeys(p);
    await p.close();
    // within 3 s, unless it waited for an atomic action (listed); and even those within 6 s
    const slow = all.filter(x => x.waited > 3 && !x.after), atomic = all.filter(x => x.after), maxWait = Math.max(0, ...all.map(x => x.waited));
    const byCause = {}; for (const x of all) { const c = x.after || 'nothing'; byCause[c] = Math.max(byCause[c] ?? 0, x.waited); }
    return { pass: !errs.length && end.on && end.mode === expect && !end.requested && Array.isArray(keys) && !keys.length && !stuck.length && !slow.length && maxWait <= 6 && modal.longest * 0.1 <= 12,
      detail: { presses: presses.join(' '), expect, end: { mode: end.mode, on: end.on, gameover: end.gameover }, switches: all.length, maxWaitSeconds: maxWait, longestWaitByCause: byCause, waitedForAtomic: atomic.length, slow, stuck, longestMenuSeconds: +(modal.longest * 0.1).toFixed(1), longestMenu: modal.at, keysAfterStop: keys }, errors: errs };
  },
  // D07: a switch asked for just as a ledger shift starts waits for the shift (walking out costs pay and attention),
  // and still lands within 3 s
  async switchDuringShift(b) {
    const { p, errs } = await detPage(b, 26); await virtualStart(p);
    await p.evaluate(() => { const s = window.__game.s; s.crowns = 0; s.minutes = Math.floor(s.minutes / 1440) * 1440 + 9 * 60; window.__autoplay.start(); });   // fixture: no coin, so Story heads for a shift
    const r0 = await drive(p, '(g, A) => !!g.s.shift', 9000);
    const shift0 = await p.evaluate(() => ({ index: window.__game.s.shift?.index, errors: window.__game.s.shift?.errors }));
    await p.keyboard.press('BracketLeft');
    const r1 = await drive(p, "(g, A) => A.mode === 'side'", 100);
    const out = await p.evaluate(() => { const A = window.__autoplay, s = window.__game.s; return { switch: A.switches.slice(-1)[0], shiftOpen: !!s.shift, lastShift: s.job, crowns: s.crowns }; });
    await p.close();
    return { pass: r0.ok && r1.ok && out.switch?.after === 'the ledger shift' && out.switch.waited <= 3 && !out.shiftOpen && out.crowns > 0, detail: { reached: r0, shift0, ...out }, errors: errs };
  },
  // a mode other than Story (the first unbuilt one, else Side Stories) pays the instalment but never the whole debt,
  // presses no story button and still looks after the body; an unbuilt mode says so and stays home; each mode's banner
  // names it (which modes are built comes from the build)
  async placeholders(b) {
    const { p, errs } = await detPage(b, 24); await virtualStart(p); const out = {};
    await p.evaluate(() => { const g = window.__game, s = g.s; s.crowns = 400; s.minutes = (s.nextDueDay - 1) * 1440 + 9 * 60; window.__autoplay.mode = window.__autoplay.modes.find(m => !m.built)?.id ?? 'side'; window.__autoplay.start(); });
    out.paid = await drive(p, '(g, A) => g.s.paidThisCycle >= 60', 6000);
    out.unbuilt = await p.evaluate(() => window.__autoplay.modes.filter(m => !m.built).map(m => m.id));
    out.atHome = out.unbuilt.length ? await drive(p, "(g, A) => /not built yet/.test(A.diag.task?.label ?? '') && Math.hypot(g.player.pos.x - g.world.places.home.x, g.player.pos.z - g.world.places.home.z) < 4", 3000) : { ok: true, skipped: 'every mode is built' };
    await ticks(p, 1200);
    out.fortune = await p.evaluate(() => { const g = window.__game, s = g.s, A = window.__autoplay; return { mode: A.mode, debt: s.debt, paid: s.paidThisCycle, said: A.log.some(l => /is not built yet/.test(l)), storyClicks: A.log.filter(l => / → .*(◆|Give the)/.test(l)).length, dungeon: g.world.dungeon }; });
    await p.evaluate(() => { window.__game.s.needs.hydration = 450; });
    out.drink = await drive(p, '(g, A) => g.s.needs.hydration > 1500', 3000);
    out.built = await p.evaluate(() => Object.fromEntries(window.__autoplay.modes.map(m => [m.id, m.built])));
    for (const m of ['side', 'selfcare', 'explore']) { await p.evaluate(m => { window.__autoplay.mode = m; }, m); await ticks(p, 30); out[m] = await p.evaluate(() => ({ mode: window.__autoplay.mode, goal: window.__autoplay.diag.task?.label ?? '', banner: document.querySelector('#autoplay-banner')?.textContent ?? '' })); }
    await p.close();
    const ok = out.paid.ok && out.atHome.ok && out.fortune.paid === 60 && out.fortune.debt === 240 && (out.fortune.said || !out.unbuilt.length) && !out.fortune.storyClicks && !out.fortune.dungeon && out.drink.ok
      && ['side', 'selfcare', 'explore'].every(m => out[m].mode === m && new RegExp('AUTO PLAY · ' + { side: 'SIDE STORIES', selfcare: 'SELF-CARE', explore: 'EXPLORE' }[m]).test(out[m].banner) && (out.built[m] ? !/not built yet/.test(out[m].goal + out[m].banner) : /not built yet/.test(out[m].goal) && /not built yet/.test(out[m].banner)));
    return { pass: ok, detail: out, errors: errs };
  },
  // in the Old Mill on the Story plan, switch to Explore: it climbs out before anything else
  async leaveDungeon(b) {
    const { p, errs } = await detPage(b, 15); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s;
      s.quests.mq0 = { stage: 9, state: 'done', startDay: 1, doneDay: 1 }; g.S.startQuest(s, 'mq1'); g.S.setFlag(s, 'q:mq1:0'); g.S.updateQuests(s);
      s.crowns = 160; Object.assign(s.inventory, { bandage: 3, bread: 4, ammo: 8 }); s.minutes = 2 * 1440 + 8 * 60; window.__autoplay.start(); });
    const inMill = await drive(p, "(g, A) => g.world.dungeon === 'mill' && g.world.interactables.some(i => i.id === 'mill_exit' && Math.hypot(i.pos.x - g.player.pos.x, i.pos.z - g.player.pos.z) > 15)", 40000);
    await p.evaluate(() => { window.__autoplay.mode = 'explore'; });
    const out = await drive(p, '(g, A) => !g.world.dungeon', 6000);
    const log = await p.evaluate(() => window.__autoplay.log.slice(-6));
    await p.close();
    return { pass: inMill.ok && out.ok && log.some(l => /Leaving the Old Mill first/.test(l)), detail: { inMill, out, log }, errors: errs };
  },
  // memory: version 1 carried over, damage repaired field by field, unreadable data kept aside, scoped forgetting,
  // the last mode restored after a reload without starting, and the game save never touched
  async memory(b) {
    const { p, errs } = await detPage(b, 25); await virtualStart(p); const out = {};
    await p.evaluate(() => window.__game.save());
    const save0 = await p.evaluate(k => localStorage.getItem(k), SAVE_KEY);
    const v1 = { v: 1, sessions: 3, defeats: { mill: 2 }, short: { chapel: 1 }, stuck: { vale: [5, 6, 7] }, stalls: { 'mq1:4': 1 }, lessons: ['Collapsed in the mill: next time bring more'], debtLost: 1, endings: 2 };
    out.v1 = await p.evaluate(([k, v]) => { localStorage.setItem(k, JSON.stringify(v)); window.__autoplay.start(); window.__autoplay.stop(); const m = window.__autoplay.memory; return { v: m.v, sessions: m.sessions, defeats: m.defeats, short: m.short, stuck: m.stuck.vale, stalls: m.stalls, lessons: m.lessons, debtLost: m.debtLost, endings: m.endings, mode: m.mode, stored: JSON.parse(localStorage.getItem(k)).v }; }, [MEM_KEY, v1]);
    out.damaged = await p.evaluate(k => { localStorage.setItem(k, JSON.stringify({ v: 2, sessions: -4, mode: 'banana', defeats: { mill: 'lots', gate: 3 }, lessons: 'none', stuck: { vale: [1, -2, 'x', 3.5, 4] }, modes: { fortune: { lessons: [1, 'keep this'], data: { perHour: { ledger: 9 } } }, bogus: {} } })); window.__autoplay.start(); window.__autoplay.stop(); const m = window.__autoplay.memory; return { sessions: m.sessions, mode: m.mode, defeats: m.defeats, lessons: m.lessons, stuck: m.stuck.vale, fortune: m.modes.fortune, keys: Object.keys(m.modes).sort().join(',') }; }, MEM_KEY);
    out.unreadable = await p.evaluate(([k, bk]) => { localStorage.removeItem(bk); localStorage.setItem(k, '{not json'); window.__autoplay.start(); window.__autoplay.stop(); const first = localStorage.getItem(bk);
      localStorage.setItem(k, JSON.stringify({ v: 3, future: true })); window.__autoplay.start(); window.__autoplay.stop(); return { v: window.__autoplay.memory.v, backup: first, backupAfterV3: localStorage.getItem(bk) }; }, [MEM_KEY, 'wards-autoplay-memory-unreadable']);
    out.scoped = await p.evaluate(() => { const A = window.__autoplay, m = A.memory; m.lessons.push('shared lesson'); m.modes.fortune.lessons.push('fortune lesson'); m.modes.explore.lessons.push('explore lesson');
      A.forget('fortune'); const a = { shared: A.memory.lessons.length, fortune: A.memory.modes.fortune.lessons.length, explore: A.memory.modes.explore.lessons.length };
      A.forget('shared'); const bb = { shared: A.memory.lessons.length, explore: A.memory.modes.explore.lessons.length };
      const bad = A.forget('nonsense'); A.forget(); const c = { shared: A.memory.lessons.length, explore: A.memory.modes.explore.lessons.length, v: A.memory.v }; return { a, b: bb, bad, c }; });
    out.saveSame = (await p.evaluate(k => localStorage.getItem(k), SAVE_KEY)) === save0;
    // the mode chosen while off is the one a later session starts in (after a reload), and the bot stays off
    await p.evaluate(() => { window.__autoplay.mode = 'fortune'; sessionStorage.setItem('det-keep', '1'); });
    await p.reload(); await p.waitForFunction(() => window.__game && window.__autoplay, null, { timeout: 90000 });
    out.restored = await p.evaluate(() => ({ on: window.__autoplay.on, mode: window.__autoplay.mode }));
    await p.evaluate(() => sessionStorage.removeItem('det-keep'));
    await p.close();
    const ok = out.v1.v === 2 && out.v1.stored === 2 && out.v1.sessions === 4 && out.v1.defeats.mill === 2 && out.v1.short.chapel === 1 && out.v1.stuck.join() === '5,6,7' && out.v1.stalls['mq1:4'] === 1 && out.v1.lessons.length === 1 && out.v1.debtLost === 1 && out.v1.endings === 2 && out.v1.mode === 'story'
      && out.damaged.sessions === 1 && out.damaged.mode === 'story' && JSON.stringify(out.damaged.defeats) === '{"gate":3}' && !out.damaged.lessons.length && out.damaged.stuck.join() === '1,4' && out.damaged.fortune.lessons.join() === 'keep this' && out.damaged.fortune.data.perHour.ledger === 9 && out.damaged.keys === 'explore,fortune,selfcare,side,story'
      && out.unreadable.v === 2 && out.unreadable.backup === '{not json' && out.unreadable.backupAfterV3 === '{not json'
      && out.scoped.a.shared === 1 && out.scoped.a.fortune === 0 && out.scoped.a.explore === 1 && out.scoped.b.shared === 0 && out.scoped.b.explore === 1 && out.scoped.bad === false && out.scoped.c.shared === 0 && out.scoped.c.explore === 0
      && !out.restored.on && out.restored.mode === 'fortune' && out.saveSame;
    return { pass: ok, detail: out, errors: errs };
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await T[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 400), errors: [] }; }
    if (!r.pass || r.errors?.length) bad++;
    console.log(`${r.pass && !r.errors?.length ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail)}${r.errors?.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`);
  }
  await b.close();
  console.log(`${names.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
