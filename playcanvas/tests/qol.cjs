// QoL batch in the running game, on deterministic pages (det.cjs): interaction reach, collapse recap, hit direction,
// keyboard look and auto-walk, two centre lines. FIXTURE SETUP ONLY uses test hooks: the player is placed (teleport) and
// kept fed; enemies are spawned with the labelled tag 'qol'; keys are sent as the browser's own keyboard events.
// Run: node playcanvas/tests/qol.cjs [fixture ...]   (env QOL_OUT: where the JSON evidence goes)
const fs = require('fs');
const path = require('path');
const { launch } = require('./browser.cjs');
const { detPage, virtualStart } = require('./det.cjs');
const OUT = process.env.QOL_OUT || '/home/claude/evidence/qol/fixtures';

const helpers = () => {
  const g = window.__game, V = window.__vclock;
  window.__q = {
    keep: () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; n.stress = 0; },
    step: (n = 1, each) => { for (let i = 0; i < n; i++) { g.step(0.1); V.advance(100); while (g.modalOpen()) g.closeModal(); if (each) each(i); } },
    key: (code, type) => document.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })),   // bubbles to the game's window listener once
    tap: code => { window.__q.key(code, 'keydown'); window.__q.key(code, 'keyup'); },
    clear: () => { for (const e of [...g.enemies.list]) g.enemies.remove(e); },
  };
};

const F = {
  // the far side of the town well: the old rule left the player 3 m from the point with no prompt
  wellFarSide: p => p.evaluate(() => {
    const g = window.__game, Q = window.__q; Q.keep();
    const well = g.world.interactables.find(i => i.id === 'well');
    g.teleport(well.pos.x, well.pos.z - 4.6, 0); Q.step(1);   // yaw 0 faces −z: turn round to face the well
    g.player.yaw = Math.PI; for (let i = 0; i < 40; i++) { Q.key('KeyW', 'keydown'); Q.step(1); } Q.key('KeyW', 'keyup'); Q.step(1);
    const d = Math.hypot(g.player.pos.x - well.pos.x, g.player.pos.z - well.pos.z);
    const prompt = g.prompt();
    return { dist: +d.toFixed(2), radius: well.radius, prompt, ok: d > well.radius && /well/i.test(prompt || '') };
  }),
  // a hound biting from the player's right: the arc turns to about +90°, and is visible
  hitFromRight: p => p.evaluate(() => {
    const g = window.__game, Q = window.__q; Q.keep(); Q.clear();
    g.teleport(150, 40, 0); Q.step(2); g.player.yaw = 0;
    const e = g.enemies.spawn('hound', new g.THREE_V(151.2, 0, 40), 'qol'); e.pos.set(151.2, 0, 40);
    const arc = document.getElementById('hitarc'); let seen = null; const hp0 = g.s.hp;
    for (let i = 0; i < 60 && seen === null; i++) { g.player.yaw = 0; Q.step(1); if (g.s.hp < hp0 && arc.style.opacity === '1') seen = arc.style.transform; }
    Q.clear(); g.s.hp = 100;
    const deg = seen ? +seen.match(/-?\d+/)[0] : null;
    return { transform: seen, deg, ok: deg !== null && Math.abs(deg - 90) <= 25 };
  }),
  // three hounds bring the player down: the log names them
  collapseRecap: p => p.evaluate(() => {
    const g = window.__game, Q = window.__q; Q.keep(); Q.clear();
    g.teleport(150, 40, 0); Q.step(2); g.s.hp = 30;
    for (const dx of [-1, 0, 1]) { const e = g.enemies.spawn('hound', new g.THREE_V(150 + dx, 0, 41.2), 'qol'); e.pos.set(150 + dx, 0, 41.2); }
    // count the bites at the damage hook: several can land inside one 0.1 s step
    const H = g.enemies.hooks, real = H.hurtPlayer; let bites = 0, lost = 0; H.hurtPlayer = (a, src, f) => { bites++; lost += a; return real(a, src, f); };
    const before = g.s.log.length; let recap = null;
    for (let i = 0; i < 300 && !recap; i++) { Q.step(1); recap = g.s.log.slice(before).map(l => l.t ?? l.text ?? String(l)).find(t => /What brought you down/.test(t)) || null; }
    H.hurtPlayer = real; Q.clear();
    const n = recap && (recap.match(/(\d+) hound bites/) || [0, 1])[1];
    return { recap, bitesSeen: bites, hpLost: lost, ok: !!recap && /hound bite/.test(recap) && +n === bites };
  }),
  // X walks forward with no key held; S stops it; the arrow keys still turn and tilt
  autoWalkAndLook: p => p.evaluate(() => {
    const g = window.__game, Q = window.__q; Q.keep(); Q.clear();
    g.teleport(150, 40, 0); Q.step(2); g.player.yaw = 0; g.player.pitch = 0;
    const z0 = g.player.pos.z; Q.tap('KeyX'); Q.step(20); const walked = z0 - g.player.pos.z;
    Q.key('KeyS', 'keydown'); Q.step(1); Q.key('KeyS', 'keyup'); const z1 = g.player.pos.z; Q.step(10); const after = Math.abs(g.player.pos.z - z1);
    Q.key('ArrowLeft', 'keydown'); Q.step(5); Q.key('ArrowLeft', 'keyup'); const yaw = g.player.yaw;
    Q.key('ArrowUp', 'keydown'); Q.step(5); Q.key('ArrowUp', 'keyup'); const pitch = g.player.pitch;
    return { walked: +walked.toFixed(2), afterStop: +after.toFixed(2), yaw: +yaw.toFixed(2), pitch: +pitch.toFixed(2), ok: walked > 3 && after < 0.3 && yaw > 0.5 && pitch > 0.4 };
  }),
  // five centre lines in a row: two are on screen
  twoCentreLines: p => p.evaluate(() => {
    const g = window.__game, Q = window.__q; Q.keep();
    for (let i = 0; i < 5; i++) g.feed.push(g.s, 'qol' + i + Math.random(), `QoL line ${i}`, 'info', 3, 0);
    Q.step(2); g.hud.feed(g.feed.lines, g.s.minutes);   // the HUD redraws the feed from the render loop, which steps don't run
    const shown = [...document.querySelectorAll('#feed p')].filter(e => e.textContent && +e.style.opacity > 0).map(e => e.textContent);
    return { shown, ok: shown.length === 2 && shown[0] === 'QoL line 4' };
  }),
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(F);
  const browser = await launch();
  let fails = 0;
  for (const n of names) {   // a fresh page per fixture: no fixture inherits another's state
    const { p, errs } = await detPage(browser, 1701);
    await virtualStart(p); await p.evaluate(helpers);
    const r = await F[n](p).catch(e => ({ ok: false, error: String(e).slice(0, 300) }));
    fs.writeFileSync(path.join(OUT, `${n}.json`), JSON.stringify(r, null, 1));
    if (!r.ok) fails++;
    if (errs.length) { console.log(`page errors in ${n}:`, errs); fails++; }
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r).slice(0, 400)}`);
    await p.close();
  }
  console.log(`${names.length - fails} passed, ${fails} failed`);
  await browser.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
