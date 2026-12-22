// Self-care from an empty purse and pack (ASSIST: crowns, savings, bread set to 0 once at the start), ten game days.
const R=require('path').resolve(__dirname,'../../..')+'/';const {launch,openPost,run,press,snap,FIX}=require(R+'playcanvas/tests/playtest/session.cjs');
(async()=>{const b=await launch();const save=JSON.parse(JSON.stringify(FIX.free));save.s.crowns=0;save.s.savings=0;save.s.inventory.bread=0;save.s.inventory.ration=0;save.s.storage.ration=0;save.s.storage.bread=0;
 const {p,errs}=await openPost(b,811,{save});await p.evaluate(()=>{const A=window.__autoplay;A.start();A.mode='selfcare'});await run(p,1);
 const a=await snap(p);let s=a;while(s.day<a.day+10){await run(p,60);s=await snap(p)}
 console.log('BROKE',JSON.stringify({from:[a.day,a.crowns,a.collapses],to:[s.day,s.crowns,s.collapses],needs:s.needs,errs}));await b.close()})().catch(e=>{console.error(e);process.exit(1)});
