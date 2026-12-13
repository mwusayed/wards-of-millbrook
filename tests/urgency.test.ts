// QoL items 4 and 5 (owner decision, 13 Dec 2026): urgent needs get a severity and a pointer to the nearest relief;
// a collapse wakes you with the body needs eased, not all urgent at once.
import assert from 'node:assert/strict';
import { urgentNeeds, nearestRelief, bearingWord } from '../src/sim/urgency';
import * as B from '../src/sim/balance';
import { newGame, collapse } from '../src/sim/state';

let passed = 0;
const t = (name: string, fn: () => void) => { fn(); passed++; console.log('ok ', name); };
const calm = { calories: 2000, hydration: 2000, fatigue: 10, bladder: 0, bowel: 0, hygiene: 90, stress: 0 };

t('calm needs: nothing urgent', () => assert.deepEqual(urgentNeeds(calm), []));
t('severity: 1 at the urge, 2 near an accident or collapse; the worst first, each with its relief', () => {
  const u = urgentNeeds({ ...calm, bladder: B.T.bladderAccident - 20, hydration: B.T.dehydrated - 1, fatigue: B.T.exhausted + 1 });
  assert.deepEqual(u.map(x => [x.need, x.level, x.relief]), [['bladder', 2, 'privy'], ['hydration', 1, 'well'], ['fatigue', 1, 'bed']]);
});
t('nearest relief: the closest point of that kind, with distance and a compass word', () => {
  const pts = [{ kind: 'privy', x: 10, z: 0 }, { kind: 'privy', x: -3, z: 0 }, { kind: 'well', x: 0, z: -1 }];
  const r = nearestRelief('privy', 0, 0, pts)!;
  assert.equal(r.x, -3); assert.equal(Math.round(r.d), 3);
  assert.equal(nearestRelief('bed', 0, 0, pts), null);
  assert.equal(bearingWord(0, 0, 0, -5), 'N'); assert.equal(bearingWord(0, 0, 5, 0), 'E'); assert.equal(bearingWord(0, 0, -5, 5), 'SW');
});
t('collapse eases the body needs (QoL 5): no urge and no thirst on waking; stress still rises', () => {
  const s = newGame(7);
  Object.assign(s.needs, { bladder: B.T.bladderAccident - 5, bowel: B.T.bowelAccident - 5, hydration: 50, calories: 100, stress: 20 });
  collapse(s, '');
  assert.ok(s.needs.bladder < B.T.bladderUrge && s.needs.bowel < B.T.bowelUrge, 'urges eased');
  assert.ok(s.needs.hydration >= B.T.dehydrated && s.needs.calories >= B.T.starving, 'thirst and hunger eased');
  assert.ok(s.needs.stress >= 35, 'stress still rises');
});
console.log(`${passed} passed`);
