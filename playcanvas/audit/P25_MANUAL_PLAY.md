# P25: Manual play: what was observed, and precise follow-ups

## 0. What this is, and is not

P25 asks for real manual play by a small group of new players (about five), observed, with the results used as directional findings. **That study has not been run.** It needs people this project can recruit and an observer, and this session has neither.

What exists is one observed session: Claude playing the launch build by hand in the owner's Chrome while the owner watched (Day 2–3 of the owner's save, 2026-12-12). Claude is not a new player. It knew the game's code, and it played through screenshots and synthetic keys, not a mouse. So the session is evidence about friction a player can hit. It says nothing about how often players hit it, or how they feel.

The build watched was the play-test build (`3ea5ad8`). The release candidate (`64740bd`, `P24_RELEASE.md`) adds homes for the regions' residents and the planner fixes behind them. It has not been played by hand yet. F5 below was refined with the week evidence gathered for P24.

Section 1 records what was observed. Section 2 interprets it, kept apart. Section 3 has the follow-up prompts. Section 4 is the protocol for the five-player study, ready to run.

## 1. Observations (the watched session, in order)

| Time (game) | What happened | Evidence |
|---|---|---|
| Day 2 14:28 | Loaded the save inside a building. The HUD showed debt 240, paid up until day 7, and the quest "The Wardbreak" with a compass marker. | screenshot |
| 14:35 | Opened the map. Fast travel offered only South Gate and East Gate. | screenshot |
| 14:50 | Walked to the South Gate. A click to look around drew the staff ("You take the staff from your back"); townsfolk reacted. | log |
| 14:55–15:40 | Turned with the arrow keys (found by reading the code; not shown in the game). Walked into a tree. | screenshots |
| 15:42 | Two dark four-legged creatures with glowing eyes at the left edge of view. On turning, nothing within 30 m. Health 45/100. | screenshot, state query |
| 15:47 | "You go down hard. A watchman finds you at dawn and charges for the cart (−12 crowns)." No cause given. | log |
| Day 3 07:09 | Woke at home. Dehydrated ("mana will not refill"), hygiene 19%, bladder high, stress 81. | HUD |
| 07:29 | Pack: revolver 0/6, reserve 0, but two boxes of six rounds in the pack. The weapon slot showed "0/12". R loaded 6. | screenshots |
| 08:19–08:35 | Stood 3 m from the town well's centre on its far side; no "Drink" prompt. | state query: radius 1.6, closest stand 2.95 |
| 08:45 | "You don't make it. Nobody saw. You will remember anyway." | log |
| 08:46 on | Handed control to the auto-play bot: it drank, used the privy, washed, bought rounds and bread, and took the ledger shift within 40 game minutes. | screenshots |

## 2. Interpretation (directional only)

- A player can lose a fight to attackers they never see, and then can't learn what happened. (The 15:42–15:47 window.)
- The well's interaction point sat on one side of its rim, which made it look broken.
- Several needs turned urgent together on the first morning back. With slow movement, one became an accident.
- The ammunition display used three numbers that disagreed (slot "0/12", pack "0/6 · 12 lead", reserve 0).
- Keyboard turning existed but was undiscoverable.

None of this measures fun or frequency.

## 3. Follow-up prompts

Fixed in the QoL batch (`playcanvas/audit/QOL_BATCH.md`), with replayable tests:
- interaction reach (`tests/qol.test.ts`, browser `wellFarSide`)
- collapse recap (`collapseRecap`)
- hit direction (`hitFromRight`)
- keyboard look and auto-walk (`autoWalkAndLook`)
- two centre lines (`twoCentreLines`)

The prompts below are still open. Each is narrow and replayable. Balance and story changes are marked as such and kept apart.

### F1. Ammunition display disagrees with itself (routine fix)
- **Trigger:** a save with the revolver at 0/6, reserve 0, and two "Revolver rounds ×6" boxes in the pack (the owner's Day 3 save).
- **Current:** the weapon slot reads "0/12", the pack header "0/6 · 12 lead", and the reserve is 0 until R is pressed.
- **Expected:** one consistent pair of numbers everywhere, loaded / available. Boxes in the pack count as available, and R loads from them.
- **Files:** `src/ui/hud.ts` (weapon slots), the pack view in `src/main.ts` (`openInventory`), `src/sim/state.ts` (ammo).
- **Constraints:** no change to how many rounds exist or to reload timing.
- **Acceptance:** a headless test reads the three displays from one state and requires them to agree, and a browser fixture loads 6 from the boxes.

### F2. Fast travel only to the two gates (routine fix; owner to confirm scope)
- **Trigger:** open the map in Millbrook.
- **Current:** "Walk to a place you know" lists South Gate and East Gate only. Discovered cairns are listed only once found.
- **Expected (proposal):** also "walk to the active quest's place" when it is a known place, with the same time and needs cost as walking now.
- **Files:** the map modal in `src/main.ts` (`openMap`); quest `where` fields in `src/sim/story.ts`.
- **Constraints:** no free time; no travel into dungeons or across a locked gate.
- **Acceptance:** a fixture with an active quest at a discovered place shows the entry; travel costs the same minutes as the existing gate entries per metre.

### F3. Drawn weapon alarms the town after an accidental click (routine fix)
- **Trigger:** click once in town with weapons holstered.
- **Current:** the staff is drawn and the townsfolk react.
- **Expected (proposal):** the first click in town draws nothing. Drawing in town needs the holster key or a second click within 1 s.
- **Files:** `src/main.ts` (attack press while `holstered`, `toggleHolster`).
- **Constraints:** no change outside towns or in combat.
- **Acceptance:** fixtures for a single click in town (stays holstered) and two clicks (draws).

### F4. Urgent needs and the first morning (balance: owner decision, QoL items 4 and 5)
- **Trigger:** the owner's Day 3 morning after a collapse: thirst, bladder, hygiene and stress all urgent at once.
- **Options:**
  - an icon per need with 3–4 severity steps;
  - a compass marker to the nearest privy or well once a need turns urgent;
  - a gentler collapse wake-up (needs partly restored).
- **Files:** `src/sim/feed.ts` (survival lines), `src/sim/state.ts` (`collapse`), `src/ui/hud.ts`.
- **Acceptance:** to be written once the owner picks an option. Recommendation: the icons and markers first, since they change no numbers.

### F5. Source walkers stuck on fixed `via` legs (routine fix; pre-existing)
- **Trigger:** a region week (`WEEK_REGION=east|west|south node playcanvas/tests/week.cjs 61 7`) on any build.
- **Current:** in the east, Tamsin, Dace, Oskar, Mags and Merrin lose access to their source stops: Tamsin 9,222 minutes in a week, Mags 3,859. On the coast, Old Treloar stands at (79.6, 340.4) on Gullhaven's quay for days. The failures are identical, line for line, on the build before P21 (`evidence/p2x/coverage-*-61-base.json`): 151 in the east, 299 in the west, 194 on the coast.
- **Cause:** their stops use fixed `via` waypoints, and those legs meet walls. P12's detour router covers only Millbrook's floor and never applies to `via` legs. It only shows while the player is near: within 75 m (`Townsfolk.update`, `far`) a walker steps with collisions, and `walk()` swaps between a side heading and the straight one, so it never returns null, `stuckT` never grows and the walker never steps through. Further away it walks straight through everything. The week harness keeps the player in the region's square all week, so it sees this at its worst. A player standing nearby sees the same.
- **Expected:** every source stop reached within its walk allowance.
- **Files:** `src/render/npcs.ts` (`viaQ`, `Townsfolk.router`), `src/sim/nav.ts` (`detourVia`), `src/main.ts` (`Townsfolk.router`).
- **Constraints:** a clear straight leg is walked exactly as before; only a leg that meets a wall is detoured, on the floor that holds both ends.
- **Acceptance:** the east week's lost access for those five falls to 0 or to an explained remainder (Mags on the open road between floors), and Millbrook's P12 week report is unchanged.

- **Status, 13 Dec 2026: mostly fixed.**
  - `Townsfolk.update` now also counts a walker as stuck when it has not got 0.25 m closer to its target in 2 seconds. Such a walker walks straight on through, the same way the source walker already did when `walk()` gave up. Life residents (`noGhost`) and walkers holding back (`holdAt`) are excluded.
  - Test: `tests/walker.test.ts`, "F5: a walker on its source's own via leg into a wall…" fails before the change and passes after.
  - Week, seed 61: failures for walkers on source schedules went from 151 to 46 in the east, 299 to 82 in the west and 194 to 15 on the coast. Millbrook stays at 0, and the regions' 29 residents with a home miss nothing.
  - What is left are late arrivals: some source schedules give less time than the walk takes at the walker's speed, for example Old Treloar's 119 m against a 102-minute allowance. The source's timetable would have to change.

### F6. The 37 residents without a household (narrative: owner decisions)
- O1–O3 (Millbrook), D21-1…5, D22-1…4 and D23-1…2 in the P12, P21, P22 and P23 reports.
- Each needs a decision before code: who sleeps where, and whether a public room gets a back room.

### F7. Fear and the Story bot (balance: owner decision)
- With fear on, seed 102 lost once (day 36) and finished once (day 41). Off, it finished on day 23 (`playcanvas/audit/P15_P16_MATCHED.md`).
- Recheck with ten more seeds before the public build.

## 4. Protocol for the five-player study (ready to run)

**Setup.** The launch build, a fresh save, keyboard and mouse, sound on. One observer takes notes and does not help unless the player is stuck for 3 minutes. No analytics are uploaded.

**Tasks** (read aloud one at a time; stop each at 15 minutes):

1. Tell me what you owe, to whom, and by when.
2. Look after yourself at home: eat, drink, wash, use the privy. Then earn some money.
3. Get ready to go out of town for a fight: what would you take?
4. Find someone who has work for you, and say what they want.
5. (Observer spawns a hound pack at a distance.) Tell me what the animals are doing and why.

**Record per task:** done or not, time, the moments of confusion (quote the player), resources lost, interruptions they did not want, and anything about keyboard focus, text size, auto-play takeover, motion or audio comfort.

**Afterwards, ask:**
- What was the hardest moment?
- What did you expect to happen that didn't?
- Was there anything you couldn't read or hear?
- Would you play another day? Why?

**Report:** one line per finding, observation first and interpretation second. A finding seen by one player is "seen once", not a rate. Each accepted fix becomes a prompt in the section 3 format.
