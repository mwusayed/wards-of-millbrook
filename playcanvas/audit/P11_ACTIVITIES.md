# P11 — Activity animation and interruptions

Branch `playcanvas-port`, commits `6af76f2..` (the plan, eight implementation commits `P11a`–`P11g`, and this report). The branch is on GitHub at the owner's request; `main` is untouched, and nothing is published.
Plan: `docs/superpowers/plans/2026-12-04-p11-activity-animation-and-interruptions.md`. Evidence: `/home/claude/evidence/p11/`. Shots: `playcanvas/audit/p11/shots/` (reduced copies of `/home/claude/evidence/p11/shots-p11/`).

## 1. Acceptance

| P11 acceptance item | Result | Evidence |
| --- | --- | --- |
| No clipping or pose snap in representative bodies | **Pass**, after a fix found in the shots (below). <br>• No resident root moves more than 0.12 m between 30 Hz ticks in any sequence. <br>• No joint of a new clip jumps more than 0.12 rad between 60 Hz frames. <br>• For all ten residents' own builds, every skinned vertex stays under the bed cover, both lying flat and turned over. <br>• On the bench, the root stays over the seat at a fixed height. | `life-anim.cjs` (`jumps` in each sequence fixture, `benchNap`); `tests/rig.test.ts`; the strips in section 6 |
| Reservations released after failure, reload and interruption | **Pass.** Every held reservation belongs to: <br>• a resident's current spot; <br>• a doorway being crossed; <br>• or a chat both partners are still in. <br>This holds after a locked doorway (failure), a talk (interruption) and a reload. Chats leave nothing held after the chat ends, after an absent partner, and after a talk | `reservationsAudit`, `neighbourChat`, `chatPartnerAbsent`, `chatInterrupted` |
| Zero duplicate activity completion events | **Pass.** <br>• A full day for all ten: 164 completions, 0 duplicates. <br>• Talking twice in quick succession: 0 new events. <br>• Each chat: one completion per partner | `noDuplicateEvents`, `talkTwice`, `neighbourChat` |
| Private acts remain concealed | **Pass.** <br>• On every tick of a privy visit, the door is shut exactly while the resident is hidden. <br>• A reload in the privy rebuilds it shut, with the resident hidden. <br>• The door never shuts on the player. <br>• Washing happens inside the closed home, clothed (sleeves rolled) | `privyConcealed`, `reloadMidSequence`, `playerInCubicle` (P10) |
| Player and combat animation regressions pass | **Pass.** <br>• Every clip that existed at `fedbe1f` (64 clips, sampled at 6 times and 2 speeds) returns exactly what it did. <br>• The player's `sleep` station pose is unchanged. <br>• The game's suites and the control fixtures pass (section 8) | `tests/rig.test.ts`, `suites.log`, `control.log` |
| Day and night interiors and seven representative sequences captured | **Done.** <br>• Seven sequences as frame strips: bed in, bed out, spoon meal, privy, wash, bench nap, neighbour chat. <br>• Plus a turnover, the privy exit and the bench wake-up. <br>• Two homes by day and at night. <br>Every image was looked at | section 6 |

The prompt's other requirements, also checked:

- **Blend and timing.**
  - Steps blend over 0.3 s.
  - Getting into bed takes 2.0 s and getting out 2.0 s (`bedSequence`).
  - The sleeve roll takes 1.03 s (`washSequence`, 31 ticks at 30 Hz).
- **Props.**
  - The spoon (or the mug) sits in the right-hand slot only while eating (or drinking) at a seat.
  - It is put down for a talk, and comes back if the activity resumes.
  - It is cleared on every cancellation path: exit, talk, reload and block change (`spoonMeal`, `talkSeated`).
- **Cues.**
  - Quiet and local: snores are heard within 4 m, other cues within 6 m, every peak at most 0.08 × the volume.
  - Each occurrence plays once, and at most four play in any second.
  - Beside a sleeper for 60 s: 16 snores; from 5 m: none (`cueRate`, `tests/cues.test.ts`).
- **Conversation.**
  - A talk starts only at a safe boundary, then resumes or picks the next valid activity (section 3).
- **Chats.**
  - Both partners are claimed together, for at most 20 minutes.
  - The chat ends for both if either is interrupted.
  - Nobody waits more than 5 minutes for a partner who is not coming.
- **Sleepy trading.** Gated behind a policy (section 4).
- **Saves.**
  - No new save fields; the save key is still `wards-of-millbrook-save-v1`.
  - Interruption and chat state is transient and rebuilt from the clock after a reload.
- **No new quests, dialogue, deaths, economy or enemy changes.**

## 2. What was built

- **Clips** (`src/render/rig.ts`): eight new clips, while every existing clip is pinned unchanged by a recorded fixture:
  - `lie` (on the back, forearms folded across the belly, breathing) and `lieSide` (rolled 0.65 rad about the body's length);
  - `spoon` (seated, a mouthful every 3.5 s);
  - `sleeves` (1 s, left then right) and `dryHands` (0.8 s);
  - `nap` (seated; the head sinks over about 10 s, then starts up, every 12 s);
  - `listen`, and `chat`, which alternates talking and listening over 8 s.
- **Activities as data** (`src/render/acts.ts`):
  - Each entry and exit is a chain of timed steps, each with a pose function, a root path, and the events at the step's ends.
  - The events are: cover, uncover, robe off, robe on, door shut, door open, hide, show, creak, latch, splash, prop and unprop.
  - Turnovers come once per two-minute cycle: on the side for 20–40 s, with 1.2 s rolls, seeded per resident.
- **The driver** (`src/render/life.ts`):
  - It plays the chains, with the root easing on a sine curve and walking steps at an even pace.
  - It shows and hides the bed cover and the robe.
  - It counts one completion per block, whatever replays.
  - It answers a talk at the next safe boundary.
  - It runs neighbour chats and emits the loop cues (snore, clink).
- **Bed covers** (`src/render/homes.ts`): a raised blanket in every bed, shown only while someone lies in it, from the foot to 0.55 m short of the head.
- **Bench naps and neighbour chats** (`src/sim/routine.ts`, `residents.ts`, `town-homes.ts`):
  - **Bench naps.** Petch and Yara sometimes take their evening moment on the bench by the square, one seat each. The choice is seeded and comes on about half of dry days.
  - **Pairing.** A town-level planner pairs neighbours whose dry-day moments overlap by at least 10 minutes. Each candidate pair has a 0.5 chance. A resident is in at most one pair a day, and a chat lasts at most 20 minutes.
  - **Where they meet.** Partners meet 1.2 m apart, facing each other, on the line between their doors. They stand at the open outdoor point on that line nearest its middle.
  - **One planner for everyone.** Every driver now reads its plan from this shared planner, so both partners always see the same pairing.
- **Cues** (`src/render/cues.ts`, `audio.ts`):
  - There are five synthesised cues: snore, splash, creak, latch and clink. Each is a few layers of filtered noise or tone.
  - A gate plays each occurrence once, and at most four a second, only near the player.

## 3. Sequences and interruptions

Timings are in seconds of the simulation clock, which is real time at normal speed. A game minute passes each second, so a 2 s sequence takes two game minutes.

| Activity | Getting in | Loop | Getting out | Cues |
| --- | --- | --- | --- | --- |
| Bed | turn 0.3, sit down on the edge 0.5, swing in 0.9 (robe off, cover on), settle 0.3: **2.0** | `lie`, turning onto the side and back once per 2 min | sit up 0.9 (cover off), stretch 0.6, stand 0.5 (robe on): **2.0** | creak in and out; a snore at each breath (3.5–5 s, seeded per resident) |
| Stool at the table | turn 0.3, sit down 0.5 (spoon or mug in hand) | `spoon` at meals, a sip at drinks | stand 0.5 (put down) | creak; a clink at each mouthful |
| Privy | turn 0.3, walk in, close 0.5 (latch, door shut, hidden) | hidden | rise 0.4 (still hidden), open 0.4 (latch, shown, then the door opens), walk out | latch in and out |
| Basin | turn 0.3, step in 0.3, sleeves 1.0, lean 0.3 | washing | dry hands 0.8, step out 0.3 | splash |
| Bench nap | turn 0.3, sit down 0.5 | `nap` | wake 0.6, stand 0.5 | creak |
| Neighbour chat | walk to the place, step onto it facing the partner (0.5); wait up to 5 min | `chat`, partners 4 s apart (one talks while the other listens) | wave 1.5, walk home | — |

**Interruptions (talking to a resident).** A talk starts at the next safe boundary: never in the middle of a chain getting in or out. What happens then depends on where the resident is:
- **Walking or standing:** they stop where they are, the walker's own talk and wave gestures play, then they walk on.
- **In bed:** they sit up on the edge (0.9 s) and talk seated. They lie back down if the night goes on, or get up if it has ended (`talkAsleep`, `talkDuringBedIn`).
- **On a stool or the bench:** they talk seated; the spoon is put down and comes back when they resume (`talkSeated`).
- **At the basin:** they talk standing.
- **In the privy:** they cannot be talked to; hidden residents are never offered.
- **In a chat:** the chat ends for both partners, and each goes to their own doorstep for the rest of the moment (`chatInterrupted`).

Whatever the case:
- The spot stays claimed during a talk and the activity resumes without a new completion.
- A block that ends during the talk is stepped out of afterwards.
- A second talk soon after does not stack (`talkTwice`).

**Other interruptions:**
- **A quest pin, or a new block while getting in** (a late arrival): the resident steps out from the pose on screen without a snap, and the activity is not counted twice (`lateArrival`).
- **A reload or clock jump:**
  - The resident is put in the state their entry leaves behind: cover, robe, privy door, props and hidden state.
  - Reservations are claimed again.
  - A chat in progress starts again with both partners at their places (`reloadMidSequence`, `reservationsAudit`).
- **A chat partner who never comes:**
  - **The partner is gone** if, for 5 minutes from the chat's start, they are neither on the way nor waiting. This covers being pinned by a quest, talking to the player, or being held up.
  - **The other resident** then has their own doorstep moment. The near partner waited at the place (2.3 min of the 5); the far one turned back on the way.
  - **Afterwards:** nothing is held, and the moment counts once (`chatPartnerAbsent`, Review Focus 4).

## 4. Policy gates

- **Sleepy trading (D17), `B.LIFE_SLEEPY_TRADE`:**
  - **Current setting (true):** the plan's default, which the owner has not confirmed. A sleeper can be talked to (and traded with); they sit up to answer.
  - **If set to false:** sleepers are not offered for talk at all. It can also be switched at runtime (`__game.lifePolicy.sleepyTrade`); `sleepyTradeOff` covers both.
  - **Owner decision needed.**
- **Chats:** `LIFE_CHAT_MIN` 10, `LIFE_CHAT_CHANCE` 0.5, `LIFE_CHAT_MAX` 20, `LIFE_CHAT_WAIT` 5 (`balance.ts`).
- **Cues:** `LIFE_CUE_RADIUS` {snore 4 m, other 6 m}, `LIFE_CUE_PER_S` 4 (`balance.ts`).

## 5. Changes to existing behaviour (for review)

1. **Sleeping.** Residents now sleep in `lie`/`lieSide` instead of the shared `sleep` station pose; the player's `sleep` pose is unchanged.
   - Sleepers lie under a blanket with their forearms folded, and robes are hidden in bed. This retires P10's known issues of the raised forearm on top of the blanket and Maren's robe cone.
   - The body lies 0.35 m nearer the head of the bed than the old pose did, so the head is on the pillow and the boots inside the bed.
2. **Meals.** A meal at a home stool is eaten with a spoon; a drink there uses a mug. A meal at a work seat (Petch's bench) keeps the seated sip.
3. **Activities take game time.** Getting into or out of bed takes two game minutes, and so does stepping into or out of the privy (about 2.0 s each way). Two P09/P10 fixtures were re-timed, with their assertions unchanged:
   - `privyOccupied`: the labelled hold is longer, and sampling waits for the observed state;
   - `sharedPrivy`.
4. **Talking to a sleeper** now has them sit up on the edge of the bed to answer, instead of answering lying down.
5. **Plans come from the town planner.**
   - Bram's plans are unchanged (recorded fixture), and he is never paired today.
   - Petch and Yara sometimes nap on the bench.
   - On dry evenings, Petch and Yara, or Cael and Dorran, may chat instead of standing at their doorsteps. Today these are the only neighbour pairs whose moments overlap.
   - The P10 fixture `twoWayDoorway` overrides Vole's routine through the shared planner too; its assertions are unchanged.
6. **Neighbours.** Nine household pairs have doors within 25 m; eight are neighbours. Maren's cell and Yara's cottage are left out: Maren's doorway opens into the chapel, and the line between the two doors has no open ground to meet on.
7. **Sound.** Five new quiet cues near residents (section 2).
8. **Auto play, stopping mid-conversation.** When the player presses `]`, the bot now closes a conversation its own talk task opened; any other open menu stays for the player.
   - The final regression run found this: the 50-switch fixture's last stop landed in the bot's talk with Lira once the residents' timings changed, and the bot left the menu open. It passes on the P10 bundle and failed deterministically on P11.
   - No key was held; the only failure was the open menu.
   - Modes are 7/7 with the fix (`P11g`).

## 6. Evidence shots

Rendered by the real game loop on the game's own frame clock: one tick per frame, so a slow screenshot never skips a frame. Every strip was looked at.

| Strip | What it shows |
| --- | --- |
| `strip-1-bed-in` | Bram turns, sits on the edge, swings in and the blanket covers him to the shoulders |
| `strip-1b-asleep-turnover` | Two minutes asleep, a frame every 5 s, including a turnover; nothing pokes through the blanket |
| `strip-2-bed-out` | Lying with forearms folded (blanket off), sitting up, a stretch, standing and walking off |
| `strip-3-spoon-meal` | Sitting down at the stool and eating, spoon to mouth |
| `strip-4-privy-in`, `strip-4b-privy-out` | Walking in, the door shutting, then hidden. Coming out: still hidden while rising, then the door opens and he walks out |
| `strip-5-wash` | Sleeves, the lean into the basin, washing, drying, stepping out |
| `strip-6-bench-nap`, `-6b-`, `-6c-` | Petch sits down on the bench, naps (Yara arrives for the other seat), wakes and stands |
| `strip-7-neighbour-chat` | Petch and Yara face each other behind Petch's cottage, taking turns to talk, then both wave and go home |
| `strip-interiors` | The bakery and Old Petch's cottage at 14:00 (empty, blankets away) and at 02:00 (asleep under the blankets, lantern light) |

**The shots found four problems with the sleepers, now fixed** (`P11f`):
1. The forearms stood up through the blanket.
2. The boots stuck out past the foot of the bed.
3. The head lay under the blanket.
4. The turnover tilted the body across the bed instead of rolling it: a hips z rotation where a hips y rotation was needed.

The Task 1 test had checked shoulder angles only. New tests check every skinned vertex of each resident's build, lying flat and turned. Earlier review runs are in `shots/`, `shots-final/`, `shots-v3/` and `shots-v4/`.

## 7. Rulings made during the work

Each is in the plan's ledger (`.superpowers/sdd/…/progress.md`) with what it costs if wrong. The ones that change behaviour:
- **Turnovers** come once per two-minute cycle, not "every 60–120 s", so the schedule stays a pure function of time.
- **The privy exit** shows the resident while the door is still shut, then opens it.
- **Root easing** follows a sine curve, so a 0.7 m sit-down never jumps 0.14 m in one tick.
- **Absent chat partners.** The chat wait counts from the start of the chat, and only while the partner is neither on the way nor waiting. Without that, Petch (8 minutes round his cottage) and Yara (1 minute) would never meet.
- **Chat places** are the open point on the line between the two doors nearest its middle; two of the lines cross a building.
- **Short rests on chat days.** A rest shorter than 5 minutes before a chat lengthens the drink before it. One after the chat moves the next block up to 4 minutes earlier.
- **Cue ids** include the block start, and cues are distance-only: they are not muffled by walls.

## 8. Regression evidence (final build)

Logs: `/home/claude/evidence/p11/`. The matrix ran on the final build (`P11g`): `game.js` sha256 `efd018d6178ade00…`, copied to `/home/claude/port/baseline/p11-game.js`. The evidence shots were taken on the `P11f` build; `P11g` changes only the bot.

| Check | P10 final | P11 final |
| --- | --- | --- |
| Rules tests | 111/111 | 111/111 |
| Day planner / home layouts / reservations / navigation | 20 / 20 / 6 / 19 | 25 / 23 / 7 / 19 |
| Rig clips / activity sequences / sound cues (new) | — | 8 / 8 / 6 |
| Legal-action audit of the bot | pass | pass (0 writes into game objects, 0 forbidden calls) |
| Bram's life fixtures (in game) | 11/11 | 11/11 |
| Town life fixtures (in game) | 11/11 | 11/11 |
| Activity fixtures (in game, new) | — | 19/19 |
| P02 scenario fixtures | 5/5 | 5/5 |
| Control fixtures | 11/11 | 11/11 |
| Mode fixtures | 7/7 | 7/7 (6/7 before `P11g`, section 5 item 8) |
| Mode planner runs | 9/9 | 9/9 |
| Game's browser suites | 185/185 | 185/185 |
| Real-time check | pass | pass, 0 page errors, 0 console errors |
| Story to the true ending, matched campaigns (`RESEED=1`, seeds 101–104, P10 and P11 bundles side by side) | 4/4 (days 8, 8, 7, 19) | **4/4** (days 8, 8, 7, 15), 0 missed instalments, 0 page errors |

Notes on the Story campaigns (`full-p10.log`, `full-p11.log`):
- **The P10 bundle reproduced its own P10 record exactly:** same days, ticks, lines and hashes on all four seeds.
- **Seeds 102 and 103:** P11 is identical to P10, down to the tick, the log lines and the state hashes.
- **Seed 101:** P11 ends on the same day, 303 ticks later.
- **Seed 104:** P11 ends on day 15 instead of 19. That run had 7 collapses against P10's 6, and 939 log lines against 1,206.
- **Why they differ:** residents now walk, sit, nap and chat differently, which moves the bot's routes and timing. Both bundles reach the true ending on all four seeds.

## 9. Known issues and limits

- **Cues are not occluded:** a cue through a wall is as loud as one in the room at the same distance.
- **The cues were never listened to.** The tests check their gains through a stand-in audio context and the game's cue log, and the browser runs were headless. How they sound is unverified.
- **The sleeper's head can be hidden.** From low side angles, the blanket's raised edge hides the head on the pillow (`strip-1-bed-in`).
- **Petch and Yara meet behind Petch's cottage.** Their door line crosses his house, so he walks about 8 game minutes to get there, and their chat runs about 9 of its 20 minutes.
- **Bench naps fall at dusk** (about 19:00–20:00), so those shots are dim.
- **Pins.** Old Petch is pinned to his source schedule by mq1 stage 0 at the start of a new game, so he has no naps or chats until that stage is done (as in P10).
- **Visual checks covered some bodies only.**
  - Seen in the strips: Bram, Petch, Yara, and Cael and Dorran (a chat in a review run).
  - Checked by test only: the robed bodies (Maren, Cael) in bed; the skinned-vertex test covers all ten builds.
- **Chat geometry is cached for the session.** The town's buildings do not change at runtime today.

## Appendix: every ruling made during P11

Copied from the plan's ledger, in order. Each line gives the decision, why, and what it costs if wrong.

- **Task 1.** Residents lie with the new 'lie' clip; the player's 'sleep' station pose is unchanged — the fixture pins all 64 existing clips — cost if wrong: none.
- **Task 2.** EnterSteps takes the resident's current place (start) as a third argument and exitSteps the pose being shown — entry begins where the walker actually is, exit begins from whatever loop pose is on screen — cost if wrong: none.
- **Task 2.** Privy exit shows the resident while the door is still shut, then opens it; a 0.4 s 'rise' (hidden) stands them up first, so nobody is ever seen seated with the door open — cost if wrong: none.
- **Task 2.** The basin entry adds a 0.3 s 'lean' after the sleeves (hands into the water, splash) — the sleeves end upright and the wash loop is bent over — cost if wrong: none.
- **Task 2.** Turnovers come once per two-minute cycle (gap 70–170 s, side 20–40 s, 1.2 s rolls) instead of "every 60–120 s" — keeps the schedule a pure function of time without iterating history — cost if wrong: slightly sparser turnovers.
- **Task 3.** Root paths of non-walking steps ease with a sine (peak 1.57x the mean speed) instead of the cubic in-out (3x) — a 0.7 m sit-down would otherwise move 0.14 m in one 30 Hz tick — cost if wrong: none.
- **Task 3.** Sequence time is real time, so a 2 s sequence takes 2 game minutes; P09 privyOccupied and P10 sharedPrivy fixtures re-timed (labelled holds lengthened, sampling waits for the observed state) — their assertions are unchanged — cost if wrong: none.
- **Task 3.** A seated meal at home loops with the spoon ('spoon'); a meal at a posed work seat (Petch's bench) keeps the seated sip ('drinkMug') — no bowl there — cost if wrong: none.
- **Task 3.** LifeEvent gains `start` (the block's start minute) so completions can be counted per block — cost if wrong: none.
- **Task 4.** A resident not in a posed spot (walking, waiting, standing at a work stop) answers by holding still while the walker's own talk/wave gestures play; in a spot, the driver plays sit-up (bed), seated talk (stool, bench, nap) or standing talk (basin) — the walker's existing talk timer (5–8 s) sets the length — cost if wrong: none.
- **Task 4.** The spot stays claimed during a conversation and the activity resumes without a new completion; a block that ends during the talk is stepped out of afterwards — cost if wrong: none.
- **Task 4.** Props go away while talking (the spoon is put down) and come back on resuming — cost if wrong: none.
- **Task 5.** Each chat partner is one reservation key (`chatting:<id>`), held by the chat (`chat:<a>+<b>`) and taken for both at once with claimAll once both stand at their places; each place is a spot key held by its resident. Keying by resident, not by chat, is what stops one resident being in two chats — cost if wrong: none.
- **Task 5.** Whether the partner is on the way, waiting or talking is read from the partner's driver (env.peer, read only); ownership stays with the reservations — cost if wrong: none.
- **Task 5.** LIFE_CHAT_WAIT counts from the start of the chat, and only while the partner is neither on the way nor waiting; it is checked while walking too. Counting from arrival would mean Petch (about 8 minutes round his cottage) and Yara (1 minute) never meet. Someone who gives up on the way goes straight to their own doorstep — cost if wrong: next to a pinned partner, a resident turns back after 5 minutes instead of standing at the place for 5.
- **Task 5.** A chat place is the free outdoor point nearest the middle of the line between the doors, not always the middle. The Petch–Yara line runs through Petch's cottage, and the Bram–Dorran line through the smithy — cost if wrong: none.
- **Task 5.** NEIGHBOURS leaves out Maren's cell and Yara's cottage (11.8 m apart). Maren's doorway opens into the chapel, and the line between them has no open ground. The test measures "within 25 m and somewhere to meet" — cost if wrong: one possible pair never chats (their moments never overlap today anyway).
- **Task 5.** Bench naps go to Petch (7 m from the bench) and Yara (14 m), each with a seat of their own, on about half of dry days — cost if wrong: none.
- **Task 5.** A rest shorter than 5 minutes before the chat lengthens the drink before it; one after the chat moves the next block (rest, privy or bed) earlier. Neither ever changes the chat, whose times both plans share — cost if wrong: on chat days, an evening privy visit or bedtime can come up to 4 minutes earlier.
- **Task 5.** Talking to a chatter ends the chat for both; after the talk, each has their own doorstep moment — cost if wrong: none.
- **Task 5.** After a reload in the middle of a chat, both residents are put at their places, waiting, and the chat starts again. Chat state is transient, like reservations (D12) — cost if wrong: none.
- **Task 5.** The P10 twoWayDoorway fixture's labelled override of Vole's routine now goes through the shared town planner too, because drivers no longer plan alone. Its assertions are unchanged — cost if wrong: none.
- **Task 6.** Snore and clink ids include the block start (`snore:<id>:<block>:<n>`) as well as the beat number, so a second sleep after a night privy visit starts its own beats — cost if wrong: none.
- **Task 6.** Cue sounds are layers of data (CUES in audio.ts) played by one `Sfx.cue(kind, vol)`; the five named methods wrap it. The quietness check runs on a stand-in audio context that records every gain ramp — cost if wrong: none.
- **Task 6.** The cue gate runs on the game's own clock (`now`, real seconds at normal speed). Cues are distance-only (no occlusion by walls) and linear down to 0 at the radius — cost if wrong: a cue through a wall is heard at the same volume as one in the room.
- **Task 6.** The spoon clinks once per mouthful, at each 3.5 s spoon cycle's start (spoon in the bowl) — cost if wrong: none.
- **Task 7.** The Task 1 bound on hip height lets lieSide go down to -0.62 (a turned sleeper sinks deeper), and the Task 2 turnover count now reads the roll from hips y — cost if wrong: none.
- **Task 7.** Shots are taken on the game's own frame clock (setExternalClock + frameAt, one tick per frame), so a slow screenshot never skips a frame of a 2 s sequence — cost if wrong: none.
- **Task 7.** Regression found by the matrix and fixed (commit P11g): modes.cjs fiftySwitches failed deterministically on the P11 bundle (it passes on the P10 bundle). The fixture's last "]" stop landed while the bot (explore mode) was in its own talk with Lira, and the bot's stop leaves menus open, so "no menu left open" failed. No key was held once the talk was closed. The residents' new timings moved the bot's campaign, so this latent P04 gap now shows. when the player presses "]", the bot closes a conversation that its own talk task opened, and leaves every other menu for the player. Modes 7/7 on the fixed bundle — cost if wrong: a player who stops the bot mid-talk no longer sees that conversation's text.
