// The Charter of the Living, N07 (West): the Fernhollow road, mbx_w01–mbx_w04. Original text; the roadworks are fictional.
// Cast bound to verified Westmarch residents (npcs_west.ts):
//   road-worker role         Tobin Crake, Fernhollow's smith, who is paid from the road wage for its ironwork and mending
//   carrier role             Nettle Smeath, who carts the Smeaths' charcoal along the Heath Road
//   wage area, road board    Orla Hesk, headwoman of Fernhollow
//   bridge expert (W03)      Marra Quill, boatwright: timber in wet ground is her trade
//   joint reader (W02)       Dorran, in Millbrook, from a tracing
//   patrol advice (W03)      Captain Renn, in Millbrook
// "The bridge" of W03 is bound to Fernhollow's marsh boardwalk: the West has no road bridge, and the card's point
// (a sound crossing whose next inspection nobody owns) fits the boardwalk without inventing a structure.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

K.objectives([
  { id: 'mbx_w01_detour', q: 'mbx_w01', st: 0, holds: has('detourWalked') },
  { id: 'mbx_w01_culvert', q: 'mbx_w01', st: 0, holds: has('culvertMarker') },
  { id: 'mbx_w01_wages', q: 'mbx_w01', st: 1, holds: s => C.heard(s, 'wageMap') },
  { id: 'mbx_w01_nettle', q: 'mbx_w01', st: 1, holds: s => C.heard(s, 'nettleRoute') },
  { id: 'mbx_w02_joints', q: 'mbx_w02', st: 0, holds: has('cartJoints') },
  { id: 'mbx_w02_dorran', q: 'mbx_w02', st: 1, holds: s => C.knows(s, 'jointReading') },
  { id: 'mbx_w03_markers', q: 'mbx_w03', st: 0, holds: has('trestleMarks') },
  { id: 'mbx_w03_cert', q: 'mbx_w03', st: 0, holds: has('boardwalkCert') },
  { id: 'mbx_w03_marra', q: 'mbx_w03', st: 1, holds: s => C.knows(s, 'loadShown') },
  { id: 'mbx_w03_renn', q: 'mbx_w03', st: 1, holds: s => C.heard(s, 'rennMarsh') },
  { id: 'mbx_w04_budgets', q: 'mbx_w04', st: 0, holds: s => C.heard(s, 'budgetTobin') && C.heard(s, 'budgetNettle') },
  { id: 'mbx_w04_shift', q: 'mbx_w04', st: 2, holds: s => C.knows(s, 'firstShiftSeen') },
]);

const HESK = 'Orla Hesk: the longhouse in Fernhollow, 07:00–16:00';
const TOBIN = 'Tobin Crake: his smithy in Fernhollow, 07:00–18:00';
const MARRA = 'Marra Quill: her boat shed in Fernhollow, 07:00–18:00';
const NETTLE = 'Nettle Smeath: the Smeaths\' camp on the heath, 06:00–22:00';
const after = (s: GameState, q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
/** Extra walking the detour adds, from the posted route: kept as one number everyone quotes. */
export const DETOUR_EXTRA_M = 40;

// ───────────── mbx_w01: A Road Worn Crooked ─────────────
const W01: Quest = {
  id: 'mbx_w01', name: 'A Road Worn Crooked', kind: 'side',
  blurb: 'Where the Heath Road comes into Fernhollow, carts swing round a sagging culvert. The wage map still pays for the straight road nobody uses.',
  available: s => C.open(s) && qDone(s, 'mbx_m04'),
  offer: { npc: 'nettle', label: 'Your carts come into Fernhollow off the road. Why?', cond: duty('nettle'),
    reply: '"Because the road has a hole in it, near enough." Nettle doesn\'t look up from the fire. "The culvert by the village sags. We go round, on the grass. Then the headwoman\'s men tell us we\'re tearing up the verge, and the road wage goes to mending a stretch we can\'t use. Go and look. Walk it the way we do."' },
  stages: [
    stage('mbx_w01', 0, { text: 'Walk the worn detour round the culvert where the Heath Road enters Fernhollow, and read the culvert\'s work marker (from the road; there\'s a rail)',
      where: s => !has('detourWalked')(s) ? 'mbx_wr_detour' : 'mbx_wr_culvert' }),
    stage('mbx_w01', 1, { text: `Ask Orla Hesk which stretch the road wage pays for (${HESK}); ask Nettle which way the carts really go (${NETTLE})`,
      where: s => !C.heard(s, 'wageMap') ? 'npc:hesk' : 'npc:nettle',
      talks: [
        { npc: 'hesk', label: 'Which stretch does the road wage pay to mend?', cond: both(duty('hesk'), not(s => C.heard(s, 'wageMap'))),
          reply: '"The road as the map draws it. Straight over the culvert." Hesk unrolls it on the longhouse table. "The map is older than me. The carts went round before I was headwoman. I fined two carters last spring for the verge." She stops. "Ah."',
          then: s => C.hear(s, 'wageMap') },
        { npc: 'nettle', label: 'Which way do the carts really go, and how much further is it?', cond: both(duty('nettle'), not(s => C.heard(s, 'nettleRoute'))),
          reply: `"South round the culvert, over the grass and back. About forty paces more, and a hard pull up the bank when it's wet." He shrugs. "Nobody wants the verge. We want to not tip over."`,
          then: s => C.hear(s, 'nettleRoute') },
      ] }),
    stage('mbx_w01', 2, { text: `Settle the road with Orla Hesk (${HESK})`, where: 'npc:hesk',
      talks: [
        { npc: 'hesk', label: 'Do the carters owe a fine for the verge?', preview: true, cond: duty('hesk'),
          reply: '"No. They were keeping out of a hole my map pretended wasn\'t there." She writes something small. "Last spring\'s two fines are repaid. That\'s not a choice; that\'s owed."' },
        { npc: 'hesk', label: 'What would marking the detour officially do?', preview: true, cond: duty('hesk'),
          reply: `"Stakes and a sign: 'Road goes round. ${DETOUR_EXTRA_M} paces more.' The wage moves to the detour while Tobin surveys the culvert. Carts use it; walkers too. A slow pull when it rains, said plainly."` + NOTHING_YET },
        { npc: 'hesk', label: 'And closing the bad stretch?', preview: true, cond: duty('hesk'),
          reply: `"A barrier on the sagging stretch and Tobin at the detour on market days to help carts up the bank. Safer, and costs a man's day each week. Still ${DETOUR_EXTRA_M} paces more."` + NOTHING_YET },
        later('hesk', 'Let me think on it.', '"Think. The culvert won\'t get better while you do, but it won\'t get much worse."', duty('hesk')),
        { npc: 'hesk', label: final('Mark the detour officially and move the wage to it while the culvert is surveyed.'), commit: true, cond: duty('hesk'),
          reply: '"Marked." She amends the map in red. "The road is where the road is."', then: s => { C.commit(s, 'mbx_w01', 1); } },
        { npc: 'hesk', label: final('Close the sagging stretch; staff the detour on market days.'), commit: true, cond: duty('hesk'),
          reply: '"Closed, and staffed." She amends the map in red. "Tobin will grumble. Tobin is paid."', then: s => { C.commit(s, 'mbx_w01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_w01', s => C.learn(s, 'roadMapped')); },
  rewardText: 'The road on the map is the road people use. The verge fines are repaid, and the mismatch is written down as evidence, not blame.',
};

// ───────────── mbx_w02: The Cart Left Standing ─────────────
const W02: Quest = {
  id: 'mbx_w02', name: 'The Cart Left Standing', kind: 'side',
  blurb: 'Nettle\'s broken charcoal cart is held at the longhouse as evidence for the road-wage dispute, and without it he can\'t earn the repair.',
  available: s => C.open(s) && qDone(s, 'mbx_w01'),
  offer: { npc: 'nettle', label: 'Where\'s your cart?', cond: duty('nettle'),
    reply: '"Behind the longhouse, wheel off, held as evidence." Nettle laughs without much in it. "Evidence of what my cart did on their culvert. I need it to carry the charcoal to pay for mending it. They need it to prove the culvert broke it. We\'re both right and I\'m the one sitting here."' },
  stages: [
    stage('mbx_w02', 0, { text: 'Look at the held cart beside the longhouse: the broken wheel joint and the matching joint that held, and take a tracing of both', where: 'mbx_wr_cart' }),
    stage('mbx_w02', 1, { text: 'Show the tracing to Dorran in Millbrook (the forge, 07:00–18:00)', where: 'npc:dorran',
      talks: [{ npc: 'dorran', label: 'Can you read a cart joint from a tracing?', cond: both(duty('dorran'), has('cartJoints'), not(s => C.knows(s, 'jointReading'))),
        reply: '"From this? Easily." Dorran lays the two tracings side by side. "The good joint is pegged and sound. The broken one sheared across the grain, all at once, the way it does when a wheel drops into a hole with a load on. Not rot, not neglect. A bump it was never built for." He signs the corner. "Tell them a smith said so."',
        then: s => C.learn(s, 'jointReading') }] }),
    stage('mbx_w02', 2, { text: `Agree how the cart is released with Orla Hesk (${HESK}); the tracing stays as the evidence`, where: 'npc:hesk',
      talks: [
        { npc: 'hesk', label: 'Does the cart itself need to stay held now?', preview: true, cond: both(duty('hesk'), s => C.knows(s, 'jointReading')),
          reply: '"Not with a signed tracing and a smith\'s reading. The tracing goes in the road file; the cart goes home." She nods. "Evidence that can\'t earn is a strange sort of evidence."' },
        { npc: 'hesk', label: 'What would a load limit mean for Nettle?', preview: true, cond: duty('hesk'),
          reply: '"Tobin pegs a temporary wheel, the cart carries half loads till the new wheel is made on the first of next month, and Nettle runs twice as often for a while." ' + NOTHING_YET },
        { npc: 'hesk', label: 'And a shared cart?', preview: true, cond: duty('hesk'),
          reply: '"Marra\'s hand-cart, if she agrees, shared on a written schedule till Nettle\'s is mended. Nettle keeps his own route; Marra keeps her mornings."' + NOTHING_YET },
        { npc: 'marra', label: 'Would you lend your hand-cart to Nettle on a schedule?', cond: both(duty('marra'), not(s => C.heard(s, 'marraLends'))),
          reply: '"Afternoons, yes. Mornings I haul planks." Marra wipes her hands. "Written down, and he greases it. Then yes."', then: s => C.hear(s, 'marraLends') },
        later('hesk', 'Not yet.', '"The cart\'s not going anywhere. That was the trouble."', duty('hesk')),
        { npc: 'hesk', label: final('Release the cart with a temporary wheel and a half-load limit until its repair date.'), commit: true, cond: both(duty('hesk'), s => C.knows(s, 'jointReading')),
          reply: '"Released, half loads, new wheel on the first." She files the tracing. "And it says why it broke."', then: s => { C.commit(s, 'mbx_w02', 1); } },
        { npc: 'hesk', label: final('Release the cart for mending; Nettle shares Marra\'s hand-cart, afternoons, on a schedule.'), commit: true, cond: both(duty('hesk'), s => C.knows(s, 'jointReading') && C.heard(s, 'marraLends')),
          reply: '"Released for mending; the hand-cart, afternoons." She files the tracing. "Written down, and he greases it."', then: s => { C.commit(s, 'mbx_w02', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_w02', s => C.learn(s, 'cartReleased')); },
  rewardText: 'Nettle carries charcoal again. The evidence is safe in the road file, as a signed tracing, wherever the cart goes.',
};

// ───────────── mbx_w03: What Holds the Bridge ─────────────
const W03: Quest = {
  id: 'mbx_w03', name: 'What Holds the Bridge', kind: 'side',
  blurb: 'Fernhollow\'s marsh boardwalk is sound. Its certificate says so. What it doesn\'t say is who inspects it next.',
  available: s => C.open(s) && qDone(s, 'mbx_w01'),
  offer: { npc: 'marra', label: 'Is the marsh boardwalk safe?', cond: duty('marra'),
    reply: '"Today? Yes. I walked it last week." Marra frowns. "But the certificate at the head of it was signed in a hurry when the old inspector left, and it has a line for the next inspection with nobody\'s name in it. Sound now isn\'t sound next spring."' },
  stages: [
    stage('mbx_w03', 0, { text: 'At the head of the marsh boardwalk, south of Fernhollow, look at the first trestle\'s brands and read the posted certificate',
      where: s => !has('trestleMarks')(s) ? 'mbx_wr_trestle' : 'mbx_wr_cert' }),
    stage('mbx_w03', 1, { text: `Ask Marra to show what the boardwalk will take (${MARRA}); ask Captain Renn what the patrols advise (the South Gate in Millbrook, 06:00–23:00)`,
      where: s => !C.knows(s, 'loadShown') ? 'npc:marra' : 'npc:renn',
      talks: [
        { npc: 'marra', label: 'Can you show me what the boardwalk will safely take?', cond: both(duty('marra'), not(s => C.knows(s, 'loadShown'))),
          reply: '"On the first span, with my sandbags, where it\'s shallow." She stacks four sacks on the boards, then six; the boards settle a finger\'s width and no more. "Walkers and hand-carts, yes. A loaded charcoal cart, not till the piles are looked at properly. That\'s all I\'ll put my name to."',
          then: s => C.learn(s, 'loadShown') },
        { npc: 'renn', label: 'What do your patrols say about the Fernhollow boardwalk?', cond: both(duty('renn'), not(s => C.heard(s, 'rennMarsh'))),
          reply: '"Walk it, don\'t drive it, don\'t fight on it." Renn taps her map. "If something comes at you out there, go back to the head and let it come to dry ground. Nobody\'s made to cross."',
          then: s => C.hear(s, 'rennMarsh') },
      ] }),
    stage('mbx_w03', 2, { text: `Decide with Orla Hesk (${HESK})`, where: 'npc:hesk',
      talks: [
        { npc: 'hesk', label: 'Is the boardwalk unsafe, then?', preview: true, cond: duty('hesk'),
          reply: '"No, and I won\'t let anybody say so. It\'s sound. It\'s unowned. Those are different."' },
        { npc: 'hesk', label: 'What would a reduced-load permit mean?', preview: true, cond: duty('hesk'),
          reply: '"Walkers and hand-carts only, posted at the head, with Marra named as inspector every spring. Carters go round by the lane, the long way."' + NOTHING_YET },
        { npc: 'hesk', label: 'And diverting heavy traffic until a contracted inspection?', preview: true, cond: duty('hesk'),
          reply: '"Carts go round by the lane until an inspector from Millbrook\'s works is paid to come and look at the piles. Walkers as usual. Costs us a fee and a wait."' + NOTHING_YET },
        later('hesk', 'I\'ll come back.', '"Come back. The marsh isn\'t going anywhere. Mostly."', duty('hesk')),
        { npc: 'hesk', label: final('A reduced-load permit with Marra named as inspector.'), commit: true, cond: duty('hesk'),
          reply: '"Marra\'s name on the line, walkers and hand-carts." She writes it out. "Sound, and owned."', then: s => { C.commit(s, 'mbx_w03', 1); } },
        { npc: 'hesk', label: final('Divert carts by the lane until a contracted inspection.'), commit: true, cond: duty('hesk'),
          reply: '"Carts round by the lane, an inspector sent for." She writes it out. "Sound, and soon owned."', then: s => { C.commit(s, 'mbx_w03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_w03', s => C.learn(s, 'boardwalkOwned')); },
  rewardText: 'The boardwalk is still sound, and now someone is named to keep it so. Nobody called it condemned.',
};

// ───────────── mbx_w04: The First Paid Crossing ─────────────
export const ESSENTIAL_FREE = 'Anyone carrying water, food, medicine or the sick, and anyone who cannot pay, crosses free.';
const W04: Quest = {
  id: 'mbx_w04', name: 'The First Paid Crossing', kind: 'side',
  blurb: 'The road needs paying for. Fernhollow argues tolls and contracts, and agrees on one thing: nobody who can\'t pay is stopped.',
  available: s => C.open(s) && qDone(s, 'mbx_w02') && qDone(s, 'mbx_w03'),
  offer: { npc: 'hesk', label: 'How will the road be paid for now?', cond: duty('hesk'),
    reply: '"That\'s the argument." Hesk sighs. "Tobin wants a contract. Nettle wants no toll at all. Everybody wants the road mended. Get me both sums written plainly and I\'ll put them up."' },
  stages: [
    stage('mbx_w04', 0, { text: `Hear Tobin's budget (${TOBIN}) and Nettle's (${NETTLE})`,
      where: s => !C.heard(s, 'budgetTobin') ? 'npc:tobin' : 'npc:nettle',
      talks: [
        { npc: 'tobin', label: 'What would it cost to keep the road mended?', cond: both(duty('tobin'), not(s => C.heard(s, 'budgetTobin'))),
          reply: '"A day a week from me and a lad, eight crowns a week, plus timber in spring. A contract from the village fund, posted so everybody sees what they get." He folds his arms. "Paid work, not favours."', then: s => C.hear(s, 'budgetTobin') },
        { npc: 'nettle', label: 'If the road must be paid for, how would you pay?', cond: both(duty('nettle'), not(s => C.heard(s, 'budgetNettle'))),
          reply: '"A levy on loads, not on people. A copper a cart, capped at a crown a week, whatever the carrier. Walkers free." He pokes the fire. "If it must be."', then: s => C.hear(s, 'budgetNettle') },
      ] }),
    stage('mbx_w04', 1, { text: `Decide the road budget with Orla Hesk (${HESK}); either way the free crossing is posted first`, where: 'npc:hesk',
      talks: [
        { npc: 'hesk', label: 'What does the levy cost, and who?', preview: true, cond: duty('hesk'),
          reply: `"A copper a loaded cart, capped at a crown a week. About six crowns a week from carters; the fund tops up the rest. ${ESSENTIAL_FREE} If the levy falls short three weeks running, the contract replaces it, not a closed road."` + NOTHING_YET },
        { npc: 'hesk', label: 'And the public contract?', preview: true, cond: duty('hesk'),
          reply: `"Tobin and a lad, eight crowns a week from the village fund, published. No toll at all. ${ESSENTIAL_FREE} The fund is thinner for it."` + NOTHING_YET },
        later('hesk', 'Let me think.', '"Think fast. Tobin\'s already sharpening things."', duty('hesk')),
        { npc: 'hesk', label: final('A capped levy on loaded carts; walkers and essentials free.'), commit: true, cond: both(duty('hesk'), s => C.heard(s, 'budgetTobin') && C.heard(s, 'budgetNettle')),
          reply: '"The levy, capped." She posts the free-crossing line first, at the top. "And the contract behind it, if it ever falls short."', then: s => { C.commit(s, 'mbx_w04', 1); } },
        { npc: 'hesk', label: final('A scheduled public contract with Tobin; no toll at all.'), commit: true, cond: both(duty('hesk'), s => C.heard(s, 'budgetTobin') && C.heard(s, 'budgetNettle')),
          reply: '"The contract." She posts the free-crossing line first, at the top, though no one pays anything. "So it\'s written if we ever change our minds."', then: s => { C.commit(s, 'mbx_w04', 2); } },
      ] }, true),
    stage('mbx_w04', 2, { text: 'Watch the first paid shift and a crossing at the road board where the Heath Road enters Fernhollow (from the next morning)', where: 'mbx_wr_board' }),
  ],
  reward: s => { C.pay(s, 'mbx_w04', s => C.learn(s, 'westDossier')); },
  rewardText: 'The West\'s road dossier is complete: the road as used, evidence kept without stranding a carrier, a crossing owned, a budget posted, and free passage for anyone who can\'t pay.',
};

export const WEST_QUESTS: Quest[] = [W01, W02, W03, W04];

export function westDossier(s: GameState): string | null {
  if (!C.knows(s, 'westDossier')) return null;
  const pay = C.decision(s, 'mbx_w04') === 1 ? 'a capped levy on loaded carts, with the contract as its fallback' : 'a scheduled public contract with Tobin Crake, no toll';
  return `Fernhollow road: the wage paid for a stretch nobody could use; the detour is the road now. The broken cart was released and its evidence kept as a signed tracing. The boardwalk is sound and has a named inspector. Paid for by ${pay}; ${ESSENTIAL_FREE.toLowerCase()} Witness: Tobin Crake, who agreed to speak to the budget. Still disputed: whether loads should pay at all.`;
}

// ───────────── world objects ─────────────
export type WestProp = 'mbx_wr_culvert' | 'mbx_wr_detour' | 'mbx_wr_cart' | 'mbx_wr_trestle' | 'mbx_wr_cert' | 'mbx_wr_board';
export function westProps(s: GameState): Record<WestProp, boolean> {
  const o = C.open(s);
  return { mbx_wr_culvert: o, mbx_wr_detour: o, mbx_wr_cart: o && !(C.decision(s, 'mbx_w02') > 0), mbx_wr_trestle: o, mbx_wr_cert: o, mbx_wr_board: o };
}
export function useWestProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !westProps(s)[id as WestProp]) return null;
  if (id === 'mbx_wr_detour') {
    C.gain(s, 'detourWalked', C.PROV.mark);
    const d = C.decision(s, 'mbx_w01');
    if (d) return d === 1 ? `A stake and a sign where the grass track rejoins the road: "Road goes round. ${DETOUR_EXTRA_M} paces more. Wages paid here." The track is gravelled now.`
      : `A stake and a sign: "Road goes round. ${DETOUR_EXTRA_M} paces more. Tobin helps carts up the bank on market days." The old stretch behind the rail is closed.`;
    return `You follow the worn grass track south round the culvert and back up onto the road: about ${DETOUR_EXTRA_M} paces more than the straight way, with a steep, rutted pull up the bank at the end. Wheel marks run every which way.`;
  }
  if (id === 'mbx_wr_culvert') {
    C.gain(s, 'culvertMarker', C.PROV.mark);
    return 'From behind a rail at the roadside: the culvert\'s stone mouth has slumped and the road above it dips a hand\'s depth. A carved work marker beside it reads "MENDED, SPRING, YEAR OF THE LONG RAIN". Nothing since. You don\'t need to go down to it.';
  }
  if (id === 'mbx_wr_cart') {
    C.gain(s, 'cartJoints', C.PROV.mark); C.learn(s, 'cartTraced');
    return 'Nettle\'s charcoal cart, propped on blocks beside the longhouse. One wheel joint has sheared clean across; the joint on the other side is whole. You lay a sheet over each and rub them with charcoal from the cart\'s own bed: two tracings, signed and dated, that will outlast the cart.';
  }
  if (id === 'mbx_wr_trestle') {
    C.gain(s, 'trestleMarks', C.PROV.mark);
    return 'The first trestle at the boardwalk\'s head, on dry ground: oak piles branded with an inspector\'s mark and three dates, the last two springs ago. The timber is hard under your thumbnail. Out over the reeds the boards run on, level.';
  }
  if (id === 'mbx_wr_cert') {
    C.gain(s, 'boardwalkCert', C.PROV.posted);
    const d = C.decision(s, 'mbx_w03');
    const base = 'A certificate nailed to a post at the boardwalk\'s head: "Sound for foot traffic and hand-carts." Signed in a rush. Underneath: "Next inspection: ____ by ____."';
    if (d === 1) return `${base} The blanks are filled in: "next spring, by Marra Quill, boatwright". A second board: "Walkers and hand-carts only. Carts by the lane."`;
    if (d === 2) return `${base} A second board: "Carts round by the lane until inspected. Inspector sent for from Millbrook's works." Walkers as usual.`;
    return base;
  }
  if (id === 'mbx_wr_board') {
    const parts = [`Fernhollow's road board, where the Heath Road comes in.`];
    const d = C.decision(s, 'mbx_w04');
    if (d) {
      parts.push(`At the top, first: "${ESSENTIAL_FREE}"`);
      parts.push(d === 1 ? '"Levy: one copper a loaded cart, no more than a crown a week. Shortfall three weeks running: contract replaces levy."' : '"Road contract: Tobin Crake and a lad, eight crowns a week, village fund."');
      if (G.day(s) > C.decidedDay(s, 'mbx_w04')) {
        if (s.quests.mbx_w04?.state === 'active') C.learn(s, 'firstShiftSeen');
        parts.push(d === 1 ? 'First week: Tobin\'s shift done, paid, ticked. A walker with an empty purse went by without a word asked.'
          : 'First week: Tobin\'s shift done, paid, ticked. A walker with an empty purse went by without a word asked.');
        if (s.crowns === 0) parts.push('You haven\'t a crown on you. Nobody asks you for one.');
      }
    } else if (C.decision(s, 'mbx_w01')) parts.push('The map pinned here shows the road going round the culvert, in red.');
    else parts.push('An old map with the road drawn straight across the culvert.');
    return parts.join(' ');
  }
  return null;
}

export function westTick(s: GameState) {
  if (after(s, 'mbx_w01')) C.show(s, 'w01', 'The headwoman\'s men are staking the detour instead of fining people on it. Two carters are handed back last spring\'s verge fines, and look baffled.');
  if (after(s, 'mbx_w02')) C.show(s, 'w02', C.decision(s, 'mbx_w02') === 1
    ? 'Nettle\'s cart rolls out on a pegged wheel with half a load. He waves from the heath road as if it were a parade.'
    : 'Nettle pulls Marra\'s greased hand-cart out of Fernhollow in the afternoon, charcoal sacks stacked high, his own cart in Tobin\'s yard for mending.');
  if (after(s, 'mbx_w03')) C.show(s, 'w03', C.decision(s, 'mbx_w03') === 1
    ? 'A carter turns at the boardwalk\'s head, reads the board, and goes round by the lane without arguing.'
    : 'A Millbrook works inspector is expected at the marsh. Carts go round by the lane meanwhile, and the walkers don\'t notice the difference.');
  if (after(s, 'mbx_w04')) C.show(s, 'w04', qDone(s, 'mbx_m12')
    ? 'A post-policy update is pinned to Fernhollow\'s road board: the road agreement stands under the new charter, free passage first.'
    : 'Tobin is out on the detour at dawn with a lad and a barrow of gravel. The road board has its first tick.');
}
