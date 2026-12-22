// Capture navigation geometry for route-sample.ts without writing a save or exporting a browser profile.
const fs = require('node:fs');
const { launch, openPost } = require('./session.cjs');
(async () => {
  const browser = await launch();
  try {
    const { p } = await openPost(browser, 301);
    const geometry = await p.evaluate(() => {
      const g = window.__game;
      const box = ({ minX, maxX, minZ, maxZ, h, y }) => ({ minX, maxX, minZ, maxZ, h, y });
      const floors = [...g.nav.floors.values()];
      return { floors: floors.map(({ id, area }) => ({ id, area })), boxes: floors[0].boxes.map(box),
        colliders: g.world.colliders.map(box), folk: g.folk.map(f => ({ id: f.def.id, stops: f.def.stops })), time: g.s.minutes };
    });
    fs.writeFileSync(process.argv[2], JSON.stringify(geometry));
  } finally { await browser.close(); }
})();
