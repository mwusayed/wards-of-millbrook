// The Charter of the Living, N05 (batch A): Maren's care stories, mbx_ma01–mbx_ma04. Original text.
// Fictional care, consent, privacy and workload stories built on the game's existing chapel service. No medical
// simulation and no real-world treatment advice: nobody is diagnosed, nothing is prescribed, and every person in these
// scenes may decline and leave without penalty. The person helped in MA01 stays anonymous (a voice through a door).
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

export const FACTS_CARE = {
  termsBundled: 'The quiet room\'s old rule says that going in is consent to any care offered inside.',
  bellBoth: 'The night care bell helps some people keep their draughts on time and keeps the Tankard\'s lodgers awake.',
  donorCondition: 'The donor\'s bandages come on one condition: everyone who receives one is named on the chapel door.',
  refusalHard: 'A resident said no twice and was kindly asked again each time; declining felt impossible.',
} as const;

K.objectives([
  { id: 'mbx_ma01_terms', q: 'mbx_ma01', st: 0, holds: s => C.knows(s, 'termsBundled') },
  { id: 'mbx_ma01_scope', q: 'mbx_ma01', st: 1, holds: s => C.heard(s, 'patientScope') },
  { id: 'mbx_ma01_split', q: 'mbx_ma01', st: 2, holds: s => C.knows(s, 'termsSeparated') },
  { id: 'mbx_ma02_users', q: 'mbx_ma02', st: 0, holds: s => C.heard(s, 'bellUsers') },
  { id: 'mbx_ma02_lodgers', q: 'mbx_ma02', st: 0, holds: s => C.heard(s, 'lodgers') },
  { id: 'mbx_ma02_cord', q: 'mbx_ma02', st: 1, holds: has('cord') },
  { id: 'mbx_ma02_glass', q: 'mbx_ma02', st: 1, holds: has('sandglass') },
  { id: 'mbx_ma03_plain', q: 'mbx_ma03', st: 0, holds: s => C.knows(s, 'conditionPlain') },
  { id: 'mbx_ma03_supply', q: 'mbx_ma03', st: 1, holds: s => C.heard(s, 'seraSupply') },
  { id: 'mbx_ma03_audit', q: 'mbx_ma03', st: 2, holds: s => C.evidence(s, 'auditRequest') === C.PROV.posted },
  { id: 'mbx_ma04_summary', q: 'mbx_ma04', st: 0, holds: has('complaintSummary') },
  { id: 'mbx_ma04_draft', q: 'mbx_ma04', st: 1, holds: s => C.knows(s, 'refusalDraft') },
  { id: 'mbx_ma04_rehearsal', q: 'mbx_ma04', st: 2, holds: s => C.knows(s, 'rehearsalDone') },
]);

const CHAPEL = 'the chapel, 06:00–22:00';

// ───────────── mbx_ma01: The Quiet Room ─────────────
const MA01: Quest = {
  id: 'mbx_ma01', name: 'The Quiet Room', kind: 'side',
  blurb: 'Someone wants the ward hum in their head to stop, and nothing else. The quiet room\'s old rule says going in means agreeing to everything.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'maren', label: 'You look troubled, Maren.', cond: duty('maren'),
    reply: '"The ward hum is loud in some heads. One of the people who come to me wants it to stop. Only that." She nods toward the quiet room\'s door. "The room\'s old rule says anyone inside has agreed to whatever care we offer. I do not like it. I cannot change it alone."' },
  stages: [
    stage('mbx_ma01', 0, { text: 'Read the quiet room\'s posted terms on the chapel board', where: 'mbx_chapel_board' }),
    stage('mbx_ma01', 1, { text: 'Ask the person waiting at the quiet room\'s door what help they want (through the door; they need not give a name)', where: 'mbx_qr_door' }),
    stage('mbx_ma01', 2, { text: `Ask Maren to separate the quiet from the care (${CHAPEL})`, where: 'npc:maren',
      talks: [{ npc: 'maren', label: 'Could the quiet be offered on its own, with care as a separate yes?', cond: duty('maren'),
        reply: '"Two signs, then." She is already reaching for chalk. "One says: quiet, and nothing else. The other says: ask us, and we will ask you back before we do anything."',
        then: s => C.learn(s, 'termsSeparated') }] }),
    stage('mbx_ma01', 3, { text: `Decide what to offer (${CHAPEL})`, where: 'npc:maren',
      talks: [
        { npc: 'maren', label: 'What would a visit to the quiet room be, under the new terms?', preview: true, cond: duty('maren'),
          reply: '"An hour of quiet, door unlocked from the inside, leave whenever you like. Nobody comes in, nobody writes down that you came."' + NOTHING_YET },
        { npc: 'maren', label: 'And something they could take away instead?', preview: true, cond: duty('maren'),
          reply: '"Yara makes felt hoods for the forge hands. It is less quiet than the room and less comfortable. But it goes where they go, and it asks nothing of anyone."' + NOTHING_YET },
        later('maren', 'Let me think about which they would want.', '"Ask them again if you like. It is their answer."', duty('maren')),
        { npc: 'maren', label: final('Offer a quiet-room visit they can leave at any time, with nothing else implied.'), commit: true, cond: duty('maren'),
          reply: '"Then the new sign goes up first, before the door opens." She chalks it: QUIET ROOM. QUIET ONLY. Then the second sign beneath: CARE: ASK US. WE WILL ASK YOU BACK.',
          then: s => { C.commit(s, 'mbx_ma01', 1); } },
        { npc: 'maren', label: final('Ask Yara for a felt hood they can take away.'), commit: true, cond: duty('maren'),
          reply: '"I will ask her today, and leave it by the door with no name on it." She chalks the new signs anyway. "Others will want the room."',
          then: s => { C.commit(s, 'mbx_ma01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_ma01', s => C.learn(s, 'separatePermissions')); },
  rewardText: 'The quiet room now has two signs, and Maren will speak to them at the hearing.',
};

// ───────────── mbx_ma02: The Bell and the Bed ─────────────
const MA02: Quest = {
  id: 'mbx_ma02', name: 'The Bell and the Bed', kind: 'side',
  blurb: 'The chapel\'s night bell helps some people take their draughts on time and keeps others awake. Nobody here is being selfish.',
  available: s => C.open(s) && qDone(s, 'mbx_ma01'),
  offer: { npc: 'maren', label: 'Is that the care bell I hear at night?', cond: duty('maren'),
    reply: '"It is. It reminds the people who need reminding." Maren folds her hands. "Tomlin says his lodgers have not slept a whole night since spring. Both of them are right, which is the difficult part."' },
  stages: [
    stage('mbx_ma02', 0, { text: 'Hear both sides: the bell\'s users on the chapel board, and the lodgers through Tomlin (the Gilded Tankard, 08:00–23:00)',
      where: s => C.heard(s, 'bellUsers') ? 'npc:tomlin' : 'mbx_chapel_board',
      talks: [{ npc: 'tomlin', label: 'What do your lodgers say about the night bell?', cond: both(duty('tomlin'), not(s => C.heard(s, 'lodgers'))),
        reply: '"They say it politely, on the way out, with their bags." Tomlin wipes a cup. "I won\'t have you knocking on their doors about it. Here, they left notes on my board. That\'s what they wanted said."',
        then: s => C.hear(s, 'lodgers') }] }),
    stage('mbx_ma02', 1, { text: 'Try two quiet reminders: a knotted cord from Maren, and a sand-glass from Sera (her store, 07:00–19:00)',
      where: s => has('cord')(s) ? 'npc:sera' : 'npc:maren',
      talks: [
        { npc: 'maren', label: 'Is there a reminder that makes no sound?', cond: both(duty('maren'), not(has('cord'))),
          reply: '"A knotted cord. One knot for each draught. You untie it when you have taken it." She ties one for you to try. "It works for some. Not for all."',
          then: s => { C.gain(s, 'cord', C.PROV.original); } },
        { npc: 'sera', label: 'Do you have something that marks the hour without a bell?', cond: both(duty('sera'), not(has('sandglass'))),
          reply: '"A sand-glass. An hour, turned at supper." Sera sets one on the counter. "This one is a loan. The chapel can have more at cost, if it asks."',
          then: s => { C.gain(s, 'sandglass', C.PROV.original); } },
      ] }),
    stage('mbx_ma02', 2, { text: `Agree with Maren how people will be reminded, and when the public bell may ring (${CHAPEL})`, where: 'npc:maren',
      talks: [
        { npc: 'maren', label: 'What would personal reminders cost?', preview: true, cond: duty('maren'),
          reply: '"Cords cost nothing. Sand-glasses, a dozen at Sera\'s cost, from the poor box. The bell rings by day only. Whoever wants a reminder asks for one."' + NOTHING_YET },
        { npc: 'maren', label: 'And staffed rounds?', preview: true, cond: duty('maren'),
          reply: '"Two of my helpers walk at ten, and knock only on doors that asked to be knocked on. Two evenings a week each, unpaid unless we find the coin. The bell rings by day only."' + NOTHING_YET },
        later('maren', 'Let me ask a few more people first.', '"The bell can wait a night. Tomlin\'s lodgers would say it already has."', duty('maren')),
        { npc: 'maren', label: final('Personal reminders, for whoever asks; the bell by day only.'), commit: true, cond: duty('maren'),
          reply: '"Cords and glasses, then, and the bell rope tied up after sunset." She writes the poor-box entry for the glasses herself.',
          then: s => { C.commit(s, 'mbx_ma02', 1, s => G.log(s, 'At sunset, Maren ties up the bell rope.', 'good')); } },
        { npc: 'maren', label: final('Staffed rounds, only to doors that ask; the bell by day only.'), commit: true, cond: duty('maren'),
          reply: '"Rounds at ten, to the doors that ask." She writes the two helpers\' names on the board, and next to them: "paid when we can".',
          then: s => { C.commit(s, 'mbx_ma02', 2, s => G.log(s, 'At sunset, Maren ties up the bell rope.', 'good')); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_ma02', s => C.learn(s, 'quietNights')); },
  rewardText: 'The bell rings by day only. Tomlin says his inn keeps its hours, and now its lodgers too.',
};

// ───────────── mbx_ma03: A Gift with Conditions ─────────────
const MA03: Quest = {
  id: 'mbx_ma03', name: 'A Gift with Conditions', kind: 'side',
  blurb: 'A box of good bandages, offered on one condition: everyone who receives one is named on the chapel door.',
  available: s => C.open(s) && qDone(s, 'mbx_ma02'),
  offer: { npc: 'maren', label: 'Is that a new box of supplies?', cond: duty('maren'),
    reply: '"Bandages. Good ones. From someone who will not give their name." Maren does not open the box. "There is a letter with a condition. I would like someone else to read it aloud to me, so I am sure I am not imagining it."' },
  stages: [
    stage('mbx_ma03', 0, { text: 'Read the donor\'s letter at the donation desk, and say plainly what it asks', where: 'mbx_donation' }),
    stage('mbx_ma03', 1, { text: 'Find out what other lawful supply there is: ask Sera (her store, 07:00–19:00)', where: 'npc:sera',
      talks: [{ npc: 'sera', label: 'Could the chapel get bandages another way?', cond: duty('sera'),
        reply: '"Twelve a fortnight at cost, in three deliveries. More than that and I\'d be robbing my own shelves." Sera shrugs. "Slower than a box. Nobody\'s name on a door."',
        then: s => C.hear(s, 'seraSupply') }] }),
    stage('mbx_ma03', 2, { text: 'Leave a reply at the donation desk asking the donor to accept an audit by count and date, with no names', where: 'mbx_donation' }),
    stage('mbx_ma03', 3, { text: `Decide the supply with Maren (${CHAPEL})`, where: 'npc:maren',
      talks: [
        { npc: 'maren', label: 'What would an audit with no names mean?', preview: true, cond: duty('maren'),
          reply: '"We take the box. Every bandage given is written down by date and count, and the donor may read that book. Nobody is named, anywhere."' + NOTHING_YET },
        { npc: 'maren', label: 'And refusing the condition?', preview: true, cond: duty('maren'),
          reply: '"The box goes back with thanks. Sera\'s twelve a fortnight, in three lots. We will run short some weeks, and say so on the board."' + NOTHING_YET },
        later('maren', 'Wait for the donor\'s answer.', '"Letters take their time. So do donors."', duty('maren')),
        { npc: 'maren', label: final('Accept the box under the donor\'s audit, with no names.'), commit: true, cond: both(duty('maren'), s => C.heard(s, 'donorAgrees')),
          reply: '"Then we write in the book, not on the door." She opens the box for the first time.',
          then: s => { C.commit(s, 'mbx_ma03', 1); } },
        { npc: 'maren', label: final('Refuse the condition; stage Sera\'s deliveries instead.'), commit: true, cond: duty('maren'),
          reply: '"Back it goes, with a kind letter." She chalks the new supply days on the board: three lots a fortnight.',
          then: s => { C.commit(s, 'mbx_ma03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_ma03', s => C.learn(s, 'supplyWithoutNames')); },
  rewardText: 'The chapel\'s bandages now come without anyone\'s name on the door.',
};

// ───────────── mbx_ma04: The Door Left Open ─────────────
const MA04: Quest = {
  id: 'mbx_ma04', name: 'The Door Left Open', kind: 'side',
  blurb: 'Someone told Maren that saying no to the chapel felt impossible. She wants a way to refuse that works.',
  available: s => C.open(s) && qDone(s, 'mbx_ma03'),
  offer: { npc: 'maren', label: 'Something is weighing on you.', cond: duty('maren'),
    reply: '"Someone told me that saying no to us felt impossible." She is quiet. "They wrote it down, and said I may show you what they wrote. Nothing more. I will not ask them to tell it again."' },
  stages: [
    stage('mbx_ma04', 0, { text: 'Read the summary the resident agreed to share, on the chapel board', where: 'mbx_chapel_board' }),
    stage('mbx_ma04', 1, { text: 'Draft a plain way to refuse and to appeal, with Yara (her market table, 12:00–18:00)', where: 'npc:yara',
      talks: [{ npc: 'yara', label: 'What would a plain way to say no look like?', cond: duty('yara'),
        reply: '"One sentence: no, thank you. Whoever hears it writes \'declined\' and stops. Not \'are you sure\', not \'just this once\'." She thinks. "And if you want to complain about how it went, you tell someone who wasn\'t in the room."',
        then: s => C.learn(s, 'refusalDraft') }] }),
    stage('mbx_ma04', 2, { text: `Watch Maren's helpers rehearse it, playing the resident (${CHAPEL})`, where: 'npc:maren',
      talks: [
        { npc: 'maren', label: '(Rehearsal) "No, thank you."', cond: duty('maren'),
          reply: 'The helper opposite you hesitates, then writes "declined" and puts the pen down. Nobody asks again. Maren nods once. "That is the whole of it. That is what it should look like."',
          then: s => { C.learn(s, 'rehearsalDone'); C.learn(s, 'rehearsalDeclined'); } },
        { npc: 'maren', label: '(Rehearsal) "Yes, please."', cond: duty('maren'),
          reply: 'The helper writes "agreed", and asks you back what you are agreeing to, in plain words, before going on. Maren nods. "Yes is an answer too. It is not the only one."',
          then: s => C.learn(s, 'rehearsalDone') },
      ] }),
    stage('mbx_ma04', 3, { text: `Decide how complaints are reviewed (${CHAPEL})`, where: 'npc:maren',
      talks: [
        { npc: 'maren', label: 'What would an independent reviewer do?', preview: true, cond: duty('maren'),
          reply: '"Anyone who asks may take a complaint to Yara instead of to me. She was not in the room, and she owes the chapel nothing. It costs her time we will have to repay."' + NOTHING_YET },
        { npc: 'maren', label: 'And a scheduled public review?', preview: true, cond: duty('maren'),
          reply: '"Every month, the cases are read out on the board with no names and no details anyone could know a person by. Fewer cases fit; some wait. Everyone sees that they wait."' + NOTHING_YET },
        later('maren', 'Let me think about it.', '"Take the time. That is rather the point."', duty('maren')),
        { npc: 'maren', label: final('An independent reviewer, on request: Yara.'), commit: true, cond: duty('maren'),
          reply: '"I will ask her properly, and pay her properly." She writes it at the bottom of both signs: complaints may go to Yara Fen.',
          then: s => { C.commit(s, 'mbx_ma04', 1); } },
        { npc: 'maren', label: final('A monthly public review of cases, with no names.'), commit: true, cond: duty('maren'),
          reply: '"Monthly, on the board, with no names." She chalks the first date, and under it: "If your case waits, it waits where you can see it."',
          then: s => { C.commit(s, 'mbx_ma04', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_ma04', s => C.learn(s, 'refusalRoute')); },
  rewardText: 'The chapel has a way to say no, and a way to be heard about it. Maren will say so at the hearing.',
};

export const CARE_QUESTS: Quest[] = [MA01, MA02, MA03, MA04];

// ───────────── world objects ─────────────
export type CareProp = 'mbx_chapel_board' | 'mbx_qr_door' | 'mbx_donation';
export function careProps(s: GameState): Record<CareProp, boolean> {
  const o = C.open(s);
  return { mbx_chapel_board: o, mbx_qr_door: o, mbx_donation: o && !!s.quests.mbx_ma03 };
}
export function useCareProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !careProps(s)[id as CareProp]) return null;
  if (id === 'mbx_chapel_board') {
    C.learn(s, 'termsBundled');
    const parts: string[] = [];
    if (C.decision(s, 'mbx_ma01')) parts.push('Two chalked signs: "QUIET ROOM. QUIET ONLY." and "CARE: ASK US. WE WILL ASK YOU BACK."' + (C.decision(s, 'mbx_ma04') === 1 ? ' Under both: "Complaints may go to Yara Fen."' : C.decision(s, 'mbx_ma04') === 2 ? ' Under both: "Monthly public review of cases, no names."' : ''));
    else parts.push('The quiet room\'s terms, in old paint: "Those who enter consent to all care offered within."');
    if (K.at(s, 'mbx_ma02', 0) || s.quests.mbx_ma02?.state === 'done') {
      C.hear(s, 'bellUsers');
      parts.push('Pinned below, notes from the bell\'s users: "Without it I forget my draught." "I sleep through everything else."');
    }
    if (C.decision(s, 'mbx_ma02')) parts.push('A line in Maren\'s hand: "The bell rings by day only."');
    if (C.decision(s, 'mbx_ma03')) parts.push(C.decision(s, 'mbx_ma03') === 1 ? 'The supply book hangs on a nail: bandages given, by date and count. No names.' : 'Supply days: three lots a fortnight from Sera\'s store. "Some weeks we will run short."');
    if (K.at(s, 'mbx_ma04', 0) || s.quests.mbx_ma04) {
      C.gain(s, 'complaintSummary', C.PROV.statement);
      parts.push('A short summary, shared with the writer\'s agreement: "I said no twice. Each time someone was kind about it and asked again."');
    }
    return parts.join(' ');
  }
  if (id === 'mbx_qr_door') {
    if (K.at(s, 'mbx_ma01', 1)) {
      C.hear(s, 'patientScope'); C.hear(s, 'declinesTreatment');
      return 'Through the door, a voice you do not know: "I want the hum to stop. That is all. I do not want my comings and goings written down, and I do not want a blessing or a draught." A pause. "I am not giving my name. Is that all right?" It is.';
    }
    const d = C.decision(s, 'mbx_ma01');
    return d && C.shown(s, 'ma01') ? (d === 1 ? 'The quiet room\'s door, unlocked from the inside. A folded note is tucked by the frame: "It was quiet. I left when I wanted to. Thank you."' : 'The quiet room\'s door. Nobody is waiting today.')
      : 'The quiet room\'s door, behind the chapel. Its brass handle is worn bright.';
  }
  if (id === 'mbx_donation') {
    if (K.at(s, 'mbx_ma03', 0)) { C.learn(s, 'conditionPlain'); return 'The donor\'s letter, read aloud: a box of bandages, given on one condition. Plainly: you may have these if everyone who takes one is named in public, on the chapel door.'; }
    if (K.at(s, 'mbx_ma03', 2) && C.gain(s, 'auditRequest', C.PROV.posted)) { C.note(s, 'auditAsked'); return 'You leave a reply for the donor at the desk: "Would you accept an audit by count and date, with no names?" Maren seals it and sets it with the outgoing post.'; }
    if (C.heard(s, 'donorAgrees')) return 'The donor\'s answer lies on the desk: "An audit by count and date is acceptable. I had not thought about what the names would do. Use the bandages."';
    if (has('auditRequest')(s)) return 'Your reply to the donor is with the outgoing post. Answers come by morning.';
    return 'The donation desk. A box of bandages sits unopened beside a letter.';
  }
  return null;
}

/** The donor's reply (next morning after asking) and the later consequences (called from charterTick). */
export function careTick(s: GameState) {
  if (has('auditRequest')(s) && !C.heard(s, 'donorAgrees') && G.day(s) > C.noted(s, 'auditAsked') && G.hour(s) >= 8) {
    C.hear(s, 'donorAgrees'); G.log(s, 'A reply for the chapel arrives with the morning post: the donor will accept an audit with no names.', 'info');
  }
  const after = (q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
  if (after('mbx_ma01')) C.show(s, 'ma01', C.decision(s, 'mbx_ma01') === 1
    ? 'Maren mentions that someone used the quiet room last night, left when they wished, and left a note. She has not read it to anyone but you.'
    : 'Yara says she left a felt hood by the quiet room\'s door, no name on it, and that it was gone by noon.');
  if (after('mbx_ma02')) C.show(s, 'ma02', 'The night is quiet around the chapel. At the Tankard, Tomlin says two lodgers slept through till breakfast, and complained about breakfast instead.');
  if (after('mbx_ma03')) C.show(s, 'ma03', C.decision(s, 'mbx_ma03') === 1
    ? 'The chapel\'s supply book has its first lines: dates and counts, no names. The donor has been in to read it, Maren says, and left without a word, which she takes as approval.'
    : 'Sera\'s first lot of bandages arrives at the chapel. Maren chalks the count on the board, and the date of the next.');
  if (after('mbx_ma04')) C.show(s, 'ma04', C.decision(s, 'mbx_ma04') === 1
    ? 'Yara tells you someone brought her a complaint about the chapel. She will not say who or what. "It went the way it should," is all she says.'
    : 'The chapel board carries its first monthly review: two cases, no names, one answered and one waiting. "Waiting, and we know it," Maren has written.');
}
