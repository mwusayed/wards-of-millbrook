// The rules of a game controller: sticks, turning, and which thing in a panel is next. Run: node --import tsx tests/pad.test.ts
import { stick, turn, nextIn, PAD, type Box } from '../src/input/pad';
let ok = 0, bad = 0; const is = (n: string, c: boolean, more: unknown = '') => { if (c) { ok++; console.log('ok  ', n); } else { bad++; console.error('FAIL', n, more); } };
is('a resting stick is still, even one that drifts', stick(0.1, -0.1).every(v => v === 0) && stick(NaN, 0).every(v => v === 0));
is('it starts from nothing, not from a jump', Math.hypot(...stick(0.17, 0)) < 0.02);
is('all the way is all the way, straight or slantwise', Math.abs(Math.hypot(...stick(1, 0)) - 1) < 1e-9 && Math.abs(Math.hypot(...stick(0.8, 0.8)) - 1) < 1e-9);
{ const [x, y] = stick(0.3, 0.6); is('its direction is kept', Math.abs(y / x - 2) < 1e-9); }
is('turning is fine in the middle and quick at the edge', turn(0.2) < 0.35 && turn(1) > 3 && turn(-1) === -turn(1) && turn(0) === 0);
const b = (x: number, y: number, w = 100, h = 40): Box => ({ x, y, w, h });
const list = [b(0, 0), b(0, 60), b(0, 120), b(300, 60), b(300, 0, 40, 40)];
is('down goes to the next row', nextIn(list[0], list, 0, 1) === 1 && nextIn(list[1], list, 0, 1) === 2); is('up comes back', nextIn(list[2], list, 0, -1) === 1); is('across goes across, on the same row', nextIn(list[1], list, 1, 0) === 3 && nextIn(list[3], list, -1, 0) === 1); is('nothing that way stays put', nextIn(list[0], list, 0, -1) === -1 && nextIn(list[0], list, -1, 0) === -1);
{ const wide = [b(0, 0, 400), b(300, 60, 80), b(0, 120, 400)]; is('a small button to one side is not skipped', nextIn(wide[0], wide, 0, 1) === 1 && nextIn(wide[2], wide, 0, -1) === 1); }
is('every button in the list has a use and a name', Object.keys(PAD).length === 16 && Object.values(PAD).every(p => p.does && p.name));
console.log(`${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
