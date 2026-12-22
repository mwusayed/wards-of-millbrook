// The Charter of the Living, N10: four repeatable public-work templates, mbx_k01–mbx_k04. Original text.
// Each template is one quest that runs one accepted instance at a time. An instance has a stable id (mbx_k0N-<seq>),
// a disclosed fee, a reachable target picked by a seeded generator from what is open and not cooling down, and
// exactly one receipt. Nothing here touches the base contract board, its pay, or enemy loot rules.
//   K01 a repair with a witness (Brannic) · K02 a delivery on an open road (Brannic) · K03 a reported hazard, checked
//   before it is paid (Fenn) · K04 a routine inspection under the committed policy (that policy's maintainer).
import type { Quest, TalkOpt } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';
import { hashString } from './rng';
import { policy, type PolicyId } from './charter_finale';

const { duty, both, qDone, final } = K;
const day = (s: GameState) => G.day(s);

// ───────────── instance bookkeeping (all under mbx:v: / mbx:n:) ─────────────
type N = 1 | 2 | 3 | 4;
const QID = (n: N) => `mbx_k0${n}`;
const v = (s: GameState, n: N, k: string) => C.recall(s, `k${n}:${k}`);
const setv = (s: GameState, n: N, k: string, x: number) => C.remember(s, `k${n}:${k}`, x);
/** Accepted instances so far; the current instance's id is mbx_k0N-<seq>. */
export const seq = (s: GameState, n: N) => v(s, n, 'seq');
/** The number people write and say (W workshop, C carriage, H hazard, I inspection); instanceId stays the stored key. */
export const orderNo = (s: GameState, n: N) => `${{ 1: 'W', 2: 'C', 3: 'H', 4: 'I' }[n]}-${seq(s, n)}`;
export const instanceId = (s: GameState, n: N) => `${QID(n)}-${seq(s, n)}`;
export const accepted = (s: GameState, n: N) => v(s, n, 'acc') > 0;
export const paid = (s: GameState, id: string) => C.noted(s, 'paid:' + id) > 0;
/** Days a repaired or inspected target rests before it can be offered again. */
export const COOLDOWN = 3;
const cooling = (s: GameState, target: string) => { const d = C.recall(s, 'cool:' + target); return d > 0 && day(s) - d < COOLDOWN; };
const PER_INSTANCE = ['var', 'acc', 'day', 'mat', 'step', 'ack', 'win', 'clues', 'remedy', 'down', 'checks', 'file', 'done'];

/** Seeded pick: the same template, instance and day always give the same job. Returns an index into `all` (or -1). */
function pick<T>(s: GameState, n: N, all: T[], ok: (t: T) => boolean): number {
  const open = all.map((t, i) => [t, i] as const).filter(([t]) => ok(t));
  if (!open.length) return -1;
  return open[hashString(`${QID(n)}:${seq(s, n) + 1}:${day(s)}`) % open.length][1];
}
/** The offered job (the first entry before anything is offered, so text is always readable; logic checks `accepted`). */
function variant<T>(s: GameState, n: N, all: T[]): T { const i = v(s, n, 'var'); return all[i ? i - 1 : 0]; }
/** Pay one instance exactly once. Returns the receipt line, or null when it was already paid. */
function payOnce(s: GameState, n: N, fee: number, what: string): string | null {
  const id = instanceId(s, n);
  if (!C.note(s, 'paid:' + id)) return null;
  s.crowns += fee; G.count(s, 'crownsEarned', fee); setv(s, n, 'done', 1);
  G.log(s, `Receipt ${orderNo(s, n)}: ${fee} crowns for ${what}.`, 'good');
  return id;
}
/** Back to "nothing on offer": the instance number stays used; everything else about it is cleared. */
function reset(s: GameState, n: N) {
  for (const k of PER_INSTANCE) if (v(s, n, k)) setv(s, n, k, 0);
  delete s.quests[QID(n)];
}
function offerVariant<T>(s: GameState, n: N, all: T[], ok: (t: T) => boolean) { const i = pick(s, n, all, ok); setv(s, n, 'var', i + 1); }
function accept(s: GameState, n: N) { if (accepted(s, n)) return; setv(s, n, 'seq', seq(s, n) + 1); setv(s, n, 'acc', 1); setv(s, n, 'day', day(s)); }
const withdraw = (n: N, npc: string, cond: (s: GameState) => boolean, reply: string): TalkOpt => ({ npc, label: 'Withdraw from this job.', cond, reply, then: s => reset(s, n) });
const at = (s: GameState, n: N, st: number) => K.at(s, QID(n), st);

// ───────────── K01: A Work Order with a Witness ─────────────
type Repair = { target: string; what: string; client: string; clientName: string; fee: number; mats: string };
export const REPAIRS: Repair[] = [
  { target: 'mbx_notice', what: 'the loose notice bracket on the contract board\'s east post', client: 'brannic', clientName: 'Brannic', fee: 18, mats: 'two iron straps and four nails from the town store (4 crowns, already taken out of the fee)' },
  { target: 'mbx_toolmark', what: 'the cracked winch bracket at the well', client: 'petch', clientName: 'Old Petch, who sits by the well every day', fee: 20, mats: 'one oak cleat and a bolt from the town store (5 crowns, already taken out of the fee)' },
  { target: 'mbx_shelf', what: 'the sagging bread-shelf bracket at Bram\'s stall', client: 'bram', clientName: 'Bram', fee: 16, mats: 'one forged bracket from Dorran\'s offcuts (3 crowns, already taken out of the fee)' },
];
const repair = (s: GameState) => variant(s, 1, REPAIRS);
const repairText = (r: Repair) => `${r.what}. Fee ${r.fee} crowns, paid once on completion. Materials: ${r.mats}. The person it affects: ${r.clientName}. It matters because people use it every day`;
const K01: Quest = {
  id: 'mbx_k01', name: 'A Work Order with a Witness', kind: 'side',
  blurb: 'A small public repair, priced before you take it, signed off by the person it affects.',
  available: s => C.open(s) && qDone(s, 'mbx_m02') && pick(s, 1, REPAIRS, r => !cooling(s, r.target)) >= 0,
  offer: { npc: 'brannic', label: 'Any public repairs going?', cond: duty('brannic'),
    reply: '"One. I\'ll read you the order, fee and all, before you say yes. Saying no costs nothing."', then: s => offerVariant(s, 1, REPAIRS, r => !cooling(s, r.target)) },
  stages: [
    { text: s => `Review the work order with Brannic: ${repairText(repair(s)!)}`, where: 'npc:brannic', done: s => accepted(s, 1), talks: [
      { npc: 'brannic', label: 'Read me the order again.', preview: true, cond: duty('brannic'), reply: s => `"${repairText(repair(s)!)}. Cancel before the materials are used and it costs you nothing."` },
      { npc: 'brannic', label: final('Accept this work order'), commit: true, cond: duty('brannic'), reply: s => `"Order ${orderNo(s, 1)}." He writes the number on the docket. "Materials are at the store with that number on them."`, then: s => accept(s, 1) },
      withdraw(1, 'brannic', duty('brannic'), '"Struck off. No charge."'),
    ] },
    { text: s => `Inspect ${repair(s)!.what} and draw the stated materials (${repair(s)!.mats})`, where: s => repair(s)!.target, done: s => v(s, 1, 'mat') > 0,
      talks: [withdraw(1, 'brannic', duty('brannic'), '"Nothing drawn yet, so nothing owed. Struck off."')] },
    { text: s => `Do the repair: ${repair(s)!.what}`, where: s => repair(s)!.target, done: s => v(s, 1, 'step') > 0 },
    { text: s => `Get ${repair(s)!.clientName} to sign for it, or post a public completion record on the maintenance board in the square`, where: s => `npc:${repair(s)!.client}`, done: s => v(s, 1, 'done') > 0,
      talks: REPAIRS.map(r => ({ npc: r.client, label: final('The repair is done. Will you sign for it?'), commit: true as const,
        cond: both(duty(r.client), s => repair(s) === r),
        reply: (s: GameState) => `"I'll sign." ${r.clientName.split(',')[0]} looks it over, then initials the docket. ${payLine(s, 1, r.fee, r.what, 'an agreed sign-off')}`,
        then: (s: GameState) => { setv(s, 1, 'ack', 1); finishRepair(s, r); } })) },
  ],
};
function payLine(s: GameState, n: N, fee: number, what: string, how: string) { void what; return paid(s, instanceId(s, n)) ? `Receipt ${orderNo(s, n)}: ${fee} crowns, by ${how}.` : ''; }
function finishRepair(s: GameState, r: Repair) { if (payOnce(s, 1, r.fee, r.what)) C.remember(s, 'cool:' + r.target, day(s)); }

// ───────────── K02: Carry What the Road Allows ─────────────
type Delivery = { to: string; toName: string; place: string | null; where: string; fee: number; days: number };
export const DELIVERIES: Delivery[] = [
  { to: 'tomlin', toName: 'Tomlin', place: null, where: 'the Gilded Tankard, in town', fee: 12, days: 1 },
  { to: 'greta', toName: 'Greta', place: 'place:ashford', where: 'the Ashford bathhouse, over the Wend bridge', fee: 28, days: 3 },
  { to: 'hesk', toName: 'Orla Hesk', place: 'place:fernhollow', where: 'the longhouse in Fernhollow, over the heath', fee: 30, days: 3 },
  { to: 'treloar', toName: 'Treloar', place: 'place:gullhaven', where: 'Gullhaven, down the Saltway', fee: 32, days: 3 },
];
const CARGO = ['a sealed parcel of letters', 'a crate of lamp glass, packed in straw (fragile; it rides in your pack like any parcel)', 'a sack of spare hinges and latches (heavy-looking, but it rides in your pack like any parcel)'];
/** A route is open when the player has reached that place; the town is always open. Closed roads are never offered. */
export const routeOpen = (s: GameState, d: Delivery) => !d.place || s.discovered.includes(d.place);
const delivery = (s: GameState) => variant(s, 2, DELIVERIES);
const cargo = (s: GameState) => CARGO[hashString(`${instanceId(s, 2)}:cargo`) % CARGO.length];
const manifest = (s: GameState) => { const d = delivery(s)!; return `${cargo(s)} for ${d.toName} at ${d.where}. Window: ${d.days === 1 ? 'by the end of tomorrow' : `within ${d.days} days`}. Fee ${d.fee} crowns, paid once, on proof of receipt. There is one road; a missed window can be renegotiated with no charge`; };
const K02: Quest = {
  id: 'mbx_k02', name: 'Carry What the Road Allows', kind: 'side',
  blurb: 'A delivery on a road that is actually open, priced before you take it.',
  available: s => C.open(s) && qDone(s, 'mbx_m02') && !s.quests.mbx_k02,
  offer: { npc: 'brannic', label: 'Anything that needs carrying?', cond: duty('brannic'),
    reply: '"I only post jobs on roads you can use. Here is the manifest."', then: s => offerVariant(s, 2, DELIVERIES, d => routeOpen(s, d)) },
  stages: [
    { text: s => `Review the manifest with Brannic: ${manifest(s)}`, where: 'npc:brannic', done: s => accepted(s, 2), talks: [
      { npc: 'brannic', label: 'Read me the manifest again.', preview: true, cond: duty('brannic'), reply: s => `"${manifest(s)}."` },
      { npc: 'brannic', label: final('Accept this manifest'), commit: true, cond: duty('brannic'), reply: s => `"Manifest ${orderNo(s, 2)}." He hands it over, sealed.`,
        then: s => { accept(s, 2); setv(s, 2, 'win', day(s) + delivery(s)!.days); } },
      withdraw(2, 'brannic', duty('brannic'), '"Torn up. No charge."'),
    ] },
    { text: s => { const d = delivery(s)!; return `Deliver it to ${d.toName} at ${d.where}${day(s) > v(s, 2, 'win') ? ' (the window has passed: Brannic will renegotiate it, no charge)' : ` by the end of day ${v(s, 2, 'win')}`}`; },
      where: s => `npc:${delivery(s)!.to}`, done: s => v(s, 2, 'ack') > 0, talks: [
      ...DELIVERIES.map(d => ({ npc: d.to, label: 'A delivery for you, from Brannic.', cond: both(duty(d.to), s => delivery(s) === d && day(s) <= v(s, 2, 'win')),
        reply: (s: GameState) => `${d.toName} checks the seal, opens it, and signs the slip: "${cargo(s).split(' (')[0]}, received." The signed slip is your proof.`, then: (s: GameState) => setv(s, 2, 'ack', 1) })),
      { npc: 'brannic', label: 'I missed the window. Can we renegotiate?', cond: both(duty('brannic'), s => day(s) > v(s, 2, 'win')),
        reply: s => `"Roads are roads." He writes a new date. "Same fee. No charge for the delay." New window: by the end of day ${v(s, 2, 'win')}.`,
        then: s => setv(s, 2, 'win', day(s) + delivery(s)!.days) },
      withdraw(2, 'brannic', duty('brannic'), '"Bring it back and we\'re square. No charge."'),
    ] },
    { text: 'Bring the signed slip back to Brannic', where: 'npc:brannic', done: s => v(s, 2, 'done') > 0, talks: [
      { npc: 'brannic', label: 'Here is the signed slip.', cond: duty('brannic'),
        reply: s => `He files the slip under the manifest number and enters it in the public delivery record. ${payLine(s, 2, delivery(s)!.fee, '', 'proof of receipt')}`,
        then: s => { const d = delivery(s)!; payOnce(s, 2, d.fee, `a delivery to ${d.toName}`); } },
    ] },
  ],
};

// ───────────── K03: A Threat Worth Naming ─────────────
type Hazard = { id: 'wolves' | 'tool' | 'tracks'; claim: string; clue1: string; clue2: string; remedy: string; done: string };
export const HAZARDS: Hazard[] = [
  { id: 'wolves', claim: 'Wolves at the north work yard; the crew won\'t go out.', clue1: 'Fresh wolf prints, two animals, circling the yard.', clue2: 'A torn feed sack, dragged off toward the trees.',
    remedy: 'Drive off the two wolves at the yard (they will fight).', done: 'The two wolves are gone; the crew can work.' },
  { id: 'tool', claim: 'Something wrecked the saw-horse at the north work yard in the night. Must be wolves.', clue1: 'The saw-horse leg has split along an old crack; the break is clean and dry.', clue2: 'No prints near it at all, only the crew\'s boots.',
    remedy: 'Repair the split saw-horse leg.', done: 'The saw-horse stands square again.' },
  { id: 'tracks', claim: 'A beast has been at the north work yard. Big prints everywhere.', clue1: 'Big prints, yes: a dog\'s, with a dragging lead mark beside them.', clue2: 'A tuft of brown fur on the gate, and a chewed glove.',
    remedy: 'Post a notice for the dog\'s owner at the yard gate.', done: 'The notice is up; somebody\'s dog has been going walkabout.' },
];
export const K03_SITE: [number, number] = [-30.0, 52.5];
export const K03_TAG = 'mbx_k03';
const hazard = (s: GameState) => variant(s, 3, HAZARDS);
const k03Fee = 24;
const K03: Quest = {
  id: 'mbx_k03', name: 'A Threat Worth Naming', kind: 'side',
  blurb: 'A reported hazard at a work site. It pays for what the evidence shows, not for a body.',
  available: s => C.open(s) && qDone(s, 'mbx_m03') && !s.quests.mbx_k03,
  offer: { npc: 'fenn', label: 'Anyone reporting trouble out at a work site?', cond: duty('fenn'),
    reply: '"There\'s a report. I\'ll tell it you as it was told me: a report, not a fact."', then: s => offerVariant(s, 3, HAZARDS, () => true) },
  stages: [
    { text: s => `Take the report from Fenn: "${hazard(s)!.claim}" Fee ${k03Fee} crowns for resolving what is actually there, paid once; anything you fight drops what it always drops`, where: 'npc:fenn', done: s => accepted(s, 3), talks: [
      { npc: 'fenn', label: 'Tell me the report again.', preview: true, cond: duty('fenn'), reply: s => `"Word for word: '${hazard(s)!.claim}' Could be true. Look first. ${k03Fee} crowns when the yard is usable again."` },
      { npc: 'fenn', label: final('Take the job'), commit: true, cond: duty('fenn'), reply: s => `"Job ${orderNo(s, 3)}. Go and look." He chalks it on his slate.`, then: s => accept(s, 3) },
      withdraw(3, 'fenn', duty('fenn'), '"Fair. I\'ll find someone else. No harm."'),
    ] },
    { text: 'Inspect two clues at the north work yard', where: 'mbx_k_clue1', done: s => v(s, 3, 'clues') >= 3,
      talks: [withdraw(3, 'fenn', duty('fenn'), '"Fair. What you saw is yours to tell or not."')] },
    { text: s => `Resolve what the clues show: ${hazard(s)!.remedy}`, where: s => hazard(s)!.id === 'wolves' ? 'mbx_k_clue1' : 'mbx_k_site', done: s => v(s, 3, 'remedy') > 0 },
    { text: 'Walk the work route through the yard to show it is usable', where: 'mbx_k_site', done: s => v(s, 3, 'step') > 0 },
    { text: 'Tell Fenn what was really there', where: 'npc:fenn', done: s => v(s, 3, 'done') > 0, talks: [
      { npc: 'fenn', label: 'The yard is usable. Here is what it was.', cond: duty('fenn'),
        reply: s => `"${hazard(s)!.done}" He writes cause and remedy on the board. ${payLine(s, 3, k03Fee, '', 'the cause found and fixed')}`,
        then: s => { payOnce(s, 3, k03Fee, `the north work yard (${hazard(s)!.id})`); } },
    ] },
  ],
};
/** K03: how many tagged animals the hostile variant still wants on the ground (0 otherwise). */
export function hazardWanted(s: GameState): number {
  if (!C.open(s) || !at(s, 3, 2) || hazard(s)?.id !== 'wolves') return 0;
  return Math.max(0, 2 - v(s, 3, 'down'));
}
/** A tagged animal is down. Only the job's own animals count; nothing else changes the job. */
export function hazardDown(s: GameState) {
  if (!hazardWanted(s)) return;
  setv(s, 3, 'down', v(s, 3, 'down') + 1);
  if (v(s, 3, 'down') >= 2) { setv(s, 3, 'remedy', 1); G.log(s, 'The second wolf breaks off and does not come back. The yard is quiet.', 'good'); }
}
/** Retreat: the animals settle; the clues you read stay read. */
export function hazardRetreat(s: GameState) { if (hazardWanted(s) && v(s, 3, 'down') > 0) setv(s, 3, 'down', 0); }

// ───────────── K04: The Next Inspection ─────────────
type Check = { target: string; what: string; checks: string[] };
export const INSPECTIONS: Check[] = [
  { target: 'mbx_m_sluice', what: 'the diversion sluice by the east lane', checks: ['the latch holds under a full pull', 'the overflow channel is clear', 'the posted flow card matches the gauge'] },
  { target: 'mbx_m_stone', what: 'the mill\'s service stone', checks: ['TEST mode refuses an unsigned order', 'the refusal is logged as a fault, not a debt'] },
  { target: 'mbx_f_junction', what: 'the service junction west of the square', checks: ['the essential circuits are tagged', 'the cover is sealed', 'the hum is within the posted band'] },
];
/** The committed policy's maintainer: who offers inspections and approves their filing. */
export const APPROVER: Record<PolicyId, { npc: (s: GameState) => string; name: (s: GameState) => string; sign: string }> = {
  register: { npc: s => C.clerk(s), name: s => C.CLERK_NAME[C.clerk(s)] + ', keeping the register at the Counting House', sign: 'entered in the Custodial Register' },
  consent: { npc: () => 'sera', name: () => 'Sera, this quarter\'s neighbour mediator', sign: 'carried round on a consent card' },
  circuits: { npc: () => 'lira', name: () => 'Lira, who signs the posted schedule', sign: 'added to the posted inspection schedule' },
  board: { npc: () => 'brannic', name: () => 'Brannic, for the Living Charter board', sign: 'pinned for the Living Charter board' },
};
const inspection = (s: GameState) => variant(s, 4, INSPECTIONS);
/** Whether this instance finds a fault: seeded per instance, so a reload or a repeat sees the same result. */
export const faultFound = (s: GameState) => hashString(`${instanceId(s, 4)}:fault`) % 3 === 0;
const k04Fee = 15;
const approver = (s: GameState) => APPROVER[policy(s) ?? 'board'];
const approverHere = (s: GameState) => C.onDuty(s, approver(s).npc(s));
const K04: Quest = {
  id: 'mbx_k04', name: 'The Next Inspection', kind: 'side',
  blurb: 'A routine inspection of one installed safeguard, under the rules the town chose.',
  available: s => C.open(s) && qDone(s, 'mbx_m11') && !!policy(s) && pick(s, 4, INSPECTIONS, c => !cooling(s, c.target)) >= 0,
  offer: { npc: 'brannic', label: 'Is an inspection due?', cond: duty('brannic'),
    reply: s => `"One's due. It goes through ${approver(s).name(s)}, under the ${policyName(s)}. Nothing about the choice itself is open again; this is only upkeep."`,
    then: s => offerVariant(s, 4, INSPECTIONS, c => !cooling(s, c.target)) },
  stages: [
    { text: s => `Review the inspection: ${inspection(s)!.what}, ${inspection(s)!.checks.length} checks, fee ${k04Fee} crowns, approved by ${approver(s).name(s)}`, where: 'npc:brannic', done: s => accepted(s, 4), talks: [
      { npc: 'brannic', label: 'Read me the inspection sheet again.', preview: true, cond: duty('brannic'), reply: s => `"${inspection(s)!.what}: ${inspection(s)!.checks.join('; ')}. ${k04Fee} crowns, once. It is ${approver(s).sign}."` },
      { npc: 'brannic', label: final('Take the inspection'), commit: true, cond: duty('brannic'), reply: s => `"Inspection ${orderNo(s, 4)}."`, then: s => accept(s, 4) },
      withdraw(4, 'brannic', duty('brannic'), '"Someone else will take it. No charge."'),
    ] },
    { text: s => `Make the ${inspection(s)!.checks.length} checks on ${inspection(s)!.what} (${v(s, 4, 'checks')} done)`, where: s => inspection(s)!.target, done: s => v(s, 4, 'checks') >= inspection(s)!.checks.length },
    { text: s => `File the result with ${approver(s).name(s)}${approverHere(s) ? '' : ' (not there now: you can post a pending public record on the maintenance board in the square instead)'}`,
      where: s => approverHere(s) ? `npc:${approver(s).npc(s)}` : 'mbx_m_hearing', done: s => v(s, 4, 'file') > 0,
      talks: ['tolan', 'lira', 'brannic', 'sera'].flatMap(npc => fileTalks(npc)) },
    { text: s => v(s, 4, 'file') === 2 ? `Hang the restriction notice, naming the safe alternative, on ${inspection(s)!.what}` : `Hang the inspection tag on ${inspection(s)!.what}`,
      where: s => inspection(s)!.target, done: s => v(s, 4, 'done') > 0 },
  ],
};
const policyName = (s: GameState) => ({ register: 'Custodial Register', consent: 'Household Consent', circuits: 'Separate Circuits', board: 'Living Charter board' })[policy(s) ?? 'board'];
function fileTalks(npc: string): TalkOpt[] {
  const mine = (s: GameState) => approver(s).npc(s) === npc && C.onDuty(s, npc);
  return [
    { npc, label: final('File a pass.'), commit: true, cond: both(mine, s => !faultFound(s)), reply: s => `"Pass." It is ${approver(s).sign}. "Hang the tag and it's done."`, then: s => setv(s, 4, 'file', 1) },
    { npc, label: final('File it: repair the fault now.'), commit: true, cond: both(mine, faultFound), reply: s => `"Fix it, then." It is ${approver(s).sign}. You make the small correction on the spot. "Hang the tag."`, then: s => setv(s, 4, 'file', 1) },
    { npc, label: final('File it: a scheduled restriction, with a safe alternative.'), commit: true, cond: both(mine, faultFound),
      reply: s => `"Restricted until the next round; people use the other side meanwhile." It is ${approver(s).sign}. "Hang the notice so nobody is surprised."`, then: s => setv(s, 4, 'file', 2) },
  ];
}

// ───────────── world objects and dispatch ─────────────
export type WorkProp = 'mbx_k_clue1' | 'mbx_k_clue2' | 'mbx_k_site';
export function workProps(s: GameState): Record<WorkProp, boolean> {
  const o = C.open(s) && !!s.quests.mbx_k03 && accepted(s, 3);
  return { mbx_k_clue1: o, mbx_k_clue2: o, mbx_k_site: o };
}
/** Using an object while a job points at it. Returns null when no job wants it (the object's own text then shows). */
export function useWorkProp(s: GameState, id: string): string | null {
  if (!C.open(s)) return null;
  const r = repair(s);
  if (r && r.target === id && accepted(s, 1)) {
    if (at(s, 1, 1)) { setv(s, 1, 'mat', 1); return `You look ${r.what} over and draw the materials marked ${orderNo(s, 1)}: ${r.mats.split(' (')[0]}. From now on, a cancellation keeps your progress for later.`; }
    if (at(s, 1, 2)) { setv(s, 1, 'step', 1); return `You fix ${r.what}. Solid. Now it needs ${r.clientName.split(',')[0]}'s signature, or a public completion record.`; }
  }
  const c = inspection(s);
  if (c && c.target === id && accepted(s, 4)) {
    if (at(s, 4, 1)) { const i = v(s, 4, 'checks'); setv(s, 4, 'checks', i + 1);
      const last = i + 1 >= c.checks.length; return `Check ${i + 1} of ${c.checks.length}: ${c.checks[i]}.${last ? (faultFound(s) ? ' One thing is off: it works, but only just. Worth a correction or a restriction.' : ' Everything holds.') : ''}`; }
    if (at(s, 4, 3)) { const restricted = v(s, 4, 'file') === 2; payOnce(s, 4, k04Fee, `the inspection of ${c.what}`); C.remember(s, 'cool:' + c.target, day(s));
      return restricted ? `You hang the notice: "Restricted until the next round. Use the other side meanwhile." It names the date and who approved it.` : `You hang the tag: today's date, the result, and who approved it.`; }
  }
  if (id === 'mbx_m_hearing' && c && at(s, 4, 2) && !approverHere(s)) {
    if (!v(s, 4, 'file')) setv(s, 4, 'file', faultFound(s) ? 2 : 1);
    return `${approver(s).name(s).split(',')[0]} isn't here, so you pin a pending public record: the checks, the result${faultFound(s) ? ', and a restriction with a safe alternative until it is reviewed' : ''}. It will be ${approver(s).sign} when they're back.`;
  }
  if (id === 'mbx_m_hearing' && r && at(s, 1, 3)) {
    setv(s, 1, 'ack', 2); finishRepair(s, r);
    return `You pin a public completion record for ${r.what}: what was done, today's date, and that ${r.clientName.split(',')[0]} can ask about it at the board.`;
  }
  const h = hazard(s);
  if (h && accepted(s, 3) && (id === 'mbx_k_clue1' || id === 'mbx_k_clue2' || id === 'mbx_k_site')) {
    if (id === 'mbx_k_clue1' || id === 'mbx_k_clue2') { const bit = id === 'mbx_k_clue1' ? 1 : 2; setv(s, 3, 'clues', v(s, 3, 'clues') | bit); return id === 'mbx_k_clue1' ? h.clue1 : h.clue2; }
    if (at(s, 3, 2) && h.id !== 'wolves') { setv(s, 3, 'remedy', 1); return h.id === 'tool' ? 'You splint and bolt the split leg. The saw-horse stands square.' : 'You pin a notice on the gate: "Brown dog, trailing a lead, seen here. Please keep it in." Nothing to fight.'; }
    if (at(s, 3, 2)) return 'The yard is not safe to work yet.';
    if (at(s, 3, 3)) { setv(s, 3, 'step', 1); return 'You walk the work route end to end: gate, saw-pit, stack, gate. Usable.'; }
    return 'The north work yard: a saw-pit, a stack of split timber, a gate.';
  }
  return null;
}
/** Runs at every quest update: a finished job clears the next morning, so a fresh one can be offered. */
export function workTick(s: GameState) {
  for (const n of [1, 2, 3, 4] as N[]) {
    const p = s.quests[QID(n)];
    if (p?.state === 'done' && day(s) > p.doneDay) reset(s, n);
  }
}
export const WORK_QUESTS = [K01, K02, K03, K04];
