# Changelog

## Unreleased (development branch `playcanvas-port`)

**0.11.0 (25 Dec 2026): phones and tablets.** The whole game by touch, and Auto Play on a phone. How to: [Playing on a phone or tablet](player/MOBILE.md).
- **Touch controls.** A stick that appears under your thumb, a view you swipe, a weapon ring, and buttons that show only when they do something.
  Left-handed, four sizes, and every button can be moved while the game waits. Aiming help and lock-on can be turned off.
- **The screen is laid out for thumbs,** sideways and upright, clear of the notch. Every panel fits, with buttons big enough for a finger. Text size, high contrast and how
  solid the HUD looks are new settings on every device. One set to reduced motion starts with a still camera.
- **Auto Play in your hand.** A strip shows what it is doing. Touch a control and the body is yours at once; tap Carry on to give it back. New for everyone:
  *Walk me to*, *Look after me*, *Earn the instalment*, and fights handed to you.
- **You can look while it plays.** The map, journal, pack and pause menu used to shut again the moment you opened them. Now they stay open, the
  world waits, and Auto Play goes on when you close them. On a computer too.
- **Auto Play no longer decides who gets the ward-stones,** or answers Fenn's lure, unless you tell it to.
- **Auto Play keeps its feet in the Brake Hall.** It steps across a charge, not along it, lets the shields do their work, and waits for the ox to pass.
  Before, it could be hurt so badly there that it stopped.
- **Installable.** An icon of its own, plays without a network, and updates only when you ask. Saves go out to a file and in again.
- **The phone's Back button** shuts what is in front, or pauses. From the pause menu it leaves, with the game saved.
- **Leaving is safe.** When a phone hides the game it is saved and paused. If the graphics are taken away it saves, says so and picks up again.
- **Lighter drawing.** About half the draws for the same picture. Six quality settings, and a resolution that follows the frame rate.
- **Game controllers,** in play and in every panel, on any device. Ones the browser does not recognise are left alone, and Settings says so.
- **Not yet tried on a real phone.** See the [compatibility report](qa/MOBILE-COMPATIBILITY.md).

**Fixed in the game around it (0.11.0).**
- **An ending shut with Esc left the game standing still,** with nothing to press. It now waits for your answer, and offers *Load game* beside a new life.
- **Esc closed a panel without finishing it.** Leaving the town ledger that way left you stuck at the desk, a chest was not saved, and a panel inside a panel would not close.
- A panel opened and shut in the same instant, as Auto Play can do, could leave you at the pause menu. One shut as another opened could keep
  the mouse, so nothing in the second could be clicked.
- The last row of buttons in the pack ran under its tiles.
- The prompt said E even if you had moved Use to another key.
- The frame monitor (F3) could show no draws, or several frames' worth.

**0.10.1 (24 Dec 2026).** The title screen announces The Weight of Rain. Nothing else changed.

**0.10.0 (24 Dec 2026): The Weight of Rain.** A new chapter. It opens in your kitchen the morning after the Charter closes.
- **Ten main jobs and eight side stories** under the Old Mill: a brake hall, a glass orchard, a weather loft, a wage vault, a street of
  hanging houses and the governor that turns the rain. They pay 82 crowns in all, once. Two permanent choices are shown in full and ask twice.
- **The rain fork (B)** and six techniques: Sounding, Haul, Return Plate, Rime Rail, Crosswind and Peal. None is needed to finish.
- **Twelve machines to work by hand,** each with three free hints on the room's sketch (M).
- **Old machinery at work.** Eight kinds, and all of them can be stopped by their own levers without a blow.
- **Afterwards:** a paid round and a brake watch, at most 11 crowns a day, and small events on a three-day calendar.
- **Auto Play** knows the way in Story mode. It works every machine by hand, strikes nobody, and hands you both permanent choices.

**Fixed in the game around it (0.10.0).**
- Falling fast onto the top of a crate or a wall could leave you inside it. You now land on it.
- Esc closing a panel could open the pause menu a moment later.
- **Tab** goes round the buttons of any open panel and stays in it, so every panel can be used without a mouse.
- In a small window, or with a large HUD, spoken lines ran under the quest box. They now sit clear of it and of the prompt.
- In windows taller than 700 pixels the K of *Millbrook* was cut off in the title.

**0.9.14 (23 Dec 2026), the public build: a Sync mouse button.** Some pages, such as the preview in a chat app, do not let a game take the mouse, so
the pointer moved but the view did not turn. A **Sync mouse** button now sits in the middle of the screen whenever the mouse is not steering.
Where the browser allows it, the mouse is captured as before; where it does not, the view follows the pointer and keeps turning while the
pointer is held at an edge. Esc frees the pointer. Settings → Mouse → Steering can choose this by hand. The click that syncs the mouse no
longer fires the gun, and the title says so when a page cannot keep saves.

**0.9.13 (23 Dec 2026), polish.**
- **Nothing in the HUD covers anything else,** at any window size or HUD-size setting. The log used to hide the last spell slot in a
  laptop window, and the vitals ran under the hotbar in a small one. News, log, compass and bars are readable against a bright sky.
- **The map is readable.** *Millbrook* has its own close-up with every building named; *The Vale* is the country south of it. Sheets
  open on where you stand, use the whole window, and are drawn at the screen's own sharpness. A quest beyond the sheet is held at its edge.
- **Chimneys smoke** when a fire is lit: homes while someone is up, the bakery from four, smithies and inns in their hours. Millbrook has
  chimneys now, and those in the regions stand clear of the roof ridge.
- **A cleared debt stays cleared.** Nobody mentions it any more, the menu, save list and Counting House say so, and the last week never
  asks for more than is owed.
- **Work orders have readable numbers** (W-1, C-1, H-1, I-1) in place of internal codes.
- The title shows the town without the player's arm and gun floating in front of it, and announces the Charter of the Living.
- Arriving somewhere new shows one message, not two.

**0.9.12 (23 Dec 2026):** the clock card says "Debt cleared" once it is, instead of "60 more due".

**0.9.11 candidate (22 Dec 2026).** Evidence: [test records](dev/TESTS.md#0911-candidate-22-december-2026), [requirement matrix](dev/REQUIREMENTS.md).
- **Fixed a permanent softlock in the Charter's main story.** *The Unpaid Hour* (M02) and *A Remedy and a Rumor* both kept their
  evidence as `timeline`. Asking Maren first meant the shift could never be pinned up, and nothing after M02 could start; the
  other way round, the remedy story skipped Maren. Each has its own id now. Old saves carry on, stuck ones included.
- **Dungeon waystones are no longer a death trap** (also in the public 0.9.9). Waking in the chapel, the mill or the mine with 30–45 health
  beside the enemy that felled you could repeat every few seconds, losing a day and gaining a wound each time. Falling again within a
  minute now takes you home. The collapse also runs once; it used to play twice.
- **A frightened enemy finds its way home.** It used to push at a wall for the rest of the fight (also in the public 0.9.9).
- **E speaks to the person you are facing,** not merely the nearest (Aldric and Lira stand side by side).
- **The title menu fits a short window.** *How to play* and *Credits* were off-screen with no way to scroll. The title shows
  the real version; it had said v0.9.3 since November.
- Two internal quest codes no longer appear in dialogue and reward text.
- **Auto Play plays the Charter from M01 to M12,** leaving every one-way choice to the player. It now asks for the next main
  quest itself, comes back to a step that opens at set hours, and stops saying it is waiting once you have chosen.
- The loader gives up after 60 seconds, rejects a bad download, and offers a reload button.

- Clear movement usually skips the full collision scan. Contacts still use the original collision order.
- Third-person carriers now keep both arms braced while standing or turning. Held weapons are put away during the carry pose.
- The PlayCanvas bridge compares transforms at source precision so stationary meshes avoid redundant updates.
**Playtest, navigation and documentation pass (Dec 2026).** Records: [test records](dev/TESTS.md#playtest-pass-december-2026).
- **Townsfolk:** walkers on source schedules now go round walls on their own via legs in Ashford, Fernhollow and
  Gullhaven, instead of walking through them in view (detours used to be asked of the Millbrook floor only).
- Mags and Treloar follow their return roads. Fernhollow now covers Osric’s fishing spot and Cadoc’s road approach.
- Residents waiting outside a shared home reserve separate places within the walk grid. When the planner refuses a
  walk, the resident retries after three seconds. A locked entrance stays locked.
- Short routes within one grid cell retain their actual length. Auto Play keeps a waypoint for a short walk and
  respects blocked corners when it shortens longer paths.
- The browser test driver now waits for Self-care to finish a menu and can resume a paused walk.
- **Auto Play:**
  - Story mode follows the Charter's main line after the ending.
  - It walks to the person (or the place) at a one-way choice, says "Waiting for you", and never presses it.
  - It stops repeating a use that changes nothing (e.g. *Widow Cael's Ring*) and looks nearby instead.
  - It can now walk in Ashford, Fernhollow and Gullhaven and on the roads to them.
- **Quest data:** `Stage.decision` marks stages that only a commitment ends. No content changed.
- **Developer tools:**
  - playtest harnesses (`playcanvas/tests/playtest/`), a geometry dump, a navmesh pilot (`tests/navmesh-pilot/`,
    dev-only `recast-navigation` 0.44.0), generated story records, and a docs coverage check;
  - the `millbrook-docs` project skill and the docs index (`docs/README.md`).
- **Compatibility:** save key and format unchanged; no migration.
- **Known issues:**
  - after the debt is cleared, the HUD's debt line still reads "60 more due" (as in the original; wording pending the
    owner);
  - the K03 work yard lies in hound country (placement pending the owner);
  - no alternate delivery routes;
  - the E03 Ashford household is a letter on the board.

**The Charter of the Living** (N00–N11, 19–20 Dec 2026, not published): 60 quests after the true ending. Records:
[`narrative/N11_HANDOVER.md`](../narrative/N11_HANDOVER.md) and [story catalogue](reference/STORIES.md).

**The P pack** (P00–P25, 3–13 Dec 2026), published as PlayCanvas 0.9.5–0.9.9 (0.9.9, build 804814, was public until 23 Dec):
Auto Play rebuilt with five modes, homes and daily life for every resident, town navigation, enemy senses, calls,
cover and packs, animal habits, window lights, quality-of-life batch, regional residents, and the release work.
Records: [`playcanvas/audit/`](../playcanvas/audit/) (P24_RELEASE.md for builds), [versions](dev/VERSIONS.md).

## P1 (in review, 25 Nov 2026) — the fixed 30 Hz clock
Groundwork for the practice mode (Design A). Full record: `docs/ai/P1-record.md`; evidence: `docs/ai/evidence/P1/`.
- **One clock:** the game simulates in fixed 1/30 s ticks (`stepSim`); frames run up to 4 ticks and draw the player
  and enemies between them. A long frame slows the game instead of jumping it.
- **Gameplay off the wall clock:** the melee hit (now 5 ticks, 167 ms), quick-eat, station finishes, the collapse,
  travel, dungeon doors, the coach, the mine lift, the case file and the ledger shift wait on game ticks. **Menus now
  stop all game time**, including NPCs and pending actions.
- **Seeded randomness:** enemy strafing, wandering, aim, line-of-sight timing, spawn scatter, boss attack picks and
  shot spread draw from a saved stream; flavour text has its own. Loot is unchanged (identical sequence).
- **Deterministic aim:** shots and spells aim from the camera position computed from game state, not the smoothed
  rendered camera.
- **Fixes found by replaying:** loading a save ran the story check before your position was restored (a save could
  pick up a discovery and XP from wherever you stood before loading); the feed's line gap leaked across loads; the
  moonpetal night check and the game-over screen depended on the drawn frame.
- **Tools:** `scripts/replay.cjs` (record, play, verify across 30/60/144 fps and irregular frames, first divergence,
  header check, 3 x 3 x 10,000-tick matrix), `scripts/p1-verify.cjs`, `scripts/melee-regress.cjs`,
  `scripts/save-compat.cjs`. 110 rules tests. Browser suites now advance the game clock while they wait.
- Version metadata set to 0.9.4. Save format unchanged (v5); P1 data rides in the save's `extra.p1`.

## v0.9.3 — The Saltway Coast (24 Nov 2026)
The fourth region is wired into the live game and switched on (`FEATURES.coast = true`). Builds on Codex's v0.9.2
Salt Gap preview.
- **The Salt Gap:** Dorran sells one charge (his counter before the quest, the quest line during it); kneel to set
  it, an 8 s fuse with sparks, a blast that shakes the camera, throws dust and hurts by distance (40 / 15 / 0);
  the boulders and collider go. A mid-fuse save relights the fuse. Fixed: a new game after loading an open gap
  left the boulders invisible behind an invisible wall.
- **The tide in play:** the sea rises and falls; the near flats are waded while the water is on them; a warning
  half an hour before the far flats flood; the returning water carries you ashore. Far mussel beds at low water only.
- **Gullhaven and the coast:** every interaction works: the Anchor and Gull (kitchen and beds), the chandlery, the
  fish auction, the slipway, the sea chapel's blessing, the notice post (and Bree's harbour notices), sea fishing
  off the breakwater, the town pump, the tide board, the keeper's log, the shrine, the milestone, mussels and
  samphire. Coast NPCs offer their services in conversation.
- **Discovery, map, travel, music:** seven coast places and four cairns are discovered by walking; the map's coast
  sheet marks them and the wreck; walk-to entries for each; the coast has its own music zones and HUD region names.
- **Enemies:** smugglers, pistoleers and crab packs hold the coast's four sites each morning once the gap is open;
  crabs drop crab meat, cove men coin, salt fish and cartridges.
- **The Sea Cave and the Wreck-Mother:** the grille opens with Marrow's key; guards in the store; the Merry Wren's
  cargo and strongbox; the boss wakes from the pool with a boss bar, front armour and belly window, crab calls at
  75% and 35%, the six-second flood at half health with wading off the platforms, charges between platforms.
  Leaving or collapsing resets her; saves inside the cave restore inside; once she is dead the grotto stays calm.
- **Quests:** all five coast quests are open: The Salt Gap, False Lights (all three fates for Collector Marrow),
  Mussels and Samphire, The Merry Wren's Bell (carried at a walk, shown in your arms, hung in the chapel), The
  Keeper's Oil. Quest props (the bell on the wreck, the red lantern, the chapel bell) follow the story.
- **Fixes along the way:** sea boots now also wade the ford and the marsh, as their description says; finished
  Westmarch and coast notices pointed to the Ashford Lodge for pay instead of their own post.
- **Tests:** 102 rules tests (5 new); new browser suite `scripts/smoke7.cjs` (48 checks, every saltway.md §8
  criterion); `dev/bench93.cjs` adds twelve coast views and two cave views to the budget run.




## v0.9.1 — Reloads and seats (22 Nov 2026)
- Reloads for the long guns redone: the gun comes down into view with both hands on it, and the left hand carries
  a visible round to the gun for each one loaded. Carbine: rounds through the loading gate, then the lever.
  Scattergun: the barrels break open, two shells out, two in, snapped shut. Long rifle: bolt up and back, rounds
  pressed in from above, bolt home.
- Townsfolk sit properly: anyone with a seated stop by a bench now sits on it, facing out (Old Petch in the
  square was sitting in the air beside his bench); every other seated stop gets a stool under it; people at a
  table, desk or counter face it and are pulled up close enough to reach it.
- Checks: rules 97, smoke6 22, smoke 14, smoke5 40, NPC route check 301 stops clear.

## v0.9 — Arms and the Title (22 Nov 2026)
- **Title screen**: the live world turns behind it (Millbrook at late afternoon); Continue, New game, Load, Settings,
  How to play, Credits, and a "New in" card. The HUD stays hidden until you start.
- **Four firearms**: the service revolver, the Hale lever carbine, the new Breaker scattergun (eight pellets,
  close range) and the new Spire long rifle (88 damage, slow, very accurate), each with its own ammunition, first-
  and third-person models, recoil and sounds. Take up any gun you own from the pack; the others hang on your back.
- **Silvered cartridges**: ×1.6 against the dead; choose to load them first.
- **Hale & Daughter's armoury**: the guns on a rack with stat bars, ammunition by one or five boxes, gunsmithing,
  selling. Shells and silver also at the Lodge and in Fernhollow.
- **Grid pack**: sized tiles, filters, weight bar, item detail, arms column.
- Fixed: conversation reactions from v0.7 and v0.8 (the crown, the engine, the toll, charms, the carbine) never
  showed, because they were missing from the priority order. Four Eastern Reach townsfolk no longer stand inside
  tables.
- Under the hood: the Saltway Coast (v1.0) rules, region, sea cave, boss, crabs, smugglers and 12 people are in
  the build but switched off (`FEATURES.coast`).

**Verified**: 97 rules tests; the new arms and title browser suite (22 checks, `scripts/smoke6.cjs`); every earlier
suite; budgets. Evidence: `docs/qa/evidence/v0.9/`.

## v0.8 — 22 Nov 2026 — The Westmarch
Waiz asked for more of the same: more areas, towns, people, items and places, built to the new workflow (spec first in `docs/gdd/westmarch.md`, then rules, world, interface, wiring, tests and evidence).

**The Westmarch (new region, west of Millbrook)**
- Millbrook's **West Gate**, barred for nine years, opens through a quest. Beyond it: the **Heath Road** over purple heather and gorse, a fallen milestone, and Wynn Calder's sheep fold.
- **The Smeaths' clamp**: a charcoal burners' camp in a birch copse, three smoking earth clamps, turf huts and a fire to warm yourself at.
- **The Barrow Downs**: five long barrows, the **Ring of Nine** standing stones, Master Vane's dig at a barrow he broke open, and King Orm's great mound with its stone door.
- **Fernhollow**, a lake village on **Lake Hallow**: a green with a maypole, the Heron and Reed inn, the headwoman's longhouse, a smithy, a smokehouse, a boatwright's slipway with a half-built boat, a jetty out over the water, an island with a ruined tower in the mist.
- **The reed marsh** south of the village: black pools, reeds, a boardwalk causeway, and the old causeway post.
- **15 new people** with daily routes, conversations and services, including the barrow-warden who walks to the stones every afternoon and keeps vigil at night.
- The map has a third sheet, the Westmarch; new places can be walked back to.

**New story: The King Under the Hill**
- *The Sealed Gate*: get Captain Renn's key, unbar the West Gate, walk to Fernhollow.
- *The King Under the Hill*: the barrow-warden, a bronze key that Vane took (buy it, talk him round, or lean on him), Gammer Thrush's rowan ward, the **Barrow of King Orm**: an antechamber whose dead rise as you pass, the **Hall of Kings** (three braziers to light, with a lantern or a Firebolt, before the inner slab sinks), and the burial chamber.
- **King Orm, the Barrow-King**: a wide sweep (step back) and a long cleave (step aside), and he calls the dead at 70% and 40%. Below half health **every fire in the chamber goes out**: in the dark he is hard to hurt, and he walks to the braziers and breathes them out. Relight them to hurt him.
- At his bier you decide the **Crown of Orm**: return it (the barrow is sealed and the dead mostly stop walking), sell it to Vane (200 crowns, Fernhollow turns cold), or keep it (Orm's circlet: stronger at night, more stress).
- Side stories: *Smoke on the Heath* (free Gorse Smeath from the grave-lights at the Ring of Nine), *Old Grandmother* (land a Hallow pike for Old Osric), *The Drowned Road* (what Liss Teague's betrothed left on the causeway post).

**New enemies, with their own animation**
- **Barrow wights** claw their way up out of the ground, lurch on a dragging leg, and chop two-handed. Their blows bring *grave-chill* (stamina and comfort drain). Fire hurts them most; frost hardly at all.
- **Grave-lights** float and weave toward you, swell, and burst. A burst light is gone with no reward: shoot it first (Spark does double).
- At night the Downs fill with them, and the drowned walk the marsh; at dawn they sink back into the ground. What walks depends on what became of the crown.

**Items and activities**: lake perch and Hallow pike (fish from the jetty or the marsh boardwalk), heather and bilberries to gather, fried perch, pike pie, bilberry cake (*Night eyes*: see further at night) and heather tea (*Grounded*: no grave-chill); the rowan-sprig charm, the hag stone and Orm's circlet; barrow gold (Vane pays best, the warden disapproves); fen waders (wade the ford and the marsh at full speed). New traders: Ebba Rook's smokehouse, Gammer Thrush, Tobin Crake's smithy and gun bench, Marra Quill's slipway, the Smeaths' stores, and Vane. A Fernhollow faction, its own notice post with Westmarch contracts and a bounty every third day.

**Accessibility**: a *Camera motion* setting (full, reduced, none: head bob, shake and recoil kick) and *Run: press to toggle*.

**Fixes and technology**
- **Every character and animal is now one skinned mesh** instead of ~24 separate parts (ADR-017). The bench had
  measured up to 828 draw calls in Ashford's market; the worst view anywhere outdoors is now 371, inside the 400
  budget. The animation is unchanged: the same joints drive the new skins.
- Lamp glass and lit windows share materials and are batched with the town; farm animals beyond the fog are no
  longer drawn.
- The last two mid-game shader compiles are gone: the first-person muzzle-flash light no longer changes the light
  count, and the shadow programs for every enemy, boss and instanced caster are compiled at load (ADR-018).
- Static batching now also merges wholly static groups (stalls, huts, hulls, barrows), not only loose meshes.
- Two river fishing spots faced away from the water; they now face it.
- Firebolts that hit the floor now report where they landed (used for lighting braziers).
- New budget check `dev/bench8.cjs` (CPU, draw calls at 8 headings, shader programs) and the workflow document set (`docs/WORKFLOW.md`, `docs/gdd/`, `docs/TDD.md`, `docs/ADR.md`, `docs/ART_BIBLE.md`, `docs/UX_ACCESSIBILITY.md`, `docs/PROVENANCE.md`, `docs/qa/`).

**Verified**: 86 rules tests; the new Westmarch browser suite (40 checks, `scripts/smoke5.cjs`); every earlier browser suite; the NPC route check; screenshots and the budget run in `docs/qa/evidence/v0.8/`.
**Not verified**: real-GPU smoothness, balance by real play (King Orm's numbers especially), audio.

## v0.7 — 21 Nov 2026 — Animation feel and the Eastern Reach
Waiz asked for better-looking, better-feeling animation and for the world to grow: more areas, a second town, more people, more items and more places to go. Everything below was built and tested in this pass.

**Animation: look and feel**
- New blending: clips are followed exactly while they play, so walk and run cycles keep their full swing and timing (the old system smoothed every joint, which made all motion floaty). When the animation changes, the old pose blends into the new one with a critically damped spring ("inertial blending"), so changes are smooth without lag.
- Gait rebuilt: the stride is driven by distance covered, so feet no longer slide. Knees bend in the swing and take the weight at contact, ankles roll heel to toe (new foot joints), hips sway and drop, the chest counter-rotates and the head stays level.
- Strafing and walking backwards turn the hips toward the movement; holstered, the character faces the way you walk; a shuffle when you turn on the spot; separate rising and falling poses in a jump; a landing dip with the legs bending to keep the feet planted.
- Body lean into acceleration and turns, hit flinches that rock the body and settle, a death fall that buckles at the knees before dropping, head look-at (townsfolk turn their heads toward you as you pass), and capes that trail when moving.
- Fourteen new clips for townsfolk: looking around, stretching, scratching, folded arms, pointing, sweeping, stirring, fishing, chopping, mining, shovelling, lute playing, guard stance, sitting on the ground, drinking at a table, bowing, cheering. People fidget between tasks, carry the tool for their work, and walk around buildings instead of through them.
- Beasts: a real gallop with the spine flexing and paws keeping pace with the ground, sniffing and ear twitches at rest, a crouched wind-up, a lunging bite, and kicking legs when they fall.
- First person: a figure-eight bob in step with your feet, a weapon that trails your view and overshoots, a sprint carry, a landing dip, recoil and camera kick on springs, raising and lowering the weapon when you switch or holster, a revolver reload that swings the cylinder out, ejects six brass cases and loads round by round, an idle fidget that spins the cylinder, and a hit shake on the camera. The field of view widens a little at a sprint.

**The Eastern Reach (new region)**
- Millbrook has a new East Gate. The East Road leads past **Brookfield** (the Varley farm, with fields, an orchard, sheep, hens and cows that wander and look at you), **Thornwood** (a dense forest with a woodcutters' clearing and the ancient Hollow Oak), the **toll tower** (an Ash Road bandit fort), the **River Wend** (a stone bridge and a shallow ford you can wade) to **Ashford**.
- **Ashford**, a walled river-market town: the Reeve's Hall, the Drowned Lantern inn (meals, ale, a bed for the night), the Wardens' Lodge (its own notice board and stores), Mother Ilse's apothecary, Hale & Daughter gunsmiths, Tamsin Reed's charm shop, a bathhouse, a shrine of the Quiet Flame, a market square with a fountain, and docks with boats and a fish stall.
- **Copper Hollow**, a mine up the hill road north of Ashford: the old workings, a lift cage down to the deep gallery lit by veins of ward-copper, and the Wardwrights' Vault.
- **22 new people** with daily routes, voices and services, including a pedlar who walks the East Road between the towns every day.
- The map has a second sheet for the Reach; places you find can be walked back to; a coach runs between Millbrook's East Gate and Ashford (6 crowns).

**New story: Copper and Silence**
- *The Road East*: carry Sergeant Vole's dispatch to the Reeve of Ashford.
- *Copper and Silence*: find out why the mine went quiet. Bring Tam Ferrow an eel pie for the lift key, go down, read Foreman Brask's journal, and face **the Warden Engine**, a stone-and-copper guardian. Its front is armoured; the rune-core in its back is not. It slams (jump the ring), charges in a straight line (step aside and let it hit a pillar, which stuns it) and pushes back anyone who hugs it. Spark locks its joints. Then decide the fate of the ward-copper seam: seal it, open it to Ashford's guild (150 crowns) or send its heart to Aldric Voss (80 crowns off the debt).
- Side stories: *Brask's Last Page*, *Wolves at the Fold* (a night defence of Hobb Varley's sheep), *Bluebell* (find Nell's lost ewe and lead her home), *The Toll* (break the bandit fort and decode their ledger, which points back to Millbrook).

**New enemies**: Thornwood wolves (circle, then dart in), tusker boars (paw the ground, then charge straight: step aside), Ash Road crossbowmen (keep their distance and fire bolts you can side-step), and the hollowed miners of Copper Hollow.

**New items and activities**
- **Lever carbine** (Hale & Daughter): eight rounds, 46 damage, steadier aim, slower to work; switch firearms from your pack. Its own first- and third-person models and animation.
- **Six charms** (wear one at a time): hare's foot (faster), iron nail (undead hit softer), owl feather (night mana), copper coil (cheaper Spark), salt locket (fewer wounds, no soaking), four-leaf clover (more loot, easier fishing).
- **Fishing** with a rod at the bridge, the ford, the Ashford pier or the reed pond: cast, wait, strike when the float dips. **Mining** copper with a pick (and sometimes ward-copper deep down). **Gathering** mushrooms, thornberries and windfall apples.
- New food and five new recipes with new effects (forager, stout, keen eye, fleet), salves and smelling salts, oilskin coat and hobnailed boots, wolf pelts, boar tusks, copper ore and more for selling. Each trader pays a quarter more for the goods they actually want.
- A new skill, Woodcraft, grows by gathering, fishing and mining. A new faction: Ashford.

**Technical**
- The world is split into 80-metre cells and each dungeon is its own group; whole areas you cannot see are skipped, and dungeons you are not in are never drawn.
- Static batching: inside each cell, meshes that share a material and never change are merged at load (927 meshes into 96). Draw calls in Ashford fell from about 590 to about 280 per frame.
- Townsfolk follow doorway waypoints between their stops, so Ashford's people leave and enter buildings through the doors. The Ashford pier is walkable.
- CPU cost per frame (simulation and animation, measured in the test browser): about 1 ms on average in Millbrook, Brookfield, Thornwood and Ashford.
- Save format 5; v0.6 saves load and gain the new fields.
- 70 rules tests (10 new). The v0.6 browser suites still pass (14 + 19 + 8 checks). New browser suite `scripts/smoke4.cjs`: 34 checks covering walking out of the East Gate, the gait, the whole new quest line, the mine and the Engine fight rules, fishing, mining, gathering, traders, the carbine in first and third person, charms, coach, inn, bath, the Lodge board, the wolves at the fold, Bluebell, the new townsfolk, the map and v5 saves.

**Not verified**
- Smoothness on a real graphics card (the test browser renders in software), and how the new areas run on low-end machines.
- Balance of the new region by real play.

## v0.6 — 15 Nov 2026 — Story, Pass 4 and a living world
Built in three stages (v0.4 story and progression, v0.5 Pass 4, v0.6 living world) and released together. See `docs/ROADMAP.md` for the audit that chose the features.

**Story**
- Main chain in five quests: A Roof and a Debt (tutorial), The Wardbreak (Old Mill), Ember and Echo (attune three cairns, learn Spark), The Sunken Chapel, Wardbreak Night (gate defence).
- Three ward-stones. Each one you recover goes to the Tower (debt relief), the Chapel (ward relit) or stays with you (the Ward-touched trait). Aldric's verdict and the ending depend on those choices.
- Ledger thread "Red Ink": three clean files open an audit of your aunt's account. Solve it and 120 crowns of repayments Tolan never posted come off the debt.
- Six endings with epilogue slides, then free play.
- Eight side quests: bakers' delivery, Maren's herbs, the missing cart, the lost lure, the ring, the tainted well, the coat, and elite bounties.
- 11 new townsfolk (17 in all) with daily routes, faction, condition-based lines and a gold marker when they have business with you.

**Pass 4**
- The Sunken Chapel: flooded nave you wade through, two sluice valves that drain it, crypt waystone checkpoint, sanctum.
- The Cinder Wraith, an adaptive boss: hit it the same way three times running (twice from phase 2) and it hardens against that kind of damage for 14 s and counters. Ten attacks over three phases.
- New enemies: Drowned Acolyte and Inferno Imp, each with their own resistances. Elite versions of every enemy.
- Wardbreak Night: three waves at the South Gate, with the Watch firing from the tower.
- Spark, a sixth spell: lightning that jumps between enemies, stronger in rain.

**Progression**
- Six skills that grow with use (marksman, spellcraft, vigor, ledger, medicine, cooking), four traumas and seven positive traits.
- Three difficulty levels. Gear from Dorran's forge (rifled barrel, speed loader, iron-shod staff, coat, satchel, lantern). Five home upgrades. Revolver condition, cleaning and misfires.
- Loot drops, selling, bounty tags.

**Living world**
- Enterable Gilded Tankard (meals, ale, rumours, dice), Chapel of the Quiet Flame (healing, blessing, trait cures), smithy.
- Weather (clear, overcast, rain, fog, storm) that changes light, fog, sound, wetness and spell power; daily events (market, pilgrims, raid warning, festival, tinker).
- Nine morning door events with choices.
- Map (M) with walking to places you have found, compass with quest markers, quest tracker, journal (J) with five tabs.
- Dodge roll (C), hand lantern (L), herb and moonpetal gathering, reading, meditating, waiting.
- Generative music in ten moods and rain and thunder, all made in the browser.
- Settings: master, effects and music volume, HUD size, every key rebindable.

**Technical**
- Six pooled lights serve every lamp, hearth and torch, so the light count never changes and shaders never recompile.
- Save format v4; v1–v3 saves migrate.
- 60 rules tests. Three browser scripts (`scripts/smoke.cjs`, `smoke2.cjs`, `smoke3.cjs`) with 41 checks, all passing.

**Fixed during the pass**
- The game failed to start in one build because the music variable was used before it was declared. Caught by the browser test.
- The chapel drain only advanced while frames were drawn. It now runs in the simulation step.
- A click on a dialog's backdrop could close a ledger shift without standing you up.
- "You badly need the privy" fired at the start of a new game.

**Not verified**
- Screen tearing and smoothness on a real graphics card, and how the music and rain sound. The test browser has no GPU and no speakers.
- The older `scripts/playtest.cjs` (33 checks, written for v0.3) has not been updated for the new menus.

## v0.3 — 11 Nov 2026 — Smoothness fixes, bathroom, living dialogue, magic economy, Pass 3
**Fixed (camera stutter, tearing, snap-back): root causes found and removed**
- HUD rebuilt its panels with innerHTML ten times a second. Each rebuild forced a page layout, and those spikes landed while the camera was turning. The HUD is now built once; updates change only text, bar widths and classes, and only when a value changes. Panels use CSS containment.
- Every HUD panel had `backdrop-filter: blur`. Because the 3D view behind it changes every frame, the browser re-blurred all of it on every frame. Removed.
- Snap-back: some Chrome builds report one huge mouse jump right after pointer lock or at the screen edge. Those deltas are now discarded, the first 120 ms after locking is ignored, and raw (unaccelerated) mouse input is requested where supported. Mouse movement is gathered and applied once per frame, so the camera, the body and your shots use the same aim.
- Frame timing: the frame step is now taken from the browser's display-synced timestamp. The old 0.05 s cap made the game run in slow motion below 20 fps and then catch up. There is still exactly one loop.
- Third-person camera: when something blocks it, it now pulls in instantly but returns smoothly, instead of jumping between distances. V blends between first and third person over about 0.2 s with no position jump.
- Shadows no longer crawl or shimmer as you move: the shadow box is snapped to whole shadow texels.
- Shader hitches: everything that is normally hidden (shower water, boss telegraphs, the boss, tracers, puffs) is compiled while the game loads.
- Enemies check line of sight 5 times a second instead of every frame. The camera code reuses its vectors instead of allocating new ones each frame.
- New **Settings** menu (Esc → Settings): resolution scale, shadows off/low/high, effects and clutter, view distance, field of view, frame cap, mouse sensitivity, invert Y, raw mouse, look smoothing. Saved per browser.
- **F3** turns on a performance overlay: fps, 1% low, average and worst frame time, spikes over 33 ms, and a frame-time graph.
- Note: tearing is controlled by the browser and the display (vsync). It can't be verified in the headless test browser, so please check it on your machine with F3 on.

**Changed**
- Bathroom: the wash basin is now inside the bathroom on the east wall, with a mirror and jug. A shower stands beside it behind a partition, with a rain tank, a curtain and falling water. The privy has moved to the back corner. Each fixture has its own spot to stand in.
- Basin: quick hands-and-face wash (3 min, +15 hygiene, or +25 with soap; doesn't use up soap). Shower: full wash (20 min, +55 hygiene, or +85 with soap, which it uses), plus comfort and less stress.
- Magic now has a physical cost. Every spell costs mana and calories: Firebolt 8 mana/25 kcal, Frost Shard 10/30, Stone Ward 14/45, Mend 22/70.
- Mana refills on its own, but each point uses 6 ml of water. Refill runs at 1.5× when well watered, slows when thirsty, and stops when severely dehydrated. Sleep refills mana only as far as your water allows.
- New spell, **Mend** (key 5): restores 28 health, half that when starving. It has a 6 s cooldown, makes you a little more tired, and does not close wounds (bandages and the new physician's kit do).
- All spell and economy numbers live in `src/sim/balance.ts`.

**Added**
- Dynamic dialogue (`src/sim/dialogue.ts`). Six NPCs, each in their own voice, react to:
  - a drawn revolver in town, wounds, low health, hunger, thirst, filth, exhaustion or a fresh wash;
  - a fight you've just had, late or due debt, faction standing, your ledger work, being fired, the Old Mill, and the time of day.
- They remember you: how often you've met, what they last said, the mill news, a drawn gun. Some conversations have consequences: Sera's one-time discount after the mill, Petch calming you, and a small standing loss if you talk to people with your gun out.
- A living-world feed under the compass (`src/sim/feed.ts`): survival, magic, combat, reputation, money, exploration and NPC reactions. Every line comes from real game state and goes through priorities and cooldowns. During the boss fight it stays quiet except for urgent lines.
- Old Mill dungeon, entered by a cellar hatch beside the ruined mill on the Mill Road. It has:
  - an entry hall, a grain store with a lever, a flooded corridor behind a gate, a wheel chamber with a checkpoint waystone, and the Patriarch's arena;
  - three notes that tell the story and hint at the fight, and three loot crates;
  - its own lighting (blue torchlight, close fog) and cold air that dries you out;
  - a warning if you go in hungry, thirsty, without bandages or low on rounds.
- Shade Patriarch: three phases with telegraphed attacks.
  - Phase 1: Grasp (a ring on the floor) and Call (summons shades).
  - Phase 2: Volley (a glowing wind-up, then five orbs) and Darkness (pools under you that burst and drain mana).
  - Phase 3: Wail (an expanding ring; hide behind a pillar).
  - Fire builds a stagger meter; a staggered Patriarch takes double damage. Dying sends you back to the waystone, and the boss resets.
  - Rewards: 60 crowns, the Patriarch's Ember, −15 Boss Attention, and more standing with Millbrook, the Chapel and the Tower. Afterwards the mill stays cleared, the town talks about it, and Tolan takes the Ember for 50 off the debt.
- Carrying weight: 18 kg capacity, with gear counted. Heavy loads slow stamina recovery a little at a time, overloaded means no running, and a crushing load means much slower movement and no picking up more. A pack bar on the HUD shows it.
- The home chest now stores items (saved with your game), with move-one, move-all and "store all ingredients" buttons.
- Cooking at the hearth from new ingredients sold at the market (flour, onions, salt fish, honey, Vale herbs). Each meal gives a timed effect:
  - Hunter's stew: Hearty, faster stamina, 4 h.
  - Herb tea: Clear head, faster mana refill, 3 h (still uses water).
  - Honey cakes: Sweet tooth, spells burn 25% fewer calories, 3 h.
  - Fish supper: Warm belly, fatigue builds 30% slower, 6 h.
  - You can have two effects at once. Eating the same meal again refreshes it; a third effect replaces the one closest to running out.
- Ledger case files at Brannic's desk, as an alternative to a shift:
  - Reconciliation: cash book against the strongbox count and Trust statement. Find the gap and post the correcting journals for a bank fee, a duplicated receipt, swapped digits or an unrecorded sale.
  - Invoice investigation: three-way match of purchase order, goods received note and invoice. Catch over-billing on quantity or price, duplicates and a forged vendor.
  - Every answer is worked out from the documents. Clean files pay more, lower Boss Attention and raise standing. Catching the forgery pleases the Watch.
- Physician's kit (market): closes the worst wound and restores 15 health.
- Save format v3. v0.1 and v0.2 saves are upgraded.
- 47 rules tests, including the five magic scenarios from the brief, and 33 browser checks.

## v0.2 — 11 Nov 2026 — Fixes from Waiz's playtest, plus pass 2
**Fixed**
- Saving: three manual save slots plus an autosave. Overwrite asks for a second click. Starting a new game no longer erases your saves; load any slot from the title screen or the pause menu. v0.1 saves load and are upgraded.
- Stutter: spell projectiles no longer add lights (each new light forced every shader to recompile mid-fight). Trees, grass and the palisade are drawn as instanced meshes (about 1,200 meshes became 9 draw calls; 374 draw calls in the Vale). Fewer point lights, lighter shadows, lower pixel ratio, shared effect geometry, shaders pre-compiled at load, HUD only rewrites panels that changed.

**Changed**
- Starting weapon is a six-shot revolver held in a two-handed grip in both views. 30 damage, 1.8 s reload with the cylinder swung out.
- H holsters or draws: revolver on the hip, staff across the back. Clicking while holstered draws.

**Added (pass 2)**
- Five factions (Millbrook folk, the Tower, the Chapel, the Watch, Ash Road). Standing changes shop prices (up to ±25%) and contract pay (up to ±50%), and drifts back toward neutral after 5 days without contact.
- Mercenary Maintenance prep on the contract board: Armour up (−25% damage), Pack field supplies (no extra drain while fighting), Scout the route (+15% pay).
- Recovery notices: take stolen goods from a guarded cairn and carry them back (no sprinting while carrying).
- Millbrook Trust savings at the Counting House: 3% a week, safe from collapse fees.
- Home improvement: feather mattress (full nights clear fatigue, +comfort, −stress).
- Conversations with townsfolk: chat, ask about the Vale, ask for advice, ask about work. Talking once a day raises their faction slightly.
- 8 new rules tests (28 total); browser playthrough now has 19 checks.

## v0.1 — 8 Nov 2026 — First playable slice
Built directly by Claude from the analysed source of Mercenary Maintenance v07, VEILWORK v4, Ledger & Ward v1, Tower & Sands v1.2 and Home Office Tycoon v5. No Z.ai passes.

**Added**
- Pure rules core (`src/sim`): 8 needs in MM units and rates, VEILWORK bands and stamina hysteresis, Tower & Sands mana formulas, MM worst-need check penalty, wounds that cap max health (Dust & Debt), weekly instalments on a 300-crown debt to Aldric Voss (Ledger & Ward), contract board with Sweep and Courier notices, ledger shift with real debit/credit postings (Home Office Tycoon) and Boss Attention (Ledger & Ward), save/load with validation.
- Procedural rigged humanoid and hound models with 22 animation clips: idle, walk, run, jump, reach, eat, drink, wash, sit, write, sleep, aim, shoot, reload, cast, staff idle, wind-up, swing, hit, die, float, cast orb, wave. Upper/lower body layering so you can walk while aiming or casting.
- First-person viewmodel with bob, sway, recoil, muzzle flash, reload, cast glow, melee swing, reach, eat and wash.
- Third-person over-the-shoulder camera with wall avoidance; V switches views. Roofs hide when you are indoors in third person.
- World: your house (bed, hearth, chair, cistern, wash basin, enclosed privy, medical table, chest), Millbrook square (well, contract board, market stall), the Counting House (ledger desk, Aldric's clerk), six other buildings, palisade and South Gate, and the Whispering Vale with three sites (Old Mill road, raider camp, Whisper Stones) and waystone cairns.
- Enemies: Hollow Hound (fast bite), Road Raider (club, telegraphed swing), Shade Caster (keeps distance, slow orbs). Burn and slow statuses from spells.
- Combat: carbine (8-round magazine, reload, spread worsened by bad needs and movement), Firebolt, Frost Shard, Stone Ward, melee strike with knockback.
- Six townsfolk with daily routes and lines: Bram, Sera, Brannic, Tolan, Sergeant Vole, Old Petch.
- Day/night lighting with lanterns, procedural sound effects and wind.
- Tests: 20 headless rules tests (`npm run test:sim`) and a browser playthrough with screenshots (`scripts/playtest.cjs`).

**Fixed during the pass**
- Sleeping or collapsing at exactly 07:00 woke you at 15:00 the same day (caught by tests).

## v0.9.2 Salt Gap Preview, 24 November 2026

Codex connected the Salt Gap and tidal wreck interactions. See HANDOVER-CLAUDE.md for the change inventory, scope and outstanding acceptance checks. Build and 97 rules checks passed. Browser verification is pending.
