// The Charter of the Living, N08 (batch A): the central investigation, mbx_m03–mbx_m05. Original text.
// The protocol behind the wards (the Quiet Auditor, named only from M06 on) reconciles work in the forms its founders
// knew: wage sheets, signed orders, billing households. Here it shows two blind spots: a household that no longer
// exists as a billing unit (M03), and a maintenance crew reassigned years ago, whose missing inspection it reads as a
// household's default (M04–M05). Nothing here is a villain; nobody is blamed; drinking water is never at stake.
// The base Old Mill boss and the Ember/Censer deliveries are read, never changed or used as gates.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';
import { aldricVerdict } from './story';
import { eastDossier } from './charter_east';
import { westDossier } from './charter_west';
import { coastDossier } from './charter_coast';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later, atCounter, counterText, clerkName } = K;

K.objectives([
  { id: 'mbx_m03_stone', q: 'mbx_m03', st: 0, holds: has('serviceStone') },
  { id: 'mbx_m03_diagram', q: 'mbx_m03', st: 1, holds: s => C.knows(s, 'diagramMatched') },
  { id: 'mbx_m03_test', q: 'mbx_m03', st: 2, holds: s => C.knows(s, 'stoneTested') },
  { id: 'mbx_m03_household', q: 'mbx_m03', st: 3, holds: s => C.knows(s, 'obsoleteHousehold') },
  { id: 'mbx_m04_board', q: 'mbx_m04', st: 0, holds: has('twoClaims') },
  { id: 'mbx_m04_flow', q: 'mbx_m04', st: 0, holds: has('branchFlow') },
  { id: 'mbx_m04_hobb', q: 'mbx_m04', st: 1, holds: s => C.heard(s, 'householdClaim') },
  { id: 'mbx_m04_renn', q: 'mbx_m04', st: 1, holds: s => C.heard(s, 'patrolClaim') },
  { id: 'mbx_m05_anchor', q: 'mbx_m05', st: 0, holds: has('blockedChannel') },
  { id: 'mbx_m05_archive', q: 'mbx_m05', st: 1, holds: s => C.knows(s, 'crewReassigned') },
  { id: 'mbx_m05_isolated', q: 'mbx_m05', st: 2, holds: s => C.knows(s, 'unsafeIsolated') },
]);

const LIRA = 'Lira: the Spire steps, 07:00–20:00';
const RENN = 'Captain Renn: the South Gate, or the square 10:00–14:00; 06:00–23:00';
const HOBB = 'Hobb Varley: the Brookfield fields on the East Road, 06:00–12:00';
const MAREN = 'Maren: the chapel, 06:00–22:00';
const after = (s: GameState, q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
/** Where the ward light runs from now, as the base game's own deliveries left it. Read, never changed. */
const wardSource = (s: GameState) => s.story.ember === 'chapel' ? 'the chapel brazier' : s.story.ember === 'tower' ? 'the Spire vault' : 'the settled wards';

// ───────────── mbx_m03: The Stone That Kept Receipts ─────────────
const M03: Quest = {
  id: 'mbx_m03', name: 'The Stone That Kept Receipts', kind: 'main',
  blurb: 'Beside the Old Mill, a service stone keeps issuing the same work order to a household that no longer exists.',
  available: s => C.open(s) && qDone(s, 'mbx_m02'),
  offer: { npc: 'lira', label: 'Have you seen anything else replaying old orders?', cond: duty('lira'),
    reply: '"The service stone at the Old Mill." Lira lowers her voice, out of habit rather than need. "It has repeated the same mill-race order every evening since the wards settled. The mill is quiet; the order isn\'t. Go and look at it in daylight. I can read what it measures. Tolan can read how it files. Neither of us can read both."' },
  stages: [
    stage('mbx_m03', 0, { text: 'By daylight, read the service stone on the Old Mill\'s east wall, outside (the Mill Road, in the Vale)', where: 'mbx_m_stone' }),
    stage('mbx_m03', 1, { text: s => `Match the stone's impressions to the safe service diagram: with Lira (${LIRA}), or with ${counterText(s)} and Lira's public diagram, more slowly`,
      where: 'npc:lira',
      talks: [
        { npc: 'lira', label: 'Which of these impressions match the safe service diagram?', cond: both(duty('lira'), has('serviceStone'), not(s => C.knows(s, 'diagramMatched'))),
          reply: '"The first two, yes: race cleared, wheel greased, both in order." Lira lays the diagram over your notes. "The third is the same job, done, but filed to a household. Mills don\'t belong to households. Somebody entered it under whoever paid for it, and that household is gone."',
          then: s => C.learn(s, 'diagramMatched') },
        ...atCounter({ label: 'Can we match the stone\'s impressions to Lira\'s public diagram here?', cond: s => has('serviceStone')(s) && !C.knows(s, 'diagramMatched'),
          reply: s => `${clerkName(s)} unrolls the public copy of Lira's diagram and goes through it line by line with you. It takes an hour. "Two in order. The third is the same job, done, but filed to a household. Mills don't belong to households."`,
          then: s => { s.minutes += 60; C.learn(s, 'diagramMatched'); } }),
      ] }),
    stage('mbx_m03', 2, { text: 'Try the stone\'s hand switch: isolate the third order and watch what the stone does (the Old Mill\'s east wall)', where: 'mbx_m_switch' }),
    stage('mbx_m03', 3, { text: s => `Ask ${counterText(s)} which household the order was filed under, and record it`, where: s => `npc:${C.clerk(s)}`,
      talks: [
        ...atCounter({ label: 'Which household was the mill-race order filed under?', cond: s => !C.knows(s, 'obsoleteHousehold'),
          reply: '"The Hale household, Millbrook." A page turns. "Ysolde Hale paid for the race to be cleared one bad winter, and the clerks of the day filed the job to her as if it were her chore. When she died the household closed. The stone still sends the work to a door that has no household behind it. Your door, now, though it isn\'t yours to answer for."',
          then: s => C.learn(s, 'obsoleteHousehold') }),
      ] }),
    stage('mbx_m03', 4, { text: s => `Decide how the old reference is kept, with ${counterText(s)}`, where: s => `npc:${C.clerk(s)}`,
      talks: [
        ...atCounter({ label: 'What does keeping the old reference mean?', preview: true,
          reply: '"The order stays filed to the Hale household, marked historical, so anyone can trace who paid for what. The stone reports it as an error instead of sending it. Nothing is erased."' + NOTHING_YET }),
        ...atCounter({ label: 'And cross-referencing it to whoever lives there now?', preview: true,
          reply: '"A cross-reference: Hale household, closed; see present occupants. The stone reports an error and the file points to a living door, for questions, not chores. The original stays in the archive either way."' + NOTHING_YET }),
        ...atCounter({ label: final('Keep the Hale reference, marked historical; the stone reports errors.'), commit: true,
          reply: '"Historical, and kept." A stamp. "The stone will complain now instead of assigning. That\'s progress."', then: s => { C.commit(s, 'mbx_m03', 1); } }),
        ...atCounter({ label: final('Cross-reference it to the present occupants; the original archived.'), commit: true,
          reply: '"Cross-referenced." A stamp, and a second card. "Questions to the living, chores to nobody."', then: s => { C.commit(s, 'mbx_m03', 2); } }),
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m03', s => { C.learn(s, 'diagnosticAccess'); C.learn(s, 'testLampLoan'); }); },
  rewardText: 'You can read the service stones now, and Lira lends you her test lamp (it goes back when you\'re done).',
};

// ───────────── mbx_m04: Where the Water Waits ─────────────
const M04: Quest = {
  id: 'mbx_m04', name: 'Where the Water Waits', kind: 'main',
  blurb: 'At the East Gate a ward-controlled diversion splits the brook by an old priority list. The patrol needs the crossing; the households need the water.',
  available: s => C.open(s) && qDone(s, 'mbx_m03'),
  offer: { npc: 'renn', label: 'Is something wrong at the East Gate?', cond: duty('renn'),
    reply: '"The brook\'s low and the diversion is choosing." Renn frowns. "It sends what there is to the town cistern by an old list, and leaves the East Road ford so deep my patrols can\'t cross. Hobb Varley says the Brookfield households are short too. Everyone\'s right and there isn\'t enough. Somebody has to find out why."' },
  stages: [
    stage('mbx_m04', 0, { text: 'Read the two claims on the diversion board inside the East Gate, and the flow at each branch just outside it',
      where: s => !has('twoClaims')(s) ? 'mbx_m_divboard' : 'mbx_m_branches' }),
    stage('mbx_m04', 1, { text: `Ask the households (${HOBB}) and the patrol (${RENN}) what each needs`,
      where: s => !C.heard(s, 'householdClaim') ? 'npc:hobb' : 'npc:renn',
      talks: [
        { npc: 'hobb', label: 'What does Brookfield need from the brook?', cond: both(duty('hobb'), not(s => C.heard(s, 'householdClaim'))),
          reply: '"Water for the house, the beasts and the beans, same as always." Hobb leans on his spade. "Since the wards settled, the brook below our place runs thin, and the notice on the board says the Varley household is in default on an inspection. I never had an inspection to do. Nobody ever told me I had one."',
          then: s => C.hear(s, 'householdClaim') },
        { npc: 'renn', label: 'What does the patrol need at the ford?', cond: both(duty('renn'), not(s => C.heard(s, 'patrolClaim'))),
          reply: '"An hour each morning when the ford is knee-deep, not waist-deep. That\'s all." Renn spreads her hands. "I won\'t take water from people to get it. But a patrol that can\'t cross is a road nobody watches."',
          then: s => C.hear(s, 'patrolClaim') },
      ] }),
    stage('mbx_m04', 2, { text: `Choose where the inspection begins, and post a temporary allocation, with Captain Renn (${RENN})`, where: 'npc:renn',
      talks: [
        { npc: 'renn', label: 'Does anyone go without drinking water meanwhile?', preview: true, cond: duty('renn'),
          reply: '"No. The cistern\'s drinking reserve is fenced off from the diversion either way, and Brookfield\'s well is its own. What moves is the washing, the beasts and my crossing."' },
        { npc: 'renn', label: 'What does starting upstream with the water users cost?', preview: true, cond: duty('renn'),
          reply: '"You walk the brook up to Brookfield with Hobb. The diversion gives the ford one low hour at dawn for my patrol; the rest goes to the households. My people wait for their hour. That\'s the inconvenience."' + NOTHING_YET },
        { npc: 'renn', label: 'And starting at the crossing with the patrol?', preview: true, cond: duty('renn'),
          reply: '"You start at the ford with my patrol. The crossing stays low all morning, and the households get a water cart from the cistern\'s spare instead of their brook. Hobb carts barrels for a week. That\'s the inconvenience."' + NOTHING_YET },
        later('renn', 'Let it hold as it is for now.', '"Then the board says: holding arrangement, nothing changed, drinking water safe. Come back when you\'re ready."', duty('renn')),
        { npc: 'renn', label: final('Start upstream with the water users; the ford gets one low hour at dawn.'), commit: true, cond: duty('renn'),
          reply: '"Upstream, then." She writes the allocation on the board herself. "My patrol crosses at dawn. Go and find what\'s choking it."', then: s => { C.commit(s, 'mbx_m04', 1); } },
        { npc: 'renn', label: final('Start at the crossing with the patrol; the households get a water cart.'), commit: true, cond: duty('renn'),
          reply: '"The crossing, then." She writes the allocation on the board herself. "Hobb gets his barrels. Walk the ford with my people; it starts there."', then: s => { C.commit(s, 'mbx_m04', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m04', s => C.learn(s, 'inspectionPath')); },
  rewardText: 'A temporary allocation is posted, and you know where the inspection starts. The coach to Brookfield is on Renn\'s account for this.',
};

// ───────────── mbx_m05: The Measure of a Promise ─────────────
/** The ordered hand controls at the diversion sluice. No timer: a wrong step simply returns to the start, harmlessly. */
export const SLUICE_STEPS = ['close the old priority gate', 'drop the latch', 'hang the inspection tag'] as const;
const M05: Quest = {
  id: 'mbx_m05', name: 'The Measure of a Promise', kind: 'main',
  blurb: 'The diversion assumes a maintenance crew inspected the blocked channel this year. That crew was reassigned before anyone now living can remember.',
  available: s => C.open(s) && qDone(s, 'mbx_m04'),
  offer: { npc: 'lira', label: 'The brook is blocked somewhere. Will you help me measure it?', cond: duty('lira'),
    reply: s => `"Yes. Go where Renn's allocation says the inspection starts${C.decision(s, 'mbx_m04') === 1 ? ': upstream, at Brookfield\'s brook head' : ': the East Road ford'}. Bring me what you see, and I'll find the last time anyone signed for it."` },
  stages: [
    stage('mbx_m05', 0, { text: s => C.decision(s, 'mbx_m04') === 1 ? `Walk up the brook with the water users to its head at Brookfield (${HOBB})` : 'Walk the East Road ford with the patrol, a little way outside the East Gate',
      where: s => C.decision(s, 'mbx_m04') === 1 ? 'mbx_m_upstream' : 'mbx_m_ford' }),
    stage('mbx_m05', 1, { text: s => `Compare the blocked channel with its last signed inspection, in the archive with ${counterText(s)}`, where: s => `npc:${C.clerk(s)}`,
      talks: atCounter({ label: 'When was the brook channel last inspected, and by whom?', cond: s => !C.knows(s, 'crewReassigned'),
        reply: '"The Brook Crew, every spring." A drawer, a dusty folder. "Last signature: thirty-one years ago. Then a letter: the Brook Crew reassigned to the palisade after the bad winter, \'inspection duties to follow\'. They never followed." A long pause. "The protocol still expects the inspection. When it doesn\'t come, it looks for whoever is nearest the channel on its list, and finds the Varleys."',
        then: s => C.learn(s, 'crewReassigned') }) }),
    stage('mbx_m05', 2, { text: 'At the diversion sluice outside the East Gate, work the hand controls in order to isolate the old priority instruction (no magic needed; no timer)', where: 'mbx_m_sluice' }),
    stage('mbx_m05', 3, { text: `Decide what holds the brook now, with Lira (${LIRA})`, where: 'npc:lira',
      talks: [
        { npc: 'lira', label: 'Is the Varley household in default?', preview: true, cond: duty('lira'),
          reply: '"No. The protocol\'s model is. It was never told the crew was moved. A missing inspection isn\'t a household\'s debt."' },
        { npc: 'lira', label: 'What would a manual bypass mean?', preview: true, cond: duty('lira'),
          reply: '"We open the bypass round the blockage by hand. Someone checks it every week and signs a posted card, until the channel is properly cleared. Water to everyone; a weekly walk for someone."' + NOTHING_YET },
        { npc: 'lira', label: 'And keeping the channel isolated?', preview: true, cond: duty('lira'),
          reply: '"The blocked branch stays shut. Brookfield takes the longer field ditch, which is slower and loses some on the way; the ford stays crossable. Less upkeep, less water."' + NOTHING_YET },
        later('lira', 'Let me think.', '"The sluice is isolated; nothing worsens while you think."', duty('lira')),
        { npc: 'lira', label: final('Open a manual bypass, with a weekly signed inspection posted.'), commit: true, cond: duty('lira'),
          reply: '"Bypass, signed weekly." She writes the card in her small, exact hand. "A promise with a name on it this time."', then: s => { C.commit(s, 'mbx_m05', 1); } },
        { npc: 'lira', label: final('Keep the channel isolated; Brookfield takes the longer field ditch.'), commit: true, cond: duty('lira'),
          reply: '"Isolated, the ditch for now." She writes the card. "Slower, and safe, and honest about both."', then: s => { C.commit(s, 'mbx_m05', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m05', s => C.learn(s, 'missingCrewFact')); },
  rewardText: 'The missing-crew fact is on record: the protocol mistook a reassigned crew for a household\'s default. It will matter at the hearing.',
};

export const MAIN_QUESTS_A: Quest[] = [M03, M04, M05];

// ───────────── world objects ─────────────
export type MainPropA = 'mbx_m_stone' | 'mbx_m_switch' | 'mbx_m_divboard' | 'mbx_m_branches' | 'mbx_m_sluice' | 'mbx_m_upstream' | 'mbx_m_ford';
export function mainPropsA(s: GameState): Record<MainPropA, boolean> {
  const o = C.open(s);
  return { mbx_m_stone: o, mbx_m_switch: o, mbx_m_divboard: o, mbx_m_branches: o, mbx_m_sluice: o, mbx_m_upstream: o, mbx_m_ford: o };
}
export function useMainPropA(s: GameState, id: string): string | null {
  if (!C.open(s) || !mainPropsA(s)[id as MainPropA]) return null;
  if (id === 'mbx_m_stone') {
    if (G.hour(s) >= 20 || G.hour(s) < 6) return 'It is too dark to read the stone\'s impressions. Come back by daylight.';
    C.gain(s, 'serviceStone', C.PROV.mark);
    if (C.decision(s, 'mbx_m03')) return `The service stone. Its ward light, running now from ${wardSource(s)}, shows a steady amber mark where the third order used to glow: ERROR, NOT ASSIGNED.`;
    return `A waist-high service stone on the mill's east wall, its ward light running now from ${wardSource(s)}. Three dated impressions, pressed into the soft face: "RACE CLEARED", "WHEEL GREASED", and a third, the same job again, "RACE CLEARED: HALE HOUSEHOLD". The third glows each evening as if it were new.`;
  }
  if (id === 'mbx_m_switch') {
    if (K.at(s, 'mbx_m03', 2) || C.knows(s, 'stoneTested')) {
      C.learn(s, 'stoneTested');
      return 'You turn the brass hand switch to its test notch. The first two impressions stay dark; the third flickers and, instead of glowing as an order, shows an amber bar. Turned back, it glows again. Isolated, it is an error, not a chore.';
    }
    return 'A brass hand switch beside the stone, with three notches: RUN, TEST, OFF. You leave it on RUN for now.';
  }
  if (id === 'mbx_m_divboard') {
    C.gain(s, 'twoClaims', C.PROV.posted);
    const d = C.decision(s, 'mbx_m04');
    const base = 'The diversion board inside the East Gate. Two claims pinned side by side: the Watch\'s ("Ford crossing: one low hour each morning") and Brookfield\'s ("Household supply as before"). Under them, in the protocol\'s stamped letters: "PRIORITY BY REGISTER. VARLEY HOUSEHOLD: INSPECTION IN DEFAULT."';
    if (d === 1) return `${base} Renn's allocation: "Inspection starts upstream. Ford low at dawn for the patrol. Drinking reserve untouched."`;
    if (d === 2) return `${base} Renn's allocation: "Inspection starts at the ford. Brookfield supplied by cart from the cistern's spare. Drinking reserve untouched."`;
    if (K.at(s, 'mbx_m04', 2)) return `${base} A chalk line: "Holding arrangement: nothing changed. Drinking reserve untouched."`;
    return base;
  }
  if (id === 'mbx_m_branches') {
    C.gain(s, 'branchFlow', C.PROV.mark);
    return 'Just outside the East Gate the brook splits at the diversion. The town branch runs a hand deep; the ford branch, toward the road, runs past a knee mark painted on a post. Neither is what the board\'s old list expects. Upstream, the brook itself looks thin.';
  }
  if (id === 'mbx_m_upstream') {
    if (C.decision(s, 'mbx_m04') === 2 && !has('blockedChannel')(s)) return 'The brook head at Brookfield. Renn\'s allocation starts the inspection at the ford; there is nothing for you to measure here yet.';
    C.gain(s, 'blockedChannel', C.PROV.mark);
    return 'With Hobb and two of the Brookfield households, you walk the brook to its head at the farm\'s north edge. Where it leaves the spring pool, the old stone channel is choked with fallen turf and a rotted board, and the water spills sideways into the field. Hobb pulls a sodden plank free: "BROOK CREW" is burned into it. "Never seen that name in my life," he says.';
  }
  if (id === 'mbx_m_ford') {
    if (C.decision(s, 'mbx_m04') === 1 && !has('blockedChannel')(s)) return 'The East Road ford. Renn\'s allocation starts the inspection upstream; the patrol crosses here at dawn.';
    C.gain(s, 'blockedChannel', C.PROV.mark);
    return 'With Renn\'s patrol you wade the ford by its marker posts. Downstream of the crossing, a stone channel that should carry the brook\'s overflow back is dry and silted, so the ford holds all the water there is. Wedged in the channel mouth, a rotted plank: "BROOK CREW". A guard shrugs. "Before my time. Before anybody\'s."';
  }
  if (id === 'mbx_m_sluice') {
    if (C.knows(s, 'unsafeIsolated')) return C.decision(s, 'mbx_m05') === 1 ? 'The sluice: the old priority gate shut and latched, the bypass open, and a card: "Inspected weekly. Signed:" with the first signature on it.'
      : 'The sluice: the old priority gate shut and latched, the blocked branch isolated, a card explaining the field ditch.';
    if (!K.at(s, 'mbx_m05', 2)) return 'The diversion sluice: an iron gate marked PRIORITY BY REGISTER, a latch, and a hook for a tag. Its controls are hand-worked; you leave them for now.';
    const step = C.recall(s, 'm05step');   // 0..3, stored as steps done
    C.remember(s, 'm05step', step + 1);
    if (step + 1 >= SLUICE_STEPS.length) { C.learn(s, 'unsafeIsolated'); return `You ${SLUICE_STEPS[step]}. The old instruction is isolated: the gate no longer obeys the register, and the stamped notice on the board reads "INSPECTION: SUSPENDED, CHECK MANUALLY". Nobody is in default now.`; }
    return `You ${SLUICE_STEPS[step]}. (${step + 1} of ${SLUICE_STEPS.length}; take your time; the next is to ${SLUICE_STEPS[step + 1]}.)`;
  }
  return null;
}

export function mainTickA(s: GameState) {
  if (after(s, 'mbx_m03')) C.show(s, 'm03', 'At dusk the Old Mill\'s service stone shows a steady amber bar instead of an order. Lira notes it in her book with evident satisfaction.');
  if (after(s, 'mbx_m04')) C.show(s, 'm04', C.decision(s, 'mbx_m04') === 1
    ? 'At dawn the Watch crosses the East Road ford at its low hour. A guard mutters about waiting; another says it\'s fair.'
    : 'Hobb Varley carts two barrels from the cistern to Brookfield, and says, to nobody, that his back will remember this week.');
  if (after(s, 'mbx_m05')) C.show(s, 'm05', C.decision(s, 'mbx_m05') === 1
    ? 'The brook runs fuller at Brookfield. On the diversion board the stamped default is gone; a weekly inspection card has its first signature.'
    : 'The ford stays crossable and the field ditch carries Brookfield\'s water, slowly. The stamped default is gone from the diversion board.');
}

// ═════════════ N08 batch B: M06 The Quiet Auditor, M07 Three Kinds of Work ═════════════

K.objectives([
  { id: 'mbx_m06_mandate', q: 'mbx_m06', st: 0, holds: has('mandate') },
  { id: 'mbx_m06_aldric', q: 'mbx_m06', st: 1, holds: s => C.heard(s, 'settlementChanged') },
  { id: 'mbx_m06_counter', q: 'mbx_m06', st: 2, holds: s => C.knows(s, 'counterexampleShown') },
  { id: 'mbx_m06_session', q: 'mbx_m06', st: 4, holds: s => C.knows(s, 'sessionHeld') },
  { id: 'mbx_m07_east', q: 'mbx_m07', st: 0, holds: s => !!eastDossier(s) || C.knows(s, 'eastRecord') },
  { id: 'mbx_m07_west', q: 'mbx_m07', st: 0, holds: s => !!westDossier(s) || C.knows(s, 'westRecord') },
  { id: 'mbx_m07_coast', q: 'mbx_m07', st: 0, holds: s => !!coastDossier(s) || C.knows(s, 'coastRecord') },
  { id: 'mbx_m07_assumptions', q: 'mbx_m07', st: 1, holds: s => C.knows(s, 'assumptionsRecorded') },
]);

const ALDRIC = 'Aldric Voss: the Spire, 08:00–20:00';
const BRANNIC = 'Brannic: the ledger desk in the Counting House, 08:00–17:00';
/** What the protocol can be said to know: only what the chosen session allows (M06). The supervised read sees public
 *  maintenance data; offline transcription sees nothing but its own questions. Later scenes read this, nothing else. */
export const auditorSaw = (s: GameState): 'read' | 'transcribed' | null => C.decision(s, 'mbx_m06') === 1 ? 'read' : C.decision(s, 'mbx_m06') === 2 ? 'transcribed' : null;
/** A fact only the supervised read can supply; it never appears after offline transcription. */
export const OPEN_ORDERS = 41;

const M06: Quest = {
  id: 'mbx_m06', name: 'The Quiet Auditor', kind: 'main',
  blurb: 'In the Counting House archive, a drawer nobody opens holds the mandate of the protocol that has been reconciling the valley.',
  available: s => C.open(s) && qDone(s, 'mbx_m05'),
  offer: { npc: 'brannic', label: 'Is there a record of what the ward protocol is for?', cond: duty('brannic'),
    reply: '"There\'s a drawer at the back of the archive that every clerk is told not to open, and none ever asked why." Brannic takes a key off his chain. "I think it\'s time somebody did, with a witness. That\'s you."' },
  stages: [
    stage('mbx_m06', 0, { text: 'Read the protocol\'s mandate in the archive drawer, at the back of the Counting House', where: 'mbx_m_archive' }),
    stage('mbx_m06', 1, { text: `Ask Aldric what the ward settlement changed, technically (${ALDRIC})`, where: 'npc:aldric',
      talks: [{ npc: 'aldric', label: 'What did settling the wards change, in the workings?', cond: both(duty('aldric'), not(s => C.heard(s, 'settlementChanged'))),
        reply: s => {
          const v = aldricVerdict(s).id;
          const where = v === 'tower' ? '"Both stones sit in my vault, so the protocol draws a steady, single current from the Spire. It has never had a steady current before."'
            : v === 'warden' ? '"Both stones burn in the chapel brazier, so the protocol draws its current through Maren\'s flame. It is steady for the first time in forty years."'
              : v === 'hedge' ? '"Both stones ride in your staff. The protocol logs that as unregistered ward equipment." He holds up a hand. "An observation, not a charge. It has no way to charge anyone. But it does mean the current goes wherever you go."'
                : '"One stone in my vault, one in the chapel. Two currents, balanced. The protocol has never had a balance to work from."';
          return `${where} Aldric folds his hands. "A steady current means it can finish a cycle. It is not angry. It is catching up, on forty years of work orders written the way its founders wrote them."`;
        },
        then: s => C.hear(s, 'settlementChanged') }] }),
    stage('mbx_m06', 2, { text: `Show Brannic what the protocol can't classify: the missing crew, and the unpaid hour (${BRANNIC})`, where: 'npc:brannic',
      talks: [{ npc: 'brannic', label: 'The protocol misread a reassigned crew and an hour of care. Can we show it that?', cond: both(duty('brannic'), s => C.knows(s, 'missingCrewFact') && (C.knows(s, 'thirdHour') || C.decision(s, 'mbx_m02') === 2), not(s => C.knows(s, 'counterexampleShown'))),
        reply: s => `"Let's write them the way it reads." Brannic drafts two entries in the old form. "One: a crew moved, inspection never reassigned, read as a household's default. Two: ${C.knows(s, 'thirdHour') ? 'an hour spent helping an injured worker' : 'an hour of care, its reason sealed in my drawer as the worker asked'}, read as an hour nobody worked." ${C.knows(s, 'quietNights') ? 'He adds a third from the chapel\'s care book, with no names: "nights sat with someone, read as nothing at all." ' : ''}"It has no box for either. That\'s the finding."`,
        then: s => C.learn(s, 'counterexampleShown') }] }),
    stage('mbx_m06', 3, { text: `Decide how the protocol may be consulted, with Brannic (${BRANNIC})`, where: 'npc:brannic',
      talks: [
        { npc: 'brannic', label: 'Can it read anyone\'s private business, or their thoughts?', preview: true, cond: duty('brannic'),
          reply: '"No. It reads ledgers, orders, gauges and stones. It has never been given anyone\'s private life and we won\'t start now. Either way we choose, that stays true."' },
        { npc: 'brannic', label: 'What does a supervised read of public data mean?', preview: true, cond: duty('brannic'),
          reply: '"We let it read the public maintenance ledgers for one hour, with you and me watching, and we write down what it says. It sees what any citizen could ask to see. Nothing else."' + NOTHING_YET },
        { npc: 'brannic', label: 'And keeping it offline?', preview: true, cond: duty('brannic'),
          reply: '"It reads nothing. We transcribe the questions it keeps asking from its stone by hand, and answer them on paper. Slower, and it learns only what we write."' + NOTHING_YET },
        later('brannic', 'Not yet.', '"The drawer will keep. It\'s kept this long."', duty('brannic')),
        { npc: 'brannic', label: final('A supervised one-hour read of public maintenance data only.'), commit: true, cond: duty('brannic'),
          reply: '"Supervised, public, one hour." He writes the terms on the drawer\'s inside lid. "And everything it says goes in the book."', then: s => { C.commit(s, 'mbx_m06', 1); } },
        { npc: 'brannic', label: final('Keep it offline; transcribe its questions by hand.'), commit: true, cond: duty('brannic'),
          reply: '"Offline, then. Pen and paper." He writes the terms on the drawer\'s inside lid. "It learns what we choose to write."', then: s => { C.commit(s, 'mbx_m06', 2); } },
      ] }, true),
    stage('mbx_m06', 4, { text: 'Hold the limited session at the protocol stone in the archive', where: 'mbx_m_protocol' }),
  ],
  reward: s => { C.pay(s, 'mbx_m06', s => C.learn(s, 'hearingPrep')); },
  rewardText: 'You know what the Quiet Auditor is: a protocol built to make sure repair work was never left unpaid, which never learned what care looks like. The hearing can be prepared.',
};

// ───────────── mbx_m07: Three Kinds of Work ─────────────
const REGIONS = [
  { k: 'east', name: 'the Ashford leat (water allocation)', dossier: eastDossier,
    record: 'Ashford\'s public water ledger: the allocation still lists three shares for the Copper Hollow ore-wash, which has not run in years, and the leat-head gauge was refitted after a storm on a different post. Firsthand accounts: none on file.',
    assumption: 'that a gauge reading means the same thing after the gauge is moved' },
  { k: 'west', name: 'the Fernhollow road (road maintenance)', dossier: westDossier,
    record: 'Fernhollow\'s public road ledger: the wage map pays for the straight road over the culvert, while the carters\' fines show they use a detour; the marsh boardwalk\'s certificate has a blank "next inspection". Firsthand accounts: none on file.',
    assumption: 'that the road on the map is the road people use' },
  { k: 'coast', name: 'the Gullhaven warning (coastal signals)', dossier: coastDossier,
    record: 'Gullhaven\'s harbour record: the bell\'s rope chart follows the Register of the Pilchard Fleet, forty years without a boat; the lighthouse register says "keeper on watch: always". Firsthand accounts: none on file.',
    assumption: 'that a post with a name on it is always staffed' },
] as const;
export function regionalEvidence(s: GameState): { k: string; firsthand: boolean; text: string }[] {
  return REGIONS.filter(r => r.dossier(s) || C.knows(s, `${r.k}Record`)).map(r => ({ k: r.k, firsthand: !!r.dossier(s), text: r.dossier(s) ?? `From the public record only (no firsthand testimony): ${r.record}` }));
}
const M07: Quest = {
  id: 'mbx_m07', name: 'Three Kinds of Work', kind: 'main',
  blurb: 'The town needs evidence beyond its own walls: how water, roads and warnings are kept working elsewhere.',
  available: s => C.open(s) && qDone(s, 'mbx_m06'),
  offer: { npc: 'brannic', label: 'What else does the hearing need?', cond: duty('brannic'),
    reply: '"Evidence that isn\'t ours. Water at Ashford, the road at Fernhollow, the warning at Gullhaven." Brannic taps three empty folders. "If you\'ve helped them, bring what they agreed. If you haven\'t, the regional ledgers in the corner are public; read them and I\'ll file what the record shows. Less personal. Just as true."' },
  stages: [
    stage('mbx_m07', 0, { text: s => {
      const missing = REGIONS.filter(r => !r.dossier(s) && !C.knows(s, `${r.k}Record`)).map(r => r.name);
      return missing.length ? `Bring a completed regional agreement, or read the public regional ledger in the Counting House corner (no fee), for: ${missing.join('; ')}` : 'All three dossiers are in hand';
    }, where: 'mbx_m_ledgers' }),
    stage('mbx_m07', 1, { text: `Record one disputed assumption from each region with Brannic (${BRANNIC})`, where: 'npc:brannic',
      talks: [{ npc: 'brannic', label: 'One assumption from each region that people still argue about.', cond: both(duty('brannic'), not(s => C.knows(s, 'assumptionsRecorded'))),
        reply: s => `Brannic writes three lines, one under each folder. ${REGIONS.map(r => `${r.name}: "${r.assumption}"`).join('; ')}. He looks at the folders. ${regionalEvidence(s).every(e => e.firsthand) ? '"All three with firsthand witnesses. That\'s rare."' : regionalEvidence(s).some(e => e.firsthand) ? '"Some firsthand, some from the record. I\'ll mark which is which; the hearing should know."' : '"All from the public record. True, and nobody will pretend you were there."'}`,
        then: s => C.learn(s, 'assumptionsRecorded') }] }),
  ],
  reward: s => { C.pay(s, 'mbx_m07', s => C.learn(s, 'threeDossiers')); },
  rewardText: 'Three dossiers are filed: water, road and warning. Each is marked as firsthand testimony or public record, honestly.',
};

export const MAIN_QUESTS_B: Quest[] = [M06, M07];

export type MainPropB = 'mbx_m_archive' | 'mbx_m_protocol' | 'mbx_m_ledgers';
export function mainPropsB(s: GameState): Record<MainPropB, boolean> {
  const o = C.open(s);
  return { mbx_m_archive: o, mbx_m_protocol: o, mbx_m_ledgers: o };
}
export function useMainPropB(s: GameState, id: string): string | null {
  if (!C.open(s) || !mainPropsB(s)[id as MainPropB]) return null;
  if (id === 'mbx_m_archive') {
    if (!s.quests.mbx_m06) return 'An archive cabinet at the back of the Counting House. One drawer is locked; the brass label says only "PROTOCOL".';
    C.gain(s, 'mandate', C.PROV.original);
    return 'The drawer\'s mandate, in a founder\'s round hand: "That no keeper of the wards be left unpaid for work promised and done, the protocol shall reconcile every order against its wage, its tool and its signature." Pinned behind it, one known correction, sixty years old: "Ferry wages paid in fish to be entered as paid." Someone taught it one exception, once.';
  }
  if (id === 'mbx_m_protocol') {
    const mode = auditorSaw(s);
    if (!mode) return 'A palm-sized ward stone set in the archive wall, faintly warm. Its surface shows a line of old script that changes every few minutes: a question, not an order.';
    if (s.quests.mbx_m06?.state === 'active') C.learn(s, 'sessionHeld');
    return mode === 'read'
      ? `One supervised hour. The stone reads the public maintenance ledgers while Brannic writes. It finds ${OPEN_ORDERS} open orders, every one waiting on a signature that the work it describes never had: a crew moved, a meal cooked, a neighbour holding a ladder. Brannic underlines the last line it writes: "NO FORM FOR THIS WORK."`
      : 'Offline. You copy the questions the stone shows, one by one, onto paper: "WHO DID THE WORK?" "WHERE IS THE SIGNATURE?" "WHY IS THE HOUR EMPTY?" Brannic answers each in the margin, in plain words. The stone reads none of it. It only keeps asking.';
  }
  if (id === 'mbx_m_ledgers') {
    if (!s.quests.mbx_m07 || s.quests.mbx_m07.state !== 'active') return 'Shelves of regional ledgers in the Counting House corner: Ashford, Fernhollow, Gullhaven. Public, and dusty.';
    const next = REGIONS.find(r => !r.dossier(s) && !C.knows(s, `${r.k}Record`));
    if (!next) return 'You already have all three: ' + regionalEvidence(s).map(e => e.firsthand ? 'firsthand' : 'public record').join(', ') + '.';
    C.learn(s, `${next.k}Record`);
    return `You read ${next.name} in the public ledger. ${next.record}`;
  }
  return null;
}
export function mainTickB(s: GameState) {
  if (C.decision(s, 'mbx_m06') && C.knows(s, 'sessionHeld') && G.day(s) > C.decidedDay(s, 'mbx_m06') && G.hour(s) >= 8)
    C.show(s, 'm06', auditorSaw(s) === 'read' ? `Brannic pins a fair copy of the session to the Counting House door: ${OPEN_ORDERS} open orders, all waiting on signatures for work that had none. People stop to read it.`
      : 'Brannic pins the transcribed questions to the Counting House door, each with its plain answer. People stop to read them, and some add their own answers underneath.');
}

// ═════════════ N08 batch C: M08 Borrowed Authority, M09 A Public Accounting ═════════════
K.objectives([
  { id: 'mbx_m08_safety', q: 'mbx_m08', st: 1, holds: s => C.knows(s, 'trialSafety') },
  { id: 'mbx_m08_other', q: 'mbx_m08', st: 2, holds: has('otherTrial') },
  { id: 'mbx_m08_people', q: 'mbx_m08', st: 2, holds: s => C.heard(s, 'otherParticipants') },
  { id: 'mbx_m08_compare', q: 'mbx_m08', st: 3, holds: s => C.knows(s, 'trialComparison') },
  { id: 'mbx_m09_board', q: 'mbx_m09', st: 0, holds: has('evidenceBoard') },
  { id: 'mbx_m09_findings', q: 'mbx_m09', st: 1, holds: s => C.knows(s, 'findingsPresented') },
  { id: 'mbx_m09_objection', q: 'mbx_m09', st: 2, holds: s => C.knows(s, 'objectionAnswered') },
  { id: 'mbx_m09_policies', q: 'mbx_m09', st: 3, holds: s => C.knows(s, 'policiesRead') },
  { id: 'mbx_m09_plan', q: 'mbx_m09', st: 3, holds: s => livingCharterSupport(s) || C.knows(s, 'charterPlanned') },
]);

/** The trial runs from 09:00 to 17:00 on its day; one reservation, moved (never doubled) if the day is missed. */
const trialDay = (s: GameState) => C.recall(s, 'trialDay') - 1;
const trialOpen = (s: GameState) => G.day(s) === trialDay(s) && G.hour(s) >= 9 && G.hour(s) < 17;
const mine = (s: GameState) => C.decision(s, 'mbx_m08') === 1 ? 'mbx_m_trialyard' : 'mbx_m_trialrow';
const theirs = (s: GameState) => C.decision(s, 'mbx_m08') === 1 ? 'mbx_m_trialrow' : 'mbx_m_trialyard';
/** Support for the Living Charter board: people who have already built agreements of that kind (two or more firsthand
 *  regional dossiers). Without it, M09 opens the main-line planning task instead. It is not a completionist gate. */
export const livingCharterSupport = (s: GameState) => regionalEvidence(s).filter(e => e.firsthand).length >= 2;
export const POLICIES = [
  { id: 'register', name: 'Custodial Register', text: 'a register keeper at the Counting House reviews and authorises every repair and publishes decisions; one paid keeper; appeals in writing, answered within a week. For: one accountable office (Aldric). Against: care that never reaches the office stays invisible (Maren).' },
  { id: 'consent', name: 'Household Consent', text: 'each household or block consents to ward work at its own door, under a shared safety floor; meetings at every boundary; a neighbour mediator for appeals. For: privacy and local knowledge (Maren). Against: a patrol crossing four boundaries waits on four answers (Renn).' },
  { id: 'circuits', name: 'Separate Circuits', text: 'essential services cut off from the Auditor and kept by hand on a posted schedule; regular manual inspections; complaints to the schedule\'s signer. For: no automated order can coerce anyone again (Renn). Against: the inspections cost more than the fault ever did (Brannic).' },
  { id: 'board', name: 'Living Charter board', text: 'a rotating board of three combines technical review, consent and paid maintenance; the most meetings; can fail if nobody serves; appeals at the next board night. For: several kinds of evidence correct one another (Brannic). Against: a committee is not a craft, and meetings eat repair days (Aldric).' },
] as const;
export const CHARTER_FLOOR = 'Every policy must name a maintainer, a complaint channel and a budget line, and keep the safety floor: drinking water, gate crossings and the clinic always available.';

const M08: Quest = {
  id: 'mbx_m08', name: 'Borrowed Authority', kind: 'main',
  blurb: 'Before anything is decided, two small repairs test who should be able to authorise work: a central crew, or the households who live there.',
  available: s => C.open(s) && qDone(s, 'mbx_m07'),
  offer: { npc: 'lira', label: 'What should the town test before it chooses?', cond: duty('lira'),
    reply: '"Who gets to say yes to a repair." Lira shows you two job cards. "Tomorrow the Watch works crew mends a split rail in their repair yard, on Renn\'s order. The same day, the east-row households re-seat a drain cover that straddles two yards, by agreement between them. Go with one. Look at the other afterwards. Neither is rigged to fail."' },
  stages: [
    stage('mbx_m08', 0, { text: `Choose which trial to go with, with Lira (${LIRA})`, where: 'npc:lira',
      talks: [
        { npc: 'lira', label: 'What happens to the trial I don\'t go with?', preview: true, cond: duty('lira'),
          reply: '"It runs exactly as it would have. Same people, same tools, same care. You see it afterwards by its result and by asking the people who did it."' },
        { npc: 'lira', label: 'What is the central crew\'s trial?', preview: true, cond: duty('lira'),
          reply: '"Renn signs the order, the works crew mends the yard\'s tool-rack rail, start to finish, in about an hour. Fast. They don\'t live there."' + NOTHING_YET },
        { npc: 'lira', label: 'And the households\' trial?', preview: true, cond: duty('lira'),
          reply: '"The two east-row households agree between them, across their boundary, and re-seat the shared drain cover. Slower, maybe half a day. They know every stone of it."' + NOTHING_YET },
        later('lira', 'Let me think about it.', '"The job cards will keep for a day or two."', duty('lira')),
        { npc: 'lira', label: final('Go with the central works crew in the Watch repair yard.'), commit: true, cond: duty('lira'),
          reply: '"The crew, then. Tomorrow from nine." She pencils your name on one card only. "One trial, one reservation."', then: s => { C.commit(s, 'mbx_m08', 1); C.remember(s, 'trialDay', G.day(s) + 2); } },
        { npc: 'lira', label: final('Go with the east-row households on their shared drain.'), commit: true, cond: duty('lira'),
          reply: '"The households, then. Tomorrow from nine." She pencils your name on one card only. "One trial, one reservation."', then: s => { C.commit(s, 'mbx_m08', 2); C.remember(s, 'trialDay', G.day(s) + 2); } },
      ] }, true),
    stage('mbx_m08', 1, { text: s => `Go with your trial (${C.decision(s, 'mbx_m08') === 1 ? 'the Watch repair yard, east of the barracks' : 'the east-row lane'}) on day ${trialDay(s) + 1}, between 09:00 and 17:00, and put right the safety oversight you find; a missed day moves it to the next workday`,
      where: s => mine(s) }),
    stage('mbx_m08', 2, { text: s => `Look at the other trial by its result (${C.decision(s, 'mbx_m08') === 1 ? 'the east-row drain' : 'the repair yard\'s rail'}) and ask someone who did it (${C.decision(s, 'mbx_m08') === 1 ? 'Widow Cael, on the east row, by day' : RENN})`,
      where: s => !has('otherTrial')(s) ? theirs(s) : C.decision(s, 'mbx_m08') === 1 ? 'npc:cael' : 'npc:renn',
      talks: [
        { npc: 'cael', label: 'How did the drain job go between the two yards?', cond: both(duty('cael'), s => C.decision(s, 'mbx_m08') === 1 && has('otherTrial')(s), not(s => C.heard(s, 'otherParticipants'))),
          reply: '"Slowly. We had to agree where my side stopped." Cael almost smiles. "The young man next door knew the cover rocks on the north corner; I knew it floods in March. Between us it\'s seated better than the town ever did it. It took the morning and two pots of tea."',
          then: s => C.hear(s, 'otherParticipants') },
        { npc: 'renn', label: 'How did the yard rail go?', cond: both(duty('renn'), s => C.decision(s, 'mbx_m08') === 2 && has('otherTrial')(s), not(s => C.heard(s, 'otherParticipants'))),
          reply: '"Done in fifty minutes. Good work." Renn frowns at the rack. "They moved the lantern hooks to fit the new rail, and the night watch couldn\'t find their lanterns. Nobody told them where things live. Fixed by supper. Fast isn\'t the same as right first time."',
          then: s => C.hear(s, 'otherParticipants') },
      ] }),
    stage('mbx_m08', 3, { text: `Publish a comparison that includes a benefit and a cost of each, with Lira (${LIRA})`, where: 'npc:lira',
      talks: [{ npc: 'lira', label: 'Let\'s write down what each trial was good at, and what it cost.', cond: both(duty('lira'), not(s => C.knows(s, 'trialComparison'))),
        reply: '"Central crew: fast, one signature, one hour; cost, it didn\'t know where things live, and a watch went looking for lanterns. Households: knew the site, and it\'s better seated than ever; cost, a morning, two households\' time, and it only worked because they could agree." Lira pins the card to the hearing board. "Both honest. Neither a verdict."',
        then: s => C.learn(s, 'trialComparison') }] }),
  ],
  reward: s => { C.pay(s, 'mbx_m08', s => C.learn(s, 'repairCredit')); },
  rewardText: 'The trial notes are on the hearing board. You hold one repair-service credit (one small job, once).',
};

const M09: Quest = {
  id: 'mbx_m09', name: 'A Public Accounting', kind: 'main',
  blurb: 'The town hears what was found. Not who is to blame: what is a fact, what is somebody\'s private reason, and what rule the town might choose.',
  available: s => C.open(s) && qDone(s, 'mbx_m08'),
  offer: { npc: 'brannic', label: 'Is the town ready to hear it?', cond: duty('brannic'),
    reply: '"As ready as it gets." Brannic straightens his cuffs. "In the square, by the well, so nobody has to climb stairs. I\'ll chair. You present. Bring facts; leave people\'s private reasons where they belong."' },
  stages: [
    stage('mbx_m09', 0, { text: 'Review the evidence board set up in the square', where: 'mbx_m_hearing' }),
    stage('mbx_m09', 1, { text: `Present the three required findings, with Brannic in the chair (${BRANNIC})`, where: 'npc:brannic',
      talks: [{ npc: 'brannic', label: 'Present the findings to the hearing.', cond: both(duty('brannic'), not(s => C.knows(s, 'findingsPresented'))),
        reply: s => {
          const first = C.decision(s, 'mbx_m08') === 1 ? 'Captain Renn speaks first, about the crew trial' : 'Maren speaks first, for the households\' trial';
          const ev = regionalEvidence(s).map(e => e.firsthand ? `firsthand from ${e.k === 'east' ? 'Ashford' : e.k === 'west' ? 'Fernhollow' : 'Gullhaven'}` : `${e.k === 'east' ? 'Ashford' : e.k === 'west' ? 'Fernhollow' : 'Gullhaven'} read from the public record by the clerk`).join('; ');
          const auditor = auditorSaw(s) === 'read' ? `the supervised read's ${OPEN_ORDERS} open orders` : 'the protocol\'s own questions, transcribed by hand';
          return `${first}. Then you: one, the protocol read a crew reassigned thirty-one years ago as a household's default. Two, it has no form for care, such as the unpaid hour, and so to it that hour never happened. Three, the regions keep their protection working in ways it cannot see (${ev}). As support: ${auditor}. Brannic writes each finding on the board in a single line. Nobody is named as a cause.`;
        },
        then: s => C.learn(s, 'findingsPresented') }] }),
    stage('mbx_m09', 2, { text: `Answer one objection with evidence, or say plainly what isn't known (Aldric, ${ALDRIC}; or Brannic reads Aldric's written objection)`, where: 'npc:aldric',
      talks: [
        { npc: 'aldric', label: 'Your objection, Master Voss?', cond: both(duty('aldric'), not(s => C.knows(s, 'objectionHeard'))),
          reply: '"Who pays for a service everybody needs and some cannot maintain? Forty years I paid. I would like to hear the answer before I hear the rules."',
          then: s => C.learn(s, 'objectionHeard') },
        { npc: 'brannic', label: 'Is there a written objection on file?', cond: both(duty('brannic'), not(s => C.knows(s, 'objectionHeard'))),
          reply: '"From Master Voss, delivered this morning." Brannic reads it aloud: "Who pays for a service everybody needs and some cannot maintain?"',
          then: s => C.learn(s, 'objectionHeard') },
        { npc: 'brannic', label: 'Answer with the evidence: the free crossing and the allocation minimums.', cond: both(duty('brannic'), s => C.knows(s, 'objectionHeard') && !C.knows(s, 'objectionAnswered')),
          reply: s => `"${C.knows(s, 'westDossier') ? 'Fernhollow posted free passage first and paid the road from a capped levy and a contract.' : 'Fernhollow\'s public record shows a road wage paid for a stretch nobody used.'} ${C.knows(s, 'eastDossier') ? 'Ashford wrote its minimum into the allocation and computed it.' : 'Ashford\'s record shows shares still given to a trade that stopped.'} Every option on this board must keep the safety floor whoever pays." Brannic notes: answered with evidence.`,
          then: s => { C.learn(s, 'objectionAnswered'); C.learn(s, 'answeredWithEvidence'); } },
        { npc: 'brannic', label: 'Say plainly: the evidence doesn\'t settle who pays.', cond: both(duty('brannic'), s => C.knows(s, 'objectionHeard') && !C.knows(s, 'objectionAnswered')),
          reply: '"We don\'t know yet. The evidence shows who did the work, not who should pay for it. That\'s for the rules, and every rule on this board must say." Brannic notes: uncertainty admitted. A few people nod; one claps, briefly.',
          then: s => { C.learn(s, 'objectionAnswered'); C.learn(s, 'uncertaintyAdmitted'); } },
      ] }),
    stage('mbx_m09', 3, { text: s => livingCharterSupport(s) || C.knows(s, 'charterPlanned') ? 'Read what each policy would require, on the evidence board' : `Read what each policy would require, on the evidence board; and, since nobody yet stands ready for a Living Charter board, name three accountable roles and a budget from the public records with ${counterText(s)}`,
      where: s => !C.knows(s, 'policiesRead') ? 'mbx_m_hearing' : `npc:${C.clerk(s)}`,
      talks: atCounter({ label: 'Which public roles and budget could a Living Charter board draw on?', cond: s => !livingCharterSupport(s) && !C.knows(s, 'charterPlanned'),
        reply: '"From the public records: a technical member from the Counting House\'s own staff; a consent member chosen by the block mediators; a maintenance member paid from the repair fund, the same line that paid for the forge crew\'s third hour. Budget: the repair fund\'s spare and a board night at the Tankard each season." A card for the board. "Accountable, not volunteered."',
        then: s => C.learn(s, 'charterPlanned') }) }),
    stage('mbx_m09', 4, { text: `Decide what supporting testimony is made public, with Brannic (${BRANNIC})`, where: 'npc:brannic',
      talks: [
        { npc: 'brannic', label: 'What does public testimony mean, for the people involved?', preview: true, cond: duty('brannic'),
          reply: s => `"Only people who gave firsthand accounts and agreed are named. ${regionalEvidence(s).some(e => e.firsthand) ? 'Your regional witnesses said they would stand by their words.' : 'You have no firsthand regional witnesses, so the public records are read in the clerk\'s voice either way.'} Private reasons stay private: the sealed hour stays sealed."` + NOTHING_YET },
        { npc: 'brannic', label: 'And anonymised findings only?', preview: true, cond: duty('brannic'),
          reply: '"Every finding as a plain fact with no names attached. Just as true; less persuasive to some; safer for everyone."' + NOTHING_YET },
        later('brannic', 'Give me a moment.', '"Take it. The town can wait a moment."', duty('brannic')),
        { npc: 'brannic', label: final('Name the consenting firsthand witnesses; keep private reasons private.'), commit: true, cond: duty('brannic'),
          reply: '"Named, where they agreed." He reads the list. "And nothing anybody told you in confidence."', then: s => { C.commit(s, 'mbx_m09', 1); } },
        { npc: 'brannic', label: final('Anonymised findings only.'), commit: true, cond: duty('brannic'),
          reply: '"Facts, no names." He reads them out. The square is quiet, and then not.', then: s => { C.commit(s, 'mbx_m09', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m09', s => C.learn(s, 'fourPolicies')); },
  rewardText: 'The hearing is done. Four policies are explained on the board, each with its costs, and the town can choose.',
};

export const MAIN_QUESTS_C: Quest[] = [M08, M09];

export type MainPropC = 'mbx_m_trialyard' | 'mbx_m_trialrow' | 'mbx_m_hearing';
export function mainPropsC(s: GameState): Record<MainPropC, boolean> {
  const o = C.open(s);
  return { mbx_m_trialyard: o, mbx_m_trialrow: o, mbx_m_hearing: o && (!!s.quests.mbx_m08 || !!s.quests.mbx_m09) };
}
function trialText(s: GameState, id: 'mbx_m_trialyard' | 'mbx_m_trialrow', done: boolean): string {
  if (id === 'mbx_m_trialyard') return done ? 'The Watch repair yard: the tool-rack rail is new and square. The lantern hooks have been moved back to where the night watch expects them, with a chalked note: "ask the watch".'
    : 'The Watch repair yard: a tool rack with a split rail and a row of lantern hooks along it.';
  return done ? 'The east-row lane: the shared drain cover sits flat across the boundary, the north corner packed so it no longer rocks. A tag on the water shut-off at the boundary: "both houses told".'
    : 'The east-row lane: a drain cover straddling two yards, rocking on its north corner.';
}
export function useMainPropC(s: GameState, id: string): string | null {
  if (!C.open(s) || !mainPropsC(s)[id as MainPropC]) return null;
  if (id === 'mbx_m_trialyard' || id === 'mbx_m_trialrow') {
    const d = C.decision(s, 'mbx_m08');
    if (!d) return trialText(s, id, false);
    const ownTrial = id === mine(s);
    if (ownTrial) {
      if (C.knows(s, 'trialSafety')) return trialText(s, id, true);
      if (G.day(s) > trialDay(s) || (G.day(s) === trialDay(s) && G.hour(s) >= 17)) {
        C.remember(s, 'trialDay', (G.hour(s) < 9 ? G.day(s) : G.day(s) + 1) + 1);   // one reservation, moved to the next workday
        return `The trial day passed without you. Nothing was left half-done: the job card is simply moved to day ${trialDay(s) + 1}, 09:00.`;
      }
      if (!trialOpen(s)) return `${trialText(s, id, false)} The trial starts at 09:00 on day ${trialDay(s) + 1}.`;
      C.learn(s, 'trialSafety');
      return d === 1 ? 'You go with the works crew. They have the rail off in minutes. Then you notice the ladder: its feet stand on the yard\'s drain grate. You ask them to move it to the flagstones; they do, with a grunt and a thank-you. One safety oversight, put right. The rail is up in under the hour.'
        : 'You go with the east-row households. Agreeing where one yard stops takes most of the morning. Before anyone lifts the cover you notice nobody has tagged the water shut-off at the boundary; you tag it and both households are told. One safety oversight, put right. The cover goes down by early afternoon.';
    }
    if (G.day(s) < trialDay(s) || (G.day(s) === trialDay(s) && G.hour(s) < 17)) return trialText(s, id, false) + ' This trial runs on its own, on the same day as yours.';
    C.gain(s, 'otherTrial', C.PROV.mark);
    return trialText(s, id, true);
  }
  if (id === 'mbx_m_hearing') {
    C.gain(s, 'evidenceBoard', C.PROV.posted);
    const parts = ['The evidence board in the square, short enough to read standing up.'];
    parts.push('Findings: a reassigned crew read as a household\'s default; care that no form can record; three regions that keep things working in ways the protocol cannot see.');
    if (C.knows(s, 'trialComparison')) parts.push('Trial notes: central crew fast, missed where things live; households knew the site, took a morning and needed agreement.');
    parts.push('Regional evidence: ' + regionalEvidence(s).map(e => `${e.k}: ${e.firsthand ? 'firsthand' : 'public record'}`).join(', ') + '.');
    if (s.quests.mbx_m09 && K.at(s, 'mbx_m09', 3) || C.knows(s, 'policiesRead')) {
      if (s.quests.mbx_m09?.state === 'active') C.learn(s, 'policiesRead');
      parts.push(`What each would require. ${POLICIES.map(p => `${p.name}: ${p.text}`).join(' ')} ${CHARTER_FLOOR}`);
      if (C.knows(s, 'charterPlanned')) parts.push('A planning card: "Living Charter board: technical, consent and maintenance members drawn from public roles; budget from the repair fund\'s spare."');
    }
    return parts.join(' ');
  }
  return null;
}
export function mainTickC(s: GameState) {
  if (C.knows(s, 'trialComparison') && s.quests.mbx_m08?.state === 'done') C.show(s, 'm08', 'People stand at the hearing board reading the two trial notes. An argument starts about lanterns and drains, and stays good-natured.');
  if (C.decision(s, 'mbx_m09') && G.day(s) > C.decidedDay(s, 'mbx_m09') && G.hour(s) >= 8) C.show(s, 'm09', C.decision(s, 'mbx_m09') === 1
    ? 'Around the well, people quote the witnesses by name, and the witnesses don\'t seem to mind. The four policies are the only thing anyone talks about.'
    : 'Around the well, people argue the findings without naming anybody. The four policies are the only thing anyone talks about.');
}
