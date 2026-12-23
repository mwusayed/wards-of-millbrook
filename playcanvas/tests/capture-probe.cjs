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
 const {p,f,errs}=await open(b,null);await begin(p,f);await p.mouse.click(W/2,H/2);await wait(p,1200);
 await p.evaluate(()=>{window.events=[];window.addEventListener('mousemove',e=>window.events.push([e.movementX,e.movementY,e.isTrusted,!!document.pointerLockElement]));});
 const locked=()=>p.evaluate(()=>!!document.pointerLockElement);
 ok('captured',await locked());
 const a=await yaw(f), normal=await sweep(p,f);console.log({a,normal,events:await p.evaluate(()=>window.events)});
 await p.evaluate(()=>{window.events=[]});await wait(p,1200);
 const c=await yaw(f);
 for(let i=0;i<12;i++){await p.evaluate(()=>document.querySelector('canvas').dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:10,clientX:480,clientY:270})));await wait(p,90)}
 await wait(p,1500);const d=await yaw(f);
 console.log({c,d,synthetic:Math.abs(d-c),events:await p.evaluate(()=>window.events)});
 ok('known injected deltas under capture turn the view',Math.abs(d-c)>0.1 && await locked());ok('no page errors',!errs.length,errs);
 await b.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
