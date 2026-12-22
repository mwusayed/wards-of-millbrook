const assert = require('node:assert/strict');
const { needChargeFunds } = require('./timetable.cjs');
assert.equal(needChargeFunds(30, 0, false), false);
assert.equal(needChargeFunds(24, 0, false), true);
assert.equal(needChargeFunds(0, 1, false), false);
assert.equal(needChargeFunds(0, 0, true), false);
console.log('4 charge checks passed');
