// Stage B residents: daily routine templates (P09 pilot: Bram only).
// Times are game minutes after midnight. Wake, meal and bed times are targets: the day planner (routine.ts) moves each
// by at most B.LIFE_JITTER. Work windows never move: they are the protected quest-service windows found in the P08 audit
// (playcanvas/audit/P08_AUDIT.md): Bram stands at the market stall 06:00-20:00 in the source schedule (npcs.ts).
// Anchor ids name places that the presentation side (render/life.ts) resolves to positions; this module stays pure data.
export interface LifeSlot { at: number; where: string }
export interface ResidentRoutine {
  id: string;
  household: string;
  wake: number;
  bed: number;
  /** Breakfast, the midday meal and supper. */
  meals: [LifeSlot, LifeSlot, LifeSlot];
  /** A drink taken at the work place during the work window. */
  workDrink: LifeSlot;
  work: { from: number; to: number; anchor: string };
  /** Game minutes to walk between the house door and the work anchor (measured path 20.9 m at 1.6 m per game minute = 13.1). */
  commute: number;
  /** Work at home that fills the morning before leaving. */
  homework: string;
  anchors: { bed: string; seat: string; privy: string; wash: string; door: string };
  /** The optional life moment: outdoors on dry days, indoors when it rains or the town shelters. */
  moments: { dry: string; wet: string };
}

export const BRAM: ResidentRoutine = {
  id: 'bram', household: 'hh_bakery',
  wake: 270, bed: 1290,
  meals: [{ at: 300, where: 'hh_bakery.seat.bram' }, { at: 720, where: 'market.stall.bram' }, { at: 1220, where: 'hh_bakery.seat.bram' }],
  workDrink: { at: 900, where: 'market.stall.bram' },
  work: { from: 360, to: 1200, anchor: 'market.stall.bram' },
  commute: 14,
  homework: 'hh_bakery.work.dough',
  anchors: { bed: 'hh_bakery.bed.bram', seat: 'hh_bakery.seat.bram', privy: 'hh_bakery.privy', wash: 'hh_bakery.wash', door: 'hh_bakery.door' },
  moments: { dry: 'hh_bakery.moment.doorstep', wet: 'hh_bakery.seat.bram' },
};

export const ROUTINES: Record<string, ResidentRoutine> = { bram: BRAM };
