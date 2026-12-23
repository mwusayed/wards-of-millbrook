// The Weight of Rain, C01 onward: how the chapter's movements look. Poses for the third-person body (AN01 to AN04) from the
// movement's own age, so a slow frame can never make one last longer than the rule behind it. Pure: poses in, nothing decided.
import { blendPose, clip, ease, airPose, type Pose } from '../rig';
import type { Travel } from '../../sim/lowglass/travel';

const HANG: Pose = { r: { shoulderL: [2.7, 0, -0.12], shoulderR: [2.7, 0, 0.12], elbowL: [0.35, 0, 0], elbowR: [0.35, 0, 0], spine: [0.08, 0, 0], head: [0.35, 0, 0], thighL: [0.35, 0, -0.05], thighR: [0.1, 0, 0.05], kneeL: [-0.7, 0, 0], kneeR: [-0.35, 0, 0], footL: [0.3, 0, 0], footR: [0.3, 0, 0] } };
const OVER: Pose = { r: { shoulderL: [0.55, 0, -0.35], shoulderR: [0.55, 0, 0.35], elbowL: [0.9, 0, 0], elbowR: [0.9, 0, 0], spine: [-0.6, 0, 0], head: [0.25, 0, 0], thighL: [1.35, 0, -0.1], thighR: [0.35, 0, 0.1], kneeL: [-1.7, 0, 0], kneeR: [-0.9, 0, 0], footL: [0.2, 0, 0], footR: [0.3, 0, 0] }, hy: -0.12 };
const CROUCH: Pose = { r: { shoulderL: [0.35, 0, -0.2], shoulderR: [0.35, 0, 0.2], elbowL: [0.5, 0, 0], elbowR: [0.5, 0, 0], spine: [-0.3, 0, 0], head: [0.15, 0, 0], thighL: [0.8, 0, -0.06], thighR: [0.6, 0, 0.06], kneeL: [-1.25, 0, 0], kneeR: [-1.0, 0, 0], footL: [0.4, 0, 0], footR: [0.35, 0, 0] }, hy: -0.16 };
const RIDE = (k: number): Pose => { const s = Math.sin(k * Math.PI * 3) * 0.06; return { r: { shoulderL: [2.35, 0, -0.1], shoulderR: [2.75, 0, 0.1], elbowL: [0.55, 0, 0], elbowR: [0.15, 0, 0], spine: [0.16, 0, s], head: [0.1, 0, 0], thighL: [-0.25 + s, 0, -0.05], thighR: [-0.05 - s, 0, 0.05], kneeL: [-0.75, 0, 0], kneeR: [-0.45, 0, 0], footL: [0.45, 0, 0], footR: [0.4, 0, 0] } }; };
/** The body's pose while a movement has it, and a key that changes when the movement does. */
export function travelPose(t: Travel, now: number): { pose: Pose; key: string } | null {
  const p = t.plan; if (!p) return null; const a = t.age, sec = a / 30;
  if (p.kind === 'lip') {
    if (a <= p.wind) return { pose: blendPose(airPose(-2, 0.3), HANG, Math.min(1, a / 2)), key: 'lg:hang' };
    if (a <= p.wind + p.go) return { pose: blendPose(HANG, OVER, ease.inOut((a - p.wind) / p.go)), key: 'lg:pull' };
    return { pose: blendPose(OVER, clip('idle', now), ease.inOut((a - p.wind - p.go) / p.settle)), key: 'lg:plant' };
  }
  if (a <= p.wind) return { pose: p.how === 'crank' ? clip('haul', sec * 1.4) : blendPose(clip('idle', now), RIDE(0), ease.outCubic(a / p.wind)), key: 'lg:' + p.how };
  if (a <= p.wind + p.go) return { pose: RIDE((a - p.wind) / p.go), key: 'lg:ride' };
  return { pose: blendPose(CROUCH, clip('idle', now), ease.inOut((a - p.wind - p.go) / p.settle)), key: 'lg:land' };
}
