// The Charter of the Living, N06 (batch A): Fenn Marlow's stories, mbx_fe01–mbx_fe04. Original text.
// Fenn is a hunter with a cup in his hand and a long memory for being taken for granted. These are small, warm stories:
// a supper nobody wrote down, a fox blamed for a carpenter's peg, a man who needs a working day of his own, and a hunt
// he gets to decide about himself. Every scene is inside the palisade. Nothing asks the player to hunt, fight, carry
// a debt or volunteer anyone's labor, their own included. His help at the end is one agreed task, not lifelong loyalty.
import type { Quest, TalkOpt } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

K.objectives([
  { id: 'mbx_fe01_slate', q: 'mbx_fe01', st: 0, holds: has('crewSlate') },
  { id: 'mbx_fe01_account', q: 'mbx_fe01', st: 0, holds: s => C.heard(s, 'bramAccount') },
  { id: 'mbx_fe01_crate', q: 'mbx_fe01', st: 1, holds: has('mealCrate') },
  { id: 'mbx_fe01_wants', q: 'mbx_fe01', st: 2, holds: s => C.knows(s, 'fennWants') },
  { id: 'mbx_fe02_joint', q: 'mbx_fe02', st: 0, holds: has('crateJoint') },
  { id: 'mbx_fe02_tracks', q: 'mbx_fe02', st: 0, holds: s => C.knows(s, 'tracksOver') },
  { id: 'mbx_fe02_timing', q: 'mbx_fe02', st: 1, holds: has('cartEntry') },
  { id: 'mbx_fe02_shown', q: 'mbx_fe02', st: 2, holds: s => C.knows(s, 'jointShown') },
  { id: 'mbx_fe03_sera', q: 'mbx_fe03', st: 0, holds: s => C.heard(s, 'favorSera') },
  { id: 'mbx_fe03_petch', q: 'mbx_fe03', st: 0, holds: s => C.heard(s, 'favorPetch') },
  { id: 'mbx_fe03_maren', q: 'mbx_fe03', st: 0, holds: s => C.heard(s, 'favorMaren') },
  { id: 'mbx_fe03_hours', q: 'mbx_fe03', st: 1, holds: s => C.knows(s, 'favorHours') },
  { id: 'mbx_fe04_report', q: 'mbx_fe04', st: 0, holds: has('huntReport') },
  { id: 'mbx_fe04_deadline', q: 'mbx_fe04', st: 1, holds: s => C.knows(s, 'ditchDeadline') },
]);

const FENN = 'Fenn: the Gilded Tankard, 09:00–23:00';
const RENN = 'Captain Renn: the South Gate, or the square 10:00–14:00; 06:00–23:00';
/** Whether Fenn hunts again (he got his father's lure back in the base game). Fixed the first time the story looks. */
function hunting(s: GameState): boolean {
  if (!C.recall(s, 'fennHunts')) C.remember(s, 'fennHunts', (s.story.flags.lureGiven ?? 0) > 0 ? 1 : 2);
  return C.recall(s, 'fennHunts') === 1;
}
const huntingNow = (s: GameState) => C.recall(s, 'fennHunts') ? C.recall(s, 'fennHunts') === 1 : (s.story.flags.lureGiven ?? 0) > 0;
const credit = (s: GameState) => huntingNow(s) ? '"Fenn: one hare."' : '"Fenn: carried a pot."';

// ───────────── mbx_fe01: The Supper Nobody Counted ─────────────
const FE01: Quest = {
  id: 'mbx_fe01', name: 'The Supper Nobody Counted', kind: 'side',
  blurb: 'Fenn fed the crew that mended the west palisade. The record kept the small part of what he brought and lost the supper.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'fenn', label: 'You look like somebody owes you a supper.', cond: duty('fenn'),
    reply: s => `"Not owed. Asked for. Again." Fenn turns his cup. "After Wardbreak Night the crew mending the west wall ate my stew three nights running. My pot, my fire, carried to the wall in the rain. Their slate says ${huntingNow(s) ? 'I brought them a hare' : 'I carried a pot'}. Now they're back for the north stretch and they'd like the same supper. Free, since apparently it was."`,
    then: s => { hunting(s); } },
  stages: [
    stage('mbx_fe01', 0, { text: 'Compare the crew\'s slate on the west wall with the meal account Bram keeps for the crew (Bram: his market stall, 06:00–20:00)',
      where: s => has('crewSlate')(s) ? 'npc:bram' : 'mbx_crewslate',
      talks: [{ npc: 'bram', label: 'Do you keep the wall crew\'s meal account?', cond: both(duty('bram'), not(s => C.heard(s, 'bramAccount'))),
        reply: '"Bread for twelve, three nights, paid out of the repair fund." Bram runs a floury finger down the page and stops. "Stew. Nothing. It came, I ate it, it was the best thing that week. I thought he\'d billed them himself."',
        then: s => C.hear(s, 'bramAccount') }] }),
    stage('mbx_fe01', 1, { text: 'Look in the crew\'s food crate by the west wall (look; nothing in it is for eating)', where: 'mbx_mealcrate' }),
    stage('mbx_fe01', 2, { text: `Ask Fenn which part of the work he wants on the record (${FENN})`, where: 'npc:fenn',
      talks: [{ npc: 'fenn', label: 'Which part of it do you want on the record?', cond: duty('fenn'),
        reply: s => `"Not the ${huntingNow(s) ? 'hare' : 'pot'}. The hours." He counts on his fingers. "Two to cook, one to carry, one to wash up, three nights. That's work. I don't want thanks. I want it written like work, before I light the fire, not after."`,
        then: s => C.learn(s, 'fennWants') }] }),
    stage('mbx_fe01', 3, { text: `Put terms to Fenn; he decides (${FENN})`, where: 'npc:fenn',
      talks: [
        { npc: 'fenn', label: 'What would paid work look like?', preview: true, cond: duty('fenn'),
          reply: '"Three crowns a night, chalked on their slate under my name before I start. Out of the repair fund, same as Bram\'s bread."' + NOTHING_YET },
        { npc: 'fenn', label: 'And a trade instead of coin?', preview: true, cond: duty('fenn'),
          reply: '"Three suppers for one morning of theirs on my woodshed roof. Written both ways on the slate, so nobody forgets which way it runs."' + NOTHING_YET },
        later('fenn', 'Let me think about how to put it.', '"Think. The crew eats either way. That\'s the trouble."', duty('fenn')),
        { npc: 'fenn', label: final('Propose the supper as paid work, priced on the crew\'s slate.'), commit: true, cond: duty('fenn'),
          reply: '"That I\'ll take." He chalks the price on a scrap himself, in letters bigger than necessary. "Three crowns. Before the fire, not after."',
          then: s => { C.commit(s, 'mbx_fe01', 1); } },
        { npc: 'fenn', label: final('Propose a written trade: three suppers for a morning on his roof.'), commit: true, cond: duty('fenn'),
          reply: '"A morning on the woodshed. Done." He spits on his palm, thinks better of it, and just nods. "Write it both ways."',
          then: s => { C.commit(s, 'mbx_fe01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_fe01', s => { s.inventory.ration += 1; C.learn(s, 'supperCounted'); }); },
  rewardText: 'Fenn wraps you a share of the next crew supper: one ration. The supper is on the record now, with a name and a price.',
};

// ───────────── mbx_fe02: Tracks Around the Trap ─────────────
/** Offered at every step after a kill since Fenn asked: a dead animal is never taken as proof about a crate. */
const KILLED: TalkOpt = { npc: 'fenn', label: 'I killed a hound out in the Vale. Doesn\'t that settle it?', preview: true,
  cond: both(duty('fenn'), s => C.recall(s, 'fe02kills') > 0 && s.stats.kills + 1 > C.recall(s, 'fe02kills')),
  reply: '"It settles that hound." Fenn does not look impressed. "It says nothing about a peg. Show me the crate."' };
const FE02: Quest = {
  id: 'mbx_fe02', name: 'Tracks Around the Trap', kind: 'side',
  blurb: 'A supplier has pinned a bounty on "the hound at the supply crates". Fenn thinks the crate broke first and the animal came after.',
  available: s => C.open(s) && qDone(s, 'mbx_fe01'),
  offer: { npc: 'fenn', label: 'Heard there\'s a bounty on the board with your name on it.', cond: duty('fenn'),
    reply: '"Ten crowns for \'the hound at the supply crates\'." Fenn snorts. "One crate, split, in the yard inside the South Gate where the Vale carts unload. I\'ve looked. I\'d like you to look too, before I take ten crowns to kill something for a carpenter\'s mistake."',
    then: s => C.remember(s, 'fe02kills', s.stats.kills + 1) },
  stages: [
    stage('mbx_fe02', 0, { text: 'Look at the split crate where the carts unload, inside the South Gate east of the Watch board: the joint, the drag marks, the tracks', where: 'mbx_splitcrate', talks: [KILLED] }),
    stage('mbx_fe02', 1, { text: 'Check when the crate split against the gate\'s entries on the Watch board', where: 'mbx_roster', talks: [KILLED] }),
    stage('mbx_fe02', 2, { text: 'Show how the joint fails, safely: lean on the split crate\'s corner the way the tailboard did (no lifting)', where: 'mbx_splitcrate', talks: [KILLED] }),
    stage('mbx_fe02', 3, { text: `Tell Fenn what you found; decide with him (${FENN})`, where: 'npc:fenn',
      talks: [
        KILLED,
        { npc: 'fenn', label: 'What would mending the crates do?', preview: true, cond: duty('fenn'),
          reply: '"Dorran pegs the corners with iron, and the carter lowers crates off the tailboard instead of dropping them. The fox goes back to being a fox."' + NOTHING_YET },
        { npc: 'fenn', label: 'And if the fox keeps coming in?', preview: true, cond: duty('fenn'),
          reply: '"Then the carts unload by the barracks under a lamp, and whoever unloads sweeps the spill before dark. Nothing with teeth in it."' + NOTHING_YET },
        later('fenn', 'Not yet. I want another look.', '"Look. The crate isn\'t going anywhere. That was rather its problem."', duty('fenn')),
        { npc: 'fenn', label: final('Mend the crates and the unloading; leave the fox alone.'), commit: true, cond: duty('fenn'),
          reply: '"Good." He takes the bounty notice down himself on the way out and writes on the back: "Crate failed. Ask Dorran for iron pegs. F.M."',
          then: s => { C.commit(s, 'mbx_fe02', 1); } },
        { npc: 'fenn', label: final('Move the unloading under the barracks lamp, spill swept by dark.'), commit: true, cond: duty('fenn'),
          reply: '"No spill, no fox, no bounty." He writes it on the back of the notice. "And nobody has to shoot a thing for supper oats."',
          then: s => { C.commit(s, 'mbx_fe02', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_fe02', s => { C.fee(s, 4); C.learn(s, 'crateCause'); }); },
  rewardText: 'The supplier pays Fenn for the report instead of the bounty; he splits it with you: +4 crowns. No animal was harmed for a peg.',
};

// ───────────── mbx_fe03: A Favor with a Price ─────────────
const FAVORS = { sera: 40, petch: 70, maren: 90 } as const;   // minutes, from Brannic's work book (walks included)
export const favorMinutes = () => FAVORS.sera + FAVORS.petch + FAVORS.maren;
const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
const FE03: Quest = {
  id: 'mbx_fe03', name: 'A Favor with a Price', kind: 'side',
  blurb: 'Everyone asks Fenn for something small. Added up, the small things are a working day he never gets back.',
  available: s => C.open(s) && qDone(s, 'mbx_fe02'),
  offer: { npc: 'fenn', label: 'You look busier than a man in a tavern ought to.', cond: duty('fenn'),
    reply: '"Sera wants sacks carried. Petch wants walking to the Spire. Maren wants kindling. All small." He rubs his face. "I counted my week once and gave up. I don\'t want to stop helping people. I want to stop being the town\'s free cart."' },
  stages: [
    stage('mbx_fe03', 0, { text: 'Write down the three requests, with each person\'s agreement: Sera (her store, 07:00–19:00), Old Petch (his bench, 08:00–18:00), Maren (the chapel, 06:00–22:00)',
      where: s => !C.heard(s, 'favorSera') ? 'npc:sera' : !C.heard(s, 'favorPetch') ? 'npc:petch' : 'npc:maren',
      talks: [
        { npc: 'sera', label: 'May I write down what you ask Fenn for?', cond: both(duty('sera'), not(s => C.heard(s, 'favorSera'))),
          reply: '"Write it. Two sacks of meal from the west gate when the carter\'s late, which is always." She considers. "Write that last bit too."',
          then: s => C.hear(s, 'favorSera') },
        { npc: 'petch', label: 'May I write down what you ask Fenn for?', cond: both(duty('petch'), not(s => C.heard(s, 'favorPetch'))),
          reply: '"Put me down. A walk to the Spire on a Thursday; my knees and those stairs have stopped speaking." He sniffs. "I\'d pay him. Nobody ever asked me to."',
          then: s => C.hear(s, 'favorPetch') },
        { npc: 'maren', label: 'May I write down what you ask Fenn for?', cond: both(duty('maren'), not(s => C.heard(s, 'favorMaren'))),
          reply: '"An armful of kindling for the stove, most days once it turns cold." Maren looks faintly stricken. "I had not thought of it as asking. Write it."',
          then: s => C.hear(s, 'favorMaren') },
      ] }),
    stage('mbx_fe03', 1, { text: 'Time the three favors from the town\'s work book with Brannic (the ledger desk, 08:00–17:00)', where: 'npc:brannic',
      talks: [{ npc: 'brannic', label: 'How long do these take, by the work book?', cond: duty('brannic'),
        reply: `Brannic turns to the standard times. "Sacks from the west gate to the store, with the walk: forty minutes. Petch to the Spire and back: an hour and ten, and he should not be hurried. Kindling split and carried: an hour and a half." He adds it up. "${hm(favorMinutes())} a day, more in winter. A third of a working day before Fenn has done anything of his own."`,
        then: s => C.learn(s, 'favorHours') }] }),
    stage('mbx_fe03', 2, { text: `Help Fenn decide what to post on the contract board (${FENN})`, where: 'npc:fenn',
      talks: [
        { npc: 'fenn', label: 'Couldn\'t I just take some of them off you?', preview: true, cond: duty('fenn'),
          reply: '"You\'ve a day of your own. Then it\'s you who\'s the free cart, and we\'re back here with your name on the slate."' },
        { npc: 'fenn', label: 'What would a paid window look like?', preview: true, cond: duty('fenn'),
          reply: '"Mornings, nine to one: small jobs, a crown each, posted on the board. Outside that I\'m hunting, or asleep, or minding my own woodshed."' + NOTHING_YET },
        { npc: 'fenn', label: 'And a favor rota?', preview: true, cond: duty('fenn'),
          reply: '"Two favors a week each, traded both ways, written up on the board. And a line at the bottom that says I can say no."' + NOTHING_YET },
        later('fenn', 'Sleep on it.', '"I sleep on everything. It\'s the waking up that\'s the problem."', duty('fenn')),
        { npc: 'fenn', label: final('Post a paid morning window for small jobs.'), commit: true, cond: duty('fenn'),
          reply: '"Nine to one, a crown a job." He writes it out in his careful capitals. "And the afternoons are mine."',
          then: s => { C.commit(s, 'mbx_fe03', 1); } },
        { npc: 'fenn', label: final('Post a favor rota, two a week each way, with his right to say no.'), commit: true, cond: duty('fenn'),
          reply: '"Two each way." He underlines the last line twice: "Fenn can say no." "That\'s the bit I\'ll need."',
          then: s => { C.commit(s, 'mbx_fe03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_fe03', s => C.learn(s, 'fennBoundary')); },
  rewardText: 'Fenn has a rule on the contract board, and his own afternoons back. Nobody, you included, has to carry what he put down.',
};

// ───────────── mbx_fe04: The Hunt He Declined ─────────────
/** A reserve can stand in for Fenn at the ditch unless Renn has just posted a reduced night (RE04): then nobody can
 *  be spared, and postponing the hunt is the way, which is always open. */
export const replacementOk = (s: GameState) => C.decision(s, 'mbx_re04') !== 2;
const FE04: Quest = {
  id: 'mbx_fe04', name: 'The Hunt He Declined', kind: 'side',
  blurb: 'A hunt that would put Fenn\'s name back on every tongue falls on the day he promised to walk the west ditch with the Watch.',
  available: s => C.open(s) && qDone(s, 'mbx_fe03'),
  offer: { npc: 'fenn', label: 'Something\'s eating at you.', cond: duty('fenn'),
    reply: s => `"The Ashford riders want me to lead their stag hunt on the heath. Good coin, ${(s.story.flags.lureGiven ?? 0) > 0 ? 'and my name on every tongue' : 'and my name back, from before'}." He sets the cup down. "Same day I promised Renn I'd walk the west ditch with her guards before the frost. I'm not asking you which is braver. I'm asking you to look at both properly. Then I decide."` },
  stages: [
    stage('mbx_fe04', 0, { text: 'Read the riders\' letter and its risk report, pinned to the slate by Fenn\'s door (his cottage, the north-west corner of town)', where: 'mbx_fennslate' }),
    stage('mbx_fe04', 1, { text: `Ask Renn when the ditch must be walked by, and who else could walk it (${RENN})`, where: 'npc:renn',
      talks: [{ npc: 'renn', label: 'When must the west ditch be walked, and could anyone else do it?', cond: duty('renn'),
        reply: s => '"Before the first frost: inside the week. The day itself can move." Renn thinks. ' + (replacementOk(s)
          ? '"One of my reserves has walked it with Fenn twice. I asked; she says yes, for the pay. Rested, before you ask."'
          : '"Nobody I can spare. I posted a reduced night and I\'m not unposting it for a ditch. But the day can move."'),
        then: s => { C.learn(s, 'ditchDeadline'); if (replacementOk(s)) C.hear(s, 'reserveConsents'); } }] }),
    stage('mbx_fe04', 2, { text: `Lay both plans out for Fenn, without choosing for him (${FENN})`, where: 'npc:fenn',
      talks: [
        { npc: 'fenn', label: 'If you were me, which would you pick?', preview: true, cond: duty('fenn'),
          reply: '"No. You lay them out; I pick. That was the deal, and it\'s a good one."' },
        { npc: 'fenn', label: 'What would the replacement mean?', preview: true, cond: both(duty('fenn'), s => C.heard(s, 'reserveConsents')),
          reply: '"She walks the ditch with the guards, I lead the hunt, and Renn writes down who did which." He nods slowly. "She\'s good. Better knees than me."' + NOTHING_YET },
        { npc: 'fenn', label: 'And putting the hunt off?', preview: true, cond: duty('fenn'),
          reply: '"A letter to Ashford today: the hunt waits four days, or finds another leader. Clear notice, no excuses. I walk the ditch as I said I would."' + NOTHING_YET },
        { npc: 'fenn', label: 'And if neither suits you?', preview: true, cond: duty('fenn'),
          reply: '"Then I write my own terms. I lead it the day after the ditch, off the wet ground, and they carry their own wounded. If they won\'t sign that, they hunt without me."' + NOTHING_YET },
        later('fenn', 'Take your time.', '"I\'ll take till tomorrow. The riders can take longer."', duty('fenn')),
        { npc: 'fenn', label: final('Fenn takes the reserve\'s offer and leads the hunt.'), commit: true, cond: both(duty('fenn'), s => C.heard(s, 'reserveConsents')),
          reply: '"Then it\'s settled." He writes two notes: one to Renn naming the reserve and her pay, one to Ashford saying yes. "Who did which, written down. That\'s all I ever wanted."',
          then: s => { C.commit(s, 'mbx_fe04', 1); } },
        { npc: 'fenn', label: final('Fenn puts the hunt off four days, with notice, and walks the ditch.'), commit: true, cond: duty('fenn'),
          reply: '"Four days." He writes the letter at the table, slowly, and reads it back to you. "Clear, and polite, and true. They\'ll grumble. They\'ll wait."',
          then: s => { C.commit(s, 'mbx_fe04', 2); } },
        { npc: 'fenn', label: final('Fenn writes his own terms: the ditch first, the hunt after, on his conditions.'), commit: true, cond: duty('fenn'),
          reply: '"My terms, then." He writes them as a list and signs it. "The ditch on the day I promised. The hunt the day after, off the wet ground, and they carry their own. Sign or don\'t."',
          then: s => { C.commit(s, 'mbx_fe04', 3); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_fe04', s => C.learn(s, 'fennTask')); },
  rewardText: 'Fenn made his own call. He has also agreed one thing with you: on one day of the hard days coming, he will read tracks where you ask, paid and named, and only that.',
};

export const FENN_QUESTS: Quest[] = [FE01, FE02, FE03, FE04];

// ───────────── world objects ─────────────
export type FennProp = 'mbx_crewslate' | 'mbx_mealcrate' | 'mbx_splitcrate' | 'mbx_fennslate';
export function fennProps(s: GameState): Record<FennProp, boolean> {
  const o = C.open(s);
  return { mbx_crewslate: o, mbx_mealcrate: o, mbx_splitcrate: o, mbx_fennslate: o };
}
const later1 = (s: GameState, q: string, id: string) => C.decision(s, q) > 0 && C.shown(s, id);
export function useFennProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !fennProps(s)[id as FennProp]) return null;
  if (id === 'mbx_crewslate') {
    hunting(s); C.gain(s, 'crewSlate', C.PROV.posted);
    const d = C.decision(s, 'mbx_fe01');
    const now = d === 1 && later1(s, 'mbx_fe01', 'fe01') ? ' Under it, the north stretch: "Supper: F. Marlow, three crowns a night, agreed before the fire."'
      : d === 2 && later1(s, 'mbx_fe01', 'fe01') ? ' Under it, the north stretch: "Supper: F. Marlow. Owed back: one morning on his woodshed roof. Both sides agreed."' : '';
    return `The wall crew's slate, chalked by their foreman: three nights on the west palisade after Wardbreak Night. "Bread: Bram, paid. Nails: Dorran, paid." And ${credit(s)} Nothing about who cooked.` + now;
  }
  if (id === 'mbx_mealcrate') {
    C.gain(s, 'mealCrate', C.PROV.mark);
    return 'The crew\'s food crate: a big iron pot scrubbed clean, Fenn\'s mark burned into the handle, and a stack of bowls. Three strokes are scratched into the lid, one for each night a supper came. Nothing in here is food any more.';
  }
  if (id === 'mbx_splitcrate') {
    const d = C.decision(s, 'mbx_fe02');
    if (d === 1 && later1(s, 'mbx_fe02', 'fe02')) return 'New supply crates stand in the yard, their corners pegged with Dorran\'s iron. The split one has been broken up for kindling.';
    if (d === 2 && later1(s, 'mbx_fe02', 'fe02')) return 'The yard is swept clean. A sign on the palisade: "Supply carts unload at the barracks, under the lamp. Sweep the spill by dark."';
    if (K.at(s, 'mbx_fe02', 2) || C.knows(s, 'jointShown')) {
      C.learn(s, 'jointShown');
      return 'You fit the sheared peg back into its hole and lean your weight on the corner, the way a tailboard would catch it. It gives at once, along the same dark line, without a sound worth the name. Nobody had to be under it.';
    }
    C.gain(s, 'crateJoint', C.PROV.mark); C.learn(s, 'tracksOver');
    return 'A supply crate split at one corner: the peg sheared clean, the wood round it dark with old rot. Two drag grooves run from where a cart\'s tailboard stood to where the crate lies. In the mud, small four-toed prints, a fox\'s, cross the spilled oats and circle the crate. None run under it.';
  }
  if (id === 'mbx_fennslate') {
    const parts = ['A slate by Fenn\'s door: "Out. Back by dark. Probably."'];
    if (s.quests.mbx_fe04) {
      C.gain(s, 'huntReport', C.PROV.original);
      parts.push('Pinned to it, the Ashford riders\' letter: twelve riders, two days on the heath, the beat drawn straight across the Drowned Road in the wet season. "Beaters will drive off any hounds." Nothing about who carries the hurt back. The leader signs for the whole party.');
      if (C.decision(s, 'mbx_fe04')) parts.push('Under it, a copy of Fenn\'s answer in his careful capitals.');
    }
    const r = C.decision(s, 'mbx_fe03');
    if (r === 1) parts.push('A card beside it: "Small jobs, 09:00–13:00, a crown each. Afternoons: ask another day."');
    if (r === 2) parts.push('A card beside it: "Favors: two a week each way, written on the board. Fenn can say no."');
    return parts.join(' ');
  }
  return null;
}
/** Lines that belong on the contract board's notice post (charter_quests' mbx_notice): the bounty, Fenn's rule. */
export function fennNoticeText(s: GameState): string | null {
  const parts: string[] = [];
  if (s.quests.mbx_fe02 && !C.decision(s, 'mbx_fe02')) parts.push('A newer notice: "Wanted: the hound at the supply crates. Ten crowns."');
  if (C.decision(s, 'mbx_fe02')) parts.push('Where the bounty was, a scrap in Fenn\'s hand: "Crate failed. No hound. F.M."');
  const r = C.decision(s, 'mbx_fe03');
  if (r === 1) parts.push('Fenn\'s rule: "Fenn Marlow, small jobs, 09:00–13:00, a crown each. Afternoons are his."');
  if (r === 2) parts.push('Fenn\'s rota: "Sera, sacks; Petch, the Spire on Thursdays; Maren, kindling. Two a week each way. Fenn can say no."');
  return parts.length ? parts.join(' ') : null;
}
/** Lines that belong on the Watch board (mbx_roster): the gate's entry for the split crate, and who walked the ditch. */
export function fennRosterText(s: GameState): string | null {
  const parts: string[] = [];
  if (s.quests.mbx_fe02) { C.gain(s, 'cartEntry', C.PROV.gateLog); parts.push('A gate entry: "Supply cart in, 19:10. One crate split unloading; left in the yard till morning. V."'); }
  const d = C.decision(s, 'mbx_fe04');
  if (d && C.shown(s, 'fe04')) parts.push(d === 1 ? 'Under it: "West ditch walked by a reserve and the guards, with F. Marlow\'s notes. Paid."'
    : d === 2 ? 'Under it: "West ditch walked by F. Marlow and the guards, as promised."' : 'Under it: "West ditch walked by F. Marlow and the guards, as promised. Ashford hunt the day after, on his terms."');
  return parts.length ? parts.join(' ') : null;
}

export function fennTick(s: GameState) {
  const after = (q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
  if (after('mbx_fe01')) C.show(s, 'fe01', C.decision(s, 'mbx_fe01') === 1
    ? 'The wall crew\'s slate has a new line, before the north stretch has even started: "Supper: F. Marlow, three crowns a night." Fenn is seen carrying the pot again, slower, and in a better mood.'
    : 'The wall crew\'s foreman is up on Fenn\'s woodshed roof at dawn with two of his crew, arguing about slates. Fenn supervises from below with a cup.');
  if (after('mbx_fe02')) C.show(s, 'fe02', C.decision(s, 'mbx_fe02') === 1
    ? 'The supply cart\'s crates come in pegged with iron and are lowered off the tailboard. A guard swears he saw a fox at dawn by the gate yard, doing nothing in particular.'
    : 'Supply carts now unload by the barracks under the lamp, and the yard is swept by dark. The bounty notice is gone from the board.');
  if (after('mbx_fe03')) C.show(s, 'fe03', C.decision(s, 'mbx_fe03') === 1
    ? 'Old Petch tells you he paid Fenn a crown for Thursday\'s walk to the Spire. "Like a proper tradesman," he says, delighted.'
    : 'Old Petch tells you Fenn said no to a Friday walk, kindly, and yes to Thursday. "Like a proper friend," he says, delighted.');
  if (after('mbx_fe04')) C.show(s, 'fe04', C.decision(s, 'mbx_fe04') === 1
    ? 'The west ditch is walked by Renn\'s reserve and the guards; Fenn\'s notes are pinned on the Watch board. He came back from the heath tired and pleased, and only a little smug.'
    : C.decision(s, 'mbx_fe04') === 2 ? 'Fenn walked the west ditch with the guards on the day he promised. Ashford\'s riders wrote back: four days, then. The Watch board says who did the work.'
      : 'Fenn walked the west ditch on the day he promised. Ashford signed his terms, grumbling. The Watch board says who did the work.');
}
