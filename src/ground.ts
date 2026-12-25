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

// Half a road wide, always moving. Carries everything that stands or lies on it.
export interface Belt { from:number; to:number; top:number; bottom:number; speed:number }
export const beltAt = (belts:Belt[], x:number, y:number) => belts.find(b => x > b.from && x < b.to && y > b.top && y < b.bottom) ?? null;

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
