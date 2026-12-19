// N03: the Charter slice played in the real game, from a real post-game save.
// The save is tests/fixtures/charter-post-v5.json ("free": the true ending, after the ending screen's "continue"), made by
// a seeded auto-play run of the candidate-5 build (narrative/tools/capture_post_save.cjs). It goes into the browser's
// save slot before the page loads and is opened with the title screen's own Continue button. The slice's world objects
// are used with the interact key (E) from a spot beside each one, so the test also shows E picks that object and not a
// neighbour; every conversation choice is pressed as a button in the real talk window, final choices twice.
// FIXTURE SETUP (labelled): the player is moved with the teleport hook (walking is not what this tests); time passes by
// stepping the game (waiting), with the body's needs topped up during long waits; a conversation opens through the
// talkTo hook (the same openTalk the E key calls next to a person). Route B also starts with no crowns.
// Run: node playcanvas/tests/charter.cjs [outDir]       (BUNDLE=… for another build; SHOTS=0 to skip screenshots)
const fs = require('fs'), path = require('path');
const { launch, URL, newPage } = require('./browser.cjs');
const OUT = process.argv[2] || '/home/claude/evidence/n03';
const SHOTS = process.env.SHOTS !== '0';
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, '../../tests/fixtures/charter-post-v5.json'), 'utf8'));
const KEY = 'wards-of-millbrook-save-v1';

async function open(b, saveStr, seed) {
  const p = await newPage(b, { viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await p.addInitScript(([sd, save, key]) => {
    let a = sd >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { if (!sessionStorage.getItem('charter-loaded')) { localStorage.removeItem('wards-autoplay-memory'); localStorage.setItem(key, save); sessionStorage.setItem('charter-loaded', '1'); } } catch { }
  }, [seed, saveStr, KEY]);
  await p.goto(URL); await p.waitForFunction(() => window.__game && window.__game.S, null, { timeout: 120000 });
  await p.evaluate(async () => {
    const g = window.__game; (document.querySelector('#go'))?.click(); await new Promise(r => setTimeout(r, 1500));
    const st = document.createElement('style'); st.id = 'shotcss'; st.textContent = '#crosshair,#autoplay-banner,.toast{display:none!important}'; document.head.append(st);
    const H = window.__ch = {};
    const C = () => g.S.flag;   // story flags through the game's own reader
    H.top = () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; n.bladder = 0; n.bowel = 0; };
    H.calm = () => { let k = 0; while (g.modalOpen() && k++ < 5) g.closeModal(); };
    H.steps = n => { for (let i = 0; i < n; i++) { if (i % 300 === 0) { H.top(); H.calm(); } g.step(0.1); } };
    H.state = q => g.s.quests[q] ? `${g.s.quests[q].state}:${g.s.quests[q].stage}` : 'none';
    H.flags = () => Object.fromEntries(Object.entries(g.s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
    H.lastLog = () => g.s.log[g.s.log.length - 1]?.text ?? '';
    H.press = () => { H.calm(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true })); g.step(0.1); g.step(0.1); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', bubbles: true })); for (let i = 0; i < 20; i++) g.step(0.1); H.calm(); };
    H.talk = id => { H.calm(); g.talkTo(id); return g.modalOpen(); };
    H.holster = () => { if (!g.holstered()) { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', bubbles: true })); g.step(0.1); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyH', bubbles: true })); g.step(0.1); } return g.holstered(); };
    H.buttons = () => [...document.querySelectorAll('[data-story]')].map(b => b.textContent.trim());
    H.line = () => document.querySelector('.doc')?.textContent ?? '';
    H.click = part => { const b = [...document.querySelectorAll('[data-story]')].find(x => x.textContent.includes(part)); if (!b) return null; b.click(); return H.line(); };
    H.visible = n => !!g.world.scene.getObjectByName(n)?.visible;
    H.hidden = id => g.world.interactables.find(i => i.id === id)?.hidden;
    H.holster();                    // in town with the revolver put away, as a player would talk to people
  });
  return { p, errs };
}
const ev = (p, fn, arg) => p.evaluate(fn, arg);
/** Wait (step the game) until day d, hour h. In slices, so the page stays responsive. */
async function until(p, d, h) {
  for (let k = 0; k < 200; k++) {
    const left = await ev(p, ([d, h]) => { const g = window.__game, tgt = d * 1440 + h * 60; if (g.s.minutes >= tgt) return 0; window.__ch.steps(Math.min(3000, Math.ceil((tgt - g.s.minutes) * 10))); return tgt - g.s.minutes; }, [d, h]);
    if (left <= 0) return;
  }
  throw new Error(`clock did not reach day ${d} ${h}:00`);
}
const day = p => ev(p, () => window.__game.GS.day(window.__game.s));
const hour = p => ev(p, () => window.__game.GS.hour(window.__game.s));
/** Stand beside a world object (its spot, 0.3 m further out) facing it, and press E. Returns what was logged. */
async function use(p, id, shotDir, shotName) {
  return ev(p, ([id]) => {
    const g = window.__game, it = g.world.interactables.find(i => i.id === id); if (!it) return { err: 'no ' + id };
    if (it.hidden) return { err: id + ' is hidden' };
    g.teleport(it.pos.x + 0.3 * Math.sin(it.facing ?? 0), it.pos.z + 0.3 * Math.cos(it.facing ?? 0), it.facing ?? 0);
    const last = g.s.log[g.s.log.length - 1]; window.__ch.press();   // the log keeps 120 lines: find what came after the last one
    return { logged: g.s.log.slice(g.s.log.lastIndexOf(last) + 1).map(l => l.text) };
  }, [id]);
}
async function shot(p, name, cam) {
  if (!SHOTS) return;
  const back = await ev(p, c => { const g = window.__game, was = { x: g.player.pos.x, z: g.player.pos.z, yaw: g.player.yaw }; window.__ch.calm(); g.teleport(c.x, c.z, Math.atan2(-(c.tx - c.x), -(c.tz - c.z))); g.player.pitch = c.pitch ?? -0.25; g.view('first');
    document.getElementById('shotcss').textContent = '.hud,#hud,.panel,#rightcol,#weapons,#log,#feed,#compass,#minimap,#crosshair,#autoplay-banner,.toast,#hitarc,#prompt,.prompt{display:none!important}'; return was; }, cam);
  await p.waitForTimeout(900);
  await p.screenshot({ path: path.join(OUT, name + '.png') });
  await ev(p, w => { document.getElementById('shotcss').textContent = '#crosshair,#autoplay-banner,.toast{display:none!important}'; window.__game.teleport(w.x, w.z, w.yaw); }, back);
}
/** Talk to someone and press a button (twice for a final choice). Returns the line shown after. */
async function talk(p, npc, part, final = false) {
  return ev(p, ([npc, part, final]) => {
    const H = window.__ch; if (!H.talk(npc)) return { err: 'no talk window with ' + npc };
    const offered = H.buttons(); let line = H.click(part);
    if (line === null) { H.calm(); return { err: `no "${part}" with ${npc}`, offered }; }
    let first = null;
    if (final) { first = { line, decided: JSON.stringify(H.flags()) }; line = H.click(part); }
    const out = { line, first, offered }; H.calm(); return out;
  }, [npc, part, final]);
}

const results = [];
const check = (route, name, ok, detail) => { results.push({ route, name, ok: !!ok, detail }); console.log(`${ok ? 'ok  ' : 'FAIL'} [${route}] ${name}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 600)}`); };
const must = (r, route, name) => { const ok = r && !r.err; check(route, name, ok, r); return r; };

/** Route A: hearth original; keep at home; Yara's statement; publish; Tolan amends; staged settlement; barter. */
async function routeA(b) {
  const R = 'A';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 101);
  const start = await ev(p, () => { const g = window.__game, s = g.s; return { day: g.GS.day(s), min: s.minutes, crowns: s.crowns, debt: s.debt, ember: s.story.ember, censer: s.story.censer, ending: g.S.ending(s).id, base: JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), inv: JSON.stringify(s.inventory) }; });
  check(R, 'the real post-game save opens with Continue', Math.abs(start.min - FIX.free.s.minutes) < 30 && start.debt === 0, start);
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_receipt', 'mbx_notice', 'mbx_toolmark', 'mbx_shelf'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'town', x: 0, z: 6 }, { floor: 'town', x, z }); return { id, ok: r.ok, reason: r.reason ?? null, length: r.ok ? Math.round(r.length) : null }; }); });
  check(R, "each object's standing spot can be walked to from the square (the town's own route finder)", walk.every(w => w.ok), walk);
  const d0 = start.day;
  await until(p, d0, Math.min(23, (await hour(p)) + 1));
  check(R, 'free play is noted, nothing starts the same day', (await ev(p, () => window.__ch.state('mbx_m01'))) === 'none' && (await ev(p, () => window.__game.S.flag(window.__game.s, 'mbx:fp'))) === d0, await ev(p, () => window.__ch.flags()));
  // ── M01 ──
  await until(p, d0 + 1, 7);
  check(R, 'M01 starts the next morning', (await ev(p, () => window.__ch.state('mbx_m01'))) === 'active:0', await ev(p, () => window.__ch.state('mbx_m01')));
  if (SHOTS) await shot(p, 'A01-receipt-by-hearth', { x: -32.2, z: -8.6, tx: -33.62, tz: -7.45, pitch: -0.55 });
  let u = must(await use(p, 'mbx_receipt'), R, 'E by the hearth picks the receipt');
  check(R, 'the receipt reads, and M01 moves on', /municipal repair receipt/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_m01'))) === 'active:1', u);
  check(R, 'the receipt is gone from the floor', !(await ev(p, () => window.__ch.visible('mbx_receipt'))) && (await ev(p, () => window.__ch.hidden('mbx_receipt'))), null);
  if (SHOTS) await shot(p, 'A02-notice-on-post', { x: 8.9, z: -2.6, tx: 6.8, tz: -4.0, pitch: -0.12 });
  u = must(await use(p, 'mbx_notice'), R, 'E at the board post picks the old notice');
  check(R, 'the seal matches, and M01 asks for the clerk', /seal on the receipt matches/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_m01'))) === 'active:2', u);
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'Tolan registers the receipt');
  const before = await ev(p, () => JSON.stringify({ f: window.__game.s.story.flags, q: window.__game.s.quests, c: window.__game.s.crowns }));
  const pv1 = await talk(p, 'tolan', 'keep it at home and file a copy'), pv2 = await talk(p, 'tolan', 'goes into public custody');
  const after = await ev(p, () => JSON.stringify({ f: window.__game.s.story.flags, q: window.__game.s.quests, c: window.__game.s.crowns }));
  check(R, 'both custody previews show what happens and change nothing', /Nothing is written yet/.test(pv1.line) && /Nothing is written yet/.test(pv2.line) && before === after, { pv1: pv1.line?.slice(0, 120), pv2: pv2.line?.slice(0, 120) });
  const kept = await talk(p, 'tolan', 'Keep it at home. File', true);
  check(R, 'a final choice asks to be pressed again before anything is written', /cannot be undone/.test(kept.first?.line) && !/mbx:d:mbx_m01/.test(kept.first?.decided ?? ''), kept.first);
  check(R, 'kept at home: acknowledged, and M01 is done', /Copy filed/.test(kept.line) && (await ev(p, () => window.__ch.state('mbx_m01'))) === 'done:4' && /hearth catches/.test((await ev(p, () => window.__game.s.log.slice(-6).map(l => l.text).join(' ')))), kept);
  // ── M02 ──
  await until(p, d0 + 2, 9);
  const m01later = await ev(p, () => ({ shown: window.__game.S.flag(window.__game.s, 'mbx:c:m01') > 0, kept: window.__ch.visible('mbx_receipt_kept'), m02: window.__ch.state('mbx_m02') }));
  check(R, 'next morning: the Spire clerk comes for the receipt, the kept copy lies on the counter, and M02 has begun', m01later.shown && m01later.kept && m01later.m02 === 'active:0', m01later);
  if (SHOTS) await shot(p, 'A03-receipt-kept-on-counter', { x: -32.6, z: -4.2, tx: -34.15, tz: -4.85, pitch: -0.5 });
  must(await talk(p, 'brannic', 'wage entry'), R, 'Brannic: the wage entry');
  must(await talk(p, 'dorran', 'tool checkout'), R, 'Dorran: the tool checkout');
  check(R, 'M02 asks about the third hour', (await ev(p, () => window.__ch.state('mbx_m02'))) === 'active:1', null);
  await until(p, d0 + 2, 13);
  must(await talk(p, 'yara', 'how long someone'), R, 'Yara gives times without names');
  u = must(await use(p, 'mbx_notice'), R, 'E at the post pins the shift');
  check(R, 'the timeline is up and M02 asks for Brannic', /pin the shift up/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_m02'))) === 'active:3', u);
  const c1 = await ev(p, () => window.__game.s.crowns);
  const pub = must(await talk(p, 'brannic', 'Publish the correction', true), R, 'Brannic publishes the correction');
  const c2 = await ev(p, () => window.__game.s.crowns);
  check(R, 'M02 done, the 24-crown fee paid once, the correction posted', (await ev(p, () => window.__ch.state('mbx_m02'))) === 'done:4' && c2 - c1 === 24 && (await ev(p, () => window.__ch.visible('mbx_notice_posted'))), { c1, c2, line: pub.line });
  // ── T01 ──
  must(await talk(p, 'tolan', 'page that bothers him'), R, 'Tolan offers The Correct Copy');
  must(await talk(p, 'brannic', 'original well-winch note'), R, 'Brannic shows the original note');
  if (SHOTS) await shot(p, 'A04-winch-mark', { x: 2.4, z: 0.8, tx: 0.98, tz: 0, pitch: -0.1 });
  u = must(await use(p, 'mbx_toolmark'), R, 'E at the well post picks the winch mark, not the well');
  check(R, 'the mark reads and T01 asks to go back to Tolan', /H\. 14/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_t01'))) === 'active:1', u);
  must(await talk(p, 'tolan', 'Here is the original'), R, 'Tolan compares the pages');
  const c3 = await ev(p, () => window.__game.s.crowns);
  must(await talk(p, 'tolan', 'Amend it in your own hand', true), R, 'Tolan amends it himself');
  check(R, 'T01 done, the 11-crown fee paid once', (await ev(p, () => window.__ch.state('mbx_t01'))) === 'done:3' && (await ev(p, () => window.__game.s.crowns)) - c3 === 11, null);
  // ── T02 ──
  must(await talk(p, 'tolan', 'Anything else the margins'), R, 'Tolan offers An Error in Someone\'s Favor');
  must(await talk(p, 'tolan', 'Show me the two entries'), R, 'the two entries, reconciled');
  must(await talk(p, 'sera', 'going to buy'), R, 'Sera: the lamp oil');
  check(R, 'the Watch claim read earlier on the notice counts at once', (await ev(p, () => window.__ch.state('mbx_t02'))) === 'active:2', await ev(p, () => window.__ch.flags()));
  const band = await ev(p, () => window.__game.s.inventory.bandage);
  must(await talk(p, 'tolan', 'Stage the settlement', true), R, 'Tolan stages the settlement');
  check(R, 'T02 done with no crowns asked, a bandage given', (await ev(p, () => window.__ch.state('mbx_t02'))) === 'done:3' && (await ev(p, () => window.__game.s.inventory.bandage)) - band === 1, null);
  // ── S01 (Bram's stall; the bakers quest is untouched) ──
  const bakers = await ev(p, () => JSON.stringify(window.__game.s.quests.bakers ?? null));
  must(await talk(p, 'bram', 'frowning at your stall'), R, 'Bram offers The Six-Crown Loaf');
  must(await talk(p, 'brannic', 'old bread entry'), R, 'Brannic finds the bread entry');
  if (SHOTS) await shot(p, 'A05-mended-shelf', { x: -3.4, z: 6.6, tx: -5.12, tz: 5.35, pitch: -0.2 });
  u = must(await use(p, 'mbx_shelf'), R, 'E at the stall end picks the shelf, not the stall');
  check(R, 'the shelf reads and S01 asks both parties', /forged bracket/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_s01'))) === 'active:1', u);
  must(await talk(p, 'bram', 'Did the shelf settle'), R, 'Bram\'s account');
  must(await talk(p, 'dorran', 'pay for a loaf'), R, 'Dorran\'s account');
  const bread = await ev(p, () => window.__game.s.inventory.bread);
  must(await talk(p, 'brannic', 'Record the barter', true), R, 'Brannic records the barter');
  check(R, 'S01 done, a loaf given, the bakers quest as it was', (await ev(p, () => window.__ch.state('mbx_s01'))) === 'done:3' && (await ev(p, () => window.__game.s.inventory.bread)) - bread === 1 && (await ev(p, () => JSON.stringify(window.__game.s.quests.bakers ?? null))) === bakers, null);
  // ── the morning after: one consequence each, and the objects that change ──
  await until(p, d0 + 3, 9);
  const later = await ev(p, () => ({ shown: ['m02', 't01', 't02', 's01'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0), scrap: window.__ch.visible('mbx_notice_scrap'), mark: window.__ch.visible('mbx_toolmark_checked'), oil: window.__ch.visible('mbx_oil_store'), gate: window.__ch.visible('mbx_oil_gate'), shelf2: window.__ch.visible('mbx_shelf2'), note: window.__ch.visible('mbx_jointnote') }));
  check(R, 'next morning: four consequences, a scrap on the notice, a checked mark, oil by the stall, a second shelf', later.shown.every(Boolean) && later.scrap && later.mark && later.oil && !later.gate && later.shelf2 && !later.note, later);
  if (SHOTS) { await shot(p, 'A06-notice-later', { x: 8.6, z: -3.0, tx: 6.8, tz: -4.0, pitch: -0.15 }); await shot(p, 'A07-second-shelf-and-oil', { x: -3.2, z: 7.4, tx: -6.6, tz: 4.0, pitch: -0.18 }); }
  u = must(await use(p, 'mbx_shelf'), R, 'the shelf, looked at again');
  check(R, 'the shelf now tells of the second shelf (object consequence)', /second shelf hangs above/.test(u.logged?.join(' ')), u);
  // ── N04: T03 witnessed, T04 in full ──
  must(await talk(p, 'tolan', 'holding the work sheet'), R, 'Tolan offers A Signature Without a Hand');
  const t03b = await ev(p, () => { window.__ch.talk('tolan'); const b = window.__ch.buttons(); window.__ch.calm(); return b; });
  check(R, 'there is no button to sign for Petch; only the question to Tolan', t03b.some(b => /Did he\?/.test(b)) && !t03b.some(b => /^\W*Sign/.test(b)), t03b);
  must(await talk(p, 'tolan', 'If you sign'), R, 'Tolan sees what his signature would say');
  must(await talk(p, 'petch', 'How would you like to give it'), R, 'Petch names two ways to answer');
  await until(p, d0 + 3, 13);
  must(await talk(p, 'yara', 'witness Old Petch'), R, 'Yara agrees to witness');
  const pa = must(await talk(p, 'petch', 'Give your answer to Yara', true), R, 'Petch answers before his witness');
  check(R, 'his answer is a refusal, given in his own words', /Not this week/.test(pa.line ?? ''), pa.line);
  if (SHOTS) await shot(p, 'A08-work-sheet', { x: 2.4, z: -3.2, tx: 4.41, tz: -4.0, pitch: -0.15 });
  u = must(await use(p, 'mbx_worksheet'), R, 'E at the board\'s west post picks the work sheet');
  check(R, 'the sheet records the refusal as his own answer, and no proxy', /DECLINED for now, by his own spoken statement/.test(u.logged?.join(' ')) && /Signed for by another: no/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_t03'))) === 'done:5', u);
  must(await talk(p, 'tolan', 'too many folders'), R, 'Tolan offers What the Ledger Owes');
  if (SHOTS) await shot(p, 'A09-backlog-board', { x: 15.3, z: -2.2, tx: 15.3, tz: -4.83, pitch: -0.05 });
  u = must(await use(p, 'mbx_backlog'), R, 'E at the Counting House front picks the backlog board');
  check(R, 'the three cases are read and T04 asks for a routine', /Three cases are pinned/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_t04'))) === 'active:1', u);
  const c4 = await ev(p, () => window.__game.s.crowns);
  must(await talk(p, 'tolan', 'Fewer cases a day, each in full', true), R, 'four a day, in full');
  u = must(await use(p, 'mbx_backlog'), R, 'the board, the same day');
  check(R, 'the result is not readable until a day of the routine has passed', /starts tomorrow/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_t04'))) === 'active:2', u);
  await until(p, d0 + 4, 9);
  u = must(await use(p, 'mbx_backlog'), R, 'the board, the next day');
  check(R, 'next day: four cases cleared in full, T04 done, 33 crowns paid once, the desk card out', /four cases cleared in full/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_t04'))) === 'done:3' && (await ev(p, () => window.__game.s.crowns)) - c4 === 33 && (await ev(p, () => window.__ch.visible('mbx_deskcard'))), u);
  const end = await ev(p, () => { const g = window.__game, s = g.s; return { crowns: s.crowns, debt: s.debt, ember: s.story.ember, censer: s.story.censer, ending: g.S.ending(s).id, base: JSON.stringify(Object.fromEntries(Object.entries(s.quests).filter(([k]) => !k.startsWith('mbx_')))), flags: window.__ch.flags() }; });
  check(R, 'debt, stones, ending and every base quest exactly as loaded; fees total 68', end.debt === start.debt && end.ember === start.ember && end.censer === start.censer && end.ending === start.ending && end.base === start.base && end.crowns - start.crowns === 68, { start: { ...start, base: undefined, inv: undefined }, end: { ...end, base: undefined, flags: undefined } });
  // ── the game's own save, reloaded in a fresh page ──
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const savedFlags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 101);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_m01', 'mbx_m02', 'mbx_t01', 'mbx_t02', 'mbx_s01', 'mbx_t03', 'mbx_t04'].map(window.__ch.state), objs: ['mbx_receipt_kept', 'mbx_notice_posted', 'mbx_notice_scrap', 'mbx_toolmark_checked', 'mbx_oil_store', 'mbx_shelf2', 'mbx_deskcard'].map(window.__ch.visible) }));
  const subA = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in savedFlags));
  check(R, 'after a reload: every saved expansion key, quest and changed object is back', JSON.stringify(subA) === JSON.stringify(savedFlags) && Object.keys(savedFlags).length >= Object.keys(end.flags).length - 2 && back.q.every(x => x.startsWith('done')) && back.objs.every(Boolean), { q: back.q, objs: back.objs });
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route B: no crowns; never touches the hearth (the clerk's duplicate); public custody; privacy refusal and the gate
 *  log; sealed; co-signed; one transfer; closed with a joint note. */
async function routeB(b) {
  const R = 'B';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 102);
  let u;
  await ev(p, () => { window.__game.s.crowns = 0; });   // FIXTURE: a player with no crowns at all
  const d0 = await day(p);
  await until(p, d0 + 1, 9);
  check(R, 'M01 started; the receipt waits by the hearth', (await ev(p, () => window.__ch.state('mbx_m01'))) === 'active:0' && (await ev(p, () => window.__ch.visible('mbx_receipt'))), null);
  const dup = must(await talk(p, 'tolan', 'filed copy of an old repair receipt'), R, 'without going home, Tolan issues a dated duplicate');
  check(R, 'the duplicate counts; the hearth copy is no longer offered', /stamps today's date/.test(dup.line) && (await ev(p, () => window.__ch.state('mbx_m01'))) === 'active:1' && (await ev(p, () => window.__ch.hidden('mbx_receipt'))), dup.line);
  must(await use(p, 'mbx_notice'), R, 'the old notice');
  must(await talk(p, 'tolan', 'Will you register it'), R, 'registered');
  const pend = await ev(p, () => { const H = window.__ch; H.talk('tolan'); H.click('Place it in public custody'); const a = H.flags(); H.click('goes into public custody'); H.click('Place it in public custody'); const b2 = H.flags(); H.calm(); return { a: !!a['mbx:d:mbx_m01'], b: !!b2['mbx:d:mbx_m01'] }; });
  check(R, 'a pending final choice is dropped when something else is pressed (press, preview, press: still undecided)', !pend.a && !pend.b, pend);
  const cust = must(await talk(p, 'tolan', 'Place it in public custody', true), R, 'public custody');
  check(R, 'M01 done with public custody', /strongbox/.test(cust.line) && (await ev(p, () => window.__game.S.flag(window.__game.s, 'mbx:d:mbx_m01'))) === 2, cust.line);
  await until(p, d0 + 2, 9);
  check(R, 'next morning: the strongbox on the counter and the custody slip on the notice', (await ev(p, () => window.__ch.visible('mbx_strongbox'))) && (await ev(p, () => window.__ch.visible('mbx_notice_slip'))), null);
  if (SHOTS) await shot(p, 'B01-strongbox', { x: 15.6, z: -11.6, tx: 17.5, tz: -10.95, pitch: -0.35 });
  must(await talk(p, 'brannic', 'wage entry'), R, 'wage entry'); must(await talk(p, 'dorran', 'tool checkout'), R, 'tool checkout');
  await until(p, d0 + 2, 13);
  const refuse = must(await talk(p, 'yara', 'rather not ask'), R, 'privacy refusal: the player will not ask about anyone\'s treatment');
  check(R, 'the refusal is a valid route: it names the gate log', /South Gate logs/.test(refuse.line) && (await ev(p, () => window.__ch.state('mbx_m02'))) === 'active:1', refuse.line);
  check(R, 'Vole is asleep at the barracks in the afternoon: not offered until his night watch', !(await ev(p, () => window.__game.S.talkChoices(window.__game.s, 'vole').some(c => /gate log/.test(c.label)))), null);
  await until(p, d0 + 2, 18);
  must(await talk(p, 'vole', 'gate log show'), R, 'Vole reads the gate log on his night watch (from 17:30)');
  must(await use(p, 'mbx_notice'), R, 'the shift pinned up');
  await until(p, d0 + 3, 9);
  must(await talk(p, 'brannic', 'seal the supporting note', true), R, 'the hour posted, the note sealed');
  must(await talk(p, 'tolan', 'page that bothers him'), R, 'T01 offered');
  must(await talk(p, 'brannic', 'original well-winch note'), R, 'the original note');
  must(await use(p, 'mbx_toolmark'), R, 'the winch mark');
  must(await talk(p, 'tolan', 'Here is the original'), R, 'back to Tolan');
  must(await talk(p, 'tolan', 'co-sign the correction', true), R, 'co-signed');
  must(await talk(p, 'tolan', 'Anything else the margins'), R, 'T02 offered');
  must(await talk(p, 'tolan', 'Show me the two entries'), R, 'reconciled');
  must(await talk(p, 'sera', 'going to buy'), R, 'Sera');
  must(await talk(p, 'tolan', 'Arrange one approved', true), R, 'one approved transfer');
  must(await talk(p, 'bram', 'frowning at your stall'), R, 'S01 offered');
  must(await talk(p, 'brannic', 'old bread entry'), R, 'bread entry');
  must(await use(p, 'mbx_shelf'), R, 'the shelf');
  must(await talk(p, 'bram', 'Did the shelf settle'), R, 'Bram'); must(await talk(p, 'dorran', 'pay for a loaf'), R, 'Dorran');
  must(await talk(p, 'brannic', 'Close it as it stands', true), R, 'closed with a joint note');
  must(await talk(p, 'tolan', 'holding the work sheet'), R, 'T03 offered'); must(await talk(p, 'tolan', 'If you sign'), R, 'Tolan challenged');
  must(await talk(p, 'petch', 'How would you like to give it'), R, 'Petch asked'); must(await talk(p, 'tolan', 'write on sitting down'), R, 'the lap board borrowed');
  must(await talk(p, 'petch', 'Hand Petch the lap board', true), R, 'Petch writes his own answer');
  u = must(await use(p, 'mbx_worksheet'), R, 'the work sheet');
  check(R, 'the sheet: declined, in his own hand', /in his own hand \(lap board\)/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_t03'))) === 'done:5', u);
  must(await talk(p, 'tolan', 'too many folders'), R, 'T04 offered'); must(await use(p, 'mbx_backlog'), R, 'the backlog board');
  must(await talk(p, 'tolan', 'Shorter public summaries', true), R, 'short summaries, detail on request');
  const all = await ev(p, () => ({ q: ['mbx_m01', 'mbx_m02', 'mbx_t01', 'mbx_t02', 'mbx_s01', 'mbx_t03'].map(window.__ch.state), crowns: window.__game.s.crowns, d: ['mbx_m01', 'mbx_m02', 'mbx_t01', 'mbx_t02', 'mbx_s01', 'mbx_t03', 'mbx_t04'].map(q => window.__game.S.flag(window.__game.s, 'mbx:d:' + q)) }));
  check(R, 'a zero-crown player finishes every quest so far on the other choices, holding only the fees', all.q.every(x => x.startsWith('done')) && all.crowns === 35 && all.d.slice(0, 6).every(x => x === 2) && all.d[6] === 1, all);
  await until(p, d0 + 4, 9);
  u = must(await use(p, 'mbx_backlog'), R, 'the board after a day of summaries');
  check(R, 'T04 done on summaries; 33 crowns; the lap board hangs by the sheet', /ten cases cleared, one line each/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_t04'))) === 'done:3' && (await ev(p, () => window.__game.s.crowns)) === 68 && (await ev(p, () => window.__ch.visible('mbx_lapboard'))), u);
  const later = await ev(p, () => ({ scrap: window.__ch.visible('mbx_notice_scrap'), posted: window.__ch.visible('mbx_notice_posted'), mark: window.__ch.visible('mbx_toolmark_checked'), store: window.__ch.visible('mbx_oil_store'), gate: window.__ch.visible('mbx_oil_gate'), shelf2: window.__ch.visible('mbx_shelf2'), note: window.__ch.visible('mbx_jointnote'), bell: window.__game.s.log.some(l => /forge bell has been quiet/.test(l.text)) }));
  check(R, 'next morning: the sealed hour (no scrap), the bell quiet, oil at the stall and the South Gate, the joint note', !later.scrap && later.posted && later.mark && later.store && later.gate && !later.shelf2 && later.note && later.bell, later);
  if (SHOTS) { await shot(p, 'B02-joint-note', { x: -3.6, z: 4.0, tx: -5.33, tz: 4.5, pitch: -0.2 }); await shot(p, 'B03-oil-at-gate', { x: -1.4, z: 27.4, tx: -3.4, tz: 29.2, pitch: -0.25 }); }
  await p.close();
  return errs;
}

/** Route C: Tolan gone (the audit went to Aldric, so Lira keeps the book): M01 runs through Lira at the Spire, and
 *  Tolan's own corrections are not offered. FIXTURE: the audit flag is set to 3 on the loaded save. */
async function routeC(b) {
  const R = 'C';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 103);
  await ev(p, () => { window.__game.S.setFlag(window.__game.s, 'audit', 3); });
  const d0 = await day(p);
  await until(p, d0 + 1, 10);
  must(await use(p, 'mbx_receipt'), R, 'the receipt'); must(await use(p, 'mbx_notice'), R, 'the notice');
  const reg = must(await talk(p, 'lira', 'Will you register it'), R, 'Lira registers it');
  check(R, 'Lira speaks as the keeper of the book', /anomalies book/.test(reg.line) && (await ev(p, () => window.__ch.state('mbx_m01'))) === 'active:3', reg.line);
  must(await talk(p, 'lira', 'Keep it at home. File', true), R, 'kept at home, through Lira');
  const off = await ev(p, () => window.__game.S.talkChoices(window.__game.s, 'tolan').length);
  check(R, 'M01 done; nobody offers Tolan\'s corrections', (await ev(p, () => window.__ch.state('mbx_m01'))) === 'done:4' && off === 0, { off });
  await p.close();
  return errs;
}

/** Route L: Lira's four mapping stories (N04), after M01: Fenn's route, both route objects by E, the gauge and the
 *  bench's watch window (once declined, then watched), Dorran's diagram, the map table, Maren then Cael, the drain, the
 *  map board (one correction pinned twice), Fenn as the second user, the next-day revision, and a reload. */
async function routeL(b) {
  const R = 'L';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 104);
  let u;
  const d0 = await day(p);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  // ── L01 ──
  must(await talk(p, 'lira', 'What are you measuring'), R, 'Lira offers Three Measures of a Field');
  must(await talk(p, 'fenn', 'Which way do people walk'), R, 'Fenn: the way people really walk');
  if (SHOTS) await shot(p, 'L01-wet-dip', { x: -12.6, z: 28.4, tx: -16, tz: 26.5, pitch: -0.35 });
  await ev(p, () => { window.__game.s.stamina = 0; });      // FIXTURE: out of breath; the dip is measured from its dry edge anyway
  u = must(await use(p, 'mbx_wetdip'), R, 'E at the dip\'s edge picks the dip');
  check(R, 'the dip is measured from its dry edge with no stamina left', /did not need to step in/.test(u.logged?.join(' ')), u);
  if (SHOTS) await shot(p, 'L02-resting-log', { x: -8.4, z: 22.4, tx: -10, tz: 20, pitch: -0.35 });
  u = must(await use(p, 'mbx_restlog'), R, 'E by the log picks the log');
  check(R, 'both walks noted; L01 asks for Lira', (await ev(p, () => window.__ch.state('mbx_l01'))) === 'active:2', u);
  must(await talk(p, 'lira', 'Your line crosses a dip'), R, 'Lira hears both walks');
  must(await talk(p, 'lira', 'Make the street route the default', true), R, 'the street route as the default');
  // ── L02 ──
  must(await talk(p, 'lira', 'Is the map finished'), R, 'Lira offers The Patient Instrument');
  if (SHOTS) await shot(p, 'L03-gauge-and-bench', { x: -9.6, z: 28.2, tx: -9.2, tz: 31.6, pitch: -0.12 });
  must(await use(p, 'mbx_instrument'), R, 'E at the palisade picks the gauge');
  const w1 = await ev(p, () => { const g = window.__game, H = window.__ch, it = g.world.interactables.find(i => i.id === 'mbx_shelterbench');
    g.teleport(it.pos.x, it.pos.z - 0.3, it.facing); H.calm();
    const press = () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true })); g.step(0.1); g.step(0.1); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', bubbles: true })); g.step(0.1); };
    press(); const open1 = g.modalOpen(), text = document.querySelector('.modal, #modal, [role=dialog]')?.textContent ?? document.body.innerText.slice(0, 0);
    const before = JSON.stringify({ m: Math.floor(g.s.minutes / 10), q: g.s.quests.mbx_l02 });
    document.querySelector('[data-close]')?.click(); const after = JSON.stringify({ m: Math.floor(g.s.minutes / 10), q: g.s.quests.mbx_l02 });
    press(); const open2 = g.modalOpen(); const btn = document.querySelector('[data-watch]'); const label = btn?.textContent ?? '';
    const m0 = g.s.minutes; btn?.click(); for (let i = 0; i < 60; i++) g.step(0.1);
    return { open1, open2, declinedSame: before === after, label, passed: Math.round(g.s.minutes - m0), state: window.__ch.state('mbx_l02') };
  });
  check(R, 'the bench offers a stated 40-minute watch; "Not now" changes nothing; watching moves L02 on', w1.open1 && w1.declinedSame && w1.open2 && /40 minutes/.test(w1.label) && w1.passed >= 40 && w1.state === 'active:2', w1);
  must(await talk(p, 'dorran', 'Do you have its diagram'), R, 'Dorran\'s diagram');
  must(await talk(p, 'lira', 'hand check at each change', true), R, 'a hand check at each change of the watch');
  // ── L03 ──
  must(await talk(p, 'lira', 'repair map from you'), R, 'Lira offers A Better Omission');
  if (SHOTS) await shot(p, 'L04-map-table', { x: -26.4, z: 24.2, tx: -28.5, tz: 22.5, pitch: -0.4 });
  must(await use(p, 'mbx_maptable'), R, 'E by the Spire steps picks the map table');
  const noCael = await ev(p, () => !window.__game.S.talkChoices(window.__game.s, 'cael').some(c => /stay private/.test(c.label)));
  const mar = must(await talk(p, 'maren', 'Who could it still hurt'), R, 'Maren points to who would be affected');
  check(R, 'Maren tells nothing about Cael\'s household; Cael was not asked before', noCael && !/alone|lamp|\d{1,2}:\d{2}/.test(mar.line ?? ''), mar.line);
  must(await talk(p, 'cael', 'What on it should stay private'), R, 'Cael says what stays private');
  if (SHOTS) await shot(p, 'L05-drain', { x: 19.6, z: 1.4, tx: 20.5, tz: -0.5, pitch: -0.6 });
  must(await use(p, 'mbx_drain'), R, 'E on the east row picks the drain cover');
  must(await talk(p, 'lira', 'Publish coarse service zones only', true), R, 'coarse service zones only');
  // ── L04 ──
  const board0 = await ev(p, () => window.__ch.visible('mbx_mapboard'));
  must(await talk(p, 'lira', 'ready for the square'), R, 'Lira offers The Map with Room to Change');
  if (SHOTS) await shot(p, 'L06-map-board', { x: 8.5, z: 2.4, tx: 8.5, tz: -0.6, pitch: -0.12 });
  u = must(await use(p, 'mbx_mapboard'), R, 'E in the square picks the map board');
  const keys1 = await ev(p, () => JSON.stringify(window.__ch.flags()));
  const u2 = must(await use(p, 'mbx_mapboard'), R, 'the same correction, pinned again');
  const keys2 = await ev(p, () => JSON.stringify(window.__ch.flags()));
  check(R, 'the board appears with the map; one correction received, the second only acknowledged', board0 && /received/.test(u.logged?.join(' ')) && /already pinned/.test(u2.logged?.join(' ')) && keys1 === keys2, { u: u.logged, u2: u2.logged });
  must(await talk(p, 'fenn', 'try the correction box'), R, 'Fenn draws his correction');
  must(await talk(p, 'lira', 'A standing box, with Lira named', true), R, 'a standing box with Lira as reviewer');
  await until(p, d0 + 2, 9);
  u = must(await use(p, 'mbx_mapboard'), R, 'the board, the next workday');
  const end = await ev(p, () => ({ q: ['mbx_l01', 'mbx_l02', 'mbx_l03', 'mbx_l04'].map(window.__ch.state), shown: ['l01', 'l02', 'l03'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    objs: { sign: window.__ch.visible('mbx_restlog_sign'), log: window.__ch.visible('mbx_instrument_log'), roll: window.__ch.visible('mbx_maptable_roll'), slip: window.__ch.visible('mbx_mapboard_slip') },
    leak: window.__game.s.log.some(l => /Cael[^.]*\b\d{1,2}:\d{2}\b|lamp goes out at|lives alone/.test(l.text)) }));
  check(R, 'next day: the revision is dated and reviewed; all four done; signs, log book and slip out; no household detail anywhere in the log', /Revision 1, dated day \d+/.test(u.logged?.join(' ')) && end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && end.objs.sign && end.objs.log && !end.objs.roll && end.objs.slip && !end.leak, { u: u.logged, end });
  if (SHOTS) { await shot(p, 'L07-rest-sign', { x: -8.2, z: 22.6, tx: -10.6, tz: 20.2, pitch: -0.3 }); await shot(p, 'L08-board-revised', { x: 8.5, z: 2.0, tx: 8.5, tz: -0.6, pitch: -0.12 }); }
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());   // what the save holds
  await p.close();
  const r2 = await open(b, saved, 104);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_l01', 'mbx_l02', 'mbx_l03', 'mbx_l04'].map(window.__ch.state), slip: window.__ch.visible('mbx_mapboard_slip') }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));   // the reloaded page may add a consequence of its own
  check(R, 'after a reload: every saved key, quest and the revision slip are back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')) && back.slip, back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route M: Maren's care stories (N05 batch A), after M01: the chapel board, the quiet room's door, the donation desk,
 *  Tomlin and Sera, the donor's morning answer, the rehearsal where the player declines, and a reload. */
async function routeM(b) {
  const R = 'M';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 105);
  let u;
  const d0 = await day(p);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  // ── MA01 ──
  must(await talk(p, 'maren', 'You look troubled'), R, 'Maren offers The Quiet Room');
  if (SHOTS) await shot(p, 'M01-chapel-board', { x: -11.2, z: -13.6, tx: -12.6, tz: -15.82, pitch: -0.1 });
  u = must(await use(p, 'mbx_chapel_board'), R, 'E outside the chapel picks the board');
  check(R, 'the old bundled terms are read', /consent to all care offered within/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_ma01'))) === 'active:1', u);
  if (SHOTS) await shot(p, 'M02-quiet-room-door', { x: -11.4, z: -24.4, tx: -12.8, tz: -22.18, pitch: -0.05 });
  u = must(await use(p, 'mbx_qr_door'), R, 'E behind the chapel picks the quiet room door');
  check(R, 'the voice asks only for quiet, declines blessings and draughts, and gives no name', /I am not giving my name/.test(u.logged?.join(' ')) && /do not want a blessing or a draught/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'maren', 'quiet be offered on its own'), R, 'Maren separates the quiet from the care');
  const pv = await talk(p, 'maren', 'What would a visit to the quiet room be');
  check(R, 'the preview changes nothing', /Nothing is written yet/.test(pv.line ?? ''), pv.line);
  must(await talk(p, 'maren', 'Offer a quiet-room visit', true), R, 'a reversible quiet-room visit, nothing else implied');
  // ── MA02 ──
  must(await talk(p, 'maren', 'care bell'), R, 'Maren offers The Bell and the Bed');
  must(await use(p, 'mbx_chapel_board'), R, 'the bell users\' notes on the board');
  const tom = must(await talk(p, 'tomlin', 'What do your lodgers say'), R, 'Tomlin passes on his lodgers\' notes');
  check(R, 'nobody\'s room is entered: the lodgers speak through Tomlin\'s board', /won't have you knocking on their doors/.test(tom.line ?? ''), tom.line);
  must(await talk(p, 'maren', 'reminder that makes no sound'), R, 'a knotted cord'); must(await talk(p, 'sera', 'marks the hour without a bell'), R, 'a sand-glass');
  must(await talk(p, 'maren', 'Personal reminders', true), R, 'personal reminders; the bell by day only');
  // ── MA03 ──
  must(await talk(p, 'maren', 'new box of supplies'), R, 'Maren offers A Gift with Conditions');
  if (SHOTS) await shot(p, 'M03-donation-desk', { x: -13.4, z: -16.5, tx: -11.6, tz: -16.6, pitch: -0.35 });
  u = must(await use(p, 'mbx_donation'), R, 'E inside the door picks the donation desk, not the flame');
  check(R, 'the condition is read in plain words', /named in public, on the chapel door/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'sera', 'bandages another way'), R, 'Sera\'s lawful supply');
  must(await use(p, 'mbx_donation'), R, 'a reply left for the donor');
  check(R, 'accepting waits for the donor\'s own answer', !(await ev(p, () => window.__game.S.talkChoices(window.__game.s, 'maren').some(c => /Accept the box/.test(c.label)))), null);
  await until(p, d0 + 2, 9);
  u = must(await use(p, 'mbx_donation'), R, 'the donor\'s answer at the desk');
  check(R, 'the donor accepts an audit with no names, in their own words', /I had not thought about what the names would do/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'maren', 'Accept the box under', true), R, 'the box, under a no-names audit');
  // ── MA04 ──
  must(await talk(p, 'maren', 'Something is weighing on you'), R, 'Maren offers The Door Left Open');
  u = must(await use(p, 'mbx_chapel_board'), R, 'the summary the resident agreed to share');
  check(R, 'only the agreed summary is shown', /shared with the writer's agreement/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_ma04'))) === 'active:1', u);
  await until(p, d0 + 2, 13);
  must(await talk(p, 'yara', 'plain way to say no'), R, 'Yara drafts a plain refusal');
  const reh = must(await talk(p, 'maren', '(Rehearsal) "No, thank you."'), R, 'in the rehearsal, the player declines');
  check(R, 'the refusal is accepted and the rehearsal counts as done', /writes "declined"/.test(reh.line ?? '') && (await ev(p, () => window.__ch.state('mbx_ma04'))) === 'active:3', reh.line);
  must(await talk(p, 'maren', 'An independent reviewer', true), R, 'an independent reviewer on request');
  await until(p, d0 + 3, 9);
  const end = await ev(p, () => ({ q: ['mbx_ma01', 'mbx_ma02', 'mbx_ma03', 'mbx_ma04'].map(window.__ch.state), shown: ['ma01', 'ma02', 'ma03', 'ma04'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    objs: { signs: window.__ch.visible('mbx_chapel_signs'), note: window.__ch.visible('mbx_qr_note'), box: window.__ch.visible('mbx_donation_box') } }));
  check(R, 'all four done; four later consequences; the signs, the note by the door and the kept box are out', end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && end.objs.signs && end.objs.note && end.objs.box, end);
  u = must(await use(p, 'mbx_chapel_board'), R, 'the board, later');
  check(R, 'the board now carries both signs and the complaints route', /QUIET ROOM\. QUIET ONLY\./.test(u.logged?.join(' ')) && /Complaints may go to Yara Fen/.test(u.logged?.join(' ')), u);
  if (SHOTS) await shot(p, 'M04-door-note', { x: -11.6, z: -23.6, tx: -12.4, tz: -22.2, pitch: -0.15 });
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 105);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_ma01', 'mbx_ma02', 'mbx_ma03', 'mbx_ma04'].map(window.__ch.state) }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key and quest is back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')), back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route Y: Yara's care stories (N05 batch B), after M01: Maren's nameless timeline (and a refused request for the
 *  name), the workbench and the rack by E, Sera's shelf, the private label and the two-reader code, Dorran's stick,
 *  Maren's visits, the approved notice on the chapel board, the next day's consequences, and a reload. */
async function routeY(b) {
  const R = 'Y';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 106);
  let u;
  const d0 = await day(p);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  // ── YA01 ──
  must(await talk(p, 'yara', 'People are talking about your moonpetal'), R, 'Yara, at her herb beds in the morning, offers A Remedy and a Rumor');
  const nm = must(await talk(p, 'maren', 'Could I know who it was'), R, 'asking Maren for the name');
  check(R, 'the name is refused, plainly', /They said times, not names/.test(nm.line ?? ''), nm.line);
  must(await talk(p, 'maren', 'without their name'), R, 'Maren gives the nameless timeline');
  if (SHOTS) await shot(p, 'Y01-workbench', { x: -6.6, z: -15.4, tx: -8.0, tz: -17.05, pitch: -0.35 });
  u = must(await use(p, 'mbx_herb_bench'), R, 'E by the cottage picks the workbench, not Yara');
  check(R, 'the batch log shows two damp days for batch three', /two days on the rack in wet weather/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'yara', 'what we know, and what people are guessing'), R, 'known from guessed');
  must(await talk(p, 'yara', 'Post a narrow warning', true), R, 'a narrow warning');
  // ── YA02 ──
  must(await talk(p, 'yara', 'Did you find out why batch three'), R, 'Yara offers The Drying Rack');
  if (SHOTS) await shot(p, 'Y02-drying-rack', { x: -3.2, z: -15.4, tx: -4.6, tz: -17.05, pitch: -0.25 });
  u = must(await use(p, 'mbx_dryrack'), R, 'E by the cottage picks the rack');
  check(R, 'the log, not today\'s weather, is the cause', /that proves nothing; the log says/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'sera', 'Your back shelf'), R, 'Sera on her back shelf');
  must(await talk(p, 'yara', 'Could the rack be smaller'), R, 'a smaller rack, nobody else\'s space');
  must(await talk(p, 'yara', 'A smaller rack under a proper cover', true), R, 'the smaller covered rack');
  // ── YA03 ──
  must(await talk(p, 'yara', 'Something on your mind'), R, 'Yara offers The Name on the Label');
  const lab = must(await talk(p, 'yara', 'May I see the label'), R, 'the label, privately');
  check(R, 'the label\'s words are not shown, even here', /says, in plain words, what the remedy is for/.test(lab.line ?? ''), lab.line);
  must(await talk(p, 'yara', 'short code instead'), R, 'a letters-and-number code'); must(await talk(p, 'maren', 'read Yara\'s code'), R, 'Maren reads it');
  must(await talk(p, 'yara', 'A code the owner holds', true), R, 'a code the owner holds');
  // ── YA04 ──
  must(await talk(p, 'yara', 'asked for too much'), R, 'Yara offers What the Garden Cannot Give');
  must(await talk(p, 'yara', 'What did they say they want'), R, 'their own goals, shared with leave');
  must(await talk(p, 'dorran', 'walking stick fitted'), R, 'Dorran, a fitted stick'); must(await talk(p, 'maren', 'once a month'), R, 'Maren, a monthly visit');
  must(await talk(p, 'yara', 'Start with comfort', true), R, 'comfort first, revisable');
  u = must(await use(p, 'mbx_chapel_board'), R, 'the chapel board');
  check(R, 'only the approved notice is posted; YA04 done', /approved by the person it helps/.test(u.logged?.join(' ')) && /No names\./.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_ya04'))) === 'done:4', u);
  await until(p, d0 + 2, 9);
  const end = await ev(p, () => ({ q: ['mbx_ya01', 'mbx_ya02', 'mbx_ya03', 'mbx_ya04'].map(window.__ch.state), shown: ['ya01', 'ya02', 'ya03', 'ya04'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    rack: { big: window.__ch.visible('mbx_dryrack'), small: window.__ch.visible('mbx_dryrack_small') }, slate: window.__ch.visible('mbx_herb_slate') }));
  check(R, 'all four done; four later scenes; the slate up and the rack halved under oilcloth', end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && !end.rack.big && end.rack.small && end.slate, end);
  if (SHOTS) await shot(p, 'Y03-rack-halved', { x: -3.2, z: -15.4, tx: -4.6, tz: -17.05, pitch: -0.25 });
  u = must(await use(p, 'mbx_herb_bench'), R, 'the workbench, later');
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 106);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_ya01', 'mbx_ya02', 'mbx_ya03', 'mbx_ya04'].map(window.__ch.state), small: window.__ch.visible('mbx_dryrack_small') }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key, quest and the halved rack are back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')) && back.small, back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route R: Captain Renn's patrol stories (N05 batch C), after M01: the Watch board, Vole on the night watch, the west
 *  lane's lamp, Fenn and Petch, the lookout (no shot), the wicket and a bounded appointment, the call-in bell, the duties
 *  and a reduced night, the handover report the next day, and a reload. Nothing leaves the palisade. */
async function routeR(b) {
  const R = 'R';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 107);
  let u;
  const d0 = await day(p);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  // ── RE01 ──
  must(await talk(p, 'renn', 'Is the roster right'), R, 'Renn offers Names on the Roster');
  if (SHOTS) await shot(p, 'R01-watch-board', { x: 5.2, z: 29.2, tx: 6.5, tz: 31.62, pitch: -0.12 });
  u = must(await use(p, 'mbx_roster'), R, 'E inside the gate picks the Watch board');
  check(R, 'twelve names against seven who stood shifts; reserves carry no shift', /seven guards between them/.test(u.logged?.join(' ')) && /Reserve names carry no shift entry/.test(u.logged?.join(' ')), u);
  await until(p, d0 + 1, 12);
  check(R, 'Vole is asleep at midday (his watch ends at 10:00): not offered', !(await ev(p, () => window.__game.S.talkChoices(window.__game.s, 'vole').some(c => /uncovered/.test(c.label)))), null);
  await until(p, d0 + 1, 18);
  must(await talk(p, 'vole', 'Which hours keep going uncovered'), R, 'Vole, on his night watch, names the hours and nobody');
  must(await talk(p, 'renn', 'combined or moved'), R, 'Renn: what can be combined');
  must(await talk(p, 'renn', 'Post the real coverage', true), R, 'the real coverage, posted');
  // ── RE02 ──
  await until(p, d0 + 2, 9);
  must(await talk(p, 'renn', 'Anything on the west lane'), R, 'Renn offers The Empty Watch');
  if (SHOTS) await shot(p, 'R02-broken-lamp', { x: -19.8, z: 28.4, tx: -22, tz: 29.4, pitch: 0.05 });
  must(await use(p, 'mbx_lamp'), R, 'E on the lane picks the lamp');
  must(await talk(p, 'fenn', 'Do you still take the west lane'), R, 'Fenn goes round by the street'); must(await talk(p, 'petch', 'Did you use the west lane'), R, 'Petch no longer goes to the Spire');
  const k0 = await ev(p, () => window.__game.s.stats.kills);
  if (SHOTS) await shot(p, 'R03-lookout-step', { x: -24.4, z: 29.6, tx: -26, tz: 31.35, pitch: -0.3 });
  u = must(await use(p, 'mbx_lookout'), R, 'E on the step picks the lookout');
  check(R, 'the survey is made from cover with no shot fired', /Nobody needed a shot/.test(u.logged?.join(' ')) && (await ev(p, () => window.__game.s.stats.kills)) === k0, u);
  must(await talk(p, 'renn', 'Restore the lamp', true), R, 'the lamp restored, use watched');
  // ── RE03 ──
  must(await talk(p, 'renn', 'plan for the wicket'), R, 'Renn offers A Gate for Someone Else');
  if (SHOTS) await shot(p, 'R04-wicket', { x: -4.2, z: 29.4, tx: -5.5, tz: 31.66, pitch: -0.1 });
  must(await use(p, 'mbx_wicket'), R, 'E west of the gate picks the wicket, not Vole or the gauge');
  u = must(await use(p, 'mbx_roster'), R, 'the Watch\'s sketch of the outer side');
  check(R, 'both sides are traced without stepping into the Vale', /level path, no steps/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_re03'))) === 'active:1', u);
  must(await talk(p, 'maren', 'Who comes in by the wicket'), R, 'Maren on who relies on it');
  u = must(await use(p, 'mbx_roster'), R, 'a request posted on the board');
  const appt = await ev(p, () => window.__game.S.flag(window.__game.s, 'mbx:v:wicketAt'));
  check(R, 'the request gives a time within the hour, good for two hours', appt > 0 && /good for two hours/.test(u.logged?.join(' ')), u);
  await ev(p, a => { const g = window.__game; while (g.s.minutes < a) { window.__ch.top(); g.step(0.1); } }, appt);
  u = must(await use(p, 'mbx_wicket'), R, 'at the wicket, on time');
  check(R, 'a guard lets you through at the given time; RE03 asks for the decision', /lets you through and back/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_re03'))) === 'active:3', u);
  must(await talk(p, 'renn', 'A call-in bell', true), R, 'a call-in bell, answered within a quarter hour');
  // ── RE04 ──
  must(await talk(p, 'renn', 'about to volunteer'), R, 'Renn offers The Order to Rest');
  must(await use(p, 'mbx_roster'), R, 'tomorrow\'s duties');
  must(await talk(p, 'renn', 'What could wait a night'), R, 'what can wait');
  must(await talk(p, 'renn', 'Announce a reduced night', true), R, 'a reduced night, posted');
  await until(p, d0 + 3, 11);
  u = must(await use(p, 'mbx_roster'), R, 'the board, the next late morning, away from the gate at six');
  const end = await ev(p, () => ({ q: ['mbx_re01', 'mbx_re02', 'mbx_re03', 'mbx_re04'].map(window.__ch.state), shown: ['re01', 're02', 're03'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    objs: { orders: window.__ch.visible('mbx_roster_orders'), lit: window.__ch.visible('mbx_lamp_lit'), bell: window.__ch.visible('mbx_wicket_bell') } }));
  check(R, 'the handover report is there; all four done; orders, a lit lamp and the bell are out', /Handover report, day \d+, 06:00/.test(u.logged?.join(' ')) && end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && end.objs.orders && end.objs.lit && end.objs.bell, { u: u.logged, end });
  if (SHOTS) await shot(p, 'R05-lamp-lit', { x: -19.8, z: 28.4, tx: -22, tz: 29.4, pitch: 0.05 });
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 107);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_re01', 'mbx_re02', 'mbx_re03', 'mbx_re04'].map(window.__ch.state), lit: window.__ch.visible('mbx_lamp_lit') }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key, quest and the lit lamp are back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')) && back.lit, back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route F (N06 batch A): Fenn's four stories, from the real save (he has his lure back: he hunts). Paid supper; iron
 *  pegs; the favor rota; the hunt put off with notice. Inventory, crowns and kills are watched throughout. */
async function routeF(b) {
  const R = 'F';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 108);
  let u;
  const d0 = await day(p);
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_crewslate', 'mbx_mealcrate', 'mbx_splitcrate', 'mbx_fennslate'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'town', x: 0, z: 6 }, { floor: 'town', x, z }); return { id, ok: r.ok, reason: r.reason ?? null, length: r.ok ? Math.round(r.length) : null }; }); });
  check(R, "each Fenn object's standing spot can be walked to from the square", walk.every(w => w.ok), walk);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  const inv0 = await ev(p, () => ({ inv: { ...window.__game.s.inventory }, crowns: window.__game.s.crowns, kills: window.__game.s.stats.kills }));
  // ── FE01 ──
  await until(p, d0 + 1, 10);
  u = must(await talk(p, 'fenn', 'owes you a supper'), R, 'Fenn offers The Supper Nobody Counted');
  check(R, 'Fenn has his lure back in this save: the slate credits a hare', /brought them a hare/.test(u.line), u.line);
  if (SHOTS) await shot(p, 'F01-crew-slate', { x: -39.2, z: 9.0, tx: -41.69, tz: 10, pitch: -0.1 });
  u = must(await use(p, 'mbx_crewslate'), R, 'E on the west wall picks the crew\'s slate');
  check(R, 'the slate: bread and nails paid, "Fenn: one hare", nothing about who cooked', /"Fenn: one hare\."/.test(u.logged?.join(' ')) && /Nothing about who cooked/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'bram', 'meal account'), R, 'Bram: the stew was never written down');
  if (SHOTS) await shot(p, 'F02-food-crate', { x: -39.0, z: 11.6, tx: -40.85, tz: 12.6, pitch: -0.45 });
  u = must(await use(p, 'mbx_mealcrate'), R, 'E picks the food crate, not the slate');
  check(R, 'the crate: his pot and three strokes; nothing in it is food, and nothing is eaten', /Three strokes/.test(u.logged?.join(' ')) && JSON.stringify(await ev(p, () => window.__game.s.inventory)) === JSON.stringify(inv0.inv), u);
  must(await talk(p, 'fenn', 'want on the record'), R, 'Fenn: the hours, not the hare');
  must(await talk(p, 'fenn', 'Propose the supper as paid work', true), R, 'paid work, priced before the fire');
  check(R, 'one ration from the next supper, once', (await ev(p, () => window.__game.s.inventory.ration)) === inv0.inv.ration + 1, null);
  // ── FE02 ──
  await until(p, d0 + 2, 10);
  must(await talk(p, 'fenn', 'bounty on the board'), R, 'Fenn offers Tracks Around the Trap');
  if (SHOTS) await shot(p, 'F03-split-crate', { x: 10.0, z: 29.2, tx: 11.5, tz: 31.25, pitch: -0.4 });
  u = must(await use(p, 'mbx_splitcrate'), R, 'E in the gate yard picks the split crate');
  check(R, 'the peg sheared, drag grooves, fox prints round the crate and none under it', /peg sheared clean/.test(u.logged?.join(' ')) && /None run under it/.test(u.logged?.join(' ')), u);
  u = must(await use(p, 'mbx_roster'), R, 'the Watch board: the gate\'s entry');
  check(R, 'the crate split unloading at 19:10, before any night visitor', /19:10\. One crate split unloading/.test(u.logged?.join(' ')), u);
  u = must(await use(p, 'mbx_splitcrate'), R, 'the joint shown failing, safely');
  check(R, 'the demonstration needs no lifting and nobody under it', /Nobody had to be under it/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'fenn', 'Mend the crates', true), R, 'mend the crates; leave the fox alone');
  check(R, 'four crowns for the report, and no kill', (await ev(p, () => window.__game.s.crowns)) === inv0.crowns + 4 && (await ev(p, () => window.__game.s.stats.kills)) === inv0.kills, null);
  // ── FE03 ──
  await until(p, d0 + 3, 10);
  must(await talk(p, 'fenn', 'busier than a man'), R, 'Fenn offers A Favor with a Price');
  for (const n of ['sera', 'petch', 'maren']) must(await talk(p, n, 'what you ask Fenn for'), R, `${n} agrees to have the request written`);
  u = must(await talk(p, 'brannic', 'by the work book'), R, 'Brannic times them from the work book');
  check(R, 'three hours twenty a day, a third of a working day', /3 h 20 a day/.test(u.line), u.line);
  must(await talk(p, 'fenn', 'Post a favor rota', true), R, 'the favor rota, with his right to say no');
  u = must(await use(p, 'mbx_notice'), R, 'the contract board shows his rule');
  check(R, 'the board says Fenn can say no; the bounty is down', /Fenn can say no/.test(u.logged?.join(' ')) && /No hound/.test(u.logged?.join(' ')) && !/Wanted: the hound/.test(u.logged?.join(' ')), u);
  // ── FE04 ──
  await until(p, d0 + 4, 10);
  must(await talk(p, 'fenn', 'eating at you'), R, 'Fenn offers The Hunt He Declined');
  if (SHOTS) await shot(p, 'F04-fenn-slate', { x: -38.6, z: -15.0, tx: -39.6, tz: -16.76, pitch: -0.05 });
  u = must(await use(p, 'mbx_fennslate'), R, 'E by his door picks the slate (nobody goes in)');
  check(R, 'the riders\' letter: the beat across the Drowned Road, nothing about the hurt', /Drowned Road in the wet season/.test(u.logged?.join(' ')) && /Fenn can say no/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'renn', 'west ditch be walked'), R, 'Renn: inside the week; a reserve consents');
  u = must(await talk(p, 'fenn', 'which would you pick'), R, 'asked to choose for him, Fenn declines');
  check(R, 'the plans are laid out and Fenn picks', /You lay them out; I pick/.test(u.line), u.line);
  must(await talk(p, 'fenn', 'puts the hunt off', true), R, 'Fenn puts the hunt off four days, with notice');
  await until(p, d0 + 5, 11);
  u = must(await use(p, 'mbx_roster'), R, 'the Watch board says who walked the ditch');
  const end = await ev(p, () => ({ q: ['mbx_fe01', 'mbx_fe02', 'mbx_fe03', 'mbx_fe04'].map(window.__ch.state), shown: ['fe01', 'fe02', 'fe03', 'fe04'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    objs: { line: window.__ch.visible('mbx_crewslate_line'), iron: window.__ch.visible('mbx_newcrate'), split: window.__ch.visible('mbx_splitcrate'), rule: window.__ch.visible('mbx_fennslate_rule') }, kills: window.__game.s.stats.kills }));
  check(R, 'all four done and shown once; the slate line, iron-pegged crates and his rule are out; still no kill', /walked by F\. Marlow and the guards, as promised\./.test(u.logged?.join(' ')) && end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && end.objs.line && end.objs.iron && !end.objs.split && end.objs.rule && end.kills === inv0.kills, { u: u.logged, end });
  if (SHOTS) await shot(p, 'F05-iron-pegged-crates', { x: 10.0, z: 29.2, tx: 11.5, tz: 31.25, pitch: -0.4 });
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 108);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_fe01', 'mbx_fe02', 'mbx_fe03', 'mbx_fe04'].map(window.__ch.state), iron: window.__ch.visible('mbx_newcrate') }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key, quest and the new crates are back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')) && back.iron, back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route V (N06 batch B): four village standalones from the real save: the chair kept, a joined verse, a shared gutter,
 *  and the damper carried by hand after the first time is missed. No crowns, items or base quests change. */
async function routeV(b) {
  const R = 'V';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 109);
  let u;
  const d0 = await day(p);
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_chair', 'mbx_songsheet', 'mbx_awning', 'mbx_grindcorner'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'town', x: 0, z: 6 }, { floor: 'town', x, z }); return { id, ok: r.ok, reason: r.reason ?? null, length: r.ok ? Math.round(r.length) : null }; }); });
  check(R, "each village object's standing spot can be walked to from the square", walk.every(w => w.ok), walk);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  const w0 = await ev(p, () => ({ inv: JSON.stringify(window.__game.s.inventory), crowns: window.__game.s.crowns }));
  // ── S02 ──
  await until(p, d0 + 1, 10);
  must(await talk(p, 'cael', 'Tankard chair on your step'), R, 'Cael offers The Chair at Supper');
  if (SHOTS) await shot(p, 'V01-chair-on-step', { x: 21.6, z: -1.2, tx: 23.45, tz: -0.3, pitch: -0.35 });
  u = must(await use(p, 'mbx_chair'), R, 'E on her step picks the chair');
  check(R, 'without her leave the chair tells nothing', /you would ask before/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'cael', 'May I look the chair over'), R, 'leave given, outside only'); must(await talk(p, 'tomlin', 'One of your chairs'), R, 'Tomlin: keep it or send it');
  u = must(await use(p, 'mbx_chair'), R, 'the chair turned over');
  check(R, 'the old chalk says HEAD OF TABLE', /HEAD OF TABLE/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'cael', 'How do you mean the table'), R, 'the table plan'); must(await talk(p, 'cael', 'Wipe the chalk', true), R, 'the chair stays, by her window');
  // ── S03 ──
  must(await talk(p, 'tomlin', 'sing that one line twice'), R, 'Tomlin offers The Song with a Missing Verse');
  must(await talk(p, 'tomlin', 'How does the verse go'), R, 'Tomlin\'s verse'); must(await talk(p, 'petch', 'missing verse'), R, 'Petch\'s verse');
  if (SHOTS) await shot(p, 'V02-song-sheet', { x: -14.5, z: 9.4, tx: -12.08, tz: 10.2, pitch: 0 });
  must(await use(p, 'mbx_songsheet'), R, 'E inside the Tankard picks the song sheet');
  must(await talk(p, 'tomlin', 'One joined verse', true), R, 'one joined verse, both credited');
  // ── S04 ──
  must(await talk(p, 'sera', 'New awning'), R, 'Sera offers A Window for the Rain');
  if (SHOTS) await shot(p, 'V03-awning', { x: -18.2, z: 16.0, tx: -21.4, tz: 17.2, pitch: 0.12 });
  u = must(await use(p, 'mbx_awning'), R, 'E at her door picks the awning');
  check(R, 'the poured pail shows the runoff onto Dorran\'s corner (no rain needed)', /straight onto the corner/.test(u.logged?.join(' ')), u);
  must(await use(p, 'mbx_grindcorner'), R, 'both routes measured from the corner');
  must(await talk(p, 'dorran', 'brackets'), R, 'Dorran: brackets, and who cleans'); must(await talk(p, 'sera', 'A shared gutter', true), R, 'a shared gutter');
  // ── S05: the first time is missed ──
  await until(p, d0 + 1, 11);
  must(await talk(p, 'maren', 'waiting on anything'), R, 'Maren offers The Parcel That Could Wait');
  must(await use(p, 'mbx_notice'), R, 'the courier notice'); must(await talk(p, 'tolan', 'by its manifest'), R, 'the manifest, unopened');
  must(await talk(p, 'maren', 'Which do you need first'), R, 'the damper first, before six');
  must(await talk(p, 'maren', 'You carry the damper', true), R, 'the player carries the damper');
  await until(p, d0 + 1, 19);
  u = must(await talk(p, 'maren', 'I missed the time'), R, 'missed: rescheduled, not failed');
  check(R, 'a new time is offered and the quest is still open', /Tomorrow, before six/.test(u.line) && (await ev(p, () => window.__ch.state('mbx_s05'))).startsWith('active'), u.line);
  await until(p, d0 + 2, 10);
  must(await talk(p, 'dorran', 'damper ready'), R, 'the damper from the forge'); must(await talk(p, 'maren', 'Here\'s the damper'), R, 'delivered in time');
  must(await talk(p, 'tolan', 'isn\'t urgent'), R, 'the priority corrected');
  u = must(await use(p, 'mbx_notice'), R, 'the board shows the two columns');
  check(R, 'urgent safety work and ceremonial errands are told apart', /Urgent \(safety\)/.test(u.logged?.join(' ')) && /Ceremonial/.test(u.logged?.join(' ')), u);
  await until(p, d0 + 3, 20);
  const end = await ev(p, () => ({ q: ['mbx_s02', 'mbx_s03', 'mbx_s04', 'mbx_s05'].map(window.__ch.state), shown: ['s02', 's03', 's04', 's05'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    objs: { chair: window.__ch.visible('mbx_chair_seat'), gutter: window.__ch.visible('mbx_gutter'), verse: window.__ch.visible('mbx_songsheet_new') }, inv: JSON.stringify(window.__game.s.inventory), crowns: window.__game.s.crowns }));
  check(R, 'all four done and shown once; the chair is in, the gutter and the new verse are up; no item or crown changed', end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && !end.objs.chair && end.objs.gutter && end.objs.verse && end.inv === w0.inv && end.crowns === w0.crowns, end);
  if (SHOTS) await shot(p, 'V04-gutter', { x: -18.2, z: 16.0, tx: -21.4, tz: 17.2, pitch: 0.12 });
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 109);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_s02', 'mbx_s03', 'mbx_s04', 'mbx_s05'].map(window.__ch.state), gutter: window.__ch.visible('mbx_gutter') }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key, quest and the gutter are back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')) && back.gutter, back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route W (N06 batch C): the well's second way (a small bucket and low hook), Vole's coat given its own peg, and the
 *  drill notice made readable with Pip's observation credited. The base well quest and the player's gear stay as they are. */
async function routeW(b) {
  const R = 'W';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 110);
  let u;
  const d0 = await day(p);
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_wellhook', 'mbx_coatpeg', 'mbx_drillnotice'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'town', x: 0, z: 6 }, { floor: 'town', x, z }); return { id, ok: r.ok, reason: r.reason ?? null }; }); });
  check(R, "each object's standing spot can be walked to from the square", walk.every(w => w.ok), walk);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  const base = await ev(p, () => JSON.stringify([window.__game.s.quests.well, window.__game.S.flag(window.__game.s, 'wellTainted'), window.__game.s.gear]));
  // ── S06 ──
  await until(p, d0 + 1, 10);
  must(await talk(p, 'dorran', 'new well bucket'), R, 'Dorran offers The Well\'s Second Bucket');
  if (SHOTS) await shot(p, 'W01-well-frame', { x: -3.4, z: -0.6, tx: -1.2, tz: 0.6, pitch: -0.2 });
  u = must(await use(p, 'mbx_wellhook'), R, 'E by the well picks the frame post, not the well');
  check(R, 'the lift: a heavy bucket and one high hook', /hook is at head height/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'petch', 'hard for you'), R, 'Petch: the swing at the lip');
  await until(p, d0 + 1, 13);
  must(await talk(p, 'yara', 'hard for you'), R, 'Yara: her wrist, the high hook');
  must(await talk(p, 'dorran', 'A small bucket', true), R, 'a small bucket and a low hook');
  // ── S07 ──
  must(await talk(p, 'tomlin', 'Whose coat'), R, 'Tomlin offers The Coat on the Peg');
  await until(p, d0 + 1, 19);
  must(await talk(p, 'vole', 'hearth peg'), R, 'Vole, on his watch: nobody said');
  if (SHOTS) await shot(p, 'W02-hearth-peg', { x: -17.4, z: 11.0, tx: -19.78, tz: 11.6, pitch: -0.1 });
  u = must(await use(p, 'mbx_coatpeg'), R, 'E in the Tankard picks the hearth peg');
  check(R, 'the coat is looked at, not touched', /Nobody needs to touch the coat/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'vole', 'A peg of its own', true), R, 'a peg of its own by the kegs');
  // ── S06 test, next morning ──
  await until(p, d0 + 2, 9);
  u = must(await use(p, 'mbx_wellhook'), R, 'the new way, tried');
  check(R, 'a small bucket on the low hook; the water is the same and the well is still where you drink', /pour without holding the weight/.test(u.logged?.join(' ')) && /drinking still happens at the well/.test(u.logged?.join(' ')), u);
  // ── S08 ──
  await until(p, d0 + 2, 10);
  must(await talk(p, 'petch', 'back of the contract board'), R, 'Petch offers A Place on the Noticeboard');
  must(await talk(p, 'tolan', 'test the Watch\'s drill notice'), R, 'leave to test the notice');
  if (SHOTS) await shot(p, 'W03-drill-notice', { x: 5.0, z: -6.6, tx: 5.6, tz: -4.22, pitch: 0.05 });
  u = must(await use(p, 'mbx_drillnotice'), R, 'E behind the board picks the drill notice, not the board');
  check(R, 'the official words and the little mark', /tertiary signal/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'petch', 'muster point'), R, 'Petch: the Watch yard'); must(await talk(p, 'pip', 'little mark'), R, 'Pip, by day: it is the gate');
  must(await talk(p, 'tolan', 'short route card', true), R, 'a short route card');
  await until(p, d0 + 3, 9);
  u = must(await use(p, 'mbx_drillnotice'), R, 'the new card');
  const end = await ev(p, () => ({ q: ['mbx_s06', 'mbx_s07', 'mbx_s08'].map(window.__ch.state), shown: ['s06', 's07', 's08'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    objs: { small: window.__ch.visible('mbx_wellsmall'), peg: window.__ch.visible('mbx_coatpeg_coat2'), card: window.__ch.visible('mbx_drillcard') },
    base: JSON.stringify([window.__game.s.quests.well, window.__game.S.flag(window.__game.s, 'wellTainted'), window.__game.s.gear]), pipFlags: Object.keys(window.__ch.flags()).filter(k => /pip.*(home|house|family|parent)/i.test(k)) }));
  check(R, 'all three done and shown once; Pip credited and claimed by nobody; the base well and the gear unchanged', /spotted by Pip/.test(u.logged?.join(' ')) && end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && end.objs.small && end.objs.peg && end.objs.card && end.base === base && !end.pipFlags.length, { u: u.logged, end });
  if (SHOTS) await shot(p, 'W04-small-bucket', { x: -3.4, z: -0.6, tx: -1.2, tz: 0.6, pitch: -0.2 });
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 110);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_s06', 'mbx_s07', 'mbx_s08'].map(window.__ch.state), small: window.__ch.visible('mbx_wellsmall') }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key, quest and the small bucket are back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')) && back.small, back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route E (N07 East): the Ashford leat, from the real save. M04 is built in N08, so it is marked done here as a labelled
 *  FIXTURE, exactly as the card's prerequisite asks. Suspend the complaint; the long public route; households first; a
 *  paid keeper. No item or crown changes; the base quests stay where they were. */
async function routeE(b) {
  const R = 'E';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 111);
  let u;
  const d0 = await day(p);
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_eg_mount', 'mbx_eg_gauge', 'mbx_eg_sluice', 'mbx_eg_lane', 'mbx_eg_board'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'east-ashford', x: 250, z: 12.5 }, { floor: 'east-ashford', x, z }); return { id, ok: r.ok, reason: r.reason ?? null }; }); });
  check(R, "each East object's standing spot can be walked to from Ashford high street", walk.every(w => w.ok), walk);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  await ev(p, () => { const g = window.__game; g.s.quests.mbx_m04 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 }; g.S.updateQuests(g.s); });   // FIXTURE: M04 (N08)
  const w0 = await ev(p, () => ({ inv: JSON.stringify(window.__game.s.inventory), crowns: window.__game.s.crowns, base: JSON.stringify(Object.fromEntries(Object.entries(window.__game.s.quests).filter(([k]) => !k.startsWith('mbx_')))) }));
  // ── E01 ──
  await until(p, d0 + 1, 10);
  must(await talk(p, 'greta', 'bathhouse is half empty'), R, 'Greta offers The Upstream Mark');
  if (SHOTS) await shot(p, 'E01-leat-gauge', { x: 218.6, z: -0.6, tx: 215.7, tz: 0.5, pitch: -0.25 });
  u = must(await use(p, 'mbx_eg_gauge'), R, 'E at the leat head picks the new gauge');
  check(R, 'the new gauge reads from a new post; alone it settles nothing', /Reads from the new post/.test(u.logged?.join(' ')) && (await ev(p, () => window.__ch.state('mbx_e01'))) === 'active:0', u);
  u = must(await use(p, 'mbx_eg_mount'), R, 'the old mounting, read from the rubbing');
  must(await talk(p, 'harl', 'allotment takes'), R, 'Harl: two buckets, twenty years'); must(await talk(p, 'greta', 'what the bathhouse gets'), R, 'Greta: four tubs, now two');
  u = must(await talk(p, 'lira', 'compared with the new one'), R, 'Lira, in Millbrook: not comparable');
  must(await talk(p, 'garrow', 'Suspend the complaint', true), R, 'suspended pending a joint measurement');
  // ── E02 ──
  await until(p, d0 + 2, 10);
  must(await talk(p, 'tam', 'clear Ashford'), R, 'Tam offers A Channel for Two');
  if (SHOTS) await shot(p, 'E02-culvert-grating', { x: 277.8, z: -5.2, tx: 276, tz: -7.2, pitch: -0.55 });
  u = must(await use(p, 'mbx_eg_lane'), R, 'E in the lane picks the grating');
  check(R, 'the culvert is silted, seen from public ground', /choked with silt/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'corwin', 'cross your yard'), R, 'Corwin: Tuesday, range cold, or the lane');
  must(await use(p, 'mbx_eg_sluice'), R, 'the sluice shut and tagged');
  must(await talk(p, 'tam', 'The longer public route', true), R, 'the long public route');
  await until(p, d0 + 4, 10);
  u = must(await use(p, 'mbx_eg_lane'), R, 'the culvert after two days');
  check(R, 'the same blockage cleared without anybody\'s yard', /worked back from the lane hatch/.test(u.logged?.join(' ')), u);
  // ── E03 ──
  must(await talk(p, 'garrow', 'still lists the ore-wash'), R, 'Garrow offers The Share Nobody Drank');
  must(await talk(p, 'tam', 'Copper Hollow wash'), R, 'Tam: not a drop');
  if (SHOTS) await shot(p, 'E03-allocation-board', { x: 270, z: 1.4, tx: 270, tz: -1.72, pitch: 0.05 });
  must(await use(p, 'mbx_eg_board'), R, 'E at the Hall front picks the allocation board'); u = must(await use(p, 'mbx_eg_board'), R, 'the trial posted');
  await until(p, d0 + 5, 10);
  u = must(await use(p, 'mbx_eg_board'), R, 'the trial day recorded');
  check(R, 'nobody went below a minimum in the trial', /Nobody went below a minimum/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'garrow', 'Every present household', true), R, 'households first');
  // ── E04 ──
  await until(p, d0 + 6, 10);
  must(await talk(p, 'lira', 'leat is running again'), R, 'Lira offers When the Water Returns');
  must(await use(p, 'mbx_eg_board'), R, 'a full cycle read'); must(await talk(p, 'edda', 'check the leat gauge'), R, 'Edda agrees, paid'); must(await talk(p, 'tam', 'stand in for Edda'), R, 'Tam agrees as backup');
  must(await talk(p, 'garrow', 'Tam as paid leat-keeper', true), R, 'a paid keeper, a backup, an appeal');
  await until(p, d0 + 7, 10);
  u = must(await use(p, 'mbx_eg_board'), R, 'the finished board');
  const end = await ev(p, () => ({ q: ['mbx_e01', 'mbx_e02', 'mbx_e03', 'mbx_e04'].map(window.__ch.state), shown: ['e01', 'e02', 'e03', 'e04'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    inv: JSON.stringify(window.__game.s.inventory), crowns: window.__game.s.crowns, base: JSON.stringify(Object.fromEntries(Object.entries(window.__game.s.quests).filter(([k]) => !k.startsWith('mbx_')))) }));
  const i0 = JSON.parse(w0.inv), i1 = JSON.parse(end.inv), moved = Object.keys(i1).filter(k => i0[k] !== i1[k]).map(k => `${k} ${i0[k]}→${i1[k]}`);
  // being in Ashford moves the base game's own "The Road East" along (it asks the player to reach the town): stages may
  // move from travel, but no base quest may start, finish or fail because of the East chain
  const bs0 = JSON.parse(w0.base), bs1 = JSON.parse(end.base), baseSame = Object.keys({ ...bs0, ...bs1 }).every(k => bs0[k]?.state === bs1[k]?.state);
  // six game days pass here, and the base game's own life goes on meanwhile (meals, rent); the node tests check that no
  // East step touches an item or a crown. This route checks the base quests and reports what else moved.
  check(R, 'all four done and shown; keeper and appeal posted; no base quest started, finished or failed', /Leat-keeper: Tam Ferrow/.test(u.logged?.join(' ')) && /Uncertain, not guilty/.test(u.logged?.join(' ')) && end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && baseSame, { u: u.logged, end: { q: end.q, shown: end.shown }, moved, crowns: [w0.crowns, end.crowns] });
  console.log('[E] over six days, besides the quests:', moved.join(', ') || 'no item changed', '; crowns', w0.crowns, '→', end.crowns);
  { const b0 = JSON.parse(w0.base), b1 = JSON.parse(end.base); console.log('[E] base quests that differ:', JSON.stringify(Object.keys({ ...b0, ...b1 }).filter(k => JSON.stringify(b0[k]) !== JSON.stringify(b1[k])).map(k => [k, b0[k], b1[k]]))); }
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 111);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_e01', 'mbx_e02', 'mbx_e03', 'mbx_e04'].map(window.__ch.state) }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key and quest is back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')), back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route X (N07 West): the Fernhollow road, from the real save, with M04 as a labelled FIXTURE (N08 builds it). The detour
 *  marked; the cart released on a load limit with its tracing kept; the boardwalk owned by Marra; a capped levy, and a
 *  penniless crossing. */
async function routeX(b) {
  const R = 'X';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 112);
  let u;
  const d0 = await day(p);
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_wr_culvert', 'mbx_wr_detour', 'mbx_wr_cart', 'mbx_wr_trestle', 'mbx_wr_cert', 'mbx_wr_board'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'west-fernhollow', x: -270, z: 6 }, { floor: 'west-fernhollow', x, z }); return { id, ok: r.ok, reason: r.reason ?? null, length: r.ok ? Math.round(r.length) : null }; }); });
  check(R, "each West object's standing spot can be walked to from Fernhollow's green", walk.every(w => w.ok), walk);
  const culvertSafe = await ev(p, () => { const g = window.__game, it = g.world.interactables.find(i => i.id === 'mbx_wr_culvert'); return it.pos.z + 0.3 > 13.3; });
  check(R, 'the culvert is read from the far side of its rail; no objective stands in the culvert', culvertSafe, null);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  await ev(p, () => { const g = window.__game; g.s.quests.mbx_m04 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 }; g.S.updateQuests(g.s); });   // FIXTURE: M04 (N08)
  const w0 = await ev(p, () => ({ crowns: window.__game.s.crowns, base: JSON.stringify(Object.fromEntries(Object.entries(window.__game.s.quests).filter(([k]) => !k.startsWith('mbx_')).map(([k, v]) => [k, v.state]))) }));
  // ── W01 ──
  await until(p, d0 + 1, 10);
  must(await talk(p, 'nettle', 'off the road'), R, 'Nettle offers A Road Worn Crooked');
  if (SHOTS) await shot(p, 'X01-culvert-and-rail', { x: -241.5, z: 16.2, tx: -240, tz: 12.9, pitch: -0.3 });
  u = must(await use(p, 'mbx_wr_detour'), R, 'the worn detour, walked'); check(R, 'the detour is about forty paces longer, said plainly', /40 paces more/.test(u.logged?.join(' ')), u);
  u = must(await use(p, 'mbx_wr_culvert'), R, 'the culvert, from behind the rail');
  must(await talk(p, 'hesk', 'road wage pay'), R, 'Hesk: the map pays for the straight road'); must(await talk(p, 'nettle', 'really go'), R, 'Nettle: round, forty paces');
  must(await talk(p, 'hesk', 'Mark the detour officially', true), R, 'the detour marked; the wage moved');
  // ── W02 ──
  await until(p, d0 + 2, 10);
  must(await talk(p, 'nettle', 'Where\'s your cart'), R, 'Nettle offers The Cart Left Standing');
  if (SHOTS) await shot(p, 'X02-held-cart', { x: -281.2, z: 3.2, tx: -283, tz: 0.4, pitch: -0.35 });
  u = must(await use(p, 'mbx_wr_cart'), R, 'E by the longhouse picks the cart'); check(R, 'both joints traced, signed and dated', /two tracings, signed and dated/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'dorran', 'read a cart joint'), R, 'Dorran, in Millbrook: a bump it was never built for');
  must(await talk(p, 'hesk', 'Release the cart with a temporary wheel', true), R, 'released on a half-load limit');
  const ev2 = await ev(p, () => ({ cart: window.__ch.visible('mbx_wr_cartbed'), tracing: window.__game.S.flag(window.__game.s, 'mbx:e:cartJoints') > 0 }));
  check(R, 'the cart has gone home; the tracing is still on record', !ev2.cart && ev2.tracing, ev2);
  // ── W03 ──
  await until(p, d0 + 3, 10);
  must(await talk(p, 'marra', 'marsh boardwalk safe'), R, 'Marra offers What Holds the Bridge');
  if (SHOTS) await shot(p, 'X03-boardwalk-head', { x: -259.6, z: 54.2, tx: -262, tz: 58.8, pitch: -0.2 });
  must(await use(p, 'mbx_wr_trestle'), R, 'the first trestle\'s brands'); u = must(await use(p, 'mbx_wr_cert'), R, 'the certificate: next inspection blank');
  const k0 = await ev(p, () => window.__game.s.stats.kills);
  must(await talk(p, 'marra', 'safely take'), R, 'Marra\'s sandbag demonstration'); must(await talk(p, 'renn', 'Fernhollow boardwalk'), R, 'Renn: walk it, don\'t fight on it');
  must(await talk(p, 'hesk', 'reduced-load permit with Marra', true), R, 'a permit, Marra named');
  check(R, 'the inspection needed no fight', (await ev(p, () => window.__game.s.stats.kills)) === k0, null);
  // ── W04 ──
  await until(p, d0 + 4, 10);
  must(await talk(p, 'hesk', 'How will the road be paid'), R, 'Hesk offers The First Paid Crossing');
  must(await talk(p, 'tobin', 'cost to keep the road'), R, 'Tobin\'s contract'); must(await talk(p, 'nettle', 'how would you pay'), R, 'Nettle\'s capped levy');
  must(await talk(p, 'hesk', 'A capped levy', true), R, 'a capped levy, free crossing first');
  await ev(p, () => { window.__game.s.crowns = 0; });   // FIXTURE: a penniless player
  await until(p, d0 + 5, 9);
  if (SHOTS) await shot(p, 'X04-road-board', { x: -251, z: 13.2, tx: -251, tz: 15.7, pitch: 0.05 });
  u = must(await use(p, 'mbx_wr_board'), R, 'the road board, with no crowns');
  const end = await ev(p, () => ({ q: ['mbx_w01', 'mbx_w02', 'mbx_w03', 'mbx_w04'].map(window.__ch.state), shown: ['w01', 'w02', 'w03'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0),
    crowns: window.__game.s.crowns, base: JSON.stringify(Object.fromEntries(Object.entries(window.__game.s.quests).filter(([k]) => !k.startsWith('mbx_')).map(([k, v]) => [k, v.state]))) }));
  check(R, 'free crossing first; nothing asked of a penniless player; all four done; no base quest started, finished or failed', /At the top, first/.test(u.logged?.join(' ')) && /Nobody asks you for one/.test(u.logged?.join(' ')) && end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && end.crowns === 0 && end.base === w0.base, { u: u.logged, end });
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 112);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_w01', 'mbx_w02', 'mbx_w03', 'mbx_w04'].map(window.__ch.state) }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key and quest is back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')), back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route K (N07 Coast): the Gullhaven warning, from the real save, with M04 as a labelled FIXTURE (N08 builds it). Hourly
 *  stroke plus a confirmed signal; a contracted keeper with Pasco's own yes, the rehearsal missed once and moved; an inland
 *  marker lit with oil earned at the chandlery; a labelled drill. Audio is muted throughout: every cue is read. */
async function routeK(b) {
  const R = 'K';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 113);
  let u;
  const d0 = await day(p);
  await ev(p, () => { try { window.__game.audio?.mute?.(true); } catch { } });
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_co_bell', 'mbx_co_board', 'mbx_co_locker', 'mbx_co_sea', 'mbx_co_inland'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'south-gullhaven', x: 76, z: 336 }, { floor: 'south-gullhaven', x, z }); return { id, ok: r.ok, reason: r.reason ?? null }; }); });
  check(R, "each Coast object's standing spot can be walked to from Gullhaven's street", walk.every(w => w.ok), walk);
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  await ev(p, () => { const g = window.__game; g.s.quests.mbx_m04 = { stage: 9, state: 'done', startDay: 0, doneDay: 1 }; g.S.updateQuests(g.s); });   // FIXTURE: M04 (N08)
  const w0 = await ev(p, () => ({ base: JSON.stringify(Object.fromEntries(Object.entries(window.__game.s.quests).filter(([k]) => !k.startsWith('mbx_')).map(([k, v]) => [k, v.state]))) }));
  // ── CO01 ──
  await until(p, d0 + 1, 10);
  must(await talk(p, 'morwenna', 'harbour bell'), R, 'Morwenna offers A Warning on a Clear Day');
  u = must(await use(p, 'mbx_co_bell'), R, 'E on the quay picks the bell post'); check(R, 'the rope chart follows a forty-year-old register', /Register of the Pilchard Fleet/.test(u.logged?.join(' ')), u);
  if (SHOTS) await shot(p, 'K01-departure-board', { x: 56.6, z: 356.8, tx: 54.24, tz: 357.5, pitch: 0 });
  must(await use(p, 'mbx_co_board'), R, 'Bree\'s departure board');
  must(await talk(p, 'morwenna', 'mean to the boats'), R, 'Morwenna: it means four o\'clock'); must(await talk(p, 'trewin', 'supposed to warn'), R, 'Trewin: the list is dead');
  must(await talk(p, 'bree', 'Keep the hourly stroke', true), R, 'hourly stroke kept; three strokes and the board for real');
  if (SHOTS) await shot(p, 'K02-bell-post', { x: 47.2, z: 361.2, tx: 49, tz: 363.75, pitch: 0.12 });
  u = must(await use(p, 'mbx_co_bell'), R, 'the bell post\'s board');
  check(R, 'every kind of ring has a sign you can see (a ring for a test, a cross for a warning)', /a black cross on white/.test(u.logged?.join(' ')) && /TEST \(a ring\)/.test(u.logged?.join(' ')), u);
  // ── CO02 ──
  await until(p, d0 + 2, 10);
  must(await talk(p, 'trewin', 'Who watches the light'), R, 'Trewin offers The Keeper\'s Other Shift');
  must(await talk(p, 'bree', 'really go out'), R, 'Bree: dawn and dusk');
  if (SHOTS) await shot(p, 'K03-backup-locker', { x: 150.8, z: 376.6, tx: 148.3, tz: 378, pitch: -0.1 });
  must(await use(p, 'mbx_co_locker'), R, 'E at the cottage picks the locker');
  must(await talk(p, 'pasco', 'light\'s backup'), R, 'Pasco says yes himself'); must(await talk(p, 'trewin', 'Trewin contracted', true), R, 'a contracted keeper and a consenting backup');
  await until(p, d0 + 5, 10);                                                  // away past the rehearsal: nothing happens
  u = must(await use(p, 'mbx_co_locker'), R, 'the missed rehearsal'); check(R, 'a missed rehearsal is moved; nothing happened because of it', /Nothing happened because of it/.test(u.logged?.join(' ')), u);
  await until(p, d0 + 5, 17);
  u = must(await use(p, 'mbx_co_locker'), R, 'the handover rehearsed'); check(R, 'Pasco lights the hand lamp and signs', /Pasco lights the hand lamp twice/.test(u.logged?.join(' ')), u);
  // ── CO03 ──
  await until(p, d0 + 6, 10);
  must(await talk(p, 'treloar', 'lost something on the road'), R, 'Treloar offers The Light Facing Inland');
  await until(p, d0 + 6, 21);
  must(await use(p, 'mbx_co_sea'), R, 'the light from the quay end, after dark'); u = must(await use(p, 'mbx_co_inland'), R, 'the Saltway rise, after dark');
  check(R, 'from inland nothing marks the way down', /Nothing marks where the road comes down/.test(u.logged?.join(' ')), u);
  await until(p, d0 + 7, 10);
  must(await talk(p, 'trewin', 'serve the Saltway'), R, 'two layouts'); must(await talk(p, 'bree', 'A small inland marker', true), R, 'an inland marker lamp');
  must(await talk(p, 'pasco', 'work an hour'), R, 'an hour at the chandlery for the oil');
  await until(p, d0 + 7, 21);
  if (SHOTS) await shot(p, 'K04-inland-marker-night', { x: 71.2, z: 311.4, tx: 78.4, tz: 318.3, pitch: 0.05 });
  u = must(await use(p, 'mbx_co_inland'), R, 'the rise, the same dark hour'); const sea = must(await use(p, 'mbx_co_sea'), R, 'the quay end, the same hour');
  check(R, 'at the same hour, the inland marker reads as a shape and the sea light still sweeps', /slatted cross plain as a signpost/.test(u.logged?.join(' ')) && /seaward/.test(sea.logged?.join(' ')), { u, sea });
  // ── CO04 ──
  await until(p, d0 + 8, 11);
  must(await talk(p, 'bree', 'tested the whole warning'), R, 'Bree offers When the Bell Is Answered');
  must(await talk(p, 'bree', 'Call the drill'), R, 'a labelled drill');
  must(await use(p, 'mbx_co_bell'), R, 'the harbour response'); must(await use(p, 'mbx_co_inland'), R, 'the inland response');
  u = must(await talk(p, 'lowdy', 'ran off the flats'), R, 'Lowdy, shown the board, not named');
  must(await talk(p, 'bree', 'Small drills by appointment', true), R, 'drills by appointment; next inspection posted');
  const snap = await ev(p, () => JSON.stringify(window.__ch.flags()));
  must(await use(p, 'mbx_co_bell'), R, 'the drill repeated'); must(await use(p, 'mbx_co_inland'), R, 'the drill repeated, inland');
  const end = await ev(p, () => ({ q: ['mbx_co01', 'mbx_co02', 'mbx_co03', 'mbx_co04'].map(window.__ch.state), flags: JSON.stringify(window.__ch.flags()), lamp: window.__ch.visible('mbx_co_markerlamp'),
    base: JSON.stringify(Object.fromEntries(Object.entries(window.__game.s.quests).filter(([k]) => !k.startsWith('mbx_')).map(([k, v]) => [k, v.state]))) }));
  check(R, 'all four done; repeating the drill adds nothing; the marker lamp stands; no base quest started, finished or failed', end.q.every(x => x.startsWith('done')) && end.flags === snap && end.lamp && end.base === w0.base, end.q);
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 113);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_co01', 'mbx_co02', 'mbx_co03', 'mbx_co04'].map(window.__ch.state), lamp: window.__ch.visible('mbx_co_markerlamp') }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key, quest and the marker lamp are back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')) && back.lamp, back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

/** Route Q (N08 batch A): the investigation M01 → M05 from the real save, with no optional quest. M02 published; the
 *  stone's reference cross-referenced; the inspection started at the crossing; the sluice worked by hand; the channel
 *  isolated. The Old Mill's base state and the Ember delivery are read and left alone. */
async function routeQ(b) {
  const R = 'Q';
  const { p, errs } = await open(b, JSON.stringify(FIX.free), 114);
  let u;
  const d0 = await day(p);
  const walk = await ev(p, () => { const g = window.__game; return ['mbx_m_divboard', 'mbx_m_branches', 'mbx_m_sluice'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'town', x: 0, z: 6 }, { floor: 'town', x, z }); return { id, ok: r.ok, reason: r.reason ?? null }; }).concat(['mbx_m_upstream'].map(id => { const it = g.world.interactables.find(i => i.id === id), x = it.pos.x + 0.3 * Math.sin(it.facing), z = it.pos.z + 0.3 * Math.cos(it.facing);
    const r = g.nav.route({ floor: 'east-farm', x: 100, z: 0 }, { floor: 'east-farm', x, z }); return { id, ok: r.ok, reason: r.reason ?? null }; })); });
  check(R, 'the East Gate objects route from the square, the brook head from Brookfield\'s yard (the mill and the ford lie on open country with no walk grid)', walk.every(w => w.ok), walk);
  const base0 = await ev(p, () => ({ ember: window.__game.s.story.ember, censer: window.__game.s.story.censer, mq1: JSON.stringify(window.__game.s.quests.mq1) }));
  await until(p, d0 + 1, 7);
  must(await use(p, 'mbx_receipt'), R, 'M01: the receipt'); must(await use(p, 'mbx_notice'), R, 'M01: the notice');
  await until(p, d0 + 1, 9);
  must(await talk(p, 'tolan', 'Will you register it'), R, 'M01: registered'); must(await talk(p, 'tolan', 'Keep it at home. File', true), R, 'M01: kept at home');
  await until(p, d0 + 2, 9);
  must(await talk(p, 'brannic', 'wage entry'), R, 'M02: wage entry'); must(await talk(p, 'dorran', 'tool checkout'), R, 'M02: tool checkout');
  await until(p, d0 + 2, 13);
  must(await talk(p, 'yara', 'how long someone'), R, 'M02: Yara'); must(await use(p, 'mbx_notice'), R, 'M02: the timeline');
  must(await talk(p, 'brannic', 'Publish the correction', true), R, 'M02: published');
  // ── M03 ──
  await until(p, d0 + 3, 10);
  must(await talk(p, 'lira', 'replaying old orders'), R, 'Lira offers The Stone That Kept Receipts');
  if (SHOTS) await shot(p, 'Q01-service-stone', { x: -37.4, z: 61.0, tx: -39.6, tz: 62.2, pitch: -0.25 });
  u = must(await use(p, 'mbx_m_stone'), R, 'E outside the mill picks the service stone');
  check(R, 'three impressions; the ward light named by the save\'s own Ember delivery', /HALE HOUSEHOLD/.test(u.logged?.join(' ')) && new RegExp(base0.ember === 'chapel' ? 'chapel brazier' : 'Spire vault').test(u.logged?.join(' ')), { u, ember: base0.ember });
  must(await talk(p, 'lira', 'safe service diagram'), R, 'Lira matches the diagram');
  u = must(await use(p, 'mbx_m_switch'), R, 'the hand switch to TEST'); check(R, 'isolated, the third order is an error, not a chore', /an error, not a chore/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'tolan', 'household was the mill-race order'), R, 'the Hale household, closed');
  must(await talk(p, 'tolan', 'Cross-reference it', true), R, 'cross-referenced; the original archived');
  // ── M04 ──
  await until(p, d0 + 4, 10);
  must(await talk(p, 'renn', 'wrong at the East Gate'), R, 'Renn offers Where the Water Waits');
  if (SHOTS) await shot(p, 'Q02-diversion-board', { x: 39.2, z: 10.6, tx: 41.5, tz: 10.0, pitch: 0 });
  u = must(await use(p, 'mbx_m_divboard'), R, 'E inside the East Gate picks the diversion board');
  check(R, 'two claims, and the protocol\'s stamped default against the Varleys', /VARLEY HOUSEHOLD: INSPECTION IN DEFAULT/.test(u.logged?.join(' ')), u);
  must(await use(p, 'mbx_m_branches'), R, 'the two branches');
  must(await talk(p, 'hobb', 'Brookfield need'), R, 'Hobb, in his fields'); must(await talk(p, 'renn', 'patrol need'), R, 'Renn: one low hour');
  must(await talk(p, 'renn', 'Start at the crossing', true), R, 'the inspection starts at the crossing');
  // ── M05 ──
  await until(p, d0 + 5, 10);
  must(await talk(p, 'lira', 'help me measure'), R, 'Lira offers The Measure of a Promise');
  u = must(await use(p, 'mbx_m_ford'), R, 'the ford, with the patrol'); check(R, 'the crossing\'s own scene, and the same plank', /With Renn's patrol you wade/.test(u.logged?.join(' ')) && /BROOK CREW/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'tolan', 'last inspected'), R, 'the archive: the crew reassigned thirty-one years ago');
  const k5 = await ev(p, () => window.__game.s.stats.kills);
  if (SHOTS) await shot(p, 'Q03-diversion-sluice', { x: 46.6, z: 1.2, tx: 45.4, tz: -1.15, pitch: -0.25 });
  for (let i = 0; i < 3; i++) u = must(await use(p, 'mbx_m_sluice'), R, `the sluice, step ${i + 1}`);
  // mana moves with thirst (its cap follows hydration), so the browser can't use it as a no-spell check; the node test
  // checks it on the pure path. Here: no spell is selectable from these steps, and nothing was fought.
  check(R, 'three ordered hand steps, nobody in default, nothing fought', /Nobody is in default now/.test(u.logged?.join(' ')) && !/spell|cast|mana/i.test(u.logged?.join(' ')) && (await ev(p, () => window.__game.s.stats.kills)) === k5, u);
  must(await talk(p, 'lira', 'Keep the channel isolated', true), R, 'isolated; the field ditch');
  // ── M06 ──
  await until(p, d0 + 6, 10);
  must(await talk(p, 'brannic', 'what the ward protocol is for'), R, 'Brannic offers The Quiet Auditor');
  if (SHOTS) await shot(p, 'Q04-archive-drawer', { x: 13.4, z: -11.2, tx: 13.6, tz: -13.5, pitch: -0.35 });
  u = must(await use(p, 'mbx_m_archive'), R, 'E at the back of the Counting House picks the archive drawer');
  check(R, 'the mandate, and its one sixty-year-old correction', /no keeper of the wards be left unpaid/.test(u.logged?.join(' ')) && /paid in fish/.test(u.logged?.join(' ')), u);
  u = must(await talk(p, 'aldric', 'settling the wards change'), R, 'Aldric, at the Spire');
  check(R, 'Aldric\'s account follows this save\'s deliveries', base0.ember === 'tower' && base0.censer === 'tower' ? /Both stones sit in my vault/.test(u.line) : base0.ember === 'chapel' && base0.censer === 'chapel' ? /chapel brazier/.test(u.line) : /One stone in my vault|staff/.test(u.line), { line: u.line, base0 });
  must(await talk(p, 'brannic', 'Can we show it that'), R, 'the missing crew and the unpaid hour');
  must(await talk(p, 'brannic', 'Keep it offline', true), R, 'offline; questions transcribed by hand');
  u = must(await use(p, 'mbx_m_protocol'), R, 'the protocol stone, offline'); check(R, 'offline: only its own questions, copied by hand', /WHO DID THE WORK/.test(u.logged?.join(' ')), u);
  // ── M07, with no regional chain played ──
  await until(p, d0 + 7, 10);
  must(await talk(p, 'brannic', 'What else does the hearing need'), R, 'Brannic offers Three Kinds of Work');
  for (const re of ['Ashford', 'Fernhollow', 'Gullhaven']) { u = must(await use(p, 'mbx_m_ledgers'), R, `the public ledger: ${re}`); check(R, `${re}: read from the public record, marked as no firsthand testimony`, new RegExp(re).test(u.logged?.join(' ')) && /Firsthand accounts: none on file/.test(u.logged?.join(' ')), u); }
  u = must(await talk(p, 'brannic', 'people still argue about'), R, 'one assumption per region');
  check(R, 'Brannic says plainly nobody will pretend you were there', /nobody will pretend you were there/.test(u.line), u.line);
  // ── M08: with the households; the trial day missed once, then kept ──
  await until(p, d0 + 8, 10);
  must(await talk(p, 'lira', 'test before it chooses'), R, 'Lira offers Borrowed Authority');
  must(await talk(p, 'lira', 'Go with the east-row households', true), R, 'the households\' trial, one reservation');
  await until(p, d0 + 9, 18);
  u = must(await use(p, 'mbx_m_trialrow'), R, 'the trial day, missed'); check(R, 'a missed trial day is moved, nothing left half-done', /Nothing was left half-done/.test(u.logged?.join(' ')), u);
  await until(p, d0 + 10, 10);
  if (SHOTS) await shot(p, 'Q05-shared-drain', { x: 32.0, z: -2.6, tx: 33.5, tz: -4.8, pitch: -0.45 });
  u = must(await use(p, 'mbx_m_trialrow'), R, 'with the households'); check(R, 'one safety oversight put right: the boundary shut-off tagged', /nobody has tagged the water shut-off/.test(u.logged?.join(' ')), u);
  await until(p, d0 + 10, 17);
  u = must(await use(p, 'mbx_m_trialyard'), R, 'the other trial, by its result'); check(R, 'the crew\'s trial ran fairly on its own', /new and square/.test(u.logged?.join(' ')), u);
  await until(p, d0 + 11, 10);
  must(await talk(p, 'renn', 'yard rail'), R, 'Renn: fast, and the lanterns'); must(await talk(p, 'lira', 'what each trial was good at'), R, 'the comparison, published');
  // ── M09: designated speakers, the public record, the planning task ──
  must(await talk(p, 'brannic', 'ready to hear it'), R, 'Brannic offers A Public Accounting');
  if (SHOTS) await shot(p, 'Q06-evidence-board', { x: 4.5, z: 8.6, tx: 4.5, tz: 11.2, pitch: 0.05 });
  u = must(await use(p, 'mbx_m_hearing'), R, 'E in the square picks the evidence board');
  u = must(await talk(p, 'brannic', 'Present the findings'), R, 'the three findings');
  check(R, 'Maren speaks first (the households\' trial); the regions are read from the record by the clerk; nobody named as a cause', /Maren speaks first/.test(u.line) && /read from the public record by the clerk/.test(u.line) && /Nobody is named as a cause/.test(u.line), u.line);
  must(await talk(p, 'brannic', 'written objection on file'), R, 'Aldric\'s written objection, read by the chair');
  must(await talk(p, 'brannic', 'doesn\'t settle who pays'), R, 'uncertainty admitted');
  u = must(await use(p, 'mbx_m_hearing'), R, 'what each policy requires'); check(R, 'four policies, each with costs, and the safety floor', /Custodial Register/.test(u.logged?.join(' ')) && /Living Charter board/.test(u.logged?.join(' ')) && /safety floor/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'tolan', 'roles and budget'), R, 'the planning task: accountable roles and a budget');
  must(await talk(p, 'brannic', 'Anonymised findings only', true), R, 'anonymised findings');
  // ── M10: drafts are free; one activation ──
  await until(p, d0 + 12, 10);
  must(await talk(p, 'brannic', 'board ready for a choice'), R, 'Brannic offers The Rules We Can Keep');
  u = must(await use(p, 'mbx_m_hearing'), R, 'the duties board');
  check(R, 'all four policies with authority, weekly work and cost, before any choice', ['Custodial Register', 'Household Consent', 'Separate Circuits', 'Living Charter board'].every(n => u.logged?.join(' ').includes(n)) && /safety floor/.test(u.logged?.join(' ')) && (await ev(p, () => window.__game.S.flag(window.__game.s, 'mbx:d:mbx_m10'))) === 0, u);
  must(await talk(p, 'brannic', 'Draft: Separate Circuits'), R, 'a draft');
  must(await talk(p, 'brannic', 'Change the draft to Custodial Register'), R, 'the draft changed');
  u = must(await talk(p, 'brannic', 'public version of the draft'), R, 'the public version read');
  check(R, 'the warning before activation: permanent for this game', /Activating it is permanent for this game/.test(u.line) && (await ev(p, () => window.__game.S.flag(window.__game.s, 'mbx:d:mbx_m10'))) === 0, u.line);
  must(await talk(p, 'brannic', 'Activate the drafted policy', true), R, 'the Custodial Register, activated');
  const again = await talk(p, 'brannic', 'Activate the drafted policy', true);
  check(R, 'a second confirm finds nothing to activate; one policy recorded', !!again.err && (await ev(p, () => window.__game.S.flag(window.__game.s, 'mbx:d:mbx_m10'))) === 1, again);
  // ── M11: three faults, a retreat, then the projection contained in a real fight ──
  await until(p, d0 + 13, 10);
  must(await talk(p, 'lira', 'Something changed'), R, 'Lira offers A System Learns to Stop');
  must(await talk(p, 'lira', 'isolation plan'), R, 'the plan under the Register'); must(await talk(p, 'tolan', 'Assign the prepared'), R, 'roles assigned');
  for (const f of ['mbx_m_sluice', 'mbx_m_stone', 'mbx_m_protocol']) { u = must(await use(p, f), R, `fault: ${f}`); }
  must(await talk(p, 'renn', 'Contain the projection', true), R, 'containment chosen');
  const fight = await ev(p, async () => {
    const g = window.__game, H = () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; g.s.hp = 100; };
    g.teleport(-38.2, 56, 0); for (let i = 0; i < 60; i++) { H(); g.step(0.05); }
    const pieces = g.enemies.list.filter(e => e.tag === 'mbx_projection' && e.alive);
    const kinds = pieces.map(e => e.kind);
    g.enemies.damage(pieces[0], 999, performance.now() / 1000); for (let i = 0; i < 30; i++) { H(); g.step(0.05); }
    const downOne = g.S.flag(g.s, 'mbx:v:projDown');
    g.teleport(0, 6, 0); for (let i = 0; i < 60; i++) { H(); g.step(0.05); }   // retreat into town
    const afterRetreat = { left: g.enemies.list.filter(e => e.tag === 'mbx_projection' && e.alive).length, down: g.S.flag(g.s, 'mbx:v:projDown'), faults: ['mbx_m_sluice', 'mbx_m_stone', 'mbx_m_protocol'].every(f => g.S.flag(g.s, 'mbx:k:fault:' + f) > 0) };
    g.teleport(-38.2, 56, 0); for (let i = 0; i < 60; i++) { H(); g.step(0.05); }
    const back = g.enemies.list.filter(e => e.tag === 'mbx_projection' && e.alive);
    for (const e of back) g.enemies.damage(e, 999, performance.now() / 1000); for (let i = 0; i < 60; i++) { H(); g.step(0.05); }
    return { kinds, downOne, afterRetreat, back: back.length, isolated: g.S.flag(g.s, 'mbx:k:projectionIsolated') > 0, debt: g.s.debt };
  });
  check(R, 'three plain shades rise at the junction; one put down; a retreat settles them and keeps every fault fixed; all three again on return, then isolated; no debt', fight.kinds.length === 3 && fight.kinds.every(k => k === 'shade') && fight.downOne === 1 && fight.afterRetreat.left === 0 && fight.afterRetreat.down === 0 && fight.afterRetreat.faults && fight.back === 3 && fight.isolated && fight.debt === 0, fight);
  if (SHOTS) await shot(p, 'Q07-service-junction', { x: -36.0, z: 57.6, tx: -38.2, tz: 61.2, pitch: -0.4 });
  u = must(await use(p, 'mbx_f_junction'), R, 'essential service verified'); check(R, 'water, gates and the clinic steady', /Nothing was cut that people need/.test(u.logged?.join(' ')), u);
  // ── M12 ──
  await until(p, d0 + 14, 10);
  must(await talk(p, 'tolan', 'Is it over'), R, 'Tolan offers The Last Ordinary Morning');
  u = must(await use(p, 'mbx_m_hearing'), R, 'the morning board'); check(R, 'the board shows the week under the Register: benefit and cost', /Custodial Register/.test(u.logged?.join(' ')) && /Still costing/.test(u.logged?.join(' ')), u);
  must(await talk(p, 'sera', 'How has the week gone'), R, 'Sera: a complaint, written, answered');
  u = must(await use(p, 'mbx_m_ledgers'), R, 'the regional follow-up'); check(R, 'no region writes as a friend: the record says nobody did, fairly', /nobody there has written to you/.test(u.logged?.join(' ')), u);
  if (SHOTS) await shot(p, 'Q08-home-notice', { x: -30.5, z: -8.4, tx: -30.5, tz: -10.1, pitch: 0.05 });
  await ev(p, () => window.__ch.steps(90));                                    // let the ledger station finish
  u = await ev(p, () => {                                   // E at the notice, as a player; the helper's press closes dialogs, so press here
    const g = window.__game, it = g.world.interactables.find(i => i.id === 'mbx_m_home'); window.__ch.calm();
    g.teleport(it.pos.x + 0.3 * Math.sin(it.facing), it.pos.z + 0.3 * Math.cos(it.facing), it.facing);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true })); g.step(0.1); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', bubbles: true })); g.step(0.1);
    return { open: document.querySelectorAll('[data-closing]').length };
  });
  if (SHOTS) await p.screenshot({ path: path.join(OUT, 'Q09-closing-dialog.png') });
  const closed = await ev(p, () => { const b = document.querySelector('[data-closing="3"]'); if (!b) return { err: 'no closing modal' }; b.click(); return { ok: true }; });
  check(R, 'at home, the closing choice is offered as a dialog and chosen (a quiet evening)', !!closed.ok, closed);
  // ── N10: public work in free play, after the ending ──
  await until(p, d0 + 15, 10);
  const vr = n => ev(p, n => window.__game.S.flag(window.__game.s, `mbx:v:k${n}:var`) - 1, n);
  must(await talk(p, 'brannic', 'Any public repairs'), R, 'K01 offered by Brannic');
  u = must(await talk(p, 'brannic', 'Read me the order'), R, 'the work order read');
  check(R, 'K01: fee, materials and the person affected are shown before accepting', /Fee \d+ crowns/.test(u.line) && /costs you nothing/.test(u.line), u.line);
  must(await talk(p, 'brannic', 'Accept this work order', true), R, 'K01 accepted');
  const rt = ['mbx_notice', 'mbx_toolmark', 'mbx_shelf'][await vr(1)];
  u = must(await use(p, rt), R, 'materials drawn at ' + rt); u = must(await use(p, rt), R, 'the repair');
  await until(p, d0 + 15, 21);                                                  // the client has gone home: the public record
  let c0 = await ev(p, () => window.__game.s.crowns);
  u = must(await use(p, 'mbx_m_hearing'), R, 'a public completion record'); await ev(p, () => window.__ch.steps(30));
  await use(p, 'mbx_m_hearing'); await ev(p, () => window.__ch.steps(30));
  let paidK = await ev(p, () => ({ c: window.__game.s.crowns, st: window.__ch.state('mbx_k01'), r: window.__game.s.log.filter(l => /Receipt mbx_k01-1/.test(l.text)).length }));
  check(R, 'K01: one receipt and one fee, though the board was used twice', paidK.st.startsWith('done') && paidK.r === 1 && paidK.c - c0 >= 16 && paidK.c - c0 <= 20, paidK);
  await until(p, d0 + 16, 10);
  must(await talk(p, 'fenn', 'reporting trouble'), R, 'K03 offered by Fenn');
  // the yard is out in the Vale, where hounds roam: the tester is kept on its feet (labelled), as in the M11 fight
  const heal = () => ev(p, () => { const g = window.__game; for (let i = 0; i < 20; i++) { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; n.fatigue = 10; g.s.hp = 100; g.step(0.1); } });
  must(await talk(p, 'fenn', 'Take the job', true), R, 'K03 taken');
  const hz = ['wolves', 'tool', 'tracks'][await vr(3)];
  await heal(); must(await use(p, 'mbx_k_clue1'), R, 'clue one'); await heal(); must(await use(p, 'mbx_k_clue2'), R, 'clue two');
  if (SHOTS) await shot(p, 'Q10-work-yard', { x: -30.0, z: 47.6, tx: -30.0, tz: 53.0, pitch: -0.3 });
  if (hz === 'wolves') {
    const f = await ev(p, () => { const g = window.__game, H = () => { const n = g.s.needs; n.calories = 2500; n.hydration = 2500; g.s.hp = 100; };
      for (let i = 0; i < 40; i++) { H(); g.step(0.05); }
      const w = g.enemies.list.filter(e => e.tag === 'mbx_k03' && e.alive); const kinds = w.map(e => e.kind);
      for (const e of w) g.enemies.damage(e, 999, performance.now() / 1000); for (let i = 0; i < 40; i++) { H(); g.step(0.05); }
      return { kinds, remedy: g.S.flag(g.s, 'mbx:v:k3:remedy') }; });
    check(R, 'K03 (wolves): two wolves rise at the yard and are driven off', f.kinds.length === 2 && f.kinds.every(k => k === 'wolf') && f.remedy === 1, f);
  } else {
    const k = await ev(p, () => { const g = window.__game, before = g.enemies.list.filter(e => e.tag === 'mbx_k03').length; g.GS.onKill(g.s, 'wolf', null); g.S.updateQuests(g.s); return { before, st: window.__ch.state('mbx_k03') }; });
    check(R, `K03 (${hz}): nothing to fight, and a kill elsewhere does not close it`, k.before === 0 && k.st === 'active:2', k);
    await heal(); must(await use(p, 'mbx_k_site'), R, 'the remedy the clues support');
  }
  await heal(); must(await use(p, 'mbx_k_site'), R, 'the work route walked');
  await ev(p, () => window.__game.teleport(0, 6, 0)); await heal(); c0 = await ev(p, () => window.__game.s.crowns);
  must(await talk(p, 'fenn', 'yard is usable'), R, 'K03 reported');
  paidK = await ev(p, () => ({ c: window.__game.s.crowns, st: window.__ch.state('mbx_k03') }));
  check(R, 'K03: paid once for the cause found', paidK.st.startsWith('done') && paidK.c - c0 === 24, paidK);
  await until(p, d0 + 17, 10);
  must(await talk(p, 'brannic', 'Is an inspection due'), R, 'K04 offered');
  u = must(await talk(p, 'brannic', 'inspection sheet'), R, 'the inspection sheet');
  check(R, 'K04: the sheet goes through the Custodial Register (the committed policy)', /Custodial Register/.test(u.line), u.line);
  must(await talk(p, 'brannic', 'Take the inspection', true), R, 'K04 taken');
  const ic = await vr(4), it = ['mbx_m_sluice', 'mbx_m_stone', 'mbx_f_junction'][ic], nChecks = [3, 2, 3][ic];
  for (let i = 0; i < nChecks; i++) { await heal(); must(await use(p, it), R, `check ${i + 1}`); }
  await ev(p, () => window.__ch.steps(20));
  let filed = { err: 'no clerk' };
  for (const clerk of ['tolan', 'lira', 'brannic']) { filed = await talk(p, clerk, 'File', true); if (!filed.err) break; }
  check(R, 'K04: filed with the register keeper at the counter', !filed.err, filed);
  await heal(); must(await use(p, it), R, 'the tag hung');
  const k4 = await ev(p, () => ({ st: window.__ch.state('mbx_k04'), pol: window.__game.S.flag(window.__game.s, 'mbx:d:mbx_m10') }));
  check(R, 'K04 done; the policy is still the one chosen', k4.st.startsWith('done') && k4.pol === 1, k4);
  await until(p, d0 + 18, 9);
  const leak = await ev(p, () => window.__game.s.log.map(l => l.text).join(' '));
  check(R, 'offline transcription: no later line states what only the supervised read could know', !/41 open orders/.test(leak), null);
  const end = await ev(p, () => ({ q: ['mbx_m01', 'mbx_m02', 'mbx_m03', 'mbx_m04', 'mbx_m05', 'mbx_m06', 'mbx_m07', 'mbx_m08', 'mbx_m09', 'mbx_m10', 'mbx_m11', 'mbx_m12'].map(window.__ch.state), shown: ['m03', 'm04', 'm05', 'm06', 'm08', 'm09', 'm10', 'm11'].map(k => window.__game.S.flag(window.__game.s, 'mbx:c:' + k) > 0), ready: window.__game.S.flag(window.__game.s, 'mbx:k:keepsake') > 0, debt: window.__game.s.debt, free: window.__game.s.story.freePlay, ending: window.__game.s.story.ending,
    optional: Object.keys(window.__game.s.quests).filter(k => k.startsWith('mbx_') && !/^mbx_m\d/.test(k) && window.__game.s.quests[k].state === 'done'),
    ember: window.__game.s.story.ember, censer: window.__game.s.story.censer, mq1: JSON.stringify(window.__game.s.quests.mq1), tag: window.__ch.visible('mbx_m_sluicetag') }));
  check(R, 'M01–M12 done from POST with no optional quest; the debt still cleared, free play on; the Ember, Censer and Old Mill states unchanged; the tag hangs on the sluice', end.ready && end.debt === 0 && end.free && end.q.every(x => x.startsWith('done')) && end.shown.every(Boolean) && !end.optional.length && end.ember === base0.ember && end.censer === base0.censer && end.mq1 === base0.mq1 && end.tag, end);
  const saved = await ev(p, k => localStorage.getItem(k), KEY);
  const flags = Object.fromEntries(Object.entries(JSON.parse(saved).s.story.flags).filter(([k]) => k.startsWith('mbx:')).sort());
  await p.close();
  const r2 = await open(b, saved, 114);
  const back = await ev(r2.p, () => ({ flags: window.__ch.flags(), q: ['mbx_m03', 'mbx_m04', 'mbx_m05', 'mbx_m06', 'mbx_m07', 'mbx_m08', 'mbx_m09', 'mbx_m10', 'mbx_m11', 'mbx_m12'].map(window.__ch.state) }));
  const sub = Object.fromEntries(Object.entries(back.flags).filter(([k]) => k in flags));
  check(R, 'after a reload: every saved key and quest is back', JSON.stringify(sub) === JSON.stringify(flags) && back.q.every(x => x.startsWith('done')), back.q);
  await r2.p.close();
  return [...errs, ...r2.errs];
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch();
  const errs = [];
  const only = (process.env.ROUTES || '').split(',').filter(Boolean);
  for (const r of [routeA, routeB, routeC, routeL, routeM, routeY, routeR, routeF, routeV, routeW, routeE, routeX, routeK, routeQ].filter(r => !only.length || only.includes(r.name.slice(5)))) { try { errs.push(...await r(b)); } catch (e) { check(r.name, 'route ran to the end', false, String(e).slice(0, 400)); } }
  await b.close();
  check('all', 'no page errors', errs.length === 0, errs.slice(0, 5));
  const failed = results.filter(r => !r.ok);
  fs.writeFileSync(path.join(OUT, 'charter.json'), JSON.stringify({ results, errs }, null, 2));
  console.log(`${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})();
