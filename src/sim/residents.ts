// Stage B residents: daily routine templates (P09 pilot Bram; P10 every approved Millbrook resident).
// Times are game minutes after midnight of the day the resident wakes; a time past 1440 is after the next midnight.
// Wake, meal and bed times are targets: the day planner (routine.ts) moves each by at most B.LIFE_JITTER. Work windows
// never move: they are the protected quest-service windows from the P08 audit (playcanvas/audit/p08/data-plan.json).
// Anchor ids name places that the presentation side (render/life.ts) resolves to positions; this module stays pure data.
// A work anchor `stop:N` is the resident's own source schedule stop N (render/npcs.ts), so their working places are the
// source's exactly. Walking minutes are at 1.6 m per game minute over the routes measured in tests/homes.test.ts.
//
// Wake and bed leave room for the 30-minute jitter: waking up to 30 minutes late still allows privy, wash, breakfast and
// the walk before the first window, and going to bed up to 30 minutes early still allows the walk home, privy, supper,
// a drink and a short moment. That is why some wake times are earlier than the P08 proposals (see the P10 report).
export interface LifeSlot { at: number; where: string }
export type ProtectClass = 'spot' | 'place' | 'available';
export interface WorkWindow {
  from: number; to: number; anchor: string; cls: ProtectClass;
  /** Game minutes to walk here: from the house door for the first window, from the previous window's anchor otherwise. */
  walk: number;
}
export interface ResidentRoutine {
  id: string;
  household: string;
  wake: number;
  bed: number;
  /** Breakfast (always at home), the midday meal and supper. A meal whose time falls in a work window is taken there. */
  meals: [LifeSlot, LifeSlot, LifeSlot];
  /** Drinks taken in place during the work windows. */
  drinks: LifeSlot[];
  /** Consecutive work windows. The last may run past midnight (a night shift). */
  work: WorkWindow[];
  /** Game minutes from the last window's anchor to the house door. */
  walkHome: number;
  /** Work at home that fills the morning before leaving; without one the resident sits at the table. */
  homework?: string;
  anchors: { bed: string; seat: string; privy: string; wash: string; door: string };
  /** The optional life moment: outdoors on dry days, indoors when it rains or the town shelters. `extra` lists other
   *  dry-day moments that suit the resident (a bench nap); the day's choice among `dry` and these is seeded (P11). */
  moments: { dry: string; wet: string; extra?: string[] };
  /** Quest stages that pin the resident to the exact source schedule while active (P08 pins). */
  pins: [quest: string, stage: number][];
  /** A night trade: on duty at 02:00 instead of in bed. */
  nightRole?: string;
  /** P21-P23: shares one privy and one basin with a housemate awake at much the same hours. The town plan (townPlans)
   *  puts their visits one after the other, never at once. */
  shared?: true;
  /** P23: walks slower than the usual 1.6 (pace = 1.6 / speed): the short home blocks that start with a few steps across
   *  the room (the evening drink, a short rest) are stretched by it, so the steps fit. Unset: the usual pace. */
  pace?: number;
  /** P21-P23: lives in one of the regions' larger houses (the source's own buildings, `kept`): the walk from the privy or
   *  basin to the table takes longer than Millbrook's cottages allow for (planDay's fill). */
  roomy?: true;
}

const hh = (h: number, m = 0) => h * 60 + m;
/** Home anchors follow one naming rule: `<household>.bed.<id>`, `.seat.<id>`, `.privy`, `.wash`, `.door`, `.moment.doorstep`. */
const home = (household: string, id: string) => ({
  anchors: { bed: `${household}.bed.${id}`, seat: `${household}.seat.${id}`, privy: `${household}.privy`, wash: `${household}.wash`, door: `${household}.door` },
  moments: { dry: `${household}.moment.doorstep`, wet: `${household}.seat.${id}` },
});

export const BRAM: ResidentRoutine = {
  id: 'bram', household: 'hh_bakery',
  wake: 270, bed: 1290,
  meals: [{ at: 300, where: 'hh_bakery.seat.bram' }, { at: 720, where: 'market.stall.bram' }, { at: 1220, where: 'hh_bakery.seat.bram' }],
  drinks: [{ at: 900, where: 'market.stall.bram' }],
  work: [{ from: 360, to: 1200, anchor: 'market.stall.bram', cls: 'spot', walk: 14 }],
  walkHome: 14,
  homework: 'hh_bakery.work.dough',
  anchors: { bed: 'hh_bakery.bed.bram', seat: 'hh_bakery.seat.bram', privy: 'hh_bakery.privy', wash: 'hh_bakery.wash', door: 'hh_bakery.door' },
  moments: { dry: 'hh_bakery.moment.doorstep', wet: 'hh_bakery.seat.bram' },
  pins: [],
};

/** Build a template: `meals` are [time, where] with 'home' meaning the resident's own seat. */
function resident(id: string, household: string, t: { wake: number; bed: number; meals: [number, string][]; drinks?: [number, string][]; work: WorkWindow[]; walkHome: number; homework?: string; pins?: [string, number][]; nightRole?: string; extra?: string[]; shared?: true; pace?: number }): ResidentRoutine {
  const h = home(household, id), where = (w: string) => (w === 'home' ? h.anchors.seat : w);
  return {
    id, household, wake: t.wake, bed: t.bed,
    meals: t.meals.map(([at, w]) => ({ at, where: where(w) })) as ResidentRoutine['meals'],
    drinks: (t.drinks ?? []).map(([at, w]) => ({ at, where: where(w) })),
    work: t.work, walkHome: t.walkHome, ...(t.homework ? { homework: t.homework } : {}),
    ...h, ...(t.extra ? { moments: { ...h.moments, extra: t.extra } } : {}), pins: t.pins ?? [], ...(t.nightRole ? { nightRole: t.nightRole } : {}),
    ...(t.shared ? { shared: true as const } : {}),
    ...(t.pace ? { pace: t.pace } : {}),
  };
}
const W = (from: number, to: number, anchor: string, cls: ProtectClass, walk: number): WorkWindow => ({ from, to, anchor, cls, walk });
/** P21-P23: a resident of one of the regions' houses (east-homes.ts, region-homes.ts). */
const regional = (...a: Parameters<typeof resident>): ResidentRoutine => ({ ...resident(...a), roomy: true });

export const SERA = resident('sera', 'hh_store', {
  wake: hh(4, 30), bed: hh(22, 30), meals: [[hh(5, 15), 'home'], [hh(12), 'stop:1'], [hh(19, 30), 'home']], drinks: [[hh(15), 'stop:2']],
  work: [W(hh(6), hh(11), 'stop:0', 'available', 17), W(hh(11), hh(13), 'stop:1', 'available', 6), W(hh(13), hh(19), 'stop:2', 'available', 5)], walkHome: 17,
});
export const CAEL = resident('cael', 'hh_cael', {
  wake: hh(6), bed: hh(21), meals: [[hh(6, 30), 'home'], [hh(12, 30), 'stop:0'], [hh(19, 15), 'home']],
  work: [W(hh(8), hh(19), 'stop:0', 'available', 2)], walkHome: 2,
});
export const MAREN = resident('maren', 'hh_chapel_cell', {
  wake: hh(4, 45), bed: hh(23), meals: [[hh(5), 'home'], [hh(12, 30), 'stop:0'], [hh(19), 'stop:0']], drinks: [[hh(16), 'stop:0']],
  work: [W(hh(6), hh(22), 'stop:0', 'place', 3)], walkHome: 3,
});
export const DORRAN = resident('dorran', 'hh_smith_cottage', {
  wake: hh(4, 30), bed: hh(22), meals: [[hh(5, 5), 'home'], [hh(12, 30), 'stop:0'], [hh(18, 45), 'home']], drinks: [[hh(15), 'stop:0']],
  // the smithy's only door is on its west side, so the walk goes round it (23.4 m)
  work: [W(hh(6), hh(18), 'stop:0', 'spot', 16)], walkHome: 16, pins: [['sq1', 0]],
});
export const PETCH = resident('petch', 'hh_petch_cottage', {
  wake: hh(4, 35), bed: hh(21), meals: [[hh(5, 5), 'home'], [hh(12, 30), 'stop:0'], [hh(18, 30), 'home']],
  work: [W(hh(6), hh(18), 'stop:0', 'spot', 14)], walkHome: 14, pins: [['mq1', 0]],
  extra: ['public.bench.w'],   // P11: an old man's evening nap on the bench by the square, 7 m from his door
});
export const FENN = resident('fenn', 'hh_fenn_cottage', {
  wake: hh(7, 20), bed: hh(24, 30), meals: [[hh(7, 50), 'home'], [hh(13), 'stop:0'], [hh(20), 'stop:0']], drinks: [[hh(17), 'stop:0']],
  work: [W(hh(9), hh(23), 'stop:0', 'place', 28)], walkHome: 28, pins: [['lure', 1]],
});
export const YARA = resident('yara', 'hh_herb_cottage', {
  wake: hh(4, 45), bed: hh(21, 30), meals: [[hh(5, 15), 'home'], [hh(12, 30), 'stop:1'], [hh(18, 45), 'home']],
  work: [W(hh(6), hh(12), 'stop:0', 'available', 3), W(hh(12), hh(18), 'stop:1', 'available', 13)], walkHome: 14,
  extra: ['public.bench.e'],   // P11: sitting out on the same bench after a day on her feet, 14 m from her door
});
export const RENN = resident('renn', 'hh_watch_barracks', {
  wake: hh(4, 40), bed: hh(24), meals: [[hh(5, 10), 'home'], [hh(12), 'stop:1'], [hh(19), 'stop:2']], drinks: [[hh(16), 'stop:2']],
  work: [W(hh(6), hh(10), 'stop:0', 'spot', 5), W(hh(10), hh(14), 'stop:1', 'spot', 23), W(hh(14), hh(23), 'stop:2', 'spot', 23)], walkHome: 5,
  pins: [['mq4', 0], ['mq4', 1], ['mq4', 2], ['wq1', 0]],
});
export const VOLE = resident('vole', 'hh_watch_barracks', {
  wake: hh(16, 10), bed: hh(35), meals: [[hh(16, 40), 'home'], [hh(24, 30), 'stop:0'], [hh(31, 30), 'stop:0']], drinks: [[hh(28), 'stop:0']],
  work: [W(hh(17, 30), hh(34), 'stop:0', 'spot', 7)], walkHome: 7, nightRole: 'Watch night shift (D10 default)',
});

export const ROUTINES: Record<string, ResidentRoutine> = { bram: BRAM, sera: SERA, cael: CAEL, maren: MAREN, dorran: DORRAN, petch: PETCH, fenn: FENN, yara: YARA, renn: RENN, vole: VOLE };
/** Residents with an approved home (P08). Pip (O1), Garth (O3) and the upper-floor households (O2) keep their source schedules. */
export const APPROVED = Object.keys(ROUTINES);

/** Households whose doors (the outside approach points) are within 25 m of each other, with open ground on the line
 *  between them to meet on: the residents who may meet for a chat on a dry evening (P11). Measured from the home layouts
 *  in tests/homes.test.ts. Maren's cell and Yara's cottage are 11.8 m apart but the line between them runs through the
 *  chapel (her doorway opens into it) and along the front wall of Yara's cottage, so they are not paired. */
export const NEIGHBOURS: [string, string][] = [
  ['hh_bakery', 'hh_cael'], ['hh_bakery', 'hh_smith_cottage'], ['hh_bakery', 'hh_petch_cottage'], ['hh_bakery', 'hh_watch_barracks'],
  ['hh_cael', 'hh_smith_cottage'], ['hh_chapel_cell', 'hh_petch_cottage'], ['hh_chapel_cell', 'hh_fenn_cottage'],
  ['hh_petch_cottage', 'hh_herb_cottage'],
];

// ---- P21: the Eastern Reach. Households from render/east-homes.ts; work windows are each resident's own source stops
// (render/npcs_east.ts) minus the night stop, which home replaces. Walking minutes cover the routes on the resident's
// floor at their own walking speed with 15% to spare (tests/region-homes.test.ts; most walk 1.6 m per game minute, Jago
// and Nan 0.8, Marrow 0.9). Pins: the quest stages that name the resident (story.ts).
export const HOBB = regional('hobb', 'hh_varley', {
  shared: true,
  wake: hh(4, 20), bed: hh(21, 30), meals: [[hh(5, 5), 'home'], [hh(13), 'stop:1'], [hh(19, 45), 'home']], drinks: [[hh(16), 'stop:2']],
  work: [W(hh(6), hh(12), 'stop:0', 'available', 19), W(hh(12), hh(14), 'stop:1', 'available', 21), W(hh(14), hh(19), 'stop:2', 'available', 18)], walkHome: 16,
  pins: [['eq4', 1]],
});
// one privy and one basin between Nell and her father: their longer blocks (shared) leave time to wait for each other
export const NELL = regional('nell', 'hh_varley', {
  shared: true,
  wake: hh(4, 25), bed: hh(21, 15), meals: [[hh(5, 30), 'home'], [hh(12, 30), 'stop:1'], [hh(19, 40), 'home']],
  work: [W(hh(6), hh(10), 'stop:0', 'available', 4), W(hh(10), hh(16), 'stop:1', 'available', 33), W(hh(16), hh(19), 'stop:2', 'available', 24)], walkHome: 20,
  pins: [['eq5', 1]],
});
export const ULRIC = regional('ulric', 'hh_woodcutters', {
  wake: hh(5, 20), bed: hh(21), meals: [[hh(5, 50), 'home'], [hh(12, 30), 'stop:0'], [hh(18), 'home']],
  work: [W(hh(7), hh(17), 'stop:0', 'available', 8)], walkHome: 8,
});
export const GARROW = regional('garrow', 'hh_garrow', {
  wake: hh(6, 10), bed: hh(22, 30), meals: [[hh(6, 40), 'home'], [hh(12, 30), 'stop:0'], [hh(20, 30), 'home']], drinks: [[hh(15), 'stop:0']],
  work: [W(hh(8), hh(17), 'stop:0', 'spot', 28), W(hh(17), hh(20), 'stop:1', 'available', 17)], walkHome: 21,
  pins: [['eq1', 1], ['eq2', 6], ['eq6', 2]],
});
export const ILSE = regional('ilse', 'hh_ilse', {
  wake: hh(5, 10), bed: hh(22), meals: [[hh(5, 40), 'home'], [hh(12, 30), 'stop:0'], [hh(19, 45), 'home']], drinks: [[hh(15, 30), 'stop:0']],
  work: [W(hh(7), hh(19), 'stop:0', 'spot', 27)], walkHome: 27,
  pins: [['eq2', 0]],
});
export const CORWIN = regional('corwin', 'hh_hale', {
  wake: hh(6, 10), bed: hh(23, 45), meals: [[hh(6, 40), 'home'], [hh(12, 30), 'stop:0'], [hh(19, 30), 'stop:1']], drinks: [[hh(20, 45), 'stop:1']],
  work: [W(hh(8), hh(18), 'stop:0', 'available', 12), W(hh(18), hh(22), 'stop:1', 'available', 43)], walkHome: 45,
});
export const SELA = regional('sela', 'hh_brask', {
  shared: true,
  wake: hh(6, 10), bed: hh(21, 30), meals: [[hh(6, 55), 'home'], [hh(12, 30), 'stop:0'], [hh(18, 45), 'home']],
  work: [W(hh(8), hh(18), 'stop:0', 'spot', 31)], walkHome: 31,
  pins: [['eq3', 0]],
});
export const KIT = regional('kit', 'hh_brask', {
  shared: true,
  wake: hh(5, 15), bed: hh(22, 30), meals: [[hh(6), 'home'], [hh(12, 30), 'stop:1'], [hh(19, 30), 'stop:3']],
  work: [W(hh(7), hh(11), 'stop:0', 'available', 26), W(hh(11), hh(14), 'stop:1', 'available', 36), W(hh(14), hh(18), 'stop:2', 'available', 42), W(hh(18), hh(21), 'stop:3', 'available', 20)], walkHome: 16,
});
export const EAST_ROUTINES: Record<string, ResidentRoutine> = { hobb: HOBB, nell: NELL, ulric: ULRIC, garrow: GARROW, ilse: ILSE, corwin: CORWIN, sela: SELA, kit: KIT };

// ---- P22: Westmarch (Fernhollow). Households from render/region-homes.ts; windows are the source stops minus the night stop.
export const MARRA = regional('marra', 'hh_quill', {
  shared: true,
  wake: hh(5, 20), bed: hh(23, 30), meals: [[hh(6, 5), 'home'], [hh(12, 30), 'stop:0'], [hh(19, 30), 'stop:1']], drinks: [[hh(20, 30), 'stop:1']],
  work: [W(hh(7), hh(18), 'stop:0', 'available', 14), W(hh(18), hh(22), 'stop:1', 'available', 16)], walkHome: 18,
});
export const EBBA = regional('ebba', 'hh_quill', {
  shared: true,
  wake: hh(4, 30), bed: hh(24, 20), meals: [[hh(5, 15), 'home'], [hh(12, 30), 'stop:0'], [hh(20), 'stop:1']], drinks: [[hh(21, 30), 'stop:1']],
  work: [W(hh(6), hh(19), 'stop:0', 'available', 11), W(hh(19), hh(23), 'stop:1', 'available', 8)], walkHome: 19,
});
export const TOBIN = regional('tobin', 'hh_crake', {
  wake: hh(5, 15), bed: hh(24, 30), meals: [[hh(5, 45), 'home'], [hh(12, 30), 'stop:0'], [hh(19, 30), 'stop:1']], drinks: [[hh(21), 'stop:1']],
  work: [W(hh(7), hh(18), 'stop:0', 'available', 15), W(hh(18), hh(23), 'stop:1', 'available', 26)], walkHome: 23,
});
export const WEST_ROUTINES: Record<string, ResidentRoutine> = { marra: MARRA, ebba: EBBA, tobin: TOBIN };

// ---- P23: the southern coast (Gullhaven). The source keeps several of them out until 22:00-23:00 (the Anchor and Gull)
// and Lowdy's mussel beds are a 50-minute walk west: their nights are short, as their source days are long.
export const BREE = regional('bree', 'hh_calloway', {
  shared: true,
  wake: hh(4, 10), bed: hh(24, 40), meals: [[hh(4, 55), 'home'], [hh(12, 30), 'stop:1'], [hh(21), 'stop:3']], drinks: [[hh(15), 'stop:1']],
  work: [W(hh(6), hh(11), 'stop:0', 'spot', 27), W(hh(11), hh(17), 'stop:1', 'spot', 8), W(hh(17), hh(20), 'stop:2', 'available', 12), W(hh(20), hh(23), 'stop:3', 'available', 14)], walkHome: 31,
  pins: [['sq1', 3], ['sq2', 7]],
});
export const LOWDY = regional('lowdy', 'hh_calloway', {
  shared: true,
  wake: hh(3, 40), bed: hh(24, 15), meals: [[hh(4, 25), 'home'], [hh(12, 30), 'stop:1'], [hh(19, 30), 'stop:2']],
  work: [W(hh(6), hh(10), 'stop:0', 'available', 57), W(hh(10), hh(18), 'stop:1', 'available', 55), W(hh(18), hh(22), 'stop:2', 'available', 62)], walkHome: 62,
});
export const JAGO = regional('jago', 'hh_vosper', {
  pace: 1.6 / 0.8,                 // Captain Jago walks at 0.8 (npcs_south.ts)
  // bed 01:15: home at 00:08, a slow privy and drink (pace), and still a whole moment on an early night (jitter -30)
  wake: hh(6), bed: hh(25, 15), meals: [[hh(6, 30), 'home'], [hh(12, 30), 'stop:0'], [hh(19, 30), 'stop:1']], drinks: [[hh(21), 'stop:1']],
  work: [W(hh(8), hh(18), 'stop:0', 'available', 62), W(hh(18), hh(23), 'stop:1', 'available', 31)], walkHome: 68,
});
export const MORWENNA = regional('morwenna', 'hh_kitto', {
  wake: hh(3), bed: hh(23, 40), meals: [[hh(3, 30), 'home'], [hh(12), 'stop:0'], [hh(19, 30), 'stop:2']],
  work: [W(hh(5), hh(13), 'stop:0', 'available', 27), W(hh(13), hh(18), 'stop:1', 'available', 3), W(hh(18), hh(22), 'stop:2', 'available', 17)], walkHome: 36,
});
export const MARROW = regional('marrow', 'hh_marrow', {
  pace: 1.6 / 0.9,                 // Collector Marrow walks at 0.9
  shared: true,
  wake: hh(5), bed: hh(25, 20), meals: [[hh(5, 45), 'home'], [hh(12, 30), 'stop:0'], [hh(20), 'stop:1']], drinks: [[hh(21, 30), 'stop:1']],
  work: [W(hh(7), hh(19), 'stop:0', 'available', 55), W(hh(19), hh(23), 'stop:1', 'available', 51)], walkHome: 75,
});
export const PASCO = regional('pasco', 'hh_marrow', {
  shared: true,
  wake: hh(5), bed: hh(23, 50), meals: [[hh(5, 45), 'home'], [hh(12, 30), 'stop:0'], [hh(20), 'stop:1']],
  work: [W(hh(7), hh(19), 'stop:0', 'available', 27), W(hh(19), hh(22), 'stop:1', 'available', 33)], walkHome: 38,
});
export const NAN = regional('nan', 'hh_polgreen', {
  pace: 1.6 / 0.8,                 // Nan Polgreen walks at 0.8
  shared: true,
  wake: hh(5), bed: hh(23, 40), meals: [[hh(5, 45), 'home'], [hh(12, 30), 'stop:0'], [hh(19), 'stop:1']],
  work: [W(hh(7), hh(18), 'stop:0', 'available', 50), W(hh(18), hh(21), 'stop:1', 'available', 54)], walkHome: 99,
});
export const TEGEN = regional('tegen', 'hh_polgreen', {
  shared: true,
  wake: hh(5), bed: hh(24), meals: [[hh(5, 45), 'home'], [hh(12, 30), 'stop:0'], [hh(19, 30), 'stop:1']], drinks: [[hh(20, 30), 'stop:1']],
  work: [W(hh(7), hh(18), 'stop:0', 'available', 19), W(hh(18), hh(22), 'stop:1', 'available', 44)], walkHome: 51,
});
export const SOUTH_ROUTINES: Record<string, ResidentRoutine> = { bree: BREE, lowdy: LOWDY, jago: JAGO, morwenna: MORWENNA, marrow: MARROW, pasco: PASCO, nan: NAN, tegen: TEGEN };
