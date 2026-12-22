// Shared legal actions: walk to something and Use it, talk to someone, shop, pay, work a shift, get ready for a fight.
// Each returns a Task the loop carries out with the player's own controls and the real menu buttons.
import * as B from '../../../src/sim/balance';
import { bot, ready, Task } from './state';
import { mem } from './memory';
import { areaAt, buildGrid, cellOf, free } from './nav';
import { bind, tap } from './input';
import { say } from './overlay';
import { click, folkById, itPos, rounds } from './world';
export function useTask(g: any, label: string, id: string, menu?: Task['menu'], after?: () => void, cd = id, cdFor = 12): Task | null {
  const p = itPos(g, id); if (!p) return null;
  // The notice shares its board with other actions. Approach the post as in the guided route.
  if (id === 'mbx_notice' && p.facing != null) {
    return { label, x: p.x + 0.3 * Math.sin(p.facing), z: p.z + 0.3 * Math.cos(p.facing),
      near: 0.35, faceX: p.x, faceZ: p.z, use: true, menu, after, cd, cdFor };
  }
  return { label, x: p.x, z: p.z, near: Math.max(0.5, p.r * 0.7), use: true, menu, after, cd, cdFor };
}
export function talkSpot(g: any, f: any): { x: number; z: number } | null {
  const a = areaAt(f.pos.x, f.pos.z); if (!a) return null; if (!a.cells) buildGrid(g, a);
  const its = g.world.interactables.filter((i: any) => !i.hidden && Math.hypot(i.pos.x - f.pos.x, i.pos.z - f.pos.z) < 6);
  let best: { x: number; z: number } | null = null, bd = Infinity;
  for (const r of [1.3, 1.7, 2.1]) for (let k = 0; k < 12; k++) {
    const an = k / 12 * Math.PI * 2, x = f.pos.x + Math.cos(an) * r, z = f.pos.z + Math.sin(an) * r;
    const [cx, cz] = cellOf(a, x, z); if (!free(a, cx, cz)) continue;
    if (its.some((i: any) => Math.hypot(i.pos.x - x, i.pos.z - z) <= i.radius + 0.4)) continue;   // Use would pick the object, not the person
    const d = Math.hypot(x - g.player.pos.x, z - g.player.pos.z); if (d < bd) { bd = d; best = { x, z }; }
  }
  return best;
}
/** Talk to someone and raise a particular subject (a quest offer or a stage's conversation), by its key. */
export function talkTask(g: any, f: any, keys: string[], why: string): Task | null {
  const spot = talkSpot(g, f); if (!spot) { bot.cooldown['talk:' + f.def.id] = bot.bt + 30; return null; }
  return { label: why, x: spot.x, z: spot.z, near: 0.45, use: true, faceX: f.pos.x, faceZ: f.pos.z, cd: 'talk:' + f.def.id, cdFor: 25,
    menu: (m, step) => {
      if (step < 8) {
        for (const k of keys) if (click(m, `[data-story="${k}"]`)) { bot.pressed.add(k); return true; }
        if (click(m, '[data-opt]') || click(m, '[data-next]') || click(m, '[data-ok]')) return true;
      }
      return 'done';
    } };
}
/** Preparation before a dungeon, a boss or the gate: grows with every defeat there. */
export function prepFor(where: string) {
  const d = Math.min(3, mem.defeats[where] ?? 0);
  const boss = where === 'mill' || where === 'chapel' || where === 'gate';
  const short = Math.min(4, mem.short?.[where] ?? 0);           // trips cut short for want of rounds
  return { bread: 2 + (d >> 1), bandage: 2 + (d >> 1), rounds: Math.min(boss ? 90 : 48, (boss ? 48 : 24) + 6 * d + 12 * short), hp: Math.min(95, 85 + 3 * d), draught: boss ? Math.min(4, 3 + (d >> 1)) : 0,   // what more coin can buy, within what a week's wages pay for
    manadraught: boss ? 1 + (d >= 2 ? 1 : 0) : 0 };
}
export function shopping(s: any, want: { bread: number; bandage: number; rounds: number } | null): string[] {
  const out: string[] = [];
  if (s.wounds.length && (s.inventory.bandage ?? 0) <= 0) out.push('bandage');
  if (want) {   // rounds first (the fight is won with them), then one bandage and a loaf, then the rest
    let r = rounds(s); const ammo = () => { if (r < want.rounds) { out.push('ammo'); r += 6; return true; } return false; };
    for (let i = 0; i < 6 && ammo(); i++);
    if ((s.inventory.bandage ?? 0) < 1) out.push('bandage'); if ((s.inventory.bread ?? 0) < 1) out.push('bread');
    while (ammo());
    for (let i = Math.max(1, s.inventory.bandage ?? 0); i < want.bandage; i++) out.push('bandage'); for (let i = Math.max(1, s.inventory.bread ?? 0); i < want.bread; i++) out.push('bread');
  }
  else { if ((s.inventory.bread ?? 0) === 0 && s.needs.calories < 1800) out.push('bread', 'bread'); if (rounds(s) < 12) out.push('ammo', 'ammo'); }
  return out.slice(0, 16);
}
/** Coin set aside for this week's instalment: never spent on anything else. */
export function reserveOf(s: any) { return s.debt > 0 ? Math.min(s.debt, Math.max(0, B.INSTALMENT - s.paidThisCycle)) : 0; }
export function ledgerTask(g: any): Task | null {
  return useTask(g, `Working a ledger shift for Brannic (${g.s.crowns} crowns in hand)`, 'ledger_desk', (m) => {
    if (m.querySelector('[data-shift]')) return click(m, '[data-shift]') || 'done';
    const post = m.querySelector('[data-post]') as HTMLElement | null, sh = g.s.shift;
    if (post && sh) { const e = sh.entries[sh.index], dr = m.querySelector('#dr') as HTMLSelectElement, cr = m.querySelector('#cr') as HTMLSelectElement; if (e && dr && cr) { dr.value = e.debit; cr.value = e.credit; } post.click(); return true; }
    if (m.querySelector('[data-done]')) { click(m, '[data-done]'); return 'done'; }
    return 'done';
  }, undefined, 'desk', 120);
}
export function payTask(g: any, all: boolean): Task | null {
  const s = g.s;
  return useTask(g, all ? `Paying off the debt (${s.debt} left)` : `Paying this week's instalment (${Math.max(0, B.INSTALMENT - s.paidThisCycle)} due)`, 'clerk', (m, step) => {
    if (step > 0) return 'done';
    const bs = [...m.querySelectorAll('[data-pay]')] as HTMLElement[];
    const b = all ? bs[bs.length - 1] : bs[0]; if (!b || (b as any).disabled) return 'done';
    say(`Paid ${b.dataset.pay} crowns toward the debt`); b.click(); return true;
  }, undefined, 'clerk', 30);
}
export function shopTask(g: any, want: string[], why: string, budget = Infinity): Task | null {
  const s = g.s, list: string[] = []; let spend = 0;
  for (const k of want) { const pr = g.GS.priceOf(s, k); if (spend + pr > Math.min(budget, s.crowns)) break; spend += pr; list.push(k); }
  if (!list.length) return null;
  return useTask(g, why, 'market', (m, step) => { if (step < list.length) { if (!click(m, `[data-buy="${list[step]}"]`)) say(`Could not afford ${list[step]}`); return true; } return 'done'; }, undefined, 'market', 40);
}
/** Top up for a fight: health, food, water, rest. Returns a task, or one labelled "ready" when nothing is missing. */
export function prepTask(g: any, want: ReturnType<typeof prepFor> | null, label: string, waitAt?: { x: number; z: number }): Task | null {
  const s = g.s, n = s.needs;
  if (want && s.wounds.length && (s.inventory.bandage ?? 0) > 0 && ready('medical')) return useTask(g, label + ': dressing wounds first', 'medical', undefined, undefined, 'medical', 3);
  if (want && s.hp < Math.min(want.hp, g.GS.maxHp(s) - 3) && ready('bed')) return useTask(g, label + ': resting first', 'bed', undefined, undefined, 'bed', 25);
  if (n.hydration < 2600 && ready('drink')) return useTask(g, label + ': drinking first', 'cistern', undefined, undefined, 'drink', 8);
  if (n.calories < 1800 && (s.inventory.bread ?? 0) > 0 && ready('eat')) { tap(bind(g, 'quickEat')); bot.cooldown.eat = bot.bt + 4; return null; }
  const minimal = (s.inventory.bandage ?? 0) >= 1 && rounds(s) >= (want ? Math.round(want.rounds * 0.75) : 18) && (s.inventory.bread ?? 0) >= 1;
  if (want) { const buy = shopping(s, want); if (buy.length) { const t = ready('market') ? shopTask(g, buy, label + ': shopping first', Math.max(0, s.crowns - reserveOf(s) - 12)) : null; if (t || !minimal) return t; } }   // can't afford the rest: go with what we have
  if (want && ready('maren')) {
    const list: string[] = []; for (let i = s.inventory.draught ?? 0; i < want.draught; i++) list.push('draught'); for (let i = s.inventory.manadraught ?? 0; i < want.manadraught; i++) list.push('manadraught');
    const f = folkById(g, 'maren');
    if (list.length && f?.present && s.crowns - reserveOf(s) - 12 >= 14) { const t = talkTask(g, f, [], label + ': healing draughts from Maren'); if (t) { t.cd = 'maren'; t.cdFor = 60; t.menu = (m) => {
      if (m.querySelector('[data-svc="chapel"]')) return click(m, '[data-svc="chapel"]') || 'done';
      if (g.s.crowns - reserveOf(g.s) >= 14) for (const k of list) if (click(m, `[data-a="${k}"]`)) { list.splice(list.indexOf(k), 1); return true; }
      click(m, '[data-close]'); return 'done';
    }; return t; } }
  }
  return waitAt ? { label: label + ': ready', x: waitAt.x, z: waitAt.z, near: 2.5, hold: () => true } : { label: label + ': ready', x: g.player.pos.x, z: g.player.pos.z, near: 99 };
}
