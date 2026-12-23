// Playtest pass, step 4b: the Auto Play bot plays the Charter's main line from a fresh copy of the post-ending save.
//   node playcanvas/tests/playtest/bot-run.cjs <outDir> [wallMinutes=150]
// The bot is switched on with the real "]" key in Story mode and plays on the game's clock. Whenever it reports that it
// is waiting for a decision (diag.waiting: a one-way choice it leaves alone), the harness acts as the player: "]" to
// take over (the bot lets go), walk to the person (or the thing) and make the choice in the normal talk window (two
// presses) or dialog, then "]" to hand back. Every intervention is logged with its game time. Nothing else is done for
// the bot: no teleport, no refills, no clock changes. Saves, reloads the page and loads slot 1 at three points. Stops at the last scene (M12 done), a stall (no main-line stage moved
// for three game days, reported with where it stood), or the wall-clock cap.
const fs = require('fs'), path = require('path');
const { launch, openPost, ev, snap, run, press, saveSlot1, reloadSlot1 } = require('./session.cjs');
const D = require('./drive.cjs');
const OUT = process.argv[2] || '/tmp/pt-bot'; fs.mkdirSync(OUT, { recursive: true });
const WALL = Number(process.argv[3] || 150), SEED = Number(process.env.SEED || 601);
// after these quests the harness saves to slot 1, reloads the page and loads slot 1 from the title screen (RELOAD=0: off)
const RELOAD_AFTER = process.env.RELOAD === '0' ? [] : ['mbx_m02', 'mbx_m05', 'mbx_m10'];
// the player's choices (the same as the continuous run's), by quest
const CHOICE = { mbx_m01: 'Keep it at home. File', mbx_m02: 'Publish the correction', mbx_m03: 'Cross-reference it', mbx_m04: 'Start at the crossing', mbx_m05: 'Keep the channel isolated',
  mbx_m06: 'Keep it offline', mbx_m08: 'Go with the east-row households', mbx_m09: 'Anonymised findings only', mbx_m10: 'Activate the drafted policy', mbx_m11: 'Contain the projection' };

(async () => {
  const b = await launch(); const out = { interventions: [], trace: [], stalls: [], result: null };
  const t0 = Date.now();
  try {
    const { p, errs, cont } = await openPost(b, SEED);
    out.opened = cont.trim(); out.build = await ev(p, () => window.__autoplay.build);
    await press(p, 'BracketRight'); await run(p, 1);
    out.started = await ev(p, () => ({ on: window.__autoplay.on, mode: window.__autoplay.mode }));
    const mainStage = () => ev(p, () => { const s = window.__game.s; return Object.entries(s.quests).filter(([k]) => /^mbx_m\d\d$/.test(k)).map(([k, v]) => `${k}:${v.state === 'done' ? 'D' : v.stage}`).join(' '); });
    let lastMove = await D.gameMin(p), lastStage = await mainStage();
    while (Date.now() - t0 < WALL * 60000) {
      await run(p, 30);
      const sn = await snap(p), st = await mainStage(), now = await D.gameMin(p);
      const w = await ev(p, () => window.__autoplay.diag.waiting);
      out.trace.push({ at: `day ${sn.day} ${sn.clock}`, pos: [sn.x, sn.z], hp: sn.hp, task: sn.bot?.task, layer: sn.bot?.layer, waiting: w, main: st, navFail: sn.bot?.navFail, stuck: sn.bot?.stuck });
      fs.writeFileSync(path.join(OUT, 'bot-partial.json'), JSON.stringify(out,null,1));
      if (st !== lastStage) { lastStage = st; lastMove = now; console.log(`day ${sn.day} ${sn.clock}`, st); }
      if (/mbx_m12:D/.test(st)) { out.result = 'finished: M12 done'; break; }
      const due = RELOAD_AFTER.find(q => st.includes(q + ':D') && !(out.reloads ??= []).some(r => r.after === q));
      if (due) {
        const rec = { after: due, ...await reloadSlot1(p) }; out.reloads.push(rec); console.log('RELOAD', JSON.stringify(rec));
        if (!rec.same) { out.result = 'reload changed the game after ' + due; break; }
        await press(p, 'BracketRight'); await run(p, 1); continue;
      }
      if (w) {
        // ── the player steps in ──
        const q = await ev(p, () => { const s = window.__game.s; return Object.keys(s.quests).filter(k => /^mbx_m\d\d$/.test(k) && s.quests[k].state === 'active').sort()[0]; });
        const rec = { at: `day ${sn.day} ${sn.clock}`, quest: q, waiting: w, botTask: sn.bot?.task };
        await press(p, 'BracketRight'); await run(p, 0.5);                                 // take over
        rec.releasedOnTakeover = await ev(p, () => ({ on: window.__autoplay.on, held: window.__autoplay.diag.held, task: window.__autoplay.diag.task }));
        if (q === 'mbx_m12') {
          const u = await D.useAt(p, 'mbx_m_home'); await run(p, 1);
          rec.choice = await ev(p, () => { const b = document.querySelector('[data-closing="3"]'); if (!b) return 'no dialog'; b.click(); return 'a quiet evening at home'; });
        } else {
          const npc = await ev(p, q => { const s = window.__game.s, st = window.__game.S.quest(q).stages[s.quests[q].stage]; return st.talks.find(t => t.commit)?.npc; }, q);
          let r = await D.talk(p, npc, CHOICE[q] ?? '', true);
          if (r.err && q === 'mbx_m10') r = await D.talk(p, npc, 'Activate', true);
          rec.choice = r.err ? 'FAILED: ' + r.err : CHOICE[q]; rec.reply = (r.line ?? '').slice(0, 160);
        }
        await ev(p, () => window.__autoplay.driver(false)); await ev(p, () => window.__autoplay.stop());
        await press(p, 'BracketRight'); await run(p, 1);                                    // hand back
        rec.resumed = await ev(p, () => ({ on: window.__autoplay.on, mode: window.__autoplay.mode }));
        rec.after = await mainStage();
        out.interventions.push(rec); console.log('INTERVENTION', JSON.stringify(rec).slice(0, 300));
        if (rec.after !== st) lastMove = await D.gameMin(p);
      }
      if (now - lastMove > 3 * 1440) { out.stalls.push({ at: `day ${sn.day} ${sn.clock}`, main: st, task: sn.bot?.task, history: await ev(p, () => window.__autoplay.diag.history.slice(-12)), log: (await ev(p, () => window.__autoplay.log)).slice(-15) }); out.result = 'stalled: no main-line stage moved for three game days'; break; }
    }
    out.result ??= 'wall-clock cap reached';
    out.end = await snap(p); out.endMain = await mainStage(); out.errors = errs; out.lessons = await ev(p, () => window.__autoplay.memory.lessons?.slice?.(-20));
    // the save as play left it, for whoever carries on from here (lowglass/whole.cjs)
    { const sv = await p.evaluate(() => { window.__game.saveTo('3'); return localStorage.getItem('wards-of-millbrook-slot-3'); }).catch(() => null); if (sv) fs.writeFileSync(path.join(OUT, 'final-save.json'), sv); }
    await p.screenshot({ path: path.join(OUT, 'bot-end.png'), timeout: 5000 }).catch(e => { out.captureError = e.message; });
    out.saved = await saveSlot1(p).catch(e => 'save failed: ' + e);
  } finally { out.wallMin = +((Date.now() - t0) / 60000).toFixed(1); fs.writeFileSync(path.join(OUT, 'bot-run.json'), JSON.stringify(out, null, 1)); await b.close(); console.log('RESULT', out.result); }
})();
