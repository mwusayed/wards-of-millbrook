// The Weight of Rain, H01: the machines you can read. One reducer for each, fed by the same verbs whether a hand, the fork or Auto
// Play asks. A verb that cannot be done says what stops it; one that changes something returns the new state and a single event.
// Nothing here pays or finishes a job: it only says what happened.
export type Pu01 = { prefix: 0 | 1 | 2; done: boolean };
/** The delivery knock: small, large, middle, by the teeth under each bar: 1, 3, 2. */
export const KNOCK = [1, 3, 2] as const;
export type Pu01Event = 'pin' | 'again' | 'drop' | 'open' | 'quiet';
/** Tap a bar. The next right one lifts a pin; a wrong one drops them all, and a wrong small one is also a fresh start. */
export function knock(st: Pu01, bar: 1 | 2 | 3): { st: Pu01; event: Pu01Event } {
  if (st.done) return { st, event: 'quiet' }; const want = KNOCK[st.prefix];
  if (bar === want) { const n = st.prefix + 1; return n === 3 ? { st: { prefix: 0, done: true }, event: 'open' } : { st: { prefix: n as 1 | 2, done: false }, event: 'pin' }; }
  return bar === KNOCK[0] ? { st: { prefix: 1, done: false }, event: st.prefix ? 'again' : 'pin' } : { st: { prefix: 0, done: false }, event: 'drop' };
}

export type Shoe = 1 | 3 | 4;
/** The last parcel. `at`: 0 hanging, 2 on the pallet, 3 on the dry bench (the same numbers the save keeps; 1 there is the right
 *  shoe on). `moving`: what it is on its way to, and the tick it gets there. */
export interface Pu02 { shoe: 0 | Shoe; at: 0 | 2 | 3; moving: null | { to: 2 | 3; tick: number } }
export const BOX = 5, CARRIER = 2, LOWER_TICKS = 40, DOCK_TICKS = 46;
export const reads = (st: Pick<Pu02, 'shoe'>) => CARRIER + st.shoe;
export type Pu02Verb = { do: 'shoe'; n: Shoe } | { do: 'lower' } | { do: 'return' };
export type Pu02Event = 'on' | 'off' | 'tip' | 'lowering' | 'docking' | 'down' | 'docked' | 'held';
export type Pu02No = 'moving' | 'under' | 'empty' | 'hanging' | 'down' | 'docked';
export type Pu02Out = { st: Pu02; event: Pu02Event } | { st: Pu02; no: Pu02No };
/** `under`: somebody stands on the pallet. */
export function cradle(st: Pu02, v: Pu02Verb, tick: number, under: boolean): Pu02Out {
  if (st.at === 3) return { st, no: 'docked' }; if (st.moving) return { st, no: 'moving' };
  if (v.do === 'shoe') { if (st.at === 2) return { st, no: 'down' }; return st.shoe === v.n ? { st: { ...st, shoe: 0 }, event: 'off' } : { st: { ...st, shoe: v.n }, event: 'on' }; }
  if (v.do === 'lower') { if (st.at === 2) return { st, no: 'down' }; if (!st.shoe) return { st, no: 'empty' }; if (reads(st) !== BOX) return { st, event: 'tip' }; if (under) return { st, no: 'under' }; return { st: { ...st, moving: { to: 2, tick: tick + LOWER_TICKS } }, event: 'lowering' }; }
  return st.at === 2 ? { st: { ...st, moving: { to: 3, tick: tick + DOCK_TICKS } }, event: 'docking' } : { st, no: 'hanging' };
}
/** The load moves on its own once started. If someone steps onto the pallet while it comes down, it runs back up. */
export function carry(st: Pu02, tick: number, under: boolean): { st: Pu02; event: Pu02Event | null } {
  if (!st.moving) return { st, event: null }; if (st.moving.to === 2 && under) return { st: { ...st, moving: null }, event: 'held' };
  if (tick < st.moving.tick) return { st, event: null }; return { st: { ...st, at: st.moving.to, moving: null }, event: st.moving.to === 2 ? 'down' : 'docked' };
}
/** What the save keeps, and back. A load caught on its way is kept as where it started. */
export const pu02Mask = (st: Pu02): 0 | 1 | 2 | 3 => st.at === 3 ? 3 : st.at === 2 ? 2 : st.shoe === 3 ? 1 : 0;
export const pu02From = (m: number): Pu02 => ({ shoe: m >= 1 ? 3 : 0, at: m >= 3 ? 3 : m === 2 ? 2 : 0, moving: null });

/** Three hints for each machine, freely given: the clue again, which part to look at, how to do it by hand. */
export const HINTS: Record<string, readonly [string, string, string]> = {
  PU01: ['The cup knocks once, then three times, then twice. So do the slates over the fork shelf, and the bars on the slip pinned up at home.', 'Look under each bar. The slates there have one, two and three teeth.', 'By hand: tap the small bar, then the large, then the middle one. If the pins drop, start again with the small bar.'],
  PU02: ['The box is marked 5. The empty carrier reads 2. The brake only lets go of a load it can balance.', 'Look at the rack on the left: three brass shoes, marked 1, 3 and 4. The number over the carrier changes with what hangs on it.', 'By hand: put the 3 shoe on the carrier, so it reads 5. Pull the lever with the arrow pointing down. When the box is on its pallet, pull the lever with the arrow pointing along.'],
};
