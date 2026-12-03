// P08 audit tool: dump the runtime resident registry and world geometry from the built game (read-only).
// The game is served through request routing (tests/serve-route.cjs); nothing is changed or saved.
// Run: node playcanvas/audit/p08/tools/dump-world.cjs  → playcanvas/audit/p08/world.json
const fs = require('fs'), path = require('path');
const { launch, URL, newPage } = require('../../../tests/browser.cjs');
const OUT = process.env.OUT || path.join(__dirname, '..', 'world.json');
(async () => {
  const browser = await launch();
  const p = await newPage(browser);
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  await p.goto(URL);
  await p.waitForFunction(() => window.__game && window.__game.folk && window.__game.world, null, { timeout: 120000 });
  // a fresh game (no save is written by this script), then one rendered frame so presence flags settle
  await p.evaluate(() => { localStorage.removeItem('wards-of-millbrook-save-v1'); window.__game.start('standard'); });
  await p.waitForTimeout(1500);
  const data = await p.evaluate(() => {
    const g = window.__game, w = g.world, r2 = v => Math.round(v * 100) / 100;
    const v3 = v => v ? { x: r2(v.x), y: r2(v.y), z: r2(v.z) } : null;
    return {
      hour: g.GS.hour(g.s), day: g.GS.day(g.s), weather: g.GS.today(g.s).weather, event: g.GS.today(g.s).event,
      folk: g.folk.map(t => ({
        id: t.def.id, name: t.def.name, region: t.def.region || 'town', faction: t.def.faction || null, prop: t.def.prop || null,
        speed: t.def.speed || 1.6, scale: t.def.look.scale || 1, robe: !!t.def.look.robe, fidgets: t.def.fidgets || null,
        lines: t.def.lines.length, about: !!t.def.about, present: t.present,
        stops: t.def.stops.map(s => ({ x: r2(s.x), z: r2(s.z), from: s.from, to: s.to, clip: s.clip, face: s.face === undefined ? null : r2(s.face), via: s.via || null, onBench: !!s.onBench })),
      })),
      buildings: w.buildings.map(b => ({ name: b.name, minX: r2(b.minX), maxX: r2(b.maxX), minZ: r2(b.minZ), maxZ: r2(b.maxZ), roofY: r2(b.roof.position.y) })),
      colliders: w.colliders.map(b => [r2(b.minX), r2(b.maxX), r2(b.minZ), r2(b.maxZ), r2(b.h)]),
      interactables: w.interactables.map(i => ({ id: i.id, x: r2(i.pos.x), z: r2(i.pos.z), radius: i.radius, label: i.label, anim: i.anim, facing: i.facing === undefined ? null : r2(i.facing), seat: v3(i.seat), hidden: !!i.hidden })),
      places: Object.fromEntries(Object.entries(w.places || {}).map(([k, v]) => [k, v3(v)])),
      showerPos: v3(w.showerPos),
    };
  });
  data.pageErrors = errors;
  fs.writeFileSync(OUT, JSON.stringify(data));
  console.log(`folk ${data.folk.length}, buildings ${data.buildings.length}, colliders ${data.colliders.length}, interactables ${data.interactables.length}, places ${Object.keys(data.places).length}, errors ${errors.length} → ${OUT}`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
