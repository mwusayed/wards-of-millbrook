# Player guide

*Checked against the code at the revision in [Versions](../dev/VERSIONS.md). Where a number is quoted, the file it comes
from is named so it can be re-checked.*

## What the game is

You are a hedge-mage and sell-sword living alone in a small stone house at the edge of **Millbrook**. You owe
**Aldric Voss**, the Tower's master, 300 crowns. The game is about keeping your body going while you earn: honest
ledger shifts at the Counting House, or contracts in the **Whispering Vale** and the regions beyond it. Underneath runs a
story about the town's wards, two ward-stones (the **Ember** and the **Censer**) and where you choose to put them.

- **Your body is the difficulty.** Eight needs (calories, water, bladder, bowel, hygiene, comfort, fatigue, stress) run in
  real units and fall or rise with time and effort (`src/sim/balance.ts` `START_NEEDS`, `NEED_MODIFIERS`). Neglect
  weakens you; magic costs calories and its regeneration drinks water.
- **Everything is a place.** You eat at a table, wash at the basin, sleep in the bed, use the privy; nothing happens from
  a menu except the pack.
- **Carrying a load.** In the local build, switch to third person while holding the strongbox or bell. Stop or turn in place. Both arms stay raised and your feet follow the turn.
- **A week has an instalment.** 60 crowns are due every 7 days (`INSTALMENT`); a missed one adds 15 (`MISSED_INSTALMENT_PENALTY`); two missed and the debt is called and the game ends (`MISSES_TO_GAMEOVER`).
- **One game minute passes per real second** (`src/sim/state.ts` `tick`).

## Starting
Open the game (locally, see the [build guide](../dev/BUILD.md); the public build is listed in [Versions](../dev/VERSIONS.md)).
The title screen offers **New game** (with a difficulty), **Continue** (the autosave) and **Load game** (three slots).
Press **Sync mouse** (or click into the view) so the mouse turns it. In a preview that will not give up the mouse, the view follows the pointer and keeps turning at the edges; Esc frees it.

## Controls
The defaults below are read from `src/render/settings.ts` (`DEFAULT_BINDINGS`); every one of them can be changed in
**Settings → Controls**. *(The root README's older list says "1–4 carbine and spells"; the game now has six slots.)*

| Action | Key | | Action | Key |
|---|---|---|---|---|
| Move | W A S D | | Use / talk / take | E |
| Run (hold, or toggle in Settings) | Left Shift | | Reload | R |
| Jump | Space | | Melee strike | F (or right click) |
| Dodge step | C | | Holster / draw | H |
| Auto-walk on/off | X | | First / third person | V |
| Keyboard look | Arrow keys | | Eat a loaf | Q |
| Fire / cast | Left click | | Pack | Tab |
| Revolver | 1 | | Journal | J |
| Firebolt / Frost Shard / Stone Ward | 2 / 3 / 4 | | Map | M |
| Mend / Spark | 5 / 6 | | Lantern | L |
| Pause menu (save, load, settings) | Esc | | Auto Play on/off · next mode | ] · [ (Shift+[ goes back) |
| Rain fork out / away (once you have it) | B | | Its techniques | 1 to 6 while it is out |

**On a phone or tablet,** and with a **game controller**, the controls are in [Playing on a phone or tablet](MOBILE.md).

With a panel open, **Tab** moves between its buttons, **Enter** presses one and **Esc** closes it.

## The screen and the menus
- **HUD:** health and wounds, stamina, mana, the eight needs, the clock and day, crowns and the debt line, the tracked
  objective with its compass, and the log. Once you owe nothing it says
  "Debt cleared".
- **Journal (J):** active quests with the current objective, finished quests and their outcomes.
- **Map (M):** a close-up of Millbrook, the Vale, and a sheet for each region you have reached; where you are, the places you have reached, and **walk to a place you know** (time passes as if you walked).
- **Pack (Tab):** items, weight, use and drop.
- **Talk window:** opened with E facing a person. Story choices, services (shops, the smith, the debt clerk) and small
  talk. A choice marked **(final)** asks a second time before it counts; nothing final is ever pressed for you.

## Getting around
Millbrook sits in the Whispering Vale. Roads lead out through gates: east to **Brookfield** and **Ashford**, west to
**Fernhollow**, and south down the **Saltway** to **Gullhaven** once the rockfall in the **Salt Gap** has been blasted
open (Dorran sells the charge). Places count as known once you have walked there. Two dungeons lie under the Old Mill
and the Sunken Chapel. At a shared home, a resident may wait beside the doorway for someone to pass.
The [world guide](../reference/WORLD.md) has the full map.

## Keeping alive
Eat, drink, wash, rest and use the privy at their stations; the HUD warns when a need is strained or critical. A
**collapse** (from exhaustion, injury or neglect) sends you home to wake the next morning, costs a fee in crowns (by
difficulty; none with the strongbox upgrade) and raises stress (`src/sim/state.ts` `collapse`). Wounds are separate from
health: they cap your maximum health until treated.

## Fighting
The revolver and five spells (`src/sim/balance.ts` `SPELLS`): **Firebolt** (22 damage and burning, 8 mana, 25 kcal),
**Frost Shard** (13 and a 3 s slow), **Stone Ward** (absorbs 30 for 12 s), **Mend** (28 health over a breath, does not
close wounds) and **Spark** (chains to three enemies; taught by Lira Voss). Melee is always there. Enemies telegraph
before they strike; packs flank and call for help, and the hurt ones flee or take cover.

## Work and money
- **Ledger shifts** at the Counting House: real bookkeeping (debit or credit per document); errors raise the boss's attention.
- **Contracts** from the board in the square (and the west and coast posts): sweeps, courier letters and recoveries.
- **Shops and services:** the market, Bram's bakery, Dorran the smith, the debt clerk, savings at the Millbrook Trust.
- **After the ending**, the Charter adds four kinds of repeatable public work (repairs, deliveries, hazard reports and
  inspections), each paid once on completion ([stories: work](../reference/stories/charter-work.md)).

## Endings
The main story ends with Aldric Voss's verdict, which depends on where the two ward-stones went (`aldricVerdict` in
`src/sim/story.ts`): both to the Tower, both to the Chapel, both kept in your staff, or one each. Paying the debt off
in full also wins the house. Two missed instalments end the game. After the true ending you can **continue** into free
play, where **The Charter of the Living** begins, and after it **The Weight of Rain** (see the [walkthrough](WALKTHROUGH.md)).
An ending stays on the screen until you answer it. Its last page can also load a saved game.

## Saving and loading
The game saves by itself (*Continue* on the title screen): every game hour, after a sleep or a shift, and when you leave the page. **Esc → Save game** writes one of three slots; **Load game** (from the
title or Esc) restores one. *Save to a file* on the same page puts all of them in one file, and *Bring in a file* reads it on another device or browser. Saves stay in your browser's storage under `wards-of-millbrook-save-v1`; the Charter uses
the same save.

## Auto Play
Press **]** to hand the game to Auto Play and **]** again to take it back (it lets go of every key at once). **[** cycles
its mode: **Story** (the quest chain; after the ending, the Charter's main line and then The Weight of Rain), **Side Stories**, **Fortune** (coin and
supplies), **Self-care** (food, water, rest, wounds) and **Explore**. It plays only through the same keys and buttons you
use, and it never makes a final choice for you: when a story reaches one it walks to the person (or the place), says
"Waiting for you: …" and waits. Make the choice yourself, then press **]** to hand back. You can open the map, the journal, the pack or the pause menu while it plays: the world waits until you close them. From 0.11.0 the ▷ strip does the same with a mouse or a finger, and can walk you to a place or see to your needs and then stop. How it decides:
[Auto Play reference](../reference/AUTOPLAY.md).
