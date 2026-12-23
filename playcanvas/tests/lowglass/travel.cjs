// The Weight of Rain, C01 in the page: the lip catch and the fixed line with real keys, in both cameras. Needs a LOWGLASS=1 build.
//   BUNDLE=/tmp/lgon/game.js node playcanvas/tests/lowglass/travel.cjs <outdir>
const fs = require('fs'), path = require('path'), assert = require('assert');
const { launch, open, ev, ts } = require('./kit.cjs');
const GYM = ts('tests/lowglass_cell.ts').GYM, DIR = process.argv[2] || '/tmp/lg-travel', out = {};
(async () => {
  fs.mkdirSync(DIR, { recursive: true }); const b = await launch(); let n = 0; const ok = m => { n++; console.log('ok   ' + m); };
  /** Run at the block from 2.1 m out, jump, tap jump again after `wait` ticks. */
  const leap = async (K, x, from, yaw, wait) => { await K.place(x, from, yaw); await K.prop('stamina', 60); await K.ticks(2); await K.down('KeyW'); await K.tap('Space', 2); await K.ticks(wait); const before = await K.me(); await K.tap('Space', 1); const at = await K.me(); await K.up('KeyW'); return { before, at }; };
  for (const view of ['first', 'third']) {
    const K = await open(b, { view }); await K.cell(GYM); assert.equal((await K.me()).room, 'Z1');
    // caught: jump early enough to be past the top of the arc and near the edge
    let hit = null; for (const wait of [11, 12, 13, 14]) { const r = await leap(K, 2.5, 0.05, 0, wait); if (r.at.phase === 'acquire') { hit = { wait, ...r }; break; } await K.ticks(40); }
    assert(hit, 'no catch'); await K.shot(path.join(DIR, `lip-${view}-1-hold.png`)); await K.ticks(4); await K.shot(path.join(DIR, `lip-${view}-2-pull.png`)); await K.ticks(14); let m = await K.me(); await K.shot(path.join(DIR, `lip-${view}-3-stand.png`));
    assert.equal(m.owner, null); assert.equal(m.y, 1.1); assert(m.ground); assert(m.z < -2.3); out['caught ' + view] = { ...hit, end: m };
    // the same leap looking away: no catch, nothing spent, an ordinary fall
    const s0 = 60, miss = await leap(K, 2.5, 0.05, 1.2, hit.wait); await K.ticks(25); m = await K.me(); assert.equal(miss.at.phase, null); assert(m.stamina >= s0 - 0.01, 'spent ' + m.stamina); assert.equal(m.y, 0); out['missed ' + view] = { ...miss, end: m };
    // a wall behind the lip: refused in words, nothing spent
    const w = await leap(K, 7.5, 0.05, 0, hit.wait); assert.equal(w.at.phase, null); assert(w.at.stamina >= s0 - 0.01); await K.ticks(25); m = await K.me(); assert.equal(m.y, 0); assert((await K.said()).some(t => /Something is in the way/.test(t))); out['walled ' + view] = { ...w, end: m };
    ok(`${view} person: a lip is caught and climbed from the right side; looking away, or with a wall behind it, you fall and spend nothing`);
    // the line, by the windlass, there and back, with no stamina and no mana
    await K.place(-8, 3.4, -Math.PI / 2); await K.prop('mana', 0); await K.ticks(2); assert.equal(await ev(K.p, () => window.__game.focus()), 'lg_line_gym_a'); await K.tap('KeyE'); m = await K.me(); assert.equal(m.phase, 'acquire');
    await K.ticks(40); await K.shot(path.join(DIR, `line-${view}-1-crank.png`)); await K.ticks(60); await K.shot(path.join(DIR, `line-${view}-2-ride.png`)); m = await K.me(); assert.equal(m.phase, 'committed'); assert(m.y > 0.05); await K.ticks(30); m = await K.me(); assert.equal(m.owner, null); assert(Math.abs(m.x + 1) < 0.01 && Math.abs(m.z - 3) < 0.01); out['line ' + view] = m;
    await K.place(-1, 3, Math.PI / 2); await K.ticks(2); assert.equal(await ev(K.p, () => window.__game.focus()), 'lg_line_gym_b'); await K.tap('KeyE'); await K.ticks(125); m = await K.me(); assert(Math.abs(m.x + 8) < 0.01); ok(`${view} person: the windlass carries you over and back for nothing`);
    assert.deepEqual(K.errs, []); await K.p.close();
  }
  { const K = await open(b, { view: 'first' }); await K.cell(GYM); const start = async () => { await K.place(-8, 3, -Math.PI / 2); await K.ticks(2); await K.tap('KeyE'); }; let m;
    // walking away lets go; so does a menu; so does the window losing focus
    await start(); await K.ticks(30); await K.tap('KeyS', 2); m = await K.me(); assert.equal(m.owner, null); assert((await K.said()).some(t => /You let go\. Nothing spent/.test(t)));
    await start(); await K.ticks(20); await K.tap('Escape'); await K.p.waitForTimeout(150); await K.tap('Escape'); await K.p.waitForTimeout(150); await K.ticks(3); m = await K.me(); assert.equal(m.owner, null, 'menu');
    await start(); await K.ticks(20); await ev(K.p, () => window.dispatchEvent(new Event('blur'))); await K.ticks(2); m = await K.me(); assert.equal(m.owner, null, 'blur'); ok('walking away, a menu or losing the window lets go of the windlass; nothing is spent');
    // halfway across someone steps into the landing, or a gate drops: back to a clear end
    await start(); await K.ticks(90 + 7); m = await K.me(); assert.equal(m.phase, 'committed'); await ev(K.p, () => { const L = window.__game.lowglass; L.stage.setSolid({ minX: -1.4, maxX: -0.6, minZ: 2.6, maxZ: 3.4, h: 2 }, true); }); await K.ticks(2); m = await K.me(); assert.equal(m.owner, null); assert(Math.abs(m.x + 8) < 0.01, 'x ' + m.x); assert.equal(m.y, 0); out.blockedHalfway = { m, said: await K.said() };
    ok('a landing blocked on the way puts you back on the clear end, on your feet'); await K.ticks(5); await ev(K.p, () => { const L = window.__game.lowglass; for (const k of [...L.stage.live.boxes.keys()]) if (k.minX === -1.4) L.stage.setSolid(k, false); });
    // too tired for a lip: said, and nothing taken; then a fall on the line, and a save on it
    let tired = false; for (let i = 0; i < 4 && !tired; i++) { await K.place(2.5, 0.05, 0); await K.prop('stamina', 0); await K.prop('staminaLocked', true); await K.down('KeyW'); await K.tap('Space', 2); await K.ticks(11 + i); await K.tap('Space', 1); await K.up('KeyW'); m = await K.me(); assert.equal(m.phase, null); tired = (await K.said()).some(t => /too winded/.test(t)); await K.ticks(30); } assert(tired); await K.prop('staminaLocked', false); ok('too winded for the lip: it says so and takes nothing');
    await start(); await K.ticks(100); assert.equal((await K.me()).phase, 'committed'); const v = await ev(K.p, () => { const g = window.__game; g.saveTo('2'); return JSON.parse(localStorage.getItem('wards-of-millbrook-slot-2')).extra; }); assert.deepEqual(v.pos, [21, 4]); assert.equal(v.p1.y, 0); assert.equal(v.lowglass.safe.pad, 'near'); out.savedOnLine = v.lowglass;
    await ev(K.p, () => window.__game.GS.damage(window.__game.s, 9999, 'TEST')); await K.ticks(90); m = await K.me(); assert.equal(m.room, null); assert.equal(m.owner, null); assert.equal(m.y, 0); ok('a save on the line keeps the last pad, not the middle of the air; a fall on it wakes you at home, free to move');
    assert.deepEqual(K.errs, []); await K.p.close(); }
  await b.close(); fs.writeFileSync(path.join(DIR, 'travel.json'), JSON.stringify(out, null, 1)); console.log(n + ' passed');
})().catch(e => { console.error('FAIL', e.stack.slice(0, 900)); process.exit(1); });
