# N06: Fenn and the village standalones

N06 covers Fenn Marlow's four stories (FE01–FE04) and the seven standalone village stories (S02–S08). The content is
post-game only, uses `mbx_` ids, and keeps the save key and version. Nothing is published.

## Batch A: Fenn Marlow

Code: `src/sim/charter_fenn.ts`; objects in `src/render/charter.ts`; tests `tests/charter_fenn.test.ts`; browser
route F. Every scene is inside the palisade. Nothing asks the player to hunt, fight, carry a debt or volunteer anyone's
labor, their own included. Fenn makes his own decisions. His help later is one agreed task, not loyalty.

| Object | Where (x, z) | Shown |
|---|---|---|
| The wall crew's slate (later: the agreed supper line) | on the west palisade north of the West Gate (-41.7, 10); stand at (-41.05, 10) | from free play on |
| The crew's food crate, Fenn's pot on it | beside it (-40.85, 12.6); stand at (-40.1, 12.6) | from free play on |
| The split supply crate and its spill (later: iron-pegged crates, or the unloading sign) | the gate yard east of the Watch board (11.5, 31.25); stand at (11.5, 30.6) | from free play on |
| The slate by Fenn's door (the riders' letter, his posted rule) | his cottage's south wall (-39.6, -16.76); stand at (-39.6, -16.2); nobody goes in | from free play on |

| Quest | Objectives | Decision (Fenn's) | Later |
|---|---|---|---|
| FE01 The Supper Nobody Counted | the crew's slate against Bram's meal account; the food crate (a look; nothing eaten or used); what Fenn wants recorded | supper as paid work, priced before the fire, or a written trade for a morning on his roof | the slate's new line; one ration, once |
| FE02 Tracks Around the Trap | the split crate: sheared peg, drag grooves, fox prints round it and none under; the gate's 19:10 entry on the Watch board; the joint shown failing with no lifting | mend the crates and the unloading, leave the fox alone; or unload under the barracks lamp and sweep by dark | the bounty comes down; +4 crowns from the supplier's report fee; a kill is never proof |
| FE03 A Favor with a Price | Sera's, Petch's and Maren's requests, each agreed to; the times from Brannic's work book (40 + 70 + 90 minutes = 3 h 20 a day) | a paid morning window, or a two-a-week rota with "Fenn can say no" | the rule on the contract board and his slate; Petch's account |
| FE04 The Hunt He Declined | the riders' letter (the beat across the Drowned Road, nothing about the hurt); Renn on the deadline and a consenting reserve | Fenn takes the reserve, puts the hunt off with notice, or writes his own terms; asked to choose for him, he declines | the Watch board says who walked the ditch; Fenn agrees one paid tracking task for the hard days |

**Continuity, both orders.**

| Related quest | How the Fenn chain reads it |
|---|---|
| Fenn's lure (base) | Lure given: he hunts again, so the slate credits "one hare". Kept or never done: he hasn't hunted, so it credits "carried a pot". The slate is a record, fixed the first time the story looks; a lure returned later doesn't rewrite it. FE04 reads the lure as it is now. |
| Bakers, coat, well (base) | Not read or written. Bram's account covers the crew's bread only; no pelts are used; FE02's animal is a fox, and no drop or fight is involved. Tested with pelts, a ring, herbs and bread in the pack: untouched. |
| RE02 The Empty Watch | Fenn's west-lane line stays his; there's no lane scene here. |
| RE04 The Order to Rest | A reduced night decided first means Renn can spare nobody, so FE04 offers postponing (always open). A paid reserve, or RE04 undecided, means a reserve consents. RE04 decided after FE04 leaves FE04's record alone. |

**Validation.** `tests/charter_fenn.test.ts`: 8 tests, passing. Three guards were broken on purpose (food eaten by a look,
a reserve always available, a kill counting as evidence); each was caught. Browser route F: 44/44 from the real post-game
save on build `01e186ceeb8eae0c`. FE04's slate gained a line for Fenn's copied answer after that run, and the node suites
cover it. Screenshots F01–F05 in `playcanvas/audit/n06`.

## Batch B: village standalones S02–S05

Code: `src/sim/charter_village.ts`; tests `tests/charter_village.test.ts`; browser route V. None of these has a villain or a
reward beyond the thing put right (the cards say "reward: none"). The recipient role in S05 is Maren; the chapel's
night shelter is hers already (N05).

| Object | Where (x, z) | Shown |
|---|---|---|
| The Tankard chair on Widow Cael's step | by her door, outside (23.45, -0.3); stand at (22.7, -0.3) | until the chair is settled |
| The Wardbreak song sheet (later: the restored verse beneath) | inside the Tankard, on the east wall (-12.17, 10.2); stand at (-12.9, 10.2) | from free play on |
| Sera's awning and rain barrel (later: a gutter, or two diverters) | her door on the store's east side (-21.35, 17.2); stand at (-21.0, 18.4) | from free play on |
| Dorran's grindstone corner, its puddle (gone once fixed) | south of her door (-21.45, 15.0); stand at (-20.8, 15.0) | from free play on |

| Quest | Objectives | Decision | Later |
|---|---|---|---|
| S02 The Chair at Supper | Cael's leave (outside only: nothing needs her interior); Tomlin on the chair; the chalk under the seat, "HEAD OF TABLE", from the wake; how Cael lays her table | wipe the chalk and keep it as a reading chair, or one quiet evening and back to the Tankard. Neither summons anyone | her table seen laid her way; the chair inside or returned with a note |
| S03 The Song with a Missing Verse | Tomlin's and Petch's verses (original words), neither called wrong; the sheet with the repeated line | one joined verse or both as alternatives, both credited; the player only listens | that evening the song is sung, with its words in the log, so it works muted |
| S04 A Window for the Rain | a pail poured over the awning (no rain or weather system needed); two routes paced from the grindstone; Dorran's brackets | a shared gutter with cleaning in turns, or two diverters each cleaned by its own side; the step stays clear in both | the gutter or the lips are seen; the puddle is gone |
| S05 The Parcel That Could Wait | the courier notice; the sealed parcel's manifest (never opened); Maren: the stove damper first, before 18:00 | carry the damper yourself, or Bram on his 07:00 round if he agrees; the framed copy is scheduled | a missed time is moved on, never failed, and the parcel is never lost; the notice is rewritten as urgent (safety) and ceremonial |

**Validation.** `tests/charter_village.test.ts`: 6 tests, passing. Two guards were broken on purpose (the chair read
without leave, a missed time never noticed) and both were caught. The earlier suites caught two wording slips, and both were fixed: Cael's hours, which N04 keeps as "by day", and an objective that said "listen", which the no-sound rule forbids. Browser route V: 40/40 from the real post-game save on build `edd21a14bbf58bfe`, including a missed appointment, a reload, and no item or crown changed. The first screenshots
showed the song sheet buried in the Tankard's wall (the shell is 0.3 m thick, the collider is not). It was moved to the
inner face and rechecked. Screenshots V01–V04 in `playcanvas/audit/n06`.

## Batch C: village standalones S06–S08

Same module (`charter_village.ts`) and test file; browser route W. Pip is given daytime hours for these scenes only
(09:00–18:00, around the square, matching where Pip is by day). No work, home or household is implied.

| Object | Where (x, z) | Shown |
|---|---|---|
| The well's frame post (later: a small bucket and a hip-height hook, or a crank and catch) | the well's west side (-1.15, 0.6); stand at (-1.7, 0.6) | from free play on |
| Vole's watch coat on the Tankard's hearth peg (later: on its own peg by the kegs, or a card on the peg) | the west wall inside (-19.78, 11.6); stand at (-19.1, 11.6) | from free play on |
| The Watch's drill notice (later: a route card beside it) | the back of the contract board (5.6, -4.22); stand at (5.6, -5.2) | from free play on |

| Quest | Objectives | Decision | Later |
|---|---|---|---|
| S06 The Well's Second Bucket | the lift and the one high hook; Petch and Yara on what makes it hard; the new way tried the next morning | a small bucket with a hip-height hook, or a hand crank with a catch and a weekly check. Dorran's big bucket stays | the well shows it; the text says drinking still happens at the well, and the prop gives no water |
| S07 The Coat on the Peg | Vole, on his watch: nobody said; the peg, the empty seat and the warm chimney breast, all looked at without touching the coat | a peg of its own by the kegs, or the hearth peg until noon and then the seat is anyone's; the coat stays his | the coat moves or the card goes up; someone sits in the warm seat |
| S08 A Place on the Noticeboard | leave from the counter; the official notice; Petch: the Watch yard; Pip by day (or Sera, an adult, instead): the little mark is the gate | a short route card, or plain words read at the well on market-day noons by whoever keeps the book; the official text stays up either way | people read the card; Pip or Sera is credited for the gate mark. No flag or line about Pip's home or family |

**Continuity.** The base well quest's state and `wellTainted` are never read or written; tested with the base well done,
and in the browser. The player's coat, the Three Pelts quest's gear, is never touched; tested with it worn. Pip is never
asked after dark and is never needed: Sera can stand in.

**Validation.** `tests/charter_village.test.ts`: 9 tests, passing. Two more guards were broken on purpose (water from the
well prop, the player's coat taken) and both were caught. `tests/charter.test.ts` now records where Pip is by day for its
hours check. Browser route W: 29/29 from the real post-game save on build `9c36d8d8a80bc02b`. Screenshots W01–W04 in
`playcanvas/audit/n06`.

## N06 acceptance

| Requirement | Evidence |
|---|---|
| Post-game only, `mbx_` ids, save key and version unchanged | every quest's `available` requires `C.open` and M01; reload checks in routes F, V and W |
| Each decision shown before it is made; previews change nothing | every quest has previews and a "later" choice; `previewsPure` checks every preview offered |
| No base quest, item or reward altered | lure, coat, bakers and well checked by name; inventories and crowns compared before and after |
| Fixtures labelled | every synthetic state in the tests is marked `FIXTURE` |
| No publication of this content | The live 0.9.9 is candidate 5 (`a81465b`), which predates N02 and has no charter code. `CHARTER.enabled` is on in the branch, so any future publish built from it would include the expansion. That needs an owner decision first. |
