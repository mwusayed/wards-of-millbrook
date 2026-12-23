// Playtest pass (Dec 2026): shared session helpers for runs that start from the legitimate post-ending save.
// The save is tests/fixtures/charter-post-v5.json ("free"), captured by a seeded auto-play run of the candidate-5 build
// (narrative/tools/capture_post_save.cjs). Each run gets a fresh browser page (its own storage, so a disposable copy of
// the save) and opens it with the title screen's own Continue button. Nothing here writes game state: every helper
// below is either a read, a real key press, a real click, or stepping the game's own clock (__game.step), which is
// the same simulation the display loop runs. Anything that does more is labelled ASSIST where it is used.
const fs = require('fs'), path = require('path');
const { launch, URL, newPage } = require('../browser.cjs');
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../tests/fixtures/charter-post-v5.json'), 'utf8'));
const KEY = 'wards-of-millbrook-save-v1';

/** Open the post-ending save in a fresh page. `seed` seeds Math.random before the game loads (as the other harnesses). */
async function openPost(b, seed = 201, opts = {}) {
  const p = await newPage(b, { viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  if (opts.settings) await p.addInitScript(v => { try { localStorage.setItem('wards-of-millbrook-settings', v); } catch { } }, JSON.stringify(opts.settings));
  await p.addInitScript(([sd, save, key]) => {
    let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { if (!sessionStorage.getItem('pt-loaded')) { localStorage.removeItem('wards-autoplay-memory'); localStorage.setItem(key, save); sessionStorage.setItem('pt-loaded', '1'); } } catch { }
  }, [seed, JSON.stringify(opts.save ?? FIX.free), KEY]);
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.S && document.querySelector('#go'), null, { timeout: 120000 });
  const cont = await p.evaluate(() => document.querySelector('#go').textContent);
  await p.click('#go'); await p.waitForTimeout(1500);
  return { p, errs, cont };
}
const ev = (p, fn, arg) => p.evaluate(fn, arg);
/** A short read of where things stand (read-only). */
const snap = p => ev(p, () => {
  const g = window.__game, s = g.s, A = window.__autoplay, d = A?.diag;
  const q = Object.fromEntries(Object.entries(s.quests).filter(([k, v]) => k.startsWith('mbx_') && v.state === 'active').map(([k, v]) => [k, v.stage]));
  return { day: g.GS.day(s), clock: g.GS.clock(s), x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1), hp: Math.round(s.hp), crowns: s.crowns, debt: s.debt,
    needs: Object.fromEntries(Object.entries(s.needs).map(([k, v]) => [k, Math.round(v)])), collapses: s.stats.collapses,
    active: q, done: Object.entries(s.quests).filter(([k, v]) => k.startsWith('mbx_') && v.state === 'done').length,
    discovered: s.discovered.filter(x => x.startsWith('place:')),
    bot: d && { on: d.on, mode: d.mode, layer: d.layer, task: d.task?.label ?? null, age: d.task?.age ?? null, pending: d.pending?.label ?? null, navFail: d.nav.failures, lastNavFail: d.nav.last, stuck: d.nav.stuckEvents } };
});
/** Step the game's own simulation (and the bot, when on) for `seconds` of game time, in slices. */
async function run(p, seconds, slice = 1.5) {
  let left = seconds;
  while (left > 0) {
    const n = Math.min(slice, left); left -= n;
    await ev(p, async n => { const g = window.__game, A = window.__autoplay; let t = 0; while (t < n) { g.step(0.1); if (A?.on) A.tick(0.1); t += 0.1; } await null; }, n);
  }
}
/** A real key press (keydown, a few frames, keyup), as a player's keyboard would send it. */
async function press(p, code) { await p.keyboard.down(code); await p.waitForTimeout(60); await p.keyboard.up(code); }
/** One run's own browser profile (a separate user-data directory): its storage keeps the game's saves between the
 *  run's segments, the way a player's browser does. The first segment seeds the autosave with a copy of the post-ending
 *  save and opens it with Continue; every later segment opens the run's own slot 1 through Load game on the title
 *  screen (so each segment boundary is a save and a load through the game's UI). */
async function openProfile(dir, seed, first) {
  const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'), route = require('../serve-route.cjs');
  const ctx = await pw.chromium.launchPersistentContext(dir, { ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), viewport: { width: 960, height: 540 }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await route.serve(ctx, route.envOverrides());
  const p = ctx.pages()[0] ?? await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await p.addInitScript(([sd, save, key, first]) => {
    let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { if (first && !localStorage.getItem('pt-seeded')) { localStorage.removeItem('wards-autoplay-memory'); localStorage.setItem(key, save); localStorage.setItem('pt-seeded', '1'); } } catch { }
  }, [seed, JSON.stringify(FIX.free), KEY, !!first]);
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.S && document.querySelector('#go'), null, { timeout: 120000 });
  let how;
  if (first) { how = 'Continue: ' + (await p.textContent('#go')).trim(); await p.click('#go'); }
  else {
    await p.click('#loadslot'); await p.waitForTimeout(400);
    how = 'Load game, slot 1: ' + (await p.evaluate(() => [...document.querySelectorAll('.modal .row2')].find(r => r.textContent.includes('Slot 1'))?.textContent.trim()));
    await p.click('.modal [data-slot="1"]');
  }
  await p.waitForTimeout(1500);
  return { ctx, p, errs, how };
}
/** Save to slot 1 through the Esc menu (Save game, Save here / Overwrite twice). */
async function saveSlot1(p) {
  await p.evaluate(() => { const A = window.__autoplay; if (A?.on) { A.driver(false); A.stop(); } });   // the bot lets go first
  for (let k = 0; k < 6 && await p.evaluate(() => window.__game.modalOpen()); k++) { await p.keyboard.press('Escape'); await p.waitForTimeout(250); }
  await p.keyboard.press('Escape'); await p.waitForSelector('.modal [data-save]', { timeout: 5000 });
  // Playwright's click waits on a stability check that the swiftshader frame rate stalls, so the
  // buttons are clicked in the page; each click is followed by a wait for the modal to update.
  const clickIn = sel => p.evaluate(s => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
  if (!await clickIn('.modal [data-save]')) throw new Error('save button missing');
  await p.waitForTimeout(300);
  await p.waitForSelector('.modal [data-slot="1"]', { state: 'attached', timeout: 5000 });
  const b = '.modal [data-slot="1"]';
  await clickIn(b); await p.waitForTimeout(150);
  if (await p.evaluate(sel => document.querySelector(sel)?.textContent.includes('again'), b)) await clickIn(b);
  await p.waitForTimeout(400);
  const msg = await p.evaluate(() => document.querySelector('#slotmsg')?.textContent ?? '');
  await p.evaluate(() => { const c = [...document.querySelectorAll('.modal [data-back],.modal [data-close]')].pop(); c?.click(); });
  return msg;
}
/** Save to slot 1, reload the page, load slot 1 from the title screen, and compare the story state either side. */
async function reloadSlot1(p) {
  const story = () => ev(p, () => { const s = window.__game.s; return JSON.stringify({ q: s.quests, f: s.story, crowns: s.crowns, debt: s.debt, inv: s.inventory, coll: s.stats.collapses, day: window.__game.GS.day(s) }); });
  const saved = await module.exports.saveSlot1(p), before = await story(), errs0 = await ev(p, () => window.__game.GS.clock(window.__game.s));
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.S && document.querySelector('#go'), null, { timeout: 120000 });
  await ev(p, () => document.querySelector('#loadslot').click()); await p.waitForTimeout(400);
  await ev(p, () => document.querySelector('.modal [data-slot="1"]').click()); await p.waitForTimeout(1500);
  p.renderSkipped = false;
  const after = await story(), a = JSON.parse(before), b = JSON.parse(after);
  return { saved, at: errs0, same: before === after, differs: Object.keys(a).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])) };
}
module.exports = { reloadSlot1, launch, openPost, openProfile, saveSlot1, ev, snap, run, press, FIX, KEY };
