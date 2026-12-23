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
  shadows: 'off' | 'low' | 'high';
  effects: 'low' | 'high';   // grass, particles, tracers, fog distance
  viewDist: number;          // camera far plane, metres
  fov: number;
  sens: number;              // mouse sensitivity multiplier
  invertY: boolean;
  smoothing: number;         // 0 = raw mouse, 1 = light smoothing (one-frame average)
  fpsCap: 0 | 30 | 60;       // 0 = uncapped (display refresh)
  showPerf: boolean;
  /** Steer by following the cursor (it turns at the window's edges) instead of asking the browser for the mouse. */
  mouseFollow: boolean;
  rawMouse: boolean;         // ask the browser for unaccelerated pointer-lock input
  volume: number;            // master, 0..1
  sfxVolume: number;         // 0..1
  musicVolume: number;       // 0..1
  hudScale: number;          // 0.85 .. 1.3
  /** v0.8 accessibility (UX A7, A8): scale for head bob, shake and recoil kick (0 = none); run by toggling Shift. */
  camMotion: number; runToggle: boolean; /** The Weight of Rain: a click of Peal rings to the full without holding */ fullPeal: boolean;
  bindings: Record<Action, string>;
}
export const DEFAULTS: Settings = { fullPeal: false, resScale: 1, shadows: 'low', effects: 'high', viewDist: 260, fov: 72, sens: 1, invertY: false, smoothing: 0, fpsCap: 0, showPerf: false, rawMouse: true, mouseFollow: false, volume: 0.7, sfxVolume: 1, musicVolume: 0.6, hudScale: 1, camMotion: 1, runToggle: false, bindings: { ...DEFAULT_BINDINGS } };
const KEY = 'wards-of-millbrook-settings';
export function loadSettings(): Settings {
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...DEFAULTS, ...o, bindings: withNewKeys({ ...DEFAULT_BINDINGS, ...(o.bindings ?? {}) }, o.bindings ?? {}) }; } catch { return { ...DEFAULTS, bindings: { ...DEFAULT_BINDINGS } }; }
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
