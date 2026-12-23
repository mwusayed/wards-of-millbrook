// Shared helpers for The Weight of Rain's page tests. The page's own frame loop stands aside and the test runs the clock, one
// 1/30 s frame at a time (__game.sim.frameAt, the same frame the display runs), so a slow machine changes nothing. Keys are real
// key events. `place` and `prop` are labelled FIXTURES: they set the player down or change a number for a set-up, never a result.
const fs = require('fs'), path = require('path');
const { transformSync } = require('esbuild');
const { launch, openPost, ev } = require('../playtest/session.cjs');
const ROOT = path.join(__dirname, '../../..'), FIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/lowglass-fixtures.json'), 'utf8'));
const ts = f => { const m = { exports: {} }; new Function('module', 'exports', 'require', transformSync(fs.readFileSync(path.join(ROOT, f), 'utf8'), { loader: 'ts', format: 'cjs' }).code)(m, m.exports, () => ({})); return m.exports; };
/** A way for a body of radius r between two points among boxes: half-metre cells, then corners cut. */
function way(a, b, boxes, r) {
  const C = 0.5, x0 = Math.min(a[0], b[0]) - 50, z0 = Math.min(a[1], b[1]) - 50, nx = Math.ceil((Math.max(a[0], b[0]) + 50 - x0) / C), nz = Math.ceil((Math.max(a[1], b[1]) + 50 - z0) / C), shut = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) shut[j * nx] = shut[j * nx + nx - 1] = 1; // the edge is shut, so a row never runs on into the next
  for (const [ax, bx, az, bz] of boxes) for (let j = Math.max(0, Math.floor((az - r - z0) / C)); j <= Math.min(nz - 1, Math.floor((bz + r - z0) / C)); j++) for (let i = Math.max(0, Math.floor((ax - r - x0) / C)); i <= Math.min(nx - 1, Math.floor((bx + r - x0) / C)); i++) { const x = x0 + (i + 0.5) * C, z = z0 + (j + 0.5) * C; if (Math.hypot(x - Math.max(ax, Math.min(x, bx)), z - Math.max(az, Math.min(z, bz))) < r) shut[j * nx + i] = 1; }
  const cell = p => Math.floor((p[1] - z0) / C) * nx + Math.floor((p[0] - x0) / C), near = k => { for (let d = 0; d < 5; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (!shut[k + j * nx + i]) return k + j * nx + i; return -1; }, s = near(cell(a)), t = near(cell(b)); if (s < 0 || t < 0) return null;
  const from = new Int32Array(nx * nz).fill(-1), q = [s]; from[s] = s; for (let n = 0; n < q.length && from[t] < 0; n++) { const k = q[n]; for (const d of [1, -1, nx, -nx]) { const m = k + d; if (m >= 0 && m < shut.length && !shut[m] && from[m] < 0) { from[m] = k; q.push(m); } } } if (from[t] < 0) return null;
  const at = k => [x0 + (k % nx + 0.5) * C, z0 + (Math.floor(k / nx) + 0.5) * C], pts = [b]; for (let k = t; k !== s; k = from[k]) pts.push(at(k)); pts.push(a); pts.reverse();
  const clear = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2); for (let i = 1; i < n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, z = p[1] + (q[1] - p[1]) * i / n; if (boxes.some(([ax, bx, az, bz]) => Math.hypot(x - Math.max(ax, Math.min(x, bx)), z - Math.max(az, Math.min(z, bz))) < r - 0.05)) return false; } return true; };
  const out = []; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 90); while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; } return out;
}
/** A page on the test's clock, opened on a copy of a fixture save. */
async function open(b, { save = FIX.after, seed = 910, view = null, size = null, settings = null } = {}) {
  const { p, errs } = await openPost(b, seed, { save, settings }); if (size) await p.setViewportSize(size);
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
    /** The nearest of the game's own animals or people that has seen you and is coming, within 20 m; none of the chapter's. */
    guard: true, shots: 0,
    threat: () => ev(p, () => { const g = window.__game, b = g.player.pos; if (g.lowglass.inside) return null; let best = null; for (const e of g.enemies.list) { if (!e.alive || e.external || /idle|flee|investigate/.test(e.state)) continue; const d = e.pos.distanceTo(b); if (d < 20 && (!best || d < best.d)) best = { d, kind: e.kind, state: e.state }; } return best; }),
    /** Deal with it by hand: stand, turn the view on it, reload with R, fire with the attack press. The aim is the test's; the gun, its rounds and its misses are the game's. */
    fend: async () => { for (let i = 0; i < 90; i++) { const t = await K.threat(); if (!t) return; const mag = await ev(p, () => window.__game.s.ammo.mag); if (!mag) { await K.tap('Digit1'); await K.tap('KeyR'); await K.ticks(60); if (!await ev(p, () => window.__game.s.ammo.mag)) return; continue; } if (t.d > 13) { await K.ticks(4); continue; }
      await ev(p, () => { const g = window.__game, b = g.player.pos; let e = null; for (const q of g.enemies.list) if (q.alive && !q.external && !/idle|flee|investigate/.test(q.state) && (!e || q.pos.distanceTo(b) < e.pos.distanceTo(b))) e = q; for (let k = 0; k < 6; k++) { const a = g.lowglass.h.aim().eye, c = e.center(); g.player.yaw = Math.atan2(-(c.x - a.x), -(c.z - a.z)); g.player.pitch = Math.atan2(c.y - a.y, Math.hypot(c.x - a.x, c.z - a.z)); } window.__game.sim.press('attack'); }); K.shots++; await K.ticks(14); } },
    /** Walk through the points with W held. If something soft is in the way (a person), step round it with D or A, as a player does. */
    walk: async (...via) => { await p.keyboard.down('KeyW'); let left = 99; for (const [tx, tz] of via) { left = 99; let best = 99, stuck = 0, side = 'KeyD'; for (let i = 0; i < 260 && left > 0.3; i++) { left = await ev(p, ([tx, tz]) => { const g = window.__game, L = g.lowglass, b = g.player, [x, z] = L.inside ? L.stage.local(b.pos) : [b.pos.x, b.pos.z], d = Math.hypot(tx - x, tz - z); b.yaw = Math.atan2(-(tx - x), -(tz - z)); return d; }, [tx, tz]); if (K.guard && i % 3 === 0 && await K.threat()) { await p.keyboard.up('KeyW'); await K.fend(); await p.keyboard.down('KeyW'); best = 99; stuck = 0; } if (left < best - 0.05) { best = left; stuck = 0; } else stuck++; if (stuck > 5) { await p.keyboard.down(side); await K.ticks(14); await p.keyboard.up(side); side = side === 'KeyD' ? 'KeyA' : 'KeyD'; stuck = 0; best = 99; } else if (left > 0.3) await K.ticks(left > 1 ? 4 : 1); } } await p.keyboard.up('KeyW'); await K.ticks(2); return left; },
    /** Find the way there round the walls (read from the page once, as a player reads the street) and walk it. */
    goto: async (x, z, r = 0.45) => {
      const w = await ev(p, () => { const g = window.__game, L = g.lowglass, b = g.player.pos, a = L.inside ? [1000, 800] : [0, 0]; return { me: [b.x - a[0], b.z - a[1]], boxes: g.world.colliders.filter(c => c.h > 0.55).map(c => [c.minX - a[0], c.maxX - a[0], c.minZ - a[1], c.maxZ - a[1]]) }; });
      const path = way(w.me, [x, z], w.boxes, r); if (!path) throw new Error(`no way from ${w.me.map(v => v.toFixed(1))} to ${x},${z}`); const left = await K.walk(...path); if (left > 0.6) { const m = await K.me(); throw new Error(`stopped at ${m.x.toFixed(1)},${m.z.toFixed(1)}, ${left.toFixed(1)} m short of ${x},${z}`); } return left; },
    /** E, on the thing named; fails if something else would answer. */
    use: async (id, yaw) => { if (yaw !== undefined) await K.face(yaw); const f = await ev(p, () => window.__game.focus()); if (f !== id) throw new Error(`E would act on ${f}, not ${id}: ` + JSON.stringify(await ev(p, id => { const g = window.__game, L = g.lowglass, b = g.player, it = g.world.interactables.find(k => k.id === id); return { room: L.room, at: [b.pos.x - 1000, b.pos.y, b.pos.z - 800], yaw: b.yaw, owner: L.ctl.owner, hp: g.s.hp, work: !!L.play.works?.work, action: !!b.action, it: it && [it.pos.x - 1000, it.pos.z - 800, it.radius, it.hidden, it.facing] }; }, id))); await K.tap('KeyE'); await K.ticks(1); },
    /** Click a button in the open panel by its words. */
    choose: async re => { await p.waitForTimeout(80); const t = await ev(p, s => { const b = [...document.querySelectorAll('.modal button')].find(b => new RegExp(s).test(b.textContent)); if (!b) return [...document.querySelectorAll('.modal button')].map(b => b.textContent); b.click(); return true; }, re.source); if (t !== true) throw new Error('no such choice ' + re + ' in ' + JSON.stringify(t)); await p.waitForTimeout(80); },
    panel: () => ev(p, () => document.querySelector('.modal')?.innerText ?? null),
    job: id => ev(p, id => { const q = window.__game.s.quests[id]; return q ? { stage: q.stage, state: q.state } : null; }, id),
    face: async yaw => { await ev(p, y => { window.__game.player.yaw = y; window.__game.player.pitch = 0; }, yaw); await K.ticks(2); },
    focus: () => ev(p, () => window.__game.focus()),
    said: () => ev(p, () => window.__game.feed.lines.slice(-6).map(l => l.text)),
    /** Put a labelled test room up and walk in. */
    cell: async (def, outside = [21, 4]) => { await ev(p, ([d, at]) => { const L = window.__game.lowglass; L.outside.test = { at, yaw: 1 }; L.rooms[d.id] = { def: d, solids: () => [...d.solids, ...(window.__extra ?? [])], build: L.plain }; L.enter(d.id, d.entry, 'TEST', 'test'); }, [def, outside]); await K.ticks(40); },
  };
  return K;
}
/** FIXTURE: a copy of the save with these jobs already settled, as play would have left them (steps, receipt, result, journal), and
 *  their machines with them. For looking at a later room without playing the earlier ones; the whole chapter is played elsewhere. */
const SPECS = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/sim/lowglass/data.ts'), 'utf8').match(/QUEST_SPECS[^=]*= (\[[\s\S]*?\n\]);/)[1].replace(/,\s*\]/, ']')), MACH = { LG01: { PU01: 1 }, LG02: { PU02: 3 }, LG03: { PU03: 3 }, LG04: { PU04: 1 }, LG05: { PU05: 1 }, LG06: { PU06: 1, H7: 3 }, LG07: { PU07: 15 }, LG08: { PU08: 3 }, LG09: { PU09: 7 }, LS03: { PU10: 1 }, LS04: { PU11: 1 }, LS06: { PU12: 1 } };
function done(ids, more = {}, minutes = null) { const v = JSON.parse(JSON.stringify(FIX.after)), f = v.s.story.flags, day = Math.floor(v.s.minutes / 1440); for (const id of ids) { const q = SPECS.find(k => k.id === id); for (let i = 0; i < q.steps; i++) f[`lg:step:${id}:${i}`] = day; f['lg:paid:' + id] = day; if (q.fact) f['lg:fact:' + q.fact] = day; for (const [k, n] of Object.entries(MACH[id] ?? {})) f['lg:mechanism:' + k] = n; v.s.quests[q.key] = { stage: q.steps, state: 'done', startDay: day, doneDay: day }; }
  if (ids.includes('LG02')) f['lg:foe:Z1:H1'] = 2; if (ids.includes('LG06')) f['lg:foe:Z5:H7'] = 2; Object.assign(f, more); if (minutes !== null) v.s.minutes = day * 1440 + minutes; return v; }
const MAIN = ['LG01', 'LG02', 'LG03', 'LG04', 'LG05', 'LG06', 'LG07', 'LG08', 'LG09', 'LG10'];
module.exports = { launch, ev, ts, open, FIX, ROOT, done, MAIN, way };
