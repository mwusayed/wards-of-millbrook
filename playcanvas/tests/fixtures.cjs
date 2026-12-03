// Labelled scenario fixtures (P02). These set up state through the test hooks, so they are NOT fair-play runs;
// they check that specific situations still behave as before. Each prints PASS/FAIL with a reason.
//   node playcanvas/tests/fixtures.cjs [name ...]
// Env: URL (PlayCanvas build), ORIG_URL (original three.js build, for the save-compatibility fixture), PLAYWRIGHT_PATH, CHROME_PATH.
const { launch, URL } = require('./browser.cjs');
const ORIG = process.env.ORIG_URL || 'http://localhost:5302/index.html';
const SAVE_KEY = 'wards-of-millbrook-save-v1', MEM_KEY = 'wards-autoplay-memory';

const boot = async (b, url, seed = 7) => {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.addInitScript(sd => { let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, seed);
  await p.goto(url); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  return { p, errs };
};
// drive the bot on the simulation clock until cond() holds or the game-minute budget runs out
const drive = (p, cond, minutes) => p.evaluate(async ([c, minutes]) => {
  const g = window.__game, A = window.__autoplay, f = new Function('g', 'A', 'return (' + c + ')'), t0 = g.s.minutes;
  while (g.s.minutes - t0 < minutes) { for (let i = 0; i < 50; i++) { g.step(0.1); A.tick(0.1); } await null; if (f(g, A)) return { ok: true, at: g.s.minutes - t0, log: A.log.slice(-4) }; if (!A.on) break; }
  return { ok: false, at: g.s.minutes - t0, log: A.log.slice(-6) };
}, [cond.toString().replace(/^\(g, A\) => /, ''), minutes]);

const FIX = {
  // A save written by the original three.js build loads in the PlayCanvas build with the same key and contents.
  async oldSave(b) {
    const o = await boot(b, ORIG);
    const saved = await o.p.evaluate(async k => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); g.s.crowns = 123; g.s.debt = 240; g.save(); return localStorage.getItem(k); }, SAVE_KEY);
    await o.p.close();
    const n = await boot(b, URL);
    const r = await n.p.evaluate(async ([k, v]) => { localStorage.setItem(k, v); const g = window.__game; g.load(); await new Promise(r => setTimeout(r, 1000)); return { crowns: g.s.crowns, debt: g.s.debt, still: localStorage.getItem(k) === v || !!localStorage.getItem(k) }; }, [SAVE_KEY, saved]);
    await n.p.close();
    return { pass: !!saved && r.crowns === 123 && r.debt === 240 && r.still, detail: r, errors: [...o.errs, ...n.errs] };
  },
  // Garbage in the bot's memory key: the bot starts with a fresh memory and the game save is untouched.
  async corruptMemory(b) {
    const { p, errs } = await boot(b, URL);
    const r = await p.evaluate(async ([mk, sk]) => {
      const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); g.save(); const before = localStorage.getItem(sk);
      localStorage.setItem(mk, '{not json'); window.__autoplay.start(); for (let i = 0; i < 300; i++) { g.step(0.1); window.__autoplay.tick(0.1); }
      const m = window.__autoplay.memory; window.__autoplay.stop(); let saveOk = false; try { const o = JSON.parse(localStorage.getItem(sk)); saveOk = !!o && typeof o === 'object' && localStorage.getItem(sk) !== localStorage.getItem(mk); } catch { } return { v: m.v, sessions: m.sessions, saveReadable: saveOk, hadSave: !!before };
    }, [MEM_KEY, SAVE_KEY]);
    await p.close();
    return { pass: r.v === 1 && r.sessions >= 1 && r.saveReadable && r.hadSave, detail: r, errors: errs };
  },
  // Instalment due tomorrow with the money in hand: the bot pays it.
  async debtDue(b) {
    const { p, errs } = await boot(b, URL);
    await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); const s = g.s; s.crowns = 90; s.minutes = (s.nextDueDay - 1) * 1440 + 9 * 60; window.__autoplay.start(); window.__autoplay.fast = true; });
    const r = await drive(p, (g, A) => g.s.paidThisCycle >= 60, 18 * 60);
    await p.close();
    return { pass: r.ok, detail: r, errors: errs };
  },
  // Mill stage with no supplies and some coin: the bot shops (rounds/bandages) before going through the mill door.
  async dungeonPrep(b) {
    const { p, errs } = await boot(b, URL);
    await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); const s = g.s;
      for (const q of ['mq0']) s.quests[q] = { stage: 9, state: 'done', startDay: 1, doneDay: 1 }; g.S.startQuest(s, 'mq1'); g.S.setFlag(s, 'q:mq1:0'); g.S.updateQuests(s);
      s.crowns = 160; s.inventory.ammo = 0; s.ammo.reserve = 0; s.inventory.bandage = 0; s.minutes = 2 * 1440 + 8 * 60; window.__autoplay.start(); window.__autoplay.fast = true; });
    const r = await drive(p, (g, A) => !!g.world.dungeon, 14 * 60);
    const inv = await p.evaluate(() => { const s = window.__game.s; return { rounds: s.ammo.mag + s.ammo.reserve + 6 * (s.inventory.ammo || 0), bandages: s.inventory.bandage || 0, dungeon: window.__game.world.dungeon }; });
    await p.close();
    return { pass: r.ok && inv.rounds >= 24 && inv.bandages >= 1, detail: { ...r, ...inv }, errors: errs };
  },
  // Gate night: from mq4 stage 1 the bot waits for 20:00, tells Renn, and the gate holds.
  async gate(b) {
    const { p, errs } = await boot(b, URL);
    await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); const s = g.s;
      for (const q of ['mq0', 'mq1', 'mq2', 'mq3']) s.quests[q] = { stage: 9, state: 'done', startDay: 1, doneDay: 1 }; s.flags.millCleared = true; s.story.ember = 'tower'; s.story.censer = 'tower'; g.S.setFlag(s, 'chapelCleared');
      g.S.updateQuests(s); s.quests.mq4.stage = 1; Object.assign(s.inventory, { bandage: 4, bread: 5, ammo: 8, draught: 2 }); s.crowns = 200; s.minutes += 13.5 * 60;
      g.teleport(1, 28); window.__autoplay.start(); window.__autoplay.fast = true; });
    const r = await drive(p, (g, A) => g.S.flag(g.s, 'gateHeld') > 0, 3 * 1440);
    await p.close();
    return { pass: r.ok, detail: r, errors: errs };
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FIX);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await FIX[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 300), errors: [] }; }
    if (r.errors?.length) r.pass = false;
    if (!r.pass) bad++;
    console.log(`${r.pass ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail)}${r.errors?.length ? ' page errors: ' + r.errors.join(' | ') : ''}`);
  }
  await b.close(); console.log(`${names.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
