// The Charter of the Living, N07 (East): the Ashford leat, mbx_e01–mbx_e04. Original text; the waterworks are fictional.
// Cast bound to verified residents of the Eastern Reach (npcs_east.ts):
//   water-user spokesperson (downstream)  Greta Holm, bathhouse keeper
//   upstream household                     Old Harl, retired miner (his allotment where the leat enters town)
//   gauge keeper                           Corporal Edda Strand, bridge watch
//   waterworks / allocation board          Reeve Hollis Garrow
//   maintenance worker                     Tam Ferrow, miner without a mine
//   private work area                      Corwin Hale's proving yard, behind his shop
//   new household (E03)                    a written request on the board: a cast gap, deliberately not filled by a new NPC
// The leat takes water off the Wend just north of the bridge, through a sluice, under the high street to the Reeve's
// cistern and the bathhouse. Nothing here needs swimming, boats or a fluid system: gauges, marks, a hand sluice, a board.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

K.objectives([
  { id: 'mbx_e01_mount', q: 'mbx_e01', st: 0, holds: has('oldMount') },
  { id: 'mbx_e01_gauge', q: 'mbx_e01', st: 0, holds: has('newGauge') },
  { id: 'mbx_e01_harl', q: 'mbx_e01', st: 1, holds: s => C.heard(s, 'harlAccount') },
  { id: 'mbx_e01_greta', q: 'mbx_e01', st: 1, holds: s => C.heard(s, 'gretaAccount') },
  { id: 'mbx_e01_lira', q: 'mbx_e01', st: 1, holds: s => C.knows(s, 'gaugesDiffer') },
  { id: 'mbx_e02_lane', q: 'mbx_e02', st: 0, holds: has('blockedSection') },
  { id: 'mbx_e02_corwin', q: 'mbx_e02', st: 1, holds: s => C.heard(s, 'corwinAnswer') },
  { id: 'mbx_e02_sluice', q: 'mbx_e02', st: 1, holds: s => C.knows(s, 'leatIsolated') },
  { id: 'mbx_e02_cleared', q: 'mbx_e02', st: 3, holds: s => C.knows(s, 'leatCleared') },
  { id: 'mbx_e03_inactive', q: 'mbx_e03', st: 0, holds: s => C.heard(s, 'washInactive') },
  { id: 'mbx_e03_needs', q: 'mbx_e03', st: 0, holds: has('householdNeeds') },
  { id: 'mbx_e03_trial', q: 'mbx_e03', st: 1, holds: s => C.knows(s, 'trialObserved') },
  { id: 'mbx_e04_cycle', q: 'mbx_e04', st: 0, holds: s => C.knows(s, 'cycleObserved') },
  { id: 'mbx_e04_reviewer', q: 'mbx_e04', st: 0, holds: s => C.heard(s, 'reviewerConsents') },
  { id: 'mbx_e04_backup', q: 'mbx_e04', st: 0, holds: s => C.heard(s, 'backupConsents') },
]);

const GRETA = 'Greta: the Ashford bathhouse, 06:00–22:00';
const HARL = 'Old Harl: his bench on Ashford high street, 09:00–19:00';
const EDDA = 'Corporal Edda: the Wend bridge watch, 06:00–22:00';
const GARROW = 'Reeve Garrow: the Reeve\'s Hall in Ashford, 08:00–17:00';
const TAM = 'Tam Ferrow: the Ashford quay, 08:00–20:00';
const CORWIN = 'Corwin Hale: his shop in Ashford, 08:00–18:00';
const LIRA = 'Lira: the Spire steps in Millbrook, 07:00–20:00';
const after = (s: GameState, q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
const nextDay = (s: GameState, q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q);

// ───────────── the allocation rule (E03), pure, so its stated minimum can be checked ─────────────
export const LEAT_SHARES = 12;          // shares a cleared leat carries in an ordinary week
export const RESERVE = 2;               // the common emergency share
export interface Claim { id: string; name: string; essential: number }
export const CLAIMS: Claim[] = [
  { id: 'cistern', name: 'the street cistern (most households)', essential: 6 },
  { id: 'bathhouse', name: 'the bathhouse', essential: 2 },
  { id: 'harl', name: 'Old Harl\'s house and allotment', essential: 1 },
  { id: 'newhouse', name: 'the new household by the north lane', essential: 1 },
];
export interface Allocation { reserve: number; given: Record<string, number>; surplus: number; short: number; minimumHeld: boolean }
/** Rule 1: the emergency share first, then households. Rule 2: every household's minimum first, then the reserve. */
export function allocate(total: number, claims: Claim[], rule: 1 | 2): Allocation {
  const need = claims.reduce((a, c) => a + c.essential, 0);
  let reserve: number, left: number;
  if (rule === 1) { reserve = Math.min(RESERVE, total); left = total - reserve; }
  else { left = Math.min(need, total); reserve = Math.min(RESERVE, total - left); }
  const given: Record<string, number> = {};
  const scale = Math.min(1, left / Math.max(1, need));
  let handed = 0;
  for (const c of claims) { given[c.id] = Math.floor(c.essential * scale * 100) / 100; handed += given[c.id]; }
  const surplus = Math.round((total - reserve - handed) * 100) / 100;
  return { reserve, given, surplus, short: Math.max(0, Math.round((need - handed) * 100) / 100), minimumHeld: handed >= need };
}
/** What the board says, computed from the same function, so it never promises more than the arithmetic gives. */
export function ruleText(rule: 1 | 2, total = LEAT_SHARES, claims = CLAIMS): string {
  const a = allocate(total, claims, rule);
  const head = rule === 1 ? `Emergency share first: ${a.reserve} of ${total}. Then households.` : `Every present household's minimum first. Then the emergency share: ${a.reserve} of ${total}.`;
  const lines = claims.map(c => `${c.name}: ${a.given[c.id]} (minimum ${c.essential})`).join('; ');
  const tail = a.minimumHeld ? 'Every listed minimum is met.' : `Short of the listed minimums by ${a.short} share${a.short === 1 ? '' : 's'}: the reeve must say who is short and for how long.`;
  return `${head} ${lines}. ${tail}${a.surplus > 0 ? ` Spare: ${a.surplus}.` : ''}`;
}

// ───────────── mbx_e01: The Upstream Mark ─────────────
const E01: Quest = {
  id: 'mbx_e01', name: 'The Upstream Mark', kind: 'side',
  blurb: 'Ashford\'s bathhouse runs short, and Greta blames Old Harl\'s allotment upstream on the leat. The gauge says so. Does it?',
  available: s => C.open(s) && qDone(s, 'mbx_m04'),
  offer: { npc: 'greta', label: 'The bathhouse is half empty. Is the leat low?', cond: duty('greta'),
    reply: '"Low at my end, full at Harl\'s." Greta wrings a cloth harder than it needs. "The gauge at the bridge says the leat takes less than it did. So where does it go? Past his allotment, that\'s where. I don\'t want a fight. I want my tubs full."' },
  stages: [
    stage('mbx_e01', 0, { text: 'Look at the old gauge mounting on the bridge\'s east abutment, and the repaired gauge at the leat head just north of it (the Wend, Ashford side)',
      where: s => !has('oldMount')(s) ? 'mbx_eg_mount' : 'mbx_eg_gauge' }),
    stage('mbx_e01', 1, { text: `Hear Old Harl (${HARL}) and Greta (${GRETA}); ask Lira whether the two gauges can be compared (${LIRA})`,
      where: s => !C.heard(s, 'harlAccount') ? 'npc:harl' : !C.heard(s, 'gretaAccount') ? 'npc:greta' : 'npc:lira',
      talks: [
        { npc: 'harl', label: 'Greta thinks your allotment takes the bathhouse\'s water.', cond: both(duty('harl'), not(s => C.heard(s, 'harlAccount'))),
          reply: '"Does she." Harl takes his pipe out. "I take one bucket at dawn for the beans and one at dusk. Same as for twenty years. The leat used to sing past my gate. Since the storm it mutters." He sounds more sad than cross. "Somebody should look at it. Not at me."',
          then: s => C.hear(s, 'harlAccount') },
        { npc: 'greta', label: 'Tell me what the bathhouse gets now, against before.', cond: both(duty('greta'), not(s => C.heard(s, 'gretaAccount'))),
          reply: '"Four tubs by noon before the storm. Two now, and the second slow." She counts on wet fingers. "I wrote it down. I\'m not making it up. I just may have guessed who to blame."',
          then: s => C.hear(s, 'gretaAccount') },
        { npc: 'lira', label: 'Can a reading from the old gauge be compared with the new one?', cond: both(duty('lira'), has('oldMount'), has('newGauge'), not(s => C.knows(s, 'gaugesDiffer'))),
          reply: '"Not as they stand." Lira sketches it. "The old scale was bolted to the abutment; the new one is on a fresh post a hand higher. Same water, lower number. A low reading now isn\'t a low flow then. If somebody wants to know what the leat carries, measure it once, together, at one place."',
          then: s => C.learn(s, 'gaugesDiffer') },
      ] }),
    stage('mbx_e01', 2, { text: `Settle the notice with Reeve Garrow (${GARROW})`, where: 'npc:garrow',
      talks: [
        { npc: 'garrow', label: 'So did Harl take the water?', preview: true, cond: duty('garrow'),
          reply: '"Nothing here says so, and I\'ll not write that it does." Garrow taps the two numbers. "Different posts, different marks. That\'s all we know."' },
        { npc: 'garrow', label: 'What would suspending the complaint mean?', preview: true, cond: duty('garrow'),
          reply: '"The complaint stays on file, unanswered, until Edda, Greta and Harl measure the flow together at the leat head. Nobody\'s share changes meanwhile."' + NOTHING_YET },
        { npc: 'garrow', label: 'And a provisional allocation?', preview: true, cond: duty('garrow'),
          reply: '"The bathhouse gets its four tubs by noon as a provisional share, posted with a review in seven days. Harl\'s buckets stay as they are. If the measure says otherwise, we change it."' + NOTHING_YET },
        later('garrow', 'Let me think.', '"Think. The river won\'t."', duty('garrow')),
        { npc: 'garrow', label: final('Suspend the complaint until a joint measurement; nobody\'s share changes.'), commit: true, cond: duty('garrow'),
          reply: '"Suspended, pending a joint measurement." He writes it on the board in a plain hand. "Uncertain, not guilty. That\'s the word."', then: s => { C.commit(s, 'mbx_e01', 1); } },
        { npc: 'garrow', label: final('A provisional share for the bathhouse, reviewed in seven days.'), commit: true, cond: duty('garrow'),
          reply: '"Provisional, review in seven days." He writes it up. "And no name next to the shortfall, because we don\'t know one."', then: s => { C.commit(s, 'mbx_e01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_e01', s => C.learn(s, 'measureNotCulprit')); },
  rewardText: 'The notice names an uncertainty, not a culprit. Harl and Greta were both heard.',
};

// ───────────── mbx_e02: A Channel for Two ─────────────
const E02: Quest = {
  id: 'mbx_e02', name: 'A Channel for Two', kind: 'side',
  blurb: 'Measured properly, the leat really is short. Nobody stole the water. Nobody has cleared the channel since the mine crew stopped coming.',
  available: s => C.open(s) && qDone(s, 'mbx_e01'),
  offer: { npc: 'tam', label: 'Who used to clear Ashford\'s leat?', cond: duty('tam'),
    reply: '"We did. The mine crew, every spring, as part of our wash share." Tam shrugs at the empty quay. "No mine, no crew, no clearing. I\'d wager it\'s silted behind Hale\'s yard, where it runs under the lane. I\'ll do the digging. Somebody has to ask before we go anywhere near a gunsmith\'s range."' },
  stages: [
    stage('mbx_e02', 0, { text: 'Look down the culvert grating in the lane between the Reeve\'s Hall and the gunsmith\'s (public ground)', where: 'mbx_eg_lane' }),
    stage('mbx_e02', 1, { text: `Ask Corwin Hale about a short, scheduled crossing of his yard (${CORWIN}); close the leat at its sluice so the channel is safe to work`,
      where: s => !C.heard(s, 'corwinAnswer') ? 'npc:corwin' : 'mbx_eg_sluice',
      talks: [{ npc: 'corwin', label: 'May the leat crew cross your yard, briefly, to reach the blocked culvert?', cond: both(duty('corwin'), not(s => C.heard(s, 'corwinAnswer'))),
        reply: '"Across the proving yard?" Corwin wipes his hands slowly. "On a Tuesday morning, nine to eleven, range cold, every gun locked, and the crew sweeps my yard when they\'re done. That I\'ll agree to. Any other time, no, and I\'d rather you took the lane than argued."',
        then: s => C.hear(s, 'corwinAnswer') }] }),
    stage('mbx_e02', 2, { text: `Decide the route with Tam (${TAM})`, where: 'npc:tam',
      talks: [
        { npc: 'tam', label: 'What does the short way through Hale\'s yard cost?', preview: true, cond: duty('tam'),
          reply: '"Two hours on his Tuesday, his yard swept after, and we owe him a morning\'s carrying. Quick, and done by noon."' + NOTHING_YET },
        { npc: 'tam', label: 'And the long way round by the lane?', preview: true, cond: duty('tam'),
          reply: '"Lift the lane hatch and work back under the street. Two days instead of one, more mud, nobody\'s yard. Same blockage, cleared the same."' + NOTHING_YET },
        later('tam', 'Not yet.', '"The silt\'s patient. So am I."', duty('tam')),
        { npc: 'tam', label: final('The short crossing on Hale\'s terms, paid back in a morning\'s carrying.'), commit: true, cond: both(duty('tam'), s => C.heard(s, 'corwinAnswer')),
          reply: '"Tuesday, nine to eleven, broom after." Tam writes it on his hand. "We\'ll be out of his yard before he\'s missed us."', then: s => { C.commit(s, 'mbx_e02', 1); } },
        { npc: 'tam', label: final('The longer public route, by the lane hatch; nobody\'s yard.'), commit: true, cond: duty('tam'),
          reply: '"The long way, then. Muddier and nobody\'s favour." He seems almost pleased. "Two days."', then: s => { C.commit(s, 'mbx_e02', 2); } },
      ] }, true),
    stage('mbx_e02', 3, { text: s => C.decision(s, 'mbx_e02') === 1 ? 'The crew clears the culvert through Hale\'s yard (the next morning)' : 'The crew clears the culvert from the lane hatch (two days)', where: 'mbx_eg_lane' }),
  ],
  reward: s => { C.pay(s, 'mbx_e02', s => C.learn(s, 'leatShared')); },
  rewardText: 'The leat runs full to the bathhouse again. The block was silt, not a neighbour.',
};

// ───────────── mbx_e03: The Share Nobody Drank ─────────────
const E03: Quest = {
  id: 'mbx_e03', name: 'The Share Nobody Drank', kind: 'side',
  blurb: 'The allocation board still gives three shares to the Copper Hollow ore-wash, and none to the family that moved in by the north lane.',
  available: s => C.open(s) && qDone(s, 'mbx_e02'),
  offer: { npc: 'garrow', label: 'The board still lists the ore-wash.', cond: duty('garrow'),
    reply: '"It does, and the new family by the north lane has a letter pinned under it asking for any share at all." Garrow sighs. "Moving three shares is easy. Agreeing what the rule is next time somebody moves in is not."' },
  stages: [
    stage('mbx_e03', 0, { text: `Confirm with Tam that the ore-wash is out of use (${TAM}); read the household's letter on the allocation board (the Reeve's Hall front)`,
      where: s => !C.heard(s, 'washInactive') ? 'npc:tam' : 'mbx_eg_board',
      talks: [{ npc: 'tam', label: 'Does the Copper Hollow wash still draw its shares?', cond: both(duty('tam'), not(s => C.heard(s, 'washInactive'))),
        reply: s => `"Not a drop. ${qDone(s, 'eq2') ? 'Not since what happened up at the Hollow.' : 'The lift house is shut and the trough\'s cracked.'} Three shares on a board for a trough full of leaves." He shakes his head. "Give them to people."`,
        then: s => C.hear(s, 'washInactive') }] }),
    stage('mbx_e03', 1, { text: 'Garrow posts a trial allocation for one day; check the board the next day to see how it went', where: 'mbx_eg_board' }),
    stage('mbx_e03', 2, { text: `Choose the rule for the future with Reeve Garrow (${GARROW})`, where: 'npc:garrow',
      talks: [
        { npc: 'garrow', label: 'What does "emergency share first" promise, and what doesn\'t it?', preview: true, cond: duty('garrow'),
          reply: `"${ruleText(1)} In a dry week the reserve still comes first, and a household can fall short."` + NOTHING_YET },
        { npc: 'garrow', label: 'And "every household\'s minimum first"?', preview: true, cond: duty('garrow'),
          reply: `"${ruleText(2)} In a dry week the households are met first, and the emergency share can shrink to nothing."` + NOTHING_YET },
        later('garrow', 'Let me talk to people first.', '"Do. They\'ll tell you which drought they\'re more afraid of."', duty('garrow')),
        { npc: 'garrow', label: final('Emergency share first, then households.'), commit: true, cond: duty('garrow'),
          reply: '"Emergency share first." He rewrites the board from the top. "And under it, plainly, what that means in a dry week."', then: s => { C.commit(s, 'mbx_e03', 1); } },
        { npc: 'garrow', label: final('Every present household\'s minimum first, then the reserve.'), commit: true, cond: duty('garrow'),
          reply: '"Households first." He rewrites the board from the top. "And under it, plainly, what that leaves for a fire or a flood."', then: s => { C.commit(s, 'mbx_e03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_e03', s => C.learn(s, 'allocationRule')); },
  rewardText: 'The dead share is gone and the new household has water. The board says what the rule does in a dry week, too.',
};

// ───────────── mbx_e04: When the Water Returns ─────────────
const E04: Quest = {
  id: 'mbx_e04', name: 'When the Water Returns', kind: 'side',
  blurb: 'The leat is flowing and the rule is posted. Nobody has yet been named to check it, or to hear an appeal when it goes wrong.',
  available: s => C.open(s) && qDone(s, 'mbx_e03'),
  offer: { npc: 'lira', label: 'The Ashford leat is running again.', cond: duty('lira'),
    reply: '"Good. Now it will silt up again." Lira smiles slightly. "Every repair is a promise somebody has to keep. Who keeps this one, and who do people go to when it fails? If nobody is named, it\'s nobody."' },
  stages: [
    stage('mbx_e04', 0, { text: `Read a full allocation cycle on the Ashford board; ask Corporal Edda to review it (${EDDA}) and Tam to stand in when she can't (${TAM})`,
      where: s => !C.knows(s, 'cycleObserved') ? 'mbx_eg_board' : !C.heard(s, 'reviewerConsents') ? 'npc:edda' : 'npc:tam',
      talks: [
        { npc: 'edda', label: 'Would you check the leat gauge and the board each week, paid?', cond: both(duty('edda'), not(s => C.heard(s, 'reviewerConsents'))),
          reply: '"Each week, paid, and I can say no to a week if the bridge needs me." Edda considers the river. "Then yes. I read that gauge every morning anyway."', then: s => C.hear(s, 'reviewerConsents') },
        { npc: 'tam', label: 'Would you stand in for Edda when the bridge keeps her?', cond: both(duty('tam'), not(s => C.heard(s, 'backupConsents'))),
          reply: '"Stand in, yes. Be the only one, no." Tam nods. "Write my name second."', then: s => C.hear(s, 'backupConsents') },
      ] }),
    stage('mbx_e04', 1, { text: `Settle the keeping and the appeal route with Reeve Garrow (${GARROW})`, where: 'npc:garrow',
      talks: [
        { npc: 'garrow', label: 'What would a rotating inspection cost?', preview: true, cond: duty('garrow'),
          reply: '"Edda first, Tam second, a crown a week to whoever walks it, from the bathhouse\'s and the cistern\'s dues. Appeals to me in writing, answered within the week."' + NOTHING_YET },
        { npc: 'garrow', label: 'And a contracted keeper?', preview: true, cond: duty('garrow'),
          reply: '"Tam contracted as leat-keeper, two crowns a week, his checks published on the board; Edda as the backup and the one appeals go to. Dearer. Steadier."' + NOTHING_YET },
        later('garrow', 'I\'ll come back to this.', '"Come back before it silts."', duty('garrow')),
        { npc: 'garrow', label: final('A rotating inspection, Edda then Tam, paid weekly; appeals to the Reeve.'), commit: true, cond: duty('garrow'),
          reply: '"Rotating, paid, appeals to me." He posts it beside the rule. "With both names, and the money it comes from."', then: s => { C.commit(s, 'mbx_e04', 1); } },
        { npc: 'garrow', label: final('Tam as paid leat-keeper with published checks; Edda as backup and appeal.'), commit: true, cond: duty('garrow'),
          reply: '"A keeper, then." He posts it beside the rule. "With both names, and the money it comes from."', then: s => { C.commit(s, 'mbx_e04', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_e04', s => C.learn(s, 'eastDossier')); },
  rewardText: 'The East\'s water dossier is complete: a measured cause, a cleared channel, a posted rule, a named keeper and a way to appeal.',
};

export const EAST_QUESTS: Quest[] = [E01, E02, E03, E04];

/** The completed dossier, as a later hearing or record would read it (M07). Disagreements are kept, not tidied. */
export function eastDossier(s: GameState): string | null {
  if (!C.knows(s, 'eastDossier')) return null;
  const rule = C.decision(s, 'mbx_e03') === 1 ? 'the emergency share comes first' : 'every household\'s minimum comes first';
  const keep = C.decision(s, 'mbx_e04') === 1 ? 'a paid rotating inspection (Edda, then Tam)' : 'a paid leat-keeper (Tam), with Edda as backup';
  return `Ashford leat: the shortfall was a moved gauge and an uncleared culvert, not theft. The ore-wash share was reassigned; ${rule}. Kept by ${keep}; appeals to the Reeve. Still disputed: whether Greta's guess against Harl should have been posted at all.`;
}

// ───────────── world objects ─────────────
export type EastProp = 'mbx_eg_mount' | 'mbx_eg_gauge' | 'mbx_eg_sluice' | 'mbx_eg_lane' | 'mbx_eg_board';
export function eastProps(s: GameState): Record<EastProp, boolean> {
  const o = C.open(s);
  return { mbx_eg_mount: o, mbx_eg_gauge: o, mbx_eg_sluice: o, mbx_eg_lane: o, mbx_eg_board: o };
}
export function useEastProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !eastProps(s)[id as EastProp]) return null;
  if (id === 'mbx_eg_mount') {
    C.gain(s, 'oldMount', C.PROV.mark);
    return 'On the bridge\'s east abutment, four rusted bolt holes where the old gauge hung, and a painted flood line above them: "SPRING FLOOD, THE YEAR OF THE WARDS". The old scale itself is under the water now. A rubbing of it, taken when it was fitted, is pinned inside the watch hut\'s door; you read that instead.';
  }
  if (id === 'mbx_eg_gauge') {
    C.gain(s, 'newGauge', C.PROV.mark);
    if (C.knows(s, 'leatCleared')) return 'The leat-head gauge reads a good hand higher than it did, and the water past it runs fast and clear.';
    return 'A new gauge board on a fresh oak post at the leat head, its feet painted to the post\'s own ground line, not the abutment\'s. A chalked note in Edda\'s hand: "Refitted after the storm. Reads from the new post."';
  }
  if (id === 'mbx_eg_sluice') {
    if (K.at(s, 'mbx_e02', 1) || C.knows(s, 'leatIsolated')) {
      C.learn(s, 'leatIsolated');
      return 'You turn the sluice wheel down until the gate seats. The leat below it falls to a trickle and then stops. Safe to work in. You hang the tag on the wheel: "Shut for clearing. Do not open."';
    }
    return 'The leat\'s sluice wheel, hand-turned, with a tag hook. It\'s open.';
  }
  if (id === 'mbx_eg_lane') {
    if (C.knows(s, 'leatCleared')) return 'Through the lane grating the leat runs clear and quick under the street.';
    const d = C.decision(s, 'mbx_e02');
    if (d && G.day(s) > C.decidedDay(s, 'mbx_e02') + (d === 2 ? 1 : 0)) {
      C.learn(s, 'leatCleared');
      return d === 1 ? 'The culvert is clear. Tam\'s crew went in through Hale\'s yard on the Tuesday, out by eleven, and swept up after. The leat runs under the lane again.'
        : 'The culvert is clear. Tam\'s crew worked back from the lane hatch over two muddy days. The leat runs under the lane again.';
    }
    if (d) return 'The lane hatch is chalked: "Leat crew. Work under way."';
    C.gain(s, 'blockedSection', C.PROV.mark);
    return 'Through the iron grating in the lane, the culvert under the street is choked with silt and old leaves, a hand below the top. Beyond it, toward the gunsmith\'s yard, the water barely moves.';
  }
  if (id === 'mbx_eg_board') {
    const parts = ['Ashford\'s allocation board, on the Reeve\'s Hall front.'];
    if (K.at(s, 'mbx_e03', 1) && !C.recall(s, 'e03trial')) C.remember(s, 'e03trial', G.day(s) + 1);   // the trial runs tomorrow
    const d3 = C.decision(s, 'mbx_e03');
    if (d3) parts.push(`Rule: ${ruleText(d3 as 1 | 2)}`);
    else if (C.recall(s, 'e03trial')) {
      if (G.day(s) >= C.recall(s, 'e03trial')) {
        C.learn(s, 'trialObserved');
        parts.push(`Trial day, recorded: the wash's three shares went to the street and the new household. ${ruleText(2)} Nobody went below a minimum.`);
      } else parts.push('Trial allocation posted for tomorrow: the wash\'s three shares to the street and the new household. Results to be written here.');
    } else parts.push('"Copper Hollow ore-wash: 3 shares." Below that, the street cistern, the bathhouse and Old Harl.');
    if (s.quests.mbx_e03 || d3) {
      C.gain(s, 'householdNeeds', C.PROV.posted);
      if (!d3) parts.push('Pinned under it, a letter from the new household by the north lane: "Two grown, one small. Drinking, cooking, washing. Any share will do." It names no hours and no habits, and nobody asked for any.');
    }
    if (C.decision(s, 'mbx_e01') === 1) parts.push('"Bathhouse complaint: suspended pending a joint measurement. Uncertain, not guilty."');
    if (C.decision(s, 'mbx_e01') === 2) parts.push('"Bathhouse: provisional share, review in seven days. No name is attached to the shortfall."');
    const d4 = C.decision(s, 'mbx_e04');
    if (d4) parts.push(d4 === 1 ? '"Leat checks: weekly, Corporal Edda Strand, then Tam Ferrow; a crown a walk. Appeals: the Reeve, in writing, answered within the week."'
      : '"Leat-keeper: Tam Ferrow, two crowns a week, checks posted here. Backup and appeals: Corporal Edda Strand."');
    if (s.quests.mbx_e04?.state === 'active' && C.decision(s, 'mbx_e03')) { C.learn(s, 'cycleObserved'); parts.push('Last week\'s cycle, written up: every share delivered, nobody short.'); }
    return parts.join(' ');
  }
  return null;
}

export function eastTick(s: GameState) {
  if (K.at(s, 'mbx_e03', 1) && !C.recall(s, 'e03trial')) C.remember(s, 'e03trial', G.day(s) + 1);   // the trial runs tomorrow
  if (after(s, 'mbx_e01')) C.show(s, 'e01', 'On Ashford high street Old Harl tips his hat to Greta, stiffly, and she nods back. The notice on the board names no one.');
  if (C.knows(s, 'leatCleared') && s.quests.mbx_e02?.state === 'done') C.show(s, 'e02', C.decision(s, 'mbx_e02') === 1
    ? 'Corwin Hale is overheard telling a customer the leat crew swept his yard better than his apprentice does.'
    : 'Tam\'s crew, still muddy, are buying each other drinks at the Drowned Lantern. The leat is singing past Harl\'s gate again.');
  if (after(s, 'mbx_e03')) C.show(s, 'e03', 'At the street cistern in the morning, a young woman from the north lane fills two buckets, says thank you to nobody in particular, and goes home.');
  if (nextDay(s, 'mbx_e04') && G.hour(s) >= 8) C.show(s, 'e04', qDone(s, 'mbx_m12')
    ? 'A post-policy update is pinned to the Ashford board: the leat agreement stands under the new charter, with its keeper, backup and appeal route unchanged.'
    : 'Corporal Edda walks the leat at first light with a slate, and pins her first check to the board.');
}
