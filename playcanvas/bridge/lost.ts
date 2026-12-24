// A phone may take the graphics away from a page (another app, low memory, a long sleep). PlayCanvas rebuilds what it can when they
// come back. This keeps the game safe while they are gone: it is saved, the clock stands still, and the player is told; and if they
// do not come back, one button opens the game again where it was.
const W = (typeof window === 'undefined' ? {} : window) as any; let box: HTMLDivElement | null = null, timer = 0;
function card(text: string, button: boolean) {
  box ??= (() => { const b = document.createElement('div'); b.id = 'gfxlost'; b.setAttribute('role', 'alert'); b.style.cssText = 'position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center;padding:24px;text-align:center;background:rgba(12,9,6,.96);color:#f3e6c4;font:600 17px/1.45 "Alegreya Sans",system-ui,sans-serif'; document.body.appendChild(b); return b; })();
  box.textContent = text; if (button) { const r = document.createElement('button'); r.textContent = 'Open the game again'; r.style.cssText = 'min-height:48px;padding:10px 22px;border:0;border-radius:10px;background:#e9b65c;color:#1b1208;font:700 16px system-ui'; r.onclick = () => location.reload(); box.appendChild(r); }
}
export function watchGraphics(device: any) {
  if (!device?.on) return; const G = () => W.__game;
  device.on('devicelost', () => {
    const saved = !!G()?.steady?.(); if (saved) G().save(); W.__autoplay?.pause?.(); G()?.sim.setExternalClock(true);   // no ticks while nothing can be seen
    card(`The graphics were taken away for a moment.${saved ? ' Your game is saved.' : ''}`, false); clearTimeout(timer); timer = window.setTimeout(() => card(`The graphics have not come back.${saved ? ' Your game is saved.' : ''}`, true), 6000);
  });
  device.on('devicerestored', () => { clearTimeout(timer); requestAnimationFrame(() => { G()?.sim.setExternalClock(false); box?.remove(); box = null; if (!G()?.modalOpen?.() && document.body.classList.contains('touch')) G()?.openMenu?.(); }); });
}
