// Auto play: press "]" to let the game play itself while you watch; "]" again to take over.
// It plays through the game's own controls: movement keys from your Settings, the camera, Use, fire, reload, and
// the real buttons in the real menus. It follows the quest chain to the ending (the wards settled, the debt
// cleared), keeps itself fed, watered, rested and supplied, and learns from what goes wrong: defeats raise its
// preparation, spots where it got stuck are avoided, and stalled quests make it try other conversation choices.
// That memory is kept in this browser between sessions.
// Modes (P04): "[" picks the next mode while the bot is on (Shift+[ the previous one); with the bot off it shows the
// mode it would start in. Story is the original bot; the other four are listed in modeinfo.ts with their build status.
//
// Layout: state (shared fields) · memory (v2) · nav (walk grids) · input · overlay (banner, toast) · world (reads) ·
// actions (shared legal actions) · safety · story (the Story plan) · modes (a planner per mode) · arbiter (safety,
// then the plan) · combat · menus · this loop.
import { bot, ready, W } from './state';
import { mem, learn, saveMem, reloadMem, forget, lessonsFor } from './memory';
import { areaAt, buildGrid, cellOf, findPath, leg } from './nav';
import { bind, flushTaps, held, key, releaseAll, releaseInputs, tap, taps } from './input';
import { lines, preview, say, stoppedNotice, toast, ui } from './overlay';
import { canReload, click, enemiesNear, folkById } from './world';
import { prepFor, talkSpot } from './actions';
import { decide, lastLayer } from './arbiter';
import { begin, end } from './lifecycle';
import { fight, face } from './combat';
import { handleMenu } from './menus';
import { PLANNERS } from './modes';
import { coverage } from './explore';
import { fortuneReport, setTarget, target } from './fortune';
import { sideReport } from './sidestories';
import { worksMenu, worksTick } from './works';
declare const __WARDS_LOWGLASS__: boolean | undefined;   // checked here and not through a shared constant: only then does an ordinary build drop the code
import { MODES, isMode, modeInfo, nextMode, type ModeId } from './modeinfo';
import { ago, endTrip, errandDone, hand, keepSession, lastSession, onYou, opts, places, setOpt, setTrip, startErrand, tell, tripStep, type Errand, type Session } from './hand';
import { mount, paint, show, tickSheet, isOpen } from './sheet';

/** The plan the bot follows: the active mode's. */
const planner = () => PLANNERS[bot.mode];
bot.mode = mem.mode;                                                 // D02: the last valid mode (Story the first time); never auto-started
/** Which build this is (commit, uncommitted changes, game version), from the build script. */
declare const __WARDS_BUILD__: { commit: string | null; dirty: boolean; game: string } | undefined;
const BUILD = typeof __WARDS_BUILD__ !== 'undefined' ? __WARDS_BUILD__ : null;

function tick(dt: number) {
  const g = W.__game; if (!g || g.touch?.state.arranging) return;   // the touch buttons are being moved: the world waits, and so does this
  if (bot.on && g.yours?.()) { releaseAll(); return; }                // a panel you opened is yours to read and to shut
  if (!bot.on) { if (hand.paused && hand.fight) untilCalm(g, dt); return; }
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
  if (hand.errand && !g.modalOpen() && !g.s.shift) { const d = errandDone(g); if (d) { bot.mode = hand.errand.back; hand.errand = null; handOver(d); return; } }
  if (bot.requested && bot.requested !== bot.mode) trySwitch(g);
  if (!g.modalOpen()) bot.talkClicks = 0;
  // menus are answered every 0.45 s; a ledger shift that a mode switch is waiting on is worked faster, so the switch
  // lands within the 3 s target (D07) without walking out of the shift (which costs pay and attention)
  if (typeof __WARDS_LOWGLASS__ !== 'undefined' && __WARDS_LOWGLASS__ && g.modalOpen() && g.lowglass?.inside && !bot.driverOn) { releaseAll(); if (bot.bt > bot.menuAt + 0.45) { bot.menuAt = bot.bt; const why = worksMenu(g); if (why) stop(why); } return; }
  if (g.modalOpen()) { releaseAll(); if (bot.driverOn) return; if (bot.bt > bot.menuAt + (bot.requested && g.s.shift ? 0.1 : 0.45)) { bot.menuAt = bot.bt; handleMenu(g, planner()); } return; }
  if (typeof __WARDS_LOWGLASS__ !== 'undefined' && __WARDS_LOWGLASS__ && g.lowglass?.inside && !bot.driverOn) { const why = worksTick(g, dt); if (why) stop(why); return; }   // under the mill: its own rooms, its own plan
  const a = areaAt(P.pos.x, P.pos.z); if (a) bot.lastArea = a.id;
  if (a?.id === 'vale') { bot.fellHere = false; bot.retreating = ''; }
  if (a && (!a.cells || performance.now() - (a.at ?? 0) > (a.id === 'mill' || a.id === 'chapel' ? 8000 : 30000))) buildGrid(g, a);
  if (P.action && !P.action.upper) { releaseAll(); return; }     // sleeping, washing, sitting: wait
  if (bot.pending && bot.bt > bot.pendingUntil) { if (bot.pending.menu && !bot.menuSeen) end(bot.pending, 'menu-timeout', 'no menu answered'); bot.pending = null; }
  // a fight you asked for: the body is yours until nothing is coming
  if (opts.fights === 'mine' && !bot.driverOn) { const f = onYou(g); if (f.length) { handOver(`${f.length > 1 ? `${f.length} of them are` : `Something is`} on you: this fight is yours.`, true); return; } }
  // falling back out of a dungeon: run for the exit, only turning on what is right on top of us
  if (fight(g, dt, bot.task?.fightR ?? (g.world.dungeon ? 26 : 22), !!planner().avoidFights || !!hand.trip)) { ui(true, bot.task?.label ?? 'Fighting'); bot.path = []; return; }
  if (bot.strafing) { key(bind(g, 'left'), false); key(bind(g, 'right'), false); bot.strafing = false; }
  if (bot.backing) { key(bind(g, 'back'), false); bot.backing = false; }
  if (s.ammo.mag === 0 && canReload(s) && !g.holstered() && g.player.slot === 'carbine' && bot.bt > bot.reloadAt) { tap(bind(g, 'reload')); bot.reloadAt = bot.bt + 3; }
  if (!g.holstered() && !g.world.dungeon && P.pos.z < 32 && Math.abs(P.pos.x) < 42 && !enemiesNear(g, 30).length) g.toggleHolster();   // folk dislike a drawn gun
  if (bot.driverOn) {                                                // TEST DRIVER: the harness says where to go
    if (bot.driven && bot.task !== bot.driven) { end(bot.task, 'replaced', 'driver'); bot.task = begin(bot.driven, 'driver'); bot.path = []; }
    if (!bot.driven) { if (bot.task) { end(bot.task, 'cancelled', 'driver'); bot.task = null; } releaseAll(); ui(true, 'Driven by the playtest harness'); return; }
  } else if (!bot.task || bot.bt > bot.nextThink) {
    let nt: ReturnType<typeof decide>; if (hand.trip) { const r = tripStep(g); if (r && 'over' in r) { endTrip(); handOver(r.over); return; } nt = r ?? null; } else nt = decide(g, planner());
    bot.nextThink = bot.bt + (hand.trip ? 0.6 : 1.5);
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
        bot.usedAt = bot.bt; tap(bind(g, 'interact')); bot.lastUsed = bot.task.cd?.startsWith('q:') ? bot.task.cd.slice(2) : ''; bot.lastUsedAt = g.s.minutes;
        if (bot.task.cd) bot.cooldown[bot.task.cd] = bot.bt + (bot.task.cdFor ?? 12);
        bot.task.after?.(); end(bot.task, 'done', 'used'); bot.pending = bot.task; bot.pendingUntil = bot.bt + 4; bot.menuStep = 0; bot.menuSeen = false; bot.task = null; bot.nextThink = bot.bt + 1.2;
      }
    } else if (bot.task.hold && bot.task.hold()) { /* hold this ground: what we came for comes to us */ }
    else { end(bot.task, 'done', 'arrived'); bot.task = null; bot.nextThink = 0; }
    return;
  }
  if (bot.bt < bot.escEnd) { key(bind(g, 'forward'), false); key(bind(g, 'back'), bot.bt < bot.escMid); key(bot.escSide, bot.bt >= bot.escMid); return; }
  if (bot.escSide) { key(bind(g, 'back'), false); key(bot.escSide, false); bot.escSide = ''; }
  // walk the path (in this area; a target in another region's grid is reached through the portal between them; a target
  // inside a building is reached through its door, which the plan names)
  const lg = leg(P.pos.x, P.pos.z, bot.task.x, bot.task.z) ?? { a, x: bot.task.x, z: bot.task.z, via: null };
  const ga = lg.a; if (!ga.cells) buildGrid(g, ga);
  const want = `${ga.id}:${Math.round(lg.x)}:${Math.round(lg.z)}`;
  if (!bot.path.length || bot.pathFor !== want) {
    // no way through: forget the temporary blocks, then the learned ones; failing that, head straight for it
    let pth = findPath(ga, P.pos.x, P.pos.z, lg.x, lg.z);
    if (!pth) { ga.temp.clear(); pth = findPath(ga, P.pos.x, P.pos.z, lg.x, lg.z); }
    if (!pth) { buildGrid(g, ga, false); pth = findPath(ga, P.pos.x, P.pos.z, lg.x, lg.z); }
    if (!pth) { bot.navFailures++; bot.lastNavFailure = { x: +P.pos.x.toFixed(1), z: +P.pos.z.toFixed(1), tx: +lg.x.toFixed(1), tz: +lg.z.toFixed(1), area: ga.id, at: +bot.bt.toFixed(1) }; pth = [{ x: lg.x, z: lg.z }]; }
    bot.path = pth; bot.pathFor = want; bot.legVia = lg.via;
    if (bot.traceOn) {                                                   // the route trace: a new plan for this task
      let r = bot.traceLog[bot.traceLog.length - 1];
      if (!r || r.task !== bot.task.label || r.outcome) { r = { task: bot.task.label, layer: bot.task.layer, to: [+bot.task.x.toFixed(1), +bot.task.z.toFixed(1)], plans: [], moved: [], stuck: [], navFail: [] }; bot.traceLog.push(r); if (bot.traceLog.length > 60) bot.traceLog.shift(); }
      r.plans.push({ grid: ga.id, via: lg.via, points: pth.map(q => [+q.x.toFixed(1), +q.z.toFixed(1)]) });
      if (bot.lastNavFailure && bot.lastNavFailure.at === +bot.bt.toFixed(1)) r.navFail.push({ ...bot.lastNavFailure });
    }
  }
  if (bot.traceOn && bot.bt - bot.traceAt > 0.5) { bot.traceAt = bot.bt; const r = bot.traceLog[bot.traceLog.length - 1]; if (r && !r.outcome && r.moved.length < 400) r.moved.push([+P.pos.x.toFixed(1), +P.pos.z.toFixed(1)]); }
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
        bot.stuckEvents++; if (bot.traceOn) bot.traceLog[bot.traceLog.length - 1]?.stuck.push([+P.pos.x.toFixed(1), +P.pos.z.toFixed(1)]);
        // something the map does not know about is in the way: block the cells just ahead (and remember them if it
        // keeps happening), step sideways, plan again
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
        for (let d = 0.4; d <= 1.0; d += 0.25) for (let sd = -0.5; sd <= 0.5; sd += 0.25) { const [cx, cz] = cellOf(ga, P.pos.x + fx * d - fz * sd, P.pos.z + fz * d + fx * sd); if (cx >= 0 && cz >= 0 && cx < ga.GW && cz < ga.GH) { ga.temp.set(cz * ga.GW + cx, bot.bt + 20); if (bot.stuck > 3 && ga.id === 'vale') { (mem.stuck[ga.id] ??= []).push(cz * ga.GW + cx); if (mem.stuck[ga.id].length > 400) mem.stuck[ga.id].splice(0, 50); } } }
        if (bot.stuck === 4 && ga.id === 'vale' && ready('learnStuck')) bot.cooldown.learnStuck = bot.bt + 900, learn(`A spot near ${Math.round(P.pos.x)}, ${Math.round(P.pos.z)} is a trap: noting it (three times and it is avoided for good)`);
        bot.escSide = bind(g, bot.stuck % 2 ? 'left' : 'right'); bot.escMid = bot.bt + 0.5; bot.escEnd = bot.bt + 1.0;      // back off, then sidestep
        bot.path = []; if (bot.stuck > 5) { say('Stuck: trying somewhere else'); bot.wanderTo = null; end(bot.task, 'failed', 'stuck'); bot.task = null; bot.nextThink = 0; bot.stuck = 0; }
      }
    } else bot.stuck = 0;
    bot.lastPos = { x: P.pos.x, z: P.pos.z, t: bot.bt };
  }
}
let last = 0, fast = false;
function frame(ts: number) { requestAnimationFrame(frame); const dt = Math.min(0.1, last ? (ts - last) / 1000 : 0.016); last = ts; if (!fast) tick(dt); tickSheet(dt); offer(); }
// ---------------- modes: requested, then active at the next safe moment ----------------
/** An action that must finish before a switch: walking out of a ledger shift early costs pay and attention; an item
 *  half-picked from the pack; a reload under way. Each lasts a few seconds at most (D07: audited in the switch tests). */
function busyWith(g: any): string {
  if (g.s.shift) return 'the ledger shift';
  if (bot.packUse) return 'the item from the pack';
  if (g.player.reloading > 0) return 'the reload';
  return '';
}
function trySwitch(g: any) {
  const wait = busyWith(g);
  if (wait) { bot.switchWait = wait; bot.switchAfter = wait; return; }
  const from = bot.mode, to = bot.requested!;
  // the old plan's task and any menu it was answering are dropped (a shop or a conversation simply closes); movement
  // keys are let go and the new plan presses what it needs; safety never stopped
  end(bot.task, 'cancelled', 'mode switch'); bot.task = null; bot.pending = null; bot.menuStep = 0; bot.menuSeen = true; bot.talkClicks = 0;
  bot.path = []; bot.pathFor = ''; bot.wanderTo = null; bot.nextThink = 0; bot.escSide = ''; bot.escEnd = 0; releaseAll();
  bot.mode = to; bot.requested = null; bot.switchWait = '';
  bot.switches.push({ from, to, at: +bot.bt.toFixed(1), waited: +(bot.bt - bot.requestedAt).toFixed(2), after: bot.switchAfter }); if (bot.switches.length > 60) bot.switches.shift();
  bot.switchAfter = '';
  mem.mode = to; saveMem();
  say(`Mode: ${modeInfo(to).name}`);
}
/** Ask for a mode. With the bot on, it becomes active at the next safe moment (repeated requests coalesce to the last
 *  one); with the bot off, it is simply the mode the bot will start in. */
function request(to: ModeId) {
  const m = modeInfo(to), what = m.built ? m.blurb : `not built yet (${m.phase}): keeping safe at home`;
  if (!bot.on) { bot.mode = to; mem.mode = to; saveMem(); toast(`Mode: ${m.name} — ${what}`, m.color); return; }
  if (to === bot.mode) { bot.requested = null; bot.switchWait = ''; bot.switchAfter = ''; }
  else { if (!bot.requested) bot.requestedAt = bot.bt; bot.requested = to; }
  toast(`Mode: ${m.name} — ${what}`, m.color);
}
/** Is someone typing here? (a text field, a text area, anything editable) */
function typing(t: EventTarget | null) {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable || t.tagName === 'TEXTAREA') return true;
  return t.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file', 'image'].includes((t as HTMLInputElement).type);
}
const yielded = new Set<string>();
/** D18: if the player has given a bracket to one of the game's actions in Settings, that key is theirs. */
function boundTo(code: string): string | null { const b = W.__game?.cfg?.().bindings ?? {}; return Object.keys(b).find(a => b[a] === code) ?? null; }

/** Forget everything in flight: the task, a menu waiting on the bot, the pack item, an escape step, a strafe. */
function clearInFlight() {
  bot.task = null; bot.pending = null; bot.pendingUntil = 0; bot.path = []; bot.menuStep = 0; bot.menuSeen = false; bot.packUse = ''; bot.packTries = 0; bot.talkClicks = 0;
  bot.escSide = ''; bot.escMid = 0; bot.escEnd = 0; bot.strafing = false; bot.backing = false; bot.fleeing = false;
}
function start() {
  if (!W.__game) return; W.__game.handPanel?.();
  releaseInputs(); clearInFlight();
  bot.on = true; bot.task = null; bot.pending = null; bot.path = []; lines.length = 0; bot.cooldown = {}; bot.nextThink = 0; bot.wanderTo = null; bot.lastCollapses = -1; bot.stageSeen = {};
  hand.paused = false; hand.fight = false; hand.why = ''; reloadMem(); mem.sessions++; bot.mode = mem.mode; bot.requested = null; bot.switchWait = ''; bot.switchAfter = ''; saveMem();
  say(mem.sessions > 1 ? `Auto play on (session ${mem.sessions}, ${mem.lessons.length} lesson${mem.lessons.length === 1 ? '' : 's'})` : 'Auto play on'); ui(true, 'Looking around…'); keepSession(true);
}
/** The body goes back to the player, and Auto Play waits with its mode, journey and errand. Everything it held is let go now. */
function handOver(why: string, fight = false) {
  if (!bot.on) return; const owner = bot.pending ?? bot.task; bot.on = false; releaseInputs(); end(bot.task, 'cancelled', 'handed over'); clearInFlight(); closeOwnTalk(owner);
  Object.assign(hand, { paused: true, why, fight, calm: 0 }); tell(why); ui(false); keepSession(fight); paint(true); if (fight) { try { navigator.vibrate?.([30, 60, 30]); } catch { /* not here */ } }
}
/** Carry on where it left off: the same mode, journey and errand, and a fresh look at the world. */
function carryOn(note = '') {
  if (!hand.paused || !W.__game) { start(); return; } W.__game.handPanel?.(); releaseInputs(); clearInFlight(); bot.on = true; bot.nextThink = 0; Object.assign(hand, { paused: false, fight: false, why: '' }); if (note) tell(note); else say('Carrying on'); ui(true, 'Looking around…'); keepSession(true); paint(true);
}
/** After a fight that was yours: four quiet seconds with no thumb on a control, and it carries on. */
function untilCalm(g: any, dt: number) {
  const busy = g.modalOpen() || g.s.gameover || onYou(g, 22).length > 0 || g.touch?.state.fingers > 0 || (g.touch?.held().length ?? 0) > 0; hand.calm = busy ? 0 : hand.calm + dt; if (hand.calm > 4) carryOn('It is quiet again: carrying on.');
}
function walkTo(t: { label: string; x: number; z: number; near?: number; npc?: string }): boolean {
  if (!setTrip(t)) { paint(true); return false; } if (!bot.on) { if (hand.paused) carryOn(); else start(); } setTrip(t); say(`Walking to ${t.label}`); keepSession(true); paint(true); return true;
}
function errand(k: Errand['kind']): boolean { hand.trip = null; const e = startErrand(k); if (!e) { paint(true); return false; } if (!bot.on) { if (hand.paused) carryOn(); else start(); e.back = bot.mode; } hand.errand = e; bot.requested = null; bot.mode = k === 'coin' ? 'fortune' : 'selfcare'; bot.task = null; bot.path = []; bot.nextThink = 0; say(e.label); keepSession(true); paint(true); return true; }
/** A page that was closed or thrown away while Auto Play was playing: once the game is open again, offer to carry on. Never by itself. */
let offered = false, left: Session | null = lastSession();
function offer() {
  if (offered || !W.__game || document.querySelector('#go')) return; offered = true; if (!left || bot.on) return; bot.mode = mem.mode = left.mode; hand.paused = true; hand.why = `Auto Play was playing ${modeInfo(left.mode).name} when this page closed, ${ago(Date.now() - left.at)} ago.`; if (left.trip) setTrip(left.trip); tell(`${hand.why} Carry on?`); hand.noteAt = performance.now() + 8000; left = null; paint(true);
}
/** When the player takes over ("]"), a conversation the bot itself opened (a talk task) is closed, so no menu is left
 *  open; any other menu stays for the player to read. (Found in P11: the modes fixture's last stop landed in the bot's
 *  talk with Lira once the residents' timings changed.) */
function closeOwnTalk(owner: { cd?: string } | null) {
  const g = W.__game;
  if (owner?.cd?.startsWith('talk:') && g?.modalOpen()) g.closeModal();
}
function stop(why = 'Auto play off') {
  bot.on = false; if (hand.errand) bot.mode = hand.errand.back; Object.assign(hand, { paused: false, fight: false, why: '', trip: null, errand: null }); keepSession(false); releaseInputs(); end(bot.task, 'cancelled', why); clearInFlight(); bot.requested = null; bot.switchWait = ''; bot.switchAfter = ''; say(why); ui(false);
  if (why !== 'Auto play off') stoppedNotice(why);
}
// "]" on/off; "[" next mode (Shift+[ previous) while on, a two-second look at the mode while off. Ignored on the title
// screen, while typing, when the game has already taken the key (the Settings "press a key" prompt), and for a
// bracket the player has bound to a game action. A held key does not repeat.
addEventListener('keydown', e => {
  if (e.code !== 'BracketRight' && e.code !== 'BracketLeft') return;
  if (!e.isTrusted || e.defaultPrevented) return;
  if (!W.__game || document.querySelector('#go')) return;              // still on the title screen
  if (typing(e.target) || typing(document.activeElement)) return;
  const owner = boundTo(e.code);
  if (owner) { if (!yielded.has(e.code)) { yielded.add(e.code); toast(`"${e.code === 'BracketLeft' ? '[' : ']'}" is bound to ${owner} in Settings, so auto play leaves it alone`, '#e8be6e', 3000); } return; }
  e.preventDefault(); e.stopPropagation();
  if (e.repeat) return;
  if (e.code === 'BracketRight') { if (bot.on) { const owner = bot.pending ?? bot.task; stop(); closeOwnTalk(owner); } else start(); return; }
  if (!bot.on) { preview(); return; }
  request(nextMode(bot.requested ?? bot.mode, e.shiftKey ? -1 : 1));
}, true);
// the game lets go of every key when the window loses focus: so does the bot (it presses again when it needs to)
addEventListener('blur', () => { if (bot.on) releaseInputs(); });
// Out of sight, the browser stops the page: nothing is played, and it says so on return
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hand.hiddenAt = Date.now(); if (bot.on) { releaseInputs(); keepSession(true); } return; }
  const gone = hand.hiddenAt ? Date.now() - hand.hiddenAt : 0; hand.hiddenAt = 0; if (!bot.on || gone < 1500) return; last = 0; const note = `Stopped for ${ago(gone)} while the page was out of sight. Nothing happened meanwhile.`; if (opts.back === 'wait') handOver(note); else tell(note);
});
setInterval(() => { if (bot.on) keepSession(true); }, 20000);
mount({ play: () => (hand.paused ? carryOn() : start()), pause: () => handOver('Paused.'), stop: () => stop(), mode: m => { hand.trip = null; if (hand.errand) { bot.mode = hand.errand.back; hand.errand = null; } request(m); keepSession(bot.on); }, walk: t => walkTo(t), errand: k => errand(k), stones: () => { hand.stoneOnce = bot.waitWhy; bot.waitWhy = ''; bot.nextThink = 0; } });
requestAnimationFrame(frame);
/** What the bot holds, waits on and has been doing (read-only copies, for tests and the curious). */
function diag() {
  const t = bot.task, p = bot.pending, r = (x: number) => +x.toFixed(2);
  return {
    build: BUILD, on: bot.on, mode: bot.mode, requested: bot.requested, switchWait: bot.switchWait, switches: bot.switches.slice(-10).map(x => ({ ...x })), planner: planner().id, layer: lastLayer,
    task: t && { id: t.id, label: t.label, layer: t.layer, age: r(bot.bt - (t.since ?? bot.bt)), deadline: t.deadline === undefined ? null : r(t.deadline - bot.bt), use: !!t.use, hold: !!t.hold },
    pending: p && { id: p.id, label: p.label, for: r(bot.pendingUntil - bot.bt), menuStep: bot.menuStep, menuSeen: bot.menuSeen },
    held: [...held], taps: taps.map(([code, at]) => ({ code, in: r(at - bot.bt) })),
    packUse: bot.packUse, retreating: bot.retreating, fleeing: bot.fleeing, strafing: bot.strafing, backing: bot.backing, escaping: !!bot.escSide,
    nav: { failures: bot.navFailures, last: bot.lastNavFailure && { ...bot.lastNavFailure }, stuckEvents: bot.stuckEvents, via: bot.legVia },
    /** playtest pass: why the bot is idle or holding (a decision left for the player), and the last task's outcome */
    waiting: bot.waitWhy || null, lastOutcome: bot.history.length ? `${bot.history[bot.history.length - 1].outcome}: ${bot.history[bot.history.length - 1].why}` : null,
    history: bot.history.slice(-12).map(h => ({ ...h })),
  };
}
W.__autoplay = {
  start, stop, get on() { return bot.on; },
  /** 0.11.0: paused means the player has the body and Auto Play waits with its mode, journey and errand (hand.ts) */
  get paused() { return hand.paused; }, get why() { return hand.why; }, get trip() { return hand.trip && { ...hand.trip }; }, get errandNow() { return hand.errand && { ...hand.errand }; }, get note() { return hand.note; },
  pause: () => handOver('Paused.'), resume: () => carryOn(), takeOver: () => { if (opts.takes) handOver('You took over.'); }, walkTo, errand, places, sheet: (on = true) => show(on), get sheetOpen() { return isOpen(); }, options: () => ({ ...opts }), option: (k: never, v: never) => setOpt(k, v), get diag() { return diag(); }, build: BUILD, get task() { return bot.task; }, get log() { return [...lines]; }, get memory() { return mem; },
  /** the active mode; setting it requests a switch (as "[" does), or picks the starting mode while off */
  get mode() { return bot.mode; }, set mode(v: string) { if (isMode(v)) request(v); },
  get requested() { return bot.requested; },
  /** every switch this session (up to 60): from, to, when, how long it waited and for what */
  get switches() { return bot.switches.map(x => ({ ...x })); },
  get modes() { return MODES.map(m => ({ ...m })); },
  /** Explore's view of the defined list: seen, missing, unreachable, villagers talked to */
  exploreCoverage: () => coverage(W.__game),
  /** Fortune's measured rates, samples and savings target; the target can be set (proposed default 300, D06) */
  side: () => sideReport(W.__game),
  fortune: () => fortuneReport(), get fortuneTarget() { return target(); }, set fortuneTarget(v: number) { setTarget(Number(v)); },
  lessons: (m?: string) => lessonsFor(isMode(m) ? m : bot.mode),
  /** forget() everything the bot learned; forget('shared') what all modes share; forget('<mode>') one mode's own */
  forget: (scope?: string) => { const ok = forget(scope); if (ok && scope === undefined) bot.mode = mem.mode; return ok; },
  /** TEST DRIVER (playtest harness): walk to a point (and use what is there, facing faceX/faceZ) with the bot's own
   *  movement and inputs; nothing else is planned while driverOn. Labelled in every run that uses it. */
  /** The game takes the body for a moment (a door, a lift): let go of every key and forget the step in hand, and stay on. */
  hush: () => { releaseInputs(); clearInFlight(); bot.nextThink = 0; },
  driver: (on: boolean) => { bot.driverOn = on; bot.driven = null; bot.drivenDone = ''; if (!on) { end(bot.task, 'cancelled', 'driver off'); bot.task = null; bot.path = []; releaseAll(); } },
  drive: (t: any) => { bot.drivenDone = ''; bot.driven = { label: t.label ?? 'Driven', x: t.x, z: t.z, near: t.near ?? 1, use: !!t.use, faceX: t.faceX, faceZ: t.faceZ, cd: t.cd ?? 'drive', cdFor: 0 }; bot.task = null; bot.path = []; },
  get drivenDone() { return bot.drivenDone; }, get driving() { return !!bot.driven; },
  /** Developer route trace: trace(true) records each task's planned path(s), actual movement every 0.5 s, stuck events,
   *  path failures and outcome; traceDump() returns and clears it. */
  trace: (on: boolean) => { bot.traceOn = on; if (on) bot.traceLog = []; }, traceDump: () => { const t = bot.traceLog; bot.traceLog = []; return t; },
  /** where the bot would stand to talk to a person (a free cell 1.3–2.1 m away that Use would not give to an object) */
  talkSpot: (id: string) => { const f = folkById(W.__game, id); return f ? talkSpot(W.__game, f) : null; },
  /** Testing: drive the bot on the simulation clock (with __game.step), not on display frames. */
  tick, set fast(v: boolean) { fast = v; },
  path: (x: number, z: number, tx: number, tz: number) => { const a = areaAt(x, z); if (!a) return null; buildGrid(W.__game, a); return findPath(a, x, z, tx, tz); },
};
