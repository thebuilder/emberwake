// Grates in the forge floor. Each one rests, glows and hisses, then bursts, over and over.
// A burst hurts and floors whoever stands on it, friend or foe.
import type { Point } from './grid.ts';
export interface VentSpot extends Point { rx:number; ry:number; wait:number } // wait: seconds before the first hiss
export interface Vent extends VentSpot { t:number; struck:Set<object> }
export const VENT = { rest: 3.2, hiss: 1.1, burst: 0.45, dmg: 14, height: 40 };
const CYCLE = VENT.rest + VENT.hiss + VENT.burst;

export const vents = (layout:VentSpot[]):Vent[] => layout.map(v => ({ ...v, t: VENT.rest - v.wait, struck: new Set() }));
export type VentPhase = 'rest'|'hiss'|'burst';
export const ventPhase = (v:{t:number}):VentPhase => v.t < VENT.rest ? 'rest' : v.t < VENT.rest + VENT.hiss ? 'hiss' : 'burst';
export const onVent = (v:VentSpot, x:number, y:number) => ((x-v.x)/v.rx)**2 + ((y-v.y)/v.ry)**2 < 1;

// Returns the phase it has just entered, if any.
export function tickVent(v:Vent, dt:number):VentPhase|null {
  const was = ventPhase(v);
  v.t += dt;
  if (v.t >= CYCLE) v.t -= CYCLE;
  const now = ventPhase(v);
  if (now === was) return null;
  if (now === 'burst') v.struck.clear();
  return now;
}
// A slam sets it off early, still with half the usual warning.
export function setOff(v:Vent) { if (ventPhase(v) === 'rest') v.t = VENT.rest + VENT.hiss * 0.5; }
