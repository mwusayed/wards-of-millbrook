# N10 — Four repeatable public-work templates (mbx_k01–mbx_k04)

Branch `playcanvas-port`. Not published. Source: `src/sim/charter_work.ts`. Tests: `tests/charter_work.test.ts` and route Q in `playcanvas/tests/charter.cjs`.

## How a template runs

Each template is one quest that holds **one accepted instance at a time**. It is not 60 generated promises.

- **Instance id.** `mbx_k0N-<seq>`. `seq` goes up on acceptance and is never reused.
- **Generator.** A seeded pick: `hashString("mbx_k0N:<seq+1>:<day>")` over the variants that are open now. The same day and instance always give the same job, including after a reload.
- **Disclosure.** The offer opens a review stage. It shows the fee, the materials and their cost (already taken out of the fee), the target, who is affected, and the window. Reading changes nothing.
- **Payment.** `payOnce` writes the receipt note `mbx:n:paid:<id>` before paying. A second completion, a reload, or a second board use pays nothing. Each payment logs one receipt line.
- **Reset.** The morning after completion, the quest clears so a new instance can be offered.
- **Kept apart from the base game.** Nothing touches `s.active`, the contract board, contract pay or loot tables. Job animals carry their own tag (`mbx_k03`), so they can never advance a base sweep contract.

## The templates

| | Offered by | Variants (bindings) | Fee | Completion |
|---|---|---|---|---|
| K01 A Work Order with a Witness | Brannic | notice bracket (`mbx_notice`), well winch bracket (`mbx_toolmark`), Bram's shelf bracket (`mbx_shelf`) | 16–20 | Client signs (appointment), or a public completion record on the square board |
| K02 Carry What the Road Allows | Brannic | Tomlin (town, always open), Greta (Ashford), Hesk (Fernhollow), Treloar (Gullhaven); cargo is described only | 12 / 28 / 30 / 32 | Recipient signs a slip; Brannic pays on proof |
| K03 A Threat Worth Naming | Fenn | wolves (two tagged wolves), broken tool (split saw-horse), mistaken tracks (a stray dog) at the north work yard (-30, 52.5), out in the Vale | 24 | Two clues → the remedy the clues support → walk the route → report to Fenn |
| K04 The Next Inspection | Brannic; approved by the policy's maintainer | sluice, service stone, junction; 2–3 checks; fault or pass seeded per instance | 15 | File with the maintainer (register: counter clerk · consent: Sera · circuits: Lira · board: Brannic), or a pending public record if they are absent; then hang the tag or restriction notice |

## Constraints, cooldowns, cancellation

- **Cooldown.** A repaired or inspected target is not offered again for 3 days.
- **Closed roads** are never generated. A delivery needs its place discovered; the town delivery is always open.
- **Cancellation.**
  - Withdrawing before materials are used costs nothing (K01 stages 0–1, K02 before hand-over, K03 before the remedy, K04 at review).
  - After materials are used, no withdraw is offered and progress is kept.
- **Missed window.** Brannic renegotiates with no charge. There is no random expiry.
- **K03.**
  - Only the job's own two animals count. Kills elsewhere, and any kill in the broken-tool or tracks variants, do nothing.
  - A retreat beyond 45 m, or falling, settles the animals and keeps the clues.
  - Fighting drops ordinary loot under the existing rules.
- **K04** reads the committed policy and has no option that changes `mbx_m10`.
- **No items.** No job adds an item; the parcel is not an item. There is nothing to sell, so a full inventory changes nothing.
- **One route only.** The catalogue's choice between a fast exposed route and a safe route is not offered: each road in the game has one route. This is a documented gap.

## Economy comparison

- The base courier notices pay 22–32 in town and up to about 42 at the Lodge.
  - K01 pays no more than the cheapest town courier, and the tests assert this.
  - K02 regional fees sit inside the courier band. K03 sits between courier and recovery.
- Forty simulated days of taking every K01 paid exactly one fee per finished instance. Every receipt id is unique.

## Results

- **Node tests** (`tests/charter_work.test.ts`, 6 tests, run):
  - Disclosure; cancellation before materials; one fee after a repeat and after a reload.
  - Missing client at 21:00 → public record; cooldown.
  - K02 closed roads; renegotiation; a full pack is unchanged.
  - K03 kills cannot close the broken-tool job; the retreat checkpoint.
  - K04 under all four policies: approver and wording; the missing reviewer leaves a pending record; M10 untouched; same result after a reload.
  - The 40-day loop.
- **Mutation checks**, each caught by a failing test:
  - removing the receipt guard;
  - allowing closed roads;
  - letting kills close the tool job;
  - removing the cooldown;
  - a retreat that loses the clues.
- **Browser route Q:** 128/128. After the M12 ending it plays three jobs:
  - K01: accept, materials, repair, a public record at night (one receipt line, one fee, though the board was used twice).
  - K03: the variant the seed gave was the broken tool; a stray kill does not close it; paid 24.
  - K04: under the Register, filed at the counter.
  - Screenshot: `playcanvas/audit/n10/Q10-work-yard.png`.
- **The yard is dangerous.** On the first run the tester was killed by the Vale's ordinary hounds while at the yard. Route Q now tops up the tester's health there (labelled), as it does for the M11 fight. This matches the catalogue: K03 is set in wilderness contract areas.
- **Not played in the browser:** K02, and the wolves variant of K03 (the route handles it if the seed picks it). Both are covered by the node tests.
