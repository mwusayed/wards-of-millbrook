// Household lights and environmental life budgets (P18). Pure: the renderer asks these, it does not decide them.
// Window glow is shared emissive material; only the nearest awake windows get a real light, up to LIGHT_BUDGET.
// Smoke comes from a fixed pool; when the pool is full a new puff is refused, not allocated.
export const LIGHT_BUDGET = 8, SMOKE_POOL = 24;

export interface WindowCand { id: number; x: number; z: number; awake: boolean }
/** Real dynamic lights: awake occupants only (sleeping households are dark), nearest to the camera first, id breaks ties. */
export function pickWindowLights(cands: WindowCand[], cam: { x: number; z: number }, budget = LIGHT_BUDGET): number[] {
  return cands
    .filter(c => c.awake)
    .map(c => ({ id: c.id, d: Math.hypot(c.x - cam.x, c.z - cam.z) }))
    .sort((a, b) => a.d - b.d || a.id - b.id)
    .slice(0, budget)
    .map(c => c.id);
}

/** Glow is on while occupants are awake, off during sleep. Glow itself is emissive material, not a light. */
export const windowGlow = (awake: boolean): 0 | 1 => (awake ? 1 : 0);

export class SmokePool {
  private inUse: boolean[];
  constructor(size = SMOKE_POOL) { this.inUse = new Array(size).fill(false); }
  get capacity() { return this.inUse.length; }
  get active() { return this.inUse.filter(Boolean).length; }
  /** Index of a free puff, or -1 when the pool is full (the puff is refused). */
  acquire(): number { const i = this.inUse.indexOf(false); if (i < 0) return -1; this.inUse[i] = true; return i; }
  release(i: number): void { if (i >= 0 && i < this.inUse.length) this.inUse[i] = false; }
}

/** P18 wiring: the homes whose windows glow now. A home glows while one of its residents is in it (their current block's
 *  anchor is one of the home's own: `<home>.…`) and awake; asleep, out at work or on the way, it is dark. */
export function awakeHomes(occ: { home: string; anchor: string | null; asleep: boolean }[]): Set<string> {
  const lit = new Set<string>();
  for (const o of occ) if (!o.asleep && o.anchor && o.anchor.startsWith(`${o.home}.`)) lit.add(o.home);
  return lit;
}

export type ChimneyKind = 'home' | 'inn' | 'bakery' | 'smithy' | 'shop';
/** Is there a fire under this chimney? A home's burns while someone is at home and awake (as its windows glow). */
export function chimneyLit(kind: ChimneyKind, hour: number, awake: boolean): boolean {
  switch (kind) {
    case 'home': return awake;
    case 'inn': return hour >= 7 && hour < 24;
    case 'bakery': return hour >= 4 && hour < 14;
    case 'smithy': return hour >= 8 && hour < 19;
    case 'shop': return hour >= 8 && hour < 19;
  }
}
