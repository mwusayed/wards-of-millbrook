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
module.exports = { launch, openPost, ev, snap, run, press, FIX, KEY };
