// The Charter of the Living, N04 (second batch): Lira's mapping stories, mbx_l01–mbx_l04. Original text.
// Lira is the Spire's scholar: exact, quick, willing to be corrected once shown. Her stories test access, uncertainty
// and privacy on real routes. The Vale outside the South Gate has hounds by day (seen in play), so every route and
// observation here is inside the palisade, along its south boundary, where the town is safe.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

/** What is true here (never saved). The household routine below is never shown anywhere: tests check that. */
export const FACTS_LIRA = {
  wetDip: 'The straight line from the South Gate to the Spire crosses a dip by the south palisade that floods after rain.',
  restLog: 'The street route passes a log by the cart track where people stop to rest; it is a little longer.',
  pulseGap: 'The gate-ward instrument samples every 40 minutes; the pulse it missed is shorter than that.',
  caelHousehold: 'Widow Cael lives alone; a detailed map would show when her lamp goes out.',
} as const;
/** How the player should travel, by the map rule chosen in L01 (later quest hints use it, always with the warning). */
export function routeHint(s: GameState): string {
  const d = C.decision(s, 'mbx_l01');
  return d === 1 ? 'the straight way crosses the wet dip by the south palisade: flooded after rain'
    : d === 2 ? 'by the street, past the resting log; the straight way crosses the wet dip, flooded after rain'
      : 'by the street is drier';
}

K.objectives([
  { id: 'mbx_l01_fenn', q: 'mbx_l01', st: 0, holds: s => C.heard(s, 'fennRoute') },
  { id: 'mbx_l01_wet', q: 'mbx_l01', st: 1, holds: has('wetDip') },
  { id: 'mbx_l01_rest', q: 'mbx_l01', st: 1, holds: has('restLog') },
  { id: 'mbx_l01_compare', q: 'mbx_l01', st: 2, holds: s => C.knows(s, 'routeConditions') },
  { id: 'mbx_l02_samples', q: 'mbx_l02', st: 0, holds: has('samples') },
  { id: 'mbx_l02_cycle', q: 'mbx_l02', st: 1, holds: s => C.knows(s, 'pulseSeen') },
  { id: 'mbx_l02_diagram', q: 'mbx_l02', st: 2, holds: s => C.knows(s, 'pulseGap') },
  { id: 'mbx_l03_layers', q: 'mbx_l03', st: 0, holds: has('mapLayers') },
  { id: 'mbx_l03_maren', q: 'mbx_l03', st: 1, holds: s => C.heard(s, 'marenConcern') },
  { id: 'mbx_l03_cael', q: 'mbx_l03', st: 1, holds: s => C.heard(s, 'caelPrivate') },
  { id: 'mbx_l03_route', q: 'mbx_l03', st: 2, holds: s => C.knows(s, 'coarseRouteWorks') },
  { id: 'mbx_l04_submit', q: 'mbx_l04', st: 0, holds: s => C.evidence(s, 'correction') === C.PROV.posted },
  { id: 'mbx_l04_second', q: 'mbx_l04', st: 1, holds: s => C.heard(s, 'secondUser') },
  { id: 'mbx_l04_revision', q: 'mbx_l04', st: 3, holds: s => C.knows(s, 'revisionAccepted') },
]);

const SPIRE = 'the Spire steps, 07:00–20:00';

// ───────────── mbx_l01: Three Measures of a Field ─────────────
const L01: Quest = {
  id: 'mbx_l01', name: 'Three Measures of a Field', kind: 'side',
  blurb: 'Lira\'s ward map is exact to a hand\'s width, and marks a wet shortcut as the way to walk.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'lira', label: 'What are you measuring?', cond: duty('lira'),
    reply: '"My ward map measures the town to a hand\'s width. People ignore it." She unrolls it: a straight line from the South Gate to these steps. "Fenn says the line is wrong. It is not wrong. It is exact. Find out what he means."' },
  stages: [
    stage('mbx_l01', 0, { text: 'Ask Fenn which way people really walk from the South Gate to the Spire (the Gilded Tankard, 09:00–23:00)', where: 'npc:fenn',
      talks: [{ npc: 'fenn', label: 'Which way do people walk from the South Gate to the Spire?', cond: duty('fenn'),
        reply: '"Up the street, past the log by the cart track, where everyone sits a minute." Fenn turns his mug. "Her line goes through the dip by the palisade. After rain it\'s ankle-deep. In frost you\'d turn an ankle."',
        then: s => C.hear(s, 'fennRoute') }] }),
    stage('mbx_l01', 1, { text: 'Walk both: note the dip on Lira\'s line (by the south palisade, from its dry edge) and the resting log on Fenn\'s (by the street)',
      where: s => has('wetDip')(s) ? 'mbx_restlog' : 'mbx_wetdip' }),
    stage('mbx_l01', 2, { text: `Tell Lira what each walk was like (${SPIRE})`, where: 'npc:lira',
      talks: [{ npc: 'lira', label: 'Your line crosses a dip that floods. Fenn\'s way is a little longer, and has a place to rest.', cond: duty('lira'),
        reply: '"So the map is exact and misleading at once." She writes beside the line. "How did you measure the dip? Depth, from where, after how much rain?" She is already asking it of herself.',
        then: s => C.learn(s, 'routeConditions') }] }),
    stage('mbx_l01', 3, { text: `Decide what the published map shows by default (${SPIRE})`, where: 'npc:lira',
      talks: [
        { npc: 'lira', label: 'What would a fastest-route map look like?', preview: true, cond: duty('lira'),
          reply: '"The straight line, as now, with a warning painted on it: floods after rain. People choose for themselves, knowing."' + NOTHING_YET },
        { npc: 'lira', label: 'And a safe default, with the shortcut optional?', preview: true, cond: duty('lira'),
          reply: '"Fenn\'s street route drawn bold, the straight line dotted and marked: floods after rain. The default is the one nobody regrets."' + NOTHING_YET },
        later('lira', 'Let me sleep on it.', '"The map has waited forty years. It can wait a night."', duty('lira')),
        { npc: 'lira', label: final('Publish the fastest route, with the flood warning on it.'), commit: true, cond: duty('lira'),
          reply: '"Fastest, with the warning." She inks the warning first, before the line.',
          then: s => { C.commit(s, 'mbx_l01', 1); } },
        { npc: 'lira', label: final('Make the street route the default; the shortcut optional, with its warning.'), commit: true, cond: duty('lira'),
          reply: '"The street route, bold. The shortcut dotted, with its warning." She redraws it without complaint.',
          then: s => { C.commit(s, 'mbx_l01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_l01', s => C.learn(s, 'mapAnnotation')); },
  rewardText: 'Your note on the dip goes on Lira\'s map, in her hand, with how you measured it.',
};

// ───────────── mbx_l02: The Patient Instrument ─────────────
export const WATCH_MINUTES = 40;
const L02: Quest = {
  id: 'mbx_l02', name: 'The Patient Instrument', kind: 'side',
  blurb: 'An instrument on the south palisade missed a ward pulse. A tired watchman saw it. Lira will not test it by making anyone tired.',
  available: s => C.open(s) && qDone(s, 'mbx_l01'),
  offer: { npc: 'lira', label: 'Is the map finished?', cond: duty('lira'),
    reply: '"The map, no. The instrument, perhaps not either." Dorran built her a ward gauge on the palisade by the South Gate; it samples every forty minutes. "A watchman sat down where he should not have, and saw a pulse it missed. I will not test that by making someone tired. Watch it rested, and tell me."' },
  stages: [
    stage('mbx_l02', 0, { text: s => `Read the gauge's three logged samples (on the palisade west of the South Gate; ${routeHint(s)})`, where: 'mbx_instrument' }),
    stage('mbx_l02', 1, { text: `Watch one full cycle from the bench under the wall, west of the gauge (${WATCH_MINUTES} minutes, any hour; you can stop)`, where: 'mbx_shelterbench' }),
    stage('mbx_l02', 2, { text: 'Compare what you saw with Dorran\'s service diagram (the forge, 07:00–18:00)', where: 'npc:dorran',
      talks: [{ npc: 'dorran', label: 'The gauge missed a pulse between samples. Do you have its diagram?', cond: duty('dorran'),
        reply: 'Dorran unrolls a greasy sheet. "Forty minutes between samples. I set that for a rested watch, checking it twice a shift." He measures with his thumb. "Your pulse is shorter than the gap. It falls straight through."',
        then: s => C.learn(s, 'pulseGap') }] }),
    stage('mbx_l02', 3, { text: `Decide the safeguard with Lira (${SPIRE})`, where: 'npc:lira',
      talks: [
        { npc: 'lira', label: 'What if the gauge samples more often?', preview: true, cond: duty('lira'),
          reply: '"Every ten minutes. Dorran recuts the gear; the gauge needs winding twice as often, at the change of each watch." ' + NOTHING_YET },
        { npc: 'lira', label: 'And a manual check at the changes of the watch?', preview: true, cond: duty('lira'),
          reply: '"The gauge stays as it is. At each change of the watch, six, two and half past five, the one coming on reads it by hand and signs the log."' + NOTHING_YET },
        later('lira', 'I want to think about the watch\'s hours first.', '"Good. So do I."', duty('lira')),
        { npc: 'lira', label: final('Have Dorran set it to sample every ten minutes.'), commit: true, cond: duty('lira'),
          reply: '"Ten minutes. I will tell Dorran, and pay him for the gear." She notes the cost in the margin, honestly.',
          then: s => { C.commit(s, 'mbx_l02', 1); } },
        { npc: 'lira', label: final('Add a hand check at each change of the watch.'), commit: true, cond: duty('lira'),
          reply: '"A hand check at six, at two and at half past five. I will ask Captain Renn to put it in the watch orders, not to add it on top."',
          then: s => { C.commit(s, 'mbx_l02', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_l02', s => { C.gain(s, 'calibrationKit', C.PROV.original); C.learn(s, 'measurementCorrection'); }); },
  rewardText: 'Lira lends you Dorran\'s calibration kit for your own measuring, and files the correction with your name on it.',
};
/** The bench's watch: offered only while L02 waits for it. */
export function watchOffer(s: GameState): { ok: boolean; minutes: number } {
  return { ok: C.open(s) && K.at(s, 'mbx_l02', 1) && has('samples')(s), minutes: WATCH_MINUTES };
}
/** Watch a full cycle: the time passes as rest (a clear duration the player chose; cancelling beforehand costs nothing). */
export function watchCycle(s: GameState): string | null {
  if (!watchOffer(s).ok) return null;
  G.advanceMinutes(s, WATCH_MINUTES, 'rest');
  C.learn(s, 'pulseSeen');
  return 'You watch the needle for a full cycle, rested and steady. Halfway between two samples it jumps, holds for a few breaths, and falls back. The gauge\'s next mark records nothing.';
}

// ───────────── mbx_l03: A Better Omission ─────────────
const CAEL_TEXT = 'Widow Cael, at her door on the east row by day';
const L03: Quest = {
  id: 'mbx_l03', name: 'A Better Omission', kind: 'side',
  blurb: 'A detailed repair map would help, and would also say things about people\'s houses that are theirs to tell. Taking the names off is not enough.',
  available: s => C.open(s) && qDone(s, 'mbx_l02'),
  offer: { npc: 'lira', label: 'Brannic wants a repair map from you?', cond: duty('lira'),
    reply: '"Every gutter, gate and drain, and who lives behind each." She frowns at the table by the steps. "I took the names off. Maren says that is not enough. I do not yet see why."' },
  stages: [
    stage('mbx_l03', 0, { text: 'Look at both layers of the map on the table by the Spire steps', where: 'mbx_maptable' }),
    stage('mbx_l03', 1, { text: `Ask Maren who would be affected (the chapel, 06:00–22:00), then ask that resident what must stay private (${CAEL_TEXT})`,
      where: s => C.heard(s, 'marenConcern') ? 'npc:cael' : 'npc:maren',
      talks: [
        { npc: 'maren', label: 'Lira\'s detailed map has no names on it. Who could it still hurt?', cond: both(duty('maren'), not(s => C.heard(s, 'marenConcern'))),
          reply: '"Ask Widow Cael, on the east row. That map would say things about her house without ever writing her name." Maren says nothing more about her. "What they are is hers to tell, not mine."',
          then: s => C.hear(s, 'marenConcern') },
        { npc: 'cael', label: 'Lira is making a repair map. What on it should stay private?', cond: both(duty('cael'), s => C.heard(s, 'marenConcern'), not(s => C.heard(s, 'caelPrivate'))),
          reply: '"Draw my drain, draw my gutter, they want mending." Cael folds her hands. "Not when my lamp goes out. Not that I\'m on my own. Anybody who needs to know that already does."',
          then: s => C.hear(s, 'caelPrivate') },
      ] }),
    stage('mbx_l03', 2, { text: 'Test a repair with the coarse map only: find the blocked drain on the east row from public landmarks', where: 'mbx_drain' }),
    stage('mbx_l03', 3, { text: `Decide what the published map may show (${SPIRE})`, where: 'npc:lira',
      talks: [
        { npc: 'lira', label: 'What would coarse service zones mean in practice?', preview: true, cond: duty('lira'),
          reply: '"Zones and landmarks only: east row, by the Counting House corner. Repairers ask at the Counting House for the last stretch. Slower, and nobody\'s evening is on a wall."' + NOTHING_YET },
        { npc: 'lira', label: 'And the detailed map under access rules?', preview: true, cond: duty('lira'),
          reply: '"The full layer stays locked at the Counting House, signed out for a named repair and back the same day. Somebody has to keep that book and say no. Brannic, I expect."' + NOTHING_YET },
        later('lira', 'Let me ask a few more people first.', '"Do. I would rather be slow than sorry."', duty('lira')),
        { npc: 'lira', label: final('Publish coarse service zones only.'), commit: true, cond: duty('lira'),
          reply: '"Zones, then." She cuts the detailed layer away from the public sheet with a knife, carefully, and rolls it up.',
          then: s => { C.commit(s, 'mbx_l03', 1); } },
        { npc: 'lira', label: final('Keep the detailed map, locked, under written access rules.'), commit: true, cond: duty('lira'),
          reply: '"Locked, signed out, back the same day." She writes the rules on the roll itself, where nobody can miss them.',
          then: s => { C.commit(s, 'mbx_l03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_l03', s => { C.gain(s, 'consentSummary', C.PROV.statement); C.learn(s, C.decision(s, 'mbx_l03') === 2 ? 'mapAccessDetailed' : 'mapAccessCoarse'); }); },
  rewardText: 'Lira gives you a summary for the hearing: what the map leaves out, and why, in Cael\'s words with her leave.',
};

// ───────────── mbx_l04: The Map with Room to Change ─────────────
const L04: Quest = {
  id: 'mbx_l04', name: 'The Map with Room to Change', kind: 'side',
  blurb: 'Lira could give the town a clean, final map, or one that admits it will be wrong next month and says how to fix it.',
  available: s => C.open(s) && qDone(s, 'mbx_l03'),
  offer: { npc: 'lira', label: 'Is the map ready for the square?', cond: duty('lira'),
    reply: '"Ready, and already wrong somewhere." She has put it on a board in the square, with a box for corrections under it. "Will an ordinary person use the box, or only clerks? Try it. Then make someone else try it."' },
  stages: [
    stage('mbx_l04', 0, { text: 'Pin a test correction to the map board in the square (the dip by the south palisade will do)', where: 'mbx_mapboard' }),
    stage('mbx_l04', 1, { text: 'Ask someone else to try the correction box: Fenn (the Gilded Tankard, 09:00–23:00) or Captain Renn (the South Gate; the square from 10:00 to 14:00)',
      where: 'npc:fenn',
      talks: [
        { npc: 'fenn', label: 'Would you try the correction box on Lira\'s map?', cond: duty('fenn'),
          reply: '"I don\'t write much." Fenn shrugs. "Can I draw it?" You show him: the board takes a drawing as readily as a note. He draws the hollow where the hares run, and pins it himself.',
          then: s => C.hear(s, 'secondUser') },
        { npc: 'renn', label: 'Would the Watch use the correction box on Lira\'s map?', cond: duty('renn'),
          reply: '"If it\'s quicker than the old way, which was shouting at the Spire." Renn reads the box\'s card twice. "I\'ll put in today\'s patrol notes. If nobody answers in a week, I\'ll stop."',
          then: s => C.hear(s, 'secondUser') },
      ] }),
    stage('mbx_l04', 2, { text: `Decide who reviews the corrections, and when (${SPIRE})`, where: 'npc:lira',
      talks: [
        { npc: 'lira', label: 'What would scheduled public reviews mean?', preview: true, cond: duty('lira'),
          reply: '"Every seventh day at the board, in the open: each correction read out, accepted or answered. The Counting House pays for two hours of my week."' + NOTHING_YET },
        { npc: 'lira', label: 'And a standing box with a named reviewer?', preview: true, cond: duty('lira'),
          reply: '"The box is always open, and one named person answers it weekly. My name, my hours, paid from the Tower\'s purse. If I am away, a note says so."' + NOTHING_YET },
        later('lira', 'Wait until both corrections are in.', '"Patience suits a map."', duty('lira')),
        { npc: 'lira', label: final('Hold a public review every seventh day.'), commit: true, cond: duty('lira'),
          reply: '"Every seventh day, then, in the square." She chalks the first date on the board herself.',
          then: s => { C.commit(s, 'mbx_l04', 1, s => G.log(s, 'The map board gets a chalked line: "Public review every seventh day."', 'good')); } },
        { npc: 'lira', label: final('A standing box, with Lira named as its weekly reviewer.'), commit: true, cond: duty('lira'),
          reply: '"My name on it, then." She writes it under the box, with the hours she will keep, and does not make them generous.',
          then: s => { C.commit(s, 'mbx_l04', 2, s => G.log(s, 'Under the correction box: "Reviewed weekly by Lira Voss."', 'good')); } },
      ] }, true),
    stage('mbx_l04', 3, { text: 'On the next workday, look at the board for the accepted revision', where: 'mbx_mapboard' }),
  ],
  reward: s => { C.pay(s, 'mbx_l04', s => C.learn(s, 'correctionChannel')); },
  rewardText: 'The town has a way to fix its map, and you know where the box is.',
};

export const LIRA_QUESTS: Quest[] = [L01, L02, L03, L04];

// ───────────── world objects ─────────────
export type LiraProp = 'mbx_wetdip' | 'mbx_restlog' | 'mbx_instrument' | 'mbx_shelterbench' | 'mbx_maptable' | 'mbx_drain' | 'mbx_mapboard';
export function liraProps(s: GameState): Record<LiraProp, boolean> {
  const o = C.open(s);
  return { mbx_wetdip: o, mbx_restlog: o, mbx_instrument: o, mbx_shelterbench: o, mbx_maptable: o, mbx_drain: o, mbx_mapboard: o && qDone(s, 'mbx_l03') };
}
export function useLiraProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !liraProps(s)[id as LiraProp]) return null;
  const sign = (q: string, id2: string) => C.decision(s, q) > 0 && C.shown(s, id2);
  switch (id) {
    case 'mbx_wetdip': C.gain(s, 'wetDip', C.PROV.mark);
      return 'A dip in the ground by the south palisade, dark with standing water. From its dry edge you push a stick in: ankle-deep after last night\'s rain. You did not need to step in to measure it.'
        + (sign('mbx_l01', 'l01') ? ' A painted stake stands at its edge now: "Floods after rain."' : '');
    case 'mbx_restlog': C.gain(s, 'restLog', C.PROV.mark);
      return 'A log by the cart track, worn smooth on top where people sit. From here the street runs dry and level to the Spire.'
        + (sign('mbx_l01', 'l01') && C.decision(s, 'mbx_l01') === 2 ? ' A small sign beside it: "Rest here. Spire, by the street."' : '');
    case 'mbx_instrument': C.gain(s, 'samples', C.PROV.ledger);
      return 'Dorran\'s ward gauge, bolted to the palisade. Its log card shows three samples, forty minutes apart, all steady.'
        + (C.decision(s, 'mbx_l02') === 1 && C.shown(s, 'l02') ? ' A new gear housing ticks every ten minutes now.' : C.decision(s, 'mbx_l02') === 2 && C.shown(s, 'l02') ? ' A log book hangs beside it, signed at six, at two and at half past five.' : '');
    case 'mbx_shelterbench':
      return watchOffer(s).ok ? null : 'A bench under the wall walk, out of the wind, with a clear view of the gauge.';
    case 'mbx_maptable': C.gain(s, 'mapLayers', C.PROV.mark);
      return C.decision(s, 'mbx_l03') === 1 ? 'Lira\'s public map: zones and landmarks only. "East row, by the Counting House corner." The detailed layer is gone from the table.'
        : C.decision(s, 'mbx_l03') === 2 ? 'Lira\'s public map, zones and landmarks. The detailed layer is rolled and sealed, its rules written on the roll: signed out for a named repair, back the same day.'
          : 'Two layers of Lira\'s map. The public one shows streets, wells and the Counting House. The detailed one shows every house without a name, and pencilled beside each, when it goes dark at night.';
    case 'mbx_drain':
      if (K.at(s, 'mbx_l03', 2)) C.learn(s, 'coarseRouteWorks');
      return 'A drain cover on the east row, choked with leaves. With only "east row, by the Counting House corner" to go on, it takes a minute to find. Nobody\'s evenings were needed.';
    case 'mbx_mapboard': {
      const first = C.gain(s, 'correction', C.PROV.posted);
      if (first) C.note(s, 'correctionReceived');
      const d = C.decision(s, 'mbx_l04');
      if (d && G.day(s) > C.decidedDay(s, 'mbx_l04')) {
        C.learn(s, 'revisionAccepted');
        return `Revision 1, dated day ${C.noted(s, 'correctionReceived')}: "The dip by the south palisade floods after rain." Accepted${d === 1 ? ' at the public review' : ', reviewed by Lira Voss (weekly)'}. A drawing of a hare hollow is pinned under it, marked "seen, to check".`;
      }
      if (first) return 'You pin your note under Lira\'s map: "The straight line crosses a dip by the south palisade that floods after rain." The box takes it with a dated stub, which you keep: received.';
      return `Your correction is already pinned, dated day ${C.noted(s, 'correctionReceived')}. ${d ? 'Its review comes on the next workday.' : 'It waits for whoever reviews the box.'}`;
    }
  }
  return null;
}

/** Later consequences for these four (called from charterTick). */
export function liraTick(s: GameState) {
  const after = (q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
  if (after('mbx_l01')) C.show(s, 'l01', C.decision(s, 'mbx_l01') === 1
    ? 'A painted stake has appeared at the wet dip: "Floods after rain." Lira has started writing beside each line how she measured it.'
    : 'A small sign stands by the resting log: "Rest here. Spire, by the street." Lira has started writing beside each line how she measured it.');
  if (after('mbx_l02')) C.show(s, 'l02', C.decision(s, 'mbx_l02') === 1
    ? 'Dorran has fitted the gauge with a new gear housing. It ticks every ten minutes, and the watch winds it at each change.'
    : 'A log book hangs beside the gauge. The first three signatures are there: six, two, half past five.');
  if (after('mbx_l03')) C.show(s, 'l03', C.decision(s, 'mbx_l03') === 1
    ? 'A repair crew clears the drain on the east row. They asked the way at the Counting House, not the map.'
    : 'The access book at the Counting House has its first entry: the east row drain, signed out and back the same day.');
  if (after('mbx_l04') && qDone(s, 'mbx_l04')) C.show(s, 'l04', 'A route note by the South Gate now carries a date and a name: "Revised. Lira Voss, Spire." Somebody has already written a second correction under it.');
}
