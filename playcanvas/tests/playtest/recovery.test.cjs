const assert = require('node:assert/strict');
const { interrupted } = require('./timetable.cjs');
assert.equal(interrupted(37,38),true);
assert.equal(interrupted(37,37),false);
assert.equal(interrupted(undefined,1),false);
console.log('3 recovery checks passed');
