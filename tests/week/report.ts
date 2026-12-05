// Stage B (P12): the coverage table for one trace. Prints Markdown (and writes it when given a second path, and the report
// as JSON when given a third); exits 1 on any unexplained gap. Run: npx tsx tests/week/report.ts <trace.json> [out.md] [out.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { analyse, markdown, type Trace } from './coverage';

const [file, out, json] = process.argv.slice(2);
const trace = JSON.parse(readFileSync(file, 'utf8')) as Trace;
const rep = analyse(trace);
const md = markdown(rep, `Coverage: seed ${trace.seed} (game seed ${trace.gameSeed}), plan days in ${trace.start}..${trace.end}`);
if (out) writeFileSync(out, md);
if (json) writeFileSync(json, JSON.stringify(rep));
console.log(md);
console.log(rep.failures.length ? `COVERAGE FAILED: ${rep.failures.length} unexplained gaps` : 'COVERAGE OK');
process.exit(rep.failures.length ? 1 : 0);
