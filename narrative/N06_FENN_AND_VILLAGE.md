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
