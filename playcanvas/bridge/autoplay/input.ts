// Input, the way a player gives it: key events on the window, with the bindings from the player's Settings.
export const held = new Set<string>();
export const key = (code: string, down: boolean) => { if (down === held.has(code)) return; if (down) held.add(code); else held.delete(code); dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })); };
export const tap = (code: string) => { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })), 60); };
export const releaseAll = () => { for (const c of [...held]) key(c, false); };
export const bind = (g: any, a: string) => g.cfg().bindings[a];
