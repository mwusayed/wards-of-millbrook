// The Charter of the Living, N07 (Coast): the Gullhaven warning, mbx_co01–mbx_co04. Original text; the signals are fictional.
// Cast bound to verified Saltway Coast residents (npcs_south.ts):
//   fisher role (the boats' voice)   Morwenna Kitto, who runs the fish auction and knows every boat that goes out
//   beacon keeper role               Amos Trewin, lighthouse keeper, who also mends lamps for the chandler, paid
//   departure board                  Bree Calloway, harbourmaster
//   inland traveler role             Old Treloar, salt carter on the Saltway
//   consenting backup, materials     Pasco Hendy, chandler
//   the learner in the drill         Lowdy Pengelly, mussel-picker
// Every sound has a sign: the bell post carries a board that turns to show which kind of ring it is, and every cue
// is written in the log. No real storm, no weather wait, no boats lost off-screen; nothing here has a timer that can
// cost anyone anything.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

K.objectives([
  { id: 'mbx_co01_bell', q: 'mbx_co01', st: 0, holds: has('bellChart') },
  { id: 'mbx_co01_board', q: 'mbx_co01', st: 0, holds: has('departures') },
  { id: 'mbx_co01_morwenna', q: 'mbx_co01', st: 1, holds: s => C.heard(s, 'bellIgnored') },
  { id: 'mbx_co01_trewin', q: 'mbx_co01', st: 1, holds: s => C.heard(s, 'bellMeaning') },
  { id: 'mbx_co02_hours', q: 'mbx_co02', st: 0, holds: s => C.heard(s, 'keeperHours') },
  { id: 'mbx_co02_locker', q: 'mbx_co02', st: 0, holds: has('backupSignal') },
  { id: 'mbx_co02_handover', q: 'mbx_co02', st: 2, holds: s => C.knows(s, 'handoverRun') },
  { id: 'mbx_co03_sea', q: 'mbx_co03', st: 0, holds: s => C.knows(s, 'seaView') },
  { id: 'mbx_co03_inland', q: 'mbx_co03', st: 0, holds: s => C.knows(s, 'inlandView') },
  { id: 'mbx_co03_layouts', q: 'mbx_co03', st: 1, holds: s => C.heard(s, 'layouts') },
  { id: 'mbx_co03_materials', q: 'mbx_co03', st: 3, holds: s => C.knows(s, 'markerMaterials') },
  { id: 'mbx_co04_announced', q: 'mbx_co04', st: 0, holds: s => C.knows(s, 'drillAnnounced') },
  { id: 'mbx_co04_harbour', q: 'mbx_co04', st: 1, holds: s => C.knows(s, 'drillHarbour') },
  { id: 'mbx_co04_inland', q: 'mbx_co04', st: 1, holds: s => C.knows(s, 'drillInland') },
  { id: 'mbx_co04_lowdy', q: 'mbx_co04', st: 1, holds: s => C.heard(s, 'lowdyUnderstood') },
]);

const BREE = 'Bree Calloway: the harbour, or her office by the quay, 06:00–20:00';
const TREWIN = 'Amos Trewin: the lighthouse on the headland, 06:00–22:00';
const MORWENNA = 'Morwenna Kitto: the fish auction, 06:00–18:00';
const PASCO = 'Pasco Hendy: his chandlery, 07:00–19:00';
const after = (s: GameState, q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
const dark = (s: GameState) => G.hour(s) >= 20 || G.hour(s) < 6;
/** What the bell post's board shows (the non-audio form of every ring), by the CO01 decision. */
export function bellSigns(s: GameState): string {
  const d = C.decision(s, 'mbx_co01');
  if (d === 1) return 'The board on the bell post: "Bell rung by hand for real warnings only. Board turned to WARNING (a black cross on white) when it is." Below it, smaller: "Tests: first market day, noon, board turned to TEST (a ring)."';
  if (d === 2) return 'The board on the bell post: "One stroke on the hour: scheduled. Three strokes and the board turned to WARNING (a black cross on white): confirmed. Board turned to TEST (a ring): a test." The hours are painted down the side.';
  return 'The board on the bell post shows nothing but a painted bell.';
}

// ───────────── mbx_co01: A Warning on a Clear Day ─────────────
const CO01: Quest = {
  id: 'mbx_co01', name: 'A Warning on a Clear Day', kind: 'side',
  blurb: 'Gullhaven\'s warning bell rings under clear skies, so the boats have stopped listening to it.',
  available: s => C.open(s) && qDone(s, 'mbx_m04'),
  offer: { npc: 'morwenna', label: 'Doesn\'t anybody mind the harbour bell?', cond: duty('morwenna'),
    reply: '"Mind it? We set our tea by it." Morwenna laughs, then doesn\'t. "It rings at fixed times, fair or foul. Nobody looks up any more. One day it\'ll ring because it means it and we\'ll all go on gutting fish."' },
  stages: [
    stage('mbx_co01', 0, { text: 'Read the rope chart on the harbour bell post, and Bree\'s departure board on her office wall (the quay, west end)',
      where: s => !has('bellChart')(s) ? 'mbx_co_bell' : 'mbx_co_board' }),
    stage('mbx_co01', 1, { text: `Ask what the bell means to the boats (${MORWENNA}) and to the keeper (${TREWIN})`,
      where: s => !C.heard(s, 'bellIgnored') ? 'npc:morwenna' : 'npc:trewin',
      talks: [
        { npc: 'morwenna', label: 'What does the bell mean to the boats now?', cond: both(duty('morwenna'), not(s => C.heard(s, 'bellIgnored'))),
          reply: '"Nothing. It means it\'s four o\'clock." She shrugs. "When it rang for the pilchard boats it meant go now. The pilchard boats went with my grandmother."', then: s => C.hear(s, 'bellIgnored') },
        { npc: 'trewin', label: 'What is the harbour bell supposed to warn of?', cond: both(duty('trewin'), not(s => C.heard(s, 'bellMeaning'))),
          reply: '"Weather turning, a boat overdue, a light seen where no light should be." Trewin knocks out his pipe. "That\'s what it\'s for. What it does is read an old register and ring for boats that don\'t exist. The bell\'s fine. The list is dead."', then: s => C.hear(s, 'bellMeaning') },
      ] }),
    stage('mbx_co01', 2, { text: `Settle the bell with Bree (${BREE})`, where: 'npc:bree',
      talks: [
        { npc: 'bree', label: 'Should the bell just be silenced?', preview: true, cond: duty('bree'),
          reply: '"No. A harbour that can\'t ring is a harbour that can\'t warn. The bell isn\'t the fault."' },
        { npc: 'bree', label: 'What would warning by hand look like?', preview: true, cond: duty('bree'),
          reply: '"The schedule stops. The bell is rung by hand for real warnings only, and the board on the post turns to a black cross so anyone who can\'t hear it can see it. A test once a month, board turned to a ring."' + NOTHING_YET },
        { npc: 'bree', label: 'And keeping it automatic, with a second signal?', preview: true, cond: duty('bree'),
          reply: '"One stroke on the hour stays, for those who like their tea. A real warning is three strokes and the black cross on the board. Painted up, read out at the auction."' + NOTHING_YET },
        later('bree', 'Let me think.', '"Think. It\'ll ring at four either way."', duty('bree')),
        { npc: 'bree', label: final('Stop the schedule; ring by hand for real warnings, with the board turned to show it.'), commit: true, cond: duty('bree'),
          reply: '"Done." She unhooks the register from the bell rope. "It rings when it means it."', then: s => { C.commit(s, 'mbx_co01', 1); } },
        { npc: 'bree', label: final('Keep the hourly stroke; a real warning is three strokes and the board turned.'), commit: true, cond: duty('bree'),
          reply: '"Three strokes and the cross." She chalks it on her board. "I\'ll read it out at the auction till they\'re sick of it."', then: s => { C.commit(s, 'mbx_co01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_co01', s => C.learn(s, 'bellMeans')); },
  rewardText: 'The bell means something again, and you can see what it means even if you can\'t hear it.',
};

// ───────────── mbx_co02: The Keeper's Other Shift ─────────────
const CO02: Quest = {
  id: 'mbx_co02', name: 'The Keeper\'s Other Shift', kind: 'side',
  blurb: 'The register says the lighthouse is always watched because it has a keeper. The keeper is also paid to mend lamps all afternoon.',
  available: s => C.open(s) && qDone(s, 'mbx_co01'),
  offer: { npc: 'trewin', label: 'Who watches the light while you\'re mending lamps?', cond: duty('trewin'),
    reply: '"The register says I do." Trewin puts down a lamp with its glass out. "Pasco pays me for the afternoons; the harbour pays me for the light. Both are true. I can\'t be in two places. Nobody wanted to hear it."' },
  stages: [
    stage('mbx_co02', 0, { text: `Ask Bree when boats actually go out and come in (${BREE}); look at the backup signal locker on the lighthouse cottage's east wall`,
      where: s => !C.heard(s, 'keeperHours') ? 'npc:bree' : 'mbx_co_locker',
      talks: [{ npc: 'bree', label: 'When do the boats really go out and come in?', cond: both(duty('bree'), not(s => C.heard(s, 'keeperHours'))),
        reply: '"Out between five and seven, in between four and seven in the evening. Middle of the day, nothing moves." She looks at Trewin\'s hours chalked beside her own. "So the light matters at dawn and dusk. Not at two in the afternoon."',
        then: s => C.hear(s, 'keeperHours') }] }),
    stage('mbx_co02', 1, { text: `Agree a watch arrangement and its backup (${TREWIN}; ${PASCO})`, where: 'npc:trewin',
      talks: [
        { npc: 'pasco', label: 'Would you be the light\'s backup, paid, when Trewin can\'t be?', cond: both(duty('pasco'), not(s => C.heard(s, 'pascoBackup'))),
          reply: '"Me? On the headland?" Pasco considers. "Evenings, yes, if somebody shows me the locker and pays me for it. Not mornings; I open the shop. And I want it written that I said yes, not that somebody said I would."', then: s => C.hear(s, 'pascoBackup') },
        { npc: 'trewin', label: 'What would a rotating watch for departures cost?', preview: true, cond: duty('trewin'),
          reply: '"Dawn and dusk only, a shilling a watch, me and whoever\'s on the list. Afternoons I mend lamps and nobody pretends otherwise."' + NOTHING_YET },
        { npc: 'trewin', label: 'And a contracted keeper with a backup?', preview: true, cond: duty('trewin'),
          reply: '"Me as keeper, paid properly for dawn and dusk, and a backup who\'s said yes for the evenings I can\'t. Steadier. Dearer."' + NOTHING_YET },
        later('trewin', 'Let me talk to people first.', '"Talk. The sea\'s in no hurry today."', duty('trewin')),
        { npc: 'trewin', label: final('A paid rotating watch at dawn and dusk; afternoons are his own work.'), commit: true, cond: duty('trewin'),
          reply: '"Dawn and dusk, paid, a list on Bree\'s board." He looks lighter already. "And the register crossed out where it says always."', then: s => { C.commit(s, 'mbx_co02', 1); } },
        { npc: 'trewin', label: final('Trewin contracted as keeper; Pasco, who agreed, as evening backup.'), commit: true, cond: both(duty('trewin'), s => C.heard(s, 'pascoBackup')),
          reply: '"Contracted, with Pasco for the evenings he said yes to." He writes Pasco\'s own words in the register. "Nobody volunteered by rumour."', then: s => { C.commit(s, 'mbx_co02', 2); } },
      ] }, true),
    stage('mbx_co02', 2, { text: s => `Run the handover rehearsal at the locker, at 17:00 ${C.recall(s, 'handoverDay') ? `on day ${C.recall(s, 'handoverDay')}` : 'the next day'} (if missed, it simply moves to the next day)`, where: 'mbx_co_locker' }),
  ],
  reward: s => { C.pay(s, 'mbx_co02', s => C.learn(s, 'keeperRests')); },
  rewardText: 'The light is watched when it matters, by people who agreed to it, and the keeper gets his afternoons.',
};

// ───────────── mbx_co03: The Light Facing Inland ─────────────
export const OIL_FOR_MARKER = 1;   // finite: one flask of lamp oil, from the pack or earned with Pasco
const CO03: Quest = {
  id: 'mbx_co03', name: 'The Light Facing Inland', kind: 'side',
  blurb: 'The lighthouse\'s new shutter throws the light out to sea, and Old Treloar coming down the Saltway at night has lost his only marker.',
  available: s => C.open(s) && qDone(s, 'mbx_co01'),
  offer: { npc: 'treloar', label: 'You look like a man who lost something on the road.', cond: duty('treloar'),
    reply: '"A light." Treloar pats his mule\'s neck. "Coming down the Saltway after dark, I steered by the lighthouse glow over the rise. Since they fitted the new shutter it all goes out to sea. Good for boats. I nearly put the cart in the ditch Tuesday."' },
  stages: [
    stage('mbx_co03', 0, { text: 'After dark (20:00 on), look at the light from the end of the quay and from the Saltway where it comes over the rise into Gullhaven',
      where: s => !C.knows(s, 'seaView') ? 'mbx_co_sea' : 'mbx_co_inland' }),
    stage('mbx_co03', 1, { text: `Ask Trewin what could be done (${TREWIN})`, where: 'npc:trewin',
      talks: [{ npc: 'trewin', label: 'Could the light serve the Saltway too?', cond: both(duty('trewin'), not(s => C.heard(s, 'layouts'))),
        reply: '"Two ways." He sketches. "A small marker lamp on a post where the Saltway meets the street: a hooded lamp with a slatted cross, so it reads as a shape, not a colour. Someone must fill and trim it. Or I turn the shutter inland for a count of two long flashes every hour after dark, and we publish the times." He taps the paper. "Either costs oil."',
        then: s => C.hear(s, 'layouts') }] }),
    stage('mbx_co03', 2, { text: `Choose the layout with Bree (${BREE})`, where: 'npc:bree',
      talks: [
        { npc: 'bree', label: 'What would a marker lamp take?', preview: true, cond: duty('bree'),
          reply: '"A post, a hooded lamp, a flask of oil to start, and Pasco to fill it weekly, paid from the harbour dues. A shape you can see from the rise all night."' + NOTHING_YET },
        { npc: 'bree', label: 'And timed flashes inland?', preview: true, cond: duty('bree'),
          reply: '"Two long flashes inland on the hour after dark, times posted at the shrine on the Saltway. No new post; a flask of oil for the shutter\'s lamp. Between the hours, nothing inland."' + NOTHING_YET },
        later('bree', 'Not yet.', '"The Saltway\'s been dark a month. One more night, then."', duty('bree')),
        { npc: 'bree', label: final('A small inland marker lamp, kept by Pasco.'), commit: true, cond: both(duty('bree'), s => C.heard(s, 'layouts')),
          reply: '"A marker lamp, Pasco to keep." She writes the dues for it. "Now somebody find the oil."', then: s => { C.commit(s, 'mbx_co03', 1); } },
        { npc: 'bree', label: final('Timed inland flashes on the hour after dark, times posted on the Saltway.'), commit: true, cond: both(duty('bree'), s => C.heard(s, 'layouts')),
          reply: '"Two long on the hour." She writes the times out for the shrine. "Now somebody find the oil."', then: s => { C.commit(s, 'mbx_co03', 2); } },
      ] }, true),
    stage('mbx_co03', 3, { text: `Bring Trewin one flask of lamp oil, or earn it with an hour's work at Pasco's (${PASCO})`, where: s => s.inventory.oil > 0 ? 'npc:trewin' : 'npc:pasco',
      talks: [
        { npc: 'trewin', label: 'Here\'s a flask of lamp oil for the light.', cond: both(duty('trewin'), s => s.inventory.oil >= OIL_FOR_MARKER && !C.knows(s, 'markerMaterials')),
          reply: '"That\'ll start it." He takes the flask. "The rest comes from the dues, as agreed."', then: s => { s.inventory.oil -= OIL_FOR_MARKER; C.learn(s, 'markerMaterials'); } },
        { npc: 'pasco', label: 'I\'ll work an hour for a flask of oil for the light.', cond: both(duty('pasco'), s => !C.knows(s, 'markerMaterials') && G.hour(s) < 18),
          reply: 'An hour shifting rope coils and lamp glass in the back of the chandlery. Pasco sends the flask up to the lighthouse himself. "Paid for. Fair."', then: s => { s.minutes += 60; C.learn(s, 'markerMaterials'); } },
      ] }),
  ],
  reward: s => { C.pay(s, 'mbx_co03', s => C.learn(s, 'inlandMarked')); },
  rewardText: 'The Saltway has its marker back, as a shape anyone can read in the dark.',
};

// ───────────── mbx_co04: When the Bell Is Answered ─────────────
const CO04: Quest = {
  id: 'mbx_co04', name: 'When the Bell Is Answered', kind: 'side',
  blurb: 'A labelled drill tests the whole arrangement: whether people on the quay, on the flats and on the Saltway all know what to do.',
  available: s => C.open(s) && qDone(s, 'mbx_co02') && qDone(s, 'mbx_co03'),
  offer: { npc: 'bree', label: 'Has anyone ever tested the whole warning?', cond: duty('bree'),
    reply: '"Not the whole of it. Not with people who aren\'t sailors." Bree looks along the quay. "A drill, clearly called a drill, the board turned to the ring first. Then we see who knows where to go."' },
  stages: [
    stage('mbx_co04', 0, { text: `Have Bree announce a clearly labelled drill (${BREE})`, where: 'npc:bree',
      talks: [{ npc: 'bree', label: 'Call the drill: board to TEST first, then the bell.', cond: both(duty('bree'), not(s => C.knows(s, 'drillAnnounced'))),
        reply: '"Drill, drill, drill." Bree turns the board on the bell post to the ring first, then rings. Up and down the quay heads turn to the post before anyone moves. She reads it out at the auction steps too: "This is a drill. Nothing is wrong."',
        then: s => C.learn(s, 'drillAnnounced') }] }),
    stage('mbx_co04', 1, { text: 'Check the harbour response beside the bell post and the inland response on the Saltway rise; find out who misunderstood (Lowdy, on the quay, 10:00–18:00)',
      where: s => !C.knows(s, 'drillHarbour') ? 'mbx_co_bell' : !C.knows(s, 'drillInland') ? 'mbx_co_inland' : 'npc:lowdy',
      talks: [{ npc: 'lowdy', label: 'You ran off the flats when the bell went. Are you all right?', cond: both(duty('lowdy'), s => C.knows(s, 'drillAnnounced') && !C.heard(s, 'lowdyUnderstood')),
        reply: '"I didn\'t see the board. I heard bells and ran." Lowdy is red to the ears. You show her the post: the ring for a test, the cross for real. "Oh. So I look first." She laughs. "I ran the right way, though." Nobody writes her name down.',
        then: s => C.hear(s, 'lowdyUnderstood') }] }),
    stage('mbx_co04', 2, { text: `Decide how drills continue, and post the next inspection, with Bree (${BREE})`, where: 'npc:bree',
      talks: [
        { npc: 'bree', label: 'What does a regular public drill cost?', preview: true, cond: duty('bree'),
          reply: '"First market day each month at noon, an hour of the quay stopped and the auction late. Everyone practises; everyone grumbles."' + NOTHING_YET },
        { npc: 'bree', label: 'And small drills by appointment?', preview: true, cond: duty('bree'),
          reply: '"New pickers, new crews, visitors: a quarter hour with me at the post, by appointment. Cheaper. The old hands never practise."' + NOTHING_YET },
        later('bree', 'Let me think.', '"Think. The bell will keep."', duty('bree')),
        { npc: 'bree', label: final('A regular public drill, first market day, noon; next inspection posted.'), commit: true, cond: duty('bree'),
          reply: '"Monthly." She paints the next inspection under the board: Trewin, the spring tide. "And we never ring a drill without the ring on the board first."', then: s => { C.commit(s, 'mbx_co04', 1); } },
        { npc: 'bree', label: final('Small drills by appointment for newcomers; next inspection posted.'), commit: true, cond: duty('bree'),
          reply: '"By appointment, then." She paints the next inspection under the board: Trewin, the spring tide. "And Lowdy\'s first."', then: s => { C.commit(s, 'mbx_co04', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_co04', s => C.learn(s, 'coastDossier')); },
  rewardText: 'The Coast\'s warning dossier is complete: a bell that means something, a keeper who can rest, an inland marker, and a drill people understood.',
};

export const COAST_QUESTS: Quest[] = [CO01, CO02, CO03, CO04];

export function coastDossier(s: GameState): string | null {
  if (!C.knows(s, 'coastDossier')) return null;
  const bell = C.decision(s, 'mbx_co01') === 1 ? 'rung by hand for real warnings only' : 'an hourly stroke, with three strokes for a confirmed warning';
  const watch = C.decision(s, 'mbx_co02') === 1 ? 'a paid rotating dawn-and-dusk watch' : 'a contracted keeper with Pasco Hendy, who agreed, as evening backup';
  const inland = C.decision(s, 'mbx_co03') === 1 ? 'an inland marker lamp kept by Pasco' : 'timed inland flashes on the hour';
  return `Gullhaven warning: the bell followed a dead register; it is now ${bell}, always with the board turned so it can be seen. The light is watched by ${watch}; the Saltway has ${inland}. A drill showed one learner looking for sound, not the board; she was shown, not named. Still disputed: whether the hourly stroke should stay at all.`;
}

// ───────────── world objects ─────────────
export type CoastProp = 'mbx_co_bell' | 'mbx_co_board' | 'mbx_co_locker' | 'mbx_co_sea' | 'mbx_co_inland';
export function coastProps(s: GameState): Record<CoastProp, boolean> {
  const o = C.open(s);
  return { mbx_co_bell: o, mbx_co_board: o, mbx_co_locker: o, mbx_co_sea: o, mbx_co_inland: o };
}
export function useCoastProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !coastProps(s)[id as CoastProp]) return null;
  if (id === 'mbx_co_bell') {
    C.gain(s, 'bellChart', C.PROV.posted);
    const parts = [bellSigns(s)];
    if (!C.decision(s, 'mbx_co01')) parts.push('The rope chart: "Ring at 05:00, 06:30, 16:00 and 18:00, for the Register of the Pilchard Fleet." The register\'s pages are foxed; the last entry is forty years old.');
    if (C.knows(s, 'drillAnnounced')) {
      if (s.quests.mbx_co04?.state === 'active') C.learn(s, 'drillHarbour');
      parts.push('During the drill: the board shows the ring, TEST. On the quay people look to the post first, then walk to the auction steps, the muster point painted on the stone.');
    }
    return parts.join(' ');
  }
  if (id === 'mbx_co_board') {
    C.gain(s, 'departures', C.PROV.posted);
    const parts = ['Bree\'s departure board on her office wall: six boats, all named, chalked out between 05:00 and 07:00 and back between 16:00 and 19:00. No pilchard boats. None for forty years.'];
    const d2 = C.decision(s, 'mbx_co02');
    if (d2) parts.push(d2 === 1 ? '"Light watch, dawn and dusk: Trewin, and whoever is next on the list (names chalked daily)."' : '"Keeper: Amos Trewin, dawn and dusk. Evening backup: Pasco Hendy (\'I said yes. P.H.\')."');
    return parts.join(' ');
  }
  if (id === 'mbx_co_locker') {
    C.gain(s, 'backupSignal', C.PROV.mark);
    const d2 = C.decision(s, 'mbx_co02');
    if (d2 && !C.knows(s, 'handoverRun')) {
      const due = C.recall(s, 'handoverDay') || (C.decidedDay(s, 'mbx_co02') + 2);   // stored as day+1
      if (!C.recall(s, 'handoverDay')) C.remember(s, 'handoverDay', due);
      const today = G.day(s) + 1;
      if (today > due || (today === due && G.hour(s) >= 18)) {
        C.remember(s, 'handoverDay', today + (G.hour(s) >= 18 ? 1 : 0));
        return `The rehearsal time has passed. Nothing happened because of it; the sea did not notice. A new time is chalked on the locker: 17:00 on day ${C.recall(s, 'handoverDay')}.`;
      }
      if (today === due && G.hour(s) >= 17) {
        C.learn(s, 'handoverRun');
        return d2 === 1 ? 'Seventeen o\'clock: Trewin hands the locker key to the next name on the list, shows the hand lamp, the two flags and where the matches live, and goes down the hill to his lamps. It takes four minutes.'
          : 'Seventeen o\'clock: Trewin shows Pasco the locker: the hand lamp, the two flags, the matches. Pasco lights the hand lamp twice and signs the register. It takes six minutes.';
      }
      return `The backup locker: a hand lamp, two signal flags (a ring and a cross), matches in a tin. Chalked on the door: "Handover rehearsal, 17:00, day ${due}."`;
    }
    return 'The backup locker on the lighthouse cottage wall: a hand lamp, two signal flags (a ring and a cross), matches in a tin, and a register page that says "keeper on watch: always".';
  }
  if (id === 'mbx_co_sea') {
    if (!dark(s)) return 'From the end of the quay the lighthouse stands white on the headland. The lamp is not lit by day.';
    C.learn(s, 'seaView');
    return 'From the end of the quay the light sweeps out to sea, bright and steady, every boat\'s mark. The new shutter keeps all of it seaward.';
  }
  if (id === 'mbx_co_inland') {
    const parts: string[] = [];
    const d3 = C.decision(s, 'mbx_co03');
    if (!dark(s)) parts.push('From the Saltway where it comes over the rise, Gullhaven\'s roofs and the headland. Nothing is lit by day.');
    else if (!d3 || !C.knows(s, 'markerMaterials')) { C.learn(s, 'inlandView'); parts.push('From the Saltway on the rise, after dark: the lighthouse is a faint smudge over the headland. Nothing marks where the road comes down into the street.'); }
    else parts.push(d3 === 1 ? 'From the Saltway on the rise, after dark: a small hooded lamp at the foot of the road, its slatted cross plain as a signpost. The way down is obvious.'
      : 'From the Saltway on the rise, after dark: on the hour, two long flashes from the lighthouse swing inland and back. The times are on a board by the shrine.');
    if (C.knows(s, 'drillAnnounced')) {
      if (s.quests.mbx_co04?.state === 'active') C.learn(s, 'drillInland');
      parts.push('For the drill, a card on the marker post: "A drill is a drill. On a real warning, carters wait at the shrine until the board shows clear."');
    }
    return parts.join(' ');
  }
  return null;
}

export function coastTick(s: GameState) {
  if (after(s, 'mbx_co01')) C.show(s, 'co01', C.decision(s, 'mbx_co01') === 1
    ? 'The four o\'clock bell doesn\'t ring. Morwenna notices, and puts her own kettle on, grumbling happily.'
    : 'The bell strikes once at four. Morwenna nods to the board: one stroke, scheduled. "Three and we run," she tells a new hand.');
  if (C.knows(s, 'handoverRun') && s.quests.mbx_co02?.state === 'done') C.show(s, 'co02', 'Trewin is seen in the chandlery at three in the afternoon, mending lamps without once looking up at the headland.');
  if (after(s, 'mbx_co03') && C.knows(s, 'markerMaterials')) C.show(s, 'co03', 'Old Treloar\'s cart comes down the Saltway after dark without a wobble. "Steered by it," he says, and that is all he says.');
  if (after(s, 'mbx_co04')) C.show(s, 'co04', qDone(s, 'mbx_m12')
    ? 'A post-policy update is pinned to the bell post: the warning agreement stands under the new charter, drills still labelled first.'
    : 'Lowdy is out on the flats again. When a gull clangs a buoy, she looks at the bell post first, sees nothing turned, and goes on picking.');
}
