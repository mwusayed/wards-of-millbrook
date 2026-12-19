// FIXTURE GENERATOR (labelled; N02). Plays one seeded auto-play run to the true ending with a given bundle, using only
// the bot's legal actions, then records the game's own serialized save twice: at the won screen, and after the
// ending screen's "continue" (the same two assignments src/main.ts makes there: gameover = null, story.freePlay = true).
//   BUNDLE=/path/to/game.js OUT=tests/fixtures/charter-post-v5.json node narrative/tools/capture_post_save.cjs 101
const { launch, URL, newPage } = require('../../playcanvas/tests/browser.cjs');
const fs = require('fs');
const seed = Number(process.argv[2] || 101), MIN = Number(process.env.MINUTES || 20), OUT = process.env.OUT;
(async () => {
  const browser = await launch(); const p = await newPage(browser);
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.addInitScript(sd => {
    let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { localStorage.removeItem('wards-autoplay-memory'); localStorage.removeItem('wards-of-millbrook-save-v1'); } catch { }
  }, seed);
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__autoplay, null, { timeout: 60000 });
  await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); window.__autoplay.start(); window.__autoplay.fast = true; });
  const t0 = Date.now(); let r = null;
  while (Date.now() - t0 < MIN * 60000) {
    r = await p.evaluate(async () => {
      const g = window.__game, A = window.__autoplay, end = performance.now() + 1500;
      while (performance.now() < end && A.on) { g.step(0.1); A.tick(0.1); await null; }
      await new Promise(res => setTimeout(res, 30));
      return { on: A.on, day: g.GS.day(g.s), gameover: g.s.gameover, post: !!(g.s.story.wardsDone && g.s.story.debtCleared) };
    });
    if (!r.on) break;
  }
  const out = await p.evaluate(() => {
    const g = window.__game, s = g.s, extra = { pos: [g.player.pos.x, g.player.pos.z], yaw: g.player.yaw, where: 'town', savedAt: 0 };
    const won = g.GS.serialize(s, extra);
    s.gameover = null; s.story.freePlay = true;          // the ending screen's "continue" (src/main.ts)
    const free = g.GS.serialize(s, extra);
    return { won, free, ending: g.S.ending ? g.S.ending(s).id : null };
  });
  await browser.close();
  const res = { seed, day: r?.day, gameover: r?.gameover, post: r?.post, ending: out.ending, pageErrors: errs, generatedBy: 'narrative/tools/capture_post_save.cjs', bundle: process.env.BUNDLE || 'playcanvas/dist/game.js', won: JSON.parse(out.won), free: JSON.parse(out.free) };
  console.log(`seed ${seed}: day ${res.day} gameover ${res.gameover} post ${res.post} ending ${res.ending} errors ${errs.length}`);
  if (OUT && res.post && res.gameover === 'won') fs.writeFileSync(OUT, JSON.stringify(res));
  process.exit(res.post && res.gameover === 'won' && !errs.length ? 0 : 1);
})();
