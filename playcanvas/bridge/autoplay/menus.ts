// Menus: the bot answers the game's own dialogs with their real buttons (the pause menu, the pack, conversations,
// shops, the ledger), in the name of the task that opened them.
import { bot } from './state';
import { say } from './overlay';
import { click } from './world';
import type { Planner } from './planner';

export function handleMenu(g: any, planner: Planner) {
  const wraps = document.querySelectorAll('.modal-wrap'); if (!wraps.length) return;
  const m = wraps[wraps.length - 1].querySelector('.modal') as HTMLElement; if (!m) return;
  if (m.querySelector('[data-save]')) { click(m, '[data-close]'); return; }                 // the pause menu: resume
  if (bot.packUse) {                                                    // the pack is a grid: pick the item, then use it
    const u = bot.packUse;
    if (click(m, `[data-use="${u}"]`)) { bot.packUse = ''; return; }
    if (!m.querySelector(`[data-use="${u}"]`) && m.querySelector(`[data-sel="${u}"]`) && bot.packTries++ < 3) { (m.querySelector(`[data-sel="${u}"]`) as HTMLElement).click(); return; }
    bot.packUse = ''; bot.packTries = 0;
  }
  // a conversation with story in it, whoever it is with (Use can pick a passer-by): raise what the plan allows
  const story = planner.storyButtons(m);
  if (story.length && bot.talkClicks < 6) { bot.talkClicks++; say(`${(m.querySelector('h2')?.textContent ?? '').split(',')[0]} → ${(story[0].textContent ?? '').replace('◆', '').trim().slice(0, 50)}`); bot.pressed.add(story[0].dataset.story ?? ''); story[0].click(); if (bot.pending) bot.pendingUntil = bot.bt + 4; return; }
  let r: boolean | 'done' = 'done';
  const owner = bot.pending ?? bot.task;
  if (owner?.menu && !bot.menuSeen) { r = owner.menu(m, bot.menuStep++); if (r === 'done') bot.menuSeen = true; else if (bot.pending) bot.pendingUntil = bot.bt + 4; }
  if (r === true) return;
  if (click(m, '[data-opt]') || click(m, '[data-next]') || click(m, '[data-ok]')) return;   // stories, visitors, results
  if (!click(m, '[data-close]')) g.closeModal();
}
