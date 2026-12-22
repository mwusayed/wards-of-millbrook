// Playtest pass, step 4a: ONE continuous Charter playthrough on one save history, from the legitimate post-ending save
// through M01–M05, the three regional chains (Ashford, Fernhollow, Gullhaven, each reached on foot; Gullhaven through the
// Salt Gap, opened with a charge bought from Dorran), M06–M07 with the three dossiers, M08, and the public hearing (M09).
//   node playcanvas/tests/playtest/continuous.cjs <runDir>       (repeat until it prints DONE or BLOCKED)
// The run lives in <runDir>/profile (its own browser profile) and <runDir>/progress.json. Each invocation is one segment:
// the first opens a copy of the post-ending save with Continue; each later one opens slot 1 through Load game on the
// title screen; each segment ends by saving to slot 1 through the Esc menu. No teleport, no refills, no clock changes, no
// injected progress: walking, using and talking go through drive.cjs (real inputs), waiting and the body's upkeep through
// the bot's Self-care mode (bot-controlled segments, logged with their game time). Choices are the player's (this run's)
// and are pressed twice in the talk window, as a player confirms a final choice.
const fs = require('fs'), path = require('path');
const { openProfile, saveSlot1, ev, snap, run } = require('./session.cjs');
const D = require('./drive.cjs');
const { visitDay, needChargeFunds, untilDusk } = require('./timetable.cjs');
const DIR = process.argv[2] || '/tmp/pt-cont'; fs.mkdirSync(DIR, { recursive: true });
const PROG = path.join(DIR, 'progress.json'), SEG_MIN = Number(process.env.SEG_MIN || 45);
const prog = fs.existsSync(PROG) ? JSON.parse(fs.readFileSync(PROG, 'utf8')) : { i: 0, segments: [], steps: [], chainBase: {}, status: 'running' };

// ── the route: [kind, ...args]. 'chain' starts a chain (its day 0 is the next day the chain's first hour comes round);
// 'at' waits for chain day k, hour h; 'talk' npc, button text, final?; 'use' object id; 'go' x, z, label; 'expect' a
// check on the last result; 'svc' as talk; 'blast' the Salt Gap sequence; 'journal' reads the journal (J key).
const R = [
  ['chain', 'M01'], ['at', 0, 7], ['use', 'mbx_receipt'], ['use', 'mbx_notice'], ['at', 0, 9], ['talk', 'tolan', 'Will you register it'], ['talk', 'tolan', 'Keep it at home. File', true],
  ['chain', 'M02'], ['at', 0, 9], ['talk', 'brannic', 'wage entry'], ['talk', 'dorran', 'tool checkout'], ['at', 0, 13], ['talk', 'yara', 'how long someone'], ['use', 'mbx_notice'], ['talk', 'brannic', 'Publish the correction', true],
  ['chain', 'M03'], ['at', 0, 10], ['talk', 'lira', 'replaying old orders'], ['use', 'mbx_m_stone'], ['talk', 'lira', 'safe service diagram'], ['use', 'mbx_m_switch'], ['talk', 'tolan', 'household was the mill-race order'], ['talk', 'tolan', 'Cross-reference it', true],
  ['chain', 'M04'], ['at', 0, 10], ['talk', 'renn', 'wrong at the East Gate'], ['use', 'mbx_m_divboard'], ['use', 'mbx_m_branches'], ['talk', 'hobb', 'Brookfield need'], ['talk', 'renn', 'patrol need'], ['talk', 'renn', 'Start at the crossing', true],
  ['chain', 'M05'], ['at', 0, 10], ['talk', 'lira', 'help me measure'], ['use', 'mbx_m_ford'], ['talk', 'tolan', 'last inspected'], ['use', 'mbx_m_sluice'], ['use', 'mbx_m_sluice'], ['use', 'mbx_m_sluice'], ['talk', 'lira', 'Keep the channel isolated', true],
  // ── Ashford (on foot, by the East Road) ──
  ['chain', 'E'], ['go', 250, 12.5, 'Ashford high street'], ['at', 0, 10], ['talk', 'greta', 'bathhouse is half empty'], ['use', 'mbx_eg_gauge'], ['use', 'mbx_eg_mount'], ['talk', 'harl', 'allotment takes'], ['talk', 'greta', 'what the bathhouse gets'],
  ['talk', 'lira', 'compared with the new one'], ['talk', 'garrow', 'Suspend the complaint', true],
  ['at', 1, 10], ['talk', 'tam', 'clear Ashford'], ['use', 'mbx_eg_lane'], ['talk', 'corwin', 'cross your yard'], ['use', 'mbx_eg_sluice'], ['talk', 'tam', 'The longer public route', true],
  ['at', 3, 10], ['use', 'mbx_eg_lane'], ['talk', 'garrow', 'still lists the ore-wash'], ['talk', 'tam', 'Copper Hollow wash'], ['use', 'mbx_eg_board'], ['use', 'mbx_eg_board'], ['at', 4, 10], ['use', 'mbx_eg_board'], ['talk', 'garrow', 'Every present household', true],
  ['at', 5, 10], ['talk', 'lira', 'leat is running again'], ['use', 'mbx_eg_board'], ['talk', 'edda', 'check the leat gauge'], ['talk', 'tam', 'stand in for Edda'], ['talk', 'garrow', 'Tam as paid leat-keeper', true], ['at', 6, 10], ['use', 'mbx_eg_board'],
  ['expect', 'E done', 'mbx_e04'],
  // ── Fernhollow (on foot, by the West Road) ──
  // the save holds Renn's key (wq1 stage 1): the West Gate is unbarred by 'use' below
  ['chain', 'W'], ['use', 'west_gate'], ['go', -258, 14, 'Fernhollow'],
  ['at', 0, 10], ['talk', 'nettle', 'off the road'], ['use', 'mbx_wr_detour'], ['use', 'mbx_wr_culvert'], ['talk', 'hesk', 'road wage pay'], ['talk', 'nettle', 'really go'], ['talk', 'hesk', 'Mark the detour officially', true],
  ['at', 1, 10], ['talk', 'nettle', "Where's your cart"], ['use', 'mbx_wr_cart'], ['talk', 'dorran', 'read a cart joint'], ['talk', 'hesk', 'Release the cart with a temporary wheel', true],
  ['at', 2, 10], ['talk', 'marra', 'marsh boardwalk safe'], ['use', 'mbx_wr_trestle'], ['use', 'mbx_wr_cert'], ['talk', 'marra', 'safely take'], ['talk', 'renn', 'Fernhollow boardwalk'], ['talk', 'hesk', 'reduced-load permit with Marra', true],
  ['at', 3, 10], ['talk', 'hesk', 'How will the road be paid'], ['talk', 'tobin', 'cost to keep the road'], ['talk', 'nettle', 'how would you pay'], ['talk', 'hesk', 'A capped levy', true], ['at', 4, 9], ['use', 'mbx_wr_board'],
  ['expect', 'W done', 'mbx_w04'],
  // ── Gullhaven (the Salt Gap first: a charge from Dorran, set against the rockfall; then the Saltway) ──
  ['chain', 'GAP'], ['at', 0, 9], ['blast'],
  ['chain', 'CO'], ['go', 72, 334, 'Gullhaven quay'], ['at', 0, 10], ['talk', 'morwenna', 'harbour bell'], ['use', 'mbx_co_bell'], ['use', 'mbx_co_board'], ['talk', 'morwenna', 'mean to the boats'], ['talk', 'trewin', 'supposed to warn'], ['talk', 'bree', 'Keep the hourly stroke', true], ['use', 'mbx_co_bell'],
  ['at', 1, 10], ['talk', 'trewin', 'Who watches the light'], ['talk', 'bree', 'really go out'], ['use', 'mbx_co_locker'], ['talk', 'pasco', "light's backup"], ['talk', 'trewin', 'Trewin contracted', true], ['at', 4, 17], ['use', 'mbx_co_locker'],
  ['at', 5, 10], ['talk', 'treloar', 'lost something on the road'], ['at', 5, 21], ['use', 'mbx_co_sea'], ['use', 'mbx_co_inland'], ['at', 6, 10], ['talk', 'trewin', 'serve the Saltway'], ['talk', 'bree', 'A small inland marker', true], ['talk', 'pasco', 'work an hour'], ['at', 6, 21], ['use', 'mbx_co_inland'], ['use', 'mbx_co_sea'],
  ['at', 7, 11], ['talk', 'bree', 'tested the whole warning'], ['talk', 'bree', 'Call the drill'], ['use', 'mbx_co_bell'], ['use', 'mbx_co_inland'], ['talk', 'lowdy', 'ran off the flats'], ['talk', 'bree', 'Small drills by appointment', true], ['use', 'mbx_co_bell'], ['use', 'mbx_co_inland'],
  ['expect', 'CO done', 'mbx_co04'],
  ['journal'],
  // ── back in Millbrook: the auditor, the dossiers, the trials, the hearing ──
  ['chain', 'M06'], ['go', 4, 6, 'Millbrook square'], ['at', 0, 10], ['talk', 'brannic', 'what the ward protocol is for'], ['use', 'mbx_m_archive'], ['talk', 'aldric', 'settling the wards change'], ['talk', 'brannic', 'Can we show it that'], ['talk', 'brannic', 'Keep it offline', true], ['use', 'mbx_m_protocol'],
  ['chain', 'M07'], ['at', 0, 10], ['talk', 'brannic', 'What else does the hearing need'], ['talk', 'brannic', 'people still argue about'], ['expect', 'M07 done with three dossiers', 'mbx_m07'],
  ['chain', 'M08'], ['at', 0, 10], ['talk', 'lira', 'test before it chooses'], ['talk', 'lira', 'Go with the east-row households', true], ['at', 1, 18], ['use', 'mbx_m_trialrow'], ['at', 2, 10], ['use', 'mbx_m_trialrow'], ['at', 2, 17], ['use', 'mbx_m_trialyard'], ['at', 3, 10], ['talk', 'renn', 'yard rail'], ['talk', 'lira', 'what each trial was good at'],
  ['chain', 'M09'], ['at', 0, 10], ['talk', 'brannic', 'ready to hear it'], ['use', 'mbx_m_hearing'], ['shot', 'hearing-board'], ['talk', 'brannic', 'Present the findings'], ['talk', 'brannic', 'written objection on file'], ['talk', 'brannic', "doesn't settle who pays"], ['use', 'mbx_m_hearing'], ['talk', 'tolan', 'roles and budget'], ['talk', 'brannic', 'Anonymised findings only', true],
  ['expect', 'M09 done: the hearing', 'mbx_m09'], ['journal'],
];
const HOURS = { tolan: [7, 19], lira: [7, 20], brannic: [8, 17] };

async function main() {
  // A fresh run starts from the seeded save. RESUME_CONTINUE=1 resumes from the game's autosave (Continue),
  // used once when a previous segment's manual slot save failed and slot 1 is empty.
  if (prog.status === 'blocked') {
    if (!prog.segments.at(-1)?.saved?.includes('Saved to slot 1')) throw Error('Check the last save before resuming');
    (prog.previousBlocks ??= []).push(prog.blockedAt);
    delete prog.blockedAt;
    prog.status = 'running';
  }
  const first = (prog.i === 0 && !prog.segments.length) || process.env.RESUME_CONTINUE === '1';
  const { ctx, p, errs, how } = await openProfile(path.join(DIR, 'profile'), 401, first);
  const seg = { n: prog.segments.length + 1, opened: how, startStep: prog.i, start: await snap(p), wall0: Date.now() };
  console.log('segment', seg.n, how);
  await ev(p, () => { const A = window.__autoplay; A.start(); A.driver(true); });
  let last = null;
  const t0 = Date.now();
  try {
    while (prog.i < R.length && Date.now() - t0 < SEG_MIN * 60000) {
      const st = R[prog.i], [k, ...a] = st;
      const before = await snap(p);
      let res = null, tries = 0;
      if (k === 'chain') { prog.chainBase[a[0]] = null; prog.chain = a[0]; }
      else if (k === 'at') {
        const c = prog.chain, now = await ev(p, () => ({ d: window.__game.GS.day(window.__game.s), h: window.__game.GS.hour(window.__game.s) }));
        if (prog.chainBase[c] === null || prog.chainBase[c] === undefined) prog.chainBase[c] = now.h < a[1] ? now.d : now.d + 1;
        const d = visitDay(c, a[0], prog.chainBase[c], await ev(p, () => window.__game.s.story.flags)); await D.live(p, d, a[1], `${c}: waiting for day ${a[0]} ${a[1]}:00`); res = { at: [d, a[1]] };
      } else if (k === 'go') { await D.upkeep(p); res = await D.goTo(p, a[0], a[1], 3, a[2]); }
      else if (k === 'talk' && a[1] === 'roles and budget' &&
          await ev(p, () => window.__game.s.quests.mbx_m09?.stage === 4)) {
        res = { optional: true, reason: 'The evidence board already advanced the hearing to the disclosure decision.' };
      } else if (k === 'talk' || k === 'use') {
        // A previous segment may have checked the lane before the crew finished.
        if (k === 'talk' && a[1] === 'still lists the ore-wash' &&
            await ev(p, () => window.__game.s.quests.mbx_e02?.state === 'active')) {
          const due = visitDay('E', 3, prog.chainBase.E, await ev(p, () => window.__game.s.story.flags));
          await D.live(p, due, 10, 'Return after the leat crew finishes');
          const lane = await D.useAt(p, 'mbx_eg_lane');
          (prog.revisits ??= []).push({ i: prog.i, lane, time: await D.gameMin(p) });
          if (!await ev(p, () => window.__game.s.quests.mbx_e02?.state === 'done')) throw Error('Lane check still pending');
        }
        for (; tries < 8; tries++) {
          const nightView = k === 'use' && (a[0] === 'mbx_co_sea' || a[0] === 'mbx_co_inland') &&
            await ev(p, () => window.__game.s.quests.mbx_co03?.state === 'active');
          if (!nightView) await D.upkeep(p);
          else {
            const now = await D.gameMin(p);
            // Self-care goes to bed before dark. Let it finish daytime needs, then walk
            // to the marker and wait there without handing the evening back to it.
            if (untilDusk(now) > 240) await D.live(p, Math.floor(now / 1440), 16, 'Before the night walk');
            const remaining = untilDusk(await D.gameMin(p));
            if (remaining > 0 && remaining <= 240) {
              await D.useAt(p, a[0]);
              for (let i = 0; i < 9; i++) {
                const left = untilDusk(await D.gameMin(p));
                if (!left || left > 240) break;
                await run(p, Math.min(left, 30));
              }
            }
          }
          res = k === 'talk' ? await D.talk(p, a[0], a[1], !!a[2]) : await D.useAt(p, a[0]);
          if (k === 'use' && res.done === 'cap') res.err = 'could not reach ' + a[0];
          if (nightView && await ev(p, () => { const g = window.__game, h = g.GS.hour(g.s); return h >= 6 && h < 20; }))
            res.err = 'Arrived after dawn';
          if (k === 'use' && a[0] === 'mbx_co_locker' && await ev(p, () => window.__game.s.quests.mbx_co02?.stage === 2 && window.__game.s.quests.mbx_co02.state === 'active')) {
            // If a crossing took too long the locker offers another appointment. Wait here in normal ticks.
            const due = await ev(p, () => window.__game.s.story.flags['mbx:v:handoverDay'] - 1);
            const minutes = due * 1440 + 17 * 60 - await D.gameMin(p);
            if (minutes > 0 && minutes < 240) {
              await run(p, Math.ceil(minutes));
              res = { ...await D.useAt(p, a[0]), waitedAtLocker: minutes };
            }
            if (await ev(p, () => window.__game.s.quests.mbx_co02.state !== 'done')) res.err = 'Handover pending';
          }
          if (!res.err) break;
          const m = await D.gameMin(p); await D.live(p, Math.floor((m + 30) / 1440), ((m + 30) % 1440) / 60, `retry: ${res.err}`);
        }
      } else if (k === 'blast') {
        const purse = () => ev(p, () => {
          const g = window.__game;
          return [g.s.crowns, g.s.inventory.blastcharge, g.S.flag(g.s, 'saltGapOpen') > 0];
        });
        res = { before: await purse(), attempts: [] };
        for (let attempt = 0; attempt < 3; attempt++) {
          const wallet = await purse();
          if (wallet[1] || wallet[2]) break;
          if (needChargeFunds(...wallet)) {
            // Fortune performs real paid work. Never credit the wallet from the harness.
            await ev(p, () => { const A = window.__autoplay; A.driver(false); if (!A.on) A.start(); A.mode = 'fortune'; });
            for (let i = 0; i < 96; i++) {
              await run(p, 30);
              if (await ev(p, () => { const g = window.__game; return g.s.crowns >= 40 && !g.s.shift && !g.modalOpen(); })) break;
            }
            if (await ev(p, () => window.__game.modalOpen())) throw Error('Fortune still has an open menu');
            await ev(p, () => window.__autoplay.driver(true));
            res.attempts.push({ earning: [wallet, await purse()], until: await D.gameMin(p) });
          }
          const m = await D.gameMin(p), h = m % 1440 / 60;
          if (h < 7 || h >= 17) await D.live(p, Math.floor(m / 1440) + Number(h >= 17), 9, 'Smithy hours');
          res.attempts.push(await D.talk(p, 'dorran', 'blasting charge'));
        }
        if ((await purse())[1]) {
          res.set = await D.useAt(p, 'rockfall', 0.5);
          res.walkAway = await D.goTo(p, 3, 118, 2, 'Walking away from the fuse');
          await run(p, 25);
        }
        res.open = (await purse())[2];
        if (!res.open) res.err = 'the gap did not open';
      } else if (k === 'expect') { const q = await ev(p, id => window.__game.s.quests[id]?.state ?? 'none', a[1]); res = { quest: a[1], state: q }; if (q !== 'done') res.err = `${a[0]}: ${a[1]} is ${q}`; }
      else if (k === 'journal') {
        await p.keyboard.press('KeyJ'); await p.waitForTimeout(400);
        const txt = await ev(p, () => [...document.querySelectorAll('.modal')].pop()?.textContent ?? '');
        const names = ['When the Water Returns', 'The First Paid Crossing', 'When the Bell Is Answered'];
        res = { finishedCounts: Object.fromEntries(names.map(n => [n, txt.split(n).length - 1])), dossiers: await ev(p, () => ['eastDossier', 'westDossier', 'coastDossier'].map(k => window.__game.S.flag(window.__game.s, 'mbx:k:' + k) > 0)) };
        if (Object.values(res.finishedCounts).some(n => n !== 1) || !res.dossiers.every(Boolean))
          res.err = 'Journal is missing a dossier or lists a regional completion more than once';
        if (process.env.PT_NO_SHOTS !== '1') await p.screenshot({ path: path.join(DIR, `journal-${prog.i}.png`), timeout: 90000 });
        await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      } else if (k === 'shot') { await p.screenshot({ path: path.join(DIR, a[0] + '.png') }); res = { shot: a[0] + '.png' }; }
      const after = await snap(p);
      const rec = { i: prog.i, step: st, tries, res: res && JSON.parse(JSON.stringify(res, (k2, v) => k2 === 'offered' ? v?.slice?.(0, 8) : v)), at: `day ${after.day} ${after.clock}`, pos: [after.x, after.z], active: after.active, hp: after.hp, collapses: after.collapses };
      prog.steps.push(rec); last = rec;
      console.log(prog.i, JSON.stringify(st), res?.err ? 'ERR ' + res.err : 'ok', rec.at, JSON.stringify(rec.active));
      if (res?.err) { prog.status = 'blocked'; prog.blockedAt = rec; break; }
      prog.i++;
      fs.writeFileSync(PROG, JSON.stringify(prog, null, 1));
    }
    if (prog.i >= R.length) prog.status = 'done';
  } catch (e) { prog.status = 'blocked'; prog.blockedAt = { i: prog.i, step: R[prog.i], error: String(e).slice(0, 400) }; }
  finally {
    seg.end = await snap(p).catch(() => null); seg.saved = await saveSlot1(p).catch(e => 'save failed: ' + e); seg.errors = errs; seg.wallMin = +((Date.now() - seg.wall0) / 60000).toFixed(1);
    seg.driver = { segments: D.T.segments, stuck: D.T.stuck, combatSec: D.T.combat };
    prog.segments.push(seg); fs.writeFileSync(PROG, JSON.stringify(prog, null, 1));
    if (process.env.PT_NO_SHOTS !== '1') await p.screenshot({ path: path.join(DIR, `segment-${seg.n}-end.png`) }).catch(() => { });
    await ctx.close();
    console.log(prog.status === 'done' ? 'DONE' : prog.status === 'blocked' ? 'BLOCKED ' + JSON.stringify(prog.blockedAt).slice(0, 400) : 'SEGMENT END at step ' + prog.i, seg.saved);
  }
}
main();
