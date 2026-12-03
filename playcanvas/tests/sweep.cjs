// node sweep.cjs <url> <prefix>
const { launch } = require('./browser.cjs');
const site = (n, x, z) => [n, 1, 13, x, z + 12, 0, -0.08, null, 'first'];
const SC = [
  ['town', 1, 13, 0, 12, 0, -0.1, null, 'first'], ['house', 1, 13, -29, -9, 0, -0.3, null, 'first'], ['tavern', 1, 20, -16, 11, 0, -0.1, null, 'first'],
  ['town_third', 1, 13, 0, 12, 0, -0.1, null, 'third'], ['night', 1, 22, 0, 12, 0, -0.1, null, 'first'],
  ['rain', 3, 13, 0, 12, 0, -0.1, null, 'first'], ['storm', 19, 15, 0, 12, 0, -0.1, null, 'first'], ['fog', 26, 10, 0, 60, Math.PI, -0.1, null, 'first'],
  site('whisper', 0, 118), site('raiders', 30, 86), site('thornwood', 166, -58), site('brookfield', 128, -10), site('toll', 176, 34), site('hollow', 254, -78),
  site('heath', -128, 34), site('barrows', -186, -58), site('marsh', -286, 100), site('saltway', 30, 214), site('gull', 64, 258), site('flats', -14, 366), site('cove', -90, 362),
  ['d_mill', 1, 13, 0, 0, 0, -0.1, 'mill', 'first'], ['d_chapel', 1, 13, 0, 0, 0, -0.1, 'chapel', 'first'], ['d_mine', 1, 13, 0, 0, 0, -0.1, 'mine', 'first'],
  ['d_barrow', 1, 13, 0, 0, 0, -0.1, 'barrow', 'first'], ['d_seacave', 1, 13, 0, 0, 0, -0.1, 'seacave', 'first'],
];
(async () => {
  const [url, pre] = process.argv.slice(2);
  const b = await launch();
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.goto(url); await p.waitForTimeout(8000);
  await p.evaluate(async () => { const g = window.__game; g.start('standard'); await new Promise(r => setTimeout(r, 1500)); g.s.seed = 2041; const st = document.createElement('style'); st.textContent = '.hud,.panel,#rightcol,#weapons,#log,#feed,#compass,#cross,#prompt,#boss,#target,#warn,#mode,#buffs{visibility:hidden!important}'; document.head.appendChild(st); });
  for (const [n, day, h, x, z, yaw, pitch, dun, view] of SC) {
    const info = await p.evaluate(async ([day, h, x, z, yaw, pitch, dun, view]) => {
      const g = window.__game, w = g.world;
      g.s.debt = 0; g.s.nextDueDay = 999; g.s.gameover = null; while (g.modalOpen()) g.closeModal();
      g.s.minutes = day * 1440 + h * 60;
      if (dun) { if (dun === 'mill') w.setMillMode(true); else w.setDungeon(dun); const sp = dun === 'mill' ? w.mill.spawn : w[dun].spawn; g.teleport(sp.x, sp.z, 0); }
      else { w.setDungeon(null); g.teleport(x, z, yaw); }
      g.player.pitch = pitch; g.view(view);
      await new Promise(r => setTimeout(r, 1500));
      return [w.weather, Math.round(g.player.pos.x), Math.round(g.player.pos.z), g.modalOpen(), g.s.gameover];
    }, [day, h, x, z, yaw, pitch, dun, view]);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `sw/${pre}_${n}.png` });
    console.log(n, JSON.stringify(info));
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
