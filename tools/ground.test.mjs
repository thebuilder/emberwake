import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages/index.ts';
import { emberPit } from '../src/pit.ts';
import { riftAt, riftStep, riftMid, floorAt, edgeAt, stepsAt, hammers, tickHammer, hammerHeight, hammerPhase, hammerStep, underHammer, HAMMER, lamps, tickLamp, lampDown, lampHeight, LAMP } from '../src/ground.ts';
import { poolAt } from '../src/pools.ts';
import { onVent } from '../src/vents.ts';
const TOP = 156, BOT = 232, all = [...STAGES, emberPit];

test('set pieces are rare, and stay clear of props and of each other', () => {
  for (const s of all) {
    const kinds = ['rifts', 'terraces', 'hammers'].filter(k => s[k]?.length);
    assert.ok(kinds.length <= 1, s.id + ' has one kind of floor');
    for (const [kind, x, y] of s.cargo) {
      for (const dx of [-14, 0, 14]) {
        assert.equal(riftAt(s.rifts ?? [], x + dx, y), null, `${s.id} ${kind} at ${x} is over the crevice`);
        assert.ok(!(s.hammers ?? []).some(h => underHammer(h, x + dx, y)), `${s.id} ${kind} at ${x} stands under a hammer`);
      }
      for (const t of s.terraces ?? []) assert.ok(Math.abs(x - edgeAt(t, y)) > 24 && (x < stepsAt(t, y) - 8 || x > stepsAt(t, y) + 80), `${s.id} ${kind} at ${x} is on an edge`);
      for (const l of s.lamps ?? []) assert.ok(Math.abs(x - l.winch) > 40 || y > 185, `${s.id} ${kind} at ${x} hides the winch`);
    }
    for (const r of s.rifts ?? []) for (let y = TOP; y <= BOT; y += 4) assert.equal(poolAt(s.pools, riftMid(r, y), y), null);
    for (const h of s.hammers ?? []) assert.ok(h.y - HAMMER.ry > TOP + 20, 'room to pass behind a hammer');
  }
});
test('nobody walks into a crevice, from either side or along it', () => {
  for (const { rifts = [] } of all) for (const r of rifts) for (const dir of [-1, 1]) for (const dy of [-.7, 0, .7]) for (let lane = TOP; lane <= BOT; lane += 6) {
    const f = { x: riftMid(r, lane) - dir * 70, y: lane };
    for (let i = 0; i < 300; i++) {
      const { x, y } = f;
      f.x += dir; f.y = Math.max(TOP, Math.min(BOT, f.y + dy));
      riftStep(rifts, f, x, y);
      assert.equal(riftAt(rifts, f.x, f.y), null);
    }
    assert.ok((f.x - riftMid(r, f.y)) * dir < 0, 'did not slip across');
  }
});
test('a terrace rises in even steps and drops at once', () => {
  for (const { terraces = [] } of all) for (const t of terraces) for (let y = TOP; y <= BOT; y += 8) {
    let was = 0;
    for (let x = t.from - 60; x < edgeAt(t, y); x++) { const h = floorAt(terraces, x, y); assert.ok(h >= was && h - was <= 8); was = h; }
    assert.equal(was, t.rise); assert.equal(floorAt(terraces, edgeAt(t, y) + 1, y), 0);
  }
});
test('a chandelier warns, lands once and hangs again', () => {
  const [l] = lamps([{ x: 0, y: 190, winch: 60 }]);
  let landed = 0;
  for (let i = 0; i < 600; i++) landed += tickLamp(l, 1 / 120);
  assert.equal(landed, 0); assert.equal(lampHeight(l), LAMP.hang);
  l.t = 0; let sec = 0;
  while (!lampDown(l)) { landed += tickLamp(l, 1 / 120); sec += 1 / 120; }
  for (let i = 0; i < 100; i++) landed += tickLamp(l, 1 / 120);
  assert.equal(landed, 1); assert.ok(sec > .7 && lampHeight(l) === 0);
  l.t = -2; for (let i = 0; i < 130; i++) tickLamp(l, 1 / 120);
  assert.equal(l.t, -1);
});
test('a forge hammer strikes once a round, after a warning, and is solid while down', () => {
  const [h] = hammers([{ x: 0, y: 196, wait: 1 }]);
  const seen = []; let sec = 0, warned = 0;
  while (seen.filter(p => p === 'rest').length < 2) { const p = tickHammer(h, 1 / 120); sec += 1 / 120; if (p) seen.push(p); if (p === 'creak') warned = sec; if (p === 'rest') assert.ok(sec - warned > .9); }
  assert.deepEqual(seen, ['creak', 'fall', 'rest', 'rise', 'hang', 'creak', 'fall', 'rest']);
  assert.equal(hammerHeight(h), 0); assert.equal(hammerPhase(h), 'rest');
  for (const x of [-20, 0, 30]) { const f = { x, y: 200 }; hammerStep([h], f); assert.ok(!underHammer(h, f.x * 1.001, f.y)); }
});
