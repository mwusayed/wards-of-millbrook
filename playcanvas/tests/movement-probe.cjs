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
  for (const sb of ['allow-scripts']) {
    const { p, f, errs } = await open(b, sb), tag = sb.includes('same') ? 'preview' : 'strict preview';
    await begin(p, f); const lab = await btn(f); ok(`${tag}: the Sync mouse button is there at the start`, /Sync mouse/.test(lab ?? '')); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, timeout: 60000 });
    if (lab) { await f.locator('#sync').click(); await wait(p, 900); }
    ok(`${tag}: moving the mouse turns the view, no button held`, await sweep(p, f) > 0.1);
    ok(`${tag}: the button is gone once synced`, await btn(f) === null);
    const x0 = await f.evaluate(() => [window.__game.player.pos.x, window.__game.player.pos.z]); await p.keyboard.down('KeyS'); await wait(p, 1500); await p.keyboard.up('KeyS'); const half = await f.evaluate(()=>[window.__game.player.pos.x,window.__game.player.pos.z]); await p.keyboard.down('KeyW'); await wait(p, 2500); await p.keyboard.up('KeyW');
    const end = await f.evaluate(()=>[window.__game.player.pos.x,window.__game.player.pos.z]);
    const moved=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    console.log({x0,half,end,backward:moved(x0,half),forward:moved(half,end),net:moved(x0,end)});
    ok('backwards motion',moved(x0,half)>0.2);
    ok('forward motion',moved(half,end)>0.2);
    ok('no page exceptions',!errs.length);await p.close();
  }
  await b.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
