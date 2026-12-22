const {launch,saveSlot1,snap}=require(process.cwd()+'/playcanvas/tests/playtest/session.cjs');
const {pathToFileURL}=require('node:url');
const assert = require('node:assert/strict');

(async()=>{
 const b=await launch(), errors=[], failed=[];
 try{
 const p=await b.newPage({viewport:{width:960,height:540}});
 p.setDefaultNavigationTimeout(160000);p.setDefaultTimeout(120000);
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('requestfailed',r=>failed.push(r.url().slice(0,60)));
 await p.goto(pathToFileURL('./Millbrook-Playtest.html').href);
 await p.waitForSelector('#go',{timeout:60000});
 console.log('title',await p.textContent('#go'));
 await p.click('#go');await p.click('[data-d="standard"]');
 await p.waitForTimeout(1800);
 const r=await p.evaluate(()=>{
 const g=window.__game,A=window.__autoplay;
 const west=g.nav.grid('west-fernhollow').area;
 const mags=g.folk.find(n=>n.def.id==='mags').def.stops[0].via;
 const treloar=g.folk.find(n=>n.def.id==='treloar').def.stops[0].via;
 const start=g.sim.tick; g.step(2); const end=g.sim.tick;
 return {west,mags,treloar,build:A.build, start,end,short:A.path(2.01,6.01,2.21,6.2),debt:g.s.debt,freePlay:g.s.freePlay};
 });
 console.log(JSON.stringify(r));assert.ok(r.end>r.start);assert.deepEqual(r.short,[{x:2.21,z:6.2}]);assert.equal(r.west.x0,-311);assert.equal(r.mags.length,2);assert.equal(r.treloar.length,6);
 await p.evaluate(()=>{window.pc.Application.getApplication().render=()=>{};});
 await p.screenshot({path:'./preview.png',timeout:90000});
 const msg=await saveSlot1(p);console.log(msg); assert.match(msg,/Saved to slot 1/);
 await p.reload();await p.waitForSelector('#loadslot');await p.click('#loadslot');await p.click('.modal [data-slot="1"]');await p.waitForTimeout(1700);
 console.log('loaded',JSON.stringify(await snap(p)));
 assert.equal(await p.locator('#go').count(),0);
 assert.equal(await p.evaluate(()=>window.__game.s.debt),r.debt);
 console.log('errors',errors,'failed requests',failed);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
