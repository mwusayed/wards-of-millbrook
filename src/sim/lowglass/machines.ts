// The Weight of Rain, H02 and H03: PU03 to PU12. One small reducer each. The same verb does the same thing whether a hand or the
// fork asks. A verb that cannot be done says what stops it and changes nothing; a solved machine stays solved and stays quiet.
export type Out<S, E extends string> = { st: S; event: E } | { st: S; no: string };
const ok = <S, E extends string>(st: S, event: E): Out<S, E> => ({ st, event });
const no = <S>(st: S, why: string) => ({ st, no: why });

// ───────────── PU03 · two good teeth ─────────────
/** The piston breathes: a pawl's catch is clear for 45 ticks of every 150. */
export const PISTON = { period: 150, open: 45, wheel: 30 } as const;
export const pistonOpen = (tick: number) => tick % PISTON.period < PISTON.open;
export type Pawl = 'west' | 'east';
const PAWL: Record<Pawl, 1 | 2> = { west: 1, east: 2 };
export const pawlSet = (m: number, p: Pawl) => !!(m & PAWL[p]);
/** Press the catch by hand (`window`: it is clear now), or wind the geared wheel to the end, which holds it clear for you. */
export function pawl(m: number, p: Pawl, how: 'catch' | 'wheel' | 'haul', window: boolean): Out<number, 'seated' | 'both' | 'clunk'> {
  if (m & PAWL[p]) return no(m, 'That pawl is seated. It stays where you put it.'); if (how !== 'wheel' && !window) return ok(m, 'clunk');
  const n = m | PAWL[p]; return ok(n, n === 3 ? 'both' : 'seated');
}

// ───────────── PU04 · thirsty race ─────────────
export const FILL = 60;
export interface Pu04 { gutter: 'left' | 'right'; from: number; /** the tick the supply opened, -1 shut */ plank: boolean }
export const pu04From = (m: number): Pu04 => ({ gutter: m ? 'right' : 'left', from: -1, plank: !!m });
export const full = (st: Pu04, tick: number) => st.plank || (st.gutter === 'right' && st.from >= 0 && tick - st.from >= FILL);
export function race(st: Pu04, verb: 'gutter' | 'supply' | 'plank' | 'drain', tick: number): Out<Pu04, 'left' | 'right' | 'fill' | 'spill' | 'drained' | 'across'> {
  if (st.plank) return no(st, 'The plank is out and pinned. The race runs dry beside it.');
  if (verb === 'gutter') { if (st.from >= 0) return no(st, 'Not with water in it. Drain it first.'); const g = st.gutter === 'left' ? 'right' : 'left'; return ok({ ...st, gutter: g }, g); }
  if (verb === 'supply') { if (st.from >= 0) return no(st, st.gutter === 'right' ? 'It is running already.' : 'It is running, into the wrong tray. Drain it first.'); return ok({ ...st, from: tick }, st.gutter === 'right' ? 'fill' : 'spill'); }
  if (verb === 'drain') return st.from < 0 ? no(st, 'There is nothing to drain.') : ok({ ...st, from: -1 }, 'drained');
  return full(st, tick) ? ok({ ...st, plank: true }, 'across') : no(st, st.from >= 0 && st.gutter === 'right' ? 'The float is still rising.' : 'The teeth do not meet. The float on the right has to rise first.');
}

// ───────────── PU05 · the horizon ─────────────
export interface Pu05 { west: boolean; east: boolean; vane: number; marked: boolean; chalk: boolean }
export const pu05From = (m: number): Pu05 => ({ west: !!m, east: !!m, vane: m ? 4 : 0, marked: !!m, chalk: false });
export const WEST_MARK = 2, EAST_MARK = 6, LEVEL = (WEST_MARK + EAST_MARK) / 2;
export function horizon(st: Pu05, verb: 'west' | 'east' | 'turn' | 'mark' | 'wipe'): Out<Pu05, 'seat' | 'notch' | 'level' | 'wrong' | 'wiped'> {
  if (st.marked) return no(st, 'The true level is marked: division 4, half way between the heels.');
  if (verb === 'west' || verb === 'east') return st[verb] ? no(st, 'That rubbing is seated.') : ok({ ...st, [verb]: true }, 'seat');
  if (verb === 'turn') return st.chalk ? no(st, 'There is chalk on the bar. Wipe it before you turn the vane.') : ok({ ...st, vane: (st.vane + 1) % 9 }, 'notch');
  if (verb === 'wipe') return st.chalk ? ok({ ...st, chalk: false }, 'wiped') : no(st, 'There is nothing to wipe.');
  if (!st.west || !st.east) return no(st, 'A level needs both ends. Seat the two rubbings first.');
  return st.vane === LEVEL ? ok({ ...st, marked: true, chalk: false }, 'level') : ok({ ...st, chalk: true }, 'wrong');
}

// ───────────── PU06 · an unpaid turn ─────────────
export interface Pu06 { tooth: number; pin: boolean; notch: boolean }
export const pu06From = (m: number): Pu06 => ({ tooth: m ? 7 : 1, pin: !!m, notch: !!m });
export function wages(st: Pu06, verb: 'turn' | 'pin' | 'stop'): Out<Pu06, 'tooth' | 'slip' | 'held' | 'notch'> {
  if (st.notch) return no(st, 'The stop is in its first notch, and a guard keeps it there. It will not come free yet.');
  if (verb === 'turn') return st.pin ? no(st, 'The pin is in. Leave it.') : ok({ ...st, tooth: st.tooth % 7 + 1 }, 'tooth');
  if (verb === 'pin') { if (st.pin) return no(st, 'You have the pin.'); return st.tooth === 7 ? ok({ ...st, pin: true }, 'held') : ok({ ...st, tooth: st.tooth === 1 ? 7 : st.tooth - 1 }, 'slip'); }
  return st.pin ? ok({ ...st, notch: true }, 'notch') : no(st, 'The stop is bound. Something has to hold the wheel still first.');
}

// ───────────── PU07 · spare rope ─────────────
export type Home = 'bell' | 'cobb' | 'reed'; export type Dock = 'west' | 'middle' | 'east';
export const HOMES: Record<Home, { name: string; sign: string; dock: Dock; bit: 2 | 4 | 8 }> = { bell: { name: 'Bell', sign: 'a bell', dock: 'west', bit: 2 }, cobb: { name: 'Cobb', sign: 'a shoe', dock: 'middle', bit: 4 }, reed: { name: 'Reed', sign: 'reeds', dock: 'east', bit: 8 } };
export const HOIST = 30;
export const docked = (m: number) => (Object.keys(HOMES) as Home[]).filter(h => m & HOMES[h].bit).length;
export function pinJack(m: number): Out<number, 'pinned'> { return m & 1 ? no(m, 'The jack is loaded. The fourth rope is holding the stair up: leave it.') : ok(1, 'pinned'); }
/** Whether a home may go to a dock now. The hoist takes 30 ticks; `land` counts it. */
export function hoist(m: number, h: Home, d: Dock): Out<number, 'lift'> {
  const q = HOMES[h]; if (!(m & 1)) return no(m, 'Not yet. Pin the fourth rope to the stair before anything is lifted.'); if (m & q.bit) return no(m, `${q.name} is home.`);
  if (q.dock !== d) return no(m, `This dock is not ${q.name}'s. The sign over it does not match.`); if (h === 'reed' && (m & 6) !== 6) return no(m, 'Reed hangs from the rope the other two pull against. Reed goes last.'); return ok(m, 'lift');
}
export const land = (m: number, h: Home) => m | HOMES[h].bit;

// ───────────── PU08 · two lungs ─────────────
export interface Pu08 { cold: number; warm: number; /** bit 1 cold clamped, bit 2 warm */ held: number }
export const pu08From = (m: number): Pu08 => ({ cold: m & 1 ? 2 : 4, warm: m & 2 ? 2 : 0, held: m });
export function lungs(st: Pu08, bed: 'cold' | 'warm', verb: 'stroke' | 'back' | 'clamp'): Out<Pu08, 'stroke' | 'back' | 'clamped' | 'both' | 'slips'> {
  const bit = bed === 'cold' ? 1 : 2, v = st[bed]; if (st.held & bit) return no(st, 'The clamp is on, and the needle stands on 2.');
  if (verb === 'clamp') { if (v !== 2) return ok(st, 'slips'); const held = st.held | bit; return ok({ ...st, held }, held === 3 ? 'both' : 'clamped'); }
  const step = (bed === 'cold') === (verb === 'stroke') ? -1 : 1, n = v + step; if (n < 0 || n > 4) return no(st, n < 0 ? 'The needle is on its bottom pin.' : 'The needle is on its top pin.'); return ok({ ...st, [bed]: n }, verb);
}

// ───────────── PU10 · a patch of shade ─────────────
export interface Pu10 { shut: number; /** the sum of the closed shutters: 1, 2 and 4 */ done: boolean }
export const SHADE = 5;
export function nursery(st: Pu10, verb: 1 | 2 | 4 | 'tray', light: boolean): Out<Pu10, 'shut' | 'open' | 'wrong' | 'shade'> {
  if (st.done) return no(st, 'Five shaded cells, and one shoot in the middle of them.'); if (verb !== 'tray') { const n = st.shut ^ verb; return ok({ ...st, shut: n }, n & verb ? 'shut' : 'open'); }
  if (!light) return no(st, 'It is dark. You cannot tell shade from night. Light the hand lamp.'); return st.shut === SHADE ? ok({ ...st, done: true }, 'shade') : ok(st, 'wrong');
}

// ───────────── PU11 · flags for a quiet room ─────────────
export type Slant = '/' | '\\';
export interface Pu11 { first: Slant; second: Slant; done: boolean }
/** Follow the painted ray by tiles: north from the south slit to the first mirror, east through the slot to the second, then
 *  north to the rear bench. Returns the corners it passes and whether it reaches the bench. */
export function ray(st: Pick<Pu11, 'first' | 'second'>): { path: [number, number][]; lands: boolean } {
  let x = 0, y = 0, dx = 0, dy = 1; const path: [number, number][] = [[0, 0]]; const turn = (m: Slant) => { [dx, dy] = m === '/' ? [dy, dx] : [-dy, -dx]; };
  for (let n = 0; n < 24; n++) { x += dx; y += dy; if (x === 0 && y === 3) { path.push([x, y]); turn(st.first); continue; } if (x === 4 && y === 3) { path.push([x, y]); turn(st.second); continue; } if (x === 4 && y === 7) { path.push([x, y]); return { path, lands: true }; } if (x < -2 || x > 6 || y < 0 || y > 8) { path.push([x, y]); break; } }
  return { path, lands: false };
}
export function mirrors(st: Pu11, verb: 'first' | 'second' | 'test', light: boolean): Out<Pu11, 'turned' | 'dark' | 'miss' | 'flag'> {
  if (st.done) return no(st, 'The rear flag is up on its own catch. It will answer the wind now.'); if (verb !== 'test') return ok({ ...st, [verb]: st[verb] === '/' ? '\\' : '/' }, 'turned');
  if (!light) return ok(st, 'dark'); return ray(st).lands ? ok({ ...st, done: true }, 'flag') : ok(st, 'miss');
}

// ───────────── PU12 · a gentle wrist ─────────────
/** The practice hammer: cocked, it taps 20 ticks later; its broad catch band is the plate's first six ticks, and the rope's band is
 *  the whole of the swing and the return. After 45 ticks it is back at rest. */
export const HAMMER = { tap: 20, rest: 45 } as const;
export interface Pu12 { from: number; done: boolean }
export function wrist(st: Pu12, verb: 'cock' | 'rope' | 'plate', tick: number, plate: 'perfect' | 'late' | null = null): Out<Pu12, 'cocked' | 'caught' | 'early' | 'late'> {
  const age = st.from < 0 ? -1 : tick - st.from; if (verb === 'cock') return age >= 0 && age < HAMMER.rest ? no(st, 'It is on its way. Stand clear or catch it.') : ok({ ...st, from: tick }, 'cocked');
  if (age < 0 || age >= HAMMER.rest) return no(st, 'The hammer hangs at rest. Cock it with the lever.'); if (verb === 'rope') return ok({ from: -1, done: true }, 'caught');
  return plate === 'perfect' ? ok({ from: -1, done: true }, 'caught') : ok(st, plate === 'late' ? 'late' : 'early');
}
