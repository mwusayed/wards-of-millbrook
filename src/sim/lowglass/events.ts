// The Weight of Rain, B02: what happened, once. Every effect of a command carries a token made of the room visit, the actor, the
// command and the effect; a token already seen is refused, so a repeated contact, a second click or a replayed frame cannot hit,
// pay or latch twice. Bounded and transient: never saved. Lasting results have their own keys in progress.ts.
export type EventKind = 'impulse' | 'hit' | 'latch' | 'dock' | 'evidence' | 'commit' | 'route' | 'cue';
export interface LgEvent { token: string; tick: number; target: string; kind: EventKind; value: number }
export const token = (gen: number, actor: string, seq: number, effect: string, target: string) => `${gen}/${actor}/${seq}/${effect}/${target}`;

export class EventLog {
  private seen = new Map<string, number>();     // token -> the tick it may be forgotten
  private out: LgEvent[] = [];
  constructor(readonly cap = 64) {}
  /** Record an event. False (and nothing recorded) when its token is known or the log is full. */
  emit(e: LgEvent, keepTicks = 90): boolean {
    if (this.seen.has(e.token) || this.seen.size >= this.cap) return false;
    this.seen.set(e.token, e.tick + keepTicks); this.out.push(e); return true;
  }
  has(t: string) { return this.seen.has(t); }
  /** The events since the last call, in the order they happened (ties by token, so a replay reads the same). */
  drain(): LgEvent[] { return this.out.splice(0).sort((a, b) => a.tick - b.tick || (a.token < b.token ? -1 : 1)); }
  sweep(tick: number) { for (const [k, t] of this.seen) if (t <= tick) this.seen.delete(k); }
  get size() { return this.seen.size; }
  clear() { this.seen.clear(); this.out.length = 0; }
}
