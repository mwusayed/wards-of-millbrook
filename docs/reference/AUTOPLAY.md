# Auto Play

Auto Play plays the game for you through the same keys, mouse and buttons a player uses: `playcanvas/tests/legal-audit.cjs`
audits that it calls no game rule directly. **]** switches it on and off; **[** cycles the mode. Its code is in
`playcanvas/bridge/autoplay/`. Its memory (lessons, stalls, mode) is stored under a separate key,
`wards-autoplay-memory`, so a game save never depends on it.

## The loop (one think every ~1.2 s, one move every tick)
1. **Menus first.** If a dialog is open, `menus.ts#handleMenu` answers it in the name of the task that opened it:
   - the pause menu → resume;
   - a conversation → the story choices the plan allows (`planner.storyButtons`); never a final choice;
   - anything else → its OK/next button, or close.
2. **Decide.** `index.ts` asks `decide()` for a task when it has none, or when the next think is due:
   - `arbiter.ts` puts the **safety** layer first (danger, urgent needs, money due: `safety.ts`);
   - then the current **mode's** planner (`story.ts`, `sidestories.ts`, `fortune.ts`, `selfcare.ts`, `explore.ts`);
   - a task is `{label, x, z, near, use?, talk?, hold?, menu?}` with a cooldown key, and `lifecycle.ts` records how
     each ended.
3. **Fight** if something hostile is close (`combat.ts`).
4. **Move.** `nav.ts` grid path to the task (or to the portal towards it), then walk the path with the movement keys,
   jumping low edges. A task that makes no progress counts a stuck event, marks the cell as blocked for a while and
   replans. Arriving: hold, press E facing the target, or open a conversation.

**Route checks.** When both points share a free cell, the bot walks to the exact target. If a blocked destination
snaps back to the start cell, the planner reports failure to the existing retry logic. Smoothing checks every crossed
cell and both sides of diagonal corners. `tests/bot_nav.test.ts` also checks the captured West Road with its gate
collider present and removed.

## Modes
| Mode | Goal | Planner |
|---|---|---|
| Story | the quest chain to the ending; after the ending, the Charter's main line, then The Weight of Rain by hand and without a blow | `story.ts`, `works.ts` |
| Side Stories | side quests in the Vale and Millbrook | `sidestories.ts` |
| Fortune | coin and supplies (keeps the instalment aside) | `fortune.ts` |
| Self-care | food, water, rest, wounds | `selfcare.ts` |
| Explore | seeing the Vale and the town | `explore.ts` |

## Stepping aside, in the works (0.11.0)
`works.ts` never strikes, so it has to be elsewhere when a blow lands. For the two that charge, the ox and the hound, it knows the line: it moves only if it stands in it and nothing solid is
between, goes across it on the side it is already on, where there is floor and no other machine, and then waits for the charge to pass before walking on. Until 0.11.0 it went left or right by the parity
of its clock. Measured by `playcanvas/tests/lowglass/oxen.cjs`: eight starting moments, 1 of 8 came through above 60 health on 0.10.1, 8 of 8 now.

## By hand (0.11.0)
The strip over the game and its window do by touch or mouse what **]** and **[** do by key (`hand.ts`, `sheet.ts`).
- **Three states.** Off; playing; and *paused*, when you have the body and it keeps its mode, journey and errand. Touching the stick or a deed button,
  or pushing a controller's stick, goes from playing to paused at once: every key is let go and a conversation it opened is closed.
- **Your panels are yours.** A panel opened by a real key, touch or controller, or from a button in one, stays open: the world waits and so does Auto Play (`yours` in
  `src/main.ts`). It still answers the panels it opens itself, and one that was open when you started it.
- **Walk me to…** a quest, home or a known place (`walkTo`). It stops there and hands back.
- **Errands.** *Look after me* plays Self-care until nothing is wanting; *Earn the instalment* plays Fortune until the money is there. Then the earlier mode returns.
- **Fights: give them to me.** It lets go when a fight starts and carries on after four quiet seconds.
- **Out of sight.** Browsers stop a hidden page, so it lets go, the game is saved, and nothing happens until you are back. It then says how long it was and carries on, or
  waits, as you chose. If the page was thrown away, the title offers to carry on. It never starts by itself.
- **Options** are in `wards-autoplay-options`, the note of where it was in `wards-autoplay-session`. Neither is part of a save.

## Final choices are the player's
- **The ward-stones and Fenn's lure** (0.11.0). Story and Side Stories used to settle these two by themselves. They now stop and say so, and go on with the
  day meanwhile. *Let Story choose this one* settles it once; the option *Let Story choose the ward-stones* settles it always. The older test bots
  set that option (`playcanvas/tests/serve-route.cjs`), because nobody is there to answer.
- **The guard.** `world.ts#pressable` refuses every `TalkOpt.commit` and preview unless `COMMIT_POLICY` (empty) names
  it; `tests/charter_bot.test.ts` holds that line.
- **Decision stages** (this pass). On a stage that only a commitment ends (`Stage.decision`), the bot presses each
  other step once. It then goes to the person, or to the thing for a dialog decision such as M12's closing, says
  "Waiting for you: <the options>" and holds there (`story.ts#decisionWaiting`). `diag.waiting` reports it.
- **Handing back.** The player takes over with **]** (the bot lets go of every key), makes the choice in the normal
  talk window, and hands back with **]**.

## This pass: what was wrong, and what changed
Reproduced from the legitimate post-ending save (`playcanvas/tests/playtest/baseline.cjs`, revision `819f80a`,
evidence `playcanvas/audit/playtest/bot-baseline-819f80a.json`):

| # | Observed (before) | Diagnosis | Change | After |
|---|---|---|---|---|
| 1 | Story mode for 36 game hours: never advanced the Charter (only one receipt picked up in passing) | **Unsuitable goal:** `questTask` returned nothing for any main quest that is not `mq*` | In free play the Charter's main line is the Story goal (ranked after `mq*`); its regional targets are allowed; night and health limits suited to day hours | Candidate 6 reached M01 stage 3 and waited at the choice in 152 of 216 samples. The last sample still had both options open. |
| 2 | Used the Whisper Stones' cairn every 1.2 s for four game days (*Widow Cael's Ring*) | **Interaction prevents completion:** the stage's compass points at the cairn; the ring is under the offering stone beside it. The bot retried a use that changed nothing | `story.ts#productiveUse`: a use that leaves quests, pack and story flags unchanged is a miss; after two misses it tries the other things within 8 m, nearest first; then it rests the stage for a game day | The [Story run](../../playcanvas/audit/playtest/local-dec20/bot-rc6.json) changed from searching at 14:37 to bringing the ring to Cael at 15:05. |
| 3 | Placed on Ashford's high street: stood still for five game hours with "Needs the privy" | **No route:** outside its three grids the bot released every key and returned | `nav.ts`: `east`, `west` and `south` grids, overlapping the Vale's on their roads; `leg()` walks to the portal between grids; the Salt Gap rockfall stays a wall until blasted | From x = 262, the bot crossed x = 107 at 14:08 and reached the market area at x = 10.9 at 14:28. The run captured 14 of 30 samples. |
| 4 | (found while reading M10) the reversible "Change the draft" options would be pressed round and round | **Bouncing between tasks** | decision-stage rule above | `tests/charter_bot.test.ts` |
| 5 | Stopped at M02 for good after *A Remedy and a Rumor* | **The game, not the bot:** two quests shared an evidence id | separate ids | `tests/charter_order.test.ts` |
| 6 | After M02 took notice after notice from the board and never asked for M03 | **Missing step:** a main quest that is *offered* was behind all paid work | `story.ts#charterOffer` | `tests/charter_bot.test.ts` |
| 7 | Went to M08's trial every evening at 17:30, after it closed | **Phase lock:** a failed step rested exactly a day | main steps rest five hours | `tests/charter_bot.test.ts` |
| 8 | Reported "waiting" long after the choice was made | **Stale status** | `story.ts#clearSettledWait` | `tests/charter_bot.test.ts` |

[Candidate 6 measurement](../../playcanvas/audit/playtest/local-dec20/baseline-rc6.json) used normal play in A
and a teleport to Ashford in B. A finished with zero recorded navigation failures, stuck events or page errors.
The browser time limit cut B short. The game clock includes in-game sleep and actions, so the 36 scheduled hours
of simulation cover more elapsed time on the calendar.

**Diagnostics added:** `diag.waiting` (the decision it is leaving), `diag.lastOutcome` (the last task's end and why),
`diag.nav.via` (the portal it is walking to).

## Reviewed checks (kept, changed or added)
Original reasons come from code comments and commits. Most bot code arrived whole in `e6ca586` ("Bring the PlayCanvas
build into the repo"); where no comment states the reason, it is recorded as unknown.

| Check | Where | Original purpose (source) | Callers | Decision |
|---|---|---|---|---|
| `kind === 'main' && !id.startsWith('mq')` → skip | `story.ts#questTask` | Keep Story on the base ending's road (comment) | Story planner | **Changed:** the Charter's main line is allowed in free play |
| Main-story targets must be in the Vale | `story.ts#questTask` | "beyond Millbrook and the Vale: not on the ending's road" (comment) | Story planner | **Kept** for `mq*`; the Charter may go anywhere with a grid |
| No grid → release keys and return | `index.ts` tick | Unknown (e6ca586) | the move step | **Kept** as a guard; now reached only outside all six grids |
| Grid refresh every 8 s (non-Vale) | `index.ts` tick | Unknown (e6ca586); cheap for the small dungeon grids | the move step | **Changed:** 30 s for the large regional grids; dungeons keep 8 s |
| Stage stall: two days on one stage → rotate choices, then skip the quest (`mem.stalls`) | `story.ts`, `memory.ts` | Conversation-level stalls (e6ca586) | Story, Side Stories | **Kept:** complements the new interaction-level `productiveUse` |
| Commit guard | `world.ts#pressable` | Charter N03 (`df65261`): the player decides | all planners, `menus.ts` | **Kept**; extended by the decision-stage rule (commitment-time revalidation stays: the talk window asks again) |
| `ready()` cooldowns per talk and use | `state.ts`, all planners | Avoid re-asking every think (e6ca586) | all | **Kept** |
| Unknown dialogs: OK / next / close | `menus.ts#handleMenu` | Never leave a dialog open (e6ca586) | the loop | **Kept**: it closes M12's closing dialog without choosing, which is correct |
| Walker F5 walk-through | `src/render/npcs.ts` | Keep the source timetable when `walk()` traps a walker (`a88c346`) | townsfolk | **Kept** as a last resort; the router now prevents the cases measured ([WORLD.md](WORLD.md)) |

## Test driver (harness only)
Every hook here is labelled as harness-only in the code and in each run's report.
- `__autoplay.driver(true)` stops planning, safety and menu handling.
- `__autoplay.drive({x, z, near, use, faceX, faceZ})` walks there (and presses E facing the target) with the bot's
  own path search, movement keys, facing and stuck recovery, and its combat layer.
- `__autoplay.talkSpot(id)` is where the bot would stand to talk to a person.

`playcanvas/tests/playtest/drive.cjs` builds a player's hands from these: walk, use, talk (real clicks in the talk
window), live (the bot's Self-care mode for waiting and upkeep).

## Movement and navigation
- **Grids:** the Vale with Millbrook (x −72…100, z −36…140), the mill and chapel dungeons, `east` (x 90…320),
  `west` (x −320…−62) and `south` (z 130…400).
- **Cells:** 0.25 m; the player's radius is 0.3 m.
- **Steps and stuck cells:** steps up to 0.62 m are walked over. Cells where the bot got stuck are remembered (Vale
  only) for a while.
- **Portals:** `vale>east` (96, 5), `vale>west` (−66, 4.3), `vale>south` (2.5, 134).
- **Region to region:** goes by the Vale.
- **The Salt Gap:** a target past it, before it is opened, ends in a nav failure at the rockfall (recorded in
  `diag.nav.last`).

## 21 December follow-up

The [local baseline](../../playcanvas/audit/playtest/local-dec21/baseline.json) completed both runs.
A reached M01 stage 3 and displayed the decision prompt in 149 of 216 samples. Both choices remained available
at the end. B started with a test teleport to (262, 8) in Ashford and finished at (3.1, 49.5) after all 30
samples, searching for the ring. Neither trace recorded a page error, navigation failure or stuck event.
These tests cover the first decision and regional movement. The separate guided route used scripted inputs.

In the [separate Story run](../../playcanvas/audit/playtest/local-dec21/bot.json) the script took over for
M01 at 08:54 on day 50, selected the home copy and handed control back. Auto Play recorded no held keys
during takeover. It reached M02 stage 2 at 12:21 on day 51. It searched near the notice, took other jobs
and went three game days without advancing the main quest. The run stopped on day 54. There were no recorded
navigation failures or page errors. The guided route completed this step by walking to the post's east side.

The bundled version approaches the old notice from the east as in the guided run and faces the post before
using it. The assisted test in `playcanvas/tests/playtest/notice.cjs` puts a prepared save back at M02
stage 2 and places the character near the well. Both versions posted the notice and stopped for a decision.
The earlier version stopped at (7.2, −3.6), the adjusted one at (7.9, −3.9). The fixture did not reproduce
the full-run stall, so its cause was left open that day.

**Resolved 22 December.** The approach was never the problem: from eight starting points, with and without the change, the press
lands on the notice. The full run had begun *A Remedy and a Rumor* first, and the two quests shared an evidence id (row 5 above).
