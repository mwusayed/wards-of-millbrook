// The Charter of the Living, N09: the policy choice and the finale, mbx_m10–mbx_m12. Original text.
// M10: the four policies are shown in full; a draft can be changed freely; activation is one explicit commitment.
// M11: activation exposes the protocol's last bad rule: a refusal read as a dangerous imbalance. Three service faults are
// put right, then the instruction is isolated, by containing its projection in a short fight while others isolate it,
// or by a longer ordered shutdown under cover. Retreat or defeat returns to a checkpoint; nothing is replayed.
// M12: an ordinary morning shows the cost and the benefit of what was chosen; free play goes on; no debt returns.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';
import { POLICIES, CHARTER_FLOOR, livingCharterSupport, regionalEvidence } from './charter_main';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later, atCounter, counterText } = K;

K.objectives([
  { id: 'mbx_m10_budget', q: 'mbx_m10', st: 0, holds: has('dutiesBoard') },
  { id: 'mbx_m10_support', q: 'mbx_m10', st: 0, holds: s => livingCharterSupport(s) || C.knows(s, 'charterPlanned') },
  { id: 'mbx_m10_draft', q: 'mbx_m10', st: 1, holds: s => C.recall(s, 'draftPolicy') > 0 },
  { id: 'mbx_m11_plan', q: 'mbx_m11', st: 0, holds: s => C.heard(s, 'isolationPlan') },
  { id: 'mbx_m11_roles', q: 'mbx_m11', st: 0, holds: s => C.knows(s, 'rolesAssigned') },
  { id: 'mbx_m11_faults', q: 'mbx_m11', st: 1, holds: s => faultsFixed(s) === 3 },
  { id: 'mbx_m11_isolated', q: 'mbx_m11', st: 3, holds: s => C.knows(s, 'projectionIsolated') },
  { id: 'mbx_m11_verified', q: 'mbx_m11', st: 3, holds: s => C.knows(s, 'essentialVerified') },
  { id: 'mbx_m12_board', q: 'mbx_m12', st: 0, holds: has('morningBoard') },
  { id: 'mbx_m12_shop', q: 'mbx_m12', st: 0, holds: s => C.heard(s, 'shopConsequence') },
  { id: 'mbx_m12_region', q: 'mbx_m12', st: 0, holds: s => C.knows(s, 'regionalFollowUp') },
]);

export type PolicyId = 'register' | 'consent' | 'circuits' | 'board';
export const POLICY_IDS: PolicyId[] = ['register', 'consent', 'circuits', 'board'];
/** The committed policy (M10), or null. One id, written once. */
export const policy = (s: GameState): PolicyId | null => { const d = C.decision(s, 'mbx_m10'); return d ? POLICY_IDS[d - 1] : null; };
const draft = (s: GameState): PolicyId | null => { const d = C.recall(s, 'draftPolicy'); return d ? POLICY_IDS[d - 1] : null; };
const pName = (p: PolicyId | null) => POLICIES.find(x => x.id === p)?.name ?? 'policy not yet chosen';
/** Who gains authority, and what ongoing work becomes visible: shown before commitment and in the ending record. */
export const AUTHORITY: Record<PolicyId, { who: string; work: string; cost: string; benefit: string }> = {
  register: { who: 'a register keeper at the Counting House', work: 'a register window open every weekday; written appeals answered within a week',
    cost: 'care that never reaches the office stays invisible; a complaint has to be written', benefit: 'one accountable office answers, fast' },
  consent: { who: 'each household or block, within the shared safety floor', work: 'a meeting at every boundary; consent cards on doors; a neighbour mediator',
    cost: 'repairs pause at block edges; a patrol crossing four boundaries waits on four answers', benefit: 'nobody\'s door is worked on without them; local knowledge counts' },
  circuits: { who: 'the posted schedule, and whoever signs it', work: 'regular manual inspections of the essential circuits; a hand-lit rota',
    cost: 'the inspections cost more than the fault ever did; less convenience', benefit: 'no automated order can coerce anyone again' },
  board: { who: 'a board of three, changed each season', work: 'board nights at the Tankard; technical review, consent and paid maintenance combined',
    cost: 'the most meetings; it fails if nobody serves', benefit: 'several kinds of evidence correct one another' },
};
const APPROVAL: Record<PolicyId, string> = {
  register: 'Aldric nods once, satisfied. Maren says, quietly, that she will keep her own book of what the office can\'t see. Renn shrugs: "One door to knock on." Brannic starts drafting the register\'s first page.',
  consent: 'Maren smiles properly for the first time in weeks. Renn says she\'ll need four keys and patience. Aldric calls it slow, then asks where the block mediators will sit. Brannic sighs and orders more cards.',
  circuits: 'Renn exhales like someone setting down a pack. Brannic winces at the inspection budget, then signs it. Aldric says the Spire will lend its lamplighter. Maren asks who checks on the people the rota misses.',
  board: 'Brannic beams. Aldric says a committee is not a craft, and agrees to sit on the first one. Maren and Renn argue over who serves first, which is a good sign.',
};

// ───────────── mbx_m10: The Rules We Can Keep ─────────────
const M10: Quest = {
  id: 'mbx_m10', name: 'The Rules We Can Keep', kind: 'main',
  blurb: 'The town chooses how repairs will be authorised from now on. Every choice keeps a safety floor, a complaint channel and a named maintainer.',
  available: s => C.open(s) && qDone(s, 'mbx_m09'),
  offer: { npc: 'brannic', label: 'Is the board ready for a choice?', cond: duty('brannic'),
    reply: '"Ready to show it. Not ready to choose it for you." Brannic pins the duty sheet to the board in the square. "Read what each would cost, try one on, change your mind as often as you like. Nothing is real until you activate it, and then it is."' },
  stages: [
    stage('mbx_m10', 0, { text: s => `Read the budget and named duties on the maintenance board in the square${livingCharterSupport(s) || C.knows(s, 'charterPlanned') ? '' : '; and finish the Living Charter planning task at the counter'}`,
      where: 'mbx_m_hearing',
      talks: atCounter({ label: 'Which public roles and budget could a Living Charter board draw on?', cond: s => !livingCharterSupport(s) && !C.knows(s, 'charterPlanned'),
        reply: '"Technical, consent and maintenance members from public roles, paid from the repair fund\'s spare." A card for the board. "Accountable, not volunteered."',
        then: s => C.learn(s, 'charterPlanned') }) }),
    stage('mbx_m10', 1, { text: s => `Try a policy on as your draft, with Brannic (${BRANNIC}); a draft changes nothing and can be changed as often as you like${draft(s) ? ` (current draft: ${pName(draft(s)!)})` : ''}`, where: 'npc:brannic',
      talks: POLICY_IDS.map((p, i) => ({ npc: 'brannic', label: `Draft: ${pName(p)}.`, cond: both(duty('brannic'), s => C.recall(s, 'draftPolicy') !== i + 1),
        reply: `"${pName(p)}." Brannic reads it out. "${POLICIES[i].text} Authority: ${AUTHORITY[p].who}. Work you will see: ${AUTHORITY[p].work}. Cost: ${AUTHORITY[p].cost}." He pencils it in as a draft. "Nothing has happened. Change it whenever you like."`,
        then: (s: GameState) => C.remember(s, 'draftPolicy', i + 1) })) }),
    stage('mbx_m10', 2, { text: s => `Confirm the public version, and activate it, with Brannic (${BRANNIC}). Activation is permanent for this game: later saves keep it`, where: 'npc:brannic',
      talks: [
        ...POLICY_IDS.map((p, i) => ({ npc: 'brannic', label: `Change the draft to ${pName(p)}.`, cond: both(duty('brannic'), s => C.recall(s, 'draftPolicy') !== i + 1),
          reply: `"${pName(p)}, then, as the draft." He rubs out the pencil and writes again. "Still nothing has happened."`, then: (s: GameState) => C.remember(s, 'draftPolicy', i + 1) })),
        { npc: 'brannic', label: 'Read me the public version of the draft.', preview: true, cond: both(duty('brannic'), s => !!draft(s)),
          reply: s => { const p = draft(s); if (!p) return '"There is no draft yet."'; return `"The ${pName(p)}. Who gains authority: ${AUTHORITY[p].who}. What you will see every week: ${AUTHORITY[p].work}. What it costs: ${AUTHORITY[p].cost}. What it buys: ${AUTHORITY[p].benefit}. ${CHARTER_FLOOR} Activating it is permanent for this game, and every later save keeps it."`; } },
        later('brannic', 'I need another day.', '"Take it. The board will still be here, and so will the draft."', duty('brannic')),
        { npc: 'brannic', label: final('Activate the drafted policy for Millbrook.'), commit: true, cond: both(duty('brannic'), s => !!draft(s)),
          reply: s => { const p = draft(s); if (!p) return '"There is no draft to activate."'; return `"The ${pName(p)}, activated." He signs the public version and pins it over the draft. ${APPROVAL[p]}`; },
          then: s => { C.commit(s, 'mbx_m10', C.recall(s, 'draftPolicy')); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m10', s => C.learn(s, 'charterRecord')); },
  rewardText: 'One policy is recorded, with its implementation plan. Nobody who disagreed loses water, a gate crossing or the clinic.',
};

// ───────────── mbx_m11: A System Learns to Stop ─────────────
const ALDRIC_HOURS = '08:00–20:00';
const BRANNIC = 'Brannic: the ledger desk in the Counting House, 08:00–17:00';
const LIRA = 'Lira: the Spire steps, 07:00–20:00';
const RENN = 'Captain Renn: the South Gate, or the square 10:00–14:00; 06:00–23:00';
void ALDRIC_HOURS;
export const FAULTS = ['mbx_m_sluice', 'mbx_m_stone', 'mbx_m_protocol'] as const;
const faultFixed = (s: GameState, f: string) => C.knows(s, 'fault:' + f);
export const faultsFixed = (s: GameState) => FAULTS.filter(f => faultFixed(s, f)).length;
export const SHUTDOWN_STEPS = ['open the junction cover', 'isolate the refusal clause', 'bleed the old current', 'seat the hand breaker', 'seal and tag the cover'] as const;
export const PROJECTION_PARTS = 3;
/** Where the projection is contained: the ward service junction beside the Old Mill's service stone. */
export const JUNCTION: [number, number] = [-38.2, 60.4];
const ROLE: Record<PolicyId, string> = {
  register: 'The register keeper signs each isolation in the book as it happens; Tolan holds the book.',
  consent: 'A household representative from each affected block agrees to each step at their boundary; Maren carries the cards.',
  circuits: 'Each essential circuit is switched to hand control in posted order; Renn reads the order aloud.',
  board: 'The three board members split it: technical (Lira), consent (Maren), maintenance (Tolan).',
};
const FAULT_TEXT: Record<string, Record<PolicyId, string>> = {
  mbx_m_sluice: { register: 'The diversion sluice judders against its latch. You steady it; the keeper writes the fault and the fix in the register.', consent: 'The diversion sluice judders. Hobb\'s card arrives: Brookfield agrees to a two-hour shutdown. You re-seat the latch.', circuits: 'The diversion sluice judders. Per the posted order, you take it to hand control and lock it there.', board: 'The diversion sluice judders. The board\'s maintenance member nods; you re-seat the latch and Lira logs the reading.' },
  mbx_m_stone: { register: 'The mill\'s service stone floods with orders. You switch it to TEST; the keeper records each refused order as a fault, not a debt.', consent: 'The mill\'s service stone floods with orders. With the miller\'s neighbours\' agreement you switch it to TEST.', circuits: 'The mill\'s service stone floods with orders. The posted order says OFF; you switch it off and hang the rota tag.', board: 'The mill\'s service stone floods with orders. The technical member reads them; you switch it to TEST.' },
  mbx_m_protocol: { register: 'The archive\'s protocol stone prints refusals as "imbalances". You cover it; the keeper files each one under "refused, legitimately".', consent: 'The archive\'s protocol stone prints refusals as "imbalances". You cover it; each refusal goes back to the household that made it, unread.', circuits: 'The archive\'s protocol stone prints refusals as "imbalances". It is cut from the essential circuits by hand; you cover it.', board: 'The archive\'s protocol stone prints refusals as "imbalances". You cover it; the board will hear any refusal that wants hearing.' },
};
const M11: Quest = {
  id: 'mbx_m11', name: 'A System Learns to Stop', kind: 'main',
  blurb: 'Activation wakes the protocol\'s last bad rule: a refusal of repair counted as a dangerous imbalance. It has to be isolated while the town follows its plan.',
  available: s => C.open(s) && qDone(s, 'mbx_m10'),
  offer: { npc: 'lira', label: 'Something changed when the policy went up.', cond: duty('lira'),
    reply: '"The protocol read it and found a clause it had never used: a refusal to repair is an imbalance, and an imbalance must be corrected." Lira is pale but steady. "It is trying to correct refusals. Nobody is in danger yet. Three things are already misbehaving, and at the service junction by the Old Mill it has made a sort of projection of itself. The rule is the problem, not any person."' },
  stages: [
    stage('mbx_m11', 0, { text: s => `Ask Lira for the isolation plan under the ${pName(policy(s) ?? 'register')} (${LIRA}), and assign the prepared roles with ${counterText(s)}`,
      where: s => !C.heard(s, 'isolationPlan') ? 'npc:lira' : `npc:${C.clerk(s)}`,
      talks: [
        { npc: 'lira', label: 'What is the isolation plan under our policy?', cond: both(duty('lira'), not(s => C.heard(s, 'isolationPlan'))),
          reply: s => `"${ROLE[policy(s) ?? 'register']}" Lira counts on her fingers. "Three faults first: the diversion sluice, the mill's service stone, the archive's protocol stone. Then the refusal clause itself, at the junction."`,
          then: s => C.hear(s, 'isolationPlan') },
        ...atCounter({ label: 'Assign the prepared maintenance roles.', cond: s => !C.knows(s, 'rolesAssigned'),
          reply: s => `"Assigned, as the policy names them." The roles go up on a card: ${ROLE[policy(s) ?? 'register']} "Paid, written down, and each of them said yes when the policy was drafted."`,
          then: s => C.learn(s, 'rolesAssigned') }),
      ] }),
    stage('mbx_m11', 1, { text: s => `Put right the three service faults: the diversion sluice (East Gate), the mill's service stone (Old Mill, outside), the protocol stone (Counting House archive). ${faultsFixed(s)} of 3 done; each stays done`,
      where: s => FAULTS.find(f => !faultFixed(s, f)) ?? 'mbx_m_protocol' }),
    stage('mbx_m11', 2, { text: `Decide how the refusal clause is isolated, with Captain Renn (${RENN})`, where: 'npc:renn',
      talks: [
        { npc: 'renn', label: 'What happens if it goes wrong?', preview: true, cond: duty('renn'),
          reply: '"You step back. The junction has a safe checkpoint: the faults you fixed stay fixed, the projection settles back to where it started, and nobody repeats the hearing or pays anything back. Then you try again when you\'re ready."' },
        { npc: 'renn', label: 'What does containing the projection mean?', preview: true, cond: duty('renn'),
          reply: `"It throws up ${PROJECTION_PARTS} pieces of itself at the junction. You keep them off the isolation team, with whatever you fight with, while they cut the clause. A few minutes, hard ones. It isn't a person. It isn't anyone's ghost."` + NOTHING_YET },
        { npc: 'renn', label: 'And the ordered shutdown?', preview: true, cond: duty('renn'),
          reply: `"${SHUTDOWN_STEPS.length} steps at the junction, in order, under my patrol's cover. Slower. No fighting unless something goes badly wrong, and then we pull back."` + NOTHING_YET },
        later('renn', 'Not yet.', '"The faults are fixed; nothing worsens while you wait."', duty('renn')),
        { npc: 'renn', label: final('Contain the projection at the junction while the team isolates the clause.'), commit: true, cond: duty('renn'),
          reply: '"Contain it, then. We\'ll be at your back." She checks her own buckles twice.', then: s => { C.commit(s, 'mbx_m11', 1); } },
        { npc: 'renn', label: final('The ordered shutdown, under the patrol\'s cover.'), commit: true, cond: duty('renn'),
          reply: '"The long way, then. Step by step." She gives you the order on a card.', then: s => { C.commit(s, 'mbx_m11', 2); } },
      ] }, true),
    stage('mbx_m11', 3, { text: s => C.decision(s, 'mbx_m11') === 1 ? `At the service junction beside the Old Mill, put down the projection's ${PROJECTION_PARTS} pieces (${C.recall(s, 'projDown')} of ${PROJECTION_PARTS}), then confirm essential service at the junction`
      : `At the service junction beside the Old Mill, work the ${SHUTDOWN_STEPS.length} shutdown steps in order (${C.recall(s, 'shutStep')} of ${SHUTDOWN_STEPS.length}), then confirm essential service`, where: 'mbx_f_junction' }),
  ],
  reward: s => { C.pay(s, 'mbx_m11', s => { C.learn(s, 'expansionDone'); C.learn(s, 'serviceBenefit'); }); },
  rewardText: 'The refusal clause is isolated. Saying no to a repair is a right again, not an imbalance. The town\'s services run under the policy it chose.',
};
/** The render side asks this: should the projection's pieces be at the junction now? (M11, containment chosen.) */
export const projectionWanted = (s: GameState) => K.at(s, 'mbx_m11', 3) && C.decision(s, 'mbx_m11') === 1 && !C.knows(s, 'projectionIsolated');
/** Called when one of the projection's pieces is put down (tag mbx_projection). */
export function projectionDown(s: GameState) {
  if (!projectionWanted(s)) return;
  const n = C.recall(s, 'projDown') + 1; C.remember(s, 'projDown', n);
  if (n >= PROJECTION_PARTS) { C.learn(s, 'projectionIsolated'); G.log(s, 'The last piece of the projection comes apart into cold sparks. Behind you, Tolan calls out: "Clause isolated."', 'good'); }
}
/** Retreat or defeat: the pieces settle back; fixed faults stay fixed; nothing is repaid or replayed. */
export function projectionCheckpoint(s: GameState) {
  if (!projectionWanted(s) || C.recall(s, 'projDown') === 0) return;
  C.remember(s, 'projDown', 0);
  G.log(s, 'Checkpoint: you pulled back from the junction. The projection has settled again; the three faults you fixed stay fixed. Come back when ready.', 'info');
}

// ───────────── mbx_m12: The Last Ordinary Morning ─────────────
const SHOP: Record<PolicyId, string> = {
  register: '"I filed a complaint at the register window about the gutter over my door." Sera looks surprised at herself. "Written, stamped, answered in four days. Fixed. I had to write it, mind; Maren says half her people never would."',
  consent: '"Two meetings this week about the drain at the back." Sera rolls her eyes. "Unwelcome. But it was my drain and my say, and it\'s done right. Bram missed one and had to wait a week for his."',
  circuits: '"My lamp\'s on the hand rota now. Pasco\'s lad lights it at dusk and he\'s paid for it." Sera shrugs. "Costs the town more than the old way. I sleep better, though."',
  board: '"I sat on the consent seat at the board night. Three hours." Sera groans. "But I heard why the forge needs the lane closed on Tuesdays, and I agreed to it. Bram has a paid shift on the maintenance rota next month."',
};
const M12: Quest = {
  id: 'mbx_m12', name: 'The Last Ordinary Morning', kind: 'main',
  blurb: 'A week on, Millbrook is ordinary again. What the town chose shows up in small things: a board, a shop, a letter from the road, a notice at home.',
  available: s => C.open(s) && qDone(s, 'mbx_m11') && G.day(s) > (s.quests.mbx_m11?.doneDay ?? 0),
  offer: { npc: 'tolan', label: 'Is it over?', cond: duty('tolan'),
    reply: '"It\'s ordinary." Tolan almost smiles. "Which is the point. Go and look at it."' },
  stages: [
    stage('mbx_m12', 0, { text: `On an ordinary morning: read the public board in the square; ask Sera how the week went (her store, 07:00–19:00); read the regional follow-up at the Counting House ledgers`,
      where: s => !has('morningBoard')(s) ? 'mbx_m_hearing' : !C.heard(s, 'shopConsequence') ? 'npc:sera' : 'mbx_m_ledgers',
      talks: [{ npc: 'sera', label: 'How has the week gone, under the new rules?', cond: both(duty('sera'), not(s => C.heard(s, 'shopConsequence'))),
        reply: s => SHOP[policy(s) ?? 'register'], then: s => C.hear(s, 'shopConsequence') }] }),
    stage('mbx_m12', 1, { text: 'Go home, read the new maintenance notice, and choose how the evening ends', where: 'mbx_m_home',
      talks: [
        { npc: 'tolan', label: 'How should it end?', preview: true, cond: duty('tolan'),
          reply: '"However you like. The policy\'s recorded either way. A word with someone, a meal with everyone, or a quiet night in your own house."' },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_m12', s => { C.learn(s, 'keepsake'); }); },
  rewardText: 'The final record is filed. Free play goes on: anything you haven\'t finished is still there, and people will remember what was chosen.',
};

export const FINALE_QUESTS: Quest[] = [M10, M11, M12];

/** The ending record: what was chosen, its cost as well as its benefit, how it ended. Readable in the archive. */
export function endingRecord(s: GameState): string | null {
  const p = policy(s); if (!p || !C.knows(s, 'keepsake')) return null;
  const how = C.decision(s, 'mbx_m11') === 1 ? 'the projection contained in a fight at the junction' : 'an ordered shutdown under the patrol\'s cover';
  const tone = ['', 'a private word by the hearth', 'a public meal in the square', 'a quiet evening at home'][C.recall(s, 'closing')] ?? '';
  const regions = regionalEvidence(s).filter(e => e.firsthand).length;
  return `The Charter of the Living. Policy: the ${pName(p)}. Authority: ${AUTHORITY[p].who}. Benefit: ${AUTHORITY[p].benefit}. Cost: ${AUTHORITY[p].cost}. The refusal clause was isolated by ${how}. Regions with their own agreements: ${regions} of 3. The safety floor held: drinking water, gate crossings and the clinic stayed open throughout. It ended with ${tone}.`;
}

// ───────────── world objects ─────────────
export type FinaleProp = 'mbx_f_junction' | 'mbx_m_home';
export function finaleProps(s: GameState): Record<FinaleProp, boolean> {
  const o = C.open(s);
  return { mbx_f_junction: o && !!s.quests.mbx_m11, mbx_m_home: o && !!s.quests.mbx_m12 };
}
/** The fault form of three existing objects during M11: used before their own text (charter_quests' dispatcher). */
export function faultText(s: GameState, id: string): string | null {
  if (!K.at(s, 'mbx_m11', 1) || !(FAULTS as readonly string[]).includes(id)) return null;
  if (faultFixed(s, id)) return 'Fixed, and staying fixed.';
  C.learn(s, 'fault:' + id);
  return FAULT_TEXT[id][policy(s) ?? 'register'];
}
export function useFinaleProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !finaleProps(s)[id as FinaleProp]) return null;
  if (id === 'mbx_f_junction') {
    if (C.knows(s, 'essentialVerified')) return 'The service junction: cover sealed and tagged. The ward current hums low and even. The refusal clause is a dead line in the old stone.';
    if (!K.at(s, 'mbx_m11', 3)) return 'The ward service junction beside the Old Mill: a stone cover set in the ground, faintly warm. Lira says not to touch it until the faults are done and Renn has the plan.';
    const d = C.decision(s, 'mbx_m11');
    if (C.knows(s, 'projectionIsolated')) {
      C.learn(s, 'essentialVerified');
      return 'You check each essential line at the junction with Lira\'s test lamp: the cistern\'s drinking reserve, the gate crossings, the clinic\'s supply. All steady. Nothing was cut that people need.';
    }
    if (d === 1) return `The projection's pieces circle the junction: ${PROJECTION_PARTS - C.recall(s, 'projDown')} left. Keep them off the team. (If you pull back, the faults you fixed stay fixed.)`;
    const step = C.recall(s, 'shutStep');
    C.remember(s, 'shutStep', step + 1);
    if (step + 1 >= SHUTDOWN_STEPS.length) { C.learn(s, 'projectionIsolated'); return `You ${SHUTDOWN_STEPS[step]}. The projection thins to nothing without a blow struck. Tolan, behind the patrol: "Clause isolated."`; }
    return `You ${SHUTDOWN_STEPS[step]}, under Renn's patrol's cover. (${step + 1} of ${SHUTDOWN_STEPS.length}; next: ${SHUTDOWN_STEPS[step + 1]}.)`;
  }
  if (id === 'mbx_m_home') {
    const p = policy(s) ?? 'register';
    if (!K.at(s, 'mbx_m12', 1) && !C.knows(s, 'keepsake')) return 'A new notice is pinned by the door. You\'ll read it properly when the morning\'s done.';
    return `By the door, a new maintenance notice for the house, under the ${pName(p)}: "Hearth flue: next inspection in spring. Who to ask: ${p === 'register' ? 'the register window' : p === 'consent' ? 'your block\'s mediator' : p === 'circuits' ? 'the rota on the board' : 'the next board night'}." It asks for nothing. There is no debt on it. ${C.knows(s, 'keepsake') ? (endingRecord(s) ?? '') : ''}`;
  }
  return null;
}
/** M12's closing choice: tone only (talks attached in charter_quests so they can sit at home without a person). */
export const CLOSINGS = ['A private word by the hearth', 'A public meal in the square', 'A quiet evening at home'] as const;
export function closingOptions(s: GameState): { label: string; i: number }[] {
  if (!K.at(s, 'mbx_m12', 1) || C.recall(s, 'closing')) return [];
  return CLOSINGS.map((label, i) => ({ label, i: i + 1 }));
}
export function chooseClosing(s: GameState, i: number): string | null {
  if (!K.at(s, 'mbx_m12', 1) || C.recall(s, 'closing') || i < 1 || i > 3) return null;
  C.remember(s, 'closing', i); C.commit(s, 'mbx_m12', i);
  if (i === 2) s.inventory.stew = (s.inventory.stew ?? 0) + 1;
  return ['', 'You sit by your own hearth and talk with whoever came, about nothing much, until the fire is low.', 'The square has trestle tables and somebody\'s stew. You bring a bowl home.', 'You light the hearth, read the notice once more, and sleep in your own house.'][i];
}

export function finaleTick(s: GameState) {
  const p = policy(s);
  if (p && C.decision(s, 'mbx_m10') && G.day(s) > C.decidedDay(s, 'mbx_m10') && G.hour(s) >= 8) C.show(s, 'm10', `The public version of the ${pName(p)} hangs on the board in the square. People read it twice. Nobody who argued against it has lost water, a gate or the clinic.`);
  if (C.knows(s, 'expansionDone') && s.quests.mbx_m11?.state === 'done') C.show(s, 'm11', 'For the first time since the wards settled, nothing in Millbrook replays an old order. The forge bell is quiet. The hearth at home lights at the first spark.');
  // post-ending acknowledgment: a side chain finished after M12 is entered in the policy's record, once
  if (C.knows(s, 'keepsake') && p) for (const [id, q] of Object.entries(s.quests)) {
    if (!id.startsWith('mbx_') || /^mbx_m\d/.test(id) || q.state !== 'done' || (q.doneDay ?? 0) < (s.quests.mbx_m12?.doneDay ?? 0)) continue;
    C.show(s, 'ack:' + id, `Entered in the ${pName(p)}'s record: ${id.replace('mbx_', '').toUpperCase()}, finished after the charter, filed by ${AUTHORITY[p].who}.`);
  }
}
/** What M12's public board says this morning (and its letter version if a scene anchor is missing). */
export function morningBoard(s: GameState): string | null {
  const p = policy(s); if (!p || !s.quests.mbx_m12) return null;
  C.gain(s, 'morningBoard', C.PROV.posted);
  return `This morning on the board: the week under the ${pName(p)}. Done: ${AUTHORITY[p].benefit}. Still costing: ${AUTHORITY[p].cost}. A paid shift ticked; one complaint filed and answered.`;
}
export function regionalFollowUp(s: GameState): string | null {
  if (!s.quests.mbx_m12 || s.quests.mbx_m12.state !== 'active') return null;
  C.learn(s, 'regionalFollowUp');
  const ev = regionalEvidence(s);
  const lines = ev.map(e => e.firsthand
    ? (e.k === 'east' ? 'From Ashford, in Greta\'s hand: the bathhouse is full and Harl brought her beans.' : e.k === 'west' ? 'From Fernhollow, from Tobin: the levy, or the contract, paid his first week; a man with no purse crossed free.' : 'From Gullhaven, from Bree: one stroke at four; Lowdy looked at the board first, and grinned.')
    : `${e.k === 'east' ? 'Ashford' : e.k === 'west' ? 'Fernhollow' : 'Gullhaven'}: the public record is unchanged; nobody there has written to you, which is fair.`);
  return `Regional follow-up, filed at the Counting House: ${lines.join(' ')}`;
}
/** M10's reading of the board: the budget and the named duties of all four policies, side by side. */
export function dutiesBoard(s: GameState): string | null {
  if (!s.quests.mbx_m10 || s.quests.mbx_m11) return null;
  C.gain(s, 'dutiesBoard', C.PROV.posted);
  const p = policy(s);
  if (p) return `The maintenance board: the ${pName(p)} is active. Authority: ${AUTHORITY[p].who}. Weekly work: ${AUTHORITY[p].work}. ${CHARTER_FLOOR}`;
  return `The maintenance board, set out for the choice. ${POLICY_IDS.map(id => `${pName(id)}: authority, ${AUTHORITY[id].who}; weekly work, ${AUTHORITY[id].work}; cost, ${AUTHORITY[id].cost}.`).join(' ')} Budget lines: one paid keeper (Register); block mediators' time (Consent); inspection wages (Circuits); a board night each season and paid maintenance (Board). ${CHARTER_FLOOR}${draft(s) ? ` Pencilled draft: ${pName(draft(s)!)}.` : ''}`;
}
