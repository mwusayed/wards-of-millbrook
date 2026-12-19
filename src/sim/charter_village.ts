// The Charter of the Living, N06 (batch B): village standalones mbx_s02–mbx_s05. Original text.
// Small stories with no villain: a borrowed chair at a widow's table, a song that forgot who swept the floor, an awning
// that drips on a neighbour, and a parcel marked urgent that isn't. Each is resolved by asking the people it belongs to.
// None gives a reward beyond the thing put right (the cards say "reward: none").
import type { Quest, TalkOpt } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later, atCounter, counterText } = K;

K.objectives([
  { id: 'mbx_s02_leave', q: 'mbx_s02', st: 0, holds: s => C.heard(s, 'caelLeave') },
  { id: 'mbx_s02_tomlin', q: 'mbx_s02', st: 0, holds: s => C.heard(s, 'chairTankard') },
  { id: 'mbx_s02_mark', q: 'mbx_s02', st: 1, holds: has('chairMark') },
  { id: 'mbx_s02_plan', q: 'mbx_s02', st: 1, holds: s => C.heard(s, 'tablePlan') },
  { id: 'mbx_s03_tomlin', q: 'mbx_s03', st: 0, holds: s => C.heard(s, 'songTomlin') },
  { id: 'mbx_s03_petch', q: 'mbx_s03', st: 0, holds: s => C.heard(s, 'songPetch') },
  { id: 'mbx_s03_sheet', q: 'mbx_s03', st: 1, holds: has('songSheet') },
  { id: 'mbx_s04_poured', q: 'mbx_s04', st: 0, holds: s => C.knows(s, 'runoffSeen') },
  { id: 'mbx_s04_routes', q: 'mbx_s04', st: 1, holds: has('gutterRoutes') },
  { id: 'mbx_s04_dorran', q: 'mbx_s04', st: 1, holds: s => C.heard(s, 'dorranBrackets') },
  { id: 'mbx_s05_manifest', q: 'mbx_s05', st: 0, holds: has('parcelManifest') },
  { id: 'mbx_s05_notice', q: 'mbx_s05', st: 0, holds: has('courierNotice') },
  { id: 'mbx_s05_which', q: 'mbx_s05', st: 1, holds: s => C.knows(s, 'damperFirst') },
  { id: 'mbx_s05_delivered', q: 'mbx_s05', st: 3, holds: s => C.knows(s, 'damperDelivered') },
  { id: 'mbx_s05_corrected', q: 'mbx_s05', st: 4, holds: s => C.knows(s, 'priorityCorrected') },
  { id: 'mbx_s06_lift', q: 'mbx_s06', st: 0, holds: has('wellLift') },
  { id: 'mbx_s06_petch', q: 'mbx_s06', st: 1, holds: s => C.heard(s, 'liftPetch') },
  { id: 'mbx_s06_yara', q: 'mbx_s06', st: 1, holds: s => C.heard(s, 'liftYara') },
  { id: 'mbx_s06_tested', q: 'mbx_s06', st: 3, holds: s => C.knows(s, 'wellOptionTested') },
  { id: 'mbx_s07_owner', q: 'mbx_s07', st: 0, holds: s => C.heard(s, 'coatOwner') },
  { id: 'mbx_s07_spaces', q: 'mbx_s07', st: 1, holds: has('dryingSpaces') },
  { id: 'mbx_s08_leave', q: 'mbx_s08', st: 0, holds: s => C.heard(s, 'noticeLeave') },
  { id: 'mbx_s08_read', q: 'mbx_s08', st: 0, holds: has('drillNotice') },
  { id: 'mbx_s08_symbol', q: 'mbx_s08', st: 1, holds: s => C.heard(s, 'pipSymbol') || C.heard(s, 'adultSymbol') },
  { id: 'mbx_s08_landmark', q: 'mbx_s08', st: 1, holds: s => C.heard(s, 'petchLandmark') },
]);

const CAEL = 'Widow Cael: her door on the east row, by day';   // her hours are never shown exactly (N04, L03)
const TOMLIN = 'Tomlin: the Gilded Tankard, 08:00–23:00';
const SERA = 'Sera: her store, 07:00–19:00';
const MAREN = 'Maren: the chapel, 06:00–22:00';
const after = (s: GameState, q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;

// ───────────── mbx_s02: The Chair at Supper ─────────────
const S02: Quest = {
  id: 'mbx_s02', name: 'The Chair at Supper', kind: 'side',
  blurb: 'A chair borrowed from the Tankard keeps ending up at the head of Widow Cael\'s table. She wants the room usable, and her memory left alone.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'cael', label: 'Is that a Tankard chair on your step?', cond: duty('cael'),
    reply: '"It is. I borrowed it for the wake and never gave it back." Cael looks at it as if it might answer. "Whoever helps me lay the table puts it at the head. Every time. Then nobody sits in it and supper is very quiet." She folds her arms. "I don\'t want ghosts. I don\'t want gossip either. I want a table people can sit at."' },
  stages: [
    stage('mbx_s02', 0, { text: `Ask Tomlin about his chair (${TOMLIN}); ask Cael whether you may look at it, out here on her step (${CAEL})`,
      where: s => !C.heard(s, 'caelLeave') ? 'npc:cael' : 'npc:tomlin',
      talks: [
        { npc: 'cael', label: 'May I look the chair over? Here on the step is fine.', cond: both(duty('cael'), not(s => C.heard(s, 'caelLeave'))),
          reply: '"Out here, yes. Not inside, not today." She nods at it. "Turn it over if you like. Gently."', then: s => C.hear(s, 'caelLeave') },
        { npc: 'tomlin', label: 'One of your chairs is on Widow Cael\'s step.', cond: both(duty('tomlin'), not(s => C.heard(s, 'chairTankard'))),
          reply: '"Since the wake. I\'ve not missed it." Tomlin dries a mug. "She can keep it or send it back; either is fine by me, and I\'ll not ask which, or why."',
          then: s => C.hear(s, 'chairTankard') },
      ] }),
    stage('mbx_s02', 1, { text: `Look under the chair; ask Cael how she means the table to be laid (${CAEL})`,
      where: s => !has('chairMark')(s) ? 'mbx_chair' : 'npc:cael',
      talks: [{ npc: 'cael', label: 'How do you mean the table to be laid?', cond: both(duty('cael'), not(s => C.heard(s, 'tablePlan'))),
        reply: '"Four places along the long side, so we can all see the window. Nobody at the head. We never ate like that, him and me. The head was for guests."',
        then: s => C.hear(s, 'tablePlan') }] }),
    stage('mbx_s02', 2, { text: `Settle what becomes of the chair, as Cael wishes (${CAEL})`, where: 'npc:cael',
      talks: [
        { npc: 'cael', label: 'The chalk underneath says "head of the table". Did you know?', preview: true, cond: both(duty('cael'), has('chairMark')),
          reply: '"From the wake. Tomlin\'s lad marked where the guest chairs went." She laughs, surprised at herself. "So it\'s been obeying a lad with a bit of chalk. Not him at all."' },
        { npc: 'cael', label: 'What would keeping it look like?', preview: true, cond: duty('cael'),
          reply: '"I wipe the chalk off and it lives by the window, for reading. An ordinary chair. That would be nice."' + NOTHING_YET },
        { npc: 'cael', label: 'And sending it back?', preview: true, cond: duty('cael'),
          reply: '"I sit in it once tonight, on my own, and then it goes back to the Tankard with my thanks." She considers. "Also nice. Differently."' + NOTHING_YET },
        later('cael', 'There\'s no hurry.', '"No. The chair has waited this long; it\'s patient."', duty('cael')),
        { npc: 'cael', label: final('Wipe the chalk; the chair stays, by her window.'), commit: true, cond: duty('cael'),
          reply: 'She rubs the mark off with her thumb and carries the chair in herself. "A reading chair. Thank you for not making a story of it."',
          then: s => { C.commit(s, 'mbx_s02', 1); } },
        { npc: 'cael', label: final('One quiet evening in it, then back to the Tankard.'), commit: true, cond: duty('cael'),
          reply: '"Tonight, then. By myself." She wipes the chalk away. "And tomorrow it goes home with a note for Tomlin."',
          then: s => { C.commit(s, 'mbx_s02', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_s02', s => C.learn(s, 'chairSettled')); },
  rewardText: 'Nobody was haunted, and nobody gossiped. Cael\'s table is laid the way she likes it.',
};

// ───────────── mbx_s03: The Song with a Missing Verse ─────────────
/** Original words. Petch's verse names the sweepers; Tomlin's names the night. Both are kept as they were told. */
export const VERSE_TOMLIN = '"And the lamps burned low on the long oak bar, / and the wall stood up where the wall should be."';
export const VERSE_PETCH = '"Then Bram and the widow and the Quill girl swept, / and the floor was a floor by the morning."';
const S03: Quest = {
  id: 'mbx_s03', name: 'The Song with a Missing Verse', kind: 'side',
  blurb: 'The Tankard\'s Wardbreak song repeats a line where a verse used to be: the one about who cleared the floor after.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'tomlin', label: 'Why does everyone sing that one line twice?', cond: duty('tomlin'),
    reply: '"Because there was a verse there, and the copy on the wall hasn\'t got it." Tomlin sighs. "I remember it one way. Petch swears it went another. We\'re both fond of it. We\'re probably both wrong."' },
  stages: [
    stage('mbx_s03', 0, { text: `Hear how Tomlin remembers the verse (${TOMLIN}), and how Old Petch does (his bench in the square, 08:00–18:00)`,
      where: s => !C.heard(s, 'songTomlin') ? 'npc:tomlin' : 'npc:petch',
      talks: [
        { npc: 'tomlin', label: 'How does the verse go, as you remember it?', cond: both(duty('tomlin'), not(s => C.heard(s, 'songTomlin'))),
          reply: `Tomlin says it rather than sings it: ${VERSE_TOMLIN} "Something like that. It was late."`, then: s => C.hear(s, 'songTomlin') },
        { npc: 'petch', label: 'How does the Tankard\'s Wardbreak song go, the missing verse?', cond: both(duty('petch'), not(s => C.heard(s, 'songPetch'))),
          reply: `Petch recites, beating time on his knee: ${VERSE_PETCH} "That's the one. Tomlin's is nice too, but nobody swept in his."`, then: s => C.hear(s, 'songPetch') },
      ] }),
    stage('mbx_s03', 1, { text: 'Read the song sheet pinned inside the Tankard, by the east wall', where: 'mbx_songsheet' }),
    stage('mbx_s03', 2, { text: `Choose, with Tomlin, how it will be sung and who gets the credit (${TOMLIN}); nobody asks you to sing`, where: 'npc:tomlin',
      talks: [
        { npc: 'tomlin', label: 'Would I have to sing it?', preview: true, cond: duty('tomlin'),
          reply: '"Only if you want to. I\'ll sing it. You can sit there and look moved."' },
        { npc: 'tomlin', label: 'What would a joined verse sound like?', preview: true, cond: duty('tomlin'),
          reply: `"My two lines, then Petch's two. He said yes, if his comes second, which is the right order anyway."\n${VERSE_TOMLIN}\n${VERSE_PETCH}` + NOTHING_YET },
        { npc: 'tomlin', label: 'And keeping both, as alternatives?', preview: true, cond: duty('tomlin'),
          reply: '"Both on the sheet, his and mine, and whoever leads picks. Some nights you want the lamps. Some nights you want the brooms."' + NOTHING_YET },
        later('tomlin', 'Let me think about it.', '"The song\'s waited since Wardbreak. One more night won\'t hurt it."', duty('tomlin')),
        { npc: 'tomlin', label: final('One joined verse, both men\'s lines, both credited.'), commit: true, cond: duty('tomlin'),
          reply: 'Tomlin writes it out under the old line and adds, smaller: "verse as remembered by Tomlin and Old Petch". "There."',
          then: s => { C.commit(s, 'mbx_s03', 1); } },
        { npc: 'tomlin', label: final('Both verses on the sheet, the singer chooses; both credited.'), commit: true, cond: duty('tomlin'),
          reply: 'He writes both, side by side, each with its rememberer\'s name. "No arguing. Not much arguing."',
          then: s => { C.commit(s, 'mbx_s03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_s03', s => C.learn(s, 'verseRestored')); },
  rewardText: 'The verse is back on the Tankard\'s wall, with the names of the people who remembered it.',
};

// ───────────── mbx_s04: A Window for the Rain ─────────────
const S04: Quest = {
  id: 'mbx_s04', name: 'A Window for the Rain', kind: 'side',
  blurb: 'Sera\'s new awning keeps her doorway dry and tips the rain straight onto the corner where Dorran sharpens knives on market mornings.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'sera', label: 'New awning? It looks good.', cond: duty('sera'),
    reply: '"It does, doesn\'t it? Dorran says it looks like a waterfall from where he sits." She winces. "He\'s right. I just haven\'t had a dry day to see where it goes. I don\'t want to fall out over a gutter."' },
  stages: [
    stage('mbx_s04', 0, { text: 'Pour a pail from Sera\'s rain barrel over the awning and watch where it runs (her store door, the east side)', where: 'mbx_awning' }),
    stage('mbx_s04', 1, { text: 'Measure the two gutter routes from Dorran\'s corner beside the door, and ask Dorran what he could make (the forge, 07:00–18:00)',
      where: s => !has('gutterRoutes')(s) ? 'mbx_grindcorner' : 'npc:dorran',
      talks: [{ npc: 'dorran', label: 'Could you make brackets for a gutter at Sera\'s?', cond: both(duty('dorran'), not(s => C.heard(s, 'dorranBrackets'))),
        reply: '"Brackets, yes. One long gutter and I\'ll want it cleaned by somebody who isn\'t me. Two little diverters and I\'ll clean mine and she\'ll clean hers." He shrugs. "Either way I\'d like to stop sharpening in a puddle."',
        then: s => C.hear(s, 'dorranBrackets') }] }),
    stage('mbx_s04', 2, { text: `Agree the fix with Sera (${SERA})`, where: 'npc:sera',
      talks: [
        { npc: 'sera', label: 'What would a shared gutter mean?', preview: true, cond: duty('sera'),
          reply: '"One gutter along the eaves into my barrel. We take turns clearing it: me in spring and summer, him in autumn and winter." She grins. "He gets the leaves."' + NOTHING_YET },
        { npc: 'sera', label: 'And two diverters?', preview: true, cond: duty('sera'),
          reply: '"A lip at each end, his side into the drain, mine into the barrel. Each of us clears our own. Less to argue about, more to forget."' + NOTHING_YET },
        later('sera', 'Let me talk to him again first.', '"Do. Tell him I said the waterfall was his fault for sitting there."', duty('sera')),
        { npc: 'sera', label: final('A shared gutter, cleaning taken in turns.'), commit: true, cond: both(duty('sera'), s => C.heard(s, 'dorranBrackets')),
          reply: '"Shared, then." She writes the turns on the back of a sack label. "Both doors dry. And his corner."', then: s => { C.commit(s, 'mbx_s04', 1); } },
        { npc: 'sera', label: final('Two diverters, each cleaned by its own side.'), commit: true, cond: both(duty('sera'), s => C.heard(s, 'dorranBrackets')),
          reply: '"Two little lips. Simple." She nods. "Door dry, corner dry, nobody owes anybody a ladder."', then: s => { C.commit(s, 'mbx_s04', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_s04', s => C.learn(s, 'rainSorted')); },
  rewardText: 'Sera\'s doorway is dry, and so is Dorran\'s corner. The step stays clear for anyone coming in.',
};

// ───────────── mbx_s05: The Parcel That Could Wait ─────────────
/** Maren needs the damper before evening prayers (18:00) on the day she names. A missed day is simply moved on. */
const DUE_HOUR = 18;
const due = (s: GameState) => C.recall(s, 'damperDue') - 1;   // stored +1 so that day 0 is not "unset"
const lapsed = (s: GameState) => C.knows(s, 'damperFirst') && !C.knows(s, 'damperDelivered') && (G.day(s) > due(s) || (G.day(s) === due(s) && G.hour(s) >= DUE_HOUR));
const dueText = (s: GameState) => G.day(s) === due(s) ? `before ${DUE_HOUR}:00 today` : `before ${DUE_HOUR}:00 on day ${due(s) + 1}`;
const setDue = (s: GameState) => C.remember(s, 'damperDue', (G.hour(s) < DUE_HOUR - 2 ? G.day(s) : G.day(s) + 1) + 1);
const S05: Quest = {
  id: 'mbx_s05', name: 'The Parcel That Could Wait', kind: 'side',
  blurb: 'A courier notice calls the chapel\'s parcel urgent. It is a ceremonial copy. What Maren actually needs before night is a stove damper.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'maren', label: 'Is the chapel waiting on anything?', cond: duty('maren'),
    reply: '"A parcel, I\'m told, marked urgent, at the Counting House. And a new damper for the stove from Dorran, which nobody has marked anything." She glances at the stove. "I know which one I\'d run for. But I didn\'t write the notice."' },
  stages: [
    stage('mbx_s05', 0, { text: s => `Read the courier notice on the contract board; ask ${counterText(s)} what the parcel is, from its manifest (nobody opens it)`,
      where: s => !has('courierNotice')(s) ? 'mbx_notice' : `npc:${C.clerk(s)}`,
      talks: atCounter({ label: 'What\'s in the chapel\'s urgent parcel, by its manifest?', cond: s => !has('parcelManifest')(s),
        reply: '"Sealed, and staying sealed. The manifest says: one presentation copy of the Wardbreak roll of names, framed, for the chapel wall. A second copy; the first is already up." A shrug. "Urgent because the courier writes urgent on everything."',
        then: s => C.gain(s, 'parcelManifest', C.PROV.original) }) }),
    stage('mbx_s05', 1, { text: `Ask Maren which delivery really can't wait (${MAREN})`, where: 'npc:maren',
      talks: [{ npc: 'maren', label: 'The parcel is a second framed copy of the roll. Which do you need first?', cond: duty('maren'),
        reply: s => `"The damper, without a doubt. The stove smokes at night and the shelter sleeps beside it." She thinks. "${G.hour(s) < DUE_HOUR - 2 ? 'Before evening prayers today, at six, if it can be done.' : 'Tomorrow, before evening prayers at six. Tonight we\'ll keep the window open.'} The roll can come whenever it likes; it isn't going anywhere."`,
        then: s => { C.learn(s, 'damperFirst'); setDue(s); } }] }),
    stage('mbx_s05', 2, { text: s => `Decide with Maren how the damper gets to her (${MAREN}); Bram's chapel round passes Dorran's every morning`, where: 'npc:maren',
      talks: [
        { npc: 'bram', label: 'Would you carry Dorran\'s damper on your chapel round?', cond: both(duty('bram'), not(s => C.heard(s, 'bramCarries'))),
          reply: '"Past the forge, to the chapel, every morning at seven. Happy to. I\'ll want the parcel off my list in trade, though; I don\'t carry framed things on a bread cart."',
          then: s => C.hear(s, 'bramCarries') },
        { npc: 'maren', label: 'What if I carried the damper myself?', preview: true, cond: duty('maren'),
          reply: s => `"From the forge to here, ${dueText(s)}. The roll gets a day and a time later in the week, written on the notice."` + NOTHING_YET },
        { npc: 'maren', label: 'And if Bram took it on his round?', preview: true, cond: duty('maren'),
          reply: '"If he says yes. He\'d bring it tomorrow at seven; tonight we keep the window open. Your feet stay free."' + NOTHING_YET },
        later('maren', 'Let me see who can carry it.', '"Of course. The window opens either way."', duty('maren')),
        { npc: 'maren', label: final('You carry the damper; the framed roll is scheduled for later.'), commit: true, cond: duty('maren'),
          reply: s => `"Thank you. ${dueText(s)}, from Dorran." She writes a day for the roll on a scrap. "That one can wait. It's good at waiting."`,
          then: s => { C.commit(s, 'mbx_s05', 1); } },
        { npc: 'maren', label: final('Bram carries the damper on his round; the roll waits its turn.'), commit: true, cond: both(duty('maren'), s => C.heard(s, 'bramCarries')),
          reply: '"Tomorrow at seven, then." She seems relieved for Bram\'s sake as well as hers. "And nobody runs anywhere."',
          then: s => { C.commit(s, 'mbx_s05', 2); C.remember(s, 'damperDue', G.day(s) + 2); } },
      ] }, true),
    stage('mbx_s05', 3, { text: s => C.decision(s, 'mbx_s05') === 2 ? 'Bram brings the damper on his round, tomorrow at seven' : `Collect the damper from Dorran (the forge, 07:00–18:00) and bring it to Maren, ${dueText(s)}`,
      where: s => C.decision(s, 'mbx_s05') === 2 ? 'npc:maren' : !C.knows(s, 'carryingDamper') ? 'npc:dorran' : 'npc:maren',
      talks: [
        { npc: 'dorran', label: 'Is the chapel\'s damper ready?', cond: both(duty('dorran'), s => C.decision(s, 'mbx_s05') === 1 && !C.knows(s, 'carryingDamper')),
          reply: '"Ready since Tuesday. Nobody came." He hands over a small iron plate with a handle. "Light enough. It fits the flue or I\'m a baker."', then: s => C.learn(s, 'carryingDamper') },
        { npc: 'maren', label: 'Here\'s the damper from Dorran.', cond: both(duty('maren'), s => C.knows(s, 'carryingDamper') && !lapsed(s)),
          reply: 'Maren fits it to the flue and tries it, twice. The smoke goes up instead of out. "There. The shelter sleeps without coughing tonight."', then: s => C.learn(s, 'damperDelivered') },
        { npc: 'maren', label: 'I missed the time. Is it too late?', cond: both(duty('maren'), lapsed),
          reply: '"Too late for last night, not for tonight." She does not seem cross. "Tomorrow, before six. The window did its job."',
          then: s => C.remember(s, 'damperDue', (G.hour(s) < DUE_HOUR - 2 ? G.day(s) : G.day(s) + 1) + 1) },
      ] }),
    stage('mbx_s05', 4, { text: s => `Take the priority correction back to ${counterText(s)}`, where: s => `npc:${C.clerk(s)}`,
      talks: atCounter({ label: 'The chapel\'s parcel isn\'t urgent. The damper was. Can the notice say so?',
        reply: '"It can." The notice is rewritten in two columns: "Urgent (safety): stove damper, chapel. Delivered." and "Ceremonial: framed roll of names, chapel. Scheduled." "That\'s how it should always have read."',
        then: s => C.learn(s, 'priorityCorrected') }) }),
  ],
  reward: s => { C.pay(s, 'mbx_s05', s => C.learn(s, 'parcelSorted')); },
  rewardText: 'The stove draws, the shelter sleeps, and the board knows the difference between urgent and important-looking.',
};

// ───────────── mbx_s06: The Well's Second Bucket ─────────────
const S06: Quest = {
  id: 'mbx_s06', name: 'The Well\'s Second Bucket', kind: 'side',
  blurb: 'The well\'s repaired bucket is sound and heavy. Some people can lift it full; some cannot. The repair stays; a second way is added.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'dorran', label: 'That new well bucket of yours. How heavy is it full?', cond: duty('dorran'),
    reply: '"Heavy. Iron-banded oak; it\'ll outlive us." Dorran rubs his neck. "Petch hauls it up in three goes and sits down after. Yara carries hers half full and makes two trips. I made it well. I didn\'t make it for everybody."' },
  stages: [
    stage('mbx_s06', 0, { text: 'Look at the well\'s lift and where a hook could hang within easy reach (the well, in the square)', where: 'mbx_wellhook' }),
    stage('mbx_s06', 1, { text: 'Ask Old Petch (his bench, 08:00–18:00) and Yara (her market table, 12:00–18:00, or her herb beds, 06:00–12:00) what makes the well hard to use',
      where: s => !C.heard(s, 'liftPetch') ? 'npc:petch' : 'npc:yara',
      talks: [
        { npc: 'petch', label: 'What makes the well hard for you?', cond: both(duty('petch'), not(s => C.heard(s, 'liftPetch'))),
          reply: '"The pull at the end, when the full bucket comes over the lip and you have to hold it out and swing it in. My back says no. My pride says yes. My back wins."', then: s => C.hear(s, 'liftPetch') },
        { npc: 'yara', label: 'What makes the well hard for you?', cond: both(K.dutyAny('yara'), not(s => C.heard(s, 'liftYara'))),
          reply: '"My wrist, since winter. The hook is too high to hang the bucket while I pour, so I hold the whole weight. Half full is fine. Full is not."', then: s => C.hear(s, 'liftYara') },
      ] }),
    stage('mbx_s06', 2, { text: 'Agree with Dorran what to add beside the big bucket (the forge, 07:00–18:00)', where: 'npc:dorran',
      talks: [
        { npc: 'dorran', label: 'What would a small bucket and a low hook mean?', preview: true, cond: duty('dorran'),
          reply: '"A second bucket, a third the size, on its own rope, and a hook at hip height to hang it while you pour. The big one stays as it is. Nothing to look after but the rope."' + NOTHING_YET },
        { npc: 'dorran', label: 'And a hand winch?', preview: true, cond: duty('dorran'),
          reply: '"A little crank on the frame so the full bucket comes up turning, not pulling, with a catch to hold it. Someone checks the catch every week. Me, if I\'m paid for it, which I would be."' + NOTHING_YET },
        later('dorran', 'Let me think on it.', '"Think. The water\'s not going anywhere."', duty('dorran')),
        { npc: 'dorran', label: final('A small bucket on its own rope, and a hook at hip height.'), commit: true, cond: duty('dorran'),
          reply: '"Small bucket, low hook. I\'ll have it on by tomorrow." He is already measuring rope with his arms.', then: s => { C.commit(s, 'mbx_s06', 1); } },
        { npc: 'dorran', label: final('A hand winch with a catch, and a weekly check.'), commit: true, cond: duty('dorran'),
          reply: '"A winch and a catch, checked Mondays." He writes it on his palm. "On by tomorrow."', then: s => { C.commit(s, 'mbx_s06', 2); } },
      ] }, true),
    stage('mbx_s06', 3, { text: 'Try the new way at the well, once it is on (from the next morning)', where: 'mbx_wellhook' }),
  ],
  reward: s => { C.pay(s, 'mbx_s06', s => C.learn(s, 'wellForMore')); },
  rewardText: 'The well serves more people the same water. The big bucket is still there for anyone who wants it.',
};

// ───────────── mbx_s07: The Coat on the Peg ─────────────
const VOLE = 'Vole: the South Gate, on the night watch, 17:30–10:00';
const S07: Quest = {
  id: 'mbx_s07', name: 'The Coat on the Peg', kind: 'side',
  blurb: 'A soaked work coat on the peg by the Tankard hearth has quietly become a claim on the warmest seat.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'tomlin', label: 'Whose coat is always on the hearth peg?', cond: duty('tomlin'),
    reply: '"Vole\'s. His watch coat, wet through every morning." Tomlin lowers his voice. "Nobody sits under a dripping coat, so that seat is his all day while he\'s asleep at the barracks. People are cold. He isn\'t wrong to dry it. I\'d like nobody to be wrong."' },
  stages: [
    stage('mbx_s07', 0, { text: `Ask Vole about the coat (${VOLE})`, where: 'npc:vole',
      talks: [{ npc: 'vole', label: 'Is that your coat on the Tankard\'s hearth peg?', cond: both(duty('vole'), not(s => C.heard(s, 'coatOwner'))),
        reply: '"It is. Only thing in this town that dries it by morning." Vole looks honestly surprised. "Is it in somebody\'s way? I\'d have moved it. Nobody said."', then: s => C.hear(s, 'coatOwner') }] }),
    stage('mbx_s07', 1, { text: 'Look at the hearth peg, the seat under it, and where else the fire\'s heat reaches (the Tankard)', where: 'mbx_coatpeg' }),
    stage('mbx_s07', 2, { text: `Agree an arrangement with Vole, whose coat it stays (${VOLE})`, where: 'npc:vole',
      talks: [
        { npc: 'vole', label: 'What if it had its own peg, by the kegs?', preview: true, cond: duty('vole'),
          reply: '"Where the chimney breast runs warm? Dries just as well, I\'d think, and drips on nobody." He nods.' + NOTHING_YET },
        { npc: 'vole', label: 'And if the seat took turns while it dried?', preview: true, cond: duty('vole'),
          reply: '"My coat on the peg until noon, then the seat\'s anybody\'s. A card to say so." He shrugs. "Fair."' + NOTHING_YET },
        later('vole', 'I\'ll ask Tomlin which suits the room.', '"Do. It\'s his room."', duty('vole')),
        { npc: 'vole', label: final('A peg of its own on the warm chimney breast, by the kegs.'), commit: true, cond: duty('vole'),
          reply: '"Done. I\'ll hang it there in the morning." He looks relieved. "Glad somebody said."', then: s => { C.commit(s, 'mbx_s07', 1); } },
        { npc: 'vole', label: final('The coat dries on the hearth peg until noon; then the seat is anyone\'s.'), commit: true, cond: duty('vole'),
          reply: '"Until noon. I\'ll take it down on my way to bed." He looks relieved. "Glad somebody said."', then: s => { C.commit(s, 'mbx_s07', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_s07', s => C.learn(s, 'hearthShared')); },
  rewardText: 'Vole\'s coat still dries, nobody\'s coat was touched, and the warm seat is a seat again.',
};

// ───────────── mbx_s08: A Place on the Noticeboard ─────────────
const S08: Quest = {
  id: 'mbx_s08', name: 'A Place on the Noticeboard', kind: 'side',
  blurb: 'The Watch\'s drill notice on the back of the contract board is accurate and nearly unreadable. Pip and Old Petch can each see why.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'petch', label: 'You\'re frowning at the back of the contract board.', cond: duty('petch'),
    reply: '"The drill notice. \'Upon the tertiary signal, proceed to the designated muster point.\'" He snorts. "Half this town doesn\'t know what a tertiary is. The other half doesn\'t know where the designated anything is. If the bell goes, they\'ll stand in the square and look at each other."' },
  stages: [
    stage('mbx_s08', 0, { text: s => `Ask ${counterText(s)} for leave to test the drill notice; read it (the back of the contract board)`,
      where: s => !C.heard(s, 'noticeLeave') ? `npc:${C.clerk(s)}` : 'mbx_drillnotice',
      talks: atCounter({ label: 'May I test the Watch\'s drill notice on people, and suggest a plainer one?', cond: s => !C.heard(s, 'noticeLeave'),
        reply: '"Please. The Watch wrote it, the Counting House posted it, and nobody has ever said it was readable." A pause. "Keep the official one up until the new one is agreed."',
        then: s => C.hear(s, 'noticeLeave') }) }),
    stage('mbx_s08', 1, { text: 'Match each instruction to a landmark people actually know: ask Old Petch (his bench, 08:00–18:00), and Pip if Pip is about in the square by day, or Sera at her store (07:00–19:00)',
      where: s => !C.heard(s, 'petchLandmark') ? 'npc:petch' : 'npc:pip',
      talks: [
        { npc: 'petch', label: 'Where is the "designated muster point", in words people use?', cond: both(duty('petch'), not(s => C.heard(s, 'petchLandmark'))),
          reply: '"It means the barracks yard. Nobody calls it a muster point; they call it the Watch yard, by the gate. Put that. And say three bells, not tertiary signal."', then: s => C.hear(s, 'petchLandmark') },
        { npc: 'pip', label: 'What do you make of the little mark at the bottom of the drill notice?', cond: both(duty('pip'), not(s => C.heard(s, 'pipSymbol'))),
          reply: '"The cross with the hat? Everyone thinks it means the chapel. It\'s the gate, isn\'t it? The Watch draws the gate like that. I asked a guard once." Pip looks pleased to be asked.', then: s => C.hear(s, 'pipSymbol') },
        { npc: 'sera', label: 'What do you make of the little mark at the bottom of the drill notice?', cond: both(duty('sera'), not(s => C.heard(s, 'pipSymbol') || C.heard(s, 'adultSymbol'))),
          reply: '"I always took it for the chapel." Sera squints. "Is it the gate? It might be the gate. That\'s worse than useless, isn\'t it."', then: s => C.hear(s, 'adultSymbol') },
      ] }),
    stage('mbx_s08', 2, { text: s => `Agree the readable version with ${counterText(s)}`, where: s => `npc:${C.clerk(s)}`,
      talks: [
        ...atCounter({ label: 'What would a route card look like?', preview: true,
          reply: '"Three lines and a little map: Three bells. Go to the Watch yard, by the South Gate. Bring water if you can carry it. The gate drawn as a gate. The long version underneath for anyone who wants it."' + NOTHING_YET }),
        ...atCounter({ label: 'And reading it out?', preview: true,
          reply: '"Read aloud at the well at noon on market days, and the plain text stays posted for anyone who misses it. An adult reads it; nobody\'s child is put on a box."' + NOTHING_YET }),
        ...atCounter({ label: final('Post a short route card with the gate drawn plainly, the long text beneath.'), commit: true,
          reply: '"Done, and the official text kept underneath, so nobody can say we lost it." The new card goes up beside the old.', then: s => { C.commit(s, 'mbx_s08', 1); } }),
        ...atCounter({ label: final('Read it aloud at the well, market-day noons, and post the plain text.'), commit: true,
          reply: '"Market-day noons, at the well, by whoever keeps this book." A plain copy goes up beside the old. "And it stays up."', then: s => { C.commit(s, 'mbx_s08', 2); } }),
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_s08', s => C.learn(s, 'noticeReadable')); },
  rewardText: 'If three bells ring, people will know where to go. The notice says who spotted what.',
};

export const VILLAGE_QUESTS: Quest[] = [S02, S03, S04, S05, S06, S07, S08];

// ───────────── world objects ─────────────
export type VillageProp = 'mbx_chair' | 'mbx_songsheet' | 'mbx_awning' | 'mbx_grindcorner' | 'mbx_wellhook' | 'mbx_coatpeg' | 'mbx_drillnotice';
export function villageProps(s: GameState): Record<VillageProp, boolean> {
  const o = C.open(s);
  return { mbx_chair: o && !(C.decision(s, 'mbx_s02') > 0), mbx_songsheet: o, mbx_awning: o, mbx_grindcorner: o, mbx_wellhook: o, mbx_coatpeg: o, mbx_drillnotice: o };
}
/** The well's new way is on from the morning after Dorran agrees it. */
export const wellOption = (s: GameState) => C.decision(s, 'mbx_s06') > 0 && G.day(s) > C.decidedDay(s, 'mbx_s06') ? C.decision(s, 'mbx_s06') : 0;
export function useVillageProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !villageProps(s)[id as VillageProp]) return null;
  if (id === 'mbx_chair') {
    if (!C.heard(s, 'caelLeave')) return 'A plain Tankard chair on Widow Cael\'s step. It is hers to lend or not; you would ask before turning it over.';
    C.gain(s, 'chairMark', C.PROV.mark);
    return 'You turn the chair over on the step. Under the seat, in old chalk, a child\'s careful capitals: "HEAD OF TABLE". The Tankard\'s brand is burned into the back rail.';
  }
  if (id === 'mbx_songsheet') {
    C.gain(s, 'songSheet', C.PROV.posted);
    const d = C.decision(s, 'mbx_s03');
    const base = 'The Tankard\'s Wardbreak song, copied out by a hand that ran short of paper. Where the third verse should be, the chorus line is written twice.';
    if (d === 1) return `${base} Under it, newer ink: ${VERSE_TOMLIN} ${VERSE_PETCH} "Verse as remembered by Tomlin and Old Petch."`;
    if (d === 2) return `${base} Beside it, two verses side by side. Tomlin's: ${VERSE_TOMLIN} Old Petch's: ${VERSE_PETCH} "The singer chooses."`;
    return base;
  }
  if (id === 'mbx_awning') {
    const d = C.decision(s, 'mbx_s04');
    if (d && C.shown(s, 's04')) return d === 1 ? 'A gutter runs the length of Sera\'s eaves into her rain barrel. A card on the barrel: "Clearing: Sera, spring and summer; Dorran, autumn and winter." The doorway and the step are dry.'
      : 'A small lip at each end of the awning: one turns its water into the drain, the other into the barrel. The doorway, the step and Dorran\'s corner are all dry.';
    C.learn(s, 'runoffSeen');
    return 'You tip a pail from Sera\'s rain barrel along the awning. The water races to the low end and pours off in a sheet, straight onto the corner beside the door where Dorran\'s grindstone stands. The doorway itself stays dry.';
  }
  if (id === 'mbx_grindcorner') {
    C.gain(s, 'gutterRoutes', C.PROV.mark);
    return 'From the grindstone\'s post to the eaves you pace out two routes. One: a single gutter along the whole awning into Sera\'s barrel, about four paces, two brackets. Two: a short lip at each end, his side into the street drain, hers into the barrel, a pace apiece. Both keep the step clear.';
  }
  if (id === 'mbx_wellhook') {
    const w = wellOption(s);
    if (w) {
      if (s.quests.mbx_s06?.state === 'active') C.learn(s, 'wellOptionTested');
      return w === 1 ? 'Beside the big bucket, a small one on its own rope, and an iron hook at hip height. You draw it up hand over hand, hang it on the hook and pour without holding the weight. The water is the same water; drinking still happens at the well.'
        : 'A small crank on the frame: the big bucket comes up turning, and a catch holds it at the lip while you swing it in. A tag on the catch: "Checked Monday. D." The water is the same water; drinking still happens at the well.';
    }
    if (C.decision(s, 'mbx_s06')) return 'Dorran has measured the frame. The new way goes on tomorrow morning.';
    C.gain(s, 'wellLift', C.PROV.mark);
    return 'The well\'s new bucket: iron-banded oak, a good four stone full. The only hook is at head height, so a full bucket has to be held out over the lip and swung in. The frame post has room for a second rope, and for a hook at hip height.';
  }
  if (id === 'mbx_coatpeg') {
    const d = C.decision(s, 'mbx_s07');
    if (d && C.shown(s, 's07')) return d === 1 ? 'Vole\'s watch coat hangs on a new peg on the warm chimney breast by the kegs, dripping on nobody. The hearth seat is free; someone\'s in it.'
      : 'A card on the hearth peg: "Watch coat dries here until noon. After that, the seat is anyone\'s." It is after noon, or the coat is gone; either way, someone\'s in the seat.';
    C.gain(s, 'dryingSpaces', C.PROV.mark);
    return 'A heavy watch coat on the hearth peg, dripping steadily onto the best seat in the room, which is empty. The chimney breast by the kegs is warm to the hand and has nothing on it. Nobody needs to touch the coat to see any of this.';
  }
  if (id === 'mbx_drillnotice') {
    C.gain(s, 'drillNotice', C.PROV.posted);
    const d = C.decision(s, 'mbx_s08');
    const old = 'The Watch\'s drill notice: "Upon the tertiary signal, all able persons shall proceed to the designated muster point and await instruction." At the bottom, a small mark like a cross wearing a hat.';
    if (d === 1) return `${old} Beside it, a new card: "THREE BELLS: go to the Watch yard, by the South Gate. Bring water if you can carry it." A little map with the gate drawn as a gate. In the corner: "The gate mark was spotted by ${C.heard(s, 'pipSymbol') ? 'Pip' : 'Sera'}; the yard by Old Petch."`;
    if (d === 2) return `${old} Beside it, plain words: "Three bells means: go to the Watch yard by the South Gate. Read aloud at the well at noon on market days." In the corner: "The gate mark was spotted by ${C.heard(s, 'pipSymbol') ? 'Pip' : 'Sera'}; the yard by Old Petch."`;
    return old;
  }
  return null;
}
/** Lines for the contract board's notice post (charter_quests' mbx_notice): the courier notice, then its correction. */
export function villageNoticeText(s: GameState): string | null {
  if (!s.quests.mbx_s05) return null;
  C.gain(s, 'courierNotice', C.PROV.posted);
  return C.knows(s, 'priorityCorrected')
    ? 'The courier notice, rewritten in two columns: "Urgent (safety): stove damper, chapel. Delivered." "Ceremonial: framed roll of names, chapel. Scheduled."'
    : 'A courier notice: "URGENT. Parcel for the chapel. Collect at the Counting House." Underlined twice.';
}

export function villageTick(s: GameState) {
  if (after(s, 'mbx_s02')) C.show(s, 's02', C.decision(s, 'mbx_s02') === 1
    ? 'Through Widow Cael\'s open door you can see the table laid along the long side, four places facing the window, and the Tankard chair by the window with a book on it.'
    : 'The Tankard has its chair back, with a note tied to the rail in Cael\'s hand. Through her door you can see the table laid along the long side, four places facing the window.');
  if (C.decision(s, 'mbx_s03') && G.day(s) > C.decidedDay(s, 'mbx_s03') && G.hour(s) >= 19) C.show(s, 's03', C.decision(s, 'mbx_s03') === 1
    ? `At the Tankard tonight Tomlin leads the Wardbreak song and gets the third verse right at last: ${VERSE_TOMLIN} ${VERSE_PETCH} Old Petch, at the back, joins in on his own lines and looks enormously pleased.`
    : `At the Tankard tonight Tomlin leads the Wardbreak song and, at the third verse, nods to Old Petch, who chooses his: ${VERSE_PETCH} Both names are on the sheet.`);
  if (after(s, 'mbx_s04')) C.show(s, 's04', C.decision(s, 'mbx_s04') === 1
    ? 'Dorran\'s brackets are up and a gutter runs along Sera\'s eaves. He is sharpening knives in a dry corner, and says so to everyone.'
    : 'Two little lips of tin are fixed at the ends of Sera\'s awning. Dorran sharpens in a dry corner; Sera\'s barrel fills.');
  // Bram's round: the morning after the decision at seven, if he is the carrier
  if (C.decision(s, 'mbx_s05') === 2 && !C.knows(s, 'damperDelivered') && G.day(s) > C.decidedDay(s, 'mbx_s05') && G.hour(s) >= 7) {
    C.learn(s, 'damperDelivered');
    if (C.note(s, 'bramDamper')) G.log(s, 'Bram\'s bread cart stopped at the forge and then the chapel: the damper is in, and the stove draws.', 'info');
  }
  if (wellOption(s) && G.hour(s) >= 8) C.show(s, 's06', wellOption(s) === 1
    ? 'At the well this morning Old Petch draws the small bucket, hangs it on the low hook and pours without sitting down after. Yara fills hers to the brim.'
    : 'At the well this morning the new crank turns, the catch clicks, and Old Petch swings a full bucket in without a word about his back.');
  if (after(s, 'mbx_s07')) C.show(s, 's07', C.decision(s, 'mbx_s07') === 1
    ? 'Tomlin has knocked a peg into the chimney breast by the kegs. Vole\'s coat steams there; the hearth seat has an old woman in it, and she nods to you.'
    : 'A card hangs on the Tankard\'s hearth peg. By early afternoon the coat is gone and the warm seat is taken, happily.');
  if (after(s, 'mbx_s08')) C.show(s, 's08', C.decision(s, 'mbx_s08') === 1
    ? 'People stop at the back of the contract board to read the new drill card. Somebody points at the little gate on the map and says, "Oh, that\'s the gate."'
    : 'The drill notice is read aloud at the well at noon, in plain words, and the plain copy stays up on the back of the board.');
  if (C.knows(s, 'priorityCorrected') && s.quests.mbx_s05?.state === 'done') C.show(s, 's05', 'Maren tells you the shelter slept through without coughing. The framed roll arrives on its scheduled day, and she hangs it next to the first one, so now there are two.');
}
