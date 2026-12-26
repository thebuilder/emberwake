// Set pieces in the floor and overhead: a crevice, a terrace, conveyor belts and chandeliers. Only the rules.
// Used sparingly, one kind to a stage. Pools and vents have files of their own.
import type { Point } from './grid.ts';

// A crevice from the back of the road to the front. Walkers stop at the bank, a jump or a dash clears it,
// and whoever lands in it falls.
export interface Rift { x:number; half:number; lean:number } // lean: how far the middle shifts for each step toward the viewer
export const riftMid = (r:Rift, y:number) => r.x + (y - 194) * r.lean;
export const riftAt = (rifts:Rift[], x:number, y:number) => rifts.find(r => Math.abs(x - riftMid(r, y)) < r.half) ?? null;
const LIP = 4; // feet stop this far from the edge
export function riftBank(r:Rift, f:Point, side = Math.sign(f.x - riftMid(r, f.y)) || 1) { f.x = riftMid(r, f.y) + side * (r.half + LIP); }
export function riftStep(rifts:Rift[], f:Point, oldX:number, oldY:number) {
  for (const r of rifts) if (Math.abs(f.x - riftMid(r, f.y)) < r.half + LIP) { riftBank(r, f, Math.sign(oldX - riftMid(r, oldY)) || 1); return true; }
  return false;
}
// A boar leaps it unasked. This is how high it is at each point.
export function boarLeap(rifts:Rift[], x:number, y:number) {
  const r = rifts.find(r => Math.abs(x - riftMid(r, y)) < r.half + 24); if (!r) return 0;
  return 24 * (1 - ((x - riftMid(r, y)) / (r.half + 24)) ** 2);
}

// Steps up from the left, a level stretch, then a sheer drop on the right.
// Heights are measured from the floor under each fighter, so every other rule works the same up there.
// Both ends run slantwise over the road, so that their faces can be seen.
export interface Terrace { from:number; to:number; rise:number; steps:number }
export const TREAD = 18;
export const stepsAt = (t:Terrace, y:number) => t.from + (y - 194);
export const edgeAt = (t:Terrace, y:number) => t.to - (y - 194) * .7;
export function floorAt(terraces:Terrace[], x:number, y:number) {
  const t = terraces.find(t => x >= stepsAt(t, y) && x <= edgeAt(t, y)); if (!t) return 0;
  return Math.round(t.rise * Math.min(1, (Math.floor((x - stepsAt(t, y)) / TREAD) + 1) / t.steps));
}
export const FALL = 8; // health lost by a body thrown over the edge

// A forge hammer that works by itself: it hangs, shudders, drops onto its bed, rests there and is hauled up again.
export interface HammerSpot extends Point { wait:number } // wait: seconds before the first shudder
export interface Hammer extends HammerSpot { t:number }
export const HAMMER = { hang: 2.6, creak: .8, fall: .16, rest: .8, rise: 1.1, rx: 46, ry: 16, dmg: 40, high: 104 };
const DROP = HAMMER.hang + HAMMER.creak, LAND = DROP + HAMMER.fall, LIFT = LAND + HAMMER.rest, ROUND = LIFT + HAMMER.rise;
export const hammers = (layout:HammerSpot[]):Hammer[] => layout.map(h => ({ ...h, t: HAMMER.hang - h.wait }));
export type HammerPhase = 'hang'|'creak'|'fall'|'rest'|'rise';
export const hammerPhase = (h:{t:number}):HammerPhase => h.t < HAMMER.hang ? 'hang' : h.t < DROP ? 'creak' : h.t < LAND ? 'fall' : h.t < LIFT ? 'rest' : 'rise';
// Returns the phase it has just entered, if any. It strikes on entering 'rest'.
export function tickHammer(h:Hammer, dt:number):HammerPhase|null {
  const was = hammerPhase(h);
  h.t += dt; if (h.t >= ROUND) h.t -= ROUND;
  const now = hammerPhase(h);
  return now === was ? null : now;
}
export function hammerHeight(h:{t:number}) {
  const phase = hammerPhase(h);
  if (phase === 'fall') return HAMMER.high * (1 - ((h.t - DROP) / HAMMER.fall) ** 2);
  return phase === 'rest' ? 0 : phase === 'rise' ? HAMMER.high * (h.t - LIFT) / HAMMER.rise : HAMMER.high;
}
export const underHammer = (h:Point, x:number, y:number) => ((x - h.x) / HAMMER.rx) ** 2 + ((y - h.y) / HAMMER.ry) ** 2 < 1;
// Nobody walks through the head while it is down. Moves the feet to the nearer side.
export function hammerStep(list:Hammer[], f:Point) {
  for (const h of list) if (hammerHeight(h) < 40 && hammerPhase(h) !== 'fall' && underHammer(h, f.x, f.y))
    f.x = h.x + (Math.sign(f.x - h.x) || 1) * HAMMER.rx * Math.sqrt(Math.max(0, 1 - ((f.y - h.y) / HAMMER.ry) ** 2));
}

// Hangs over the road from a rope that is tied to a winch by the wall. Strike the winch and it comes down.
export interface LampSpot extends Point { winch:number }
export interface Lamp extends LampSpot { t:number } // below 0 it hangs (-2 to -1: being hoisted), then seconds since the rope went
export const LAMP = { creak: .5, fall: .28, rx: 46, ry: 17, dmg: 30, hang: 128, winchY: 160 };
export const lamps = (layout:LampSpot[]):Lamp[] => layout.map(l => ({ ...l, t: -1 }));
// Returns true at the moment it lands.
export function tickLamp(l:Lamp, dt:number) {
  if (l.t < 0) { l.t = Math.min(-1, l.t + dt); return false; }
  const was = l.t, land = LAMP.creak + LAMP.fall;
  l.t = Math.min(land, l.t + dt);
  return was < land && l.t >= land;
}
export const lampDown = (l:Lamp) => l.t >= LAMP.creak + LAMP.fall;
export function lampHeight(l:Lamp) {
  if (l.t < 0) return LAMP.hang + (-1 - l.t) * 120;
  return LAMP.hang * (1 - Math.max(0, (l.t - LAMP.creak) / LAMP.fall) ** 2);
}
export const underLamp = (l:Lamp, x:number, y:number) => ((x - l.x) / LAMP.rx) ** 2 + ((y - l.y) / LAMP.ry) ** 2 < 1;
