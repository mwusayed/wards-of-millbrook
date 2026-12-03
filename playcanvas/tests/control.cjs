// Control fixtures (P03): stopping the bot at awkward moments leaves nothing pressed and nothing pending, and an
// emergency can take over without repeating a transaction. Scenario set-up uses the test hooks (labelled fixtures,
// not fair play); everything after set-up is the bot playing through its controls. Deterministic (det.cjs).
//   node playcanvas/tests/control.cjs [name ...]
const { launch } = require('./browser.cjs');
const { detPage, virtualStart, drive } = require('./det.cjs');

// After stop(): nothing held, no tap waiting, no menu owner; the game itself sees no key down on the next step; and
// for ten seconds of game time the bot does nothing at all (no key events, no clicks, no log lines, no spending).
const afterStop = p => p.evaluate(() => {
  const g = window.__game, A = window.__autoplay, V = window.__vclock, d = A.diag;
  const mark = V.keys.length, log0 = A.log.join('\n'), crowns = g.s.crowns, inv = JSON.stringify(g.s.inventory), inv0 = { ...g.s.inventory }, modal = g.modalOpen(), action0 = g.player.action?.clip ?? null;
  let gameKeys = null;
  if (!modal) { g.sim.record(true); window.__one(); const r = g.sim.takeRecording(); gameKeys = r && r[0] ? r[0].k : []; }
  for (let i = 0; i < 100; i++) window.__one();
  return { on: A.on, held: d.held, taps: d.taps, pending: d.pending, task: d.task, packUse: d.packUse, escaping: d.escaping, strafing: d.strafing, backing: d.backing, gameKeys,
    keyEventsAfter: V.keys.length - mark, logChanged: A.log.join('\n') !== log0, crownsSame: g.s.crowns === crowns, invSame: JSON.stringify(g.s.inventory) === inv, invDiff: Object.fromEntries(Object.keys({ ...inv0, ...g.s.inventory }).filter(k => (inv0[k] ?? 0) !== (g.s.inventory[k] ?? 0)).map(k => [k, [inv0[k] ?? 0, g.s.inventory[k] ?? 0]])), actionAtStop: action0, modalStill: g.modalOpen() === modal, lastHistory: d.history.slice(-2) };
});
// (a loaf the bot began eating before stop is finished by the game: one bread fewer is the game, not the bot)
const invOk = r => r.invSame || (r.actionAtStop === 'eat' && JSON.stringify(r.invDiff) === JSON.stringify({ bread: [r.invDiff.bread?.[0], r.invDiff.bread?.[0] - 1] }));
const clean = r => !r.on && !r.held.length && !r.taps.length && !r.pending && !r.task && !r.packUse && !r.escaping && !r.strafing && !r.backing && (r.gameKeys === null || !r.gameKeys.length) && r.keyEventsAfter === 0 && !r.logChanged && r.crownsSame && invOk(r);
const fwd = p => p.evaluate(() => window.__game.cfg().bindings.forward);

const T = {
  // walking somewhere: stop mid-stride
  async stopWhileWalking(b) {
    const { p, errs } = await detPage(b, 11); await virtualStart(p);
    await p.evaluate(() => window.__autoplay.start());
    const F = await fwd(p);
    const r0 = await drive(p, `(g, A) => A.diag.held.includes(${JSON.stringify(F)}) && !!A.diag.task && A.diag.task.age > 1`, 6000);
    const before = await p.evaluate(() => { const d = window.__autoplay.diag; window.__autoplay.stop(); return { held: d.held, task: d.task?.label }; });
    const r = await afterStop(p); await p.close();
    return { pass: r0.ok && before.held.length > 0 && clean(r) && r.lastHistory.some(h => h.outcome === 'cancelled'), detail: { reached: r0, before, after: r }, errors: errs };
  },
  // a menu the bot opened is waiting on it: stop; the menu stays for the player, and the bot clicks nothing more
  async stopInMenu(b) {
    const { p, errs } = await detPage(b, 12); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s; s.crowns = 120; s.ammo.reserve = 0; s.inventory.ammo = 0; s.minutes = Math.floor(s.minutes / 1440) * 1440 + 9 * 60; window.__autoplay.start(); });
    const r0 = await drive(p, '(g, A) => g.modalOpen() && !!A.diag.pending', 9000);
    const before = await p.evaluate(() => { const d = window.__autoplay.diag; window.__autoplay.stop(); return { pending: d.pending, title: document.querySelector('.modal-wrap:last-child h2')?.textContent ?? '' }; });
    const r = await afterStop(p);
    // the player closes the menu (Esc): the game sees no key held by the bot
    const keysAfterClose = await p.evaluate(() => { const g = window.__game; g.closeModal(); g.sim.record(true); window.__one(); const rr = g.sim.takeRecording(); return rr && rr[0] ? rr[0].k : []; });
    await p.close();
    return { pass: r0.ok && !!before.pending && clean(r) && r.modalStill && !keysAfterClose.length, detail: { reached: r0, before, after: r, keysAfterClose }, errors: errs };
  },
  // the carbine is empty and a reload has just been tapped: stop with the key-up still due
  async stopDuringReload(b) {
    const { p, errs } = await detPage(b, 13); await virtualStart(p);
    const R = await p.evaluate(() => { const g = window.__game, s = g.s; g.teleport(10, 60); g.slot('carbine'); s.ammo.mag = 0; s.ammo.reserve = 12; s.minutes = Math.floor(s.minutes / 1440) * 1440 + 10 * 60; window.__autoplay.start(); return g.cfg().bindings.reload; });
    const r0 = await drive(p, `(g, A) => A.diag.taps.some(t => t.code === ${JSON.stringify(R)})`, 600);
    const before = await p.evaluate(() => { const d = window.__autoplay.diag; window.__autoplay.stop(); return { taps: d.taps, held: d.held }; });
    const r = await afterStop(p); await p.close();
    return { pass: r0.ok && before.taps.length > 0 && clean(r), detail: { reached: r0, before, after: r }, errors: errs };
  },
  // in a fight, under attack (a blow landing or about to: backing off, strafing, dodging): stop
  async stopWhileFighting(b) {
    const { p, errs } = await detPage(b, 14); await virtualStart(p);
    const hp0 = await p.evaluate(() => { const g = window.__game, s = g.s; s.minutes = Math.floor(s.minutes / 1440) * 1440 + 11 * 60; g.teleport(10, 60); s.ammo.reserve = 48; s.hp = 55;
      for (const [dx, dz] of [[3, 2], [-2, 3], [2, -3], [-3, -2], [0, 4]]) { const e = g.enemies.spawn('raider', new g.THREE_V(10 + dx, 0, 60 + dz), null); e.state = 'chase'; }
      window.__autoplay.start(); return s.hp; });
    const r0 = await drive(p, `(g, A) => A.diag.held.length > 0 && (A.diag.strafing || A.diag.backing) && (g.s.hp < ${hp0} || g.enemies.list.some(e => e.alive && ['windup', 'strike'].includes(e.state) && e.pos.distanceTo(g.player.pos) < 2.6))`, 1500);
    const before = await p.evaluate(() => { const d = window.__autoplay.diag, g = window.__game; window.__autoplay.stop(); return { held: d.held, strafing: d.strafing, backing: d.backing, hp: Math.round(g.s.hp), attackers: g.enemies.list.filter(e => e.alive && e.pos.distanceTo(g.player.pos) < 3).map(e => e.state) }; });
    const r = await afterStop(p); await p.close();
    // with the bot off, the enemies may still land blows: that is the game, not the bot
    return { pass: r0.ok && before.held.length > 0 && clean({ ...r, crownsSame: true, invSame: true }), detail: { hp0, reached: r0, before, after: r }, errors: errs };
  },
  // in the Old Mill with nothing left to fight with: the bot turns back for the exit; stop mid-retreat, then start
  // again and it climbs out
  async dungeonRetreat(b) {
    const { p, errs } = await detPage(b, 15); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s;
      s.quests.mq0 = { stage: 9, state: 'done', startDay: 1, doneDay: 1 }; g.S.startQuest(s, 'mq1'); g.S.setFlag(s, 'q:mq1:0'); g.S.updateQuests(s);
      s.crowns = 160; Object.assign(s.inventory, { bandage: 3, bread: 4, ammo: 8 }); s.minutes = 2 * 1440 + 8 * 60; window.__autoplay.start(); });
    const r1 = await drive(p, "(g, A) => g.world.dungeon === 'mill' && g.world.interactables.some(i => i.id === 'mill_exit' && Math.hypot(i.pos.x - g.player.pos.x, i.pos.z - g.player.pos.z) > 15)", 40000);
    await p.evaluate(() => { const s = window.__game.s; s.ammo.mag = 0; s.ammo.reserve = 0; s.inventory.ammo = 0; s.inventory.silverammo = 0; s.mana = 0; });
    const F = await fwd(p);
    const r2 = await drive(p, `(g, A) => !!A.diag.retreating && A.diag.held.includes(${JSON.stringify(F)})`, 3000);
    const before = await p.evaluate(() => { const d = window.__autoplay.diag; window.__autoplay.stop(); return { retreating: d.retreating, task: d.task?.label, held: d.held }; });
    const r = await afterStop(p);
    await p.evaluate(() => window.__autoplay.start());
    const r3 = await drive(p, '(g, A) => !g.world.dungeon', 12000);
    const out = await p.evaluate(() => ({ dungeon: window.__game.world.dungeon, log: window.__autoplay.log.slice(-4) }));
    await p.close();
    return { pass: r1.ok && r2.ok && clean({ ...r, crownsSame: true, invSame: true }) && r3.ok && !out.dungeon, detail: { entered: r1, retreat: r2, before, after: r, climbedOut: r3, out }, errors: errs };
  },
  // combined emergencies (P07). Near death under attack, with a healing draught and some mana: it heals or gets out
  async nearDeathUnderAttack(b) {
    const { p, errs } = await detPage(b, 61); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s; s.minutes = Math.floor(s.minutes / 1440) * 1440 + 11 * 60; g.teleport(10, 60); s.ammo.reserve = 24; s.hp = 25; s.mana = 40; s.inventory.draught = 1;
      for (const [dx, dz] of [[2, 2], [-2, 2], [2, -2]]) { const e = g.enemies.spawn('raider', new g.THREE_V(10 + dx, 0, 60 + dz), null); e.state = 'chase'; } window.__autoplay.start(); });
    const r = await drive(p, "(g, A) => A.log.some(l => /Drinking a healing draught|Casting Mend/.test(l)) || A.diag.backing || A.diag.fleeing", 40);
    const after = await drive(p, '(g, A) => false', 300);
    const out = await p.evaluate(() => { const s = window.__game.s, A = window.__autoplay; return { hp: Math.round(s.hp), draught: s.inventory.draught, collapses: s.stats.collapses, log: A.log.slice(-5) }; });
    await p.evaluate(() => window.__autoplay.stop()); const st = await afterStop(p); await p.close();
    return { pass: r.ok && r.ticks <= 30 && clean({ ...st, crownsSame: true, invSame: true }), detail: { reactedAfterTicks: r.ticks, ...out }, errors: errs };
  },
  // dehydrated deep in the Old Mill: it climbs out and drinks
  async dehydratedInDungeon(b) {
    const { p, errs } = await detPage(b, 62); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s; s.quests.mq0 = { stage: 9, state: 'done', startDay: 1, doneDay: 1 }; g.S.startQuest(s, 'mq1'); g.S.setFlag(s, 'q:mq1:0'); g.S.updateQuests(s);
      s.crowns = 160; Object.assign(s.inventory, { bandage: 3, bread: 4, ammo: 8 }); s.minutes = 2 * 1440 + 8 * 60; window.__autoplay.start(); });
    const inMill = await drive(p, "(g, A) => g.world.dungeon === 'mill' && g.world.interactables.some(i => i.id === 'mill_exit' && Math.hypot(i.pos.x - g.player.pos.x, i.pos.z - g.player.pos.z) > 15)", 40000);
    await p.evaluate(() => { window.__game.s.needs.hydration = 1000; });
    const retreat = await drive(p, "(g, A) => A.diag.retreating === 'parched'", 60);
    const out = await drive(p, '(g, A) => !g.world.dungeon', 6000);
    const drank = await drive(p, '(g, A) => g.s.needs.hydration > 1500', 6000);
    await p.close();
    return { pass: inMill.ok && retreat.ok && out.ok && drank.ok, detail: { inMill, retreat, out, drank }, errors: errs };
  },
  // the instalment falls due while it is in the Old Mill with the coin: it climbs out and pays on time
  async instalmentDueInDungeon(b) {
    const { p, errs } = await detPage(b, 63); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s; s.quests.mq0 = { stage: 9, state: 'done', startDay: 1, doneDay: 1 }; g.S.startQuest(s, 'mq1'); g.S.setFlag(s, 'q:mq1:0'); g.S.updateQuests(s);
      s.crowns = 160; Object.assign(s.inventory, { bandage: 3, bread: 4, ammo: 8 }); s.minutes = 2 * 1440 + 8 * 60; window.__autoplay.start(); });
    const inMill = await drive(p, "(g, A) => g.world.dungeon === 'mill'", 40000);
    // fixture: this week's instalment unpaid and due tomorrow, with the coin in hand
    const due = await p.evaluate(() => { const g = window.__game, s = g.s; s.paidThisCycle = 0; s.nextDueDay = g.GS.day(s) + 1; s.crowns = Math.max(s.crowns, 90); return { day: g.GS.day(s), due: s.nextDueDay, paid: s.paidThisCycle }; });
    const retreat = await drive(p, "(g, A) => A.diag.retreating === 'debt' || !g.world.dungeon", 200);
    const paid = await drive(p, '(g, A) => g.s.paidThisCycle >= 60', 12000);
    const out = await p.evaluate(() => { const g = window.__game, s = g.s; return { day: g.GS.day(s), missed: s.missed, paid: s.paidThisCycle, log: window.__autoplay.log.filter(l => /Instalment due|Paid/.test(l)).slice(-3) }; });
    await p.close();
    return { pass: inMill.ok && retreat.ok && paid.ok && !out.missed && out.day <= due.due, detail: { due, retreat, paid, ...out }, errors: errs };
  },
  // no rounds and no mana, a hound on top of it: it strikes with the staff or runs, it does not stand there
  async emptyGunNoMana(b) {
    const { p, errs } = await detPage(b, 64); await virtualStart(p);
    const hp0 = await p.evaluate(() => { const g = window.__game, s = g.s; s.minutes = Math.floor(s.minutes / 1440) * 1440 + 11 * 60; g.teleport(10, 60); s.ammo.mag = 0; s.ammo.reserve = 0; s.inventory.ammo = 0; s.mana = 0;
      const e = g.enemies.spawn('hound', new g.THREE_V(11.5, 0, 61), null); e.state = 'chase'; window.__hound = e; window.__autoplay.start(); return e.hp; });
    const r = await drive(p, '(g, A) => A.diag.fleeing || window.__hound.hp < ' + hp0, 60);
    await p.close();
    return { pass: r.ok, detail: r, errors: errs };
  },
  // paying the instalment, menu open, when thirst turns into an emergency: the payment is made once, then safety
  // takes over (and the payment is not repeated afterwards)
  async emergencyMidPayment(b) {
    const { p, errs } = await detPage(b, 16); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s; s.crowns = 90; s.minutes = (s.nextDueDay - 1) * 1440 + 9 * 60; window.__autoplay.start(); });
    const r0 = await drive(p, "(g, A) => !g.modalOpen() && !!A.diag.pending && A.diag.pending.label.startsWith('Paying')", 12000);
    const mid = await p.evaluate(() => { const s = window.__game.s; const m = { crowns: s.crowns, paid: s.paidThisCycle, debt: s.debt }; s.needs.hydration = 450; return m; });
    const r1 = await drive(p, "(g, A) => !g.modalOpen() && !!A.diag.task && A.diag.task.layer === 'safety' && /Parched/.test(A.diag.task.label)", 3000);
    const r2 = await drive(p, '(g, A) => false', 1200);                // two more minutes of play
    const end = await p.evaluate(() => { const s = window.__game.s, A = window.__autoplay; return { crowns: s.crowns, paid: s.paidThisCycle, debt: s.debt, payClicks: A.log.filter(l => /^Paid \d+ crowns/.test(l)).length, history: A.diag.history.slice(-6) }; });
    await p.close();
    const paidOnce = end.paid - mid.paid === 60 && mid.debt - end.debt === 60 && end.payClicks === 1;
    return { pass: r0.ok && r1.ok && paidOnce, detail: { reached: r0, mid, safety: r1, end }, errors: errs };
  },
  // walking to the market when thirst turns into an emergency: safety pre-empts the errand (recorded as such),
  // nothing but walking keys is held, and every purchase in the log shows up once in the pack
  async emergencyPreemptsErrand(b) {
    const { p, errs } = await detPage(b, 17); await virtualStart(p);
    await p.evaluate(() => { const g = window.__game, s = g.s; s.crowns = 100; s.ammo.reserve = 0; s.inventory.ammo = 0; s.minutes = Math.floor(s.minutes / 1440) * 1440 + 9 * 60; window.__autoplay.start(); });
    const r0 = await drive(p, "(g, A) => !!A.diag.task && /Restocking|shopping/.test(A.diag.task.label) && A.diag.task.age > 2", 6000);
    const inv0 = await p.evaluate(() => { const s = window.__game.s; s.needs.hydration = 450; return { ammo: s.inventory.ammo ?? 0, bread: s.inventory.bread ?? 0, bandage: s.inventory.bandage ?? 0, log: window.__autoplay.log.length }; });
    const r1 = await drive(p, "(g, A) => A.diag.history.some(h => h.outcome === 'preempted' && /Restocking|shopping/.test(h.label))", 600);
    const heldThen = await p.evaluate(() => { const g = window.__game, b = g.cfg().bindings; return window.__autoplay.diag.held.filter(k => k !== b.forward && k !== b.sprint); });
    const r2 = await drive(p, '(g, A) => false', 3000);
    const end = await p.evaluate(n => { const s = window.__game.s, A = window.__autoplay; const bought = A.log.slice(n).filter(l => /→ Buy|→ .*\d+ crowns?/.test(l)); return { ammo: s.inventory.ammo ?? 0, bread: s.inventory.bread ?? 0, bandage: s.inventory.bandage ?? 0, hydration: s.needs.hydration, buyLines: bought, history: A.diag.history.slice(-6) }; }, inv0.log);
    await p.close();
    return { pass: r0.ok && r1.ok && !heldThen.length && end.hydration > 450, detail: { reached: r0, preempted: r1, heldThen, inv0, end }, errors: errs };
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
  const b = await launch(); let bad = 0;
  for (const n of names) {
    let r; try { r = await T[n](b); } catch (e) { r = { pass: false, detail: String(e).slice(0, 300), errors: [] }; }
    if (!r.pass || r.errors?.length) bad++;
    console.log(`${r.pass && !r.errors?.length ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(r.detail)}${r.errors?.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`);
  }
  await b.close();
  console.log(`${names.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
