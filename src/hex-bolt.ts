import type { Fighter } from './main.ts';

export type BoltMode = 'combo' | 'early' | 'charged';
// Sweep from the caster on the first step, so an attacker inside the staff
// reach cannot slip through. Each cast owns its hits even during a new swing.
export function hexBolt(by:Fighter, mode:BoltMode, gem = { x: 25, h: 38 }) {
  const full = mode === 'charged', weak = mode === 'early';
  return {
    by, x: by.x + by.face * gem.x, y: by.y, h: gem.h,
    start: by.x as number|null, vx: by.face * (full ? 320 : 280),
    life: full ? .8 : weak ? .38 : .55, left: full ? 3 : 1,
    big: full, dmg: full ? 24 : weak ? 9 : 16, seen: new Set<Fighter>(),
  };
}

export function advanceBolt(b:ReturnType<typeof hexBolt>, dt:number, fighters:Fighter[]) {
  const from = b.start ?? b.x, dir = Math.sign(b.vx);
  b.start = null;
  b.x += b.vx * Math.min(dt, b.life);
  b.life -= dt;
  const targets = fighters.filter(t => t.team !== b.by.team && t.hittable &&
    !b.seen.has(t) && Math.abs(t.y - b.y) <= 16 && t.z <= b.h &&
    (t.x - from) * dir >= 0 && (t.x - b.x) * dir <= 12)
    .sort((a, c) => (a.x - c.x) * dir);
  for (const t of targets) {
    t.takeHit({ team:b.by.team, face:dir, x:from, y:b.y }, {
      dmg:b.dmg, down:b.big || b.dmg >= 16, push:60, pierce:b.big
    }, t.x, t.y - b.h);
    t.slowT = Math.max(t.slowT || 0, b.big ? 2 : 1);
    b.seen.add(t);
    if (!--b.left) break;
  }
  return from;
}
