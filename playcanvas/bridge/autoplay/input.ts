// Input, the way a player gives it: key events on the window, with the bindings from the player's Settings.
// Ownership (P03): every key the bot holds is in `held`, and every tap's key-up waits in `taps` on the bot's own
// clock (60 ms, as before), so stop, blur and cancellation release everything the bot pressed, at once.
import { bot } from './state';
export const held = new Set<string>();
/** taps waiting for their key-up, in the order pressed: [code, bot time it is due] */
export const taps: [string, number][] = [];
export const key = (code: string, down: boolean) => { if (down === held.has(code)) return; if (down) held.add(code); else held.delete(code); dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })); };
export const tap = (code: string) => { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); taps.push([code, bot.bt + 0.06]); };
/** Send the key-ups that are due (every one of them with `all`). */
export function flushTaps(all = false) { while (taps.length && (all || taps[0][1] <= bot.bt)) { const [code] = taps.shift()!; dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); } }
export const releaseAll = () => { for (const c of [...held]) key(c, false); };
/** Let go of everything: held keys and pending taps. */
export function releaseInputs() { releaseAll(); flushTaps(true); }
export const bind = (g: any, a: string) => g.cfg().bindings[a];
