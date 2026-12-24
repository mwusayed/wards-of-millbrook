// Saves out to a file and in from one: the two buttons under the save slots. What a file may hold is decided in sim/savefile.ts.
import { packSaves, readSaves, saveFileName, type SlotName } from '../sim/savefile';
import { escapeHtml } from './hud';
/** Hand the player a file: by the phone's own share sheet where there is one (to Files, Drive, a message to yourself), else as a download. */
export async function giveFile(name: string, text: string, share: boolean): Promise<'shared' | 'downloaded' | 'closed' | 'failed'> {
  const file = typeof File === 'function' ? new File([text], name, { type: 'application/json' }) : null, n = navigator as any;
  if (share && file && n.canShare?.({ files: [file] })) try { await n.share({ files: [file], title: 'Wards of Millbrook saves' }); return 'shared'; } catch (e: any) { if (e?.name === 'AbortError') return 'closed'; /* refused: try the ordinary way */ }
  try { const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'downloaded'; } catch { return 'failed'; }
}
/** Inside another page (a preview, a gallery) a file may be refused without a word, so the message cannot promise it. */
const framed = () => { try { return window.self !== window.top; } catch { return true; } };
export function askFile(): Promise<string | null> {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json,text/plain'; i.style.display = 'none'; document.body.appendChild(i); const done = (v: string | null) => { i.remove(); res(v); };
    i.addEventListener('change', () => { const f = i.files?.[0]; if (!f || f.size > 2e7) { done(f ? '' : null); return; } f.text().then(done, () => done('')); }); i.addEventListener('cancel', () => done(null)); i.click(); });
}
export interface SaveDesk {
  version: string; share: boolean; read(id: SlotName): string | null; write(id: SlotName, raw: string): boolean; keepOld(id: SlotName): void;
  describe(id: SlotName): string | null; playing: boolean; open(html: string, mount: (root: HTMLElement, close: () => void) => void, onClose?: () => void): void; changed(): void;
}
export async function takeOut(d: SaveDesk): Promise<string> {
  const text = packSaves({ auto: d.read('auto'), '1': d.read('1'), '2': d.read('2'), '3': d.read('3') }, d.version, Date.now()), n = Object.keys(JSON.parse(text).slots).length; if (!n) return 'There is nothing saved yet.';
  const how = await giveFile(saveFileName(new Date()), text, d.share); return how === 'closed' ? 'Nothing was sent.' : how === 'failed' ? 'This browser would not make the file. Try another browser, or the game\'s own page.' : `${n === 1 ? 'Your save is' : `All ${n} saves are`} in the file${how === 'downloaded' ? ' (look in Downloads)' : ''}.${how === 'downloaded' && framed() ? ' If nothing arrived, the page around the game does not allow files: open the game on its own page.' : ''}`;
}
/** Shows what a file holds and where each save would go. Nothing is written until a button is pressed, and a slot in use asks twice. */
export function bringIn(d: SaveDesk, text: string, onClose?: () => void) {
  const r = readSaves(text); if (!r.ok) { d.open(`<h2>Bring in saves</h2><p>${escapeHtml(r.why)}</p><p>Nothing was changed.</p><p><button class="btn primary" data-close>Back</button></p>`, () => {}, onClose); return; }
  const slots: SlotName[] = d.playing ? ['1', '2', '3'] : ['auto', '1', '2', '3'], to: Record<string, SlotName> = {}, put = new Set<number>(); r.saves.forEach((s, i) => { to[i] = slots.includes(s.id) ? s.id : slots.find(q => !d.describe(q) && !Object.values(to).includes(q)) ?? '1'; });
  const name = (id: SlotName) => id === 'auto' ? 'Autosave' : `Slot ${id}`; let sure = -1, msg = '';
  d.open('', (root, close) => { const draw = () => {
    root.innerHTML = `<h2>Bring in saves</h2><p class="sub">Nothing is written until you press a button. A save you replace is kept aside in this browser.</p>${r.saves.map((s, i) => `<div class="row2"><div><b>Day ${s.day}, ${escapeHtml(s.time)}</b><br>${s.crowns} crowns · ${s.debt > 0 ? 'debt ' + s.debt : 'debt cleared'} · ${escapeHtml(s.where)}<br><small>Was: ${name(s.id)}${s.at ? ', saved ' + escapeHtml(new Date(s.at).toLocaleString()) : ''}</small></div><div><select data-to="${i}" aria-label="Where to put it">${slots.map(q => `<option value="${q}" ${to[i] === q ? 'selected' : ''}>${name(q)}${d.describe(q) ? ' (in use)' : ''}</option>`).join('')}</select> <button class="btn ${put.has(i) ? '' : 'primary'}" data-put="${i}">${put.has(i) ? 'Done ✓' : sure === i ? 'Press again to replace' : 'Put it here'}</button></div></div>`).join('')}${r.damaged ? `<p>${r.damaged} more in the file could not be read, and ${r.damaged === 1 ? 'was' : 'were'} left out.</p>` : ''}<p role="status">${escapeHtml(msg)}</p><p><button class="btn" data-close>Finished</button></p>`;
    root.querySelectorAll<HTMLSelectElement>('[data-to]').forEach(q => q.addEventListener('change', () => { to[+q.dataset.to!] = q.value as SlotName; sure = -1; put.delete(+q.dataset.to!); draw(); }));
    root.querySelectorAll<HTMLElement>('[data-put]').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.put!, id = to[i]; if (put.has(i)) return; if (d.describe(id) && sure !== i) { sure = i; msg = `${name(id)} holds ${d.describe(id)}.`; draw(); return; } d.keepOld(id); if (d.write(id, r.saves[i].raw)) { put.add(i); msg = `Written to ${name(id)}.`; d.changed(); } else msg = 'This browser has no room for it, so nothing was changed.'; sure = -1; draw(); }));
  }; draw(); void close; }, onClose);
}
