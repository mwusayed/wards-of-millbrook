// Node preload for game-logic checks under software WebGL. Keep the simulation, DOM and
// browser events running but omit PlayCanvas GPU frame submissions. Never use for FPS.
const pw = require('playwright');
const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async opts => {
  const b=await launch(opts), newPage=b.newPage.bind(b);
  b.newPage=async o=>{
    const p=await newPage(o);
    await p.addInitScript(()=>{
      const raf=window.requestAnimationFrame.bind(window);
      const skip=()=>{
        const a=window.pc?.Application?.getApplication?.();
        if(a) {a.render=()=>{}; window.__logicOnly=true;}
        else raf(skip);
      };
      raf(skip);
    });
    return p;
  };
  return b;
};
