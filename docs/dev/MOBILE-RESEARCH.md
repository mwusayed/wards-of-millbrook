# Mobile: what was looked up, and what was done with it

Phase 2 of the mobile cycle (0.11.0, 24 December 2026). About fifteen searches and page reads. Where a line says "players say", it is a forum or a
review, not a measurement. Rows without a link were read in this pass, but the page's address was not kept. No other game's art, layout or text was copied.

## Platform facts

| Found | Source | What the game does |
|---|---|---|
| A rough target for low-end phones is 100–200 draw calls a frame | [PlayCanvas, general guidelines](https://developer.playcanvas.com/user-manual/optimization/guidelines/) | Static things merged; the light phone quality draws 68–192 in the seven places measured ([numbers](../qa/PERFORMANCE.md)) |
| The pixel ratio can be changed while running | [PlayCanvas, device pixel ratio](https://developer.playcanvas.com/user-manual/optimization/runtime-devicepixelratio/) | A cap per quality, and a resolution that follows the frame time |
| Hidden is the last state a page can rely on seeing; `unload` should not be used; freeze and resume are Chromium's only | [Chrome, page lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) | The game saves when it is hidden, not when it is closed. Auto Play's note of where it was is written then too |
| Wake Lock was broken in iPhone Home Screen apps until Safari 18.4 | [Safari 18.4 release notes](https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes.md), [WebKit bug 254545](https://bugs.webkit.org/show_bug.cgi?id=254545) | Asked for, and when refused the game carries on without it |
| A Wake Lock is let go when the page is hidden | [WebKit bug 255363](https://bugs.webkit.org/show_bug.cgi?id=255363) | Asked for again on return; checked once a second |
| An iPhone page cannot fill the screen; a Home Screen app does | WebKit (as of March 2026) | The full-screen button is not shown there. The Install card says how to add the icon |
| Safari may clear a site's storage after seven days without a visit; a Home Screen app is counted apart | WebKit's storage policy | Save files out and in; a button that asks for lasting storage; the guide says the icon has its own saves |
| A file download inside an iPhone Home Screen app can strand the page | [WebKit bug 290847](https://bugs.webkit.org/show_bug.cgi?id=290847) | The phone's share sheet is used first, a download only when there is none |

## Touch control design

| Found | Source | What the game does |
|---|---|---|
| Frequent controls at least 44 points, others at least 28; show the stick where the thumb lands; turn the view by direct touch, not a second stick; hide what does nothing now; menus along the top | [Apple, game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md) | All of it. The view is a swipe; Reload, Mend and Lock on come and go |
| Touch targets at least 48 dp | Android accessibility guidance | Panel buttons are 44 points or more with their margins; deed buttons are larger |
| One big attack button with the skills fanned round it; skills aim at the nearest enemy unless you hold and aim | [TechRadar on Diablo Immortal](https://www.techradar.com/news/ive-played-diablo-immortal-how-blizzards-dark-action-rpg-plays-on-smartphones), [Wikipedia](https://www.wikipedia.org/wiki/Diablo_Immortal) | The fan and the hold-to-aim are used. Automatic targeting is not: shots go where you look, with help you can turn off |
| Players asked for skill buttons they can move, and it was added later | [Blizzard patch notes](https://news.blizzard.com/diablo-immortal/23805083) | Every button can be moved from the first version |
| Players say a new joystick should not replace what they know, and ask to move and resize buttons | [Minecraft feedback, 604 comments](https://feedback.minecraft.net/hc/en-us/community/posts/4681918652045) | Floating or fixed stick, four sizes, moved buttons, and the keyboard and mouse unchanged |
| Everyday actions on one side, situational ones on the other; a side panel with small and full states | RuneScape and Old School RuneScape on mobile | The Auto Play strip (small) and its window (full) |
| The quest route can be walked for you | Black Desert Mobile | Auto Play's *Walk me to*, which stops on arrival. Albion Online's mobile game has none |
| Ghost touches and stuck sticks are the common complaint | Wuthering Waves, Genshin Impact players | Every finger has one owner; a cancelled touch, a panel, a turn of the phone or a call lets go of everything (`playcanvas/tests/mobile/fingers.cjs`) |
| A controller suits longer sessions, and turns menus into work unless they can be steered | [Blizzard Watch](https://blizzardwatch.com/2022/06/06/diablo-immortal-mobile-vs-pc/) | Controllers move a highlight through every panel |

## Decided against

- **Automatic targeting and automatic fire.** The fights here are about where you stand and look.
- **A second stick for the view, and tilting the phone to aim.** Slower than a swipe, or a sensor permission for little.
- **Notifications, accounts, cloud saves, an app-store wrapper.** They need a server or a paid account, which the brief rules out.
- **Pretending to play while the page is hidden.** Browsers stop it. The game says so.
- **Models from Blender.** The world is boxes and simple shapes built in code. Imported meshes would add downloads and draws and would not match.

Not looked up: Vendir, Pascal's Wager and The Elder Scrolls: Blades, and any vendor's own figures on heat and battery.
