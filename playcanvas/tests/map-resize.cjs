// Disposable M03 fixture. Full standalone file with the network blocked.
const {launch,newPage,URL}=require('./browser.cjs');
const {m03}=require('../../tests/fixtures/playtest-fixtures.json');
const assert=require('node:assert/strict');
(async()=>{
 const b=await launch();
 try {
  const p=await newPage(b,{viewport:{width:1366,height:768}}), errors=[], remote=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,r=>{remote.push(r.request().url().split('?')[0]);return r.abort()});
  await p.addInitScript(save=>localStorage.setItem('wards-of-millbrook-save-v1',JSON.stringify(save)),m03);
  await p.goto(URL,{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>window.__game && document.querySelector('#go'),null,{timeout:90000});
  console.log('loaded',await p.evaluate(()=>window.__autoplay.build));
  await p.evaluate(()=>document.querySelector('#go').click());
  await p.waitForTimeout(1200);
  await p.evaluate(()=>{const g=window.__game;g.teleport(0,14,0);g.S.track(g.s,'mbx_m03')});
  await p.keyboard.press('KeyM');await p.waitForSelector('#mapc',{timeout:20000});
  const measure=()=>p.evaluate(()=>{const c=document.querySelector('#mapc'); return {sheet:document.querySelector('[data-view].primary')?.dataset.view,width:c.offsetWidth,room:c.parentElement.clientWidth,goals:[...document.querySelectorAll('[data-locate]')].map(t=>t.textContent),size:innerWidth,mode:!!window.__logicOnly}});
  const first=await measure();console.log(first);
  await p.evaluate(()=>document.querySelector('[data-view="local"]').click());
  await p.setViewportSize({width:800,height:530});
  await p.waitForTimeout(900);
  const second=await measure();console.log(second,remote,errors);
  assert.equal(second.sheet,'local'); assert.ok(second.width<=second.room,'canvas overflow');
  await p.evaluate(()=>document.querySelector('[data-locate]').click());assert.equal((await measure()).sheet,'town');
  assert.ok(first.goals.length>1);const pos=()=>p.evaluate(()=>{const g=window.__game;return [g.player.pos.x,g.player.pos.z,g.s.minutes,g.s.crowns]});
  const before=await pos();
  await p.evaluate(()=>document.querySelectorAll('[data-locate]')[1].click());
  assert.deepEqual(await pos(),before);
  await p.evaluate(()=>document.querySelector('.modal [data-close]').click());
  await p.setViewportSize({width:960,height:540}); await p.waitForTimeout(500);
  assert.equal(await p.locator('#mapc').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);console.log('PASS resize, return, objective lookup without travel, close, offline');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
