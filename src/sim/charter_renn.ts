// The Charter of the Living, N05 (batch C): Captain Renn's patrol stories, mbx_re01–mbx_re04. Original text.
// Renn (she) is practical and tired of pretending the Watch is bigger than it is. Every scene here is inside the
// palisade: the Vale beyond the South Gate has hounds by day, and nothing asks the player to go out, bait anyone, or
// fire a shot. Absences stay private: the Watch's board shows totals, never whose.
import type { Quest } from './story';
import type { GameState } from './state';
import * as G from './state';
import * as C from './charter';
import * as K from './charter_kit';

const { stage, has, duty, both, not, qDone, final, NOTHING_YET, later } = K;

export const FACTS_RENN = {
  roster: 'The roster lists twelve names; this week\'s three completed shifts were stood by seven guards between them.',
  gap: 'Two till six in the morning keeps going uncovered, and the same few are asked to stay on.',
  lane: 'Nobody has walked the west lane by the palisade since its lamp failed; quiet there means unused, not safe.',
  wicket: 'The wicket beside the South Gate is how people who cannot manage the ramp, and late workers, come in.',
} as const;

K.objectives([
  { id: 'mbx_re01_roster', q: 'mbx_re01', st: 0, holds: s => C.knows(s, 'reserveNotLabor') },
  { id: 'mbx_re01_gap', q: 'mbx_re01', st: 1, holds: s => C.heard(s, 'gapHours') },
  { id: 'mbx_re01_combine', q: 'mbx_re01', st: 2, holds: s => C.knows(s, 'combinable') },
  { id: 'mbx_re02_lamp', q: 'mbx_re02', st: 0, holds: has('lampBroken') },
  { id: 'mbx_re02_fenn', q: 'mbx_re02', st: 1, holds: s => C.heard(s, 'fennDetour') },
  { id: 'mbx_re02_petch', q: 'mbx_re02', st: 1, holds: s => C.heard(s, 'petchDetour') },
  { id: 'mbx_re02_survey', q: 'mbx_re02', st: 2, holds: s => C.knows(s, 'surveyDone') },
  { id: 'mbx_re03_wicket', q: 'mbx_re03', st: 0, holds: has('wicketSeen') },
  { id: 'mbx_re03_sketch', q: 'mbx_re03', st: 0, holds: has('outerSketch') },
  { id: 'mbx_re03_needs', q: 'mbx_re03', st: 1, holds: s => C.heard(s, 'detourNeeds') },
  { id: 'mbx_re03_test', q: 'mbx_re03', st: 2, holds: s => C.knows(s, 'procedureWorks') },
  { id: 'mbx_re04_duties', q: 'mbx_re04', st: 0, holds: has('duties') },
  { id: 'mbx_re04_cover', q: 'mbx_re04', st: 1, holds: s => C.heard(s, 'reserveRested') || C.knows(s, 'deferWall') },
  { id: 'mbx_re04_handover', q: 'mbx_re04', st: 3, holds: s => C.knows(s, 'handoverSeen') },
]);

const RENN = 'Captain Renn: the South Gate, or the square 10:00–14:00; 06:00–23:00';
const VOLE = 'Sergeant Vole: the South Gate, on the night watch 17:30–10:00';
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// ───────────── mbx_re01: Names on the Roster ─────────────
const RE01: Quest = {
  id: 'mbx_re01', name: 'Names on the Roster', kind: 'side',
  blurb: 'The Watch\'s roster counts reserve names as if they were rested people on duty. The numbers hide who keeps filling the gaps.',
  available: s => C.open(s) && qDone(s, 'mbx_m01'),
  offer: { npc: 'renn', label: 'Is the roster right?', cond: duty('renn'),
    reply: '"It says twelve on the gate. Twelve names, anyway." Renn taps the board inside the gate. "Some are reserve, some are on leave, and the board counts them all as if they\'d stood a shift. I need to know how many rested people I have, without pinning anyone\'s absences up for the town to read."' },
  stages: [
    stage('mbx_re01', 0, { text: 'Compare the roster with the week\'s completed shift entries on the Watch board, inside the South Gate', where: 'mbx_roster' }),
    stage('mbx_re01', 1, { text: `Ask which hours keep going uncovered (${VOLE})`, where: 'npc:vole',
      talks: [{ npc: 'vole', label: 'Which hours keep going uncovered?', cond: duty('vole'),
        reply: '"Two till six. The same three get asked to stay on." Vole folds his arms. "I won\'t name them on a board, and neither will you."',
        then: s => C.hear(s, 'gapHours') }] }),
    stage('mbx_re01', 2, { text: `Ask Renn which duties can be combined or moved safely (${RENN})`, where: 'npc:renn',
      talks: [{ npc: 'renn', label: 'Which duties could be combined or moved, safely?', cond: duty('renn'),
        reply: '"The north wall walk and the lamp round can be one round." She does not hesitate on the next part. "The gate, never. The gate is the gate."',
        then: s => C.learn(s, 'combinable') }] }),
    stage('mbx_re01', 3, { text: `Decide with Renn what the board says (${RENN})`, where: 'npc:renn',
      talks: [
        { npc: 'renn', label: 'What would posting the real numbers mean?', preview: true, cond: duty('renn'),
          reply: '"Seven who actually stood shifts, not twelve names, and a line asking for recruits. The town sees how thin we are. So do the raiders, if they read, which I doubt."' + NOTHING_YET },
        { npc: 'renn', label: 'And cutting a patrol instead?', preview: true, cond: duty('renn'),
          reply: '"The midday north wall walk goes, folded into the lamp round. The gate watch stays whole. Fewer gaps, nobody asked to stay on."' + NOTHING_YET },
        later('renn', 'Let me think about it.', '"Think fast. The roster doesn\'t sleep. Nor do my three."', duty('renn')),
        { npc: 'renn', label: final('Post the real coverage, with a call for recruits.'), commit: true, cond: duty('renn'),
          reply: '"Seven it is." She strikes out "twelve" herself and chalks the real count beside it, and under it: "Recruits wanted. Rested ones."',
          then: s => { C.commit(s, 'mbx_re01', 1); } },
        { npc: 'renn', label: final('Fold the midday wall walk into the lamp round; keep the gate watch whole.'), commit: true, cond: duty('renn'),
          reply: '"One round instead of two." She rewrites the patrol list and initials it. "The gate keeps every body it has."',
          then: s => { C.commit(s, 'mbx_re01', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_re01', s => C.learn(s, 'honestRoster')); },
  rewardText: 'The Watch board now counts people who stood their shift, not names.',
};

// ───────────── mbx_re02: The Empty Watch ─────────────
const RE02: Quest = {
  id: 'mbx_re02', name: 'The Empty Watch', kind: 'side',
  blurb: 'Nobody has reported trouble on the west lane by the palisade. Nobody has walked it since its lamp failed, either.',
  available: s => C.open(s) && qDone(s, 'mbx_re01'),
  offer: { npc: 'renn', label: 'Anything on the west lane?', cond: duty('renn'),
    reply: '"Not a single report since the lamp went out. Which would be good news, if anybody still used it." Renn rubs her eyes. "Quiet isn\'t safe. I\'m not sending a tired patrol to sweep it without a reason. Find me one, or find me none."' },
  stages: [
    stage('mbx_re02', 0, { text: 'Look at the broken lamp on the west lane, inside the palisade', where: 'mbx_lamp' }),
    stage('mbx_re02', 1, { text: 'Ask two people who used to walk it: Fenn (the Gilded Tankard, 09:00–23:00) and Old Petch (his bench, 08:00–18:00)',
      where: s => C.heard(s, 'fennDetour') ? 'npc:petch' : 'npc:fenn',
      talks: [
        { npc: 'fenn', label: 'Do you still take the west lane?', cond: both(duty('fenn'), not(s => C.heard(s, 'fennDetour'))),
          reply: '"Not since the lamp went. Dark lane, hounds on the other side of the stakes." Fenn shrugs. "I go round by the street. Most do."',
          then: s => C.hear(s, 'fennDetour') },
        { npc: 'petch', label: 'Did you use the west lane?', cond: both(duty('petch'), not(s => C.heard(s, 'petchDetour'))),
          reply: '"To get to the Spire, years of mornings." Petch looks at his hands. "Now I don\'t go to the Spire. Too far round."',
          then: s => C.hear(s, 'petchDetour') },
      ] }),
    stage('mbx_re02', 2, { text: 'Look out over the palisade from the step by the west lane: from cover, quietly, no shots', where: 'mbx_lookout' }),
    stage('mbx_re02', 3, { text: `Bring Renn what you found (${RENN})`, where: 'npc:renn',
      talks: [
        { npc: 'renn', label: 'What would fixing the lamp do?', preview: true, cond: duty('renn'),
          reply: '"Dorran\'s glass, a new wick, and a guard to look at the lane twice a night for a week, to see who comes back."' + NOTHING_YET },
        { npc: 'renn', label: 'And a temporary route?', preview: true, cond: duty('renn'),
          reply: '"Chalk the street way as the night route, put the lamp on the repair list, and stop pretending the lane is watched."' + NOTHING_YET },
        later('renn', 'Not yet; I want another look first.', '"Look all you like. From the step."', duty('renn')),
        { npc: 'renn', label: final('Restore the lamp, and watch whether people come back.'), commit: true, cond: duty('renn'),
          reply: '"No shots, two hounds outside, nobody inside. That\'s a report I can use." She writes the lamp into tomorrow\'s orders. "A patrol over the stakes is for a rested day, and not your job."',
          then: s => { C.commit(s, 'mbx_re02', 1); } },
        { npc: 'renn', label: final('Mark the street as the night route; repair the lamp later.'), commit: true, cond: duty('renn'),
          reply: '"No shots, two hounds outside, nobody inside. Good report." She sends a guard with chalk. "The lamp goes on the list. The lane stops pretending."',
          then: s => { C.commit(s, 'mbx_re02', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_re02', s => C.learn(s, 'threatReport')); },
  rewardText: 'Renn accepted a report made without a shot fired. An empty path is no longer taken for a safe one.',
};

// ───────────── mbx_re03: A Gate for Someone Else ─────────────
const APPT_WINDOW = 120;   // a request's appointment holds for two hours, then can be posted again
const RE03: Quest = {
  id: 'mbx_re03', name: 'A Gate for Someone Else', kind: 'side',
  blurb: 'Barring the wicket beside the South Gate would make the gate easier to hold. Some people have no other way in.',
  available: s => C.open(s) && qDone(s, 'mbx_re02'),
  offer: { npc: 'renn', label: 'What\'s the plan for the wicket?', cond: duty('renn'),
    reply: '"Bar it at night and be done. One gate is easier to hold than two." Renn says it without conviction. "Maren says half her late visitors come in by it. I need a plan I can defend, not a guess about who matters."' },
  stages: [
    stage('mbx_re03', 0, { text: 'Look at the wicket from inside (on the palisade west of the gate), and at the Watch\'s sketch of its outer side on the Watch board', where: s => has('wicketSeen')(s) ? 'mbx_roster' : 'mbx_wicket' }),
    stage('mbx_re03', 1, { text: 'Ask Maren who relies on the wicket, and what the long way round costs them (the chapel, 06:00–22:00)', where: 'npc:maren',
      talks: [{ npc: 'maren', label: 'Who comes in by the wicket, and what would the long way cost them?', cond: duty('maren'),
        reply: '"People who cannot manage the main gate\'s ramp, and people who finish work after dark." She counts it out. "Round by the main gate is a long walk, then a wait at the bar after dark, standing. There is nowhere to sit there."',
        then: s => C.hear(s, 'detourNeeds') }] }),
    stage('mbx_re03', 2, { text: s => C.recall(s, 'wicketAt') ? `Be at the wicket for your appointment: from ${hhmm(C.recall(s, 'wicketAt') % 1440)} for two hours (post again on the Watch board if you miss it)` : 'Test a staffed way in: post a request on the Watch board, then come to the wicket at the time it gives',
      where: s => C.recall(s, 'wicketAt') ? 'mbx_wicket' : 'mbx_roster' }),
    stage('mbx_re03', 3, { text: `Decide the wicket with Renn (${RENN})`, where: 'npc:renn',
      talks: [
        { npc: 'renn', label: 'What would set open hours look like?', preview: true, cond: duty('renn'),
          reply: '"The wicket staffed and open six to ten and five to eleven, posted on it. Outside those, the request on the board still works. Two guards\' hours a day, paid from the gate budget."' + NOTHING_YET },
        { npc: 'renn', label: 'And a call-in, any hour?', preview: true, cond: duty('renn'),
          reply: '"A bell-pull at the wicket, any hour. The watch answers within a quarter hour, and the board says so. One guard always within earshot of it: paid for, or it is a lie."' + NOTHING_YET },
        later('renn', 'Let me ask Maren once more.', '"Do. She will say the same thing, more kindly."', duty('renn')),
        { npc: 'renn', label: final('Open, staffed hours at the wicket, posted.'), commit: true, cond: duty('renn'),
          reply: '"Six to ten, five to eleven." She has the sign painted before you leave. "And the board request, for the hours between."',
          then: s => { C.commit(s, 'mbx_re03', 1); } },
        { npc: 'renn', label: final('A call-in bell at the wicket, answered within a quarter hour.'), commit: true, cond: duty('renn'),
          reply: '"A bell, then, and somebody always in earshot." She writes the quarter hour on the board, large.',
          then: s => { C.commit(s, 'mbx_re03', 2); } },
      ] }, true),
  ],
  reward: s => { C.pay(s, 'mbx_re03', s => C.learn(s, 'accessibleGate')); },
  rewardText: 'The wicket stays a way in, and the Watch has a plan it can defend for keeping it so.',
};
/** The wicket's open hours under decision 1 (game hours; the evening window runs 17:00–23:00). */
export const WICKET_OPEN: [number, number][] = [[6, 10], [17, 23]];
export const wicketOpenNow = (s: GameState) => WICKET_OPEN.some(([a, b]) => G.hour(s) >= a && G.hour(s) < b);

// ───────────── mbx_re04: The Order to Rest ─────────────
const RE04: Quest = {
  id: 'mbx_re04', name: 'The Order to Rest', kind: 'side',
  blurb: 'Tomorrow night\'s two-till-six watch is a guard short. Renn could stand it herself, which is exactly what she told everyone else not to do.',
  available: s => C.open(s) && qDone(s, 'mbx_re03'),
  offer: { npc: 'renn', label: 'You look like you\'re about to volunteer for something.', cond: duty('renn'),
    reply: '"Tomorrow night, two till six, a guard short. I could stand it, then do my own day after." She almost laughs. "Which is exactly what I just ordered everyone else not to do. Help me plan a day that admits what we are."' },
  stages: [
    stage('mbx_re04', 0, { text: 'Read tomorrow\'s duties on the Watch board', where: 'mbx_roster' }),
    stage('mbx_re04', 1, { text: `Find cover that isn't Renn: ask Vole about a rested reserve (${VOLE}), or ask Renn what can wait`,
      where: 'npc:vole',
      talks: [
        { npc: 'vole', label: 'Is there a rested reserve who wants the hours?', cond: both(duty('vole'), not(s => C.heard(s, 'reserveRested'))),
          reply: '"One. Slept all day, wants the coin." Vole nods slowly. "Paid properly, mind. Not \'paid in thanks\'."',
          then: s => C.hear(s, 'reserveRested') },
        { npc: 'renn', label: 'What could wait a night?', cond: both(duty('renn'), not(s => C.knows(s, 'deferWall'))),
          reply: '"The wall walk and the lamp round, for one night. The gate, never." She writes it down before she can change her mind.',
          then: s => C.learn(s, 'deferWall') },
      ] }),
    stage('mbx_re04', 2, { text: `Decide the plan with Renn (${RENN})`, where: 'npc:renn',
      talks: [
        { npc: 'renn', label: 'What would a paid reserve shift mean?', preview: true, cond: duty('renn'),
          reply: '"The rested reserve stands two till six, paid from the approved watch budget. I sleep. Nobody else stays on."' + NOTHING_YET },
        { npc: 'renn', label: 'And a reduced night?', preview: true, cond: duty('renn'),
          reply: '"The gate watch only, two till six; the wall walk and lamp round wait. Posted on the board so the town knows. I sleep."' + NOTHING_YET },
        later('renn', 'Sleep on it. Tonight, at least.', '"Ha." She does not promise.', duty('renn')),
        { npc: 'renn', label: final('Fund the short reserve shift through the approved budget.'), commit: true, cond: both(duty('renn'), s => C.heard(s, 'reserveRested')),
          reply: '"Two till six, the reserve, paid." She signs the order and hands it to you to pin. "And I go home at eleven. Witnessed."',
          then: s => { C.commit(s, 'mbx_re04', 1); } },
        { npc: 'renn', label: final('Announce a reduced night: the gate only, the rounds wait.'), commit: true, cond: duty('renn'),
          reply: '"Reduced night, posted." She chalks it up herself. "And I go home at eleven."',
          then: s => { C.commit(s, 'mbx_re04', 2); } },
      ] }, true),
    stage('mbx_re04', 3, { text: 'See the handover: at the South Gate from 06:00 the morning after, or the report on the Watch board any time after', where: 'mbx_roster',
      talks: [{ npc: 'renn', label: 'Did you sleep?', cond: s => C.onDuty(s, 'renn') && G.hour(s) < 7 && C.decision(s, 'mbx_re04') > 0 && G.day(s) > C.decidedDay(s, 'mbx_re04'),
        reply: '"The whole night." Renn looks almost embarrassed. "Came on at six, as rostered. Don\'t tell anyone; it\'ll ruin my reputation."',
        then: s => C.learn(s, 'handoverSeen') }] }),
  ],
  reward: s => { C.pay(s, 'mbx_re04', s => C.learn(s, 'definedShift')); },
  rewardText: 'Renn kept her own rule. Whatever comes, her help will come on a shift she can actually stand.',
};

export const RENN_QUESTS: Quest[] = [RE01, RE02, RE03, RE04];

// ───────────── world objects ─────────────
export type RennProp = 'mbx_roster' | 'mbx_lamp' | 'mbx_lookout' | 'mbx_wicket';
export function rennProps(s: GameState): Record<RennProp, boolean> {
  const o = C.open(s);
  return { mbx_roster: o, mbx_lamp: o, mbx_lookout: o, mbx_wicket: o };
}
/** Requests on the board: the test in RE03, and afterwards the way in outside the wicket's open hours. */
const requestOpen = (s: GameState) => K.at(s, 'mbx_re03', 2) || (C.decision(s, 'mbx_re03') === 1 && !wicketOpenNow(s));
const handoverDue = (s: GameState) => C.decision(s, 'mbx_re04') > 0 && G.day(s) > C.decidedDay(s, 'mbx_re04') && G.hour(s) >= 6;
export function useRennProp(s: GameState, id: string): string | null {
  if (!C.open(s) || !rennProps(s)[id as RennProp]) return null;
  if (id === 'mbx_roster') {
    const parts: string[] = [];
    C.learn(s, 'reserveNotLabor');
    parts.push(C.decision(s, 'mbx_re01') === 1 ? 'The Watch board: "On the roster: twelve names. Stood their shifts this week: seven. Recruits wanted. Rested ones."'
      : C.decision(s, 'mbx_re01') === 2 ? 'The Watch board: "Stood their shifts this week: seven. Midday wall walk folded into the lamp round. The gate keeps every body it has."'
        : 'The Watch board: a roster of twelve names, and this week\'s three completed shift entries, each signed at handover, seven guards between them. Reserve names carry no shift entry at all; the old total counts them anyway.');
    if (K.at(s, 'mbx_re03', 0) || (s.quests.mbx_re03 && has('wicketSeen')(s))) {
      C.gain(s, 'outerSketch', C.PROV.ledger);
      parts.push('Pinned beside it, the Watch\'s sketch of the wicket\'s outer side: a level path, no steps. The main gate beside it has a ramp, and a bar after dark.');
    }
    if (requestOpen(s)) {
      const at = C.recall(s, 'wicketAt');
      if (!at || s.minutes >= at + APPT_WINDOW) {
        const next = (Math.floor(s.minutes / 60) + 1) * 60;
        C.remember(s, 'wicketAt', next);
        parts.push(`You post a request: "Wicket, please." A guard chalks a time beside it: ${hhmm(next % 1440)}, good for two hours.`);
      } else parts.push(`Your request is chalked up: ${hhmm(at % 1440)}, good for two hours.`);
    }
    if (C.decision(s, 'mbx_re03') === 1) parts.push('"Wicket staffed and open 06:00–10:00 and 17:00–23:00. Between those, post a request here."');
    if (C.decision(s, 'mbx_re03') === 2) parts.push('"Wicket: pull the bell, any hour. Answered within a quarter hour."');
    if (K.at(s, 'mbx_re04', 0) || s.quests.mbx_re04) {
      C.gain(s, 'duties', C.PROV.posted);
      parts.push('Tomorrow\'s duties: gate watch 06:00–14:00 and 14:00–23:00 (essential); night watch 17:30–10:00, Vole (essential); wall walk and lamp round (can wait). Short: one guard, two till six.');
    }
    if (C.decision(s, 'mbx_re04') && handoverDue(s)) {
      C.learn(s, 'handoverSeen'); C.note(s, 'handover');
      parts.push(`Handover report, day ${C.decidedDay(s, 'mbx_re04') + 1}, 06:00: "Two till six stood by ${C.decision(s, 'mbx_re04') === 1 ? 'the reserve, paid from the approved budget' : 'the gate watch alone; rounds deferred, as posted'}. Captain Renn slept, and came on at six as rostered."`);
    }
    return parts.join(' ');
  }
  if (id === 'mbx_lamp') {
    C.gain(s, 'lampBroken', C.PROV.mark);
    const d = C.decision(s, 'mbx_re02');
    return d === 1 && C.shown(s, 're02') ? 'The west lane\'s lamp, new glass, burning. Fresh footprints in the mud: somebody has started using the lane again.'
      : d === 2 && C.shown(s, 're02') ? 'The broken lamp, a repair tag tied to its post. Chalk arrows point back to the street: "Night route."'
        : 'The west lane\'s lamp: glass cracked, wick burned to nothing. The mud on the path is smooth. Nobody has walked here in days.';
  }
  if (id === 'mbx_lookout') {
    if (K.at(s, 'mbx_re02', 2) || C.knows(s, 'surveyDone')) {
      C.learn(s, 'surveyDone');
      return 'From the step, through a gap between the stakes: two hounds working the ditch on the far side, at a distance, and nothing at all on the lane behind you. You climb down without a sound. Nobody needed a shot.';
    }
    return 'A wooden step against the palisade, worn by the watch. Through the gap between the stakes, the Vale.';
  }
  if (id === 'mbx_wicket') {
    C.gain(s, 'wicketSeen', C.PROV.mark);
    if (requestOpen(s)) {
      const at = C.recall(s, 'wicketAt');
      if (at && s.minutes >= at && s.minutes < at + APPT_WINDOW) { if (K.at(s, 'mbx_re03', 2)) C.learn(s, 'procedureWorks'); return 'A guard arrives at the wicket on the hour you were given, unbars it, and lets you through and back without a word about your business.'; }
      if (at && s.minutes < at) return `Nobody is here yet. Your request on the board says ${hhmm(at % 1440)}.`;
      if (K.at(s, 'mbx_re03', 2)) return at ? 'You missed the time on the board. The board takes a new request whenever you post one.' : 'The wicket is barred. A slate beside it: "Requests on the Watch board."';
    }
    const d = C.decision(s, 'mbx_re03');
    if (d === 1) return wicketOpenNow(s) ? 'The wicket stands open, a guard beside it, the hours painted on a sign: 06:00–10:00, 17:00–23:00.'
      : 'The wicket is barred; its sign says 06:00–10:00, 17:00–23:00. Under it: "Between those, post a request on the Watch board." The request still works.';
    if (d === 2) return 'A bell-pull hangs at the wicket, with a sign: "Any hour. Answered within a quarter hour." You pull it; a guard comes before you have finished reading the sign twice.';
    return 'A low wicket in the palisade beside the South Gate, barred. Inside, the path to it is level: no ramp.';
  }
  return null;
}

export function rennTick(s: GameState) {
  const after = (q: string) => C.decision(s, q) > 0 && G.day(s) > C.decidedDay(s, q) && G.hour(s) >= 8;
  if (after('mbx_re01')) C.show(s, 're01', 'Renn\'s new orders are pinned on the Watch board. For the first time they say how many people stood a shift, and that some of them are tired.');
  if (after('mbx_re02')) C.show(s, 're02', C.decision(s, 'mbx_re02') === 1
    ? 'The west lane\'s lamp is burning again. Fenn tells you he walked the lane last night, "to see if it was worth it". It was.'
    : 'Chalk arrows mark the street as the night route. A guard tells you, a little proudly, that "an empty lane is not a safe one" is now in the orders.');
  if (after('mbx_re03')) C.show(s, 're03', 'At the Tankard, a traveler tells Tomlin she came in by the wicket after dark and nobody made her feel a nuisance. The sign, she says, told her exactly what to do.');
  if (after('mbx_re04') && qDone(s, 'mbx_re04')) C.show(s, 're04', 'Renn is on duty at the gate, rested and short-tempered in the ordinary way. The Watch board says what tonight will cover, and what it will not.');
}
