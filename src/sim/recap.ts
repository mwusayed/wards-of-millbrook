// QoL: the collapse recap. Pure: no three, PlayCanvas or DOM. Keeps the last 64 hits the player took (game minute, damage,
// source, region) and, on a collapse, says in one line what brought the player down in the last 30 game minutes.
// Not saved: a reload starts with an empty ledger.

const MAX = 64, WINDOW_MIN = 30;
interface Hit { min: number; amount: number; src: string; place: string }

/** How one hit from a source is named: [singular, plural]. Unknown sources fall back to "<source> hit(s)". */
const NOUN: Record<string, [string, string]> = {
  hound: ['hound bite', 'hound bites'], wolf: ['wolf bite', 'wolf bites'], boar: ['boar gore', 'boar gores'],
  raider: ['raider blow', 'raider blows'], bandit: ['bandit bolt', 'bandit bolts'], pistoleer: ['pistol shot', 'pistol shots'],
  smuggler: ['smuggler blow', 'smuggler blows'], wight: ['wight claw', 'wight claws'], hollow: ['hollow blow', 'hollow blows'],
  drowned: ['drowned blow', 'drowned blows'], shade: ['shade strike', 'shade strikes'], wisp: ['wisp burst', 'wisp bursts'],
  imp: ['imp scratch', 'imp scratches'], crab: ['crab pinch', 'crab pinches'], wraith: ['Wraith strike', 'Wraith strikes'],
  orm: ['blow from King Orm', 'blows from King Orm'], mother: ['blow from the Wreck-Mother', 'blows from the Wreck-Mother'],
  engine: ['engine blow', 'engine blows'],
};
/** Name the hits of a source that only some builds have. */
export const nameHits = (src: string, one: string, many: string) => { NOUN[src] = [one, many]; };
const clock = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export class HitLedger {
  private hits: Hit[] = [];
  get size() { return this.hits.length; }
  add(min: number, amount: number, src: string, place: string): void {
    if (!(amount > 0)) return;
    this.hits.push({ min, amount: Math.round(amount), src: String(src), place });
    if (this.hits.length > MAX) this.hits.splice(0, this.hits.length - MAX);
  }
  clear(): void { this.hits.length = 0; }
  /** One line naming the hits of the last 30 game minutes, biggest source first; null when there were none. */
  recap(now: number): string | null {
    const recent = this.hits.filter(h => now - h.min <= WINDOW_MIN && h.min <= now);
    if (!recent.length) return null;
    const by = new Map<string, { n: number; dmg: number }>();
    for (const h of recent) { const b = by.get(h.src) ?? { n: 0, dmg: 0 }; b.n++; b.dmg += h.amount; by.set(h.src, b); }
    const parts = [...by.entries()].sort((a, b) => b[1].dmg - a[1].dmg || a[0].localeCompare(b[0])).map(([src, b]) => {
      const [one, many] = NOUN[src] ?? [`${src} hit`, `${src} hits`];
      return `${b.n === 1 ? (/^[aeiou]/i.test(one) ? 'an' : 'a') + ' ' + one : `${b.n} ${many}`} (−${b.dmg} health)`;
    });
    const t0 = clock(recent[0].min), t1 = clock(recent[recent.length - 1].min);
    const place = recent[recent.length - 1].place;
    return `What brought you down: ${parts.join(', ')}, ${t0 === t1 ? t0 : `${t0}–${t1}`}${place ? `, in the ${place.replace(/^the /i, '')}` : ''}.`;
  }
}

/** QoL: where a hit came from, in degrees clockwise from straight ahead (0 ahead, 90 right, ±180 behind, −90 left), for a
 *  player at (px, pz) facing yaw (the game's convention: yaw 0 faces −z). Null without an attacker position, or when the
 *  attacker is closer than 0.25 m (no meaningful side). */
export function hitBearing(px: number, pz: number, yaw: number, fx: number | undefined, fz: number | undefined): number | null {
  if (fx === undefined || fz === undefined) return null;
  const dx = fx - px, dz = fz - pz;
  if (Math.hypot(dx, dz) < 0.25) return null;
  const ahead = -Math.sin(yaw) * dx - Math.cos(yaw) * dz, right = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
  return Math.atan2(right, ahead) * 180 / Math.PI;
}
