# Versions

The game's own number (`package.json` `version`, 0.9.4) stopped moving when the PlayCanvas port began. PlayCanvas
publishes carry their own labels (0.9.5–0.9.9) and build ids. Each bundle's manifest records the commit it was built
from and whether the tree was clean (`playcanvas/build.mjs`); `__autoplay.build` reports the same in a running game.
The title screen shows no version.

**Save compatibility:** one key, `wards-of-millbrook-save-v1`, and one format for every row below. The Charter keeps
its state in `story.flags` (`mbx:` keys), so older saves load in newer builds. A save from the original Three.js build
loads too (`playcanvas/tests/fixtures.cjs`).

| Build | Source | Date | Label | PlayCanvas | Published | Evidence |
|---|---|---|---|---|---|---|
| Original web build | `main` | Nov 2026 | 0.9.4 | — | — | `docs/qa/evidence/` |
| First PlayCanvas primary | `e6ca586` (its build is byte-identical to the deployed v0.9.5 bundle: `playcanvas/audit/P01_CONSOLIDATION.md`) | 2 Dec 2026 | 0.9.5 | build 799017 (that this id is the 0.9.5 bundle is likely, not recorded) | yes (former primary) | `playcanvas/audit/P24_RELEASE.md` §8 |
| Candidate 2 (F5) | `cc334b1` | 13 Dec | 0.9.6 | 802535 | yes | P24 §7 |
| Candidate 3 (P18 glow) | `9b235f4` (record `bd1a132`) | 13 Dec | 0.9.7 | 802536 | yes (primary, then replaced) | P24 §8 |
| Candidate 4 (P17) | record `e32de6c` | 13 Dec | 0.9.8 | 802542 | yes (primary until 19 Dec) | P24 §9, `evidence/rc4/` |
| Candidate 5 | bundle from `a81465b`; loader fix and publish record `a4fc6aa` | 19 Dec | 0.9.9 | **804814 (primary)**; 804813 broken, kept | **yes: the public build** at https://playcanv.as/p/C17x3tGW/ | P24 §10, `evidence/rc5/` (sha256 `3714c6b9…`) |
| N-pack (the Charter) | `819f80a` | 19–20 Dec | — | — | no (development branch) | `narrative/N11_HANDOVER.md` |
| Candidate 6 (the Charter) | `1da55cb`, built clean (`dirty: false`) | 20 Dec | 0.9.10 | 804921 (https://playcanv.as/b/c4e4ec3c), **not primary** | published, not public: 804814 stays primary | `playcanvas/audit/evidence/rc6/` (sha256 `1a247b2f…`) |

**Candidate 6 notes.** Asset 319178817's file was replaced in place with the 537,517 B bundle (served bytes checked against the
hash, gzip magic present), with the loader unchanged since `a4fc6aa`. Checked locally before upload: it boots to the title and starts a
new game with no page errors. Checked on the published build URL (https://playcanv.as/b/c4e4ec3c): it boots to the title, and the running game reports build `1da55cb849c4`, `dirty: false`.
The playtest pass is unfinished, so don't make 804921 primary until it is done. **The Editor now holds the 0.9.10 bundle:** any new
publish ships it. To put 0.9.9 back in the Editor, rebuild it from `a81465b` in a clean checkout (`node playcanvas/build.mjs`), check sha256 `3714c6b9…` and 431,566 B, then upload it the same way (the `evidence/rc5/` folder is not in the repo).

**Unverified mappings.** Which PlayCanvas build id carried 0.9.5 is not recorded (799017 is the likely one); marked as
such rather than guessed. The candidate rows' bundle hashes are in
P24_RELEASE.md.
