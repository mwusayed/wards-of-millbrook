// The Weight of Rain (Lowglass): FIXTURE saves around the Charter's last evening, labelled as fixtures wherever used.
//   npx tsx tests/fixtures/make-lowglass-fixtures.ts       → tests/fixtures/lowglass-fixtures.json
// Each starts from playtest-fixtures.json "m11" (the legitimate post-ending save with the Charter's rules played forward to
// the morning after M10) and plays M11 and M12 with the node tests' own helpers. Nothing in the body, purse or pack is
// changed from where the rules left it; the clock is moved between steps, as the node tests do.
//   before:  M12 on its last step: the notice is read, the closing not chosen. The Charter is not finished.
//   ending:  M12 finished today. The next chapter must not be offered on this day.
//   after:   one day later, 08:00, standing in the kitchen. The first day the next chapter may be offered.
// A post-landing save ("landing") is added by the chapter's own rules once LG02 can be finished (see the end of this file).
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize, day } from '../../src/sim/state';
import * as S from '../../src/sim/story';
import * as C from '../../src/sim/charter';
import { FAULTS, SHUTDOWN_STEPS, chooseClosing } from '../../src/sim/charter_finale';
import { morning, choose, use, st } from '../charter_helpers';

const DIR = path.dirname(new URL(import.meta.url).pathname);
const M11 = JSON.parse(fs.readFileSync(path.join(DIR, 'playtest-fixtures.json'), 'utf8')).m11;
C.CHARTER.enabled = true;
const KITCHEN: [number, number] = [-31, -7.5];
const out: Record<string, unknown> = {};
const must = (ok: unknown, what: string) => { if (!ok) throw new Error('fixture: ' + what); };

const r = deserialize(JSON.stringify(M11))!, s = r.s;
const pack = (pos = r.extra.pos) => JSON.parse(serialize(s, { ...r.extra, pos, where: 'Millbrook', savedAt: 0, p1: undefined, feed: undefined }));
S.updateQuests(s); morning(s, 10);
choose(s, 'lira', 'Something changed'); choose(s, 'lira', 'isolation plan'); choose(s, 'tolan', 'Assign the prepared');
for (const f of FAULTS) use(s, f);
choose(s, 'renn', 'The ordered shutdown'); for (let i = 0; i < SHUTDOWN_STEPS.length; i++) use(s, 'mbx_f_junction'); use(s, 'mbx_f_junction');
must(st(s, 'mbx_m11') === 'done:4', 'M11 ' + st(s, 'mbx_m11'));
morning(s, 10); choose(s, 'tolan', 'Is it over'); use(s, 'mbx_m_hearing'); choose(s, 'sera', 'How has the week gone'); use(s, 'mbx_m_ledgers');
must(st(s, 'mbx_m12') === 'active:1', 'M12 ' + st(s, 'mbx_m12'));
out.before = pack();
must(chooseClosing(s, 3), 'closing'); S.updateQuests(s); must(st(s, 'mbx_m12') === 'done:2', 'M12 done'); const endDay = day(s);
out.ending = pack();
morning(s, 8); must(day(s) === endDay + 1, 'one day later');
out.after = pack(KITCHEN);
fs.writeFileSync(path.join(DIR, 'lowglass-fixtures.json'), JSON.stringify({ _note: 'FIXTURES made by tests/fixtures/make-lowglass-fixtures.ts from playtest-fixtures.json m11; see that file', ...out }));
console.log('fixtures:', Object.keys(out).join(', '), `(ended day ${endDay})`);
