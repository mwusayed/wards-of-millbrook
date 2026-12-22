// The Charter of the Living: the first slice (N02/N03): mbx_m01, mbx_m02, mbx_t01, mbx_t02, mbx_s01. Original text,
// written for this game. Quest data uses the game's own model (story.ts Quest/Stage/TalkOpt); all expansion state goes
// through the adapter in ./charter. Every scene sits at a public place in the speaker's working hours (C.HOURS).
//
// How a stage completes: actions (a conversation, using a world object) only change facts the player holds: evidence,
// knowledge, claims heard. settle() turns those into objective events for the stage the quest is on, once, and a stage
// is done when all its objective events are recorded. settle() runs at every quest update and whenever a stage begins,
// so something the player looked at earlier counts as soon as the quest reaches it, and nothing counts from merely
// walking into a place. Decision stages are done by a commitment (C.commit), which is written once.
import type { Quest } from './story';
import * as K from './charter_kit';
import { N04_QUESTS, n04Props, useN04Prop, n04Tick } from './charter_n04';
import { LIRA_QUESTS, liraProps, useLiraProp, liraTick, watchOffer, watchCycle, routeHint } from './charter_lira';
import { CARE_QUESTS, careProps, useCareProp, careTick } from './charter_care';
import { YARA_QUESTS, yaraProps, useYaraProp, yaraBoardText, yaraTick } from './charter_yara';
import { RENN_QUESTS, rennProps, useRennProp, rennTick } from './charter_renn';
import { FENN_QUESTS, fennProps, useFennProp, fennNoticeText, fennRosterText, fennTick } from './charter_fenn';
import { VILLAGE_QUESTS, villageProps, useVillageProp, villageNoticeText, villageTick } from './charter_village';
import { EAST_QUESTS, eastProps, useEastProp, eastTick } from './charter_east';
import { WEST_QUESTS, westProps, useWestProp, westTick } from './charter_west';
import { COAST_QUESTS, coastProps, useCoastProp, coastTick } from './charter_coast';
import { MAIN_QUESTS_A, mainPropsA, useMainPropA, mainTickA, MAIN_QUESTS_B, mainPropsB, useMainPropB, mainTickB, MAIN_QUESTS_C, mainPropsC, useMainPropC, mainTickC } from './charter_main';
import { WORK_QUESTS, workProps, useWorkProp, workTick } from './charter_work';
export { hazardWanted, hazardDown, hazardRetreat, K03_SITE, K03_TAG } from './charter_work';
import { FINALE_QUESTS, finaleProps, useFinaleProp, finaleTick, faultText, morningBoard, regionalFollowUp, dutiesBoard } from './charter_finale';
export { projectionWanted, projectionDown, projectionCheckpoint, closingOptions, chooseClosing, JUNCTION, PROJECTION_PARTS, endingRecord, policy } from './charter_finale';
export { watchOffer, watchCycle, routeHint };
import type { GameState } from './state';
import * as G from './state';
import * as B from './balance';
import * as C from './charter';

/** What is actually true in the slice (constants, never saved). The player's knowledge of them is C.knows(). */
export const FACTS = {
  receiptIsReplay: 'The receipt is the ward protocol reading back a repair order that was never closed. It is not a bill.',
  noDebt: 'Nobody can bill the player for the house: the debt was cleared and ruled off.',
  thirdHour: 'The third hour of the forge repair shift was spent getting an injured worker to Yara. It was worked, and it is owed.',
  marginNamesWorker: 'The margin of the well-winch note names the carpenter who rehung the winch: "H.", on the 14th.',
  duplicateCredit: 'Sera\'s second credit is a copying error: the second clerk copied the first entry instead of the delivery slip.',
  breadForShelf: 'Bram\'s loaf and Dorran\'s shelf repair were a fair trade that nobody wrote down.',
} as const;

const { stage, has, duty, both, not, qDone, atCounter, clerkName, counterText, final, NOTHING_YET, at } = K;

/** mbx_m02's pinned-up shift. Builds up to 0.9.10 kept it as 'timeline', an id mbx_ya01 wrote too (so the remedy story
 *  first meant M02 could never finish); an old save's entry still counts, told apart by how it was held. */
const shiftPosted = (s: GameState) => C.evidence(s, 'shiftTimeline') > 0 || C.evidence(s, 'timeline') === C.PROV.posted;

// ───────────── objectives ─────────────
K.objectives([
  { id: 'mbx_m01_read', q: 'mbx_m01', st: 0, holds: has('receipt') },
  { id: 'mbx_m01_seal', q: 'mbx_m01', st: 1, holds: s => has('receipt')(s) && C.knows(s, 'noticeSeal'),
    line: () => 'The seal on the receipt matches the old maintenance notice under the contract board: a ward-ring with a ledger line through it.' },
  { id: 'mbx_m01_registered', q: 'mbx_m01', st: 2, holds: s => C.knows(s, 'receiptIsReplay') },
  { id: 'mbx_m02_wage', q: 'mbx_m02', st: 0, holds: has('wage') },
  { id: 'mbx_m02_tools', q: 'mbx_m02', st: 0, holds: has('tools') },
  { id: 'mbx_m02_hour', q: 'mbx_m02', st: 1, holds: has('hour') },
  { id: 'mbx_m02_timeline', q: 'mbx_m02', st: 2, holds: s => shiftPosted(s) },
  { id: 'mbx_t01_orig', q: 'mbx_t01', st: 0, holds: has('winchNote') },
  { id: 'mbx_t01_mark', q: 'mbx_t01', st: 0, holds: has('toolMark') },
  { id: 'mbx_t01_return', q: 'mbx_t01', st: 1, holds: s => C.knows(s, 'marginNamesWorker') },
  { id: 'mbx_t02_rec', q: 'mbx_t02', st: 0, holds: s => C.knows(s, 'duplicateCredit') },
  { id: 'mbx_t02_sera', q: 'mbx_t02', st: 1, holds: s => C.heard(s, 'seraLampOil') },
  { id: 'mbx_t02_claim', q: 'mbx_t02', st: 1, holds: s => C.heard(s, 'watchOilClaim') },
  { id: 'mbx_s01_entry', q: 'mbx_s01', st: 0, holds: has('breadEntry') },
  { id: 'mbx_s01_shelf', q: 'mbx_s01', st: 0, holds: has('shelfMark') },
  { id: 'mbx_s01_bram', q: 'mbx_s01', st: 1, holds: s => C.heard(s, 'bramSquare') },
  { id: 'mbx_s01_dorran', q: 'mbx_s01', st: 1, holds: s => C.heard(s, 'dorranSquare') },
]);
export const objectiveIds = K.objectiveIds;
export const settle = K.settle;
// ───────────── mbx_m01: A Receipt for Warmth ─────────────
const M01: Quest = {
  id: 'mbx_m01', name: 'A Receipt for Warmth', kind: 'main', auto: true,
  blurb: 'The wards are settled and the house is yours. So why is there a receipt by the hearth?',
  startLog: 'The hearth is slow to catch this morning. A folded receipt sits on the stone beside it, dry, though nobody brought it in.',
  available: s => C.open(s) && C.freeSince(s) > 0 && G.day(s) > C.freeSince(s) && G.hour(s) >= 6,
  stages: [
    stage('mbx_m01', 0, { text: 'Read the receipt by the hearth at home', where: 'mbx_receipt',
      talks: atCounter({ label: 'Is there a filed copy of an old repair receipt for my house?', cond: not(has('receipt')),
        reply: s => `"Repairs were filed twice, in those days." ${clerkName(s)} finds the copy and stamps today's date across the top: a hearth flue relined at Ysolde Hale's stone house, twenty-two years ago. The worker's line is blank.`,
        then: s => { C.gain(s, 'receipt', C.PROV.duplicate); } }) }),
    stage('mbx_m01', 1, { text: 'Compare the receipt\'s seal with the old maintenance notice under the contract board', where: 'mbx_notice' }),
    stage('mbx_m01', 2, { text: s => `Ask ${counterText(s)} to register the receipt`, where: s => `npc:${C.clerk(s)}`,
      talks: atCounter({ label: 'This receipt came with no worker\'s name. Will you register it?',
        reply: s => C.tolanHere(s)
          ? '"That form was withdrawn before I was born." Tolan holds it to the window. "It is not asking you for money. The ward protocol behind it was never told the job was finished, so it keeps reading the order back. It wants to know who did the work." He writes it in the anomalies book.'
          : `"A municipal repair form. They stopped issuing those years ago." ${clerkName(s)} enters it in the anomalies book. "It is replaying an old order, not billing you. Nobody can bill you for that house now."`,
        then: s => { C.learn(s, 'receiptIsReplay'); C.learn(s, 'noDebt'); } }) }),
    stage('mbx_m01', 3, { text: 'Decide where the receipt is kept', where: s => `npc:${C.clerk(s)}`,
      talks: [
        ...atCounter({ label: 'What happens if I keep it at home and file a copy?', preview: true,
          reply: '"The receipt stays in your drawer and a copy goes in the public file. Anyone who wants the paper itself has to ask you."' + NOTHING_YET }),
        ...atCounter({ label: 'What happens if it goes into public custody?', preview: true,
          reply: '"It stays here, in the strongbox, and anyone with a reason can inspect it at this counter. You keep a certified copy."' + NOTHING_YET }),
        ...atCounter({ label: final('Keep it at home. File a copy.'), commit: true,
          reply: '"Copy filed." A stamp, a line in the book. "Mind the drawer."',
          then: s => { C.commit(s, 'mbx_m01', 1, s => G.log(s, 'Back home, the hearth catches at the first spark.', 'good')); } }),
        ...atCounter({ label: final('Place it in public custody.'), commit: true,
          reply: '"Into the strongbox, then." The receipt goes in; a certified copy comes back across the counter.',
          then: s => { C.commit(s, 'mbx_m01', 2, s => G.log(s, 'Back home, the hearth catches at the first spark.', 'good')); } }),
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m01', s => C.learn(s, 'anomaliesBook')); },
  rewardText: 'The Counting House will show you its anomalies book now.',
};

// ───────────── mbx_m02: The Unpaid Hour ─────────────
const M02: Quest = {
  id: 'mbx_m02', name: 'The Unpaid Hour', kind: 'main', auto: true,
  blurb: 'The forge bell keeps calling a repair crew back for an hour that, by the book, nobody worked.',
  startLog: 'Dorran\'s forge bell rings at an odd hour and keeps ringing. Brannic sends word: the ward protocol has ordered an old repair shift worked again.',
  available: s => C.open(s) && qDone(s, 'mbx_m01') && G.day(s) > (s.quests.mbx_m01?.doneDay ?? 0) && G.hour(s) >= 6,
  stages: [
    stage('mbx_m02', 0, { text: 'Get the wage entry from Brannic (ledger desk, 08:00–17:00) and the tool checkout from Dorran (forge, 07:00–18:00)',
      where: s => has('wage')(s) ? 'npc:dorran' : 'npc:brannic',
      talks: [
        { npc: 'brannic', label: 'Can I see the wage entry for that repair shift?', cond: both(duty('brannic'), not(has('wage'))),
          reply: '"Two hours, signed, paid." Brannic turns the book so you can copy the line. "The protocol wants a third. Somebody always wants a third."',
          then: s => { C.gain(s, 'wage', C.PROV.ledger); } },
        { npc: 'dorran', label: 'What does your tool checkout say for that shift?', cond: both(duty('dorran'), not(has('tools'))),
          reply: '"Three hours on the chit. Tools out at noon, back at three." Dorran wipes his hands. "The book says two. One of them is wrong, and it isn\'t my chit."',
          then: s => { C.gain(s, 'tools', C.PROV.ledger); } },
      ] }),
    stage('mbx_m02', 1, { text: s => C.knows(s, 'gateSource') ? 'Ask Sergeant Vole for the gate log of that afternoon (the South Gate, on the night watch from 17:30 to 10:00), or ask Yara after all (her market table, 12:00–18:00)' : 'Find out where the third hour went: ask Yara for times without names (her market table, 12:00–18:00)',
      where: s => C.knows(s, 'gateSource') ? 'npc:vole' : 'npc:yara',
      talks: [
        { npc: 'yara', label: 'Could you say how long someone was with you that day, without saying who?', cond: duty('yara'),
          reply: '"I can tell you when a person came in hurt and when they walked out. I won\'t tell you who." She writes two times and nothing else. "That\'s all a ledger needs."',
          then: s => { C.gain(s, 'hour', C.PROV.statement); } },
        { npc: 'yara', label: 'I\'d rather not ask about anyone\'s treatment at all.', cond: both(duty('yara'), not(s => C.knows(s, 'gateSource'))),
          reply: '"Then don\'t." She almost smiles. "The South Gate logs every crew that goes out and comes back. Vole keeps it, and there are no patients in his book."',
          then: s => C.learn(s, 'gateSource') },
        { npc: 'vole', label: 'Does the gate log show the repair crew that afternoon?', cond: both(duty('vole'), s => C.knows(s, 'gateSource')),
          reply: '"Out at noon, back at three." Vole runs a thick finger down the page. "Somebody stopped on the road. The log doesn\'t say why. Logs never do."',
          then: s => { C.gain(s, 'hour', C.PROV.gateLog); } },
      ] }),
    stage('mbx_m02', 2, { text: 'Pin the shift, hour by hour, on the old notice under the contract board', where: 'mbx_notice' }),
    stage('mbx_m02', 3, { text: 'Take the correction to Brannic (ledger desk, 08:00–17:00) and decide how it is published', where: 'npc:brannic',
      talks: [
        { npc: 'brannic', label: 'What happens if the correction is published?', preview: true, cond: duty('brannic'),
          reply: '"The board gets one line: third hour spent helping an injured worker; worked and owed. No names. People will read it, and talk."' + NOTHING_YET },
        { npc: 'brannic', label: 'And if the supporting note is sealed?', preview: true, cond: duty('brannic'),
          reply: '"The hour is posted as worked and the reason stays in my drawer. Fewer questions. Fewer people learn why it mattered."' + NOTHING_YET },
        { npc: 'brannic', label: final('Publish the correction with a general explanation.'), commit: true, cond: duty('brannic'),
          reply: '"Posted." He blots the line. "That bell should stop now."',
          then: s => { C.commit(s, 'mbx_m02', 1, s => { C.learn(s, 'thirdHour'); G.log(s, 'Across the square, the forge bell rings once more and stops.', 'good'); }); } },
        { npc: 'brannic', label: final('Post the hour and seal the supporting note.'), commit: true, cond: duty('brannic'),
          reply: '"Posted, and sealed." The note goes into an envelope with his mark across the fold. "That bell should stop now."',
          then: s => { C.commit(s, 'mbx_m02', 2, s => G.log(s, 'Across the square, the forge bell rings once more and stops.', 'good')); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m02', s => C.fee(s, B.MBX_FEE_M02)); },
  rewardText: `Brannic pays you ${B.MBX_FEE_M02} crowns for the day's questions: courier rates (a town courier notice pays 22–31).`,
};

// ───────────── mbx_t01: The Correct Copy (Tolan) ─────────────
const T01: Quest = {
  id: 'mbx_t01', name: 'The Correct Copy', kind: 'side',
  blurb: 'Tolan copied a maintenance note neatly and left out an untidy margin. The margin named the person who did the work.',
  available: s => C.open(s) && qDone(s, 'mbx_m01') && C.tolanHere(s),
  offer: { npc: 'tolan', label: 'You look like a man with a page that bothers him.', cond: duty('tolan'),
    reply: '"I made a fair copy of the well-winch note. Clean, official. I left out a scrawl in the margin because it looked like nothing." He slides the copy over. "The protocol keeps sending the same carpenter back to that winch. I think the scrawl was her name."' },
  stages: [
    stage('mbx_t01', 0, { text: 'Compare Tolan\'s copy with the original in Brannic\'s ledger (08:00–17:00), and look for a dated mark under the town well\'s winch',
      where: s => has('winchNote')(s) ? 'mbx_toolmark' : 'npc:brannic',
      talks: [{ npc: 'brannic', label: 'May I see the original well-winch note?', cond: both(duty('brannic'), not(has('winchNote'))),
        reply: '"Margins are where the truth goes to hide." Brannic shows you the original. In the margin, cramped: "winch rehung, H. — 14th".',
        then: s => { C.gain(s, 'winchNote', C.PROV.ledger); } }] }),
    stage('mbx_t01', 1, { text: 'Bring both back to Tolan (Counting House counter, 07:00–19:00)', where: 'npc:tolan',
      talks: [{ npc: 'tolan', label: 'Here is the original, and the mark under the winch matches its margin.', cond: duty('tolan'),
        reply: '"The fourteenth, and an H." Tolan lays the two pages side by side and is quiet for a while. "I copied what looked official. That is not the same as copying what is true."',
        then: s => C.learn(s, 'marginNamesWorker') }] }),
    stage('mbx_t01', 2, { text: 'Decide how the record is corrected', where: 'npc:tolan',
      talks: [
        { npc: 'tolan', label: 'What would it mean if you amend it yourself?', preview: true, cond: duty('tolan'),
          reply: '"My hand, my line, my initials on the correction. Anyone who looks will see that I made the error and fixed it."' + NOTHING_YET },
        { npc: 'tolan', label: 'And if I sign the correction beside you?', preview: true, cond: duty('tolan'),
          reply: '"Two names on it. Then it says the error was found, not only confessed."' + NOTHING_YET },
        { npc: 'tolan', label: final('Amend it in your own hand.'), commit: true, cond: duty('tolan'),
          reply: '"Done." The new line has the margin\'s name in it, and his initials. "Thank you for not making a show of it."',
          then: s => { C.commit(s, 'mbx_t01', 1); } },
        { npc: 'tolan', label: final('I\'ll co-sign the correction beside you.'), commit: true, cond: duty('tolan'),
          reply: 'You sign under his line. Tolan blots both signatures carefully, as if they might run into each other.',
          then: s => { C.commit(s, 'mbx_t01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_t01', s => C.fee(s, B.MBX_FEE_T01)); },
  rewardText: `Tolan pays you ${B.MBX_FEE_T01} crowns: the Counting House rate for one correct ledger entry.`,
};

// ───────────── mbx_t02: An Error in Someone's Favor (Tolan) ─────────────
const T02: Quest = {
  id: 'mbx_t02', name: 'An Error in Someone\'s Favor', kind: 'side',
  blurb: 'A duplicated credit makes Sera\'s store look in surplus, and leaves another service looking unpaid.',
  available: s => C.open(s) && qDone(s, 'mbx_t01') && C.tolanHere(s),
  offer: { npc: 'tolan', label: 'Anything else the margins are hiding?', cond: duty('tolan'),
    reply: '"The opposite, this time: a credit entered twice, in Sera\'s favour. She has already planned what to buy with it." He rubs his eyes. "Correcting it is easy. Correcting it without leaving someone short is the work."' },
  stages: [
    stage('mbx_t02', 0, { text: 'Go through the two entries with Tolan (Counting House counter, 07:00–19:00)', where: 'npc:tolan',
      talks: [{ npc: 'tolan', label: 'Show me the two entries.', cond: duty('tolan'),
        reply: '"Same amount, same day, two hands." You find it together: the second clerk copied the first entry instead of the delivery slip. One credit is real. One never happened.',
        then: s => C.learn(s, 'duplicateCredit') }] }),
    stage('mbx_t02', 1, { text: 'Hear what Sera planned to buy (her store, 07:00–19:00), and read the unpaid claim pinned under the old notice by the contract board',
      where: s => C.heard(s, 'seraLampOil') ? 'mbx_notice' : 'npc:sera',
      talks: [{ npc: 'sera', label: 'About the credit on your account: what was it going to buy?', cond: both(duty('sera'), not(s => C.heard(s, 'seraLampOil'))),
        reply: '"Lamp oil. A winter\'s worth, before the price goes up." Sera folds her arms. "I didn\'t make the mistake. I\'d rather not be the one who pays for it."',
        then: s => C.hear(s, 'seraLampOil') }] }),
    stage('mbx_t02', 2, { text: 'Decide how Tolan corrects it (you need not pay anything)', where: 'npc:tolan',
      talks: [
        { npc: 'tolan', label: 'What would a staged settlement look like?', preview: true, cond: duty('tolan'),
          reply: '"Sera repays the false credit from her ordinary takings over three weeks, and her lamp oil comes in two deliveries instead of one."' + NOTHING_YET },
        { npc: 'tolan', label: 'And a supply transfer?', preview: true, cond: duty('tolan'),
          reply: '"The Watch\'s unpaid oil and Sera\'s order become one approved delivery. Nobody is short, and the books show both."' + NOTHING_YET },
        { npc: 'tolan', label: final('Stage the settlement from her ordinary takings.'), commit: true, cond: duty('tolan'),
          reply: '"Three weeks, two deliveries, one honest book." He writes it, then a line underneath: what each change means, and for whom.',
          then: s => { C.commit(s, 'mbx_t02', 1); } },
        { npc: 'tolan', label: final('Arrange one approved supply transfer.'), commit: true, cond: duty('tolan'),
          reply: '"One delivery, two entries." He writes it, then a second line: who receives what, and when.',
          then: s => { C.commit(s, 'mbx_t02', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_t02', s => { s.inventory.bandage++; }); },
  rewardText: 'Sera puts a bandage in your hand on your way out. "Courtesy. Once."',
};

// ───────────── mbx_s01: The Six-Crown Loaf ─────────────
const S01: Quest = {
  id: 'mbx_s01', name: 'The Six-Crown Loaf', kind: 'side',
  blurb: 'An old bread account shows a loaf unpaid. Bram remembers a delivery; Dorran remembers mending his shelf in return.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'bram', label: 'You\'re frowning at your stall.', cond: duty('bram'),
    reply: '"The protocol\'s put a loaf on my account from years back. Six crowns, unpaid. I remember the loaf." He slaps the shelf behind him. "Dorran remembers fixing this shelf. Neither of us remembers anyone saying that made us square."' },
  stages: [
    stage('mbx_s01', 0, { text: 'Read the bread entry in Brannic\'s ledger (08:00–17:00) and look at the mended shelf at Bram\'s stall',
      where: s => has('breadEntry')(s) ? 'mbx_shelf' : 'npc:brannic',
      talks: [{ npc: 'brannic', label: 'Is there an old bread entry for Bram, six crowns?', cond: both(duty('brannic'), not(has('breadEntry'))),
        reply: '"One loaf, six crowns, the year of the flood. Marked delivered, never marked paid." He taps a floury thumbprint on the page. "Somebody touched this with dough on his hands."',
        then: s => { C.gain(s, 'breadEntry', C.PROV.ledger); } }] }),
    stage('mbx_s01', 1, { text: 'Ask Bram (his stall, 06:00–20:00) and Dorran (the forge, 07:00–18:00) whether the shelf settled the price',
      where: s => C.heard(s, 'bramSquare') ? 'npc:dorran' : 'npc:bram',
      talks: [
        { npc: 'bram', label: 'Did the shelf settle the loaf?', cond: both(duty('bram'), not(s => C.heard(s, 'bramSquare'))),
          reply: '"He fixed it the week after I gave him the loaf." Bram shrugs. "If you\'d asked me then, I\'d have said yes. Nobody asked."',
          then: s => C.hear(s, 'bramSquare') },
        { npc: 'dorran', label: 'Did mending Bram\'s shelf pay for a loaf?', cond: both(duty('dorran'), not(s => C.heard(s, 'dorranSquare'))),
          reply: '"That was the deal, more or less. More, if you count the bracket I made." Dorran snorts. "Six crowns for a loaf. Bram\'s prices have always been brave."',
          then: s => C.hear(s, 'dorranSquare') },
      ] }),
    stage('mbx_s01', 2, { text: 'Tell Brannic how the old account should stand (ledger desk, 08:00–17:00)', where: 'npc:brannic',
      talks: [
        { npc: 'brannic', label: 'What if we record it as a barter?', preview: true, cond: duty('brannic'),
          reply: '"Then the line reads: settled in kind, shelf repaired, with both their marks. The protocol counts it paid."' + NOTHING_YET },
        { npc: 'brannic', label: 'And if we close it as it stands, with a note?', preview: true, cond: duty('brannic'),
          reply: '"The account stays as it is, with a note from both of them explaining it. The protocol stops asking because a person has answered."' + NOTHING_YET },
        { npc: 'brannic', label: final('Record the barter: a loaf for a mended shelf.'), commit: true, cond: duty('brannic'),
          reply: '"Settled in kind." He writes it in and leaves a space for two marks.',
          then: s => { C.commit(s, 'mbx_s01', 1); } },
        { npc: 'brannic', label: final('Close it as it stands, with a joint note.'), commit: true, cond: duty('brannic'),
          reply: '"Closed, with a note." The note is short. Most of it is Dorran\'s opinion of the price.',
          then: s => { C.commit(s, 'mbx_s01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_s01', s => { s.inventory.bread++; }); },
  rewardText: 'Bram presses a loaf on you. "Shared. Don\'t tell Dorran."',
};

export const CHARTER_QUESTS: Quest[] = [M01, M02, T01, T02, S01, ...N04_QUESTS, ...LIRA_QUESTS, ...CARE_QUESTS, ...YARA_QUESTS, ...RENN_QUESTS, ...FENN_QUESTS, ...VILLAGE_QUESTS, ...EAST_QUESTS, ...WEST_QUESTS, ...COAST_QUESTS, ...MAIN_QUESTS_A, ...MAIN_QUESTS_B, ...MAIN_QUESTS_C, ...FINALE_QUESTS, ...WORK_QUESTS];

// ───────────── world objects ─────────────
/** The expansion's world objects (staged by the renderer in N03): whether each is there now. */
export type CharterProp = 'mbx_receipt' | 'mbx_notice' | 'mbx_toolmark' | 'mbx_shelf' | 'mbx_worksheet' | 'mbx_backlog'
  | 'mbx_wetdip' | 'mbx_restlog' | 'mbx_instrument' | 'mbx_shelterbench' | 'mbx_maptable' | 'mbx_drain' | 'mbx_mapboard'
  | 'mbx_chapel_board' | 'mbx_qr_door' | 'mbx_donation' | 'mbx_herb_bench' | 'mbx_dryrack'
  | 'mbx_roster' | 'mbx_lamp' | 'mbx_lookout' | 'mbx_wicket'
  | 'mbx_crewslate' | 'mbx_mealcrate' | 'mbx_splitcrate' | 'mbx_fennslate'
  | 'mbx_chair' | 'mbx_songsheet' | 'mbx_awning' | 'mbx_grindcorner' | 'mbx_wellhook' | 'mbx_coatpeg' | 'mbx_drillnotice'
  | 'mbx_eg_mount' | 'mbx_eg_gauge' | 'mbx_eg_sluice' | 'mbx_eg_lane' | 'mbx_eg_board'
  | 'mbx_wr_culvert' | 'mbx_wr_detour' | 'mbx_wr_cart' | 'mbx_wr_trestle' | 'mbx_wr_cert' | 'mbx_wr_board'
  | 'mbx_co_bell' | 'mbx_co_board' | 'mbx_co_locker' | 'mbx_co_sea' | 'mbx_co_inland'
  | 'mbx_m_stone' | 'mbx_m_switch' | 'mbx_m_divboard' | 'mbx_m_branches' | 'mbx_m_sluice' | 'mbx_m_upstream' | 'mbx_m_ford'
  | 'mbx_m_archive' | 'mbx_m_protocol' | 'mbx_m_ledgers'
  | 'mbx_m_trialyard' | 'mbx_m_trialrow' | 'mbx_m_hearing'
  | 'mbx_f_junction' | 'mbx_m_home'
  | 'mbx_k_clue1' | 'mbx_k_clue2' | 'mbx_k_site';
export function charterProps(s: GameState): Record<CharterProp, boolean> {
  const open = C.open(s);
  return {
    mbx_receipt: open && s.quests.mbx_m01?.state === 'active' && s.quests.mbx_m01.stage === 0 && !has('receipt')(s),
    mbx_notice: open, mbx_toolmark: open, mbx_shelf: open,
    ...n04Props(s), ...liraProps(s), ...careProps(s), ...yaraProps(s), ...rennProps(s), ...fennProps(s), ...villageProps(s), ...eastProps(s), ...westProps(s), ...coastProps(s), ...mainPropsA(s), ...mainPropsB(s), ...mainPropsC(s), ...finaleProps(s), ...workProps(s),
  };
}
/** Using one of those objects: changes only facts the player holds, and returns what they see (null: nothing there). */
export function useCharterProp(s: GameState, id: string): string | null {
  if (!C.open(s)) return null;
  { const wt = useWorkProp(s, id); if (wt) return wt; }                                 // N10: a public-work job pointing at this object
  { const ft = faultText(s, id); if (ft) return ft; }                                   // M11: three objects in their fault form
  if (id === 'mbx_m_hearing') { const t = morningBoard(s) ?? dutiesBoard(s); if (t) return t; }   // M12, then M10
  if (id === 'mbx_m_ledgers') { const t = regionalFollowUp(s); if (t) return t; }               // M12
  if (id === 'mbx_worksheet' || id === 'mbx_backlog') return useN04Prop(s, id);
  if (id in liraProps(s)) return useLiraProp(s, id);
  if (id === 'mbx_chapel_board') { const a = useCareProp(s, id), b = yaraBoardText(s); return a && b ? `${a} ${b}` : a ?? b; }
  if (id in careProps(s)) return useCareProp(s, id);
  if (id in yaraProps(s)) return useYaraProp(s, id);
  if (id === 'mbx_roster') { const a = useRennProp(s, id), b = fennRosterText(s); return a && b ? `${a} ${b}` : a ?? b; }
  if (id in rennProps(s)) return useRennProp(s, id);
  if (id in fennProps(s)) return useFennProp(s, id);
  if (id in villageProps(s)) return useVillageProp(s, id);
  if (id in eastProps(s)) return useEastProp(s, id);
  if (id in westProps(s)) return useWestProp(s, id);
  if (id in coastProps(s)) return useCoastProp(s, id);
  if (id in mainPropsA(s)) return useMainPropA(s, id);
  if (id in mainPropsB(s)) return useMainPropB(s, id);
  if (id in mainPropsC(s)) return useMainPropC(s, id);
  if (id in finaleProps(s)) return useFinaleProp(s, id);
  if (id === 'mbx_receipt') {
    if (!charterProps(s).mbx_receipt) return null;
    C.gain(s, 'receipt', C.PROV.original);
    return 'A municipal repair receipt: hearth flue relined at Ysolde Hale\'s stone house, twenty-two years ago. The worker\'s line is blank. In the margin, in your aunt\'s small hand: "done properly. Ask who."';
  }
  if (id === 'mbx_notice') {
    C.learn(s, 'noticeSeal'); C.hear(s, 'watchOilClaim');
    if (at(s, 'mbx_m02', 2) && has('wage')(s) && has('tools')(s) && has('hour')(s) && !shiftPosted(s) && C.gain(s, 'shiftTimeline', C.PROV.posted)) {
      const src = C.evidence(s, 'hour') === C.PROV.gateLog ? 'the gate log' : 'Yara\'s times';
      return `You pin the shift up, hour by hour: tools out at noon (Dorran's chit), two hours paid (Brannic's book), back at three (${src}). Laid out in a row, the missing hour was plainly worked.`;
    }
    const more: string[] = [];
    if (C.decision(s, 'mbx_m02') === 1) more.push('Pinned above it, Brannic\'s correction: "Third hour of the forge repair shift spent helping an injured worker. Worked, and owed."');
    if (C.decision(s, 'mbx_m02') === 2) more.push('Pinned above it, in Brannic\'s hand: "Forge repair shift: three hours worked." Nothing else.');
    if (C.decision(s, 'mbx_m02') === 1 && C.shown(s, 'm02')) more.push('Under the correction, a scrap in another hand: "My hour at the bridge was never counted either."');
    if (C.decision(s, 'mbx_m01') === 2 && C.shown(s, 'm01')) more.push('A slip at the bottom: "Original repair receipt in public custody at the Counting House. Ask at the counter."');
    const fenn = fennNoticeText(s); if (fenn) more.push(fenn);
    const courier = villageNoticeText(s); if (courier) more.push(courier);
    return ['An old maintenance notice, pinned to the post of the contract board: a ward-ring seal with a ledger line through it, and a list of repairs nobody signed for. Tucked beneath it, a claim in the Watch\'s hand: "Lamp oil for the South Gate, delivered, not paid."', ...more].join(' ');
  }
  if (id === 'mbx_toolmark') {
    C.gain(s, 'toolMark', C.PROV.mark);
    const after = C.decision(s, 'mbx_t01') && C.shown(s, 't01') ? (C.decision(s, 'mbx_t01') === 1 ? ' Beside it, a fresh mark: "checked, T."' : ' Beside it, a fresh mark: "checked, T., and a witness".') : '';
    return 'Under the bracket of the well winch, cut small into the timber: "H. 14". A carpenter\'s mark and a day.' + after;
  }
  if (id === 'mbx_shelf') {
    C.gain(s, 'shelfMark', C.PROV.mark);
    const after = C.decision(s, 'mbx_s01') && C.shown(s, 's01') ? (C.decision(s, 'mbx_s01') === 1 ? ' A second shelf hangs above it now, on the same bracket.' : ' A joint note is pinned to the post beside it: two marks, and the word "brave" underlined.') : '';
    return 'At the end of Bram\'s stall, the bread shelf hangs on a forged bracket stamped with Dorran\'s mark. Under the shelf, an old floury handprint on the plank.' + after;
  }
  return null;
}

// ───────────── tick ─────────────
/** Runs at every quest update (story.ts updateQuests): notes free play, records objective events, closes Tolan's
 *  corrections if he has left, and shows each commitment's later consequence once, from the next morning on. */
export function charterTick(s: GameState) {
  if (!C.open(s)) return;
  C.noteFreePlay(s);
  settle(s);
  // Tolan's corrections need Tolan until their decision is made; after it, what is left is readable in public
  if (!C.tolanHere(s)) for (const q of CHARTER_QUESTS.filter(q => /^mbx_t0[1-4]$/.test(q.id))) {
    const p = s.quests[q.id]; if (p?.state !== 'active' || C.decision(s, q.id) > 0) continue;
    p.state = 'failed'; p.doneDay = G.day(s);
    G.log(s, `${q.name}: Tolan has left the Counting House. His correction stays unfinished.`, 'info');
  }
  const later = (q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
  if (later('mbx_m01')) C.show(s, 'm01', C.decision(s, 'mbx_m01') === 1
    ? 'A clerk from the Spire knocks to see the receipt. You fetch it from the drawer; she copies the seal and thanks you.'
    : 'A clerk from the Spire stops you in the square. She has inspected the receipt in the Counting House strongbox. "Interesting seal. Interesting margin."');
  if (later('mbx_m02')) C.show(s, 'm02', C.decision(s, 'mbx_m02') === 1
    ? 'The correction is still up on the board. Under it, someone has pinned a scrap: "My hour at the bridge was never counted either."'
    : C.evidence(s, 'hour') === C.PROV.statement ? 'Yara nods to you across the market. "You kept the note sealed. Thank you."' : 'The forge bell has been quiet all week. Dorran says it is the best thing that has happened to his ears in years.');
  if (later('mbx_t01')) C.show(s, 't01', C.decision(s, 'mbx_t01') === 2
    ? 'Brannic mentions, in passing, that you put your name beside Tolan\'s. "Not many would." The carpenter H. has not been sent back to the winch since.'
    : 'Tolan is checking a margin with a lens when you pass the counter. He does not look up, but he lifts a hand.');
  if (later('mbx_t02')) C.show(s, 't02', C.decision(s, 'mbx_t02') === 1
    ? 'Sera\'s first barrel of lamp oil arrives; the second is chalked on her board for next month.'
    : 'One cart unloads lamp oil at the store and at the South Gate in a single run. Sera tips the carter, grudgingly.');
  if (later('mbx_s01')) C.show(s, 's01', C.decision(s, 'mbx_s01') === 1
    ? 'Bram has hung a second shelf on Dorran\'s bracket. "Paid for in bread," he tells anyone who asks.'
    : 'The joint note is pinned beside Bram\'s prices. Someone has underlined "brave".');
  n04Tick(s); liraTick(s); careTick(s); yaraTick(s); rennTick(s); fennTick(s); villageTick(s); eastTick(s); westTick(s); coastTick(s); mainTickA(s); mainTickB(s); mainTickC(s); finaleTick(s); workTick(s);
}
