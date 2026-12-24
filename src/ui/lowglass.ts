// The Weight of Rain: the chapter's own bits of HUD. The fork's bank takes the hotbar's place while it is out (the number keys
// mean something else then), names itself, and says in words what the reticle is on. No rules here: main and src/lowglass.ts say
// what to show.
export interface BankSlot { key: string; name: string; sub: string; sel: boolean; off: boolean; locked: boolean; cool: number }
export interface BankView { title: string; away: string; hint: string; bad: boolean; slots: BankSlot[]; cast: number }
const CSS = `#lgbank{bottom:12px;left:0;width:max-content;transform:translateX(var(--barx,0px));display:none;gap:6px;align-items:stretch}
#lgbank .lgname{display:flex;flex-direction:column;justify-content:center;padding:4px 8px;border:1px solid #c9a24a;border-radius:6px;background:rgba(40,30,12,.86);font:600 12px "Cinzel",Georgia,serif;color:#f1d9a8;max-width:92px;line-height:1.15}
#lgbank .lgname small{font:11px "Alegreya Sans",sans-serif;color:var(--muted);margin-top:2px}
#lgbank .slot{min-width:78px;padding:6px}#lgbank .slot.locked{opacity:.6;border-style:dashed}#lgbank .slot.sel{border-color:#ffd27a;box-shadow:0 0 0 1px #ffd27a inset}
#lgbank .cast{position:absolute;left:0;top:0;height:3px;background:#ffd27a;width:0}
#lghint{left:50%;top:calc(60% + 34px);transform:translateX(-50%);max-width:min(460px,80vw);padding:3px 12px;border-radius:5px;background:rgba(14,11,8,.72);font-size:13.5px;text-align:center;color:#f1d9a8;display:none}
#lghint.bad{color:#ffb09a}
@media (max-width:900px){#lgbank{gap:4px}#lgbank .slot{min-width:66px;padding:5px 4px;font-size:11px}#lgbank .lgname{max-width:74px;font-size:11px}}`;
/** A plan of the room you are in (UI04): walls and furniture as shapes, doors with their names and state, where you stand and the
 *  last safe pad. Words and shapes, not colour alone. It is a sketch to read, never a way to travel. */
export interface SketchMark { x: number; z: number; label: string; shape: 'you' | 'door' | 'shut' | 'work' | 'done' | 'safe'; yaw?: number; dx?: number; dy?: number; anchor?: 'start' | 'middle' | 'end' }
export function sketchSvg(size: readonly [number, number], solids: readonly { minX: number; maxX: number; minZ: number; maxZ: number; h: number }[], marks: readonly SketchMark[], refuge: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[] = []): string {
  const [W, D] = size, P = 2.6, k = (v: number) => v.toFixed(2), esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const box = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, a: string) => `<rect x="${k(b.minX)}" y="${k(b.minZ)}" width="${k(b.maxX - b.minX)}" height="${k(b.maxZ - b.minZ)}" ${a}/>`;
  const mark = (m: SketchMark) => { const at = `translate(${k(m.x)} ${k(m.z)})`, s = m.shape;
    const g = s === 'you' ? `<g transform="${at} rotate(${k(-(m.yaw ?? 0) * 180 / Math.PI)})"><path d="M0 -.95 L.62 .75 L0 .38 L-.62 .75Z" fill="#1c4f8a" stroke="#fff" stroke-width=".14"/></g>` : s === 'door' ? `<g transform="${at}"><path d="M-.6 .6V-.2A.6 .6 0 0 1 .6 -.2V.6Z" fill="#fdf6e0" stroke="#3a2c18" stroke-width=".16"/></g>` : s === 'shut' ? `<g transform="${at}"><path d="M-.6 .6V-.2A.6 .6 0 0 1 .6 -.2V.6Z" fill="#8c7a58" stroke="#3a2c18" stroke-width=".16"/><path d="M-.45 -.35L.45 .5M.45 -.35L-.45 .5" stroke="#fdf6e0" stroke-width=".14"/></g>` : s === 'safe' ? `<g transform="${at}"><circle r=".55" fill="none" stroke="#2f6b3a" stroke-width=".18" stroke-dasharray=".35 .22"/></g>` : `<g transform="${at}"><path d="M0 -.6L.6 0L0 .6L-.6 0Z" fill="${s === 'done' ? '#2f6b3a' : '#b06a14'}" stroke="#3a2c18" stroke-width=".12"/>${s === 'done' ? '<path d="M-.26 .02L-.05 .24L.3 -.22" fill="none" stroke="#fff" stroke-width=".13"/>' : ''}</g>`;
    return g + (m.label ? `<text x="${k(m.x + (m.dx ?? 0))}" y="${k(m.z + (m.dy ?? -1))}" text-anchor="${m.anchor ?? 'middle'}" font-size="1" fill="#2a1f10" stroke="#efe3c4" stroke-width=".28" paint-order="stroke" font-family="Alegreya Sans, sans-serif">${esc(m.label)}</text>` : ''); };
  return `<svg viewBox="${k(-W / 2 - P)} ${k(-D / 2 - P)} ${k(W + 2 * P)} ${k(D + 2 * P)}" role="img" aria-label="Sketch of the room" style="display:block;width:100%;height:auto;max-height:62vh;background:#efe3c4;border-radius:6px"><rect x="${k(-W / 2)}" y="${k(-D / 2)}" width="${k(W)}" height="${k(D)}" fill="#f8f0d8" stroke="#3a2c18" stroke-width=".35"/>${refuge.map(b => box(b, 'fill="#dfe9cf"')).join('')}${solids.map(b => box(b, `fill="${b.h > 1.2 ? '#9a8a6a' : '#cbbb93'}" stroke="#6b5a3a" stroke-width=".08"`)).join('')}${marks.map(mark).join('')}<text x="${k(W / 2)}" y="${k(-D / 2 - 0.9)}" text-anchor="end" font-size="1.1" fill="#2a1f10" font-family="Alegreya Sans, sans-serif">north ↑</text></svg>`;
}
/** The same line for a thumb: there is nothing to click, and the button is called Cast. */
/** And for a game controller, whose trigger casts. */
export const byPad = (t: string) => t.replace(/\bClick\b/g, 'Pull the right trigger').replace(/\bclick\b/g, 'pull the right trigger');
export const byThumb = (t: string) => t.replace(/\bClick\b/g, 'Tap Cast').replace(/\bclick\b/g, 'tap Cast').replace(/and tap Cast just before/, 'and tap Cast just before');
const el = (tag: string, cls: string, parent?: HTMLElement) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.appendChild(e); return e; };

export class BankStrip {
  private root = el('div', 'hud'); private hint = el('div', 'hud'); private name = el('div', 'lgname', this.root); private title = document.createTextNode(''); private away = el('small', '');
  private slots: { root: HTMLElement; name: HTMLElement; sub: HTMLElement; cool: HTMLElement; cast: HTMLElement }[] = []; private was = ''; private shown = false;
  constructor() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); this.root.id = 'lgbank'; this.hint.id = 'lghint'; this.name.append(this.title, this.away); document.body.append(this.root, this.hint);
    addEventListener('resize', () => this.fit());
    for (let i = 0; i < 6; i++) { const r = el('div', 'slot', this.root); this.slots.push({ root: r, name: el('span', '', r), sub: el('b', '', r), cool: el('i', 'cd', r), cast: el('i', 'cast', r) }); }
  }
  show(v: BankView | null) {
    if (!v) { if (this.shown) { this.shown = false; this.was = ''; this.root.style.display = this.hint.style.display = 'none'; this.bar(true); } return; }
    if (!this.shown) { this.shown = true; this.root.style.display = 'flex'; this.bar(false); }
    const key = JSON.stringify(v); if (key === this.was) { this.fit(); return; } this.was = key;
    this.title.textContent = v.title; this.away.textContent = v.away; this.hint.textContent = document.body.classList.contains('padded') ? byPad(v.hint) : document.body.classList.contains('touch') ? byThumb(v.hint) : v.hint; this.hint.style.display = v.hint ? 'block' : 'none'; this.hint.classList.toggle('bad', v.bad);
    v.slots.forEach((s, i) => { const e = this.slots[i]; e.name.textContent = `${s.key} · ${s.name}`; e.sub.textContent = s.sub; e.root.className = `slot${s.sel ? ' sel' : ''}${s.off ? ' off' : ''}${s.locked ? ' locked' : ''}`; e.cool.style.width = `${Math.round(s.cool * 100)}%`; e.cast.style.width = s.sel ? `${Math.round(v.cast * 100)}%` : '0'; });
    this.fit();
  }
  /** Where the hotbar stands, but never past the right edge: this strip is a little wider. */
  private fit() { if (!this.shown) return; const x = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--barx')) || 0, max = innerWidth - this.root.offsetWidth - 8; this.root.style.transform = `translateX(${Math.round(Math.max(8, Math.min(x, max)))}px)`; }
  /** The ordinary hotbar keeps its place (the other panels are laid out round it) but is not seen while the fork is out. */
  private bar(on: boolean) { const b = document.getElementById('weapons'); if (b) b.style.visibility = on ? '' : 'hidden'; }
}
