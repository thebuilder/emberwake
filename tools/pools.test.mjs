import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages/index.ts';
import { poolAt, poolStep, climbOut } from '../src/pools.ts';
import { vents, tickVent, ventPhase, setOff, onVent, VENT } from '../src/vents.ts';
import { flyArrow, ARROW } from '../src/arrow.ts';
const TOP = 156, BOT = 232;

test('stages are well formed', () => {
  assert.equal(new Set(STAGES.map(s => s.id)).size, STAGES.length);
  for (const s of STAGES) {
    assert.ok(s.cargo.length <= 32, 'one bit per object in the co-op mask');
    assert.ok(s.waves.at(-1).boss && s.waves.every((w, i) => !i || w.at >= s.waves[i-1].at));
    for (const [i, part] of (s.sections ?? []).entries()) {
      assert.equal(part.from, i ? s.sections[i-1].to : 0);
      assert.equal(part.to - part.from >= 780, true, 'the widest view fits');
      if (part.lift) assert.equal(part.to - part.from, 780);
      const fights = s.waves.filter(w => w.at >= part.from && w.at < part.to);
      assert.ok(fights.length && fights.every((w, j) => part.lift || !j || w.at > fights[j-1].at));
    }
    assert.equal(s.sections?.at(-1).to ?? s.length, s.length);
    for (const [kind, x, y] of s.cargo) {
      assert.ok(y >= TOP && y <= BOT && x < s.length, s.id + ' ' + kind);
      for (const dx of [-16, 0, 16]) assert.equal(poolAt(s.pools, x + dx, y), null, `${s.id} ${kind} at ${x} is in the water`);
    }
  }
});

test('every pool can be walked past in both directions from any lane, holding one direction', () => {
  for (const { pools } of STAGES) for (const p of pools) for (const dir of [-1, 1]) for (let lane = TOP; lane <= BOT; lane += 4) {
    const f = { x: p.x - dir * (p.rx + 30), y: lane };
    const end = p.x + dir * (p.rx + 10);
    let steps = 0;
    while ((f.x - end) * dir < 0 && steps++ < 1200) {
      const { x, y } = f;
      f.x += dir;
      poolStep(pools, f, x, y, TOP, BOT, .6);
      f.y = Math.max(TOP, Math.min(BOT, f.y));
      assert.equal(poolAt(pools, f.x, f.y), null, 'walked into the water');
    }
    assert.ok(steps < 1200, `stuck at ${Math.round(f.x)},${Math.round(f.y)} from lane ${lane}`);
  }
});

test('climbing out always reaches dry road', () => {
  for (const { pools } of STAGES) for (const p of pools) for (let x = p.x - p.rx + 1; x < p.x + p.rx; x += 5) {
    const f = { x, y: p.y };
    climbOut(p, f, TOP, BOT);
    assert.ok(!poolAt(pools, f.x, f.y) && f.y >= TOP && f.y <= BOT);
  }
});

test('arrows hit their lane, miss the next one and stop at a crate', () => {
  const hero = (y, z = 0) => ({ team: 0, hittable: true, x: 200, y, z, mount: null });
  const shoot = (targets, cargo = []) => {
    const a = { x: 40, y: 190, dir: 1, left: ARROW.range, dmg: 9, team: 1 };
    for (let i = 0; i < 200 && a.left > 0; i++) { const hit = flyArrow(a, 1/120, targets, cargo); if (hit) return hit; }
    return null;
  };
  const level = hero(198), box = { state: 'solid', x: 120, y: 190, radius: 16 };
  assert.equal(shoot([level]), level);
  assert.equal(shoot([hero(200)]), null);
  assert.equal(shoot([hero(190, 40)]), null, 'a jump clears it');
  assert.equal(shoot([level], [box]), box);
});

test('vents warn before every burst, and a slam only shortens the wait', () => {
  const [v] = vents([{ x: 0, y: 0, rx: 30, ry: 12, wait: 1 }]);
  const seen = [];
  for (let t = 0; t < 10; t += 1/120) { const phase = tickVent(v, 1/120); if (phase) seen.push([phase, t]); }
  assert.deepEqual(seen.map(s => s[0]).slice(0, 5), ['hiss', 'burst', 'rest', 'hiss', 'burst']);
  assert.ok(Math.abs(seen[0][1] - 1) < .02 && seen[1][1] - seen[0][1] > VENT.hiss - .02);
  v.t = .5; setOff(v); assert.equal(ventPhase(v), 'hiss');
  let left = 0; while (tickVent(v, 1/120) !== 'burst') left += 1/120;
  assert.ok(left > .5, 'still time to step off');
  setOff(v); assert.equal(ventPhase(v), 'burst', 'no effect on a burst');
  assert.ok(onVent(v, 29, 0) && !onVent(v, 29, 8));
});

test('no cargo sits on a grate, and every grate can be walked around', () => {
  for (const s of STAGES) for (const v of s.vents) {
    for (const [kind, x, y] of s.cargo) assert.ok(!onVent({ ...v, rx: v.rx + 12, ry: v.ry + 4 }, x, y), `${s.id} ${kind} at ${x} is on a grate`);
    assert.ok(v.y - v.ry - TOP > 10 || BOT - v.y - v.ry > 10);
  }
});
