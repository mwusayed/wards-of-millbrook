// The overlay at the top of the screen and the log of what the bot did.
import { mem } from './memory';
let box: HTMLDivElement | null = null; export const lines: string[] = [];
export function ui(on: boolean, goal = '') {
  if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:40;pointer-events:none;font:600 13px/1.45 "Alegreya Sans",system-ui,sans-serif;color:#f3e6c4;background:rgba(20,16,12,.8);border:1px solid rgba(232,190,110,.55);border-radius:6px;padding:7px 14px;min-width:340px;max-width:560px;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.4)'; document.body.appendChild(box); }
  box.style.display = on ? 'block' : 'none';
  if (on) { const L = mem.lessons.length; box.innerHTML = `<div style="color:#e8be6e;letter-spacing:.12em">▶ AUTO PLAY</div><div>${goal}</div><div style="font-weight:400;opacity:.8;font-size:12px">${lines.slice(-3).join('<br>')}</div><div style="font-weight:400;opacity:.55;font-size:11px">${L ? `lessons learned: ${L} · ` : ''}press ] to take over</div>`; }
}
export const say = (t: string) => { if (lines[lines.length - 1] === t) return; lines.push(t); if (lines.length > 120) lines.shift(); };
/** The notice left on screen for six seconds when auto play stops by itself (an ending, a game over). */
export function stoppedNotice(why: string) { if (!box) return; box.style.display = 'block'; box.innerHTML = `<div style="color:#e8be6e">AUTO PLAY STOPPED</div><div>${why}</div>`; setTimeout(() => ui(false), 6000); }
