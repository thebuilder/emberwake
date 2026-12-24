// A Reedshot's arrow flies level down one lane, and stops at the first hero, crate or barrel it meets.
import type { Fighter } from './main.ts';
import type { Cargo } from './road-cargo.ts';

export const ARROW = { speed: 330, range: 360, depth: 9, height: 32 };
export interface Arrow { x:number; y:number; dir:number; left:number; dmg:number; team:number }

export function looseArrow(by:Fighter, dmg:number):Arrow {
  return { x: by.x + by.face*30, y: by.y, dir: by.face, left: ARROW.range, dmg, team: by.team };
}

// Returns what it struck. A jump clears it, and so does leaving the painted lane.
export function flyArrow(a:Arrow, dt:number, fighters:Fighter[], cargo:Cargo[]):Fighter|Cargo|null {
  const from = a.x, step = Math.min(a.left, ARROW.speed*dt);
  a.x += a.dir*step; a.left -= step;
  const crossed = (x:number, r:number) => (x-from)*a.dir >= -r && (x-a.x)*a.dir <= r;
  const box = cargo.find(p => p.state === 'solid' && Math.abs(p.y-a.y) <= 10 && crossed(p.x, p.radius));
  const foe = fighters.find(f => f.team !== a.team && f.hittable && Math.abs(f.y-a.y) <= ARROW.depth &&
    (f.mount || f.z < ARROW.height) && crossed(f.x, 8));
  return foe ?? box ?? null;
}
