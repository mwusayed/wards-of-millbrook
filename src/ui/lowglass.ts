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
    this.title.textContent = v.title; this.away.textContent = v.away; this.hint.textContent = v.hint; this.hint.style.display = v.hint ? 'block' : 'none'; this.hint.classList.toggle('bad', v.bad);
    v.slots.forEach((s, i) => { const e = this.slots[i]; e.name.textContent = `${s.key} · ${s.name}`; e.sub.textContent = s.sub; e.root.className = `slot${s.sel ? ' sel' : ''}${s.off ? ' off' : ''}${s.locked ? ' locked' : ''}`; e.cool.style.width = `${Math.round(s.cool * 100)}%`; e.cast.style.width = s.sel ? `${Math.round(v.cast * 100)}%` : '0'; });
    this.fit();
  }
  /** Where the hotbar stands, but never past the right edge: this strip is a little wider. */
  private fit() { if (!this.shown) return; const x = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--barx')) || 0, max = innerWidth - this.root.offsetWidth - 8; this.root.style.transform = `translateX(${Math.round(Math.max(8, Math.min(x, max)))}px)`; }
  /** The ordinary hotbar keeps its place (the other panels are laid out round it) but is not seen while the fork is out. */
  private bar(on: boolean) { const b = document.getElementById('weapons'); if (b) b.style.visibility = on ? '' : 'hidden'; }
}
