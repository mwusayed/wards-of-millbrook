// DOM HUD and dialogs. Everything here only reads state; actions go back through callbacks.
import { urgentNeeds, nearestRelief, bearingWord } from '../sim/urgency';
import * as B from '../sim/balance';
import * as G from '../sim/state';
import type { GameState } from '../sim/state';
import { feedVisible, FEED_SHOW } from '../sim/feed';
import { feedPlace, hudLayout } from './layout';

const CSS = `
:root{--ink:#efe6d2;--muted:#b9ad94;--panel:rgba(20,17,13,.72);--line:rgba(239,230,210,.18);--good:#8fc46a;--warn:#e0b14a;--bad:#e0644a;--mana:#5fa8ff;--stam:#d8c06a;--hp:#d0503c;--load:#9a8a6a;--accent:#e9b65c}
*{box-sizing:border-box}
html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;background:#000;color:var(--ink);font:14px/1.4 "Alegreya Sans","Trebuchet MS",system-ui,sans-serif}
#game{position:fixed;inset:0;display:block;width:100%;height:100%}
.hud{position:fixed;pointer-events:none;z-index:5}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:8px 10px;contain:layout paint}
.title{font:600 11px/1 "Cinzel",Georgia,serif;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);margin-bottom:6px}
#needs{top:12px;left:12px;width:228px}
.need{display:grid;grid-template-columns:62px 1fr 64px;gap:6px;align-items:center;font-size:12px;margin:2px 0}
.need .bar{height:7px;background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden}
.need .bar i{display:block;height:100%;border-radius:4px}
.need .v{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums;font-size:11px}
.optimal i{background:var(--good)}.strained i{background:var(--warn)}.critical i{background:var(--bad)}
.critical .lab{color:var(--bad)}
#vitals{left:12px;bottom:calc(12px + var(--vlift,0px));width:310px;contain:layout paint}
.vbar{position:relative;height:14px;background:rgba(255,255,255,.08);border-radius:3px;margin:4px 0;overflow:hidden}
.vbar i{position:absolute;inset:0 auto 0 0;border-radius:3px}
.vbar span{position:absolute;inset:0;font-size:11px;line-height:14px;padding-left:6px;text-shadow:0 1px 1px #000,0 0 3px #000,0 0 3px #000;font-variant-numeric:tabular-nums}
.vbar .cap{position:absolute;top:0;bottom:0;right:0;background:repeating-linear-gradient(45deg,rgba(208,80,60,.45) 0 4px,rgba(0,0,0,.3) 4px 8px)}
#rightcol{top:12px;right:12px;width:250px;display:flex;flex-direction:column;gap:8px;transform-origin:top right;transform:scale(var(--hud,1))}
#clock{text-align:right}
#clock .big{font:600 22px "Cinzel",Georgia,serif}
#clock .row{color:var(--muted);font-size:12.5px}
#quest .qline{font-size:12.5px;color:var(--muted);margin-top:2px}#quest .qline:before{content:"› ";color:var(--accent)}
#vitals,#needs,#rightcol,#compass,#weapons,#log,#buffs,#mode,#tquest{opacity:var(--ha,1)}body.contrast{--ha:1}
#needs{transform-origin:top left;transform:scale(var(--hud,1))}#vitals{transform-origin:bottom left;transform:scale(var(--hud,1))}
#compass{background:linear-gradient(rgba(12,10,7,.34),rgba(12,10,7,.2) 60%,transparent);top:28px;left:50%;margin-left:-210px;width:420px;height:54px;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent)}
#compass .strip{position:absolute;top:0;left:0;height:18px;will-change:transform}
#compass .strip span{position:absolute;top:0;width:30px;margin-left:-15px;text-align:center;font:600 12px "Cinzel",Georgia,serif;color:var(--ink);text-shadow:0 1px 2px #000}
#compass .strip .min{color:rgba(239,230,210,.6)}
#compass .needle{position:absolute;left:50%;top:15px;width:2px;height:5px;margin-left:-1px;background:var(--accent)}
#compass .mark{position:absolute;top:13px;left:0;width:60px;margin-left:-30px;text-align:center;will-change:transform;line-height:1}
#compass .mark b{display:block;font-size:11px;color:var(--accent)}#compass .mark small{white-space:nowrap;font-size:10.5px;color:var(--ink);text-shadow:0 1px 2px #000,0 0 5px #000}
#compass .mark.alt small{display:block;margin-top:10px}#compass .mark.quest b{color:#ffd76a}#compass .mark.job b{color:#9fd0ff}#compass .mark.home b{color:#bfe39e}#compass .mark.danger b{color:#ff8a6a}#compass .mark.edge{opacity:.55}
#boss{top:112px;left:50%;transform:translateX(-50%);width:min(520px,70vw);text-align:center}
#boss .bname{font:700 16px "Cinzel",Georgia,serif;color:#f1d9a8;text-shadow:0 1px 3px #000;margin-bottom:3px}
.bbar{height:10px;background:rgba(0,0,0,.55);border:1px solid rgba(239,230,210,.3);border-radius:3px;overflow:hidden}.bbar i{display:block;height:100%;background:linear-gradient(#c8452f,#8f2a1c);will-change:width}
.bbar.thin{height:4px;margin-top:2px;border:none}.bbar.thin i{background:#ffb04a}
#boss .bnote{font-size:12px;color:#ffd9a0;text-shadow:0 1px 2px #000;margin-top:2px;min-height:15px}
#target{top:70px;left:50%;transform:translateX(-50%);width:200px;text-align:center;font-size:12px;text-shadow:0 1px 2px #000}
.tbar{height:5px;background:rgba(0,0,0,.5);border-radius:3px;overflow:hidden;margin-top:2px}.tbar i{display:block;height:100%;background:#c8452f}
#weapons{bottom:12px;left:0;width:max-content;transform:translateX(var(--barx,0px));display:flex;gap:6px;contain:layout paint}
.slot{position:relative;overflow:hidden}.slot .cd{position:absolute;left:0;bottom:0;height:3px;background:var(--mana);width:0}
.vbar .mark{position:absolute;top:0;bottom:0;width:2px;background:rgba(255,255,255,.5)}
.need .bar i,.vbar i{will-change:width}
.tip{font-size:11px;color:var(--muted);margin-top:5px;border-top:1px solid var(--line);padding-top:4px}.tip b{color:var(--ink)}
.dim{color:var(--muted);font-size:12.5px}.small{font-size:12px}
#feed{left:0;top:0;transform:translate(var(--feedx,20vw),var(--feedy,168px));width:var(--feedw,60vw);text-align:center;contain:layout paint}
#feed p{width:fit-content;max-width:100%;margin:3px auto;padding:2px 12px;border-radius:5px;background:rgba(14,11,8,.55);font-size:14px;text-shadow:0 1px 2px #000;transition:opacity .6s}
#feed p:empty{display:none}
#buffs{left:12px;bottom:calc(var(--vtop,106px) + 12px);font-size:12px;color:#bfe39e;text-shadow:0 1px 2px #000}
#perf{left:50%;bottom:84px;transform:translateX(-50%);font:12px/1.35 ui-monospace,monospace;white-space:pre;color:#cfe}
.slot{background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:6px 8px;min-width:84px;text-align:center;font-size:12px}
.slot b{display:block;font-size:10.5px;line-height:1.25;color:var(--muted);white-space:pre-line}
.slot.sel{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.slot.off{opacity:.45}
#log{padding:4px 8px 4px 26px;border-radius:6px;background:linear-gradient(90deg,transparent,rgba(12,10,7,.45) 22%);right:12px;bottom:calc(12px + var(--llift,0px));width:360px;contain:layout paint;font-size:12.5px;max-height:190px;-webkit-mask-image:linear-gradient(to top,#000 150px,transparent 190px);mask-image:linear-gradient(to top,#000 150px,transparent 190px);overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end}
#log p{margin:2px 0;text-shadow:0 1px 2px #000,0 0 5px rgba(0,0,0,.75)}
#log .good{color:#bfe39e}#log .warn{color:#f0cf7a}#log .bad{color:#f39a84}#log .t{color:var(--muted);font-size:11px;margin-right:4px}
#cross{left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px}
#cross:before,#cross:after{content:"";position:absolute;background:rgba(255,255,255,.85);box-shadow:0 0 2px #000}
#cross:before{left:10px;top:3px;width:2px;height:16px}#cross:after{top:10px;left:3px;height:2px;width:16px}
#cross.hit:before,#cross.hit:after{background:#ff6a4a;transform:rotate(45deg)}
#prompt{left:50%;top:58%;transform:translateX(-50%);font-size:15px;text-shadow:0 1px 3px #000;white-space:nowrap}
#prompt kbd{background:var(--accent);color:#1a1208;border-radius:3px;padding:0 6px;font:700 13px system-ui;margin-right:6px}
#vignette{inset:0;box-shadow:inset 0 0 180px rgba(160,20,10,0);transition:box-shadow .15s}
#hitarc{left:50%;top:50%;width:0;height:0;pointer-events:none;opacity:0;transition:opacity .45s}
#hitarc::before{content:'';position:absolute;left:-17vh;top:-43vh;width:34vh;height:8vh;border-radius:50% 50% 0 0/100% 100% 0 0;border-top:7px solid rgba(225,45,25,.95);filter:drop-shadow(0 0 10px rgba(225,35,15,.9))}
#fade{inset:0;background:#000;opacity:0;transition:opacity .4s;display:flex;align-items:center;justify-content:center;font:600 20px "Cinzel",Georgia,serif;color:var(--ink)}
#mode{top:8px;left:50%;transform:translateX(-50%);font-size:11.5px;color:var(--ink);text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.8)}
#warn{top:92px;left:50%;transform:translateX(-50%);font-size:13px;color:#f3c46a;text-shadow:0 1px 2px #000;text-align:center}
.modal-wrap{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45)}
.modal{width:min(640px,94vw);max-height:86vh;overflow:auto;background:#1b1712;border:1px solid #5a4a32;border-radius:8px;padding:18px 20px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.modal :is(button,select,input,a,summary):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.modal summary{cursor:pointer;padding:9px 0;color:var(--accent);font-weight:600}
.modal h2{margin:0 0 4px;font:700 22px "Cinzel",Georgia,serif;color:var(--accent)}
.modal .sub{color:var(--muted);margin:0 0 12px}
.modal p{margin:6px 0}
.modal > p:last-child{position:sticky;z-index:3;bottom:-18px;margin:0;padding:10px 0 4px;background:#1b1712;display:flex;gap:8px;flex-wrap:wrap} /* v0.9.4: Close stays reachable in long menus */
.btn{pointer-events:auto;cursor:pointer;background:#3a2f22;color:var(--ink);border:1px solid #6a5a40;border-radius:5px;padding:7px 12px;font:600 13px system-ui;margin:3px 4px 3px 0}
.btn:hover{background:#4d3e2c}.btn:disabled{opacity:.4;cursor:default}
.btn.primary{background:var(--accent);color:#1b1208;border-color:var(--accent)}
.row2{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #2e271d}
.card{border:1px solid #3a3022;border-radius:6px;padding:10px 12px;margin:8px 0;background:#221d16}
.card h3{margin:0 0 4px;font-size:15px}
.doc{background:#efe3c4;color:#2a2116;border-radius:4px;padding:12px 14px;font:16px/1.45 Georgia,serif;margin:8px 0 12px}
.accts{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.accts label{display:block;font-size:12px;color:var(--muted);margin-bottom:4px}
.accts select{width:100%;padding:7px;background:#2a231a;color:var(--ink);border:1px solid #5a4a32;border-radius:5px;font-size:14px}
.res-ok{color:var(--good)}.res-bad{color:var(--bad)}
.controls{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;font-size:13px;color:var(--muted)}
.controls b{color:var(--ink)}
.armoury{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:8px 0}.rack{border:1px solid #4a3e2c;border-radius:6px;padding:10px;background:#1b1610}.rack.own{border-color:var(--accent)}.rack h4{margin:0 0 6px;color:var(--accent)}
.stat{display:grid;grid-template-columns:64px 1fr;gap:6px;align-items:center;font-size:12px;margin:2px 0}.stat i{height:7px;background:#2b2418;border-radius:4px;overflow:hidden}.stat b{display:block;height:100%;background:var(--accent)}
.modal:has(.invwrap),.modal:has(.armoury){width:min(1120px,96vw)}
#sync{position:fixed;z-index:20;left:50%;top:50%;transform:translate(-50%,-50%);display:none;pointer-events:auto;cursor:pointer;text-align:center;padding:12px 26px;border-radius:8px;border:2px solid #f3cf7a;background:rgba(24,18,11,.92);color:#f6ead0;font:700 18px/1.3 system-ui;box-shadow:0 4px 22px rgba(0,0,0,.6)}
#sync:hover{background:#4d3a1e}#sync small{display:block;font-size:12.5px;font-weight:500;color:#dccba6;margin-top:2px}
body.titling #sync,body.titling .hud,body.titling #feed{display:none!important}
.modal:has(.mapwrap){width:min(1240px,96vw);max-height:94vh;padding:14px 18px}
.mapleft{min-width:0}.mapgoals .btn{white-space:normal;overflow-wrap:anywhere}
.mapgoals .btn span{display:block;font-size:12px;color:var(--muted);margin-top:3px}
.mapgoals .btn[aria-current=true]{border-color:#b4985d}
.mapwrap{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:14px;align-items:start}
.maphead{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 14px;margin:0 0 6px}.maphead .sub{margin:0}.maphead .tabs{margin:0 0 0 auto}.maphead .tabs .btn{padding:6px 11px;font-size:13px;margin:0}
.mapwrap canvas{display:block;margin:0 auto;border-radius:6px;background:#2b2a1f}
.mapside{display:flex;flex-direction:column;gap:8px;min-height:0}.mapside > .btn{margin:0}.mapwrap .card{margin:0;overflow:auto;flex:1 1 auto;min-height:0}.mapwrap .card .btn{display:block;width:100%;text-align:left;margin:0 0 5px}
@media (max-width:760px){.mapwrap{grid-template-columns:minmax(0,1fr)}.mapside{height:auto!important}}
.invwrap{display:grid;grid-template-columns:240px minmax(380px,1fr) 220px;gap:14px;align-items:start}
@media (max-width:900px){.invwrap{grid-template-columns:1fr}}
.invcol h3{margin:4px 0 8px}.invcol .gun{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;padding:7px;border:1px solid #4a3e2c;border-radius:6px;margin-bottom:6px;background:#1b1610}
.invcol .gun.on{border-color:var(--accent);background:#2a2014}.gun .gi{font-size:22px;text-align:center}.gun small{color:var(--muted)}.gun .tag{font-size:11px;color:var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:5px}.chip{font-size:12px;padding:3px 7px;border-radius:10px;background:#2b2418;border:1px solid #4a3e2c}.chip.charm{border-color:#7a6aa0}
.chk{display:block;font-size:13px;margin:4px 0 8px}
.wbar{position:relative;height:20px;background:#1b1610;border:1px solid #4a3e2c;border-radius:4px;overflow:hidden;margin-bottom:8px}.wbar div{height:100%}.wbar span{position:absolute;inset:0;font-size:12px;line-height:20px;padding-left:8px;color:#f0e6d0;text-shadow:0 1px 2px #000}
.tabs{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px}.tabs .btn{padding:4px 9px;font-size:12px}
.igrid{display:grid;gap:3px;background:#120e0a;padding:6px;border-radius:6px;border:1px solid #3a2f22}
.igrid .cell{background:#1e1912;border-radius:3px}.igrid .cell.over{background:#2a1512}
.igrid .tile{position:relative;z-index:1;border:1px solid #5a4a34;border-radius:4px;background:#2c241a;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;color:#fff}
.igrid .tile:hover{border-color:var(--accent)}.igrid .tile.sel{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent) inset}
.tile .ic{font-size:22px}.tile .n{position:absolute;right:3px;bottom:1px;font-size:11px;color:#f0e6d0;text-shadow:0 1px 2px #000}
.tile.c-arms{background:#2a2a30}.tile.c-food{background:#2c2618}.tile.c-medicine{background:#2e1c1c}.tile.c-materials{background:#1e2a1e}.tile.c-quest{background:#2a2034}
.detail .big{font-size:44px}.detail h3{margin:2px 0 4px}
#intro{position:fixed;inset:0;z-index:30;background:linear-gradient(90deg,rgba(8,6,4,.92) 0,rgba(8,6,4,.78) 30%,rgba(8,6,4,.15) 62%,rgba(8,6,4,0) 100%),radial-gradient(ellipse at 70% 120%,rgba(0,0,0,.5),transparent 60%);display:flex;align-items:stretch;animation:tin 1.2s ease-out}
@keyframes tin{from{opacity:0}to{opacity:1}}
#intro .tside{width:min(420px + 6vw,92vw);padding:7vh 0 4vh 6vw;display:flex;flex-direction:column}
#intro .crest{margin-bottom:10px;filter:drop-shadow(0 2px 6px #000)}
#intro .kicker{font:600 12px/1.4 system-ui;letter-spacing:.22em;text-transform:uppercase;color:#b89a62;margin:0 0 10px}
#intro h1{font:700 64px/0.92 "Cinzel",Georgia,serif;color:var(--accent);margin:0 0 30px;letter-spacing:.02em;text-shadow:0 3px 18px rgba(0,0,0,.85),0 0 1px #000}
#intro h1 span{display:block}#intro h1 small{display:block;font:italic 400 22px/1.3 Georgia,serif;color:#d8ccb0;margin:4px 0 2px 4px;letter-spacing:.1em}
#intro .tmenu{display:flex;flex-direction:column;gap:6px;max-width:300px}
#intro .tbtn{text-align:left;background:transparent;border:0;border-left:3px solid transparent;color:#e8dcc0;font:600 19px/1.2 Georgia,serif;padding:9px 14px;cursor:pointer;transition:all .15s;border-radius:0 4px 4px 0}
#intro .tbtn small{display:block;font:400 12px system-ui;color:#a8987a;margin-top:2px}
#intro .tbtn:hover:not([disabled]),#intro .tbtn:focus-visible{border-left-color:var(--accent);background:rgba(216,178,106,.12);color:#fff;padding-left:20px;outline:none}
#intro .tbtn.primary{color:var(--accent);font-size:23px}#intro .tbtn[disabled]{opacity:.35;cursor:default}
#intro .tver{margin-top:auto;color:#8f846e;font-size:12px}
#intro .tnews{position:absolute;right:4vw;bottom:5vh;width:min(320px,80vw);background:rgba(14,11,8,.78);border:1px solid #4a3e2c;border-radius:8px;padding:12px 16px;color:#d8ccb0;font-size:13.5px;backdrop-filter:blur(3px)}
#intro .tnews h3{margin:0 0 6px;color:var(--accent);font:700 14px Georgia,serif;letter-spacing:.08em;text-transform:uppercase}
@media (max-width:700px){#intro h1{font-size:44px}#intro .tnews{display:none}#intro{background:rgba(8,6,4,.82)}}
/* a short window (a laptop browser with its bars): the whole menu fits; anything shorter still scrolls */
#intro .tside{box-sizing:border-box;max-height:100vh;overflow-y:auto}
@media (max-height:700px){#intro .tside{padding-top:3vh;padding-bottom:2vh}#intro .crest{display:none}#intro .kicker{margin-bottom:6px}#intro h1{font-size:46px;margin-bottom:14px}#intro h1 small{font-size:18px;margin-top:0}#intro .tmenu{gap:2px}#intro .tbtn{padding:7px 14px}}
body.feedaside #log{display:none}body.feedaside #feed{text-align:right}body.feedaside #feed p{margin:3px 0 3px auto}body.feedaside #prompt{top:auto;bottom:calc(42% - 21px);white-space:normal;width:max-content;max-width:252px;text-align:center}
@media (max-width:900px){#log{display:none}#needs{width:190px}#contract{display:none}}
`;

const PX_DEG = 3, COMP_W = 420;
export type Slot = 'carbine' | 'firebolt' | 'frost' | 'ward' | 'heal' | 'spark';
export const SPELL_COST: Record<B.SpellId, number> = { firebolt: B.SPELLS.firebolt.mana, frost: B.SPELLS.frost.mana, ward: B.SPELLS.ward.mana, heal: B.SPELLS.heal.mana, spark: B.SPELLS.spark.mana };
const SLOTS: [Slot, string][] = [['carbine', '1 · Revolver'], ['firebolt', '2 · Firebolt'], ['frost', '3 · Frost'], ['ward', '4 · Ward'], ['heal', '5 · Mend'], ['spark', '6 · Spark']];
const FEED_COL: Record<string, string> = { survival: '#f0cf7a', combat: '#f39a84', reputation: '#c8b0ff', finance: '#e9b65c', explore: '#a8d8c0', npc: '#9fd0ff', magic: '#8fb8ff' };

/** Persistent HUD: every node is built once; updates only change textContent, widths and classes,
 *  and only when the value changed. (v0.2 rewrote innerHTML ten times a second: layout spikes.) */
export class Hud {
  /** QoL 4: where the player is and the relief points (main.ts sets these each frame). */
  relief: { x: number; z: number; pts: { kind: string; x: number; z: number }[] } | null = null;
  el: Record<string, HTMLElement> = {};
  private lastLogLen = -1;
  private cache = new Map<HTMLElement | CSSStyleDeclaration, Record<string, string>>();
  private need: Record<string, { row: HTMLElement; bar: HTMLElement; v: HTMLElement }> = {};
  private vb: Record<string, { fill: HTMLElement; text: HTMLElement; cap?: HTMLElement; mark?: HTMLElement }> = {};
  private slotEl: Record<string, { root: HTMLElement; sub: HTMLElement; cd: HTMLElement }> = {};
  private clockEls!: { big: HTMLElement; purse: HTMLElement; debt: HTMLElement; due: HTMLElement };
  private contractEls!: { title: HTMLElement; obj: HTMLElement; dist: HTMLElement; pay: HTMLElement };
  private feedEls: HTMLElement[] = [];
  private questEls!: { title: HTMLElement; lines: HTMLElement[] };
  private compStrip!: HTMLElement; private compMarks: { root: HTMLElement; glyph: HTMLElement; label: HTMLElement }[] = [];
  private bossEls!: { name: HTMLElement; hp: HTMLElement; st: HTMLElement; note: HTMLElement };
  private targetEls!: { name: HTMLElement; hp: HTMLElement };
  hint = 'V to switch view · Esc for menu';
  private slotNames: HTMLElement[] = [];
  /** Show the keys currently bound to the six slots. */
  slotKeys(keys: string[]) { this.slotNames.forEach((e, i) => (e.textContent = `${keys[i] ?? ''} · ${SLOTS[i][1].split(' · ')[1]}`)); }
  modalOpen = false;
  /** The "Sync mouse" button: shown while the mouse is not steering the view. */
  private syncBtn = document.createElement('button'); private syncOn = false;
  onSync: () => void = () => {};
  /** Touch: the prompt was tapped; the ✕ of the top panel was tapped (the same as Esc). */
  /** A key named in a line, as the player has it now (bound elsewhere, or a button). */
  words: (t: string) => string = t => t; /** what the Use button is called on the thing in your hands */ useKey: () => string = () => 'E'; onUse: (e: PointerEvent) => void = () => {}; onX: () => void = () => {};
  private touch = false;
  /** Touch controls came or went: the HUD is laid out for thumbs or for a desk. */
  /** By touch, what comes and goes stands in one column (touch/style.ts, #tcol); otherwise each has its own place on the page. */
  private col = document.createElement('div'); private marks: [HTMLElement, Comment][] = [];
  private column(on: boolean) { if (on === !!this.marks.length) return; if (on) { this.col.id = 'tcol'; document.body.appendChild(this.col); for (const k of ['boss', 'target', 'warn', 'buffs', 'feed']) { const e = this.el[k], m = document.createComment(k); e.before(m); this.col.appendChild(e); this.marks.push([e, m]); } } else { for (const [e, m] of this.marks) { m.replaceWith(e); } this.marks = []; } }
  byTouch(on: boolean) { this.touch = on; this.column(on); if (on) document.body.classList.remove('feedaside'); this.laid = ''; this.el.needs.classList.remove('open'); this.layout(); }
  syncButton(show: boolean) { if (show !== this.syncOn) { this.syncOn = show; this.syncBtn.style.display = show ? 'block' : 'none'; } }
  constructor() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (!document.documentElement.hasAttribute('data-local-fonts')) { const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Alegreya+Sans:wght@400;500;700&display=swap'; document.head.appendChild(f); }
    const mk = (id: string, cls = 'hud') => { const d = document.createElement('div'); d.id = id; d.className = cls; document.body.appendChild(d); this.el[id] = d; return d; };
    mk('needs', 'hud panel'); mk('vitals', 'hud panel'); mk('rightcol'); mk('clock', 'panel'); mk('quest', 'panel'); mk('contract', 'panel'); mk('compass'); mk('boss'); mk('target');
    for (const k of ['clock', 'quest', 'contract']) this.el.rightcol.appendChild(this.el[k]); mk('weapons'); mk('log'); mk('cross'); mk('prompt'); mk('vignette'); mk('hitarc'); mk('fade'); mk('mode'); mk('warn'); mk('feed'); mk('buffs'); mk('perf', 'hud panel'); mk('tquest');
    // by touch: the words of the prompt are a button too, and the needs open and close
    this.el.prompt.addEventListener('pointerdown', e => { if (this.touch && this.el.prompt.textContent) { e.preventDefault(); this.onUse(e); } }); for (const t of ['touchstart', 'touchmove']) this.el.prompt.addEventListener(t, e => { if (this.touch && e.cancelable) e.preventDefault(); }, { passive: false });   // or the browser takes a swipe for a scroll, and eats the next tap
    this.el.needs.addEventListener('click', () => { if (this.touch) { this.el.needs.classList.toggle('open'); this.laid = ''; this.layout(); } });
    this.syncBtn.id = 'sync'; this.syncBtn.type = 'button'; this.syncBtn.innerHTML = 'Sync mouse<small>Click, and the mouse turns your view</small>';
    this.syncBtn.addEventListener('click', () => { this.syncBtn.blur(); this.onSync(); }); document.body.appendChild(this.syncBtn);
    // Window changes and late font loads must not wait for ten HUD ticks.
    window.addEventListener('resize', () => this.layout());
    if (typeof ResizeObserver !== 'undefined') {
      const sizes = new ResizeObserver(() => this.layout());
      sizes.observe(this.el.weapons);
      sizes.observe(this.el.vitals); sizes.observe(this.el.rightcol); sizes.observe(this.el.needs); sizes.observe(this.el.tquest); for (const k of ['boss', 'target', 'warn', 'feed']) sizes.observe(this.el[k]);
    }
    this.el.fade.style.zIndex = '15'; this.el.perf.style.display = 'none';
    const h = (tag: string, cls = '', parent?: HTMLElement, text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.appendChild(e); return e; };
    // needs
    h('div', 'title', this.el.needs, 'Body');
    for (const k of B.NEED_KEYS) { const row = h('div', 'need optimal', this.el.needs); h('span', 'lab', row, B.NEED_INFO[k].label); const bw = h('span', 'bar', row); const bar = h('i', '', bw); const v = h('span', 'v', row); this.need[k] = { row, bar, v }; }
    const tip = h('div', 'tip', this.el.needs); tip.innerHTML = 'Spells burn <b>calories</b>. Refilling mana drinks <b>water</b>.';
    // vitals
    for (const k of ['hp', 'mana', 'stam', 'load']) {
      const row = h('div', 'vbar', this.el.vitals); const fill = h('i', '', row); fill.style.background = `var(--${k === 'stam' ? 'stam' : k === 'load' ? 'load' : k})`;
      const o: any = { fill }; if (k === 'hp') o.cap = h('b', 'cap', row); if (k === 'mana') { o.mark = h('b', 'mark', row); }
      o.text = h('span', '', row); this.vb[k] = o;
    }
    // clock
    this.clockEls = { big: h('div', 'big', this.el.clock), purse: h('div', 'row', this.el.clock), debt: h('div', 'row', this.el.clock), due: h('div', 'row', this.el.clock) };
    h('div', 'title', this.el.contract, 'Notice');
    this.contractEls = { title: h('b', '', h('div', '', this.el.contract)), obj: h('div', 'dim', this.el.contract), dist: h('div', '', this.el.contract), pay: h('div', 'dim small', this.el.contract) };
    for (const [id, n] of SLOTS) { const root = h('div', 'slot', this.el.weapons); root.title = id === 'carbine' ? 'Six-shot revolver' : `${B.SPELLS[id as B.SpellId].desc} Costs ${B.SPELLS[id as B.SpellId].mana} mana and ${B.SPELLS[id as B.SpellId].kcal} kcal.`; const nm = h('span', '', root, n); this.slotNames.push(nm); const sub = h('b', '', root); const cd = h('i', 'cd', root); this.slotEl[id] = { root, sub, cd }; }
    for (let i = 0; i < FEED_SHOW; i++) this.feedEls.push(h('p', '', this.el.feed));
    // quest tracker
    h('div', 'title', this.el.quest, 'Quest'); this.questEls = { title: h('b', '', h('div', '', this.el.quest)), lines: [0, 1, 2].map(() => h('div', 'qline', this.el.quest)) };
    this.el.quest.style.display = 'none';
    // compass strip: letters every 45 degrees on a strip that slides with your heading (transform only, no layout)
    this.compStrip = h('div', 'strip', this.el.compass);
    for (let d = -360; d <= 720; d += 15) { const major = d % 45 === 0; const e = h('span', major ? 'maj' : 'min', this.compStrip, major ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(((d % 360) + 360) % 360) / 45] : '·'); e.style.left = (d + 360) * PX_DEG + 'px'; }
    h('i', 'needle', this.el.compass);
    for (let i = 0; i < 5; i++) { const m = h('div', 'mark', this.el.compass); m.style.display = 'none'; this.compMarks.push({ root: m, glyph: h('b', '', m, '◆'), label: h('small', '', m) }); }
    // boss bar and target bar
    this.bossEls = { name: h('div', 'bname', this.el.boss), hp: h('i', '', h('div', 'bbar', this.el.boss)), st: h('i', '', h('div', 'bbar thin', this.el.boss)), note: h('div', 'bnote', this.el.boss) };
    this.targetEls = { name: h('span', '', this.el.target), hp: h('i', '', h('div', 'tbar', this.el.target)) };
    this.el.boss.style.display = 'none'; this.el.target.style.display = 'none';
  }
  private put(e: HTMLElement, key: string, v: string, apply: (v: string) => void) { let c = this.cache.get(e); if (!c) { c = {}; this.cache.set(e, c); } if (c[key] !== v) { c[key] = v; apply(v); } }
  private text(e: HTMLElement, v: string) { this.put(e, 't', v, x => (e.textContent = x)); }
  private width(e: HTMLElement, pct: number) { this.put(e, 'w', pct.toFixed(1), x => (e.style.width = x + '%')); }
  private cls(e: HTMLElement, v: string) { this.put(e, 'c', v, x => (e.className = x)); }
  private show(e: HTMLElement, on: boolean) { this.put(e, 'd', on ? '' : 'none', x => (e.style.display = x)); }
  update(s: GameState, slot: Slot, view: 'first' | 'third', prompt: string | null, extra: { site?: string; siteDist?: number; siteDir?: string; shield: number; holstered?: boolean }) {
    if ((this.laidTick = (this.laidTick + 1) % 10) === 0) this.layout();   // about once a second: the gun's name and fonts change the bar's width
    // on a phone the closed box lists the few that matter most; a tap opens the rest
    const room = this.touch ? (innerHeight < 400 ? 2 : innerHeight < 500 ? 3 : innerHeight < 700 ? 2 : 5) : 99, bad = this.touch ? B.NEED_KEYS.filter(k => B.needBand(k, s.needs[k]) !== 'optimal').sort((a, b) => +(B.needBand(b, s.needs[b]) === 'critical') - +(B.needBand(a, s.needs[a]) === 'critical')) : [], later = new Set(bad.slice(room));
    this.put(this.el.needs, 'more', String(later.size), v => { const t = this.el.needs.firstElementChild as HTMLElement; if (v === '0') delete t.dataset.more; else t.dataset.more = v; });
    for (const k of B.NEED_KEYS) {
      const info = B.NEED_INFO[k], v = s.needs[k], n = this.need[k];
      this.cls(n.row, 'need ' + B.needBand(k, v) + (later.has(k) ? ' later' : '')); this.width(n.bar, (v / info.max) * 100);
      this.text(n.v, info.unit === 'kcal' || info.unit === 'ml' ? `${Math.round(v)} ${info.unit}` : `${Math.round(v)}${info.unit === '%' ? '%' : ''}`);
    }
    const mh = G.maxHp(s), mm = B.manaMax(s.needs), regen = B.manaRegenFactor(s.needs.hydration);
    this.width(this.vb.hp.fill, Math.max(0, s.hp)); this.width(this.vb.hp.cap!, 100 - mh);
    if (this.touch) this.text(this.vb.hp.text, `Health ${Math.max(0, Math.round(s.hp))}/${mh}${extra.shield > 0 ? ` · ward ${Math.round(extra.shield)}` : s.wounds.length ? ` · ${s.wounds.length} wound${s.wounds.length > 1 ? 's' : ''}` : ''}`);
    else this.text(this.vb.hp.text, `Health ${Math.max(0, Math.round(s.hp))} / ${mh}${s.wounds.length ? ` · ${s.wounds.length} wound${s.wounds.length > 1 ? 's' : ''} (bandage to lift the cap)` : ''}${extra.shield > 0 ? ` · ward ${Math.round(extra.shield)}` : ''}`);
    this.width(this.vb.mana.fill, (s.mana / 120) * 100); this.put(this.vb.mana.mark!, 'l', (mm / 120 * 100).toFixed(1), x => (this.vb.mana.mark!.style.left = x + '%'));
    if (this.touch) this.text(this.vb.mana.text, `Mana ${Math.round(s.mana)}/${Math.round(mm)}${s.mana < mm - 0.5 && regen < 0.7 ? regen === 0 ? ' · too dry' : ' · thirsty' : ''}`);
    else this.text(this.vb.mana.text, `Mana ${Math.round(s.mana)} / ${Math.round(mm)}${s.mana < mm - 0.5 ? regen === 0 ? ' · too dry to refill' : regen < 0.7 ? ' · refilling slowly (thirsty)' : ' · refilling (drinks water)' : ''}`);
    this.width(this.vb.stam.fill, s.stamina); this.put(this.vb.stam.fill, 'bg', s.staminaLocked ? 'bad' : 'stam', x => (this.vb.stam.fill.style.background = `var(--${x})`));
    const ld = G.loadState(s);
    this.text(this.vb.stam.text, `Stamina ${Math.round(s.stamina)}${s.staminaLocked ? ' · winded' : ''}`);
    this.width(this.vb.load.fill, Math.min(100, ld.frac / B.LOAD_CRUSHING * 100)); this.put(this.vb.load.fill, 'bg', ld.band, x => (this.vb.load.fill.style.background = x === 'light' ? 'var(--load)' : x === 'heavy' ? 'var(--warn)' : 'var(--bad)'));
    if (this.touch) this.text(this.vb.load.text, `Pack ${ld.kg.toFixed(0)}/${ld.cap} kg · ${ld.band === 'heavy' ? 'heavy' : ld.band === 'over' ? 'cannot run' : 'crushing'}`);
    else this.text(this.vb.load.text, `Pack ${ld.kg.toFixed(1)} / ${ld.cap} kg${ld.band === 'heavy' ? ' · heavy: slower stamina' : ld.band === 'over' ? ' · overloaded: no sprint' : ld.band === 'crushing' ? ' · crushing load' : ''}`);
    const left = G.instalmentLeft(s);
    this.text(this.clockEls.big, `Day ${G.day(s)} · ${G.clock(s)}`);
    this.text(this.clockEls.purse, this.touch ? `${s.crowns} crowns${s.debt > 0 && left > 0 && s.nextDueDay - G.day(s) <= 1 ? ` · ${left} due ${s.nextDueDay <= G.day(s) ? 'today' : 'tomorrow'}` : ''}` : `${s.crowns} crowns in your purse${s.savings ? ` · ${s.savings} saved` : ''}`);
    const owes = s.debt > 0;
    this.text(this.clockEls.debt, owes ? `Debt to Aldric Voss: ${s.debt}` : 'Debt cleared');
    this.text(this.clockEls.due, !owes ? '' : `${left > 0 ? `${left} more due by end of day ${s.nextDueDay}` : `Paid up until day ${s.nextDueDay}`}${s.missed ? ` · ${s.missed} missed` : ''}`);
    const c = s.active; this.show(this.el.contract, !!c); if (this.touch) { document.body.classList.toggle('loaded', ld.band !== 'light'); this.tline = c ? `${c.title}: ${c.progress >= c.count ? 'back to the board' : c.kind === 'recovery' || c.kind === 'courier' ? extra.site ?? '' : `${c.progress}/${c.count}`}${c.progress < c.count && extra.siteDist !== undefined ? ` · ${Math.round(extra.siteDist / 5) * 5} m` : ''}` : ''; this.goal(); }
    if (c) {
      const done = c.progress >= c.count;
      this.text(this.contractEls.title, c.title);
      this.text(this.contractEls.obj, c.kind === 'recovery' ? (done ? 'Carry it back to the board' : `Take it from the cairn at ${extra.site}`) : c.kind === 'courier' ? (done ? 'Return to the board for pay' : `Deliver the letter to the cairn at ${extra.site}`) : (done ? 'Return to the board for pay' : `${c.progress}/${c.count} at ${extra.site}`));
      this.text(this.contractEls.dist, !done && extra.siteDist !== undefined ? `${extra.siteDir} · ${Math.round(extra.siteDist / 5) * 5} m` : '');
      this.text(this.contractEls.pay, `Pay ${G.contractPay(s, c)}${c.prep?.armor ? ' · armoured' : ''}${c.prep?.supplies ? ' · supplied' : ''} · expires end of day ${c.expiresDay}`);
    }
    for (const [id] of SLOTS) {
      const e = this.slotEl[id];
      if (id === 'carbine') { const r = G.gunRounds(s); this.text(e.sub, `${r.mag}/${r.spare}`); const nm = this.slotNames[0], cur = nm.textContent ?? '', want = cur.replace(/ · .*$/, ' · ' + B.GUNS[s.firearm ?? 'revolver'].short + (s.firearm === 'revolver' && s.silverIn > 0 ? ' (silver)' : '')); if (cur !== want) nm.textContent = want; this.cls(e.root, `slot ${slot === id ? 'sel' : ''} ${extra.holstered ? 'off' : ''}`); continue; }
      const sp = B.SPELLS[id as B.SpellId], cd = G.spellReadyIn(s, id as B.SpellId), cost = G.manaCost(s, id as B.SpellId);
      if (id === 'spark') this.show(e.root, s.story.sparkLearned);
      this.text(e.sub, `${Math.ceil(cost)} mana\n${sp.kcal} kcal`);
      this.cls(e.root, `slot ${slot === id ? 'sel' : ''} ${s.mana < cost || s.needs.calories <= 0 ? 'off' : ''}`);
      this.width(e.cd, sp.cooldown > 1.5 ? (cd / sp.cooldown) * 100 : 0);
    }
    if (s.log.length !== this.lastLogLen) {
      this.lastLogLen = s.log.length;
      this.el.log.innerHTML = s.log.slice(-6).map(l => `<p class="${l.kind}"><span class="t">${l.time}</span>${escapeHtml(l.text)}</p>`).join('');
    }
    const k = this.touch ? '' : this.useKey(); this.put(this.el.prompt, 'p', (this.touch ? '\u200a' : k + ' ') + (prompt ?? ''), () => (this.el.prompt.innerHTML = prompt ? `${k ? `<kbd>${escapeHtml(k)}</kbd>` : ''}${escapeHtml(prompt)}` : ''));
    this.text(this.el.mode, `${view === 'first' ? 'First person' : 'Third person'} · ${this.hint}`);
    // QoL 4: each urgent need with its severity (one or two marks), the worst first; the worst also points to the nearest
    // place that relieves it (privy, well, bed, basin), with its distance and compass direction
    const NAME: Record<string, string> = { bladder: 'You need the privy', bowel: 'You need the privy', hydration: 'Dehydrated: mana will not refill',
      calories: 'Starving: spells weaker', fatigue: 'Exhausted', hygiene: 'Filthy' };
    const said = new Set<string>(), w = urgentNeeds(s.needs).filter(u => !said.has(NAME[u.need]) && !!said.add(NAME[u.need])).slice(0, this.touch ? 2 : 9).map((u, i) => {
      let txt = `${u.level === 2 ? '!! ' : '! '}${NAME[u.need]}`;
      const r = i === 0 && this.relief ? nearestRelief(u.relief, this.relief.x, this.relief.z, this.relief.pts) : null;
      if (r && r.d > 3) txt += ` (${u.relief} ${Math.round(r.d)} m ${bearingWord(this.relief!.x, this.relief!.z, r.x, r.z)})`;
      return txt;
    });
    this.text(this.el.warn, [...new Set(w)].join(' · '));
    const bf = G.activeBuffs(s);
    this.text(this.el.buffs, bf.map(b => `${B.BUFFS[b.id].name} ${Math.floor(b.left / 60)}:${String(Math.floor(b.left % 60)).padStart(2, '0')}`).join('   '));
  }
  /** Show the newest feed lines; older ones fade by CSS. */
  feed(lines: { text: string; kind: string; at: number }[], nowMin: number) {
    // QoL: two lines at most, so the centre of the screen stays clear (the log keeps the full story)
    const shown = feedVisible(lines, nowMin);
    this.feedEls.forEach((e, i) => {
      const l = shown[i];
      this.text(e, l ? this.words(l.text) : '');
      this.put(e, 'col', l ? FEED_COL[l.kind] ?? '#efe6d2' : '', x => (e.style.color = x));
      this.put(e, 'op', l ? l.opacity.toFixed(2) : '0', x => (e.style.opacity = x));
    });
  }
  private tline = ''; private tq: { title: string; lines: string[] } | null = null; private tgoal = '';
  /** By touch: the quest (and the notice you took) in a few lines under the needs. */
  private goal() { const q = this.tq, h = (q ? `<b>${escapeHtml(q.title)}</b><span>${escapeHtml(q.lines.find(Boolean) ?? '')}</span>` : '') + (this.tline ? `<b>${escapeHtml(this.tline)}</b>` : ''); if (h !== this.tgoal) { this.tgoal = h; this.el.tquest.innerHTML = h; } }
  /** Quest tracker under the clock. */
  quest(q: { title: string; lines: string[] } | null) {
    this.tq = q; this.goal(); this.show(this.el.quest, !!q); if (!q) return;
    this.text(this.questEls.title, q.title);
    this.questEls.lines.forEach((e, i) => { this.text(e, q.lines[i] ?? ''); this.show(e, !!q.lines[i]); });
  }
  /** Compass: heading in degrees clockwise from north; markers are bearings to things worth walking to. */
  compass(heading: number, marks: { bearing: number; kind: string; label: string }[]) {
    this.compStrip.style.transform = `translate3d(${(this.compW / 2 - (heading + 360) * PX_DEG).toFixed(1)}px,0,0)`;
    this.compMarks.forEach((m, i) => {
      const k = marks[i]; this.show(m.root, !!k); if (!k) return;
      let rel = k.bearing - heading; while (rel > 180) rel -= 360; while (rel < -180) rel += 360;
      const lim = this.compW / 2 / PX_DEG - (this.touch ? 17 : 4), cl = Math.max(-lim, Math.min(lim, rel));
      m.root.style.transform = `translate3d(${(this.compW / 2 + cl * PX_DEG).toFixed(1)}px,0,0)`;
      this.cls(m.root, 'mark ' + k.kind + (Math.abs(rel) > lim ? ' edge' : '') + (i % 2 ? ' alt' : ''));
      this.text(m.label, k.label);
    });
  }
  boss(b: { name: string; hp: number; stagger?: number; note?: string } | null) {
    this.show(this.el.boss, !!b); if (!b) return;
    this.text(this.bossEls.name, b.name); this.width(this.bossEls.hp, Math.max(0, b.hp) * 100);
    this.width(this.bossEls.st, Math.max(0, Math.min(1, b.stagger ?? 0)) * 100); this.text(this.bossEls.note, b.note ?? '');
  }
  target(t: { name: string; hp: number } | null) {
    this.show(this.el.target, !!t); if (!t) return;
    this.text(this.targetEls.name, t.name); this.width(this.targetEls.hp, Math.max(0, t.hp) * 100);
  }
  setScale(k: number) { document.documentElement.style.setProperty('--hud', String(k)); this.scale = k; this.layout(); }
  private compW = COMP_W;
  private scale = 1; private laid = ''; private laidTick = 9; private colKey = '';
  /** Place the hotbar, vitals and log so none covers another (layout.ts). Cheap: it writes only when something changed. */
  layout() {
    this.compW = this.el.compass?.offsetWidth || COMP_W;
    if (this.touch) {
      { const css = getComputedStyle(document.documentElement), n = (k: string) => parseFloat(css.getPropertyValue(k)) || 0, W = innerWidth, up = innerHeight >= W, left = document.body.classList.contains('lefty'), panel = (up ? 158 : 186) * this.scale + 12;
        const a = (left ? (up ? n('--sl') + 8 : n('--pads')) : n('--sl') + panel) + (up || left ? 0 : 4), b = W - ((left ? n('--sr') + panel : up ? n('--sr') + 8 : n('--pads')) + (up ? 0 : 4)), half = Math.min(W / 2 - a, b - W / 2), mid = !up && half >= 115, wide = Math.min(380, mid ? half * 2 : b - a);
        const cl = Math.round(mid ? W / 2 - wide / 2 : up ? (left ? a : b - wide) : (a + b) / 2 - wide / 2), k = cl + '|' + Math.round(wide); if (k !== this.colKey) { this.colKey = k; const st = document.documentElement.style; st.setProperty('--cl', cl + 'px'); st.setProperty('--cw', Math.round(wide) + 'px'); }
        this.col.classList.remove('one'); this.col.classList.toggle('one', this.col.scrollHeight > this.col.clientHeight + 1); }
      const vh = Math.round(this.el.vitals.offsetHeight * this.scale), nh = Math.round(vh + 6 + this.el.needs.offsetHeight * this.scale), qb = Math.round(nh + 4 + this.el.tquest.offsetHeight * this.scale), key = `t${vh}|${nh}|${qb}`; if (key === this.laid || !vh) return; this.laid = key;
      const st = document.documentElement.style; st.setProperty('--vh', vh + 'px'); st.setProperty('--nh', nh + 'px'); st.setProperty('--qb', qb + 'px'); return;
    }
    const bar = this.el.weapons; if (!bar?.offsetWidth) return;
    const L = hudLayout(innerWidth, this.scale, bar.offsetWidth, bar.offsetHeight), vtop = Math.round(12 + L.vitalsLift + this.el.vitals.offsetHeight * this.scale), F = feedPlace(innerWidth, innerHeight, this.scale, 12 + this.el.rightcol.offsetHeight * this.scale), key = `${L.barLeft}|${L.vitalsLift}|${L.logLift}|${vtop}|${F.left}|${F.top}|${F.width}`;
    if (key === this.laid) return; this.laid = key;
    const st = document.documentElement.style; st.setProperty('--barx', L.barLeft + 'px'); st.setProperty('--vlift', L.vitalsLift + 'px'); st.setProperty('--llift', L.logLift + 'px'); st.setProperty('--vtop', vtop + 'px');
    st.setProperty('--feedx', F.left + 'px'); st.setProperty('--feedy', F.top + 'px'); st.setProperty('--feedw', F.width + 'px'); document.body.classList.toggle('feedaside', F.aside);
  }
  perf(txt: string | null) { this.show(this.el.perf, !!txt); if (txt) this.text(this.el.perf, txt); }
  private hitT: ReturnType<typeof setTimeout> | undefined;
  heal(amount: number) { this.el.vignette.style.boxShadow = `inset 0 0 220px rgba(80,220,110,${Math.min(0.6, 0.2 + amount / 50)})`; setTimeout(() => (this.el.vignette.style.boxShadow = 'inset 0 0 180px rgba(160,20,10,0)'), 450); }
  hitmarker() { this.el.cross.classList.add('hit'); setTimeout(() => this.el.cross.classList.remove('hit'), 120); }
  /** bearing: where the hit came from, degrees clockwise from straight ahead (QoL); null draws no direction. */
  hurt(amount: number, bearing: number | null = null) {
    if (bearing !== null) { const h = this.el.hitarc; h.style.transform = `rotate(${bearing.toFixed(0)}deg)`; h.style.transition = 'none'; h.style.opacity = '1'; void h.offsetWidth; h.style.transition = ''; clearTimeout(this.hitT); this.hitT = setTimeout(() => (h.style.opacity = '0'), 450); }
    const a = Math.min(0.75, amount / 25); this.el.vignette.style.boxShadow = `inset 0 0 200px rgba(170,20,10,${a})`; setTimeout(() => (this.el.vignette.style.boxShadow = 'inset 0 0 180px rgba(160,20,10,0)'), 220); }
  /** P1: show the caption overlay; the game's clock decides when fadeHide is called. */
  fadeShow(text: string) { this.el.fade.textContent = text; this.el.fade.style.opacity = '1'; }
  fadeHide() { setTimeout(() => (this.el.fade.style.opacity = '0'), 120); }
  fade(text: string, ms: number): Promise<void> {
    return new Promise(res => { this.el.fade.textContent = text; this.el.fade.style.opacity = '1'; setTimeout(() => { res(); setTimeout(() => (this.el.fade.style.opacity = '0'), 120); }, ms); });
  }
  modal(html: string, onMount?: (root: HTMLElement, close: () => void) => void): () => void {
    this.modalOpen = true;
    const wrap = document.createElement('div'); wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal">${html}</div>`; document.body.appendChild(wrap);
    const close = () => { wrap.remove(); this.modalOpen = document.querySelector('.modal-wrap') !== null; };
    const x = document.createElement('button'); x.type = 'button'; x.className = 'mx'; x.setAttribute('aria-label', 'Close'); x.textContent = '✕'; x.addEventListener('click', () => this.onX()); wrap.appendChild(x);   // shown by touch only: there is no Esc
    onMount?.(wrap.querySelector('.modal') as HTMLElement, close);
    return close;
  }
}
export function escapeHtml(s: string) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)); }
