// Auto play: press "]" to let the game play itself while you watch; "]" again to take over.
// It plays through the game's own controls: movement keys from your Settings, the camera, Use, fire, reload, and
// the real buttons in the real menus. It follows the quest chain to the ending (the wards settled, the debt
// cleared), keeps itself fed, watered, rested and supplied, and learns from what goes wrong: defeats raise its
// preparation, spots where it got stuck are avoided, and stalled quests make it try other conversation choices.
// That memory is kept in this browser between sessions.
//
// Layout (P03): state (shared fields) · memory · nav (walk grids) · input · overlay · world (reads) · actions (shared
// legal actions) · safety · story (the Story plan) · arbiter (safety, then the plan) · combat · menus · this loop.
import { bot, ready, W } from './state';
import { mem, MEM_KEY, learn, saveMem, reloadMem } from './memory';
import { areaAt, buildGrid, cellOf, findPath } from './nav';
import { bind, flushTaps, held, key, releaseAll, releaseInputs, tap, taps } from './input';
import { lines, say, ui, stoppedNotice } from './overlay';
import { canReload, click, enemiesNear } from './world';
import { prepFor } from './actions';
import { decide, lastLayer } from './arbiter';
import { begin, end } from './lifecycle';
import { fight, face } from './combat';
import { handleMenu } from './menus';
import { story } from './story';
import type { Planner } from './planner';

/** The plan the bot follows (Story; the other modes arrive in P04-P07). */
let planner: Planner = story;
/** Which build this is (commit, uncommitted changes, game version), from the build script. */
declare const __WARDS_BUILD__: { commit: string | null; dirty: boolean; game: string } | undefined;
const BUILD = typeof __WARDS_BUILD__ !== 'undefined' ? __WARDS_BUILD__ : null;

function tick(dt: number) {
  const g = W.__game; if (!bot.on || !g) return;
  bot.bt += dt;
  flushTaps();                                                       // key-ups of earlier taps that are due
  const s = g.s, P = g.player;
  if (bot.lastCollapses < 0) bot.lastCollapses = s.stats.collapses;
  if (s.stats.collapses > bot.lastCollapses) {                       // a defeat: remember where, prepare better next time
    bot.lastCollapses = s.stats.collapses;
    const gateNight = g.S.questActive(s, 'mq4') && s.quests.mq4.stage === 2;
    const where = bot.lastArea === 'mill' ? 'mill' : bot.lastArea === 'chapel' ? 'chapel' : gateNight ? 'gate' : 'vale';
    if (where === 'mill' || where === 'chapel') { bot.fellHere = true; bot.breathUntil = bot.bt + 90; }
    mem.defeats[where] = (mem.defeats[where] ?? 0) + 1; const p = prepFor(where);
    learn(`Collapsed in the ${where === 'gate' ? 'gate fight' : where}: next time bring ${p.bandage} bandages, ${p.bread} loaves and ${p.rounds} rounds`);
  }
  if (s.gameover === 'won' && !s.story.wardsDone) {      // the house is free, but the wards are not settled: go on
    if (g.modalOpen() && bot.bt > bot.menuAt + 0.8) { bot.menuAt = bot.bt; const wr = document.querySelectorAll('.modal-wrap'), m = wr[wr.length - 1]?.querySelector('.modal') as HTMLElement; if (m && !click(m, '[data-cont]')) click(m, '[data-next]'); }
    ui(true, 'The debt is paid early: going on to settle the wards'); return;
  }
  if (s.gameover) {
    if (s.gameover === 'won') { mem.endings++; saveMem(); stop(s.story.wardsDone ? 'The wards are settled and the debt is paid: the game is complete' : 'The debt is paid: an ending reached'); }
    else { mem.debtLost++; learn('Lost the house to the debt: pay the instalments earlier'); stop('Game over: ' + s.gameover); }
    return;
  }
  if (!g.modalOpen()) bot.talkClicks = 0;
  if (g.modalOpen()) { releaseAll(); if (bot.bt > bot.menuAt + 0.45) { bot.menuAt = bot.bt; handleMenu(g, planner); } return; }
  const a = areaAt(P.pos.x, P.pos.z); if (a) bot.lastArea = a.id;
  if (a?.id === 'vale') { bot.fellHere = false; bot.retreating = ''; }
  if (a && (!a.cells || performance.now() - (a.at ?? 0) > (a.id === 'vale' ? 30000 : 8000))) buildGrid(g, a);
  if (P.action && !P.action.upper) { releaseAll(); return; }     // sleeping, washing, sitting: wait
  if (bot.pending && bot.bt > bot.pendingUntil) { if (bot.pending.menu && !bot.menuSeen) end(bot.pending, 'menu-timeout', 'no menu answered'); bot.pending = null; }
  // falling back out of a dungeon: run for the exit, only turning on what is right on top of us
  if (fight(g, dt, bot.task?.fightR ?? (g.world.dungeon ? 26 : 22))) { ui(true, bot.task?.label ?? 'Fighting'); bot.path = []; return; }
  if (bot.strafing) { key(bind(g, 'left'), false); key(bind(g, 'right'), false); bot.strafing = false; }
  if (bot.backing) { key(bind(g, 'back'), false); bot.backing = false; }
  if (s.ammo.mag === 0 && canReload(s) && !g.holstered() && g.player.slot === 'carbine' && bot.bt > bot.reloadAt) { tap(bind(g, 'reload')); bot.reloadAt = bot.bt + 3; }
  if (!g.holstered() && !g.world.dungeon && P.pos.z < 32 && Math.abs(P.pos.x) < 42 && !enemiesNear(g, 30).length) g.toggleHolster();   // folk dislike a drawn gun
  if (!bot.task || bot.bt > bot.nextThink) {
    const nt = decide(g, planner); bot.nextThink = bot.bt + 1.5;
    if (nt && (!bot.task || nt.label !== bot.task.label)) { end(bot.task, lastLayer === 'safety' && bot.task?.layer !== 'safety' ? 'preempted' : 'replaced', nt.label); bot.task = begin(nt, lastLayer); bot.path = []; if (!bot.pending) { bot.menuStep = 0; bot.menuSeen = false; } say(nt.label); }
    else if (nt && bot.task) { bot.task.x = nt.x; bot.task.z = nt.z; bot.task.faceX = nt.faceX; bot.task.faceZ = nt.faceZ; bot.task.hold = nt.hold; }
    if (!nt) { end(bot.task, 'dropped', lastLayer); bot.task = null; }
  }
  // a task with a deadline that has passed: give it up for now (its cooldown keeps it from coming straight back)
  if (bot.task?.deadline !== undefined && bot.bt > bot.task.deadline) { end(bot.task, 'timeout'); if (bot.task.cd) bot.cooldown[bot.task.cd] = bot.bt + (bot.task.cdFor ?? 12); bot.task = null; bot.path = []; bot.nextThink = 0; releaseAll(); ui(true, 'Thinking…'); return; }
  if (!bot.task) { releaseAll(); ui(true, 'Thinking…'); return; }
  ui(true, bot.task.label);
  if (!a) { releaseAll(); return; }
  const dist = Math.hypot(bot.task.x - P.pos.x, bot.task.z - P.pos.z);
  if (dist <= bot.task.near) {
    key(bind(g, 'forward'), false); key(bind(g, 'sprint'), false);
    if (bot.task.use) {
      const off = face(g, bot.task.faceX ?? bot.task.x, 1.0, bot.task.faceZ ?? bot.task.z, dt);
      if (off < 0.25 && bot.bt > bot.usedAt + 1.2) {
        bot.usedAt = bot.bt; tap(bind(g, 'interact'));
        if (bot.task.cd) bot.cooldown[bot.task.cd] = bot.bt + (bot.task.cdFor ?? 12);
        bot.task.after?.(); end(bot.task, 'done', 'used'); bot.pending = bot.task; bot.pendingUntil = bot.bt + 4; bot.menuStep = 0; bot.menuSeen = false; bot.task = null; bot.nextThink = bot.bt + 1.2;
      }
    } else if (bot.task.hold && bot.task.hold()) { /* hold this ground: what we came for comes to us */ }
    else { end(bot.task, 'done', 'arrived'); bot.task = null; bot.nextThink = 0; }
    return;
  }
  if (bot.bt < bot.escEnd) { key(bind(g, 'forward'), false); key(bind(g, 'back'), bot.bt < bot.escMid); key(bot.escSide, bot.bt >= bot.escMid); return; }
  if (bot.escSide) { key(bind(g, 'back'), false); key(bot.escSide, false); bot.escSide = ''; }
  // walk the path (in this area; a target elsewhere is reached through its door, which the plan names)
  const want = `${a.id}:${Math.round(bot.task.x)}:${Math.round(bot.task.z)}`;
  if (!bot.path.length || bot.pathFor !== want) {
    // no way through: forget the temporary blocks, then the learned ones; failing that, head straight for it
    let pth = findPath(a, P.pos.x, P.pos.z, bot.task.x, bot.task.z);
    if (!pth) { a.temp.clear(); pth = findPath(a, P.pos.x, P.pos.z, bot.task.x, bot.task.z); }
    if (!pth) { buildGrid(g, a, false); pth = findPath(a, P.pos.x, P.pos.z, bot.task.x, bot.task.z); }
    if (!pth) { bot.navFailures++; bot.lastNavFailure = { x: +P.pos.x.toFixed(1), z: +P.pos.z.toFixed(1), tx: +bot.task.x.toFixed(1), tz: +bot.task.z.toFixed(1), area: a.id, at: +bot.bt.toFixed(1) }; pth = [{ x: bot.task.x, z: bot.task.z }]; }
    bot.path = pth; bot.pathFor = want;
  }
  while (bot.path.length > 1 && Math.hypot(bot.path[0].x - P.pos.x, bot.path[0].z - P.pos.z) < 0.7) bot.path.shift();
  const wp = bot.path[0], off = face(g, wp.x, P.pos.y + 1.62, wp.z, dt, 4);
  P.pitch += (0 - P.pitch) * Math.min(1, dt * 3);
  key(bind(g, 'forward'), off < 0.7);
  key(bind(g, 'sprint'), off < 0.3 && (dist > 25 || !!bot.retreating || bot.fleeing) && !s.staminaLocked && s.stamina > (bot.retreating || bot.fleeing ? 5 : 35));
  if (bot.bt - bot.lastPos.t > 1.5) {
    const moved = Math.hypot(P.pos.x - bot.lastPos.x, P.pos.z - bot.lastPos.z);
    if (moved < 0.4 && held.has(bind(g, 'forward'))) {
      bot.stuck++; tap(bind(g, 'jump'));
      if (bot.stuck > 1) {
        bot.stuckEvents++;
        // something the map does not know about is in the way: block the cells just ahead (and remember them if it
        // keeps happening), step sideways, plan again
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
        for (let d = 0.4; d <= 1.0; d += 0.25) for (let sd = -0.5; sd <= 0.5; sd += 0.25) { const [cx, cz] = cellOf(a, P.pos.x + fx * d - fz * sd, P.pos.z + fz * d + fx * sd); if (cx >= 0 && cz >= 0 && cx < a.GW && cz < a.GH) { a.temp.set(cz * a.GW + cx, bot.bt + 20); if (bot.stuck > 3 && a.id === 'vale') { (mem.stuck[a.id] ??= []).push(cz * a.GW + cx); if (mem.stuck[a.id].length > 400) mem.stuck[a.id].splice(0, 50); } } }
        if (bot.stuck === 4 && a.id === 'vale' && ready('learnStuck')) bot.cooldown.learnStuck = bot.bt + 900, learn(`A spot near ${Math.round(P.pos.x)}, ${Math.round(P.pos.z)} is a trap: noting it (three times and it is avoided for good)`);
        bot.escSide = bind(g, bot.stuck % 2 ? 'left' : 'right'); bot.escMid = bot.bt + 0.5; bot.escEnd = bot.bt + 1.0;      // back off, then sidestep
        bot.path = []; if (bot.stuck > 5) { say('Stuck: trying somewhere else'); bot.wanderTo = null; end(bot.task, 'failed', 'stuck'); bot.task = null; bot.nextThink = 0; bot.stuck = 0; }
      }
    } else bot.stuck = 0;
    bot.lastPos = { x: P.pos.x, z: P.pos.z, t: bot.bt };
  }
}
let last = 0, fast = false;
function frame(ts: number) { requestAnimationFrame(frame); const dt = Math.min(0.1, last ? (ts - last) / 1000 : 0.016); last = ts; if (!fast) tick(dt); }
/** Forget everything in flight: the task, a menu waiting on the bot, the pack item, an escape step, a strafe. */
function clearInFlight() {
  bot.task = null; bot.pending = null; bot.pendingUntil = 0; bot.path = []; bot.menuStep = 0; bot.menuSeen = false; bot.packUse = ''; bot.packTries = 0; bot.talkClicks = 0;
  bot.escSide = ''; bot.escMid = 0; bot.escEnd = 0; bot.strafing = false; bot.backing = false; bot.fleeing = false;
}
function start() {
  if (!W.__game) return;
  releaseInputs(); clearInFlight();
  bot.on = true; bot.task = null; bot.pending = null; bot.path = []; lines.length = 0; bot.cooldown = {}; bot.nextThink = 0; bot.wanderTo = null; bot.lastCollapses = -1; bot.stageSeen = {};
  reloadMem(); mem.sessions++; saveMem();
  say(mem.sessions > 1 ? `Auto play on (session ${mem.sessions}, ${mem.lessons.length} lessons)` : 'Auto play on'); ui(true, 'Looking around…');
}
function stop(why = 'Auto play off') {
  bot.on = false; releaseInputs(); end(bot.task, 'cancelled', why); clearInFlight(); say(why); ui(false);
  if (why !== 'Auto play off') stoppedNotice(why);
}
addEventListener('keydown', e => {
  if (e.code !== 'BracketRight' || e.repeat || !e.isTrusted) return;
  if (!W.__game || document.querySelector('#go')) return;              // still on the title screen
  e.preventDefault(); e.stopPropagation();
  if (bot.on) stop(); else start();
}, true);
// the game lets go of every key when the window loses focus: so does the bot (it presses again when it needs to)
addEventListener('blur', () => { if (bot.on) releaseInputs(); });
requestAnimationFrame(frame);
/** What the bot holds, waits on and has been doing (read-only copies, for tests and the curious). */
function diag() {
  const t = bot.task, p = bot.pending, r = (x: number) => +x.toFixed(2);
  return {
    build: BUILD, on: bot.on, planner: planner.id, layer: lastLayer,
    task: t && { id: t.id, label: t.label, layer: t.layer, age: r(bot.bt - (t.since ?? bot.bt)), deadline: t.deadline === undefined ? null : r(t.deadline - bot.bt), use: !!t.use, hold: !!t.hold },
    pending: p && { id: p.id, label: p.label, for: r(bot.pendingUntil - bot.bt), menuStep: bot.menuStep, menuSeen: bot.menuSeen },
    held: [...held], taps: taps.map(([code, at]) => ({ code, in: r(at - bot.bt) })),
    packUse: bot.packUse, retreating: bot.retreating, fleeing: bot.fleeing, strafing: bot.strafing, backing: bot.backing, escaping: !!bot.escSide,
    nav: { failures: bot.navFailures, last: bot.lastNavFailure && { ...bot.lastNavFailure }, stuckEvents: bot.stuckEvents },
    history: bot.history.slice(-12).map(h => ({ ...h })),
  };
}
W.__autoplay = {
  start, stop, get on() { return bot.on; }, get diag() { return diag(); }, build: BUILD, get task() { return bot.task; }, get log() { return [...lines]; }, get memory() { return mem; },
  forget() { localStorage.removeItem(MEM_KEY); reloadMem(); },
  /** Testing: drive the bot on the simulation clock (with __game.step), not on display frames. */
  tick, set fast(v: boolean) { fast = v; },
  path: (x: number, z: number, tx: number, tz: number) => { const a = areaAt(x, z); if (!a) return null; buildGrid(W.__game, a); return findPath(a, x, z, tx, tz); },
};
