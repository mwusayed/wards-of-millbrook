// Assisted regression. A disposable copy of the M03 fixture is put back at M02's board step.
const {launch,openPost,run,press,snap}=require('./session.cjs');
const assert=require('node:assert/strict');
const {m03:save}=require('../../../tests/fixtures/playtest-fixtures.json');
const {s}=save;
s.quests.mbx_m02={state:'active',stage:2,startDay:52};
for(const k of ['mbx:e:timeline','mbx:e:shiftTimeline','mbx:o:mbx_m02_timeline','mbx:d:mbx_m02','mbx:dd:mbx_m02','q:mbx_m02:3','mbx:p:mbx_m02','mbx:c:m02']) delete s.story.flags[k];
delete s.quests.mbx_m03;
(async()=>{
 const b=await launch();
 try {
  const {p,errs}=await openPost(b,601,{save});
  await p.evaluate(()=>window.__game.teleport(0.2, 1.6, 0));
  await press(p,'BracketRight');
  let sn=await snap(p);
  assert.equal(sn.active.mbx_m02,2);
  for(let i=0;i<40 && sn.active.mbx_m02===2;i++){
   await run(p,1);sn=await snap(p);
   console.log(i+1,sn.x,sn.z,sn.bot.task,sn.active.mbx_m02);
  }
  assert.equal(sn.active.mbx_m02,3);
  assert.deepEqual(errs,[]);
  console.log('Notice posted, permanent decision still open.');
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
