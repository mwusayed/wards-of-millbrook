// The Weight of Rain is unfinished: an ordinary build must hold none of it. This reads the two bundles as text.
//   node playcanvas/tests/lowglass/absent.cjs <ordinary game.js> <chapter game.js>
const fs = require('fs'), assert = require('assert'); const [off, on] = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8'));
const words = ['Quarter Inch of Thursday', 'Hands Off the Line', 'Veya Marr', 'Chalk Landing', 'freight arch', 'Return Plate', 'Rime Rail', 'lg_cup', 'lg_knock_', 'lg_shoe_', 'lg_z1_', 'The record of this job', 'GAUGE HOUND', 'survey slab', 'gauge_hound', 'Gauge Hound'];
let bad = 0; for (const w of words) { const a = off.split(w).length - 1, b = on.split(w).length - 1; if (a) { bad++; console.log(`FAIL the ordinary build holds "${w}" (${a})`); } if (!b) { bad++; console.log(`FAIL "${w}" is not in the chapter build either: this list is out of date`); } }
assert.equal(bad, 0); console.log(`ok   none of ${words.length} names of the chapter is in the ordinary build (${off.length} characters against ${on.length})\n1 passed`);
