// Playtest pass: the harness's hands. A run built from these helpers plays with the game's real inputs only:
//   - walking: the bot's movement layer in TEST DRIVER mode (__autoplay.drive): the same path search, facing, movement
//     keys, jump and stuck recovery as the bot's own tasks; nothing is teleported. The bot's combat layer still answers
//     anything that attacks on the way (reported per run as bot-controlled combat).
//   - using things and opening a conversation: the interact key, pressed by the driver while standing at the spot and
//     facing the thing or the person; conversation choices, services and menus: real clicks on the real buttons; the
//     map's "walk to a place you know": a real click.
//   - passing time and keeping the body going: the bot's own Self-care mode (a bot-controlled segment, reported with
//     its game time) or waiting on the spot.
// Reads (positions, quest stages, the log) go through __game; nothing here writes game state.
const { ev, run, snap } = require('./session.cjs');

const T = { segments: [], events: [], stuck: [], combat: 0 };
function note(kind, what, extra = {}) { T.events.push({ kind, what, ...extra }); }
const gameMin = p => ev(p, () => window.__game.s.minutes);

/** Walk (and optionally use) until the driver reports how it ended; game seconds capped. */
async function drive(p, t, capSec = 1800) {
  await ev(p, t => { const A = window.__autoplay; if (!A.on) A.start(); A.driver(true); A.drive(t); }, t);
  const initial = await ev(p, () => window.__game.s.stats?.collapses);
  let waited = 0;
  while (waited < capSec) {
    await run(p, 2); waited += 2;
    const st = await ev(p, () => {
      const A = window.__autoplay;
      // A delayed pointer-lock change can open Pause after Self-care has handed back.
      // Resume only that menu. Leave conversations and all story choices to the caller.
      const m = [...document.querySelectorAll('.modal')].pop();
      const resume = A.driving && m?.querySelector('h2')?.textContent.trim() === 'Paused'
        && m.querySelector('[data-save]') && m.querySelector('[data-close]');
      if (resume) resume.click();
      return { collapses: window.__game.s.stats?.collapses, d: A.driving, done: A.drivenDone, fight: /Fighting/.test(A.diag.task?.label ?? ''), resumed: !!resume };
    });
    if (st.resumed) { T.segments.push({ kind: 'resume', task: t.label, at: await gameMin(p) }); console.log('Resumed pause menu during', t.label); }
    if (require('./timetable.cjs').interrupted(initial, st.collapses)) {
      await ev(p, () => window.__autoplay.driver(true));
      T.segments.push({ kind: 'collapse', task: t.label, at: await gameMin(p) });
      return { done: 'collapse', sec: waited, err: 'Recover before travelling again' };
    }
    if (st.fight) T.combat += 2;
    if (!st.d) return { done: st.done, sec: waited };
  }
  const d = await ev(p, () => window.__autoplay.diag);
  T.stuck.push({ to: t, diag: { task: d.task, nav: d.nav } });
  await ev(p, () => window.__autoplay.driver(true));
  return { done: 'cap', sec: waited, nav: d.nav };
}
async function goTo(p, x, z, near = 2, label = 'Walking') { return drive(p, { x, z, near, label }); }

/** Stand beside a world object, facing it, and press the interact key. Returns the log lines that followed. */
async function useAt(p, id, settle = 3) {
  const it = await ev(p, id => { const i = window.__game.world.interactables.find(i => i.id === id); return i ? { x: i.pos.x, z: i.pos.z, f: i.facing ?? null, r: i.radius, hidden: !!i.hidden } : null; }, id);
  if (!it) return { err: 'no ' + id }; if (it.hidden) return { err: id + ' is hidden' };
  const stand = it.f === null ? { x: it.x, z: it.z, near: Math.max(0.5, it.r * 0.7) } : { x: it.x + 0.3 * Math.sin(it.f), z: it.z + 0.3 * Math.cos(it.f), near: 0.35 };
  const n0 = await ev(p, () => window.__game.s.log.length ? window.__game.s.log[window.__game.s.log.length - 1].text : '');
  const r = await drive(p, { ...stand, use: true, faceX: it.x, faceZ: it.z, label: 'Use ' + id, cd: 'drive:' + id });
  await run(p, settle);
  const logged = await ev(p, last => { const L = window.__game.s.log.map(l => l.text); const i = L.lastIndexOf(last); return L.slice(i + 1); }, n0);
  note('use', id, { done: r.done });
  return { ...r, logged };
}

/** Walk up to a person, face them and press the interact key; in the talk window press the button whose text has
 *  `part` (twice for a final, one-way choice: the first press asks again). Returns the reply, or { err }. */
async function talk(p, npc, part, final = false) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const f = await ev(p, npc => { const g = window.__game, f = g.folk.find(f => f.def.id === npc); if (!f || !f.present || f.hidden) return null; const spot = window.__autoplay.talkSpot(npc); return { x: f.pos.x, z: f.pos.z, spot }; }, npc);
    if (!f) return { err: npc + ' is not here' };
    const spot = f.spot ?? { x: f.x + 1.4, z: f.z };
    const walk = await drive(p, { x: spot.x, z: spot.z, near: 0.5, use: true, faceX: f.x, faceZ: f.z, label: 'Talk to ' + npc, cd: 'drive:talk' });
    await run(p, 0.5);
    if (walk.err) return walk;
    const open = await ev(p, npc => { const h = document.querySelector('.modal h2')?.textContent ?? ''; return { open: window.__game.modalOpen(), h }; }, npc);
    if (!open.open) continue;
    const res = await ev(p, ([part, final]) => {
      const m = [...document.querySelectorAll('.modal')].pop(); const btn = () => [...m.querySelectorAll('[data-story],[data-svc],[data-opt],[data-take],button')].find(b => b.textContent.includes(part) && !b.disabled);
      const b = btn(); const offered = [...m.querySelectorAll('[data-story],[data-svc]')].map(b => b.textContent.trim());
      if (!b) return { err: `no "${part}"`, offered };
      b.click(); if (final) { const c = [...[...document.querySelectorAll('.modal')].pop().querySelectorAll('[data-story]')].find(x => x.textContent.includes(part)); if (c) c.click(); }
      const doc = [...document.querySelectorAll('.modal')].pop()?.querySelector('.doc')?.textContent ?? '';
      return { line: doc, offered };
    }, [part, final]);
    await ev(p, () => { const c = [...document.querySelectorAll('.modal [data-close]')].pop(); if (c) c.click(); });
    await run(p, 0.5);
    note('talk', `${npc}: ${part}`, { ok: !res.err, final });
    return { ...res, who: open.h };
  }
  return { err: 'could not open a conversation with ' + npc };
}

/** Let the game run under the bot's Self-care mode (a bot-controlled segment) until day d, hour h. */
async function live(p, d, h, why = 'waiting') {
  const m0 = await gameMin(p), target = d * 1440 + h * 60;
  if (m0 >= target) return;
  await ev(p, () => { const A = window.__autoplay; A.driver(false); if (!A.on) A.start(); A.mode = 'selfcare'; });
  while ((await gameMin(p)) < target) await run(p, 30);
  // A slice may end while Self-care is using the pack or answering a menu. The driver
  // leaves menus alone, so handing over now would strand the next walk in a paused game.
  for (let i = 0; await ev(p, () => window.__game.modalOpen()); i++) {
    if (i >= 20) throw new Error('Self-care menu still open after 10 seconds of bot ticks');
    await run(p, 0.5);
  }
  await ev(p, () => window.__autoplay.driver(true));
  T.segments.push({ kind: 'selfcare', why, fromMin: m0, toMin: await gameMin(p) });
}
/** When the body needs looking after (or it is night), hand it to Self-care until it is fine. */
async function upkeep(p, why = 'upkeep') {
  // A long trip on an empty stomach can lead to repeated wake-ups at home.
  // Use the actual ledger desk and market before trying the road again.
  if (process.env.PT_WORK === '1' && await ev(p, () => {
    const s = window.__game.s;
    return s.crowns < 6 && !s.inventory.bread && s.needs.calories < 1100;
  })) {
    const m = await gameMin(p), h = m % 1440 / 60;
    if (h < 8 || h > 14) await live(p, Math.floor(m / 1440) + Number(h > 14), 8.1, 'Wait for the Counting House');
    if (await ev(p, () => { const g = window.__game; return g.s.crowns < 6 && g.GS.canStartShift(g.s).ok; })) {
      const walked = await useAt(p, 'ledger_desk');
      const shift = await ev(p, () => {
        const g = window.__game, button = sel => document.querySelector('.modal ' + sel);
        if (!button('[data-shift]')) return false;
        button('[data-shift]').click();
        for (let i = 0; i < 30 && button('[data-post]'); i++) {
          const sh = g.s.shift, e = sh.entries[sh.index];
          button('#dr').value = e.debit; button('#cr').value = e.credit; button('[data-post]').click();
        }
        const done = button('[data-done]'); if (done) done.click();
        return !!done;
      });
      await run(p, 4);
      T.segments.push({ kind: 'paid shift', walked, shift, at: await gameMin(p), crowns: await ev(p, () => window.__game.s.crowns) });
      console.log('ledger recovery', shift, await ev(p, () => window.__game.s.crowns));
      const from = await gameMin(p) + 45;
      await live(p, Math.floor(from / 1440), from % 1440 / 60, 'Shop and eat after work');
    }
  }
  if (process.env.PT_WORK === '1') {
    const hungry = () => ev(p, () => {
      const g = window.__game, s = g.s;
      return { low: s.needs.calories < 900, bread: s.inventory.bread, affordable: s.crowns >= g.GS.priceOf(s,'bread') };
    });
    let supply = await hungry();
    if (supply.low && !supply.bread && supply.affordable) {
      await useAt(p, 'market');
      const bought = await ev(p, () => {
        const first = window.__game.s.inventory.bread;
        if (!document.querySelector('.modal [data-buy="bread"]')) return 0;
        for (let i = 0; i < 4; i++) document.querySelector('.modal [data-buy="bread"]:not(:disabled)')?.click();
        document.querySelector('.modal [data-close]')?.click();
        return window.__game.s.inventory.bread - first;
      });
      T.segments.push({ kind: 'bread purchase', bought, at: await gameMin(p) });
      supply = await hungry();
    }
    for (let i = 0; i < 3 && supply.low && supply.bread; i++) {
      await p.keyboard.press('KeyQ'); await run(p, 2);
      const after = await hungry();
      T.segments.push({ kind: 'quick eat', eaten: supply.bread - after.bread, at: await gameMin(p) });
      supply = after;
    }
  }
  const n = await ev(p, () => { const g = window.__game, s = g.s, h = g.GS.hour(s); return { urgent: s.needs.hydration < 900 || s.needs.calories < 700 || s.needs.bladder > 70 || s.needs.bowel > 75 || s.needs.fatigue > 75 || s.hp < 45, night: h >= 21 || h < 6, day: g.GS.day(s), h }; });
  if (n.night) return live(p, n.h >= 21 ? n.day + 1 : n.day, 7, 'night');
  if (n.urgent) { const m = await gameMin(p); return live(p, Math.floor((m + 75) / 1440), ((m + 75) % 1440) / 60, why); }
}
module.exports = { T, note, drive, goTo, useAt, talk, live, upkeep, gameMin };
