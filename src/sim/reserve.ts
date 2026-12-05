// Stage B: furniture reservations (pure TS). One holder per spot; every claim carries an end time (the activity's
// planned end), so a holder that is stuck or interrupted can never keep a spot past its slot. Transient: nothing here
// is saved; after a load each resident claims its current spot again (guide D12).
export class Reservations {
  private held = new Map<string, { who: string; until: number }>();

  /** Claim `spot` for `who` until game minute `until`. True if `who` holds it afterwards (free, lapsed or already theirs). */
  claim(spot: string, who: string, now: number, until: number): boolean {
    const h = this.held.get(spot);
    if (h && h.who !== who && now < h.until) return false;
    this.held.set(spot, { who, until });
    return true;
  }
  /** Claim every key for `who` until `until`, or none of them: true if `who` holds them all afterwards (P11: both
   *  partners of a chat are taken together, so nobody is ever half in a conversation). */
  claimAll(keys: string[], who: string, now: number, until: number): boolean {
    for (const k of keys) { const h = this.held.get(k); if (h && h.who !== who && now < h.until) return false; }
    for (const k of keys) this.held.set(k, { who, until });
    return true;
  }
  /** Who holds `spot` at game minute `now`, if anyone. */
  holder(spot: string, now: number): string | null {
    const h = this.held.get(spot);
    return h && now < h.until ? h.who : null;
  }
  /** Give `spot` back; only its holder can. */
  release(spot: string, who: string) { if (this.held.get(spot)?.who === who) this.held.delete(spot); }
  /** Give back every spot `who` holds (a resident rebuilt after a load or a clock jump). */
  releaseAll(who: string) { for (const [k, h] of this.held) if (h.who === who) this.held.delete(k); }
}
