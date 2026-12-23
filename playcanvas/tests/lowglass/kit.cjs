// Shared helpers for The Weight of Rain's page tests. The page's own frame loop stands aside and the test runs the clock, one
// 1/30 s frame at a time (__game.sim.frameAt, the same frame the display runs), so a slow machine changes nothing. Keys are real
// key events. `place` and `prop` are labelled FIXTURES: they set the player down or change a number for a set-up, never a result.
const fs = require('fs'), path = require('path');
const { transformSync } = require('esbuild');
const { launch, openPost, ev } = require('../playtest/session.cjs');
const ROOT = path.join(__dirname, '../../..'), FIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/lowglass-fixtures.json'), 'utf8'));
const ts = f => { const m = { exports: {} }; new Function('module', 'exports', 'require', transformSync(fs.readFileSync(path.join(ROOT, f), 'utf8'), { loader: 'ts', format: 'cjs' }).code)(m, m.exports, () => ({})); return m.exports; };
/** A page on the test's clock, opened on a copy of a fixture save. */
async function open(b, { save = FIX.after, seed = 910, view = null, size = null } = {}) {
  const { p, errs } = await openPost(b, seed, { save }); if (size) await p.setViewportSize(size);
  const warns = []; p.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') warns.push(m.text().slice(0, 200)); });
  await ev(p, v => { const g = window.__game; g.sim.setExternalClock(true); window.__ts = 0; g.sim.frameAt(0, false); window.__frames = (n, draw) => { for (let i = 0; i < n; i++) { window.__ts += 1000 / 30; g.sim.frameAt(window.__ts, draw && i === n - 1); } }; if (v) g.player.view = v; }, view);
  const K = {
    p, errs, warns,
    ticks: (n, draw = false) => ev(p, ([n, d]) => window.__frames(n, d), [n, draw]),
    down: c => p.keyboard.down(c), up: c => p.keyboard.up(c),
    tap: async (c, n = 1) => { await p.keyboard.down(c); await K.ticks(n); await p.keyboard.up(c); },
    shot: async f => { await K.ticks(1, true); fs.mkdirSync(path.dirname(f), { recursive: true }); await p.screenshot({ path: f }); },
    /** FIXTURE: stand at a room point, looking along yaw. */
    place: (x, z, yaw = 0, y = 0) => ev(p, ([x, z, yaw, y]) => { const g = window.__game, q = g.lowglass.stage.point(x, z), b = g.player; b.pos.set(q.x, y, q.z); b.vy = 0; b.yaw = yaw; b.pitch = 0; b.onGround = true; }, [x, z, yaw, y]),
    prop: (k, v) => ev(p, ([k, v]) => { window.__game.s[k] = v; }, [k, v]),
    me: () => ev(p, () => { const g = window.__game, L = g.lowglass, b = g.player, [x, z] = L.inside ? L.stage.local(b.pos) : [b.pos.x, b.pos.z]; return { x: +x.toFixed(3), y: +b.pos.y.toFixed(3), z: +z.toFixed(3), vy: +b.vy.toFixed(2), ground: b.onGround, owner: L.ctl.owner, phase: L.travel.phase, stamina: +g.s.stamina.toFixed(2), mana: +g.s.mana.toFixed(2), kcal: +g.s.needs.calories.toFixed(2), room: L.room, trouble: L.trouble }; }),
    /** Walk to a point with W held, steering the way a mouse does (the look is set toward the next point each few ticks). `via` are
     *  the corners on the way. Room metres inside, world metres outside. Returns how far off it stopped. */
    walk: async (...via) => { await p.keyboard.down('KeyW'); let left = 99; for (const [tx, tz] of via) { left = 99; for (let i = 0; i < 160 && left > 0.3; i++) { left = await ev(p, ([tx, tz]) => { const g = window.__game, L = g.lowglass, b = g.player, [x, z] = L.inside ? L.stage.local(b.pos) : [b.pos.x, b.pos.z], d = Math.hypot(tx - x, tz - z); b.yaw = Math.atan2(-(tx - x), -(tz - z)); return d; }, [tx, tz]); if (left > 0.3) await K.ticks(left > 1 ? 4 : 1); } } await p.keyboard.up('KeyW'); await K.ticks(2); return left; },
    face: async yaw => { await ev(p, y => { window.__game.player.yaw = y; window.__game.player.pitch = 0; }, yaw); await K.ticks(2); },
    focus: () => ev(p, () => window.__game.focus()),
    said: () => ev(p, () => window.__game.feed.lines.slice(-6).map(l => l.text)),
    /** Put a labelled test room up and walk in. */
    cell: async (def, outside = [21, 4]) => { await ev(p, ([d, at]) => { const L = window.__game.lowglass; L.outside.test = { at, yaw: 1 }; L.rooms[d.id] = { def: d, solids: () => [...d.solids, ...(window.__extra ?? [])], build: L.plain }; L.enter(d.id, d.entry, 'TEST', 'test'); }, [def, outside]); await K.ticks(40); },
  };
  return K;
}
module.exports = { launch, ev, ts, open, FIX, ROOT };
