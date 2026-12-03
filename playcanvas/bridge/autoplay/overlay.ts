// The banner at the top of the screen, the mode toast, and the log of what the bot did.
// Banner (P04): the mode's name in its colour (the name is always there, so colour is never the only signal), the
// current goal, a pending switch, the last two actions, the newest lesson, and the keys. The DOM is written only when
// the text changes.
import { lessonsFor, mem } from './memory';
import { bot } from './state';
import { modeInfo, type ModeId } from './modeinfo';

const BOX = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:40;pointer-events:none;font:600 13px/1.45 "Alegreya Sans",system-ui,sans-serif;color:#f3e6c4;background:rgba(20,16,12,.8);border:1px solid rgba(232,190,110,.55);border-radius:6px;padding:7px 14px;min-width:340px;max-width:560px;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.4)';
let box: HTMLDivElement | null = null, toastEl: HTMLDivElement | null = null, shown = '', toastSeq = 0, previewSeq = 0;
export const lines: string[] = [];
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function el(): HTMLDivElement {
  if (!box) { box = document.createElement('div'); box.id = 'autoplay-banner'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Auto play'); box.style.cssText = BOX; document.body.appendChild(box); }
  return box;
}
function put(html: string) { const b = el(); if (html !== shown) { b.innerHTML = html; shown = html; } }
const head = (id: ModeId, extra = '') => { const m = modeInfo(id); return `<div style="color:${m.color};letter-spacing:.12em">▶ AUTO PLAY · ${esc(m.name.toUpperCase())}${extra}</div>`; };

export function ui(on: boolean, goal = '') {
  const b = el();
  b.style.display = on ? 'block' : 'none';
  if (!on) return;
  const req = bot.requested && bot.requested !== bot.mode ? modeInfo(bot.requested) : null;
  const ls = lessonsFor(bot.mode), newest = bot.mode === 'story' ? '' : mem.modes[bot.mode].lessons.slice(-1)[0] ?? '';
  put(head(bot.mode)
    + (req ? `<div style="font-size:12px;color:${req.color}">switching to ${esc(req.name)}${bot.switchWait ? ` once ${esc(bot.switchWait)} is done` : ''}…</div>` : '')
    + `<div>${esc(goal)}</div>`
    + `<div style="font-weight:400;opacity:.8;font-size:12px">${lines.slice(-2).map(esc).join('<br>')}</div>`
    + (newest ? `<div style="font-weight:400;opacity:.6;font-size:11px">newest lesson: ${esc(newest.slice(0, 90))}</div>` : '')
    + `<div style="font-weight:400;opacity:.55;font-size:11px">[ change mode · ] take over · lessons: ${ls.length}</div>`);
}
/** With the bot off, "[" shows the mode it would start in, for two seconds. */
export function preview(ms = 2000) {
  const b = el(), n = ++previewSeq, m = modeInfo(bot.mode);
  b.style.display = 'block';
  put(head(bot.mode, ' (off)') + `<div>${esc(m.built ? m.blurb : `${m.name} is not built yet (${m.phase}): it would keep you safe at home`)}</div><div style="font-weight:400;opacity:.55;font-size:11px">] start · [ change mode while on</div>`);
  setTimeout(() => { if (n === previewSeq && !bot.on) b.style.display = 'none'; }, ms);
}
/** A one-line notice under the banner for two seconds: "Mode: Fortune — earning coin and stocking up". */
export function toast(text: string, color: string, ms = 2000) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'autoplay-toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite'); toastEl.style.cssText = BOX.replace('min-width:340px', 'min-width:0') + ';z-index:41'; document.body.appendChild(toastEl); }
  const n = ++toastSeq, t = toastEl, b = box && box.style.display !== 'none' ? box.getBoundingClientRect() : null;
  t.style.top = (b ? Math.round(b.bottom + 6) : 64) + 'px';          // just under the banner (or where it would be)
  t.style.display = 'block'; t.style.borderColor = color; t.innerHTML = `<span style="color:${color}">${esc(text)}</span>`;
  setTimeout(() => { if (n === toastSeq) t.style.display = 'none'; }, ms);
}
export const say = (t: string) => { if (lines[lines.length - 1] === t) return; lines.push(t); if (lines.length > 120) lines.shift(); };
/** The notice left on screen for six seconds when auto play stops by itself (an ending, a game over). */
export function stoppedNotice(why: string) { const b = el(); b.style.display = 'block'; put(`<div style="color:#e8be6e">AUTO PLAY STOPPED</div><div>${esc(why)}</div>`); setTimeout(() => { if (!bot.on) ui(false); }, 6000); }
