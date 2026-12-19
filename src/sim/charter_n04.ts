// The Charter of the Living, N04 (first batch): Tolan's last two corrections, mbx_t03 and mbx_t04. Original text.
// Tolan stays the existing clerk: careful, a little tired, not a master of anything. Each scene has an opening, a
// question the player can ask, a clear proposal, a way to put it off, a preview of the commitment, and an aftermath.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as B from './balance';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

/** What is true in these two quests (never saved; the player's knowledge of it is C.knows). */
export const FACTS_N04 = {
  petchSeated: 'Old Petch works his day from the bench in the square; the work sheet\'s pen is chained at standing height.',
  proxyIsNotConsent: 'A signature made for someone records the signer\'s view, not theirs.',
  petchDeclines: 'Petch does not want the awning repair this week: the awning comes down for six days and his dry seat with it.',
  shortcutHides: 'The fast reconciliation keeps only totals: the three explained corrections would read as plain numbers.',
} as const;

K.objectives([
  { id: 'mbx_t03_challenge', q: 'mbx_t03', st: 0, holds: s => C.knows(s, 'proxyIsNotConsent') },
  { id: 'mbx_t03_ask', q: 'mbx_t03', st: 1, holds: s => C.heard(s, 'petchPrefers') },
  { id: 'mbx_t03_prep', q: 'mbx_t03', st: 2, holds: s => C.heard(s, 'yaraWitness') || has('lapBoard')(s) },
  { id: 'mbx_t03_test', q: 'mbx_t03', st: 4, holds: s => C.knows(s, 'recordDistinguishes') },
  { id: 'mbx_t04_cases', q: 'mbx_t04', st: 0, holds: has('backlog') },
  { id: 'mbx_t04_result', q: 'mbx_t04', st: 2, holds: s => C.knows(s, 'backlogResult') },
]);

// ───────────── mbx_t03: A Signature Without a Hand ─────────────
const T03: Quest = {
  id: 'mbx_t03', name: 'A Signature Without a Hand', kind: 'side',
  blurb: 'The work sheet calls Old Petch\'s silence a refusal. Tolan would like to sign for him. That would be quicker.',
  available: s => C.open(s) && qDone(s, 'mbx_t02') && C.tolanHere(s),
  offer: { npc: 'tolan', label: 'You\'re holding the work sheet like it bit you.', cond: duty('tolan'),
    reply: '"Petch\'s line says refused. He never refused anything: the pen is chained at standing height and he works the day from his bench." Tolan uncaps his own pen. "He\'d want the awning mended. I could just sign for him and save everyone the walk."' },
  stages: [
    stage('mbx_t03', 0, { text: 'Tell Tolan what his signature would say (Counting House counter, 07:00–19:00)', where: 'npc:tolan',
      talks: [{ npc: 'tolan', label: 'If you sign, the sheet says Petch agreed. Did he?', cond: duty('tolan'),
        reply: 'Tolan stops with the pen above the paper. "No. It would say I agreed, wearing his name." He caps the pen. "Ask him, then. Ask him how he wants to answer, too. I was about to decide that for him as well."',
        then: s => C.learn(s, 'proxyIsNotConsent') }] }),
    stage('mbx_t03', 1, { text: 'Ask Old Petch how he would like to give his answer (his bench in the square, 08:00–18:00)', where: 'npc:petch',
      talks: [{ npc: 'petch', label: 'The work sheet wants your answer. How would you like to give it?', cond: duty('petch'),
        reply: '"Not by somebody signing my name, however kindly." Petch thinks. "Say it out loud in front of somebody honest. Yara, say. Or give me a board I can write on sitting here, and I\'ll write it myself."',
        then: s => C.hear(s, 'petchPrefers') }] }),
    stage('mbx_t03', 2, { text: 'Arrange one of the ways Petch named: a witness (Yara, her market table, 12:00–18:00) or a lap board (Tolan, 07:00–19:00)',
      where: s => C.heard(s, 'petchPrefers') ? 'npc:yara' : 'npc:tolan',
      talks: [
        { npc: 'yara', label: 'Would you witness Old Petch\'s answer to the work sheet?', cond: both(duty('yara'), not(s => C.heard(s, 'yaraWitness'))),
          reply: '"Gladly. I witness what he says, not what I think he should say." She looks across the square. "I\'m at my table until six."',
          then: s => C.hear(s, 'yaraWitness') },
        { npc: 'tolan', label: 'Do you have a board someone can write on sitting down?', cond: both(duty('tolan'), not(has('lapBoard'))),
          reply: '"We keep one for the clerks with bad backs." He hands over a lap board with a pen on a short cord. "It is the counter\'s. It comes back."',
          then: s => { C.gain(s, 'lapBoard', C.PROV.original); } },
      ] }),
    stage('mbx_t03', 3, { text: 'Take Petch\'s answer the way he chose (his bench, 08:00–18:00; with Yara there from 12:00)', where: 'npc:petch',
      talks: [
        { npc: 'petch', label: 'How would a witnessed answer go on the sheet?', preview: true, cond: both(duty('petch'), s => C.heard(s, 'yaraWitness')),
          reply: '"I say it, Yara hears it, and the sheet says: his own statement, witnessed. Nobody\'s hand but the clerk\'s, copying what I said."' + NOTHING_YET },
        { npc: 'petch', label: 'How would the lap board go on the sheet?', preview: true, cond: both(duty('petch'), has('lapBoard')),
          reply: '"I write it, you carry the board to the sheet, and the sheet says: in his own hand. Then the board goes back to Tolan."' + NOTHING_YET },
        later('petch', 'Not now. I\'ll come back when it suits you.', '"I\'m not going anywhere," Petch says, which is true from eight to six.', duty('petch')),
        { npc: 'petch', label: final('Give your answer to Yara, as your witness.'), commit: true, cond: both(duty('petch'), duty('yara'), s => C.heard(s, 'yaraWitness')),
          reply: 'Yara comes over from her table. Petch says it plainly: "No. Not this week. The awning comes down for six days and I lose the only dry seat in the square. After the frost, yes." Yara repeats it back to him word for word, and he nods.',
          then: s => { C.commit(s, 'mbx_t03', 1, s => { C.learn(s, 'petchDeclines'); G.log(s, 'On the work sheet, Petch\'s line is rewritten: declined for now, by his own statement, witnessed by Yara Fen.', 'good'); }); } },
        { npc: 'petch', label: final('Hand Petch the lap board to write his own answer.'), commit: true, cond: both(duty('petch'), has('lapBoard')),
          reply: 'Petch writes slowly and well: "Not this week. The awning comes down for six days and I lose the only dry seat in the square. After the frost, yes. Petch." He hands the board back. "There. My words."',
          then: s => { C.commit(s, 'mbx_t03', 2, s => { C.learn(s, 'petchDeclines'); G.log(s, 'On the work sheet, Petch\'s line is rewritten: declined for now, in his own hand.', 'good'); }); } },
      ] }, true),
    stage('mbx_t03', 4, { text: 'Read the work sheet on the board\'s west post: does it tell Petch\'s own answer from a proxy?', where: 'mbx_worksheet' }),
  ],
  reward: s => { C.pay(s, 'mbx_t03', s => { C.learn(s, 'accessibleFiling'); C.gain(s, 'supportStatement', C.PROV.statement); }); },
  rewardText: 'Petch\'s statement goes in your folder for the hearing, and the work sheet now takes more than one kind of answer.',
};

// ───────────── mbx_t04: What the Ledger Owes ─────────────
const T04: Quest = {
  id: 'mbx_t04', name: 'What the Ledger Owes', kind: 'side',
  blurb: 'A faster way to reconcile the books drops every explanatory note. Tolan could finish by noon, and three cases would vanish into the totals.',
  available: s => C.open(s) && qDone(s, 'mbx_t03') && C.tolanHere(s),
  offer: { npc: 'tolan', label: 'You look like a man with too many folders.', cond: duty('tolan'),
    reply: '"Brannic sent down a faster reconciliation: tick the totals, drop the notes. I\'d be done by noon." He taps three folders. "And these three would read as plain numbers. The winch, Sera\'s credit, Petch. Every one of them needed its note."' },
  stages: [
    stage('mbx_t04', 0, { text: 'Read the three cases on the backlog board outside the Counting House', where: 'mbx_backlog' }),
    stage('mbx_t04', 1, { text: 'Choose a routine Tolan can keep up with him (Counting House counter, 07:00–19:00)', where: 'npc:tolan',
      talks: [
        { npc: 'tolan', label: 'What would shorter public summaries look like?', preview: true, cond: duty('tolan'),
          reply: '"One line on the board for each case, and the detail in the drawer for anyone with a reason to ask. Ten cases a day. Nobody has to read a page to see what happened."' + NOTHING_YET },
        { npc: 'tolan', label: 'And fewer cases a day, each done in full?', preview: true, cond: duty('tolan'),
          reply: '"Four a day instead of ten, each with its notes. The rest stay up on the board, waiting where everyone can see them wait."' + NOTHING_YET },
        later('tolan', 'Let me think about it.', '"Take your time. The folders will not." He almost smiles.', duty('tolan')),
        { npc: 'tolan', label: final('Shorter public summaries, the detail kept on request.'), commit: true, cond: duty('tolan'),
          reply: '"Then I say so on the board: this desk does ten a day, in one line each, and the long answer for anyone who asks." He writes the card himself.',
          then: s => { C.commit(s, 'mbx_t04', 1); } },
        { npc: 'tolan', label: final('Fewer cases a day, each in full.'), commit: true, cond: duty('tolan'),
          reply: '"Then I say so on the board: this desk does four a day, in full, and the waiting list is public." He writes the card himself.',
          then: s => { C.commit(s, 'mbx_t04', 2); } },
      ] }, true),
    stage('mbx_t04', 2, { text: 'After a day of the new routine, read the backlog board again (from tomorrow; readable whether or not Tolan is in)', where: 'mbx_backlog' }),
  ],
  reward: s => { C.pay(s, 'mbx_t04', s => { C.fee(s, B.MBX_FEE_T04); C.learn(s, 'tolanAlly'); }); },
  rewardText: `Tolan pays you ${B.MBX_FEE_T04} crowns for the three cases: the Counting House rate for one correct ledger entry, three times.`,
};

export const N04_QUESTS: Quest[] = [T03, T04];

// ───────────── world objects ─────────────
export type N04Prop = 'mbx_worksheet' | 'mbx_backlog';
export function n04Props(s: GameState): Record<N04Prop, boolean> {
  const open = C.open(s);
  return { mbx_worksheet: open, mbx_backlog: open };
}
const petchLine = (s: GameState) => {
  const d = C.decision(s, 'mbx_t03');
  return d === 1 ? 'Bench awning repair, Old Petch: DECLINED for now, by his own spoken statement, witnessed by Yara Fen. "After the frost, yes." Signed for by another: no.'
    : d === 2 ? 'Bench awning repair, Old Petch: DECLINED for now, in his own hand (lap board). "After the frost, yes." Signed for by another: no.'
      : 'Bench awning repair, Old Petch: REFUSED (no signature).';
};
export function useN04Prop(s: GameState, id: string): string | null {
  if (!C.open(s)) return null;
  if (id === 'mbx_worksheet') {
    if (C.decision(s, 'mbx_t03')) C.learn(s, 'recordDistinguishes');
    const head = C.decision(s, 'mbx_t03') && C.shown(s, 't03') ? 'A new line heads the sheet: "Answer by signature, by a statement before a witness, or with the lap board kept at the Counting House counter." ' : '';
    return `${head}The maintenance work sheet, pinned to the board's west post. Well winch: rehung. Counting House gutter: pending. ${petchLine(s)}`;
  }
  if (id === 'mbx_backlog') {
    C.gain(s, 'backlog', C.PROV.posted);
    const d = C.decision(s, 'mbx_t04');
    if (d && G.day(s) > C.decidedDay(s, 'mbx_t04')) {
      C.learn(s, 'backlogResult');
      return d === 1
        ? 'The backlog board, in Tolan\'s hand: "Yesterday: ten cases cleared, one line each. The long answers are at the counter for anyone who asks. This desk does ten a day." The three old cases each have their line, and a mark: detail on request.'
        : 'The backlog board, in Tolan\'s hand: "Yesterday: four cases cleared in full. Waiting: six, listed by date. This desk does four a day." The winch, the credit and Petch\'s answer are among the four, each with its note.';
    }
    if (d) return 'The backlog board has a fresh card in Tolan\'s hand: the routine starts tomorrow. Today\'s list is still the old one.';
    return 'A backlog board outside the Counting House. Three cases are pinned with long notes: the well winch\'s missing name, Sera\'s double credit, Old Petch\'s answer. A slip from Brannic proposes "totals only" from next week.';
  }
  return null;
}

/** Later consequences and the Tolan-left rule for these two (called from charterTick). */
export function n04Tick(s: GameState) {
  const after = (q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
  if (after('mbx_t03')) C.show(s, 't03', 'At the counter Tolan holds out his hand for your papers, then stops. "Shall I file those for you, or would you rather do it yourself?" He waits for the answer.');
  if (after('mbx_t04') && qDone(s, 'mbx_t04')) C.show(s, 't04', C.decision(s, 'mbx_t04') === 1
    ? 'A card on Tolan\'s counter: "Short answers today. Ask for the long ones." Somebody already has.'
    : 'A card on Tolan\'s counter: "Four cases a day, in full. Yours is on the board." The waiting list outside is shorter than yesterday.');
}
