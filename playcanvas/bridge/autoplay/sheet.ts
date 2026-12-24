// Auto Play's own window (0.11.0): a strip over the game that says what it is doing, and a sheet that opens from it with everything
// else. Neither stops the game: you watch it play while you read. Opened from the ▶ button of the touch controls, from the strip, or
// from the pause menu. Text is written only when it changes, so a finger on a button never has the button changed under it.
import * as B from '../../../src/sim/balance';
import { bot, W } from './state';
import { mem, lessonsFor } from './memory';
import { MODES, modeInfo, type ModeId } from './modeinfo';
import { lines } from './overlay';
import { coverage } from './explore';
import { target } from './fortune';
import { SIDE } from './sidestories';
import { objectives, rounds } from './world';
import { hand, onYou, opts, places, setOpt, unwell, type Errand } from './hand';

export interface Orders { play(): void; pause(): void; stop(): void; mode(m: ModeId): void; walk(t: { label: string; x: number; z: number; npc?: string }): void; errand(k: Errand['kind']): void; stones(): void }
const CSS = `
#apstrip,#apsheet{font:14px/1.35 "Alegreya Sans",system-ui,sans-serif;color:#f3e6c4;-webkit-tap-highlight-color:transparent}
#apstrip{position:fixed;z-index:8;display:none;align-items:center;gap:8px;left:50%;transform:translateX(-50%);bottom:calc(var(--sb,0px) + 12px);width:min(400px,calc(100vw - 24px));padding:5px 6px 5px 11px;border-radius:12px;background:rgba(18,14,10,.9);border:1px solid var(--c,#e8be6e);box-shadow:0 2px 12px rgba(0,0,0,.45);touch-action:manipulation}
body.touch #apstrip{left:var(--ux,50%);width:min(320px,calc(var(--uw,240px) + 74px))}body.touch.upright #apstrip{left:50%;width:min(360px,calc(100vw - 20px));bottom:calc(var(--sb,0px) + min(40vh,336px))}
#apstrip.on{display:flex}#apstrip .aw{flex:1;min-width:0;background:none;border:0;padding:0;margin:0;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:44px}#apstrip b{display:block;color:var(--c,#e8be6e);font-size:12.5px;letter-spacing:.04em}#apstrip span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#apstrip span.two{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#apstrip button.ab,#apsheet button{min-width:44px;min-height:44px;border-radius:10px;border:1px solid #7a6846;background:#2c2318;color:#f6ead0;font:600 14px system-ui;padding:6px 10px;cursor:pointer;touch-action:manipulation}#apstrip button.go,#apsheet button.go{background:#e9b65c;color:#1b1208;border-color:#e9b65c}
#apstrip.ask{border-color:#ffd27a;box-shadow:0 0 0 2px rgba(255,210,122,.35)}
#apsheet{position:fixed;z-index:45;display:none;left:0;top:0;bottom:0;width:min(372px,100vw);padding:calc(var(--st,0px) + 10px) 12px calc(var(--sb,0px) + 12px) calc(var(--sl,0px) + 14px);overflow:auto;overscroll-behavior:contain;background:rgba(18,14,10,.96);border-right:1px solid #7a6846;touch-action:pan-y}
#apsheet.on{display:block}body.upright #apsheet{top:auto;right:0;width:auto;height:62vh;padding:12px 14px calc(var(--sb,0px) + 14px);border-right:0;border-top:1px solid #7a6846;border-radius:14px 14px 0 0}
#apsheet h2{margin:0 50px 6px 0;font:700 19px "Cinzel",Georgia,serif;color:#e8be6e}#apsheet h3{margin:14px 0 5px;font:700 13px system-ui;letter-spacing:.05em;color:#cdb88c}#apsheet .ax{position:sticky;float:right;top:0;border-radius:50%;padding:0;z-index:2}
#apsheet .arow{display:flex;flex-wrap:wrap;gap:7px}#apsheet .am{border-left:5px solid var(--c)}#apsheet .am[aria-pressed=true]{background:#4a3a20;border-color:var(--c);box-shadow:0 0 0 1px var(--c) inset}
#apsheet dl{display:grid;grid-template-columns:84px 1fr;gap:3px 10px;margin:0}#apsheet dt{color:#b9ad94}#apsheet dd{margin:0;overflow-wrap:anywhere}#apsheet .aopt{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:46px;border-bottom:1px solid #2e271d}#apsheet select{min-height:44px;max-width:56%;background:#2a231a;color:#f6ead0;border:1px solid #6a5a40;border-radius:8px;font:600 14px system-ui;padding:4px 8px}
#apsheet .alog{color:#cdbf9f;font-size:13px;margin:0;padding:0;list-style:none}#apsheet .awhy{margin:4px 0 8px;color:#d8ccb0}#apsheet .ask{border:1px solid #ffd27a;border-radius:10px;padding:8px 10px;margin:8px 0;background:#2f2412}
body.modalling #apstrip,body.tarranging #apstrip{display:none}body.touch #autoplay-banner{display:none!important}body.touch #autoplay-toast{top:calc(var(--st,0px) + 52px)!important}
body.touch:has(#apstrip.on.playing) #prompt,body.touch:has(#apstrip.on.playing) #lghint{display:none}
body.contrast #apstrip,body.contrast #apsheet{background:#080604;border-color:#fff}`;
const el = (tag: string, cls = '', parent?: HTMLElement, text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.appendChild(e); return e; };
const many = (n: number, one: string, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const put = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
let O: Orders, strip: HTMLElement, sheet: HTMLElement, open = false, t = 0; const S: Record<string, HTMLElement> = {};

function button(parent: HTMLElement, text: string, on: () => void, cls = '') { const b = el('button', cls, parent, text) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); on(); paint(true); }); return b; }
export function mount(orders: Orders) {
  O = orders; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  strip = el('div', '', document.body); strip.id = 'apstrip'; strip.setAttribute('role', 'region'); strip.setAttribute('aria-label', 'Auto Play'); const w = el('button', 'aw', strip) as HTMLButtonElement; w.type = 'button'; w.setAttribute('aria-label', 'Open the Auto Play window'); w.addEventListener('click', () => show(true)); S.head = el('b', '', w); S.line = el('span', '', w); S.goBtn = button(strip, '', () => (bot.on ? O.pause() : O.play()), 'ab go'); S.xBtn = button(strip, '✕', () => O.stop(), 'ab'); S.xBtn.setAttribute('aria-label', 'Stop Auto Play');
  sheet = el('div', '', document.body); sheet.id = 'apsheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Auto Play'); const x = button(sheet, '✕', () => show(false), 'ax'); x.setAttribute('aria-label', 'Close'); S.title = el('h2', '', sheet); S.why = el('p', 'awhy', sheet);
  S.ask = el('div', 'ask', sheet); S.askText = el('p', '', S.ask); S.askText.style.margin = '0 0 6px'; S.askRow = el('div', 'arow', S.ask); S.askGo = button(S.askRow, 'Let Story choose this one', () => O.stones());
  const r = el('div', 'arow', sheet); S.play = button(r, 'Start', () => (bot.on ? O.pause() : O.play()), 'go'); S.stop = button(r, 'Stop', () => O.stop());
  el('h3', '', sheet, 'WHAT IT PLAYS FOR'); const m = el('div', 'arow', sheet); for (const k of MODES) { const b = button(m, k.name, () => O.mode(k.id), 'am'); b.style.setProperty('--c', k.color); S['m:' + k.id] = b; } S.blurb = el('p', 'awhy', sheet);
  el('h3', '', sheet, 'NOW'); const now = el('dl', '', sheet); for (const [k, n] of [['goal', 'Objective'], ['doing', 'Doing'], ['to', 'Going to'], ['next', 'After that'], ['got', 'Progress']]) { el('dt', '', now, n); S[k] = el('dd', '', now); }
  el('h3', '', sheet, 'HOW YOU ARE'); const how = el('dl', '', sheet); for (const [k, n] of [['hp', 'Health'], ['body', 'Body'], ['kit', 'Supplies'], ['way', 'The way'], ['foe', 'Danger']]) { el('dt', '', how, n); S[k] = el('dd', '', how); }
  el('h3', '', sheet, 'WALK ME TO'); S.places = el('div', 'arow', sheet);
  el('h3', '', sheet, 'DO ONE THING, THEN HAND BACK'); const e = el('div', 'arow', sheet); button(e, 'Look after me', () => O.errand('well')); button(e, 'Earn the instalment', () => O.errand('coin'));
  el('h3', '', sheet, 'WHAT IT MAY DO'); const sel = (label: string, k: 'fights' | 'choices' | 'takes' | 'back' | 'strip', list: [string, string][]) => { const row = el('label', 'aopt', sheet); el('span', '', row, label); const q = el('select', '', row) as HTMLSelectElement; for (const [v, n] of list) { const o = document.createElement('option'); o.value = v; o.textContent = n; q.appendChild(o); } q.value = String(opts[k]); q.addEventListener('change', () => setOpt(k, (q.value === 'true' ? true : q.value === 'false' ? false : q.value) as never)); S['o:' + k] = q; };
  sel('Fights', 'fights', [['auto', 'It fights'], ['mine', 'Give them to me, then carry on']]); sel('Choices that cannot be undone', 'choices', [['ask', 'Always leave them to me'], ['story', 'Let Story choose the ward-stones']]); sel('Touching a control', 'takes', [['true', 'Gives me the body at once'], ['false', 'Does nothing while it plays']]); sel('When I come back to the page', 'back', [['carry', 'Carry on'], ['wait', 'Wait for me']]); sel('The strip over the game', 'strip', [['small', 'Show it'], ['hidden', 'Hide it']]);
  el('p', 'awhy', sheet, 'While this page is out of sight the browser stops it, and Auto Play with it. Nothing happens in Millbrook until you are back.'); el('h3', '', sheet, 'WHAT IT DID'); S.log = el('ul', 'alog', sheet); S.less = el('p', 'awhy', sheet);
}
export function show(on: boolean) { open = on; sheet.classList.toggle('on', on); if (on) { sheet.scrollTop = 0; paint(true); } }
export const isOpen = () => open;
/** How far this mode has got, in its own terms. */
function progress(g: any): string {
  const s = g.s, S2 = g.S; if (hand.errand) return hand.errand.kind === 'coin' ? `${s.crowns} of ${hand.errand.want} crowns` : `still to see to: ${unwell(g).join(', ') || 'nothing'}`;
  if (bot.mode === 'story') { const mains = S2.QUESTS.filter((q: any) => q.kind === 'main' && (q.id.startsWith('mq') || q.id.startsWith('mbx_') || q.id.startsWith('lg_'))), d = mains.filter((q: any) => s.quests[q.id]?.state === 'done').length; return `${d} of ${mains.length} main chapters done${s.debt > 0 ? `, ${s.debt} crowns of debt left` : ', the debt cleared'}`; }
  if (bot.mode === 'side') return `${SIDE.filter(id => s.quests[id]?.state === 'done').length} of ${SIDE.length} side stories done`; if (bot.mode === 'fortune') return `${s.crowns + (s.savings ?? 0)} of ${target()} crowns put by`; if (bot.mode === 'explore') { const c = coverage(g); return `${c.seen.length} of ${c.seen.length + c.missing.length} places seen`; }
  const u = unwell(g); return u.length ? `still to see to: ${u.join(', ')}` : 'everything is as it should be';
}
function after(g: any): string {
  if (hand.trip || hand.errand) return 'It hands the body back to you'; const o = objectives(g), cur = bot.task?.label ?? ''; if (bot.mode === 'story') { const n = o.find(q => !cur.includes(q.text.slice(0, 24))); return n ? n.text : 'The next quest, notice or shift'; }
  if (bot.mode === 'fortune') return 'The next shift or notice that pays'; if (bot.mode === 'explore') return coverage(g).missing[0] ? 'The next place not yet seen' : 'Home'; if (bot.mode === 'side') return 'The next side story that can move'; const u = unwell(g); return u[1] ? `Then ${u[1]}` : 'Rest at home until something is needed';
}
/** The decision that is waiting for you, if there is one. */
export const waiting = () => bot.waitWhy || '';
let placeKey = '';
export function paint(now = false) {
  if (!strip) return; const g = W.__game, title = !!document.querySelector('#go'), modal = !!g?.modalOpen?.(); document.body.classList.toggle('modalling', modal && !bot.on);
  const live = bot.on || hand.paused, touch = document.body.classList.contains('touch'), ask = waiting(), m = modeInfo(hand.errand ? 'selfcare' : bot.mode), noted = performance.now() - hand.noteAt < 7000; if (hand.errand?.kind === 'coin') Object.assign(m, {});
  strip.classList.toggle('on', !title && !!g && opts.strip !== 'hidden' && (touch ? live || noted : hand.paused) && !open); strip.classList.toggle('playing', bot.on); strip.classList.toggle('ask', !!ask && bot.on);
  if (strip.classList.contains('on')) { strip.style.setProperty('--c', m.color); const what = hand.trip ? 'WALKING' : hand.errand ? hand.errand.label.toUpperCase() : m.name.toUpperCase(); put(S.head, !live ? 'AUTO PLAY' : bot.on ? `▶ ${what}` : `PAUSED · ${what}`); const line = ask && bot.on && !noted ? `Yours to decide: ${ask}` : noted || !bot.on ? hand.note || hand.why : bot.task?.label ?? 'Thinking…'; put(S.line, line); S.line.classList.toggle('two', line.length > 44); put(S.goBtn, bot.on ? 'Take over' : 'Carry on'); S.goBtn.style.display = live ? '' : 'none'; }
  if (!open || !g) return; const s = g.s;
  put(S.title, bot.on ? `Auto Play: ${hand.trip ? 'walking you there' : hand.errand ? 'an errand' : m.name}` : hand.paused ? 'Auto Play: paused' : 'Auto Play: off'); put(S.why, bot.on ? 'It has the body. Touch any control to take it back.' : hand.paused ? `${hand.why} You have the body.${hand.fight ? ' It carries on by itself once the fight is over.' : ''}` : 'The game plays itself, by its own controls, while you watch.');
  put(S.play, bot.on ? 'Pause: take the body' : hand.paused ? 'Carry on' : 'Start'); S.stop.style.display = live ? '' : 'none'; S.ask.style.display = ask ? '' : 'none'; if (ask) { put(S.askText, `This is yours to decide, and it cannot be undone: ${ask}`); S.askGo.style.display = /Ember|Censer/.test(ask) ? '' : 'none'; }
  for (const k of MODES) S['m:' + k.id].setAttribute('aria-pressed', String((bot.requested ?? hand.errand?.back ?? bot.mode) === k.id)); const want = modeInfo(bot.requested ?? hand.errand?.back ?? bot.mode); put(S.blurb, `${want.name}: ${want.blurb}.${bot.requested ? ` It changes over as soon as ${bot.switchWait || 'this step'} is done.` : ''}`);
  const P = g.player.pos, T = bot.task, tq = g.S.tracked?.(s); put(S.goal, hand.trip ? `Reach ${hand.trip.label}` : hand.errand ? hand.errand.label : bot.mode === 'story' || bot.mode === 'side' ? (tq ? `${tq.title}: ${tq.lines?.find(Boolean) ?? ''}` : 'No quest under way') : want.blurb); put(S.doing, bot.on ? T?.label ?? (g.modalOpen() ? 'Reading a panel' : 'Thinking') : 'Nothing: you have the body'); put(S.to, bot.on && T ? `${Math.round(Math.hypot(T.x - P.x, T.z - P.z))} m away${bot.legVia ? `, by the ${({ east: 'east road', west: 'West Gate', south: 'Salt Gap' } as Record<string, string>)[bot.legVia.split('>').find(q => q !== 'vale') ?? ''] ?? 'road'}` : ''}` : '–'); put(S.next, after(g)); put(S.got, progress(g));
  const bad = Object.entries(B.NEED_INFO).filter(([k]) => B.needBand(k as B.NeedKey, s.needs[k]) !== 'optimal').map(([k, i]) => `${(i as { label: string }).label.toLowerCase()}${B.needBand(k as B.NeedKey, s.needs[k]) === 'critical' ? ' (bad)' : ''}`); put(S.hp, `${Math.round(s.hp)} of ${g.GS.maxHp(s)}${s.wounds.length ? `, ${s.wounds.length} open wound${s.wounds.length > 1 ? 's' : ''}` : ''}, mana ${Math.round(s.mana)}`); put(S.body, bad.length ? bad.join(', ') : 'all well');
  put(S.kit, `${many(rounds(s), 'round')}, ${many(s.inventory.bandage ?? 0, 'bandage')}, ${many(s.inventory.bread ?? 0, 'loaf', 'loaves')}, ${many(s.crowns, 'crown')}`); put(S.way, !bot.on ? '–' : bot.escSide || bot.stuck > 1 ? 'Something is in the way: stepping round it' : bot.path.length ? 'Clear' : 'Nothing to walk to'); const f = g.world ? onYou(g, 24) : []; put(S.foe, f.length ? `${f.length} coming for you, the nearest at ${Math.round(Math.min(...f.map((e: any) => e.pos.distanceTo(P))))} m` : 'none near');
  const L = places().filter(p => p.far > 4), key = L.map(p => p.label).join('|'); if (key !== placeKey || now) { placeKey = key; S.places.replaceChildren(); for (const p of L) button(S.places, `${p.goal ? '◆ ' : ''}${p.label} · ${p.far} m`, () => { O.walk(p); show(false); }); if (!L.length) el('span', '', S.places, g.world.dungeon ? 'Not from underground' : 'Nowhere from here'); }
  const lg = lines.slice(-6).reverse(); if (S.log.dataset.k !== lg.join('|')) { S.log.dataset.k = lg.join('|'); S.log.replaceChildren(...lg.map(q => { const li = document.createElement('li'); li.textContent = q; return li; })); } put(S.less, `${many(lessonsFor(bot.mode).length, 'lesson')} kept from ${many(mem.sessions, 'session')}.`);
}
export function tickSheet(dt: number) { t -= dt; if (t <= 0) { t = 0.25; paint(); } }
