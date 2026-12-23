// The Weight of Rain, B02: who may act, and in what order. One controller for the chapter: it numbers every command, remembers
// which visit it belongs to, and names the one owner of the player's body (a hauling line, a cast, a door). Pure and tick-driven.
export type Verb = 'use' | 'cast' | 'travel' | 'attack' | 'confirm';
export interface Action { at: number; generation: number; actor: string; seq: number; verb: Verb; target: string; option?: number }
export type Owner = 'door' | 'travel' | 'cast';
/** Death and doors first, then movement, then attacks, then mechanisms, then decisions. */
const ORDER: Record<Verb, number> = { travel: 1, cast: 2, attack: 2, use: 3, confirm: 4 };

export class Controller {
  /** Goes up by one at every change of place. A command, a timer or an effect from an earlier number is stale. */
  generation = 0;
  owner: Owner | null = null;
  private seq = new Map<string, number>();
  private q: Action[] = [];
  /** A change of place (or a load, or a fall): everything waiting is dropped and the body is free. */
  begin(): number { this.generation++; this.clear(); return this.generation; }
  /** A menu, lost focus or letting go: drop what waits, keep the visit. */
  clear() { this.q.length = 0; this.owner = null; }
  /** Take the body. False when something else has it. */
  claim(o: Owner): boolean { if (this.owner && this.owner !== o) return false; this.owner = o; return true; }
  release(o: Owner) { if (this.owner === o) this.owner = null; }
  request(at: number, actor: string, verb: Verb, target: string, option?: number): Action {
    const n = (this.seq.get(actor) ?? 0) + 1; this.seq.set(actor, n);
    const a: Action = { at, generation: this.generation, actor, seq: n, verb, target, ...(option === undefined ? {} : { option }) };
    this.q.push(a); return a;
  }
  /** The commands due by `tick`, in one fixed order. `live` says whether the actor is alive and allowed and the target exists;
   *  a command that fails it, or that belongs to an earlier visit, is dropped, never kept for later. */
  take(tick: number, live: (a: Action) => boolean): Action[] {
    const due = this.q.filter(a => a.at <= tick); this.q = this.q.filter(a => a.at > tick);
    return due.filter(a => a.generation === this.generation && live(a))
      .sort((a, b) => a.at - b.at || ORDER[a.verb] - ORDER[b.verb] || (a.actor < b.actor ? -1 : a.actor > b.actor ? 1 : 0) || a.seq - b.seq);
  }
  get waiting() { return this.q.length; }
}
