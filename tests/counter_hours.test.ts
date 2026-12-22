import assert from 'node:assert/strict';
import { onDuty } from '../src/sim/charter';
import type { GameState } from '../src/sim/state';
// All three possible keepers of the Counting House book. Pure schedule check, no save edited.
for (const npc of ['tolan', 'lira', 'brannic']) {
  let open = 0, alone = 0;
  for (let minutes = 0; minutes < 1440; minutes++) {
    const s = { minutes } as GameState;
    if (onDuty(s, npc)) { open++; if (!onDuty(s, 'lira')) alone++; }
  }
  console.log(npc, 'minutes on duty', open, 'without Lira', alone);
  assert.ok(open > 0);
  assert.equal(alone, 0);
}
