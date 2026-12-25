# Mobile compatibility report, 0.11.0

**No real phone or tablet has run this build, and nobody has played it with their hands.** Everything below is Chromium on a Linux machine
pretending to be a phone: its screen size, dots per point, notch and touch events are a phone's; its speed, heat, sound, Safari and the feel under a thumb are not.

## What kind of evidence is behind each claim

| Kind | What it means here |
|---|---|
| Rule | A small program runs the rules alone (`tests/*.test.ts`) |
| Emulated | The whole game in Chromium set up as a phone, with touch events sent through the browser's own input |
| Simulated device | A made-up game controller |
| Bot | Auto Play plays by itself |
| Real device | **None** |
| Person | **None** |

## Screens

Every panel was opened by touch and checked at each size: nothing off the screen, nothing under the ✕, no button smaller than a finger needs, the last row reachable.
742 checks, all passed (`playcanvas/tests/mobile/panels.cjs`).

| Upright | Sideways | Notch and home bar |
|---|---|---|
| 360×640 | 640×360 | none |
| 375×667 | 667×375 | none |
| 390×844 | 844×390 | emulated |
| 412×915 | 915×412 | emulated |
| 430×932 | 932×430 | emulated |
| 768×1024 | 1024×768 | none |
| 820×1180 | 1180×820 | none |

## Touch, checked in the emulated phone

| Area | Result | Where |
|---|---|---|
| **The first day by thumbs alone,** sideways and upright: a new game, eat, drink, wash, ask Tolan, a shift at the ledger, pay the instalment. Nobody is moved and nothing is given | 48 of 48 | `first.cjs` |
| Nothing on the screen covers anything else, with a boss, a warning, news and every need at once: 14 sizes, both hands | 84 of 84 | `hud.cjs` |
| Stick, view, attack and dodge with several fingers at once; short taps; ring; drawer; lock-on; quick Mend | 61 of 61 | `fingers.cjs` |
| A call, another app, a lost window, a panel opening or the phone turning in the middle of a run: everything let go | part of the 61 | `fingers.cjs` |
| Left hand, fixed stick, a mouse plugged into a tablet | part of the 61 | `fingers.cjs` |
| Moving the buttons: the game waits, the button stays where it is put, every button can be taken hold of at 14 sizes with either hand, and there is always a way out | 63 of 63 | `arrange.cjs` |
| Every choice on the Touch card and every button under *More*, made in the real Settings page, does what it says | 36 of 36 | `options.cjs` |
| Auto Play: its five aims, taking over, carrying on, journeys, errands, fights, every option, leaving and returning, a page thrown away | 62 of 62 | `auto.cjs` |
| The Weight of Rain: the fork, its ring, a held Peal, a door, the sketch, saving below ground, Auto Play below ground | 36 of 36 | `chapter.cjs` |
| Installing, playing without a network, a dropped download, a half-finished upload, changing over, save files, graphics taken away | 30 of 30 | `app.cjs` |
| The phone's Back button in play, in every kind of panel, on the title and after a reload; no reload by a pull down. Panels opened while Auto Play plays | 41 of 41 | `back.cjs` |
| The one-file page by itself and inside a locked-down frame, with storage and without | 25 of 25 | `framed.cjs` |
| A game controller, simulated, in play and in panels; one the browser does not know, left alone | 72 of 72 | `pad.cjs` |

All files are in `playcanvas/tests/mobile/`.

## Browsers

| Browser | What should happen | Evidence |
|---|---|---|
| Chrome on Android | Everything, with Install and full screen | Emulated only |
| Samsung Internet, Edge and others built on Chromium | As Chrome | Not tried |
| Safari on iPhone | Plays in the page. Full screen only from the Home Screen icon. No vibration | **Not tried.** Written from Apple's and WebKit's own pages ([research](../dev/MOBILE-RESEARCH.md)) |
| Safari on iPad | As iPhone; full screen may be offered in the page | Not tried |
| Firefox on Android | Should play; installing depends on its version | Not tried |

It needs WebGL 2 and about 6 MB of download. An old phone without WebGL 2 gets a message in place of the game.

## Try these first on a real phone

1. Does the first tap start the sound, and does it stop when you leave the page?
2. Do your thumbs reach Attack, Use and the stick without stretching? Try Large and *Move the buttons*.
3. Lock the phone in the middle of a walk, wait a minute, unlock. It should be paused and saved.
4. iPhone: add it to the Home Screen, play, close it, open it again. Is the save there?
5. Turn on flight mode and open the icon.
6. Android: swipe in from the side, as for Back. It should pause, not leave. Does a thumb at the edge set it off in a fight?
7. Let Auto Play run for fifteen minutes. Note the heat, the battery used and the frame rate ([how](PERFORMANCE.md#how-to-measure-it-on-your-own-phone)).
