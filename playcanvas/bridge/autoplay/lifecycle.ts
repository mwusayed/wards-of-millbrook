// Task lifecycle (P03): each task the loop adopts gets an id and a start time; how it ended goes in a short history.
// Recording only: the loop's control flow is the original bot's.
import { bot, Outcome, Task } from './state';

/** The loop adopts a task (from `layer`: 'safety' or the plan's id). */
export function begin(t: Task, layer: string): Task {
  t.id = ++bot.taskSeq; t.layer = layer; t.since = bot.bt;
  if (t.timeout !== undefined) t.deadline = bot.bt + t.timeout;
  return t;
}
/** A task ends (no-op for a task that was never adopted). */
export function end(t: Task | null, outcome: Outcome, why = '') {
  if (!t || t.id === undefined) return;
  if (t === bot.driven) { bot.drivenDone = `${outcome}:${why}`; bot.driven = null; }
  if (bot.traceOn) { const r = bot.traceLog[bot.traceLog.length - 1]; if (r && r.task === t.label && !r.outcome) { r.outcome = outcome; r.why = why; } }
  bot.history.push({ id: t.id, label: t.label, layer: t.layer ?? '', outcome, why, from: +(t.since ?? 0).toFixed(1), to: +bot.bt.toFixed(1) });
  if (bot.history.length > 80) bot.history.shift();
}
