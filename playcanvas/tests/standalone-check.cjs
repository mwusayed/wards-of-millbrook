// Full rendering. A new disposable profile. No stored player data or external network.
const {launch,newPage,URL}=require('./browser.cjs');
const assert=require('node:assert/strict');
(async()=>{
 const b=await launch();
 try {
  const p=await newPage(b,{viewport:{width:960,height:540}}), errors=[],requests=[];
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,r=>{requests.push(r.request().url().split('?')[0]);return r.abort()});
  const open=async()=>{await p.goto(URL,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__game && document.querySelector('#go'))};
  await open();
  const info=await p.evaluate(()=>({webgl:!!document.querySelector('#pc').getContext('webgl2'),version:window.__autoplay.build.game,title:document.querySelector('.tver').textContent,logicOnly:!!window.__logicOnly}));
  console.log(info);assert.ok(info.webgl&&!info.logicOnly);assert.ok(info.title.startsWith('v'+info.version+' '));
  const start=await p.evaluate(()=>{document.querySelector('#go').click();document.querySelector('[data-d="standard"]').click();const g=window.__game;return {seed:g.s.seed,debt:g.s.debt,crowns:g.s.crowns}});
  await p.waitForFunction(()=>!document.querySelector('#intro') && document.querySelector('#weapons').offsetWidth>0);
  await p.setViewportSize({width:1366,height:625});await p.waitForTimeout(1100);
  await p.setViewportSize({width:960,height:540});await p.waitForTimeout(1100);
  const bounds=await p.evaluate(()=>['vitals','weapons','log'].map(id=>{let r=document.getElementById(id).getBoundingClientRect();return [r.x,r.y,r.right,r.bottom]}));
  console.log('HUD',bounds); const [v,w,l]=bounds;assert.ok(w[2]<=960 && w[0]>=0 && (v[2]<=w[0]||v[3]<=w[1]) && (l[0]>=w[2]||l[3]<=w[1]));
  assert.ok(await p.evaluate(()=>window.__game.saveTo(1)));
  await open();
  const end=await p.evaluate(()=>{document.querySelector('#loadslot').click();document.querySelector('[data-slot="1"]').click();const g=window.__game;return {seed:g.s.seed,debt:g.s.debt,crowns:g.s.crowns}});
  assert.deepEqual(end,start);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log('PASS new standard game, HUD resize, slot 1 save and page reload, no remote requests or page errors',end);
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
