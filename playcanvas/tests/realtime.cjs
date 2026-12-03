// Real-time check (P07): the bot on display frames, as a player would see it, in a local page (not the launch page).
// ] starts; [ steps through all five modes with the banner and toast showing each; Shift+[ goes back; ] takes over and
// the game sees no key still held; no page errors. Keys are real (trusted) key presses.
//   node playcanvas/tests/realtime.cjs            (BUNDLE=… for a candidate)
const { launch, URL, newPage } = require('./browser.cjs');

(async () => {
  const b = await launch(), p = await newPage(b, { viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  const warn = []; p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) warn.push(m.text().slice(0, 160)); });
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__autoplay, null, { timeout: 90000 });
  await p.evaluate(() => window.__game.start('standard')); await p.waitForTimeout(2500);
  const look = () => p.evaluate(() => ({ on: window.__autoplay.on, mode: window.__autoplay.mode, banner: document.querySelector('#autoplay-banner')?.style.display !== 'none' ? document.querySelector('#autoplay-banner')?.textContent : null, toast: document.querySelector('#autoplay-toast')?.style.display !== 'none' ? document.querySelector('#autoplay-toast')?.textContent : null, build: window.__autoplay.build }));
  const out = { steps: [] };
  await p.keyboard.press('BracketRight'); await p.waitForTimeout(4000); out.steps.push({ after: ']', ...(await look()) });
  for (let i = 0; i < 5; i++) { await p.keyboard.press('BracketLeft'); await p.waitForTimeout(300); const t = await look(); await p.waitForTimeout(3200); out.steps.push({ after: '[', toastAt300ms: t.toast, ...(await look()) }); }
  await p.keyboard.press('Shift+BracketLeft'); await p.waitForTimeout(3500); out.steps.push({ after: 'Shift+[', ...(await look()) });
  await p.keyboard.press('BracketRight'); await p.waitForTimeout(600);
  out.afterStop = await look();
  out.gameKeys = await p.evaluate(() => new Promise(r => { const g = window.__game; g.sim.record(true); setTimeout(() => { const rec = g.sim.takeRecording() ?? []; r({ frames: rec.length, keys: [...new Set(rec.flatMap(f => f.k))] }); }, 400); }));
  out.diag = await p.evaluate(() => { const d = window.__autoplay.diag; return { held: d.held, taps: d.taps, pending: d.pending, switches: window.__autoplay.switches.map(x => `${x.from}→${x.to} ${x.waited}s`) }; });
  await p.screenshot({ path: process.env.SHOT || '/tmp/realtime-end.png' });
  await b.close();
  const modes = out.steps.map(s => s.mode), seen = new Set(modes);
  const pass = !errs.length && seen.size === 5 && out.steps.every(s => s.on && /AUTO PLAY · /.test(s.banner ?? '')) && out.steps.slice(1, 6).every(s => /Mode: /.test(s.toastAt300ms ?? '')) && !out.afterStop.on && !out.diag.held.length && !out.diag.taps.length && !out.gameKeys.keys.length;
  console.log(JSON.stringify({ pass, modes, ...out, pageErrors: errs, consoleErrors: warn }, null, 1));
  process.exit(pass ? 0 : 1);
})();
