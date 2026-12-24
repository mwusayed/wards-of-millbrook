// What the device and browser can do beyond a page: fill the screen, lie down, stay awake, be installed. Each is looked for
// before it is used, and every refusal is quiet: the game is playable without any of them.
const D = () => document as any, N = () => navigator as any;
export const isFull = () => !!(D().fullscreenElement ?? D().webkitFullscreenElement);
export const canFull = () => !!(document.documentElement.requestFullscreen ?? (document.documentElement as any).webkitRequestFullscreen) && (D().fullscreenEnabled ?? D().webkitFullscreenEnabled ?? true) !== false;
/** The page is as wide as the phone and reaches under its notch (the buttons and the HUD keep out of it). Pinching still works in a
 *  panel, for anyone who needs it. A page that already says how wide it is keeps its own words; only the notch is added. */
export function fitScreen() {
  let m = document.querySelector('meta[name=viewport]') as HTMLMetaElement | null; if (!m) { m = document.createElement('meta'); m.name = 'viewport'; m.content = 'width=device-width, initial-scale=1'; document.head.appendChild(m); }
  if (!/viewport-fit/.test(m.content)) m.content += ', viewport-fit=cover';
}
/** Started from the Home Screen or an installed icon: there is no browser bar to get rid of. */
export const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || N().standalone === true; } catch { return false; } };
/** There is glass to touch, used so far or not. */
export const hasTouch = () => (navigator.maxTouchPoints || 0) > 0;
/** An iPhone or iPad (which calls itself a Mac, but has a touch screen). */
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1);
/** Fill the screen, from a tap. With `lying`, ask for the screen to be held sideways too; some browsers refuse one and not the other. */
export async function enterFull(lying: boolean): Promise<boolean> {
  try { if (!isFull()) { if (!canFull()) return false; const e = document.documentElement as any; await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen()); } } catch { return false; }
  if (lying) try { await (screen.orientation as any)?.lock?.('landscape'); } catch { /* it follows the hand instead */ }
  return true;
}
export async function leaveFull() { try { (screen.orientation as any)?.unlock?.(); } catch { /* it was not held */ } try { if (isFull()) await (D().exitFullscreen?.() ?? D().webkitExitFullscreen?.()); } catch { /* already out */ } }

/** The phone's own Back button, or a swipe in from the edge, which a thumb at the side of the screen makes without meaning to. While you
 *  play, one step of the browser's history is ours, so Back does here what it does in any other game: it shuts what is in front, or
 *  pauses. From the pause menu it opened, the next Back leaves. Never on the title, never with a mouse. */
export class Back {
  private ours = false;
  constructor(private h: { /** in the game, by touch */ on(): boolean; /** True: something was shut, and Back should be ready for the next. */ back(): boolean }) {
    const mark = () => { try { return history.state?.millbrook === 1; } catch { return false; } }; this.ours = mark();   // a page loaded again stands where it stood
    addEventListener('popstate', () => { if (mark()) { this.ours = true; return; } if (!this.ours) return; this.ours = false; if (!this.h.on()) { history.back(); return; } if (this.h.back()) this.arm(); });
  }
  /** Called after a tap: browsers skip a step that nobody's finger asked for. */
  arm() { if (this.ours || !this.h.on()) return; try { history.pushState({ millbrook: 1 }, ''); this.ours = true; } catch { /* a page inside a page may not */ } }
}

/** Keeps the screen on while `want()` says so. The browser lets go of it whenever the page is hidden, so it is asked for again on return. */
export class Awake {
  private held: any = null; private asking = false; /** Why it is not held, for the Settings line. */ why = '';
  constructor(private want: () => boolean) { document.addEventListener('visibilitychange', () => { if (!document.hidden) this.settle(); }); }
  get able() { return !!N().wakeLock?.request; }
  get on() { return !!this.held && !this.held.released; }
  /** Bring it in line with what is wanted now. Cheap; called about once a second. */
  settle() {
    if (!this.want()) { if (this.held) { this.held.release?.().catch?.(() => {}); this.held = null; } return; }
    if (this.on || this.asking || document.hidden) return; if (!this.able) { this.why = 'This browser cannot keep the screen on: raise the screen timeout in the phone\'s settings.'; return; }
    this.asking = true; N().wakeLock.request('screen').then((l: any) => { this.held = l; this.why = ''; l.addEventListener?.('release', () => { if (this.held === l) this.held = null; }); if (!this.want()) this.settle(); }).catch((e: any) => { this.why = `The browser said no (${e?.name ?? 'refused'}). Low battery mode does this.`; }).finally(() => { this.asking = false; });
  }
}

/** The browser's own install offer, kept until the player asks for it. */
export class Install {
  private offer: any = null; done = false;
  constructor() { addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.offer = e; }); addEventListener('appinstalled', () => { this.done = true; this.offer = null; }); }
  get ready() { return !!this.offer; }
  async ask(): Promise<boolean> { const o = this.offer; if (!o) return false; this.offer = null; try { o.prompt(); const r = await o.userChoice; return r?.outcome === 'accepted'; } catch { return false; } }
}
/** Ask the browser not to clear the saves when it is short of room. It may say no; it never asks the player twice. */
export async function keepStorage(): Promise<boolean | null> { try { const s = N().storage; if (!s?.persist) return null; return (await s.persisted?.()) || (await s.persist()); } catch { return null; } }
