// Stage B (P11): each resident activity as a chain of timed steps (guide section 6, animation and sound contract).
// A step is a pose over its own time, a root path from one place to another, and the events at its two ends: the
// privy door, the resident hidden or shown, the bed's cover, the robe, a prop, a sound cue. The driver (life.ts) plays
// the entry chain when a resident reaches a spot and the exit chain when the activity ends. Pure: poses come from the
// rig's clip functions, which are pure maths; nothing here touches the scene.
//
// Durations follow the guide: blends of 0.3 s, getting into bed about 2 s, rolling sleeves about 1 s.
import { clip, blendPose, layerSeated, ease, type Pose, type ClipName } from './rig';
import { mulberry32, hashString } from '../sim/rng';

export type ActKind = 'bed' | 'seat' | 'privy' | 'wash' | 'nap' | 'stand';
export interface Place { x: number; z: number; y: number; yaw: number }
export type ActEvent = 'cover' | 'uncover' | 'robeOff' | 'robeOn' | 'doorShut' | 'doorOpen' | 'hide' | 'show' | 'creak' | 'latch' | 'splash' | 'prop' | 'unprop';
export interface Step {
  name: string; dur: number;
  /** The pose at time t (0..dur) into the step. */
  pose: (t: number) => Pose;
  from: Place; to: Place;
  /** A walking step: the driver plays the gait at the step's speed instead of `pose`. */
  walk?: boolean;
  start?: ActEvent[]; end?: ActEvent[];
}
/** Where an activity happens: the spot itself, the standing point beside it, the bed edge, the privy door. */
export interface ActGeom { spot: Place; approach: [number, number]; edge?: Place; door?: [number, number] }

export const BLEND = 0.3, BED_IN = 2.0, SLEEVES = 1.0, WALK_IN = 1.2;
const SEATED = new Set(['sit', 'drinkMug', 'write', 'spoon']);

/** Which sequence a spot uses, from its loop clip and what it is. */
export function actOf(clipName: string, onBed: boolean, hidden: boolean): ActKind {
  if (hidden) return 'privy';
  if (clipName === 'sleep' || clipName === 'lie' || onBed && clipName !== 'sit') return 'bed';
  if (clipName === 'wash') return 'wash';
  if (clipName === 'nap') return 'nap';
  if (SEATED.has(clipName)) return 'seat';
  return 'stand';
}

const at = (x: number, z: number, y: number, yaw: number): Place => ({ x, z, y, yaw });
const facing = (from: [number, number] | Place, to: [number, number] | Place) => {
  const a = Array.isArray(from) ? from : [from.x, from.z], b = Array.isArray(to) ? to : [to.x, to.z];
  return Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
};
/** Blend from one pose (or pose function) into another over the step. */
const into = (from: Pose | ((t: number) => Pose), to: (t: number) => Pose, dur: number, shape = ease.inOut) =>
  (t: number) => blendPose(typeof from === 'function' ? from(t) : from, to(t), shape(t / dur));

/** Sitting on a bed: on the mattress edge nearest the approach, facing it, hips at mattress height (y 0.15). */
export function bedEdge(spot: Place, approach: [number, number], bed: { minX: number; maxX: number; minZ: number; maxZ: number }): Place {
  const px = Math.min(bed.maxX, Math.max(bed.minX, approach[0])), pz = Math.min(bed.maxZ, Math.max(bed.minZ, approach[1]));
  const dx = approach[0] - px, dz = approach[1] - pz, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n;
  void spot;
  return at(px - ux * 0.12, pz - uz * 0.12, 0.15, Math.atan2(-ux, -uz));
}

/** The sleeper's turnovers: once in each two-minute cycle, onto the side for 20-40 s, with 1.2 s rolls; seeded. */
function sideWeight(t: number, seed: number): number {
  const c = Math.floor(t / 120), u = t - c * 120, r = mulberry32(hashString(`turn:${seed}:${c}`));
  const a = 30 + 40 * r(), d = 20 + 20 * r(), R = 1.2;
  if (u < a || u >= a + d + R) return 0;
  if (u < a + R) return ease.inOut((u - a) / R);
  if (u < a + d) return 1;
  return 1 - ease.inOut((u - a - d) / R);
}
/** The pose while an activity carries on: the clip itself, or for a sleeper the back/side turnovers. */
export function loopPose(kind: ActKind, loopClip: ClipName, t: number, seed: number): Pose {
  if (kind === 'bed') { const w = sideWeight(t, seed); return w <= 0 ? clip('lie', t) : blendPose(clip('lie', t), clip('lieSide', t), w); }
  return clip(loopClip, t);
}

/** The steps from where the resident stands (start) into the activity. The last step ends in the loop's first pose. */
export function enterSteps(kind: ActKind, g: ActGeom, start: Place, loopClip: ClipName): Step[] {
  const s = g.spot, ap = g.approach, idle = (t: number) => clip('idle', t), loop0 = () => loopPose(kind, loopClip, 0, 0);
  switch (kind) {
    case 'bed': {
      const e = g.edge!, A = at(ap[0], ap[1], 0, e.yaw);
      return [
        { name: 'turn', dur: 0.3, pose: idle, from: start, to: A },
        { name: 'sitDown', dur: 0.5, pose: into(idle, t => clip('sit', t), 0.5), from: A, to: e, end: ['creak'] },
        { name: 'swing', dur: 0.9, pose: into(t => clip('sit', t + 0.5), t => clip('lie', t), 0.9), from: e, to: s, start: ['robeOff'], end: ['cover'] },
        { name: 'settle', dur: 0.3, pose: t => clip('lie', t + 0.9), from: s, to: s },
      ];
    }
    case 'seat': case 'nap': {
      const A = at(ap[0], ap[1], 0, s.yaw);
      return [
        { name: 'turn', dur: 0.3, pose: idle, from: start, to: A },
        { name: 'sitDown', dur: 0.5, pose: into(idle, () => loop0(), 0.5), from: A, to: s, end: ['creak', 'prop'] },
      ];
    }
    case 'privy': {
      const yIn = facing(ap, s), A = at(ap[0], ap[1], 0, yIn), S = at(s.x, s.z, 0, yIn);
      return [
        { name: 'turn', dur: 0.3, pose: idle, from: start, to: A },
        { name: 'walkIn', dur: Math.max(0.3, Math.hypot(s.x - ap[0], s.z - ap[1]) / WALK_IN), pose: t => clip('walk', t, WALK_IN), walk: true, from: A, to: S },
        { name: 'close', dur: 0.5, pose: into(idle, t => clip('interact', t * 0.6), 0.25), from: S, to: s, end: ['latch', 'doorShut', 'hide'] },
      ];
    }
    case 'wash': {
      const A = at(ap[0], ap[1], 0, s.yaw);
      return [
        { name: 'turn', dur: 0.3, pose: idle, from: start, to: A },
        { name: 'stepIn', dur: 0.3, pose: idle, from: A, to: s },
        { name: 'sleeves', dur: SLEEVES, pose: into(t => clip('idle', t + 0.3), t => clip('sleeves', t), BLEND), from: s, to: s },
        { name: 'lean', dur: 0.3, pose: into(t => clip('sleeves', SLEEVES + t), () => clip('wash', 0), 0.3), from: s, to: s, end: ['splash'] },
      ];
    }
    default: return [];
  }
}

/** The steps from the activity back to the approach, standing. The first step starts exactly from `from` (the pose
 *  being shown), so an activity can end at any moment of its loop without a snap. */
export function exitSteps(kind: ActKind, g: ActGeom, from: Pose, loopClip: ClipName): Step[] {
  const s = g.spot, ap = g.approach, idle = (t: number) => clip('idle', t);
  void loopClip;
  switch (kind) {
    case 'bed': {
      const e = g.edge!, A = at(ap[0], ap[1], 0, e.yaw);
      const stretch = (t: number) => layerSeated(blendPose(clip('sit', t), clip('stretch', 0.8), Math.sin(Math.PI * Math.min(1, t / 0.6)) ** 2), t);
      return [
        { name: 'sitUp', dur: 0.9, pose: into(from, t => clip('sit', t), 0.9), from: s, to: e, start: ['uncover', 'unprop'] },
        { name: 'stretch', dur: 0.6, pose: t => stretch(t), from: e, to: e },
        { name: 'stand', dur: 0.5, pose: into(t => clip('sit', t + 0.6), idle, 0.5), from: e, to: A, end: ['robeOn', 'creak'] },
      ];
    }
    case 'seat': return [{ name: 'stand', dur: 0.5, pose: into(from, idle, 0.5), from: s, to: at(ap[0], ap[1], 0, s.yaw), start: ['unprop'] }];
    case 'nap': return [
      { name: 'wake', dur: 0.6, pose: into(from, t => clip('sit', t), 0.6), from: s, to: s },
      { name: 'stand', dur: 0.5, pose: into(t => clip('sit', t + 0.6), idle, 0.5), from: s, to: at(ap[0], ap[1], 0, s.yaw) },
    ];
    case 'privy': {
      const yOut = facing(s, ap), S = at(s.x, s.z, 0, yOut);
      return [
        { name: 'rise', dur: 0.4, pose: into(from, idle, 0.4), from: s, to: s },
        { name: 'open', dur: 0.4, pose: t => clip('interact', t * 0.6), from: s, to: S, start: ['latch', 'show', 'doorOpen'] },   // shown while the door is still shut, then it opens
        { name: 'walkOut', dur: Math.max(0.3, Math.hypot(s.x - ap[0], s.z - ap[1]) / WALK_IN), pose: t => clip('walk', t, WALK_IN), walk: true, from: S, to: at(ap[0], ap[1], 0, yOut) },
      ];
    }
    case 'wash': return [
      { name: 'dry', dur: 0.8, pose: into(from, t => clip('dryHands', t), BLEND), from: s, to: s },
      { name: 'stepOut', dur: 0.3, pose: into(t => clip('dryHands', 0.8 + t), idle, BLEND), from: s, to: at(ap[0], ap[1], 0, s.yaw) },
    ];
    default: return [];
  }
}
