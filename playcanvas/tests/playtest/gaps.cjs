// Playtest pass, step 5: the gaps the isolated routes and fixtures left open, played in the browser.
//   node playcanvas/tests/playtest/gaps.cjs <outDir> [parts=A,B,C]
// Each part opens a FIXTURE save (tests/fixtures/playtest-fixtures.json, made from the legitimate post-ending save by
// tests/fixtures/make-playtest-fixtures.ts: the Charter's rules played forward by the node helpers) in a fresh page, then
// plays with real inputs only (drive.cjs): no teleport, no refills, no clock changes.
//   A  K02, one real delivery through payout, then an attempt to claim it twice, then a save and a Load game and a third try.
//   B  M03's witness fallback: the clerk walks through Lira's public diagram (always offered; Lira's and the clerk's hours
//      overlap, so normal scheduling never makes her the only one missing).
//   C  The finale's encounter (M11, contain) with the body exactly as the rules left it: health, supplies and needs
//      untouched. The fighting is the bot's combat layer, which answers attacks while the driver walks or waits.
const fs = require('fs'), path = require('path');
const { launch, openPost, ev, snap, run, reloadSlot1 } = require('./session.cjs');
const D = require('./drive.cjs');
const OUT = process.argv[2] || '/tmp/pt-gaps'; fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.argv[3] || 'A,B,C').split(',');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../tests/fixtures/playtest-fixtures.json'), 'utf8'));
const st = (p, q) => ev(p, q => { const v = window.__game.s.quests[q]; return v ? `${v.state}:${v.stage}` : 'none'; }, q);
const crowns = p => ev(p, () => window.__game.s.crowns);

(async () => {
  const b = await launch(); const out = {};
  try {
    if (PARTS.includes('A')) {
      const { p, errs } = await openPost(b, 701, { save: FX.k02 }); const A = out.A = { fixture: 'k02 (M01–M02 done; no region reached)', steps: [] };
      await ev(p, () => { window.__autoplay.start(); window.__autoplay.driver(true); });
      const step = async (what, r) => { A.steps.push({ what, ...(r && typeof r === 'object' ? { ok: !r.err, err: r.err, line: (r.line ?? '').slice(0, 220) } : { value: r }) }); return r; };
      await D.upkeep(p);
      await step('offer', await D.talk(p, 'brannic', 'Anything that needs carrying'));
      await step('manifest read (preview)', await D.talk(p, 'brannic', 'Read me the manifest'));
      await step('accept (final, two presses)', await D.talk(p, 'brannic', 'Accept this manifest', true));
      A.instance = await ev(p, () => `mbx_k02-${window.__game.S.flag(window.__game.s, 'mbx:v:k2:seq')}`);
      await step('deliver to Tomlin (walked)', await D.talk(p, 'tomlin', 'A delivery for you'));
      const c0 = await crowns(p);
      await step('hand in the signed slip', await D.talk(p, 'brannic', 'signed slip'));
      const c1 = await crowns(p); A.paid = c1 - c0;
      A.second = await D.talk(p, 'brannic', 'signed slip'); A.afterSecond = (await crowns(p)) - c1;
      A.reload = await reloadSlot1(p);
      await ev(p, () => { window.__autoplay.start(); window.__autoplay.driver(true); });
      A.afterReload = { crowns: await crowns(p), state: await st(p, 'mbx_k02'), third: await D.talk(p, 'brannic', 'signed slip') };
      A.receipts = await ev(p, id => window.__game.s.log.filter(l => l.text.includes('Receipt ' + id)).length, A.instance);
      A.pass = A.paid === 12 && !!A.second.err && A.afterSecond === 0 && A.afterReload.crowns === c1 && !!A.afterReload.third.err && A.receipts <= 1 && A.reload.same;
      A.errors = errs; console.log('A', JSON.stringify(A).slice(0, 600)); await p.close();
    }
    if (PARTS.includes('B')) {
      const { p, errs } = await openPost(b, 702, { save: FX.m03 }); const B = out.B = { fixture: 'm03 (M01–M02 done)', steps: [] };
      await ev(p, () => { window.__autoplay.start(); window.__autoplay.driver(true); });
      await D.upkeep(p);
      B.steps.push(['offer (Lira)', await D.talk(p, 'lira', 'replaying old orders')]);
      B.steps.push(['read the stone (walked to the Mill Road)', await D.useAt(p, 'mbx_m_stone')]);
      const m0 = await D.gameMin(p);
      B.steps.push(['the clerk and the public diagram', await D.talk(p, 'tolan', "Lira's public diagram")]);
      B.minutes = (await D.gameMin(p)) - m0; B.stage = await st(p, 'mbx_m03');
      B.pass = B.stage === 'active:2' && B.minutes >= 55;
      B.errors = errs; console.log('B', JSON.stringify(B).slice(0, 600)); await p.close();
    }
    if (PARTS.includes('C')) {
      const { p, errs } = await openPost(b, 703, { save: FX.m11 }); const C = out.C = { fixture: 'm11 (M01–M10 done, the Custodial Register; the body as the rules left it)', steps: [] };
      await ev(p, () => { window.__autoplay.start(); window.__autoplay.driver(true); window.__autoplay.trace(true); });
      C.bodyBefore = await ev(p, () => { const s = window.__game.s; return { hp: Math.round(s.hp), needs: Object.fromEntries(Object.entries(s.needs).map(([k, v]) => [k, Math.round(v)])), inv: { ...s.inventory } }; });
      await D.upkeep(p);
      for (const [npc, part, fin] of [['lira', 'Something changed'], ['lira', 'isolation plan'], ['tolan', 'Assign the prepared']]) C.steps.push([part, await D.talk(p, npc, part, fin)]);
      for (const f of ['mbx_m_sluice', 'mbx_m_stone', 'mbx_m_protocol']) C.steps.push([f, (await D.useAt(p, f)).logged?.slice(-1)]);
      C.steps.push(['contain (final)', await D.talk(p, 'renn', 'Contain the projection', true)]);
      C.stageAtFight = await st(p, 'mbx_m11');
      // read-only sampler on every simulation step: the fight can be over before the walk to the junction ends
      await ev(p, () => { const g = window.__game, step = g.step, F = window.__F = { seen: 0, first: null, last: null, minHp: g.s.hp, hits: 0, hp: g.s.hp, t: 0 };
        g.step = d => { step(d); F.t += d; const n = g.enemies.list.filter(e => e.tag === 'mbx_projection' && e.alive).length; if (n) { F.first ??= +F.t.toFixed(1); F.last = +F.t.toFixed(1); F.seen = Math.max(F.seen, n); } if (g.s.hp < F.hp - 0.5) F.hits++; F.hp = g.s.hp; F.minHp = Math.min(F.minHp, g.s.hp); }; });
      const kills0 = await ev(p, () => window.__game.s.stats.kills);
      await D.goTo(p, -38.2, 57, 3, 'To the service junction');
      let minHp = 100, sec = 0;
      for (; sec < 600; sec += 3) {
        await run(p, 3);
        const x = await ev(p, () => ({ hp: window.__game.s.hp, down: window.__game.S.flag(window.__game.s, 'mbx:v:projDown'), iso: window.__game.S.flag(window.__game.s, 'mbx:k:projectionIsolated') > 0, alive: window.__game.enemies.list.filter(e => e.tag === 'mbx_projection' && e.alive).length, collapses: window.__game.s.stats.collapses }));
        minHp = Math.min(minHp, x.hp); C.last = x;
        if (x.iso) break;
      }
      C.sampled = await ev(p, () => ({ ...window.__F, hp: Math.round(window.__F.hp), minHp: Math.round(window.__F.minHp), t: Math.round(window.__F.t) }));
      C.fight = { seconds: sec, minHp: Math.round(minHp), kills: (await ev(p, () => window.__game.s.stats.kills)) - kills0, ...C.last };
      C.steps.push(['verify essential service', (await D.useAt(p, 'mbx_f_junction')).logged?.slice(-2)]);
      C.stage = await st(p, 'mbx_m11');
      C.bodyAfter = await ev(p, () => { const s = window.__game.s; return { hp: Math.round(s.hp), needs: Object.fromEntries(Object.entries(s.needs).map(([k, v]) => [k, Math.round(v)])), inv: { ...s.inventory } }; });
      C.used = Object.fromEntries(Object.keys(C.bodyBefore.inv).filter(k => C.bodyBefore.inv[k] !== C.bodyAfter.inv[k]).map(k => [k, C.bodyAfter.inv[k] - C.bodyBefore.inv[k]]));
      C.trace = await ev(p, () => window.__autoplay.traceDump().slice(-6));
      await p.screenshot({ path: path.join(OUT, 'C-finale.png'), timeout: 5000 }).catch(() => { });
      C.pass = C.stage === 'done:4';
      C.errors = errs; console.log('C', JSON.stringify({ ...C, trace: undefined }).slice(0, 900)); await p.close();
    }
  } finally { fs.writeFileSync(path.join(OUT, 'gaps.json'), JSON.stringify(out, null, 1)); await b.close(); }
})();
