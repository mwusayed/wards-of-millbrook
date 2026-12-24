// The touch controls on the screen. Everything a thumb does goes out through the same gate as the keyboard and mouse: a verb
// queued for the next tick, a key held or let go, a push for this tick, a turn of the view. No rules of the game live here; the
// rules of thumbs are in ./logic.ts. main.ts hands this a small Host.
import type { Action, Settings } from '../render/settings';
import { stick, wantsRun, Fingers, padLayout, ringLayout, stickZone, clampMoved, controlsFor, RUN_PUSH, LOCK_PUSH, MOVABLE, type Controls, type Job, type Pad, type Safe } from './logic';
import { icon } from './icons';
import { CSS } from './style';

export type Verb = Action | 'attack';
export interface SlotView { n: number; name: string; icon: string; sub: string; sel: boolean; off: boolean; locked: boolean; cool: number }
/** What the buttons need to know, read about ten times a second. */
export interface TouchView {
  /** in the world, with no panel, title or ending in the way */ playing: boolean;
  prompt: string | null; holstered: boolean; fishing: boolean; fork: 'none' | 'away' | 'out'; walking: boolean;
  gun: { mag: number; max: number; spare: number; reloading: boolean } | null;
  slots: SlotView[]; mend: { useful: boolean; off: boolean }; foes: boolean; locked: boolean;
  lantern: 'none' | 'off' | 'on'; loaf: number; view: 'first' | 'third'; auto: { on: boolean; paused: boolean } | null;
}
export interface Host {
  cfg(): Settings; keep(): void;
  verb(v: Verb): void; hold(a: Action | 'charge', on: boolean): void;
  /** Turn the view: radians left and up, and the thumb's own pixels for the sway of the hands. */
  look(left: number, up: number, px: number, py: number): void;
  open(what: 'menu' | 'pack' | 'journal' | 'map' | 'auto'): void;
  view(): TouchView;
  /** 1, or less while the view is over a target and aiming help is on */ friction(): number;
  /** At the press of attack: turn a near miss onto its target. */ nudge(): void;
  lock(how: 'toggle' | 'left' | 'right'): void; recentre(): void; mend(): void;
  /** Stuck against something with a top you can stand on. */ ledge(): boolean;
  /** A first touch: the browser lets sound start now. */ wake(): void;
  /** You touched a control while Auto Play has the body. */ takeOver(): void;
  changed(mode: Controls): void;
}
const NAMES: Record<string, string> = { attack: 'Attack', use: 'Use', dodge: 'Dodge', jump: 'Jump', melee: 'Strike', wheel: 'Weapons', reload: 'Reload', heal: 'Mend', lock: 'Lock on', menu: 'Pause', more: 'More', pack: 'Pack', journal: 'Journal', map: 'Map', auto: 'Auto Play' };
const DRAWER: { id: string; name: string; icon: string }[] = [
  { id: 'quickEat', name: 'Eat', icon: 'eat' }, { id: 'lantern', name: 'Lantern', icon: 'lantern' }, { id: 'holster', name: 'Holster', icon: 'holster' }, { id: 'forkBank', name: 'Rain fork', icon: 'fork' },
  { id: 'view', name: 'View', icon: 'view' }, { id: 'autoWalk', name: 'Keep walking', icon: 'walk' }, { id: 'centre', name: 'Level view', icon: 'centre' }, { id: 'run', name: 'Always run', icon: 'run' },
];
/** Radians of turn for one pixel of swipe at the ordinary setting: a swipe across half a phone turns you about 140°. */
const TURN = 0.0062;
const el = (cls: string, parent: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; };

export class TouchLayer {
  readonly root = document.createElement('div'); mode: Controls = 'mouse';
  private f = new Fingers(); private pads = new Map<string, { el: HTMLElement; at: Pad; sub: HTMLElement }>(); private last: Controls | null = null;
  private base: HTMLElement; private nub: HTMLElement; private on: HTMLElement; private drawer: HTMLElement; private ring: HTMLElement; private bar: HTMLElement; private hint: HTMLElement;
  private zone = { x: 0, y: 0, w: 0, h: 0, R: 48, rest: { x: 0, y: 0 } }; safe: Safe = { l: 0, t: 0, r: 0, b: 0 }; private probe: HTMLElement;
  private ringAt: Pad[] = []; private ringOpen = false; private ringOver = -1; private wheelFrom = 0; private v: TouchView | null = null; private painted = ''; private paintT = 0;
  private late = new Set<Action | 'charge'>(); private fire = { on: false, t: 0, drew: false }; private flick = 0; private ledgeT = 0; private arranging: string | null = null; private arrangeOn = false; private grab = { dx: 0, dy: 0 };
  constructor(private h: Host) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.probe = el('safeprobe', document.body); const r = this.root; r.id = 'touch'; r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'Touch controls'); document.body.appendChild(r);
    this.base = el('tstick', r); this.nub = el('tnub', this.base); this.on = el('tkeep', this.base); this.on.innerHTML = icon('walk', 20);
    for (const id of Object.keys(NAMES)) { const e = el(`tpad t-${id}`, r, 'button') as HTMLButtonElement; e.type = 'button'; e.dataset.pad = id; e.tabIndex = -1; e.setAttribute('aria-label', NAMES[id]); e.innerHTML = `<span class="ti">${icon(id === 'attack' ? 'revolver' : id)}</span><span class="tl">${NAMES[id]}</span>`; this.pads.set(id, { el: e, at: { id, x: 0, y: 0, w: 0, h: 0, round: true, often: false }, sub: e.querySelector('.tl') as HTMLElement });
      e.addEventListener('click', ev => { if (ev.detail === 0 && !this.f.held(id)) { this.press(id); this.release(id, true); } }); }   // a screen reader's double tap is a click with no finger
    this.drawer = el('tdrawer', r); for (const d of DRAWER) { const b = el('tpad tsq', this.drawer, 'button') as HTMLButtonElement; b.type = 'button'; b.dataset.pad = 'd:' + d.id; b.setAttribute('aria-label', d.name); b.innerHTML = `<span class="ti">${icon(d.icon, 24)}</span><span class="tl">${d.name}</span>`; }
    this.ring = el('tring', r); this.bar = el('tarrange', r); this.bar.innerHTML = '<b>Drag the buttons where you want them</b><button type="button" class="btn" data-pad="a:reset">Put them back</button><button type="button" class="btn primary" data-pad="a:done">Done</button>';
    this.hint = el('tturn', r, 'button'); this.hint.dataset.pad = 'a:turn'; this.hint.textContent = 'Turn the phone sideways for more room  ✕';
    r.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); r.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); r.addEventListener('contextmenu', e => e.preventDefault());
    r.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => this.move(e), true);
    addEventListener('pointerup', e => this.lift(e, true), true); addEventListener('pointercancel', e => this.lift(e, false), true);
    addEventListener('pointerdown', e => { this.used(e.pointerType === 'mouse' ? 'mouse' : 'touch'); }, true);
    addEventListener('blur', () => this.letGo()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.letGo(); }); addEventListener('pagehide', () => this.letGo());
    addEventListener('resize', () => this.place()); addEventListener('orientationchange', () => { this.letGo(); setTimeout(() => dispatchEvent(new Event('resize')), 260); });
  }
  // ───────────── which controls ─────────────
  /** Something was used: on "Auto", the controls follow it. */
  used(what: Controls) { if (this.last === what) return; this.last = what; this.settle(); }
  settle() {
    const mm = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches, m = controlsFor(this.h.cfg().touchMode, { coarse: mm('(pointer: coarse)'), fine: mm('(any-pointer: fine)'), points: navigator.maxTouchPoints || 0 }, this.last);
    const was = this.mode; this.mode = m; const c = document.body.classList, cfg = this.h.cfg(); c.toggle('touch', m === 'touch'); c.toggle('lefty', cfg.touchHand === 'left'); c.toggle('nolabels', !cfg.touchLabels); this.root.style.setProperty('--ta', String(cfg.touchAlpha));
    if (was !== m) { this.letGo(); if (m !== 'touch') this.endArranging(); this.h.changed(m); } this.place();
  }
  get active() { return this.mode === 'touch'; }
  // ───────────── placing ─────────────
  private get upright() { return innerHeight >= innerWidth; }
  place() {
    const q = getComputedStyle(this.probe), n = (v: string) => parseFloat(v) || 0; this.safe = { l: n(q.paddingLeft), t: n(q.paddingTop), r: n(q.paddingRight), b: n(q.paddingBottom) };
    const cfg = this.h.cfg(), W = innerWidth, H = innerHeight, moved = clampMoved(this.upright ? cfg.touchMoved?.port : cfg.touchMoved?.land), hand = cfg.touchHand;
    document.body.classList.toggle('upright', this.upright); document.body.classList.toggle('small', Math.min(W, H) < 600);
    for (const p of padLayout(W, H, this.safe, { hand, size: cfg.touchSize, moved })) { const t = this.pads.get(p.id); if (!t) continue; t.at = p; t.el.style.cssText = `left:${(p.x - p.w / 2).toFixed(1)}px;top:${(p.y - p.h / 2).toFixed(1)}px;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px`; }
    this.zone = stickZone(W, H, this.safe, hand, cfg.touchSize); this.zone.R *= Math.min(1.25, Math.max(0.85, cfg.touchSize)); this.rest(); this.closeRing(); this.drawer.classList.remove('open');
    const use = this.pads.get('use')!.at, st = document.documentElement.style; st.setProperty('--sl', this.safe.l + 'px'); st.setProperty('--st', this.safe.t + 'px'); st.setProperty('--sr', this.safe.r + 'px'); st.setProperty('--sb', this.safe.b + 'px');
    // the words for Use stand between the stick and the buttons
    const a = hand === 'left' ? Math.max(...this.cluster().map(p => p.x + p.w / 2)) + 8 : this.zone.x + this.zone.w * 0.62, b = hand === 'left' ? this.zone.x + this.zone.w * 0.38 : Math.min(...this.cluster().filter(p => Math.abs(p.y - use.y) < 90).map(p => p.x - p.w / 2)) - 8;
    st.setProperty('--pads', Math.round(hand === 'left' ? Math.max(...this.cluster().filter(p => p.y < H - 90).map(p => p.x + p.w / 2)) : W - Math.min(...this.cluster().filter(p => p.y < H - 90).map(p => p.x - p.w / 2))) + 'px');   // how far in the buttons reach, above the lowest row
    st.setProperty('--ptop', Math.round(Math.min(...this.cluster().map(p => p.y - p.h / 2))) + 'px'); st.setProperty('--ux', Math.round((a + b) / 2) + 'px'); st.setProperty('--uw', Math.round(Math.max(120, b - a)) + 'px');
  }
  private cluster() { return MOVABLE.map(id => this.pads.get(id)!.at); }
  private rest() { this.stickTo(this.zone.rest.x, this.zone.rest.y, 0, 0, 0); this.base.classList.remove('live'); }
  private stickTo(x: number, y: number, dx: number, dy: number, push: number) {
    const R = this.zone.R, k = push > RUN_PUSH ? RUN_PUSH / push : 1; this.base.style.cssText = `width:${2 * R}px;height:${2 * R}px;transform:translate(${(x - R).toFixed(1)}px,${(y - R).toFixed(1)}px)`; this.nub.style.transform = `translate(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px)`;
  }
  // ───────────── fingers ─────────────
  private buzz(ms = 8) { if (this.h.cfg().touchBuzz) try { navigator.vibrate?.(ms); } catch { /* not here */ } }
  private down(e: PointerEvent) {
    if (!this.active) return; e.preventDefault(); this.h.wake();
    const id = (e.target as HTMLElement).closest?.('[data-pad]') as HTMLElement | null, x = e.clientX, y = e.clientY, pad = id?.dataset.pad ?? null;
    if (this.arrangeOn) { if (pad?.startsWith('a:')) this.arrange(pad); else if (pad && MOVABLE.includes(pad)) { this.arranging = pad; const a = this.pads.get(pad)!.at; this.grab = { dx: a.x - x, dy: a.y - y }; this.f.down(e.pointerId, { kind: 'pad', id: pad }, x, y); } return; }
    if (pad === 'a:turn') { this.hint.classList.remove('open'); return; }
    if (this.ringOpen && !pad?.startsWith('r:') && pad !== 'wheel') this.closeRing();
    const auto = this.v?.auto; if (auto?.on && !auto.paused && pad !== 'menu' && pad !== 'auto' && pad !== 'more' && pad !== 'map' && pad !== 'journal' && pad !== 'pack') this.h.takeOver();
    if (pad) { if (this.f.down(e.pointerId, { kind: 'pad', id: pad }, x, y)) { id!.classList.add('down'); this.press(pad); } return; }
    this.drawer.classList.remove('open'); const z = this.zone, cfg = this.h.cfg(), inZone = x >= z.x - this.safe.l && x <= z.x + z.w + this.safe.r && y >= z.y, near = cfg.touchStick === 'float' || Math.hypot(x - z.rest.x, y - z.rest.y) < z.R * 1.9;
    if (inZone && near && this.f.down(e.pointerId, { kind: 'stick' }, cfg.touchStick === 'fixed' ? z.rest.x : x, cfg.touchStick === 'fixed' ? z.rest.y : y)) { if (cfg.touchStick === 'fixed') this.f.move(e.pointerId, x, y); this.base.classList.add('live'); this.showStick(); return; }
    if (this.f.down(e.pointerId, { kind: 'look' }, x, y)) this.flick = 0;
  }
  /** A finger on the words of the prompt. A tap is Use; a swipe that happens to start there turns the view, like anywhere else. */
  words(e: PointerEvent) { if (!this.active || this.arrangeOn) return; this.h.wake(); this.said = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), far: false }; if (this.f.down(e.pointerId, { kind: 'look' }, e.clientX, e.clientY)) this.flick = 0; }
  private said: { id: number; x: number; y: number; at: number; far: boolean } | null = null;
  private showStick() { const a = this.f.stickAt(); if (!a) return; const dx = a.x - a.ox, dy = a.y - a.oy, p = stick(dx, dy, this.zone.R, this.h.cfg().touchDead); this.stickTo(a.ox, a.oy, dx, dy, p.push); this.base.classList.toggle('run', this.running(p)); this.base.classList.toggle('keep', p.push >= RUN_PUSH && -p.y > 0.7); this.base.classList.toggle('kept', p.push >= LOCK_PUSH && -p.y > 0.7); }
  private running(p: { x: number; y: number; push: number }) { return wantsRun(p) || (this.h.cfg().touchRun === 'always' && p.push >= 0.9 && -p.y > 0.5); }
  private move(e: PointerEvent) {
    const w = this.said; if (w?.id === e.pointerId && !w.far) { w.far = Math.hypot(e.clientX - w.x, e.clientY - w.y) > 12; if (!w.far) return; }   // a finger is never quite still
    const m = this.f.move(e.pointerId, e.clientX, e.clientY); if (!m) return;
    if (m.kind === 'stick') { this.f.drag(this.zone.R * (LOCK_PUSH + 0.5)); this.showStick(); return; }
    if (m.kind === 'look') { this.turn(m.dx, m.dy, 1); return; }
    if (this.arranging === m.id) { this.putPad(m.id, e.clientX + this.grab.dx, e.clientY + this.grab.dy); return; }
    if (m.id === 'attack') this.turn(m.dx, m.dy, this.h.cfg().touchAimSens);   // the thumb that fires also aims
    else if (m.id === 'wheel' && this.ringOpen) this.over(e.clientX, e.clientY);
  }
  private turn(dx: number, dy: number, k: number) {
    const cfg = this.h.cfg(); if (this.v?.locked) { this.flick += dx; if (Math.abs(this.flick) > 56) { this.h.lock(this.flick > 0 ? 'right' : 'left'); this.flick = 0; this.buzz(12); } return; }
    const s = TURN * cfg.touchSens * k * this.h.friction(); this.h.look(-dx * s, -dy * s * (cfg.invertY ? -1 : 1), dx, dy);
  }
  private lift(e: PointerEvent, clean: boolean) {
    if (clean && this.active) this.h.wake();   // some phones let sound start only as the finger lifts
    const w = this.said; if (w?.id === e.pointerId) { this.said = null; if (clean && this.active && !w.far && performance.now() - w.at < 700) { this.buzz(); if (this.v?.auto?.on && !this.v.auto.paused) this.h.takeOver(); this.h.verb('interact'); } }
    const a = this.f.stickAt(), job = this.f.up(e.pointerId); if (!job) return; if (job.kind === 'stick') { if (clean && a) { const p = stick(a.x - a.ox, a.y - a.oy, this.zone.R, this.h.cfg().touchDead); if (p.push >= LOCK_PUSH && -p.y > 0.7 && !this.v?.walking) this.h.verb('autoWalk'); } this.rest(); this.base.classList.remove('run', 'keep', 'kept'); this.ledgeT = 0; return; }
    if (job.kind === 'pad') { this.root.querySelectorAll(`[data-pad="${job.id}"]`).forEach(q => q.classList.remove('down')); if (this.arranging === job.id) { this.arranging = null; this.keepPad(job.id); return; } this.release(job.id, clean && this.stillOn(job, e)); }
  }
  /** A bar button counts when the finger lifts on it: slide off, and it was not meant. */
  private stillOn(job: Job & { kind: 'pad' }, e: PointerEvent) { const r = this.root.querySelector(`[data-pad="${job.id}"]`)?.getBoundingClientRect(); return !!r && e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 14 && e.clientY < r.bottom + 14; }
  /** Nothing stays held: a call, another app, a panel, a turn of the phone. */
  letGo() {
    const pads = this.f.clear(), half = this.arranging; for (const id of pads) if (id === 'attack' || id === 'jump') this.release(id, false); this.fire.on = false; this.arranging = null; this.said = null; this.closeRing(); if (half) this.place();   // a button half way to somewhere goes back
    this.root.querySelectorAll('.down').forEach(q => q.classList.remove('down')); this.base.classList.remove('run', 'keep', 'kept'); this.rest();
  }
  // ───────────── buttons ─────────────
  private press(id: string) {
    this.buzz(); const h = this.h;
    switch (id) {
      case 'attack': this.fire = { on: true, t: performance.now(), drew: !!this.v?.holstered }; if (!this.v?.holstered) h.nudge(); h.verb('attack'); this.late.delete('charge'); h.hold('charge', true); return;
      case 'jump': this.late.delete('jump'); h.hold('jump', true); return;
      case 'use': h.verb('interact'); return;
      case 'dodge': case 'melee': case 'reload': if (id === 'melee') h.nudge(); h.verb(id); return;
      case 'heal': h.mend(); return; case 'lock': h.lock('toggle'); return;
      case 'wheel': this.wheelFrom = performance.now(); if (this.ringOpen) this.closeRing(); else this.openRing(); return;
    }
    if (id.startsWith('r:')) this.pick(+id.slice(2));
  }
  /** `on`: the finger lifted on the button (or the button does not mind). */
  private release(id: string, on: boolean) {
    const h = this.h;
    if (id === 'attack') { this.fire.on = false; this.late.add('charge'); return; }
    if (id === 'jump') { this.late.add('jump'); return; }
    if (id === 'wheel') { if (this.ringOver >= 0) this.pick(this.ringOver); else if (performance.now() - this.wheelFrom > 600 && this.ringOpen) this.closeRing(); return; }
    if (!on) return;
    if (id === 'menu' || id === 'pack' || id === 'journal' || id === 'map' || id === 'auto') { h.open(id); return; }
    if (id === 'more') { this.drawer.classList.toggle('open'); this.painted = ''; return; }
    if (id.startsWith('d:')) { const what = id.slice(2); if (what === 'centre') h.recentre(); else if (what === 'run') { const c = h.cfg(); c.touchRun = c.touchRun === 'always' ? 'push' : 'always'; h.keep(); this.painted = ''; } else h.verb(what as Verb); if (what !== 'run' && what !== 'quickEat') this.drawer.classList.remove('open'); }
  }
  // the ring of weapons, spells or the fork's techniques
  private openRing() {
    const v = this.v, w = this.pads.get('wheel')!.at; if (!v) return; const list = v.slots; this.ringAt = ringLayout(w.x, w.y, Math.max(3, list.length), innerWidth, innerHeight, this.safe); this.ringOver = -1; this.ringOpen = true; this.root.classList.add('ringing'); document.body.classList.add('tringing');
    this.ring.innerHTML = list.map((s, i) => { const p = this.ringAt[i]; return `<button type="button" class="tpad tr${s.sel ? ' sel' : ''}${s.off ? ' off' : ''}${s.locked ? ' locked' : ''}" data-pad="r:${i}" aria-label="${s.name}${s.sub ? ', ' + s.sub : ''}" style="left:${p.x - p.w / 2}px;top:${p.y - p.h / 2}px;width:${p.w}px;height:${p.h}px"><span class="ti">${icon(s.icon, 24)}</span><span class="tl">${s.name}</span></button>`; }).join('') + `<div class="tmid" style="left:${this.mid().x}px;top:${this.mid().y}px"></div>`; this.name();
  }
  private mid() { const n = this.ringAt.length; return { x: this.ringAt.reduce((q, p) => q + p.x, 0) / n, y: this.ringAt.reduce((q, p) => q + p.y, 0) / n }; }
  private name() { const s = this.v?.slots[this.ringOver] ?? this.v?.slots.find(q => q.sel), m = this.ring.querySelector('.tmid'); if (m && s) m.textContent = s.sub; }
  private over(x: number, y: number) { const i = this.ringAt.findIndex((p, i) => i < (this.v?.slots.length ?? 0) && Math.hypot(p.x - x, p.y - y) < p.w / 2 + 6); if (i === this.ringOver) return; this.ringOver = i; this.ring.querySelectorAll('.tr').forEach((e, k) => e.classList.toggle('over', k === i)); this.name(); if (i >= 0) this.buzz(5); }
  private pick(i: number) { const s = this.v?.slots[i]; this.closeRing(); if (s) this.h.verb(('slot' + s.n) as Verb); }
  private closeRing() { if (!this.ringOpen) return; this.ringOpen = false; this.ringOver = -1; this.root.classList.remove('ringing'), document.body.classList.remove('tringing'); this.ring.innerHTML = ''; }
  // ───────────── moving the buttons ─────────────
  /** The world waits meanwhile (main.ts, stepSim): both thumbs are busy, and none of the buttons does what it says. */
  startArranging() { this.letGo(); this.arrangeOn = true; this.root.classList.add('arranging'); document.body.classList.add('tarranging'); this.painted = ''; }
  get isArranging() { return this.arrangeOn; }
  private endArranging() { this.arrangeOn = false; this.root.classList.remove('arranging'); document.body.classList.remove('tarranging'); this.painted = ''; }
  /** Done, by the button or by Esc. */
  arranged() { this.letGo(); this.endArranging(); this.h.open('menu'); }
  private arrange(what: string) { const cfg = this.h.cfg(), side = this.upright ? 'port' : 'land'; if (what === 'a:reset') { cfg.touchMoved = { ...cfg.touchMoved, [side]: {} }; this.h.keep(); this.place(); } if (what === 'a:done') this.arranged(); }
  private putPad(id: string, x: number, y: number) { const t = this.pads.get(id)!, p = t.at; p.x = Math.min(innerWidth - this.safe.r - p.w / 2, Math.max(this.safe.l + p.w / 2, x)); p.y = Math.min(innerHeight - this.safe.b - p.h / 2, Math.max(this.safe.t + p.h / 2, y)); t.el.style.left = p.x - p.w / 2 + 'px'; t.el.style.top = p.y - p.h / 2 + 'px'; }
  private keepPad(id: string) { const cfg = this.h.cfg(), side = this.upright ? 'port' : 'land', p = this.pads.get(id)!.at; cfg.touchMoved = { land: {}, port: {}, ...cfg.touchMoved, [side]: { ...cfg.touchMoved?.[side], [id]: [+(p.x / innerWidth).toFixed(4), +(p.y / innerHeight).toFixed(4)] } }; this.h.keep(); }
  // ───────────── every tick and every frame ─────────────
  /** The push for this tick, or null with no thumb on the stick: right, back, and whether to run. */
  push(): [number, number, 0 | 1] | null { const a = this.active ? this.f.stickAt() : null; if (!a) return null; const p = stick(a.x - a.ox, a.y - a.oy, this.zone.R, this.h.cfg().touchDead); return p.x || p.y ? [+p.x.toFixed(4), +p.y.toFixed(4), this.running(p) ? 1 : 0] : null; }
  /** After a tick has read the keys: a tap shorter than a tick has been seen, so it may be let go now. */
  ticked() { if (!this.late.size) return; for (const k of this.late) this.h.hold(k, false); this.late.clear(); }
  frame(dt: number) {
    if (!this.active) return; this.paintT -= dt; if (this.paintT <= 0) { this.paintT = 0.1; this.v = this.h.view(); this.paint(); }
    const v = this.v; if (!v?.playing) { if (this.f.count && !this.arrangeOn) this.letGo(); return; }
    // holding the trigger keeps a gun firing while something is near; never the press that drew it, never a spell
    if (this.fire.on && !this.fire.drew && v.gun && !v.holstered && v.foes && v.fork !== 'out' && this.h.cfg().touchHoldFire && performance.now() - this.fire.t > 430) { this.fire.t = performance.now(); this.h.nudge(); this.h.verb('attack'); }
    // walking into something you could stand on climbs it, if you asked for that
    if (this.h.cfg().touchClimb) { const p = this.push(); if (p && -p[1] > 0.6 && this.h.ledge()) { this.ledgeT += dt; if (this.ledgeT > 0.28) { this.ledgeT = -0.8; this.h.hold('jump', true); this.late.add('jump'); } } else this.ledgeT = Math.min(0, this.ledgeT + dt); }
  }
  private show(id: string, on: boolean) { this.pads.get(id)!.el.classList.toggle('gone', !on && !this.arrangeOn); }
  private set(id: string, ic: string, label: string, cls = '') { const p = this.pads.get(id)!, k = ic + '|' + label + '|' + cls; if (p.el.dataset.k === k) return; p.el.dataset.k = k; (p.el.firstElementChild as HTMLElement).innerHTML = icon(ic, id === 'attack' ? 34 : id === 'use' ? 30 : 26); p.sub.textContent = label; p.el.className = `tpad t-${id} ${cls}${p.el.classList.contains('down') ? ' down' : ''}${p.el.classList.contains('gone') ? ' gone' : ''}`; }
  private paint() {
    const v = this.v!, r = this.root; r.classList.toggle('on', v.playing || this.arrangeOn); r.classList.toggle('botted', !!v.auto?.on && !v.auto.paused);
    const key = JSON.stringify(v) + this.arrangeOn + this.h.cfg().touchRun + this.h.cfg().touchLock; if (key === this.painted) return; this.painted = key;
    const sel = v.slots.find(s => s.sel), out = v.fork === 'out';
    this.set('attack', v.fishing ? 'use' : out ? 'fork' : v.holstered ? 'draw' : sel?.icon ?? 'revolver', v.fishing ? 'Strike' : out ? 'Cast' : v.holstered ? 'Draw' : v.gun ? 'Fire' : 'Cast', sel?.off && !v.holstered ? 'weak' : '');
    this.set('use', 'use', 'Use', v.prompt ? 'lit' : 'weak'); this.set('wheel', out ? 'fork' : sel?.icon ?? 'wheel', v.gun && !out ? `${v.gun.mag}/${v.gun.spare}` : sel?.sub.split('\n')[0] ?? '', '');
    this.show('reload', !!v.gun && !v.holstered && !out && v.gun.mag < v.gun.max && v.gun.spare > 0); this.set('reload', 'reload', 'Reload', v.gun?.reloading ? 'busy' : v.gun && v.gun.mag === 0 ? 'lit' : '');
    this.show('melee', !v.holstered || v.foes); this.show('heal', v.mend.useful); this.set('heal', 'heal', 'Mend', v.mend.off ? 'weak' : ''); this.show('lock', this.h.cfg().touchLock && !v.holstered && (v.foes || v.locked)); this.set('lock', 'lock', v.locked ? 'Locked' : 'Lock on', v.locked ? 'lit' : '');
    this.set('auto', 'auto', 'Auto Play', v.auto?.on ? 'lit going' : v.auto?.paused ? 'lit' : ''); this.show('auto', !!v.auto);
    const d = (id: string, on: boolean, lit = false, name?: string) => { const b = this.drawer.querySelector(`[data-pad="d:${id}"]`) as HTMLElement; b.classList.toggle('gone', !on); b.classList.toggle('lit', lit); if (name) b.querySelector('.tl')!.textContent = name; };
    d('quickEat', true, false, `Eat (${v.loaf})`); d('lantern', v.lantern !== 'none', v.lantern === 'on'); d('holster', true, false, v.holstered ? 'Draw' : 'Holster'); d('forkBank', v.fork !== 'none', out); d('view', true, false, v.view === 'first' ? 'Third person' : 'First person'); d('autoWalk', true, v.walking); d('centre', true); d('run', true, this.h.cfg().touchRun === 'always');
  }
  /** Once a session on a phone held upright: it can be played so, but it is made to lie down. */
  suggestTurn() { if (this.active && this.upright && Math.min(innerWidth, innerHeight) < 600) { this.hint.classList.add('open'); setTimeout(() => this.hint.classList.remove('open'), 12000); } }
  /** For tests and the diagnostic line. */
  get state() { return { mode: this.mode, fingers: this.f.count, stick: this.f.stickAt(), push: this.push(), ring: this.ringOpen, drawer: this.drawer.classList.contains('open'), arranging: this.arrangeOn, zone: this.zone, safe: this.safe }; }
}
