// The Charter of the Living, N05 (batch B): Yara's care stories, mbx_ya01–mbx_ya04. Original text.
// Fictional care on the game's own herbs (moonpetal is a game item). No illness is named, nothing is prescribed, and no
// remedy is presented as a cure. The person Yara helps stays anonymous throughout: they speak only through what they
// have agreed Yara or Maren may share, and the label's words are never shown to anyone, the player included.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, dutyAny, both, not, qDone, final, NOTHING_YET, later } = K;

export const FACTS_YARA = {
  batchThree: 'Moonpetal batch three dried on a rack under sacking through two damp days, logged at the time.',
  rumour: 'The rumour says moonpetal is poison; what is known is one damp batch and one person ill the next day.',
  labelExposes: 'The remedy\'s label states in plain words what it is for; anyone glancing at it would know.',
} as const;

/** mbx_ya01's slip from Maren. Builds up to 0.9.10 kept it as 'timeline', shared by mistake with mbx_m02's notice. */
const illnessTimeline = (s: GameState) => C.evidence(s, 'illnessTimeline') > 0 || C.evidence(s, 'timeline') === C.PROV.statement;
K.objectives([
  { id: 'mbx_ya01_timeline', q: 'mbx_ya01', st: 0, holds: s => illnessTimeline(s) },
  { id: 'mbx_ya01_batch', q: 'mbx_ya01', st: 1, holds: has('batchLog') },
  { id: 'mbx_ya01_sorted', q: 'mbx_ya01', st: 2, holds: s => C.knows(s, 'knownVsGuessed') },
  { id: 'mbx_ya02_rack', q: 'mbx_ya02', st: 0, holds: has('rackDamp') },
  { id: 'mbx_ya02_shelf', q: 'mbx_ya02', st: 1, holds: s => C.heard(s, 'seraShelf') },
  { id: 'mbx_ya02_arranged', q: 'mbx_ya02', st: 2, holds: s => C.heard(s, 'seraConsents') || C.knows(s, 'smallRack') },
  { id: 'mbx_ya03_label', q: 'mbx_ya03', st: 0, holds: has('label') },
  { id: 'mbx_ya03_codeYara', q: 'mbx_ya03', st: 1, holds: s => C.heard(s, 'codeYara') },
  { id: 'mbx_ya03_codeMaren', q: 'mbx_ya03', st: 1, holds: s => C.heard(s, 'codeMaren') },
  { id: 'mbx_ya04_goals', q: 'mbx_ya04', st: 0, holds: has('goals') },
  { id: 'mbx_ya04_stick', q: 'mbx_ya04', st: 1, holds: s => C.heard(s, 'stickOffered') },
  { id: 'mbx_ya04_followup', q: 'mbx_ya04', st: 1, holds: s => C.heard(s, 'followUp') },
  { id: 'mbx_ya04_published', q: 'mbx_ya04', st: 3, holds: s => C.knows(s, 'publishedApproved') },
]);

const YARA = 'Yara: her herb beds by the chapel 06:00–12:00, her market table 12:00–18:00';
const CHAPEL = 'the chapel, 06:00–22:00';
const y = dutyAny('yara');

// ───────────── mbx_ya01: A Remedy and a Rumor ─────────────
const YA01: Quest = {
  id: 'mbx_ya01', name: 'A Remedy and a Rumor', kind: 'side',
  blurb: 'People say Yara\'s moonpetal made someone ill. Someone was ill, and did drink it. That is all anyone knows.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'yara', label: 'People are talking about your moonpetal.', cond: y,
    reply: '"They are. Someone was ill, and they had drunk my moonpetal the day before. That is all anyone knows." Yara wipes her hands slowly. "I would like to know more before I believe anything. Including my own excuses."' },
  stages: [
    stage('mbx_ya01', 0, { text: `Ask, through Maren, for the ill person's timeline of what and when, without their name (${CHAPEL})`, where: 'npc:maren',
      talks: [
        { npc: 'maren', label: 'Would the person who was ill share what they ate and drank, and when, without their name?', cond: both(duty('maren'), not(illnessTimeline)),
          reply: '"I asked. They agreed to times and things, not to who." She hands you a slip in her own hand: supper, the tea, the morning after. "That is what they are willing to give. It is enough to begin."',
          then: s => { C.gain(s, 'illnessTimeline', C.PROV.statement); } },
        { npc: 'maren', label: 'Could I know who it was?', cond: duty('maren'), preview: true,
          reply: '"No. They said times, not names." Maren does not soften it. "You do not need a name to find a damp batch."' },
      ] }),
    stage('mbx_ya01', 1, { text: 'Compare the batch and how it was stored: the log on Yara\'s workbench by the herb beds', where: 'mbx_herb_bench' }),
    stage('mbx_ya01', 2, { text: `Sort what is known from what is guessed, with ${YARA}`, where: 'npc:yara',
      talks: [{ npc: 'yara', label: 'Here is what we know, and what people are guessing.', cond: y,
        reply: '"Known: batch three, damp two days on the rack, drunk by someone who was ill the next day." She counts on her fingers. "Guessed: that moonpetal is poison, that I meant it, that everyone who drank any will sicken. One of those things is worth acting on."',
        then: s => C.learn(s, 'knownVsGuessed') }] }),
    stage('mbx_ya01', 3, { text: `Decide with Yara what to tell people (${YARA})`, where: 'npc:yara',
      talks: [
        { npc: 'yara', label: 'What would a narrow warning say?', preview: true, cond: y,
          reply: '"Batch three may have gone damp in storage. Do not drink it; bring it back. We are finding out more." Nothing about moonpetal as such.' + NOTHING_YET },
        { npc: 'yara', label: 'And withdrawing the batch?', preview: true, cond: y,
          reply: '"Every packet of batch three comes back, and fresh moonpetal from the beds goes out in a week. People who need it get it from the old stock I know is dry."' + NOTHING_YET },
        later('yara', 'Not yet. Let me think it through.', '"Good. I would rather be slow than loud."', y),
        { npc: 'yara', label: final('Post a narrow warning about batch three\'s storage while we look into it.'), commit: true, cond: y,
          reply: '"Narrow, then." She writes it on a slate in careful letters, and leaves room underneath for what she finds out.',
          then: s => { C.commit(s, 'mbx_ya01', 1); } },
        { npc: 'yara', label: final('Withdraw batch three, with fresh moonpetal promised in a week.'), commit: true, cond: y,
          reply: '"Back it comes." She writes the replacement date on the slate first, so nobody thinks they are being left without.',
          then: s => { C.commit(s, 'mbx_ya01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_ya01', s => C.learn(s, 'limitedWarning')); },
  rewardText: 'Yara\'s slate says only what is known. She thanks you for not letting her say more.',
};

// ───────────── mbx_ya02: The Drying Rack ─────────────
const YA02: Quest = {
  id: 'mbx_ya02', name: 'The Drying Rack', kind: 'side',
  blurb: 'Batch three went damp because the rack has no proper cover. The only dry space near is Sera\'s back shelf, and her flour lives there.',
  available: s => C.open(s) && qDone(s, 'mbx_ya01'),
  offer: { npc: 'yara', label: 'Did you find out why batch three went damp?', cond: y,
    reply: '"The rack. Its cover is a sack." Yara sighs. "I need somewhere dry to finish drying. The only dry place near is Sera\'s back shelf, and that is where her flour lives."' },
  stages: [
    stage('mbx_ya02', 0, { text: 'Look at the drying rack and its cover, by the herb beds', where: 'mbx_dryrack' }),
    stage('mbx_ya02', 1, { text: 'Ask Sera about her back shelf (her store, 07:00–19:00)', where: 'npc:sera',
      talks: [{ npc: 'sera', label: 'Yara needs somewhere dry to finish her herbs. Your back shelf?', cond: duty('sera'),
        reply: '"My flour needs dry as much as her herbs do." Sera considers. "Mornings for her herbs, afternoons for my flour, I could live with. Anything more crowds me out of my own shop."',
        then: s => C.hear(s, 'seraShelf') }] }),
    stage('mbx_ya02', 2, { text: `Arrange a dry place with the agreement of whoever it affects: Sera's mornings, or a smaller covered rack (${YARA})`,
      where: 'npc:sera',
      talks: [
        { npc: 'sera', label: 'Would you agree to share the shelf: mornings hers, afternoons yours?', cond: both(duty('sera'), not(s => C.heard(s, 'seraConsents'))),
          reply: '"Mornings hers, afternoons mine, and she sweeps up after." Sera holds out her hand to shake on it, then remembers Yara is not here. "Tell her yes."',
          then: s => C.hear(s, 'seraConsents') },
        { npc: 'yara', label: 'Could the rack be smaller, with a proper cover, and stay here?', cond: both(y, not(s => C.knows(s, 'smallRack'))),
          reply: '"Half the size, under oilcloth. Half as much moonpetal, too, and people would wait longer for it." Yara shrugs. "But it would be mine, and nobody else\'s flour."',
          then: s => C.learn(s, 'smallRack') },
      ] }),
    stage('mbx_ya02', 3, { text: `Decide with Yara (${YARA})`, where: 'npc:yara',
      talks: [
        { npc: 'yara', label: 'What would sharing Sera\'s shelf mean for you?', preview: true, cond: y,
          reply: '"Herbs in by seven, out by noon, every day. The full harvest dries. I walk across the square twice a day, and Sera\'s flour comes first after noon."' + NOTHING_YET },
        { npc: 'yara', label: 'And the smaller covered rack?', preview: true, cond: y,
          reply: '"Half the moonpetal, all of it dry, all of it here. People wait a week longer, and I tell them why."' + NOTHING_YET },
        later('yara', 'Let me see the weather first.', '"The weather has nothing to do with it now. But by all means."', y),
        { npc: 'yara', label: final('Share Sera\'s shelf on a timed schedule.'), commit: true, cond: both(y, s => C.heard(s, 'seraConsents')),
          reply: '"Mornings, then. I will be on her doorstep at seven." She writes the schedule twice, one for her, one for Sera.',
          then: s => { C.commit(s, 'mbx_ya02', 1); } },
        { npc: 'yara', label: final('A smaller rack under a proper cover, here.'), commit: true, cond: y,
          reply: '"Half the size, under oilcloth." She is already measuring. "I will put up a slate saying the wait is longer."',
          then: s => { C.commit(s, 'mbx_ya02', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_ya02', s => C.learn(s, 'dryStorage')); },
  rewardText: 'The moonpetal will dry properly from now on, and everyone affected agreed to how.',
};

// ───────────── mbx_ya03: The Name on the Label ─────────────
const YA03: Quest = {
  id: 'mbx_ya03', name: 'The Name on the Label', kind: 'side',
  blurb: 'A remedy\'s label says plainly what it is for, and its owner carries it across town. They have asked Yara to stop that.',
  available: s => C.open(s) && qDone(s, 'mbx_ya02'),
  offer: { npc: 'yara', label: 'Something on your mind?', cond: y,
    reply: '"Someone carries a remedy from me across the square, and the label says what it is for. They asked me to stop that." She lowers her voice. "They will let you see the label here, privately, if you agree to keep what it says to yourself."' },
  stages: [
    stage('mbx_ya03', 0, { text: `See the label privately at Yara's place, with its owner's agreement (${YARA})`, where: 'npc:yara',
      talks: [{ npc: 'yara', label: 'I\'ll keep it to myself. May I see the label?', cond: y,
        reply: 'She shows you, cupped in her hand. It says, in plain words, what the remedy is for. Anyone who glanced at it in the street would know. She puts it away. "That is why."',
        then: s => { C.gain(s, 'label', C.PROV.statement); } }] }),
    stage('mbx_ya03', 1, { text: `Test a code that only two people may read: Yara (${YARA}) and Maren (${CHAPEL})`, where: s => C.heard(s, 'codeYara') ? 'npc:maren' : 'npc:yara',
      talks: [
        { npc: 'yara', label: 'What if the label carried a short code instead, letters and a number?', cond: both(y, not(s => C.heard(s, 'codeYara'))),
          reply: '"Like \'M-7\'. I keep the book that says what M-7 is." She writes one. "Letters, not colours, so nobody has to tell green from grey in bad light."',
          then: s => C.hear(s, 'codeYara') },
        { npc: 'maren', label: 'Can you read Yara\'s code from her book?', cond: both(duty('maren'), s => C.heard(s, 'codeYara'), not(s => C.heard(s, 'codeMaren'))),
          reply: 'Maren finds M-7 in Yara\'s book at the first try, and closes it. "Two of us can read it, and nobody in the street can. That will do."',
          then: s => C.hear(s, 'codeMaren') },
      ] }),
    stage('mbx_ya03', 2, { text: `Agree what replaces the label, and what happens if it is lost (${YARA})`, where: 'npc:yara',
      talks: [
        { npc: 'yara', label: 'How would a code the owner holds work?', preview: true, cond: y,
          reply: '"They carry a card with the code. I match it to my book. Lost card? They come to my table and I write a new code, and the old one is struck out. They are never turned away for losing it."' + NOTHING_YET },
        { npc: 'yara', label: 'And a sealed slip?', preview: true, cond: y,
          reply: '"The remedy carries a sealed slip with their name and what it is for, opened only by them, or by me or Maren. Lost? I write another the same day, sealed again. Nobody waits for care over paper."' + NOTHING_YET },
        later('yara', 'Let me ask them which they prefer first.', '"Do. It is theirs to carry."', y),
        { npc: 'yara', label: final('A code the owner holds, with a new code if it is lost.'), commit: true, cond: y,
          reply: '"Codes, then." She strikes the old label from her book and writes M-7 beside it.',
          then: s => { C.commit(s, 'mbx_ya03', 1); } },
        { npc: 'yara', label: final('A sealed slip, opened only by the owner or by Yara or Maren.'), commit: true, cond: y,
          reply: '"Sealed slips, then." She seals the first one in front of you and does not read it aloud.',
          then: s => { C.commit(s, 'mbx_ya03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_ya03', s => C.learn(s, 'privateLabels')); },
  rewardText: 'Remedies leave Yara\'s table without telling the street what they are for.',
};

// ───────────── mbx_ya04: What the Garden Cannot Give ─────────────
const YA04: Quest = {
  id: 'mbx_ya04', name: 'What the Garden Cannot Give', kind: 'side',
  blurb: 'Someone asked Yara to promise they will be well by spring. She cannot. She can promise other things.',
  available: s => C.open(s) && qDone(s, 'mbx_ya03'),
  offer: { npc: 'yara', label: 'You look like someone who\'s been asked for too much.', cond: y,
    reply: '"The same person asked me to promise they will be well by spring." Yara is quiet a moment. "I cannot promise that. I will not pretend a herb can. But I can promise other things, if we work out which."' },
  stages: [
    stage('mbx_ya04', 0, { text: `Read what they want, in the words they agreed to share (${YARA})`, where: 'npc:yara',
      talks: [{ npc: 'yara', label: 'What did they say they want?', cond: y,
        reply: 'She reads from a note they wrote for her to share: "Walk to the market without stopping. Sleep through. Not be asked about it in the street." She folds it. "Those are things we can work on. None of them is spring."',
        then: s => { C.gain(s, 'goals', C.PROV.statement); } }] }),
    stage('mbx_ya04', 1, { text: 'Arrange practical help and a follow-up: a stick from Dorran (the forge, 07:00–18:00) and a monthly visit from Maren (the chapel, 06:00–22:00)',
      where: s => C.heard(s, 'stickOffered') ? 'npc:maren' : 'npc:dorran',
      talks: [
        { npc: 'dorran', label: 'Could you make a walking stick fitted to someone\'s hand?', cond: both(duty('dorran'), not(s => C.heard(s, 'stickOffered'))),
          reply: '"Ash, with a grip shaped to the hand that uses it. Bring them by, or a tracing of their hand if they\'d rather not come." He does not ask who.',
          then: s => C.hear(s, 'stickOffered') },
        { npc: 'maren', label: 'Would you visit them once a month, if they want it?', cond: both(duty('maren'), not(s => C.heard(s, 'followUp'))),
          reply: '"Once a month, on a day they choose, and only if they open the door." She writes it down without a name: "the first Tuesday, if wanted".',
          then: s => C.hear(s, 'followUp') },
      ] }),
    stage('mbx_ya04', 2, { text: `Decide with Yara where to start (${YARA})`, where: 'npc:yara',
      talks: [
        { npc: 'yara', label: 'What would starting with comfort look like?', preview: true, cond: y,
          reply: '"The stick now, and a bench put by the well on the market route. They can try it this week and tell me what is wrong with it."' + NOTHING_YET },
        { npc: 'yara', label: 'And a longer-term change?', preview: true, cond: y,
          reply: '"Benches along the whole route, and the stalls hold orders to be collected sitting down. Slower to arrange. It changes the market for everyone who needs it."' + NOTHING_YET },
        later('yara', 'Let them try the stick first, then decide.', '"Fair. Plans should be tried before they are kept."', y),
        { npc: 'yara', label: final('Start with comfort: the stick and a bench on the market route.'), commit: true, cond: y,
          reply: '"Comfort first." She writes: "to be changed when they say so" at the bottom, and underlines it.',
          then: s => { C.commit(s, 'mbx_ya04', 1); } },
        { npc: 'yara', label: final('Work on the longer change: benches and seated collection at the stalls.'), commit: true, cond: y,
          reply: '"The longer road, then." She writes the stalls she will ask, and: "to be changed when they say so".',
          then: s => { C.commit(s, 'mbx_ya04', 2); } },
      ] }, true),
    stage('mbx_ya04', 3, { text: 'Post only what they approved on the chapel board', where: 'mbx_chapel_board' }),
  ],
  reward: s => { C.pay(s, 'mbx_ya04', s => C.learn(s, 'carePlanWithLimits')); },
  rewardText: 'No cure was promised, and a plan was. Yara says that is the better gift, and means it.',
};

export const YARA_QUESTS: Quest[] = [YA01, YA02, YA03, YA04];

// ───────────── world objects ─────────────
export type YaraProp = 'mbx_herb_bench' | 'mbx_dryrack';
export function yaraProps(s: GameState): Record<YaraProp, boolean> {
  const o = C.open(s);
  return { mbx_herb_bench: o, mbx_dryrack: o };
}
export function useYaraProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !yaraProps(s)[id as YaraProp]) return null;
  if (id === 'mbx_herb_bench') {
    C.gain(s, 'batchLog', C.PROV.ledger);
    const slate = C.decision(s, 'mbx_ya01') === 1 ? ' A slate beside it: "Batch three may have gone damp in storage. Do not drink it; bring it back. We are finding out more."'
      : C.decision(s, 'mbx_ya01') === 2 ? ' A slate beside it: "Batch three withdrawn. Fresh moonpetal in a week; dry old stock meanwhile."' : '';
    return 'Yara\'s workbench by the herb beds. Her batch log: moonpetal batch three, cut on a dry day, then two days on the rack in wet weather, "under sacking". The other batches dried in sun.' + slate;
  }
  if (id === 'mbx_dryrack') {
    C.gain(s, 'rackDamp', C.PROV.mark);
    const now = C.decision(s, 'mbx_ya02') === 1 ? ' The rack stands empty in the mornings: the herbs are at Sera\'s.' : C.decision(s, 'mbx_ya02') === 2 ? ' It is half the size now, under oilcloth, and full.' : '';
    return 'The drying rack, covered with a sheet of sacking that has been rained through. Today is dry, and that proves nothing; the log says batch three sat here through two wet days.' + now;
  }
  return null;
}
/** The chapel board's care notice (YA04's last stage reads it there). */
export function yaraBoardText(s: GameState): string | null {
  if (!C.decision(s, 'mbx_ya04')) return null;
  if (K.at(s, 'mbx_ya04', 3) || qDone(s, 'mbx_ya04')) C.learn(s, 'publishedApproved');
  return C.decision(s, 'mbx_ya04') === 1 ? 'A care notice, approved by the person it helps: "A bench by the well on the market route. Ask at Yara\'s table about sticks." No names.'
    : 'A care notice, approved by the person it helps: "Benches coming along the market route; stalls will hold orders to collect sitting down. Ask at Yara\'s table." No names.';
}

export function yaraTick(s: GameState) {
  const after = (q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
  if (after('mbx_ya01')) C.show(s, 'ya01', 'At the market, someone asks Yara if moonpetal is poison. "One batch went damp," she says. "That is all we know. We are still finding out." Nobody seems disappointed.');
  if (after('mbx_ya02')) C.show(s, 'ya02', C.decision(s, 'mbx_ya02') === 1
    ? 'Sera\'s back shelf smells of moonpetal in the mornings and flour in the afternoons. She says she minds less than she expected.'
    : 'Yara\'s slate says the wait for moonpetal is a week longer. Nobody has complained yet; two people thanked her for saying.');
  if (after('mbx_ya03')) C.show(s, 'ya03', 'A remedy crosses the square in a plain wrapper. Its label says nothing anyone else can read. Yara does not look up when it goes past.');
  if (after('mbx_ya04') && qDone(s, 'mbx_ya04')) C.show(s, 'ya04', C.decision(s, 'mbx_ya04') === 1
    ? 'Someone with a new ash stick rests on the bench by the well, then goes on to the market. Halfway there they stop again. Nobody asks them why.'
    : 'A stall at the market has a stool beside it and a sign: "Orders held. Sit if you like." Someone uses it; it is not quite enough, and Yara writes that down too.');
}
