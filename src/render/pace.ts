// Quality for whatever is holding the game (0.11.0): named presets, a first guess for a new phone, and a resolution that follows the
// frame rate. Only how sharp and how far the picture is changes; never what stands in the world, what is marked, or the rules.
import type { Settings } from './settings';
type Quality = Pick<Settings, 'dprCap' | 'resScale' | 'shadows' | 'effects' | 'viewDist' | 'fpsCap' | 'dynRes'>;
export type PresetId = 'saver' | 'phone-low' | 'phone-mid' | 'phone-high' | 'laptop' | 'pc';
export const PRESETS: Record<PresetId, { name: string; set: Quality }> = {
  saver: { name: 'Battery saver · 20 fps', set: { dprCap: 1, resScale: 0.8, shadows: 'off', effects: 'low', viewDist: 120, fpsCap: 20, dynRes: false } },
  'phone-low': { name: 'Phone, light · 30 fps', set: { dprCap: 1, resScale: 1, shadows: 'off', effects: 'low', viewDist: 120, fpsCap: 30, dynRes: true } },
  'phone-mid': { name: 'Phone · 30 fps', set: { dprCap: 1.5, resScale: 1, shadows: 'near', effects: 'low', viewDist: 200, fpsCap: 30, dynRes: true } },
  'phone-high': { name: 'Phone, fast · 60 fps', set: { dprCap: 2, resScale: 1, shadows: 'near', effects: 'high', viewDist: 260, fpsCap: 60, dynRes: true } },
  laptop: { name: 'Laptop · 60 fps', set: { dprCap: 1.5, resScale: 1, shadows: 'low', effects: 'high', viewDist: 260, fpsCap: 60, dynRes: true } },
  pc: { name: 'Graphics card · no limit', set: { dprCap: 2, resScale: 1, shadows: 'high', effects: 'high', viewDist: 400, fpsCap: 0, dynRes: false } },
};
export const presetOf = (s: Settings): PresetId | null => (Object.keys(PRESETS) as PresetId[]).find(k => Object.entries(PRESETS[k].set).every(([n, v]) => (s as any)[n] === v)) ?? null;
/** For a device seen for the first time. A desk keeps the ordinary settings. */
export const firstGuess = (d: { touch: boolean; memory?: number; cores?: number }): PresetId | null => !d.touch ? null : (d.memory !== undefined && d.memory < 4) || (d.cores !== undefined && d.cores < 4) ? 'phone-low' : 'phone-mid';
export const lower = (p: PresetId): PresetId | null => ({ pc: 'laptop', laptop: 'phone-high', 'phone-high': 'phone-mid', 'phone-mid': 'phone-low' } as Partial<Record<PresetId, PresetId>>)[p] ?? null;

/** Dynamic resolution. Fed the length of each shown frame; `scale` is what to multiply the resolution by. It falls by a step when a
 *  second and more has been slow, and rises again by a trial: if the trial fails, that height is left alone for two minutes. */
export class Pace {
  scale = 1; tooSlow = false; private sum = 0; private n = 0; private since = 0; private slow = 0; private roof = 1; private roofT = 0; private tried = 0;
  constructor(readonly floor = 0.6) { }
  reset() { this.scale = 1; this.tooSlow = false; this.sum = this.n = this.since = this.slow = this.roofT = this.tried = 0; this.roof = 1; }
  /** True when the scale has changed. */
  frame(ms: number, target: number): boolean {
    if (!(ms > 0) || ms > 250) { this.sum = this.n = 0; return false; }   // a stall says nothing about the picture
    this.sum += ms; this.n++; this.since += ms; if (this.roof < 1 && (this.roofT += ms) > 120000) { this.roof = 1; this.roofT = 0; } if (this.sum < 1200 || this.n < 8) return false;
    const mean = this.sum / this.n; this.sum = this.n = 0;
    if (mean > target * 1.18) {
      if (this.tried && this.since < 5000) { this.roof = Math.min(this.roof, this.tried - 0.01); this.roofT = 0; } this.tried = 0;
      if (this.scale > this.floor) { this.scale = Math.max(this.floor, +(this.scale - (mean > target * 1.6 ? 0.2 : 0.1)).toFixed(2)); this.since = 0; return true; }
      this.slow += 1200; if (this.slow > 12000 && mean > target * 1.4) this.tooSlow = true; return false;
    }
    this.slow = 0; const up = Math.min(1, +(this.scale + 0.1).toFixed(2));
    if (this.scale < 1 && this.since > 6000 && mean < target * 1.06 && up <= this.roof) { this.scale = up; this.tried = up; this.since = 0; return true; }
    return false;
  }
}
