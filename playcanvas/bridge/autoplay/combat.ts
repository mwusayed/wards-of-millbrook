// Fighting: aim, pick the weapon an enemy is weak to, dodge, back off, strafe, heal.
import * as B from '../../../src/sim/balance';
import { RESIST, DEFS } from '../../../src/render/enemies';
import { bot } from './state';
import { bind, key, tap } from './input';
import { say } from './overlay';
import { canReload, enemiesNear, rounds } from './world';
export function face(g: any, x: number, y: number, z: number, dt: number, rate = 5) {
  const P = g.player, ex = P.pos.x, ey = P.pos.y + 1.62, ez = P.pos.z;
  const want = Math.atan2(-(x - ex), -(z - ez)); let d = want - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  P.yaw += Math.max(-rate * dt, Math.min(rate * dt, d));
  const wp = Math.atan2(y - ey, Math.hypot(x - ex, z - ez)); P.pitch += (wp - P.pitch) * Math.min(1, dt * 6);
  return Math.abs(d);
}
export function weaponFor(g: any, e: any): string {
  const s = g.s, mana = s.mana, cost = (id: string) => (B.SPELLS as any)[id]?.mana ?? 99;
  const gun = rounds(s) > 0 ? 'carbine' : null;
  if (e.tag === 'patriarch') return mana >= cost('firebolt') ? 'firebolt' : gun ?? 'firebolt';      // "He fears the fire that made him"
  if (e.tag === 'wraith') {                                                                           // "Never the same blow three times"
    const kinds = ['carbine', 'firebolt', 'frost'].filter(k => k === 'carbine' ? !!gun : mana >= cost(k));
    if (!kinds.length) return gun ?? 'firebolt';
    if (bot.hits >= 2) { bot.hits = 0; bot.slotIdx++; }
    return kinds[bot.slotIdx % kinds.length];
  }
  // everything else: what it is weak to (imps shrug off fire, the drowned shrug off frost)
  const res: any = (RESIST as any)[e.kind] ?? {}, mult = (k: string) => res[k] ?? 1;
  const opts: [string, number][] = [];
  if (gun) opts.push(['carbine', mult('bullet') * 1.05]);
  for (const sp of ['firebolt', 'frost', ...(s.story.sparkLearned ? ['spark'] : [])]) if (mana >= cost(sp) + (gun ? 12 : 0)) opts.push([sp, mult(sp === 'firebolt' ? 'fire' : sp)]);
  opts.sort((a, b) => b[1] - a[1]);
  // spells cost water (mana refills from it): only worth it over the gun when the thing is truly weak to them
  if (gun && opts[0] && opts[0][0] !== 'carbine' && opts[0][1] < 1.5 * mult('bullet')) return 'carbine';
  return opts[0]?.[0] ?? (gun ?? 'firebolt');
}
/** Fight what is near. `avoid` (modes not out looking for a fight): only what is about to hit; walk on past the rest. */
export function fight(g: any, dt: number, radius: number, avoid = false): boolean {
  let foes = enemiesNear(g, radius);
  // falling back out of a dungeon: run for the exit, turning only on what can actually reach us
  if (bot.retreating && (rounds(g.s) < 6 || g.s.hp < 50)) return false;   // too weak to trade blows: just run (sprinting) for the exit
  if (bot.retreating) foes = foes.filter((f: any) => { const df = (DEFS as any)[f.kind]; return ['windup', 'strike', 'chase'].includes(f.state) && f.pos.distanceTo(g.player.pos) < (df?.reach ?? 3) + 1.5; });
  if (avoid) foes = foes.filter((f: any) => { const df = (DEFS as any)[f.kind]; return ['windup', 'strike', 'chase'].includes(f.state) && f.pos.distanceTo(g.player.pos) < (df?.reach ?? 3) + 2.5; });
  if (!foes.length) return false;
  // nothing to shoot or cast with: strike with the staff what is on top of us, otherwise keep moving (run for it)
  { const s0 = g.s, noGun = rounds(s0) === 0, noMana = s0.mana < ((B.SPELLS as any).firebolt.mana ?? 8);
    if (noGun && noMana) { const f0 = foes[0], d0 = f0.pos.distanceTo(g.player.pos); if (d0 > 2.6 || f0.external) { bot.fleeing = true; return false; } const c0 = f0.center ? f0.center() : f0.pos; face(g, c0.x, c0.y, c0.z, dt, 9); if (bot.bt > bot.meleeAt) { bot.meleeAt = bot.bt + 0.6; g.melee(); } return true; } }
  bot.fleeing = false;
  const s = g.s, e = foes[0], c = e.center ? e.center() : { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z };
  key(bind(g, 'forward'), false); key(bind(g, 'sprint'), false);
  if (e !== bot.lastFoe) { bot.lastFoe = e; bot.hits = 0; say(`Fighting ${e.tag === 'patriarch' ? 'the Shade Patriarch' : e.tag === 'wraith' ? 'the Cinder Wraith' : 'a ' + String(e.kind)}`); }
  // Mend when low; Stone Ward up against the Patriarch's voice
  const cost = (id: string) => (B.SPELLS as any)[id]?.mana ?? 99;
  if (s.hp < 35 && (s.inventory.draught ?? 0) > 0 && bot.bt > bot.healAt) { bot.healAt = bot.bt + 3; bot.packUse = 'draught'; bot.packTries = 0; g.openPack(); say('Drinking a healing draught'); return true; }
  if (e.external && s.mana < 10 && (s.inventory.manadraught ?? 0) > 0 && bot.bt > bot.healAt) { bot.healAt = bot.bt + 3; bot.packUse = 'manadraught'; bot.packTries = 0; g.openPack(); say('Drinking a mana draught'); return true; }
  if (s.hp < 40 && s.mana >= cost('heal') && bot.bt > bot.healAt) { bot.healAt = bot.bt + 6; g.slot('heal'); g.attack(); say('Casting Mend'); return true; }
  if (e.tag === 'patriarch' && g.player.shield <= 0 && s.mana >= cost('ward') + cost('firebolt') && bot.bt > bot.wardAt) { bot.wardAt = bot.bt + 10; g.slot('ward'); g.attack(); say('Raising Stone Ward'); return true; }
  // something with claws or a club closing in: back away from it, and dodge the blow when it winds up
  const P0 = g.player.pos, close = foes.find((f: any) => { const df = (DEFS as any)[f.kind]; return df && df.reach < 3 && f.pos.distanceTo(P0) < df.reach + 2.5 && ['chase', 'windup', 'strike'].includes(f.state); });
  // the Wraith telegraphs every blow: roll out of it just before it lands (a dodge makes you untouchable for a moment)
  const Wr = g.wraith;
  if (e.tag === 'wraith' && Wr?.atk && Wr.atk !== 'none') {
    const hitAt = ({ swipe: 0.7, burst: 0.8, reflect: 0.7, rain: 1.3, wave: 1.1, kindle: 0.9, bolt: 0.65, volley: 1.05 } as Record<string, number>)[Wr.atk];
    if (hitAt !== undefined && hitAt - Wr.t < 0.24 && hitAt - Wr.t > 0 && s.stamina >= 14 && g.player.dodgeCd <= 0 && bot.bt > bot.dodgeAt) { bot.dodgeAt = bot.bt + 0.4; tap(bind(g, 'dodge')); }
  }
  const bossClose = e.tag === 'wraith' && e.pos.distanceTo(P0) < 4.5;      // its swing reaches 3 m: stay outside it
  key(bind(g, 'back'), !!close || bossClose); bot.backing = !!close || bossClose;
  if (bossClose && e.pos.distanceTo(P0) < 3.3 && s.stamina > 20 && bot.bt > bot.dodgeAt) { bot.dodgeAt = bot.bt + 1.0; tap(bind(g, 'dodge')); }
  if (close && close.state === 'windup' && s.stamina > 20 && bot.bt > bot.dodgeAt) { bot.dodgeAt = bot.bt + 1.2; tap(bind(g, 'dodge')); }
  // against a boss (or when hurt), keep moving sideways so its blows and fire land less often
  if (e.external || s.hp < 60) { const L = bind(g, 'left'), Rt = bind(g, 'right'), side = Math.floor(bot.bt / 1.4) % 2; key(side ? L : Rt, true); key(side ? Rt : L, false); bot.strafing = true; }
  else if (bot.strafing) { key(bind(g, 'left'), false); key(bind(g, 'right'), false); bot.strafing = false; }
  const want = weaponFor(g, e);
  if (g.holstered() || g.player.slot !== want) g.slot(want);
  const off = face(g, c.x, c.y, c.z, dt, 7);
  bot.fireT -= dt;
  if (want === 'carbine' && s.ammo.mag === 0) { if (g.player.reloading <= 0 && bot.fireT <= 0 && canReload(s)) { tap(bind(g, 'reload')); bot.fireT = 0.5; } return true; }   // never pull the trigger on an empty gun
  if (want === 'carbine' && g.player.reloading > 0) return true;
  const dd = Math.hypot(c.x - g.player.pos.x, c.z - g.player.pos.z), tol = Math.max(0.05, Math.atan2(0.45, dd));
  if (off < tol && bot.fireT <= 0) { g.attack(); bot.fireT = want === 'carbine' ? 0.42 : 0.7; bot.hits++; }
  return true;
}
