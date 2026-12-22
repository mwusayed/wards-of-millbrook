// Two interface checks from the 22 Dec 2026 pass.   Run: node playcanvas/tests/ui.cjs      (BUNDLE=… for another build)
//   title  every title-screen button is on screen in short windows (or can be scrolled to), and the version is the build's
//   debt   once the debt is paid the clock card says so, and asks for nothing more
//   face   two people side by side: E speaks to the one being faced, not merely the nearest (FIXTURE: placed by hand)
const { launch, newPage, URL } = require('./browser.cjs'), { openPost, ev, FIX, KEY } = require('./playtest/session.cjs');
let bad = 0; const ok = (name, pass, info) => { console.log(pass ? 'ok  ' : 'FAIL', name, info ?? ''); if (!pass) bad++; };
(async () => {
  const b = await launch();
  for (const [width, height] of [[1366, 625], [1272, 540], [640, 360]]) {
    const p = await newPage(b, { viewport: { width, height } });
    await p.addInitScript(([k, s]) => localStorage.setItem(k, s), [KEY, JSON.stringify(FIX.free)]);
    await p.goto(URL); await p.waitForFunction(() => window.__game && document.querySelector('#go'), null, { timeout: 120000 }); await p.waitForTimeout(400);
    const r = await ev(p, () => { const side = document.querySelector('#intro .tside'), bs = [...document.querySelectorAll('#intro .tbtn')], out = [];
      for (const x of bs) { x.scrollIntoView({ block: 'nearest' }); const q = x.getBoundingClientRect(); if (q.top < 0 || q.bottom > innerHeight + 1) out.push(x.id); }
      side.scrollTop = 0; return { n: bs.length, out, ver: document.querySelector('.tver').textContent, build: window.__autoplay.build.game }; });
    ok(`title ${width}x${height}: all ${r.n} buttons reachable`, r.n >= 6 && !r.out.length, r.out.join());
    ok(`title ${width}x${height}: shows the build's version`, r.ver.startsWith(`v${r.build} `), r.ver); await p.close();
  }
  const { p, errs } = await openPost(b, 900);
  const card = () => ev(p, () => { window.__game.step(0.2); return [...document.querySelectorAll('div')].filter(x => !x.children.length && /Debt|more due|Paid up|missed/.test(x.textContent) && x.offsetParent).map(x => x.textContent); });
  await p.waitForTimeout(400); const paid = await card(); await ev(p, () => { window.__game.s.debt = 120; }); await p.waitForTimeout(400); const owing = await card(); await ev(p, () => { window.__game.s.debt = 0; });
  ok('debt: cleared', paid.join('|') === 'Debt cleared', paid.join('|')); ok('debt: still owing (FIXTURE), as before', owing.some(x => x === 'Debt to Aldric Voss: 120') && owing.some(x => /due by end of day|Paid up until/.test(x)), owing.join('|'));
  const f = await ev(p, () => { const g = window.__game; g.teleport(0, 14, 0); const [a, c] = g.folk.filter(x => x.present), P = g.player.pos;
    g.folk.forEach(x => { if (x !== a && x !== c && x.pos.distanceTo(P) < 4) x.pos.x += 60; });
    a.pos.set(P.x, 0, P.z - 1.9); c.pos.set(P.x + 0.9, 0, P.z + 0.9); const id = x => 'folk:' + x.def.id;
    g.player.yaw = 0; const ahead = g.focus() === id(a); g.player.yaw = Math.PI; const turned = g.focus() === id(c); c.pos.z += 9; return { ahead, turned, alone: g.focus() === id(a) }; });
  ok('face: the person ahead, though another is nearer', f.ahead); ok('face: turned round, the other one', f.turned); ok('face: someone behind you, alone, can still be spoken to', f.alone); ok('no page errors', !errs.length);
  await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})();
