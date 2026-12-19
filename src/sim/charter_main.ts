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
