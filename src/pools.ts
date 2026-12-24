// Deep water in the road. Nobody walks into a pool: only a body that comes down in one goes under.
import type { Point } from './grid.ts';
export interface Pool extends Point { rx:number; ry:number }

export function poolAt(pools:Pool[], x:number, y:number) {
  return pools.find(p => ((x-p.x)/p.rx)**2 + ((y-p.y)/p.ry)**2 < 1) ?? null;
}

// The side of the road with room to walk past.
const openSide = (p:Pool, top:number, bottom:number) => p.y-p.ry-top > bottom-p.y-p.ry ? -1 : 1;

// Stop at the bank, sliding along it when one axis is still free. `around` walks
// an enemy past the pool instead of leaving it pressed against the edge.
export function poolStep(pools:Pool[], f:Point, oldX:number, oldY:number, top:number, bottom:number, around=0) {
  // On the closed side the bank runs straight to the road's edge, so there is no corner to get wedged in.
  const wall = (x:number, y:number) => pools.find(p => {
    const dy = (y-p.y)*openSide(p, top, bottom);
    return ((x-p.x)/p.rx)**2 + (Math.max(0, dy)/p.ry)**2 < 1;
  });
  const p = wall(f.x, f.y);
  if (!p) return false;
  if (wall(oldX, oldY)) {
    // Shoved into the water's edge, or landed on the strip behind it.
    if (poolAt(pools, f.x, f.y)) climbOut(p, f, top, bottom);
    return true;
  }
  if (around && f.x !== oldX) {
    f.x = oldX; f.y = oldY + openSide(p, top, bottom)*around;
    if (wall(f.x, f.y)) f.x += Math.sign(oldX-p.x)*around;
  } else if (!wall(f.x, oldY)) f.y = oldY;
  else if (!wall(oldX, f.y)) f.x = oldX;
  else { f.x = oldX; f.y = oldY; }
  return true;
}

// The nearest dry ground on the open side.
export function climbOut(p:Pool, f:Point, top:number, bottom:number) {
  const side = openSide(p, top, bottom);
  const k = Math.sqrt(Math.max(0, 1-((f.x-p.x)/p.rx)**2));
  f.y = Math.max(top, Math.min(bottom, p.y + side*(p.ry*k+1)));
}
