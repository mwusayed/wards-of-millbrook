// The Weight of Rain, I01: the chapter's jobs as the journal knows them. A stage ends when its step has been accepted (progress.ts),
// and a step is accepted only where the thing is done. The grant is paid once, by progress.ts. Registered by src/lowglass.ts, so
// an ordinary build has none of this.
import type { Quest, Stage, TalkOpt } from '../story';
import type { GameState } from '../state';
import * as G from '../state';
import * as P from './progress';
import { missing } from './progress';
const done = (id: string, n: number) => (s: GameState) => !!P.stepDay(s, id, n);
const at = (s: GameState, id: string, n: number) => { const p = s.quests['lg_' + id.toLowerCase()]; return p?.state === 'active' && p.stage === n; };
export const stage = (id: string, n: number, d: Omit<Stage, 'done'>): Stage => ({ ...d, done: done(id, n) });
export const reward = (id: string) => (s: GameState) => { const r = P.grant(s, id); if (!r.ok) G.log(s, `The record of this job does not add up (${r.why}). Nothing more will be paid until it does. Your save has not been changed.`, 'warn'); };
export const heardVeya = (s: GameState) => !!P.marked(s, 'veya'), traced = (s: GameState) => (P.marked(s, 'z1_old') ? 1 : 0) + (P.marked(s, 'z1_new') ? 1 : 0);
const lira = (o: Omit<TalkOpt, 'npc'>): TalkOpt => ({ npc: 'lira', ...o }), veya = (o: Omit<TalkOpt, 'npc'>): TalkOpt => ({ npc: 'veya', ...o });

// Each is marked pure for the bundler: a build without the chapter then leaves every word of it out (playcanvas/tests/lowglass/absent.cjs).
export const LG01: Quest = /* @__PURE__ */ (() => ({
  id: 'lg_lg01', name: 'A Quarter Inch of Thursday', kind: 'main', blurb: 'A tin cup knocks on a dry kitchen table: once, three times, twice. The slip under it is a delivery note for a unit of weather.',
  available: s => P.eligible(s) && !missing(s, 'LG01'), startLog: 'The slip says you took delivery of a quarter inch of Thursday.',
  stages: [
    stage('LG01', 0, { text: 'Look at the cup on the wall table at home', where: 'lg_cup' }),
    stage('LG01', 1, { text: 'Hold the slip against the spare well rope, on its post on the north-west side of the well', where: 'lg_rope' }),
    stage('LG01', 2, { text: 'Collect the tuning fork: from Lira by the Spire door, or from the labelled shelf on the Spire\'s south wall', where: 'lg_shelf', talks: [
      lira({ label: 'Show her the slip', preview: true, reply: '"It says you took delivery. Did you?"' }),
      lira({ label: '"I took in my washing."', reply: '"Then we\'d better weigh the roof." She unhooks a fork with two brass tines. "I know that pitch. I don\'t know who paid for it. It is good for the siding by the Old Mill and nothing else until I have heard what answers. And mind the pack on the mill road. They den a stone\'s throw from it."', then: s => { P.step(s, 'LG01', 2); } }),
    ] }),
    stage('LG01', 3, { text: 'Tap out the knock on the three bars at the mill siding, on the north wall of the Old Mill: one, three, two', where: 'lg_arch' }),
  ],
  reward: reward('LG01'), rewardText: 'The freight arch is open, and Sounding is yours.',
}))();
export const LG02: Quest = /* @__PURE__ */ (() => ({
  id: 'lg_lg02', name: 'Hands Off the Line', kind: 'main', blurb: 'Under the mill a painter is watching a line that moves. The last load of the quarry still hangs from its hoist.',
  available: s => P.eligible(s) && !missing(s, 'LG02'),
  offer: veya({ label: '"What are you watching?"', reply: '"A line that stays where I put it, on a floor that does not. Look at the slab: two marks. Put a finger on the old one."', then: s => { P.mark(s, 'veya'); } }), startLog: 'Veya Marr has painted this line since she was nine, and it will not keep still.',
  stages: [
    stage('LG02', 0, { text: s => `In Chalk Landing, put a finger on both marks on the survey slab (${traced(s)} of 2), and tell Veya what you felt`, where: s => !P.marked(s, 'z1_old') ? 'lg_mark_a' : !P.marked(s, 'z1_new') ? 'lg_mark_b' : 'lg_veya', talks: [
      veya({ label: '"What do I do?"', preview: true, reply: '"Hold your finger there." She nods at the slab. "The old mark, then the new one."' }),
      veya({ label: '"It moved."', cond: s => traced(s) === 2, reply: '"No. You did. The whole floor did." She wipes her brush. "Now get that box down, before it comes down. Five, it says. Count what you hang against it."', then: s => { P.mark(s, 'veya'); P.step(s, 'LG02', 0); } }),
    ] }),
    stage('LG02', 1, { text: 'Bring the hanging parcel down onto its pallet: balance the carrier against the 5 on the box, then lower it', where: 'lg_lower' }),
    stage('LG02', 2, { text: 'Send the parcel along its rail to the dry bench with the return lever', where: 'lg_return' }),
    stage('LG02', 3, { text: 'Speak at the stair, on the north side of the landing', where: 'lg_stair' }),
  ],
  reward: reward('LG02'), rewardText: 'Four crowns, Haul, and both gates off their latch.',
}))();
export const LOWGLASS_QUESTS: Quest[] = [LG01, LG02];
export const onStep = at;
/** The tag in the parcel: the same proof, sent the way the town chose at the end of the Charter. */
export const PROOF: Record<string, string> = { register: 'a numbered office receipt', consent: 'a folded card from each landing', circuits: 'a countersigned inspection sheet', board: 'three opinions in one envelope' };
