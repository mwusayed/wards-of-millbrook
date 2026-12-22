// Test only the change of control from Self-care to the route driver, with a simulated session.
const assert = require('node:assert/strict');
const session = require.resolve('./session.cjs');
const previous = require.cache[session];
let runs = 0, now = 0, modal = false, returned = false, neverCloses = false;
const page = { evaluate: fn => fn() };
global.window = {
  __game: { s: { get minutes() { return now; } }, modalOpen: () => modal },
  __autoplay: { on: true, driver(on) {
    if (on) { assert.equal(modal, false, 'Self-care still has a menu open'); returned = true; }
  } },
};
require.cache[session] = { loaded: true, exports: {
  ev: (p, fn) => p.evaluate(fn),
  run: async () => {
    assert.ok(++runs < 40, 'unbounded menu wait');
    if (runs === 1) { now = 30; modal = true; }
    if (runs === 3 && !neverCloses) modal = false;
  },
} };
const { live, goTo } = require('./drive.cjs');
(async () => {
  await live(page, 0, 0.5);
  assert.ok(returned);
  runs = now = 0; returned = modal = false; neverCloses = true;
  await assert.rejects(live(page, 0, 0.5), /Self-care menu/);
  assert.ok(!returned);
  const A = window.__autoplay;
  let paused = true;
  modal = false; runs = 0;
  A.diag = {};
  A.drive = () => { A.driving = true; };
  const pause = { querySelector: sel => ({
    'h2': { textContent: 'Paused' }, '[data-save]': {},
    '[data-close]': { click: () => { paused = false; } },
  })[sel] };
  global.document = { querySelectorAll: () => paused ? [pause] : [] };
  page.evaluate = fn => {
    const r = fn();
    if (!paused) { A.driving = false; A.drivenDone = 'done:arrived'; }
    return r;
  };
  A.driver = () => {};
  const arrived = await goTo(page, 2, 2);
  assert.equal(arrived.done, 'done:arrived');
  delete global.document;
  console.log('3 handoff checks passed');
})().finally(() => { delete global.window; if (previous) require.cache[session] = previous; else delete require.cache[session]; });
