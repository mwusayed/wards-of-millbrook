// Graphics, audio and control settings, stored per browser. Applied without reloading the page.
import { LOWGLASS } from '../sim/lowglass/switch';
export type Action =
  | 'forward' | 'back' | 'left' | 'right' | 'jump' | 'sprint' | 'dodge' | 'interact' | 'reload' | 'melee' | 'holster' | 'view'
  | 'quickEat' | 'inventory' | 'journal' | 'map' | 'lantern' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'slot5' | 'slot6'
  | 'turnLeft' | 'turnRight' | 'lookUp' | 'lookDown' | 'autoWalk' | 'forkBank';
export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'forward', label: 'Move forward' }, { id: 'back', label: 'Move back' }, { id: 'left', label: 'Step left' }, { id: 'right', label: 'Step right' },
  { id: 'autoWalk', label: 'Auto-walk (on / off)' },
  { id: 'turnLeft', label: 'Turn left (keyboard look)' }, { id: 'turnRight', label: 'Turn right (keyboard look)' },
  { id: 'lookUp', label: 'Look up (keyboard look)' }, { id: 'lookDown', label: 'Look down (keyboard look)' },
  { id: 'jump', label: 'Jump' }, { id: 'sprint', label: 'Run (hold)' }, { id: 'dodge', label: 'Dodge step' },
  { id: 'interact', label: 'Use / talk / take' }, { id: 'reload', label: 'Reload' }, { id: 'melee', label: 'Melee strike' },
  { id: 'holster', label: 'Holster / draw' }, { id: 'view', label: 'First / third person' }, { id: 'quickEat', label: 'Eat a loaf' },
  { id: 'inventory', label: 'Pack' }, { id: 'journal', label: 'Journal' }, { id: 'map', label: 'Map' }, { id: 'lantern', label: 'Lantern' },
  { id: 'slot1', label: 'Revolver' }, { id: 'slot2', label: 'Firebolt' }, { id: 'slot3', label: 'Frost Shard' }, { id: 'slot4', label: 'Stone Ward' }, { id: 'slot5', label: 'Mend' }, { id: 'slot6', label: 'Spark' },
];
/** The Weight of Rain's one new key. Listed last, and only in a build that has the chapter, so an ordinary build keeps its list. */
if (LOWGLASS.enabled) ACTIONS.push({ id: 'forkBank', label: 'Rain fork (out / away)' });
export const DEFAULT_BINDINGS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', dodge: 'KeyC', interact: 'KeyE', reload: 'KeyR', melee: 'KeyF',
  holster: 'KeyH', view: 'KeyV', quickEat: 'KeyQ', inventory: 'Tab', journal: 'KeyJ', map: 'KeyM', lantern: 'KeyL',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5', slot6: 'Digit6',
  turnLeft: 'ArrowLeft', turnRight: 'ArrowRight', lookUp: 'ArrowUp', lookDown: 'ArrowDown', autoWalk: 'KeyX',
  ...(LOWGLASS.enabled ? { forkBank: 'KeyB' } : {}),
} as Record<Action, string>;
/** A key someone already gave to another action is left with it: a new action takes the first free one of these instead. */
const SPARE = ['KeyB', 'KeyG', 'KeyN', 'KeyT', 'KeyY', 'KeyU', 'KeyO', 'KeyP', 'KeyK', 'KeyZ'];
export function withNewKeys(b: Record<string, string>, had: Record<string, string>): Record<Action, string> {
  if (!LOWGLASS.enabled || had.forkBank) return b as Record<Action, string>;
  const used = new Set(Object.entries(b).filter(([k]) => k !== 'forkBank').map(([, v]) => v)); return { ...b, forkBank: SPARE.find(k => !used.has(k)) ?? 'KeyB' } as Record<Action, string>;
}
/** Human name for a KeyboardEvent.code. */
export function keyName(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  const m: Record<string, string> = { Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt', Tab: 'Tab', Enter: 'Enter', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', CapsLock: 'Caps Lock' };
  return m[code] ?? code;
}

export interface Settings {
  resScale: number;          // 0.5 .. 1.5 × devicePixelRatio-capped base
  /** The sharpest the screen's own dots are followed (a phone may have three to a pixel); then lowered further while frames are slow. */
  dprCap: number; dynRes: boolean;
  shadows: 'off' | 'near' | 'low' | 'high';   // near: one map, close by
  effects: 'low' | 'high';   // grass, particles, tracers, fog distance
  viewDist: number;          // camera far plane, metres
  fov: number;
  sens: number;              // mouse sensitivity multiplier
  invertY: boolean;
  smoothing: number;         // 0 = raw mouse, 1 = light smoothing (one-frame average)
  fpsCap: 0 | 20 | 30 | 60;  // 0 = uncapped (display refresh)
  showPerf: boolean;
  /** Steer by following the cursor (it turns at the window's edges) instead of asking the browser for the mouse. */
  mouseFollow: boolean;
  rawMouse: boolean;         // ask the browser for unaccelerated pointer-lock input
  volume: number;            // master, 0..1
  sfxVolume: number;         // 0..1
  musicVolume: number;       // 0..1
  hudScale: number;          // 0.85 .. 1.3
  /** How solid the parts of the HUD that are always there look, 0.55 .. 1. Never what a fight or a quest is telling you. */ hudAlpha: number;
  /** v0.8 accessibility (UX A7, A8): scale for head bob, shake and recoil kick (0 = none); run by toggling Shift. */
  camMotion: number; runToggle: boolean; /** The Weight of Rain: a click of Peal rings to the full without holding */ fullPeal: boolean;
  /** Touch controls (src/touch): which controls to show, and how. `auto` follows what you last used. Buttons you moved are kept as a
   *  share of the screen, one arrangement for each way up. */
  touchMode: 'auto' | 'touch' | 'mouse'; touchHand: 'right' | 'left'; touchSize: number; touchAlpha: number; touchLabels: boolean; touchBuzz: boolean;
  touchStick: 'float' | 'fixed'; touchDead: number; touchRun: 'push' | 'always'; touchSens: number; /** how much slower the view turns under the attack button */ touchAimSens: number;
  /** 0 off, 1 light, 2 strong */ touchAssist: number; touchLock: boolean; touchHoldFire: boolean; /** walking into a ledge climbs it */ touchClimb: boolean;
  touchMoved: { land?: Record<string, [number, number]>; port?: Record<string, [number, number]> };
  /** Take the whole screen when you start playing by touch, where the browser has that; and hold it sideways. */ touchFull: boolean; touchLying: boolean;
  /** Keep the screen on: while Auto Play is playing, whenever you are, or never. */ awake: 'auto' | 'play' | 'off';
  /** Text size in panels, and stronger edges round what you must see. */ textSize: number; contrast: boolean;
  bindings: Record<Action, string>;
}
export const DEFAULTS: Settings = { fullPeal: false, resScale: 1, dprCap: 1.5, dynRes: false, shadows: 'low', effects: 'high', viewDist: 260, fov: 72, sens: 1, invertY: false, smoothing: 0, fpsCap: 0, showPerf: false, rawMouse: true, mouseFollow: false, volume: 0.7, sfxVolume: 1, musicVolume: 0.6, hudScale: 1, hudAlpha: 1, camMotion: 1, runToggle: false,
  touchMode: 'auto', touchHand: 'right', touchSize: 1, touchAlpha: 0.8, touchLabels: true, touchBuzz: true, touchStick: 'float', touchDead: 0.18, touchRun: 'push', touchSens: 1, touchAimSens: 0.6, touchAssist: 1, touchLock: true, touchHoldFire: true, touchClimb: false, touchMoved: {}, touchFull: true, touchLying: true, awake: 'auto', textSize: 1, contrast: false,
  bindings: { ...DEFAULT_BINDINGS } };
const KEY = 'wards-of-millbrook-settings';
export function loadSettings(): Settings {
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...DEFAULTS, ...o, bindings: withNewKeys({ ...DEFAULT_BINDINGS, ...(o.bindings ?? {}) }, o.bindings ?? {}) }; } catch { return { ...DEFAULTS, bindings: { ...DEFAULT_BINDINGS } }; }
}
/** No settings kept here yet: a device seen for the first time. */
export const firstTime = () => { try { return localStorage.getItem(KEY) === null; } catch { return false; } };
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
