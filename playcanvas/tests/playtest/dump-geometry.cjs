// Playtest pass (navmesh pilot input): the colliders, floors and doors exactly as the running game builds them, written
// as JSON for the offline pilot (tests/navmesh-pilot). Read-only.  node playcanvas/tests/playtest/dump-geometry.cjs <out>
const fs = require('fs');
const { launch, openPost, ev } = require('./session.cjs');
(async () => {
  const b = await launch();
  try {
    const { p } = await openPost(b, 501);
    const d = await ev(p, () => { const g = window.__game, r = n => +n.toFixed(3);
      return { colliders: g.world.colliders.map(c => ({ minX: r(c.minX), maxX: r(c.maxX), minZ: r(c.minZ), maxZ: r(c.maxZ), h: r(c.h), y: r(c.y ?? 0) })),
        doors: [...(g.nav.doors?.values?.() ?? [])].map(x => ({ id: x.id, floor: x.floor, box: x.box })),
        interactables: g.world.interactables.map(i => ({ id: i.id, x: r(i.pos.x), z: r(i.pos.z), r: i.radius, f: i.facing ?? null })),
        folk: g.folk.map(f => ({ id: f.def.id, stops: f.def.stops.map(s => [s.x, s.z, s.from ?? s.h ?? null]) })) }; });
    fs.writeFileSync(process.argv[2] || '/tmp/geometry.json', JSON.stringify(d));
    console.log(d.colliders.length, 'colliders', d.doors.length, 'doors', d.interactables.length, 'interactables');
  } finally { await b.close(); }
})();
