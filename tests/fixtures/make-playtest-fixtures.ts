// Playtest pass: FIXTURE saves for the browser gap checks (labelled as fixtures wherever they are used).
//   npx tsx tests/fixtures/make-playtest-fixtures.ts       → tests/fixtures/playtest-fixtures.json
// Each starts from the legitimate post-ending save (charter-post-v5.json "free") and plays the Charter's rules forward
// with the node tests' own helpers (the same choices as the tests; the clock is moved between steps, as the node tests
// do). They are saves the game loads with Load game/Continue like any other:
//   k02:  M01 and M02 done (so Brannic offers deliveries); no region reached, so only the town delivery exists.
//   m03:  M01 and M02 done, M03 offered (for the witness fallback: the clerk's route through Lira's public diagram).
//   m11:  M01–M10 done with the Custodial Register activated, the next morning (for the finale played with normal
//         health, supplies and needs: nothing in the body is changed from where the rules left it).
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize } from '../../src/sim/state';
import * as S from '../../src/sim/story';
import * as C from '../../src/sim/charter';
import { morning, setHour, choose, use, playM01, playM02 } from '../charter_helpers';
import { playM03, playM04, playM05, playM06, playM08 } from '../charter_flow';

const DIR = path.dirname(new URL(import.meta.url).pathname);
const FIX = JSON.parse(fs.readFileSync(path.join(DIR, 'charter-post-v5.json'), 'utf8'));
C.CHARTER.enabled = true;
const start = () => { const r = deserialize(JSON.stringify(FIX.free))!; S.updateQuests(r.s); return r; };
const st = (s: any, q: string) => s.quests[q] ? `${s.quests[q].state}:${s.quests[q].stage}` : 'none';
const out: Record<string, unknown> = {};

{ const r = start(), s = r.s; morning(s, 9); playM01(s); playM02(s); morning(s, 9); if (st(s, 'mbx_m02') !== 'done:4') throw new Error('k02: M02 ' + st(s, 'mbx_m02')); out.k02 = JSON.parse(serialize(s, r.extra)); }
{ const r = start(), s = r.s; morning(s, 9); playM01(s); playM02(s); morning(s, 10); out.m03 = JSON.parse(serialize(s, r.extra)); }
{
  const r = start(), s = r.s; morning(s, 9); playM01(s); playM02(s); morning(s, 10);
  playM03(s); morning(s, 10); playM04(s); morning(s, 10); playM05(s); morning(s, 10); playM06(s);
  morning(s, 10); choose(s, 'brannic', 'What else does the hearing need'); use(s, 'mbx_m_ledgers'); use(s, 'mbx_m_ledgers'); use(s, 'mbx_m_ledgers'); choose(s, 'brannic', 'people still argue about');
  playM08(s, 1); morning(s, 10);
  choose(s, 'brannic', 'ready to hear it'); use(s, 'mbx_m_hearing'); choose(s, 'brannic', 'Present the findings');
  choose(s, 'brannic', 'written objection on file'); choose(s, 'brannic', "doesn't settle who pays"); use(s, 'mbx_m_hearing');
  if (st(s, 'mbx_m09') === 'active:3') choose(s, 'tolan', 'roles and budget');
  choose(s, 'brannic', 'Anonymised findings only'); morning(s, 10);
  choose(s, 'brannic', 'board ready for a choice'); use(s, 'mbx_m_hearing'); choose(s, 'brannic', 'Draft: Custodial Register'); choose(s, 'brannic', 'Activate the drafted policy');
  morning(s, 9);
  if (st(s, 'mbx_m10') !== 'done:3') throw new Error('m11: ' + ['mbx_m03', 'mbx_m04', 'mbx_m05', 'mbx_m06', 'mbx_m07', 'mbx_m08', 'mbx_m09', 'mbx_m10'].map(q => q + ' ' + st(s, q)).join(', '));
  out.m11 = JSON.parse(serialize(s, r.extra));
}
fs.writeFileSync(path.join(DIR, 'playtest-fixtures.json'), JSON.stringify({ _note: 'FIXTURES made by tests/fixtures/make-playtest-fixtures.ts from charter-post-v5.json; see that file', ...out }));
console.log('fixtures:', Object.keys(out).join(', '));
