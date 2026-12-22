require('./no-draw.cjs');
if (process.argv[1].endsWith('/continuous.cjs')) process.env.PT_WORK='1';
process.env.BUNDLE ||= require("node:path").resolve("build/game.js");
const session=require(process.cwd()+'/playcanvas/tests/playtest/session.cjs');
session.run=async(p,seconds,slice=1.5)=>p.evaluate(([left,slice])=>{
 const g=window.__game,A=window.__autoplay;
 while(left>0){const n=Math.min(slice,left);left-=n;
 for(let t=0;t<Math.round(n*10);t++){g.step(0.1);if(A?.on)A.tick(0.1)}
 }
},[seconds,slice]);
// Fixed simulation steps only after startup. Use the same clock ownership as det.cjs.
const batched=session.run;
let delivered=0,batch=0;
session.run=async(p,seconds,slice=1.5)=>{
 if(!batch++||!p.renderSkipped){
  await p.evaluate(()=>{window.__game.sim.setExternalClock(true);window.__autoplay.fast=true;});
  p.renderSkipped=true;
 }
 await batched(p,seconds,slice);
 delivered+=seconds;
 if(delivered>=120){delivered=0;const sn=await session.snap(p); console.log('sample',batch,sn.day,sn.clock,sn.x,sn.z,sn.bot?.task,JSON.stringify(sn.active))}
}
// A failed software renderer must not consume the rest of the test run.
let timeoutId;
function watchdog(){
 clearTimeout(timeoutId);
 timeoutId=setTimeout(()=>{console.error("No test progress for 260 seconds");process.exit(3)},260000);
 timeoutId.unref();
}
watchdog();
const runHeadless=session.run;
session.run=async(...args)=>{watchdog();await runHeadless(...args);watchdog()};
console.log('test startup',new Date().toISOString());

const save=session.saveSlot1;
session.saveSlot1=async p=>{
 await p.evaluate(()=>{window.__game.sim.setExternalClock(false);window.pc.Application.getApplication().render=()=>{};});
 return save(p);
};
