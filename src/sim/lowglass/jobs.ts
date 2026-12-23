// The Weight of Rain, I02 and I03: LG03 to LG10 and the eight optional stories, on the game's own quest engine. As in quests.ts, a
// stage ends when its step has been accepted, and a step is accepted only where the thing is done. Final choices take two presses
// and are made in panels of their own (lowglass_works.ts); no conversation here ever makes one.
import type { Quest, Stage, TalkOpt } from '../story';
import type { GameState } from '../state';
import * as G from '../state';
import * as P from './progress';
import { stage, reward } from './quests';
import { docked } from './machines';
import { policy } from '../charter_finale';
type Npc = 'ors' | 'nessa' | 'berrit' | 'veya' | 'lira' | 'tolan';
const say = (npc: Npc) => (o: Omit<TalkOpt, 'npc'>): TalkOpt => ({ npc, ...o });
const ors = say('ors'), nessa = say('nessa'), berrit = say('berrit'), veya = say('veya'), lira = say('lira'), tolan = say('tolan');
const open = (id: string) => (s: GameState) => P.eligible(s) && !P.missing(s, id);
interface Def { id: string; name: string; kind?: 'side'; blurb: string; start?: string; pay: string; steps: (Omit<Stage, 'done'>)[] }
const Q = (d: Def): Quest => ({ id: 'lg_' + d.id.toLowerCase(), name: d.name, kind: d.kind ?? 'main', blurb: d.blurb, startLog: d.start ?? d.blurb, available: open(d.id), ...(d.kind === 'side' ? {} : { auto: true }), stages: d.steps.map((q, i) => stage(d.id, i, q)), reward: reward(d.id), rewardText: d.pay });
const step = (id: string, n: number) => (s: GameState) => { P.step(s, id, n); };
const m = (s: GameState, id: string) => P.mechanism(s, id) ?? 0;
export const OUTLETS = ['', 'Orchard', 'Rota', 'Cut'] as const;
/** What is read aloud before each outlet is confirmed, word for word from the story bible. */
export const COSTS: Record<1 | 2 | 3, { name: string; words: string; after: string }> = {
  1: { name: 'Orchard', words: 'Let the orchard take the whole weight. The lifts stay open. The old trees go.', after: 'Nessa counts the trunks. "Six years. We\'d best plant today."' },
  2: { name: 'Rota', words: 'Keep the trees. Pay for night shifts. The quick cage stops at night.', after: 'Ors hands back the brake key. "For once I\'ll wake up at home."' },
  3: { name: 'Cut', words: 'Break the link to Millbrook. Retire the fast freight line. The town will hear rain again.', after: 'Veya puts the paint away. "I think that\'s the first line I\'ve ever finished."' },
};
/** Where the changed site is, by the outlet chosen: always on the safe side of its room. */
export const SITE: Record<number, { where: string; text: string }> = { 1: { where: 'lg_pots', text: 'the Glass Orchard, by the numbered pots' }, 2: { where: 'lg_cage_call_e', text: 'the Brake Hall, at the cage' }, 3: { where: 'lg_site1', text: 'Chalk Landing, at the new walking arch' } };

export const jobs = (): Quest[] => [
  Q({ id: 'LG03', name: 'A Shift of Stone', blurb: 'West of the landing, a brake crew has kept a stopped machine from stopping them. Ors Flint calls the shifts.', pay: 'Six crowns, Return Plate, and the western shortcut.',
    steps: [
      { text: 'Ask Ors for the brake tag, at his bench in the Brake Hall', where: 'lg_ors2', talks: [ors({ label: '"What did it take?"', reply: '"Sundays." He unhooks a brass tag and gives it to you. "Hang that on the west windlass and I can stand the crew down. Then there are two pawls to seat. Mind the ox. It never learned to stop either."', then: step('LG03', 0) })] },
      { text: 'Cross the hall by the dry catwalk, the service lane or the relief cage, and hang the tag on the west windlass', where: 'lg_windlass', talks: [ors({ label: '"How do I get past it?"', preview: true, reply: '"Over it, round it, or in the cage. The catwalk\'s dry and it can\'t climb. If you must cross its road, wait for the scrape and step behind stone."' })] },
      { text: s => `Seat both brake pawls (${[0, 1, 1, 2][m(s, 'PU03')]} of 2): catch each while the piston is back, or wind its wheel from behind the shield`, where: s => m(s, 'PU03') & 2 ? 'lg_pawl_west' : 'lg_pawl_east' },
      { text: 'Take a rubbing of the western heel, behind the stair grille', where: 'lg_heel_west' } ] }),
  Q({ id: 'LG04', name: 'Pears Under Glass', blurb: 'East of the landing somebody keeps pear trees under glass, on the water nobody will sign for.', pay: 'Six crowns, Rime Rail, and the eastern footpath.',
    steps: [
      { text: 'Meet Nessa Wren at the seed bench in the Glass Orchard', where: 'lg_nessa3', talks: [nessa({ label: '"Who gets the second?"', reply: '"Ask me in September." Nessa Wren does not put her knife down. "If you want to be useful, get across that race and see what is holding my root tray up. There is something under it I did not plant."', then: step('LG04', 0) })] },
      { text: 'Send the drip to the empty right-hand trough, wait for the float, and crank out the plank', where: 'lg_gutter', talks: [nessa({ label: '"What sleeps in the pools?"', preview: true, reply: '"Things that used to fetch windfalls. One ring is a pear. Two rings is not a pear. Stand back from the second."' })] },
      { text: 'Cross the race by the plank', where: 'lg_heel_east' },
      { text: 'Take a rubbing of the eastern heel, under the root tray', where: 'lg_heel_east' } ] }),
  Q({ id: 'LG05', name: 'The Crooked Horizon', blurb: 'Two heels, cut to two different levels. In the Weather Loft there is a bar long enough to hold them both.', pay: 'Five crowns, Crosswind, and a stamped survey.', steps: [
      { text: 'Seat both rubbings on the horizon bar in the Weather Loft', where: 'lg_seat_west' },
      { text: 'Mark the true level: turn the vane half way between the two heels, and mark it', where: 'lg_vane' },
      { text: 'Ask Berrit Coil who signed, or read his deposition at the table', where: 'lg_berrit4', talks: [berrit({ label: '"Who signed it?"', reply: '"I did. I was nineteen, and the scale was already wrong when they handed me the pen." He turns the sheet round. "There\'s no place on that sheet to write why."', then: step('LG05', 2) })] },
      { text: 'Decide at Berrit\'s table how the account is filed', where: 'lg_table4', talks: [berrit({ label: '"What would you have me do?"', preview: true, reply: '"Not mine to say. Seal the hands and the office carries it. File the names and each of us gets a line to answer in. Either way the level is the level."' })] } ] }),
  Q({ id: 'LG06', name: 'The Day Missing from the Dial', blurb: 'Under the loft is the vault where the wages were worked out. The strip has seven holes and six punches.', pay: 'Eight crowns, Peal, and the refuge passage.', steps: [
      { text: 'Match the wage wheel to the payroll strip: bring the blank to the pointer and hold it with the pin', where: 'lg_wagewheel' },
      { text: 'Draw the brass stop out to its first notch', where: 'lg_stop5' },
      { text: 'Past the red line: stop the Rest Keeper, by force or by winding its two releases', where: 'lg_rel_west' },
      { text: 'Read Tebb\'s plate on the north wall', where: 'lg_tebb', talks: [veya({ label: '"Why this one?"', preview: true, reply: '"That stroke\'s my mother\'s. She painted houses by the dozen." A while goes by. "The wage bought medicine. The lie bought a second wage."' })] } ] }),
  Q({ id: 'LG07', name: 'Leave the Stairs Standing', blurb: 'The stop that would end all this is holding up a stair, and three households live off the stair.', pay: 'Seven crowns, and the hatch from the Row to the landing.',
    steps: [
      { text: 'Pin the fourth rope to the jack under the stair, in Hanging Row', where: 'lg_jack', talks: [ors({ label: '"The spare?"', preview: true, reply: '"For the one who comes back to check." Ors looks up at the frames. "Three houses. Four ropes. Pin the fourth to the stair before you lift anything, or the stair comes with it."' })] },
      { text: s => `Send the first two homes to their docks (${Math.min(2, docked(m(s, 'PU07') & 7))} of 2): match the sign on the plaque to the sign over the dock`, where: s => m(s, 'PU07') & 2 ? 'lg_home_cobb' : 'lg_home_bell' },
      { text: 'Send Reed\'s home to the last dock', where: 'lg_home_reed' },
      { text: 'Tell Ors the stair is clear', where: 'lg_ors6', talks: [ors({ label: '"The stair\'s clear."', reply: '"Then I\'ll walk down it," says Ors, and does, to the bottom and back, counting. "Three houses. Nobody in them, nobody under them. You can open the hatch."', then: step('LG07', 3) })] } ] }),
  Q({ id: 'LG08', name: 'Two Places for a Storm', blurb: 'What the wheel holds back has to go somewhere when it stops. Two beds have to breathe first.', pay: 'Six crowns, and witnesses at the drum.',
    steps: [
      { text: s => `Bring both beds to 2 and clamp them (${[0, 1, 1, 2][m(s, 'PU08')]} of 2)`, where: s => m(s, 'PU08') & 1 ? 'lg_warm_stroke' : 'lg_cold_stroke', talks: [nessa({ label: '"Show me what we\'d lose."', preview: true, reply: '"I\'ve drawn the trees one by one." She has, too. "Two pipes, three ways to live with them. Bring the cold bed down to two and the warm bed up to two, and then go and look at the drawings before you touch anything round."' })] },
      { text: 'Read the pressure at the safe post between the beds', where: 'lg_safe6' },
      { text: s => `Read the three outlet sketches inside the Governor's door (${sketches(s)} of 3)`, where: s => !P.marked(s, 'sk_orchard') ? 'lg_sk_orchard' : !P.marked(s, 'sk_rota') ? 'lg_sk_rota' : 'lg_sk_cut' } ] }),
  Q({ id: 'LG09', name: 'The Weight of Rain', blurb: 'A machine that has asked for a workday every storm for sixty years, and has never been told no.', pay: 'The wheel is still, and the weight has somewhere to go.',
    steps: [
      { text: 'Pull the warning chain at the Governor\'s door', where: 'lg_chain', talks: [veya({ label: '"Then let\'s ask it to stop."', preview: true, reply: '"It won\'t hear you," says Veya. "Pull the chain and it will notice you. West, north, east: that is the order its weights hang in. You can fight it or you can work the brakes. It is all the same to the brakes."' })] },
      { text: s => `Stop its three sections, west, north, east (${[0, 1, 1, 2, 2, 2, 2, 3][m(s, 'PU09')] ?? 0} of 3): work each brake while the white bearing shows, or break it down`, where: s => ['lg_gov_west', 'lg_gov_north', 'lg_gov_east'][Math.min(2, [0, 1, 1, 2][m(s, 'PU09') & 3])] },
      { text: 'Read what each outlet costs, at the desk', where: 'lg_out_rota', talks: [veya({ label: '"Give me the costs once more."', preview: true, reply: `"The wheel is quiet. It hasn\'t decided anything." She reads them off the desk. "Orchard: ${COSTS[1].words} Rota: ${COSTS[2].words} Cut: ${COSTS[3].words}"` })] },
      { text: 'Choose where the weight goes: Orchard, Rota or Cut', where: 'lg_out_rota', talks: [veya({ label: '"Give me the costs once more."', preview: true, reply: `"Orchard: ${COSTS[1].words} Rota: ${COSTS[2].words} Cut: ${COSTS[3].words}" She folds her arms. "Take as long as you like. For once nothing is waiting."` })] } ] }),
  Q({ id: 'LG10', name: 'The Sound of a Roof', blurb: 'It is done, and it has cost what it cost. Somebody ought to look at it.', pay: 'Ten crowns, a storm gauge for the kitchen, and paid work at the works.', steps: [
      { text: s => `See what your choice has changed, in ${SITE[P.choice(s, 'outlet') || 1].text}`, where: s => SITE[P.choice(s, 'outlet') || 1].where },
      { text: 'Collect the signed account from Veya at the landing, or from the letterbox by the arch', where: 'lg_veya', talks: [veya({ label: '"Is it signed?"', reply: s => `${LETTER[pol(s)]} "Put it with the other one," she says. "The one that said you had taken delivery."`, then: step('LG10', 1) })] },
      { text: 'Sleep on it: the rest can wait for another day', where: 'lg_cup' },
      { text: 'Look at the cup in your kitchen', where: 'lg_cup', talks: [tolan({ label: '"Put down where it went."', preview: true, reply: '"Do I put it down as paid?" Tolan has the ledger open at a page with your aunt\'s hand on it. "I\'ll need a wider book."' })] } ] }),

  Q({ id: 'LS01', name: 'A Shoe in the Works', kind: 'side', blurb: 'A child-sized brass shoe on the freight desk, and no child.', pay: 'Three crowns, and Sounding reaches three metres further.', steps: [
      { text: 'Look at the small brass shoe on the freight desk', where: 'lg_ls_shoe' }, { text: 'Find its mate under the cradle', where: 'lg_ls_mate' }, { text: 'Stand both on the clerk\'s scale', where: 'lg_ls_scale', talks: [veya({ label: '"Whose shoe is this?"', preview: true, reply: '"Not a child\'s. A standard pound. You used to have to lift both."' })] } ] }),
  Q({ id: 'LS02', name: 'Last Man on the Rope', kind: 'side', blurb: 'A spare pull hangs in the service lane with nobody\'s name over it.', pay: 'Four crowns, and Haul costs 8 mana.', steps: [
      { text: 'Take the spare pull from its hook in the Brake Hall\'s service lane', where: 'lg_pull2' }, { text: 'Test the empty relief line under load: ride it once, by windlass or by Haul', where: 'lg_line_z2_a', talks: [ors({ label: '"What is the pull for?"', preview: true, reply: '"One pull for safe. Two if the man says safe and you don\'t believe him."' })] }, { text: s => `Ring the relief posts at both ends (${(P.marked(s, 'post_e') ? 1 : 0) + (P.marked(s, 'post_w') ? 1 : 0)} of 2)`, where: s => P.marked(s, 'post_e') ? 'lg_post_w' : 'lg_post_e' } ] }),
  Q({ id: 'LS03', name: 'The Small Orchard', kind: 'side', blurb: 'A graft is six years of somebody\'s patience in a wet rag.', pay: 'Three crowns, and Rime Rail lasts two seconds longer.', steps: [
      { text: s => P.choice(s, 'outlet') === 1 ? 'Take a cutting from the seed tin on the dry rack' : 'Take a graft from the root tray', where: s => P.choice(s, 'outlet') === 1 ? 'lg_seedtin' : 'lg_graft' }, { text: 'Balance the nursery shutters to a shade of 5, then turn the tray and stamp the card', where: 'lg_shade_1' }, { text: 'Give Nessa the cutting, or leave it on her bench', where: 'lg_nessa3', talks: [nessa({ label: '"It took."', reply: '"Write the name on the pot, or I\'ll call them all Father." She writes it herself.', then: step('LS03', 2) })] } ] }),
  Q({ id: 'LS04', name: 'A Window for the Deaf', kind: 'side', blurb: 'A mechanic asked for something in writing, eleven years ago, and pinned up the answer: no reply.', pay: 'Four crowns, and Crosswind spreads wider.', steps: [
      { text: 'Read the mechanic\'s request by the mirror bench', where: 'lg_request' }, { text: 'Turn the two mirrors so the light reaches the rear bench', where: 'lg_mirror_1', talks: [berrit({ label: '"Who worked at that bench?"', preview: true, reply: '"The whistle never reached that bench. The sun does."' })] }, { text: 'Stand on the rear pad and pull the test cord', where: 'lg_flag' } ] }),
  Q({ id: 'LS05', name: 'What the Ink Cost', kind: 'side', blurb: 'Two wage sheets for one week, in one hand.', pay: 'Four crowns, and a perfect Plate gives back 5 stamina.', steps: [
      { text: s => `Compare the two wage sheets behind the stopped gear (${(P.marked(s, 'sheet_a') ? 1 : 0) + (P.marked(s, 'sheet_b') ? 1 : 0)} of 2)`, where: s => P.marked(s, 'sheet_a') ? 'lg_sheet_b' : 'lg_sheet_a' }, { text: 'Ask Veya for her mother\'s account', where: 'lg_veya', talks: [veya({ label: '"Tell me about her."', reply: '"She taught me to make a line straight with string." Veya looks at her own hands. "Whatever you write, write that."', then: step('LS05', 1) })] }, { text: 'At the archive stool: a note in the public margin, or a letter for the family book', where: 'lg_stool' } ] }),
  Q({ id: 'LS06', name: 'Under the Third Step', kind: 'side', blurb: 'The practice hammer has been jammed since before the stair was.', pay: 'Five crowns, and Peal shows who it can reach for longer.', steps: [
      { text: 'Look through the cleared stair in Hanging Row', where: 'lg_tread' }, { text: 'Free the practice hammer: cock it, then catch its tap with Return Plate or ease the marked rope', where: 'lg_cock' }, { text: 'Show Ors the safe strike', where: 'lg_ors6', talks: [ors({ label: '"Listen."', reply: '"Listen to how long it takes to stop." He holds up a hand until it has. "That was someone\'s wrist."', then: step('LS06', 2) })] } ] }),
  Q({ id: 'LS07', name: 'What the Well Heard', kind: 'side', blurb: 'A wax cylinder under the kitchen window, in your aunt\'s wrapping.', pay: 'Three crowns, a kitchen that can play it back, and fair warning of the weather below.', steps: [
      { text: 'Take the wax cylinder from the sill of the kitchen window', where: 'lg_sill' }, { text: s => `Play it at the well post and at the survey slab on the landing (${(P.marked(s, 'wax_well') ? 1 : 0) + (P.marked(s, 'wax_slab') ? 1 : 0)} of 2)`, where: s => P.marked(s, 'wax_well') ? 'lg_mark_a' : 'lg_rope' }, { text: 'Take the copy to Lira, or leave it on the Spire shelf', where: 'lg_shelf', talks: [lira({ label: '"Two sounds. The same one."', reply: '"I could tell you which roof," says Lira. "I won\'t tell you who was under it." She draws the wave for you, both halves, and signs it.', then: step('LS07', 2) })] } ] }),
  Q({ id: 'LS08', name: 'One Spare Key', kind: 'side', blurb: 'The new rota has a line at the bottom in another hand: WHO HAS THE OTHER KEY?', pay: 'Four crowns, three small letters, and your name on a cup.', steps: [
      { text: 'Read the new works rota on the back of the dispatch board', where: 'lg_rota' }, { text: 'Carry the spare key to the Governor\'s room', where: 'lg_hook' }, { text: 'Hang it on the hook outside the round door', where: 'lg_hook' }, { text: 'Tell the night attendant: ring the desk pull at the landing', where: 'lg_pull', talks: [veya({ label: '"It\'s on the outside hook."', reply: '"Good. If you hang it inside again, I\'m sleeping here." She holds out a cup with your name scratched into the tin. "Side archive\'s open. There are three letters in it. They were always for the house."', then: step('LS08', 3) })] } ] }),
];
const sketches = (s: GameState) => ['sk_orchard', 'sk_rota', 'sk_cut'].filter(k => P.marked(s, k)).length;
export const sketchesRead = (s: GameState) => sketches(s) === 3;
const pol = (s: GameState) => policy(s) ?? '';
/** The settlement account, by the way the town settled its Charter (M10). A town with no policy on record gets a plain dated copy. */
export const LETTER: Record<string, string> = { register: 'She hands you a numbered office receipt, stamped twice.', consent: 'She hands you four folded cards, one from each landing.', circuits: 'She hands you an inspection sheet with a second signature under the first.', board: 'She hands you one envelope with three opinions in it.', '': 'She hands you a plain copy with the date on it.' };
export const dayAfter = (s: GameState) => { const d = P.paid(s, 'LG09'); return !!d && G.day(s) > d; };
