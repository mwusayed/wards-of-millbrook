// Help calls (P15). Pure: no three, PlayCanvas, DOM or bot bridge. An alerting enemy makes a call; listeners within
// CALL_RANGE_M of the caller in the same region hear it. A call lives CALL_TTL_S; one encounter makes at most
// CALL_MAX_PER_ENCOUNTER calls; a call is re-broadcast at most CALL_MAX_HOPS times; each listener hears each call once.
// The call carries the caller's known target position only. It never carries the player's hidden state.
import * as B from './balance';

export interface Call {
  encounterId: string; seq: number; callerId: number; region: string;
  x: number; z: number; t: number; hop: number;
  target: { x: number; z: number };
}
export interface CallInput { encounterId: string; callerId: number; region: string; x: number; z: number; t: number; target: { x: number; z: number } }
export interface Listener { id: number; x: number; z: number; region: string }

export class CallBus {
  private calls: (Call & { heardBy: Set<number> })[] = [];
  private perEncounter = new Map<string, number>();
  private nextSeq = 1;
  get size() { return this.calls.length; }

  /** A new call from an alert. Returns null when the encounter has used its CALL_MAX_PER_ENCOUNTER calls. */
  emit(c: CallInput): Call | null {
    const n = this.perEncounter.get(c.encounterId) ?? 0;
    if (n >= B.CALL_MAX_PER_ENCOUNTER) return null;
    this.perEncounter.set(c.encounterId, n + 1);
    const call = { ...c, seq: this.nextSeq++, hop: 0, heardBy: new Set<number>() };
    this.calls.push(call);
    return call;
  }

  /** A listener that heard a call re-broadcasts it one hop further. Refused past CALL_MAX_HOPS. The relay keeps the
   *  original seq, so listeners that already heard the call hear it only once. */
  relay(encounterId: string, seq: number, hop: number, at: { x: number; z: number; region: string }, now: number): Call | null {
    if (hop > B.CALL_MAX_HOPS) return null;
    const src = this.calls.find(c => c.encounterId === encounterId && c.seq === seq);
    if (!src) return null;
    const r = { ...src, x: at.x, z: at.z, region: at.region, t: now, hop, heardBy: new Set<number>() };
    this.calls.push(r);
    return r;
  }

  expire(now: number): void { this.calls = this.calls.filter(c => now - c.t <= B.CALL_TTL_S); }

  /** For each listener, the latest new call it hears this pass. */
  hear(listeners: Listener[], now: number): Map<number, Call> {
    const out = new Map<number, Call>();
    for (const c of this.calls) {
      if (now - c.t > B.CALL_TTL_S) continue;
      for (const l of listeners) {
        if (l.region !== c.region || c.heardBy.has(l.id)) continue;
        if (Math.hypot(l.x - c.x, l.z - c.z) > B.CALL_RANGE_M) continue;
        c.heardBy.add(l.id);
        const prev = out.get(l.id);
        if (!prev || c.t > prev.t || (c.t === prev.t && c.seq > prev.seq)) out.set(l.id, c);
      }
    }
    return out;
  }
}
