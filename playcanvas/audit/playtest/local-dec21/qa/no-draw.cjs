// Leave actual gameplay, movement and schedules running at 30 Hz in the test harness.
const browser = require(process.cwd()+'/playcanvas/tests/browser.cjs');
const newPage=browser.newPage;
browser.newPage=async(b,opts,...args)=>{
 const p=await newPage(b,{...opts,viewport:{width:640,height:360}},...args);
 p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(110000);
 const go=p.goto.bind(p);
 p.goto=async(...a)=>{
   const result=await go(...a);
   await p.waitForFunction(()=>window.__game?.renderer?.app&&document.querySelector('#go'),null,{timeout:110000});
   await p.evaluate(()=>{window.__game.renderer.app.render=()=>{}});
   return result;
 };
 return p;
};
