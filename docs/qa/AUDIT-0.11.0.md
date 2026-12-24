# Audit before the mobile cycle, and what came of it

24 December 2026, on 0.10.1 (`34df176`). Earlier reports were not taken at their word: each area below was checked in the code or by running it.

## What the game really had

| Area | Checked by | Finding |
|---|---|---|
| P00–P25 | [Requirement matrix](../dev/REQUIREMENTS.md), the named files, the headless programs | In the code and passing. P19 (real hardware) and P25 (people) have never been done and cannot be done here |
| N00–N11, the 60 Charter quests | Quest data against the catalogue; Charter tests | All 60 are there and can be finished |
| The Weight of Rain, 25 units | Tracker, quest data, chapter tests | 10 main and 8 side stories, 2 repeatable jobs, 7 rooms and the way in, 6 techniques, 8 kinds of work machine, 12 machines to solve, all in play. Painted textures are plain colours; nobody has listened to the sounds |
| Enemies, people, regions | `enemy-*`, `life`, `habits`, `lights`, `fixtures` suites | Working. Imps deaf and the drowned's movement are the owner's choice, not faults |
| Saves | Fixtures from the original web build and 0.9.14 | Open and carry on |
| Old pages | [Status](../STATUS.md), [Roadmap](../ROADMAP.md) | November plans, kept as history. They do not describe the game now |

## What was missing or wrong

| # | Found | Now |
|---|---|---|
| 1 | No way to play by touch: no stick, no buttons, desktop-sized panels, no viewport line on the page | Built |
| 2 | Auto Play could only be steered by keys, and an interrupted journey was forgotten | A strip and a window; the body is handed over at once; journeys and errands are kept |
| 3 | Auto Play in Story mode decided who got the ward-stones and answered Fenn's lure by itself | It stops and leaves them to you, unless you say otherwise |
| 4 | A phone hiding the page could lose everything since the last save, and a fight went on when you came back | Saved as it hides; paused on return |
| 5 | Nothing to install, nothing kept for playing offline, no way to carry saves to another device | An installable package; save files |
| 6 | 330–916 draws a frame in the seven towns and gates | 201–436 for the same picture, 68–192 on the light phone quality |
| 7 | If the device took the graphics away, the screen stayed black | Saved, said, and picked up again |
| 8 | **Esc closed a panel without telling it.** Leaving the ledger that way left you stuck at the desk; a chest was not saved; a panel inside a panel could not be closed | Fixed (`playcanvas/tests/closing.cjs`: 6 checks failed before, all 14 pass) |
| 9 | The last row of the pack ran under its own tiles, on desktop too | Fixed |
| 10 | The prompt always said E, whatever key you had chosen | It names your key, your button or your thumb's |
| 11 | The F3 draw count could be zero or several frames' worth | Each frame's own |
| 12 | No game controller | Added |

## Left as it was, on purpose

The story, the endings, the prices, the fights, the save format, the default keys and every owner decision still open.
