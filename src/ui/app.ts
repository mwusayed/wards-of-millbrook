// "This game on your device": installing it, whether it is kept for playing without a network, a new version waiting, and whether
// the browser has promised to keep the saves. The page that holds the game may be the installable one (playcanvas/pwa), which
// leaves word in window.__wardsApp, or any other, where this card says only what is true there.
import { isApple, keepStorage, standalone, type Install } from '../touch/device';
import { escapeHtml } from './hud';
interface App { version: string; kept: boolean; next: unknown; why: string; use: (() => void) | null }
export const app = (): App | null => (window as any).__wardsApp ?? null;
const canInstall = () => !!document.querySelector('link[rel=manifest]');
let kept: boolean | null = null, asked = false;
/** Look, without asking, whether the saves are already promised. */
export async function lookStorage() { try { kept = (await (navigator as any).storage?.persisted?.()) ?? null; } catch { kept = null; } }
export function appCard(i: Install): string {
  const a = app(), row = (l: string, r: string) => `<div class="row2"><span>${l}</span>${r}</div>`, out: string[] = [];
  if (a?.next) out.push(row('<b>A new version is ready.</b> Your game is saved first.', '<button class="btn primary" data-update>Save and restart</button>'));
  if (standalone()) out.push(row('Installed', 'Yes: you opened it from its own icon')); else if (i.ready) out.push(row('Put it on your Home Screen, with an icon of its own', '<button class="btn primary" data-install>Install</button>'));
  else if (canInstall()) out.push(row('Install', isApple() ? 'In Safari: Share, then Add to Home Screen. That is also how it fills the whole screen on an iPhone. The icon keeps its own saves: carry yours over with a save file' : i.done ? 'Done: look for its icon' : 'In the browser\'s menu: Add to Home screen, or Install'));
  if (a) out.push(row('Plays without a network', a.kept ? 'Yes, this version is kept here' : escapeHtml(a.why || 'Not yet: it is being kept now')));
  out.push(row('Saves', kept ? 'The browser has promised to keep them' : kept === false ? `<button class="btn" data-keep>${asked ? 'It said no. Ask again' : 'Ask the browser never to clear them'}</button>` : 'Kept in this browser. Make a save file now and then'));
  return `<div class="card settings"><h3>This game on your device</h3>${out.join('')}${a ? `<p class="small" style="color:var(--muted)">Version ${escapeHtml(a.version)}</p>` : ''}</div>`;
}
export function mountApp(root: HTMLElement, i: Install, save: () => void, again: () => void) {
  root.querySelector('[data-update]')?.addEventListener('click', e => { (e.target as HTMLButtonElement).disabled = true; save(); app()?.use?.(); }); root.querySelector('[data-install]')?.addEventListener('click', () => { void i.ask().then(again); });
  root.querySelector('[data-keep]')?.addEventListener('click', () => { void keepStorage().then(r => { asked = true; kept = r; again(); }); });
}
