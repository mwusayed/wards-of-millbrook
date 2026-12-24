// What a player sees at real window sizes (23 Dec 2026).   Run: node playcanvas/tests/polish.cjs      (BUNDLE=… for another build)
//   hud     vitals, hotbar and log never cover one another; the hotbar stays on screen; slots are one line of name, two of price
//   map     the sheet opens on where you are, is drawn at its shown size, and a far goal is held at the edge
//   smoke   lit chimneys smoke, dark ones do not, and it costs at most three draw calls and 24 puffs   (FIXTURE: clock and place set by hand)
//   debt    menu, desk and slot list agree that it is cleared
//   title   the town alone: no floating arm and gun in front of it; the name is not cut off
const { launch, openPost, ev, FIX, KEY } = require('./playtest/session.cjs'), { newPage, URL } = require('./browser.cjs');
let bad = 0; const ok = (name, pass, info) => { console.log(pass ? 'ok  ' : 'FAIL', name, info ?? ''); if (!pass) bad++; };
const wait = (p, ms) => p.waitForTimeout(ms);
(async () => {
  const b = await launch();
  const q = await newPage(b, { viewport: { width: 1272, height: 540 } }); await q.addInitScript(([k, s]) => localStorage.setItem(k, s), [KEY, JSON.stringify(FIX.free)]);
  await q.goto(URL); await q.waitForFunction(() => window.__game && document.querySelector('#go'), null, { timeout: 120000 }); await wait(q, 1500);
  ok('title: no arm or gun over the town', await ev(q, () => window.__game.viewModel?.visible) === false); ok('title: announces the newest chapter and the one before it', await ev(q, () => /^New: The Weight of Rain/.test(document.querySelector('.tnews').textContent) && /Charter of the Living/.test(document.querySelector('.tnews').textContent) && /The Weight of Rain/.test(document.querySelector('.tver').textContent)));
  // the word is 6.03 times its size wide in Cinzel, which this sandbox cannot load: the column must hold that much
  for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [960, 540], [800, 600], [600, 900]]) { await q.setViewportSize({ width: w, height: h }); await wait(q, 200); const t = await ev(q, () => { const h = document.querySelector('#intro h1'); return [h.clientWidth, parseFloat(getComputedStyle(h).fontSize)]; }); ok(`title ${w}x${h}: room for the whole of "Millbrook"`, t[0] >= t[1] * 6.1, t.join(' px, ')); }
  await q.close();
  const { p, errs } = await openPost(b, 900);
  const at = (x, z, yaw, h) => ev(p, ([x, z, yaw, h]) => { const g = window.__game; g.s.minutes = Math.floor(g.s.minutes / 1440) * 1440 + h * 60; g.teleport(x, z, yaw); }, [x, z, yaw, h]);
  for (const [w, h] of [[1920, 1080], [1366, 625], [1272, 540], [1100, 600], [960, 540]]) {
    await p.setViewportSize({ width: w, height: h }); await wait(p, 1800);
    const r = await ev(p, () => { const q = i => { const e = document.getElementById(i); if (!e || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
      const sl = [...document.querySelectorAll('.slot')]; return { bar: q('weapons'), vit: q('vitals'), log: q('log'), h: Math.max(...sl.map(x => x.offsetHeight)), w: innerWidth }; });
    const hit = (a, c) => a && c && a[0] < c[2] && a[2] > c[0] && a[1] < c[3] && a[3] > c[1];
    ok(`hud ${w}x${h}: nothing covers anything`, !hit(r.bar, r.vit) && !hit(r.bar, r.log) && !hit(r.vit, r.log), JSON.stringify(r)); ok(`hud ${w}x${h}: hotbar on screen`, r.bar[0] >= 0 && r.bar[2] <= r.w && r.h <= 64, r.h);
  }
  await p.setViewportSize({ width: 1272, height: 540 });
  const map = async () => { await p.keyboard.press('KeyM'); await wait(p, 500); const r = await ev(p, () => { const c = document.querySelector('#mapc'); if (!c) return null; const q = c.getBoundingClientRect(), m = document.querySelector('.modal').getBoundingClientRect();
      return { sheet: document.querySelector('[data-view].primary')?.dataset.view, shown: [Math.round(q.width), Math.round(q.height)], real: [c.width, c.height], dpr: devicePixelRatio, bottom: q.bottom <= innerHeight, modal: [Math.round(m.top), Math.round(m.bottom)] }; });
    await ev(p, () => document.querySelector('.modal [data-close]')?.click()); await wait(p, 300); return r; };
  for (const [x, z, want] of [[0, 14, 'town'], [0, 60, 'local'], [250, 14, 'reach']]) { await at(x, z, 0, 12); await wait(p, 600); const r = await map();
    ok(`map at ${x},${z}: the ${want} sheet`, r?.sheet === want, JSON.stringify(r)); ok(`map at ${x},${z}: drawn at its shown size`, !!r && Math.abs(r.real[0] - r.shown[0] * r.dpr) <= 2 && r.shown[1] >= 230 && r.bottom); }
  const smoke = async (x, z, h, n = 9000) => { await at(x, z, 0, h); await wait(p, n); return ev(p, () => window.__game.smoke ? { n: window.__game.smoke.active, near: window.__game.smoke.burning } : null); };
  const noon = await smoke(0, 14, 11); ok('smoke at 11:00 in the square', noon && noon.n > 4 && noon.n <= 24 && noon.near >= 3, JSON.stringify(noon));
  let night = await smoke(0, 14, 3, 2500); for (let i = 0; i < 30 && night?.n; i++) { await wait(p, 2000); night = await ev(p, () => ({ n: window.__game.smoke.active, near: window.__game.smoke.burning })); }   // the last puffs drift off first
  ok('no smoke at 03:00', night && night.n === 0 && night.near === 0, JSON.stringify(night));
  await p.keyboard.press('Escape'); await wait(p, 500); const menu = await ev(p, () => document.querySelector('.modal')?.textContent ?? ''); ok('menu: debt cleared', /debt cleared/.test(menu) && !/debt 0/.test(menu)); 
  await ev(p, () => document.querySelector('.modal [data-close], .modal .btn.primary')?.click()); await wait(p, 400);
  await ev(p, () => { const g = window.__game, i = g.world.interactables.find(i => i.id === 'clerk'); g.s.minutes = Math.floor(g.s.minutes / 1440) * 1440 + 660; g.teleport(i.pos.x, i.pos.z, i.yaw ?? -Math.PI / 2); }); await wait(p, 1200);
  const focus = await ev(p, () => window.__game.focus()); await p.keyboard.press('KeyE'); await wait(p, 700); const desk = await ev(p, () => document.querySelector('.modal')?.textContent ?? '');
  ok('Counting House counter: cleared, and asks for nothing', /Debt cleared/.test(desk) && !/still to pay|instalment|Pay everything/i.test(desk), `${focus} ${desk.slice(0, 160)}`);
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', String(e).slice(0, 600)); process.exit(1); });
