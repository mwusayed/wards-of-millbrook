// The mouse where the browser refuses to hand it over (a sandboxed preview, as in Claude), and where it does.
//   Run: node playcanvas/tests/mousesync.cjs        (BUNDLE=… for another build)
const { launch, newPage, URL } = require('./browser.cjs');
let bad = 0; const ok = (name, pass, info) => { console.log(pass ? 'ok  ' : 'FAIL', name, info ?? ''); if (!pass) bad++; };
const wait = (p, ms) => p.waitForTimeout(ms), W = 960, H = 540;
async function open(b, sandbox) {
  const p = await newPage(b, { viewport: { width: W, height: H } }), errs = []; p.on('pageerror', e => errs.push(String(e))); p.setDefaultTimeout(120000);
  let f = p.mainFrame();
  if (sandbox) {
    const outer = new (globalThis.URL)('/sandbox-test.html', URL).href;
    await p.route(outer, r => r.fulfill({ contentType: 'text/html', body: `<style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe sandbox="${sandbox}" src="${URL}"></iframe>` }));
    await p.goto(outer); for (let i = 0; i < 60 && p.frames().length < 2; i++) await wait(p, 250); f = p.frames()[1];
  } else await p.goto(URL);
  await f.waitForFunction(() => window.__game && document.querySelector('#go'), null, { timeout: 120000 }); await wait(p, 1500); return { p, f, errs };
}
const yaw = f => f.evaluate(() => window.__game.player.yaw), btn = f => f.evaluate(() => { const e = document.querySelector('#sync'); return e && getComputedStyle(e).display !== 'none' ? e.textContent : null; });
const shut = async (p, f) => { for (let i = 0; i < 6; i++) { if (!await f.evaluate(() => { const x = document.querySelector('.modal [data-close], .modal .btn.primary'); x?.click(); return !!document.querySelector('.modal'); })) break; await wait(p, 300); } };
const begin = async (p, f) => { const r = await f.locator('#go').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await wait(p, 1500); const d = f.locator('[data-d=standard]'); if (await d.count()) { await d.click(); await wait(p, 1500); } await shut(p, f); await wait(p, 800); };
const sweep = async (p, f) => { await p.mouse.move(W / 2 - 60, H / 2); await wait(p, 400); const a = await yaw(f); for (let i = 1; i <= 12; i++) { await p.mouse.move(W / 2 - 60 + i * 10, H / 2); await wait(p, 30); } await wait(p, 900); return Math.abs(await yaw(f) - a); };
(async () => {
  const b = await launch();
  for (const sb of ['allow-scripts', 'allow-scripts allow-same-origin']) {
    const { p, f, errs } = await open(b, sb), tag = sb.includes('same') ? 'preview' : 'strict preview';
    await begin(p, f); const lab = await btn(f); ok(`${tag}: the Sync mouse button is there at the start`, /Sync mouse/.test(lab ?? '')); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, timeout: 60000 });
    if (lab) { await f.locator('#sync').click(); await wait(p, 900); }
    ok(`${tag}: moving the mouse turns the view, no button held`, await sweep(p, f) > 0.1);
    ok(`${tag}: the button is gone once synced`, await btn(f) === null);
    const x0 = await f.evaluate(() => [window.__game.player.pos.x, window.__game.player.pos.z]); await p.keyboard.down('KeyS'); await wait(p, 1500); await p.keyboard.up('KeyS'); await p.keyboard.down('KeyW'); await wait(p, 2500); await p.keyboard.up('KeyW');
    ok(`${tag}: the keys walk the character`, await f.evaluate(([x, z]) => Math.hypot(window.__game.player.pos.x - x, window.__game.player.pos.z - z) > 0.2, x0));
    await p.mouse.move(W / 2, H / 2); await wait(p, 400); await p.mouse.move(W - 200, H / 2, { steps: 5 }); await p.mouse.move(W - 6, H / 2, { steps: 8 }); await wait(p, 500); const e0 = await yaw(f); await wait(p, 1500); const e1 = await yaw(f);
    ok(`${tag}: held at the right edge, the view keeps turning right`, e1 < e0 - 0.2, `${e0?.toFixed(2)} → ${e1?.toFixed(2)}`);
    await p.mouse.move(W / 2, H / 2); await wait(p, 700); const c0 = await yaw(f); await wait(p, 1200); ok(`${tag}: back in the middle it stops`, Math.abs(await yaw(f) - c0) < 0.01);
    await p.keyboard.press('Escape'); await wait(p, 600); const m0 = await yaw(f); await p.mouse.move(W - 4, 60, { steps: 6 }); await wait(p, 900);
    ok(`${tag}: in a menu the cursor is free and the view still`, await f.evaluate(() => !!document.querySelector('.modal')) && Math.abs(await yaw(f) - m0) < 0.01);
    await shut(p, f); await wait(p, 500); ok(`${tag}: and synced again after it`, await sweep(p, f) > 0.1);
    ok(`${tag}: no page errors`, !errs.length, errs.slice(0, 2).join(' | ')); await p.close();
  }
  { // a normal tab: real capture, as before
    const { p, f, errs } = await open(b, null); await begin(p, f); await p.mouse.click(W / 2, H / 2); await wait(p, 900);
    const locked = await f.evaluate(() => !!document.pointerLockElement); ok('normal tab: the mouse is captured', locked); ok('normal tab: no button while captured', await btn(f) === null); ok('normal tab: the mouse turns the view', await sweep(p, f) > 0.1);
    await f.evaluate(() => document.exitPointerLock()); await wait(p, 900); ok('normal tab: letting go opens the menu', await f.evaluate(() => !!document.querySelector('.modal')));
    // closed by script, not by a click: the browser may refuse to capture without one, so the button must be there or the mouse captured
    await shut(p, f); await wait(p, 1600); const st = await f.evaluate(() => !!document.pointerLockElement); const lab = await btn(f); ok('normal tab: captured, or the button offers it', st || !!lab, `${st} ${lab}`);
    if (!st && lab) { await wait(p, 1500); await f.locator('#sync').click(); await wait(p, 900); ok('normal tab: the button captures the mouse', await f.evaluate(() => !!document.pointerLockElement)); }
    ok('normal tab: no page errors', !errs.length, errs.slice(0, 2).join(' | ')); await p.close();
  }
  { // a frame that ignores the request; and the Settings choice, in a normal tab
    const { p, f } = await open(b, null); await f.evaluate(() => { HTMLCanvasElement.prototype.requestPointerLock = () => new Promise(() => {}); }); await begin(p, f);
    ok('no answer: the button is there', !!await btn(f)); await f.locator('#sync').click(); await wait(p, 1500); ok('no answer: the cursor steers anyway', await sweep(p, f) > 0.1 && await btn(f) === null); await p.close();
    const q = await open(b, null); await q.f.evaluate(() => document.querySelector('#tsettings').click()); await wait(q.p, 500); await q.f.selectOption('[data-k=mouseFollow]', 'true'); await shut(q.p, q.f); await begin(q.p, q.f);
    ok('setting: follow the cursor, never captured', await sweep(q.p, q.f) > 0.1 && !await q.f.evaluate(() => document.pointerLockElement) && await btn(q.f) === null); await q.p.close();
  }
  await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', String(e).slice(0, 700)); process.exit(1); });
