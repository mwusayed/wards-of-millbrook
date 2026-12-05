// Sound events, hearing and search points for enemies (P14). Pure: no three, PlayCanvas, DOM or bot bridge.
// A sound is an event with a stable id, an emitter, a kind, a place, a simulation time and a radius; it expires after
// SOUND_TTL_S. Hearing is a radius test, with one explicit wall rule and nothing more: when the straight line from the
// sound to the listener crosses a wall taller than SOUND_WALL_H, the radius is SOUND_WALL_FACTOR of itself. There is no
// other occlusion, no echo and no path-length sound. Listeners are found through a spatial hash, so a pass costs
// listeners + the listeners in the cells each sound reaches, never every listener against every sound.
import * as B from './balance';
import { mulberry32, hashString } from './rng';

export type SoundKind = 'gunshot' | 'run' | 'walk';
export interface SoundEvent { id: number; kind: SoundKind; emitter: string; x: number; z: number; t: number; radius: number }
interface Live extends SoundEvent { heardBy: Set<number> }

export const heardRadius = (e: SoundEvent, wallBetween: boolean) => (wallBetween ? e.radius * B.SOUND_WALL_FACTOR : e.radius);

export class SoundBus {
  private events: Live[] = [];
  private nextId = 1;
  /** Listener-event pairs looked at by the last hear() pass (tests use it to prove no all-pairs search). */
  checks = 0;
  get size() { return this.events.length; }
  emit(kind: SoundKind, emitter: string, x: number, z: number, t: number): SoundEvent {
    const e: Live = { id: this.nextId++, kind, emitter, x, z, t, radius: B.SOUND_RADIUS[kind], heardBy: new Set() };
    this.events.push(e);
    if (this.events.length > B.SOUND_MAX_EVENTS) this.events.splice(0, this.events.length - B.SOUND_MAX_EVENTS);
    return e;
  }
  expire(now: number): void { this.events = this.events.filter(e => now - e.t <= B.SOUND_TTL_S); }
  /** For each listener, the latest new event it hears (ties: the higher id). Each listener hears each event once. */
  hear(listeners: { id: number; x: number; z: number }[], now: number, blocked: (ax: number, az: number, bx: number, bz: number) => boolean): Map<number, SoundEvent> {
    this.checks = 0;
    const out = new Map<number, SoundEvent>(), live = this.events.filter(e => now - e.t <= B.SOUND_TTL_S);
    if (!live.length || !listeners.length) return out;
    const C = B.SOUND_CELL_M, cells = new Map<string, number[]>();
    listeners.forEach((l, i) => { const k = `${Math.floor(l.x / C)},${Math.floor(l.z / C)}`; let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(i); });
    for (const e of live) {
      const i0 = Math.floor((e.x - e.radius) / C), i1 = Math.floor((e.x + e.radius) / C), j0 = Math.floor((e.z - e.radius) / C), j1 = Math.floor((e.z + e.radius) / C);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const li of cells.get(`${i},${j}`) ?? []) {
        const l = listeners[li]; this.checks++;
        if (e.heardBy.has(l.id)) continue;
        const d = Math.hypot(l.x - e.x, l.z - e.z);
        if (d > e.radius) continue;
        if (d > e.radius * B.SOUND_WALL_FACTOR && blocked(e.x, e.z, l.x, l.z)) continue;
        e.heardBy.add(l.id);
        const b = out.get(l.id);
        if (!b || e.t > b.t || (e.t === b.t && e.id > b.id)) out.set(l.id, e);
      }
    }
    return out;
  }
}

/** The k-th point an enemy looks at when it searches round `centre`: deterministic from the enemy's id and the tick the
 *  search began, so a search never draws from the combat stream (gameplayRng) or Math.random. */
export function searchPoint(enemyId: number, startTick: number, k: number, centre: [number, number]): [number, number] {
  const r = mulberry32(hashString(`search:${enemyId}:${startTick}:${k}`));
  const a = r() * Math.PI * 2, d = B.SEARCH_RADIUS_M * (0.4 + 0.6 * r());
  return [centre[0] + Math.cos(a) * d, centre[1] + Math.sin(a) * d];
}
