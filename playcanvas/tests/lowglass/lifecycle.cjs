// The Weight of Rain, B02: one room at a time, in the real page. Needs a LOWGLASS=1 build (BUNDLE=…/game.js); OFF=…/game.js is an
// ordinary build of the same source, used to show that it opens a save made inside a room outside, losing nothing.
// TEST CELLS (labelled): two throwaway rooms are registered on the running page; doors are asked for by name, and the by-hand
// part walks to the door and presses E. Nothing else of the game's state is set except the starting save (a copy) and two pads.
//   BUNDLE=/tmp/lg/game.js OFF=/tmp/off/game.js node playcanvas/tests/lowglass/lifecycle.cjs [out.json]
const fs = require('fs'), path = require('path'), assert = require('assert');
const { transformSync } = require('esbuild');
const { launch, openPost, ev, press, saveSlot1 } = require('../playtest/session.cjs');
const ROOT = path.join(__dirname, '../../..'), FIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/lowglass-fixtures.json'), 'utf8'));
const CELL = (() => { const m = { exports: {} }; new Function('module', 'exports', transformSync(fs.readFileSync(path.join(ROOT, 'tests/lowglass_cell.ts'), 'utf8'), { loader: 'ts', format: 'cjs' }).code)(m, m.exports); return m.exports.CELL; })();
const OUT = [21, 4], out = {};
const cells = p => ev(p, ([c, at]) => {
  const L = window.__game.lowglass; L.outside.test = { at, yaw: 1 };
  const two = { ...c, id: 'Z2', name: 'Test cell two', doors: [{ ...c.doors[0], id: 'lg_cell_back', to: { room: 'Z3', pad: 'far' } }] };
  const one = { ...c, id: 'Z3', doors: [...c.doors, { ...c.doors[0], id: 'lg_cell_on', at: [5.2, 0], face: -Math.PI / 2, label: 'Onward', to: { room: 'Z2', pad: 'near' }, pad: 'far' }] };
  for (const d of [one, two]) L.rooms[d.id] = { def: d, solids: () => window.__block ? [...d.solids, window.__block] : d.solids, build: L.plain };
}, [CELL, OUT]);
const step = (p, sec) => ev(p, n => { for (let t = 0; t < n; t += 0.05) window.__game.step(0.05); }, sec);
const world = p => ev(p, () => { const g = window.__game, w = g.world, ids = w.interactables.map(i => i.id); return { room: g.lowglass.room, dungeon: w.dungeon, colliders: w.colliders.length, its: ids.length, dupes: ids.filter((x, i) => ids.indexOf(x) !== i && /^lg_/.test(x)), lg: ids.filter(x => /^lg_(?!cup$|sill$|rope$|shelf$|knock_|arch$)/.test(x)), anchors: w.lights.anchors.length, scene: w.scene.children.length - (F => F.list.filter(f => f.m.root.parent === w.scene).length + (F.gov && F.gov.m.root.parent === w.scene ? 1 : 0))(g.lowglass.play.works.foes) /* the machines that live in Z2 and Z3 stand in these cells too */, roots: w.scene.children.filter(c => /^lowglass:(?!Z0)/.test(c.name)).map(c => c.name), pos: [+(g.player.pos.x).toFixed(2), +g.player.pos.y.toFixed(2), +(g.player.pos.z).toFixed(2)], owner: g.lowglass.ctl.owner, gen: g.lowglass.ctl.generation, trouble: g.lowglass.trouble, geos: w.scene.children.length }; });
const enter = (p, room, pad) => ev(p, ([r, d]) => window.__game.lowglass.enter(r, d, 'TEST', 'test'), [room, pad]);
(async () => {
  const b = await launch(); let n = 0; const ok = m => { n++; console.log('ok   ' + m); };
  { const { p, errs } = await openPost(b, 901, { save: FIX.after }); await cells(p);
    const before = await world(p); assert.equal(before.room, null);
    // ten alternating entries: outside → one → two → one → two … ; at each, exactly one room stands
    const seen = [];
    assert(await enter(p, 'Z3', 'near')); await step(p, 1.2); seen.push(await world(p));
    for (let i = 1; i < 10; i++) { const to = i % 2 ? ['lg_cell_on', 'Z2'] : ['lg_cell_back', 'Z3']; await ev(p, id => { const g = window.__game, it = g.world.interactables.find(i => i.id === id); return g.lowglass.use(it); }, to[0]); await step(p, 1.2); const w = await world(p); assert.equal(w.room, to[1], 'entry ' + i); seen.push(w); }
    for (const w of seen) { assert.equal(w.roots.length, 1); assert.deepEqual(w.dupes, []); assert.equal(w.dungeon, 'lowglass'); assert.equal(w.owner, null); assert.equal(w.scene, before.scene + 1); }
    assert.equal(seen[9].colliders, seen[1].colliders); assert.equal(seen[8].colliders, seen[0].colliders);
    out.alternating = seen.map(w => [w.room, w.colliders, w.its, w.pos]); ok('ten alternating entries: one room stands each time, no second copy of anything to use, the same number of walls');
    // the older dungeons' coordinate tests, and the game running in here for a while
    const cl = await ev(p, () => { const w = window.__game.world, q = window.__game.player.pos; return [w.inMillArea(q), w.inChapelArea(q), w.inMineArea(q), w.inBarrowArea(q), w.inSeaCaveArea(q), w.regionAt(q).name]; });
    assert.deepEqual(cl, [false, false, false, false, false, 'Test cell two']); await step(p, 8); const s8 = await world(p); assert.equal(s8.room, 'Z2'); assert.equal(s8.dungeon, 'lowglass'); assert(Math.abs(s8.pos[1]) < 0.01);
    ok('no older dungeon claims the place, and eight seconds of play leave you standing in it');
    // a blocked arrival, a missing pad and a room that is not built: the door does nothing and you keep the room you are in
    await ev(p, () => { window.__block = { minX: 2, maxX: 4, minZ: -1, maxZ: 1, h: 2 }; }); await ev(p, () => window.__game.lowglass.use(window.__game.world.interactables.find(i => i.id === 'lg_cell_back'))); await step(p, 1.2);
    let w = await world(p); assert.equal(w.room, 'Z2'); assert.match(w.trouble, /pad "far" is blocked/); assert.equal(w.owner, null); const why = [w.trouble];
    await ev(p, () => { window.__block = null; }); for (const [r, d, re] of [['Z3', 'nowhere', /no pad "nowhere"/], ['Z5', 'x', /not built/]]) { assert.equal(await enter(p, r, d), false); w = await world(p); assert.equal(w.room, 'Z2'); assert.match(w.trouble, re); why.push(w.trouble); }
    out.refused = why; ok('a blocked target, a missing pad and an unbuilt room are refused by name; the room you are in still works');
    // stale: a load while the door is closing behind you
    await ev(p, () => { const L = window.__game.lowglass; L.ctl.request(0, 'you', 'use', 'lg_cell_back'); window.__oldGen = L.ctl.generation; L.enter('Z3', 'near', 'TEST', 'test'); });
    const stale = await ev(p, () => { const L = window.__game.lowglass; return L.ctl.take(1e9, () => true).length; }); assert.equal(stale, 0);
    // back out by hand: walk to the door and press E
    await step(p, 1.2); w = await world(p); assert.equal(w.room, 'Z3');
    await ev(p, () => { const g = window.__game, L = g.lowglass; g.player.yaw = Math.PI / 2; }); await p.keyboard.down('KeyW'); for (let i = 0; i < 40 && await ev(p, () => window.__game.focus()) !== 'lg_cell_out'; i++) await step(p, 0.1); await p.keyboard.up('KeyW');
    assert.equal(await ev(p, () => window.__game.focus()), 'lg_cell_out'); await press(p, 'KeyE'); await step(p, 1.4); w = await world(p);
    assert.equal(w.room, null); assert.equal(w.dungeon, null); assert.deepEqual(w.roots, []); assert.deepEqual(w.lg, []); assert.equal(w.colliders, before.colliders); assert.equal(w.its, before.its); assert.equal(w.anchors, before.anchors); assert.equal(w.scene, before.scene); assert(Math.hypot(w.pos[0] - OUT[0], w.pos[2] - OUT[1]) < 0.3);
    out.home = { before, after: w }; ok('walking to the door and pressing E puts you back outside; walls, lamps, things to use and shapes are exactly as before');
    // a fall while the door is closing: you wake at home, and the room never opens
    await enter(p, 'Z3', 'near'); await step(p, 0.3); await ev(p, () => { const g = window.__game; g.GS.damage(g.s, 9999, 'TEST'); }); await step(p, 3); w = await world(p); assert.equal(w.room, null); assert.equal(w.owner, null); const home = await ev(p, () => [window.__game.world.homeSpawn.x, window.__game.world.homeSpawn.z]); assert(Math.hypot(w.pos[0] - home[0], w.pos[2] - home[1]) < 1, 'home ' + w.pos);
    // and a fall inside a room
    await enter(p, 'Z3', 'near'); await step(p, 1.2); assert.equal((await world(p)).room, 'Z3'); await ev(p, () => { const g = window.__game; g.GS.damage(g.s, 9999, 'TEST'); }); await step(p, 3); w = await world(p); assert.equal(w.room, null); assert.equal(w.dungeon, null); assert.equal(w.colliders, before.colliders); assert(Math.hypot(w.pos[0] - home[0], w.pos[2] - home[1]) < 1);
    ok('a fall while a door closes, or inside a room, wakes you at home with no room left standing');
    // saving inside: the ordinary fields say outside, the room is in the annex; load it again in the same page
    await enter(p, 'Z3', 'far'); await step(p, 1.2); const msg = await saveSlot1(p); const raw = await ev(p, () => localStorage.getItem('wards-of-millbrook-slot-1')); const o = JSON.parse(raw);
    assert.deepEqual(o.extra.pos, OUT); assert.equal(o.extra.p1.y, 0); assert.deepEqual(o.extra.lowglass, { v: 1, safe: { room: 'Z3', pad: 'far' }, outside: OUT, yaw: 1 }); assert.match(o.extra.where, /^Lowglass, Test cell/); out.annex = o.extra.lowglass;
    const load = () => ev(p, () => { const g = window.__game; return g.loadFrom('1'); });
    assert(await load()); w = await world(p); assert.equal(w.room, 'Z3'); assert.deepEqual(w.pos, [1003, 0, 800]); assert.equal(await ev(p, () => localStorage.getItem('wards-of-millbrook-recovery-1')), null);
    // switch twice between a room save and an outdoor one
    await ev(p, s => localStorage.setItem('wards-of-millbrook-slot-2', s), JSON.stringify(FIX.after)); for (let i = 0; i < 2; i++) { await ev(p, () => window.__game.loadFrom('2')); w = await world(p); assert.equal(w.room, null); assert.equal(w.colliders, before.colliders); await load(); w = await world(p); assert.equal(w.room, 'Z3'); assert.equal(w.roots.length, 1); }
    ok('a save made inside opens on its pad; going back and forth between it and an outdoor save leaves nothing over');
    // annexes that cannot be used: outside, everything kept, the save as it was beside the slot
    out.bad = {}; for (const [k, lg] of Object.entries({ newer: { v: 7, safe: { room: 'Z9', pad: 'q' } }, room: { ...o.extra.lowglass, safe: { room: 'Z9', pad: 'far' } }, pad: { ...o.extra.lowglass, safe: { room: 'Z3', pad: 'gone' } }, numbers: { ...o.extra.lowglass, outside: [null, 1e9] } })) {
      const sv = JSON.stringify({ ...o, extra: { ...o.extra, lowglass: lg } }); await ev(p, s => { localStorage.removeItem('wards-of-millbrook-recovery-1'); localStorage.setItem('wards-of-millbrook-slot-1', s); }, sv); await load(); w = await world(p);
      const kept = await ev(p, () => ({ rec: localStorage.getItem('wards-of-millbrook-recovery-1'), crowns: window.__game.s.crowns, m12: window.__game.s.quests.mbx_m12.state })); assert.equal(w.room, null, k); assert.deepEqual([w.pos[0], w.pos[2]], OUT); assert.equal(kept.rec, sv); assert.equal(kept.crowns, o.s.crowns); assert.equal(kept.m12, 'done'); out.bad[k] = w.trouble; }
    ok('a newer, unknown, pad-less or broken visit opens outside with money and story whole, and keeps the save as it was');
    assert.deepEqual(errs, []); await p.close(); out.raw = raw.length;
    if (process.env.OFF) { const was = process.env.BUNDLE; process.env.BUNDLE = process.env.OFF; const b2 = await launch(), { p: q, errs: e2 } = await openPost(b2, 902, { save: o }); process.env.BUNDLE = was;
      const r = await ev(q, () => { const g = window.__game; return { lg: g.lowglass, pos: [g.player.pos.x, g.player.pos.z], rec: !!localStorage.getItem('wards-of-millbrook-recovery-auto'), crowns: g.s.crowns, dungeon: g.world.dungeon }; });
      assert.equal(r.lg, null); assert(Math.hypot(r.pos[0] - OUT[0], r.pos[1] - OUT[1]) < 0.5); assert(r.rec); assert.equal(r.crowns, o.s.crowns); assert.deepEqual(e2, []); out.off = r; await b2.close(); ok('the ordinary build opens the same save outside, with a copy of it kept'); }
  }
  await b.close(); console.log(n + ' passed'); if (process.argv[2]) { fs.mkdirSync(path.dirname(process.argv[2]), { recursive: true }); fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); }
})().catch(e => { console.error('FAIL', e.stack.slice(0, 900)); process.exit(1); });
