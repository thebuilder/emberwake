import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containers, blockStep, barrelInReach, startLift, lift, fly, packCargo, readCargo,
} from '../src/road-cargo.ts';
import { STAGES } from '../src/stages/index.ts';

const road = () => containers(STAGES[0].cargo);

test('footprints stop inward steps, allow sliding and let pushed fighters escape', () => {
  const objects = road();
  for (const p of objects) {
    for (const dir of [-1, 1]) {
      const edge = p.x + dir * (p.radius + 9);
      const f = {x: edge - dir, y: p.y + 1};
      assert.equal(blockStep(objects, f, edge, p.y), p);
      assert.deepEqual(f, {x: edge, y: p.y + 1});
      f.x = p.x;
      f.y = p.y + dir * 9;
      assert.equal(blockStep(objects, f, f.x, p.y + dir * 10), p);
      assert.equal(f.y, p.y + dir * 10);
      f.x = p.x + dir * 2;
      f.y = p.y;
      blockStep(objects, f, p.x + dir, p.y);
      assert.equal(f.x, p.x + dir * 2);
    }
    p.state = 'broken';
    assert.equal(blockStep(objects, p, p.x, p.y), null);
  }
});

for (const dir of [-1,1]) {
  const objects = road(), p = objects[1];
  const f = {x: p.x - dir * 25, y: p.y, state: 'toss', t: .1, team: 0};
  test('interrupted lift restores barrel facing ' + dir, () => {
    const before = {...p};
    assert.equal(barrelInReach(objects, f, dir), p);
    assert.equal(barrelInReach(objects, f, -dir), undefined);
    assert.equal(barrelInReach(objects, {...f, y: f.y + 13}, dir), undefined);
    startLift(p, f, dir);
    assert.equal(lift(p), false);
    assert.equal(barrelInReach(objects, f, dir), undefined);
    f.state = 'hurt';
    lift(p);
    for (const key of ['state','x','y','z','turn']) assert.equal(p[key], before[key]);
  });
}

test('barrel arcs up, lands and leaves debris at the impact point in co-op', () => {
  const objects = road(), p = objects[1], guest = road();
  assert.ok(objects.length <= 32, 'one bit per object in the broken mask');
  objects.at(-1).state = 'broken';
  startLift(p, {x:p.x-25,y:p.y,state:'toss',t:.21,team:0}, 1);
  lift(p);
  const x = p.x, z = p.z;
  let hit = false, peak = z;
  for (let i = 0; i < 120 && !hit; i++) {
    hit = fly(p, 1/120, objects, []);
    peak = Math.max(peak, p.z);
    const packet = packCargo(objects);
    readCargo(guest, packet);
    assert.deepEqual(packCargo(guest), packet);
  }
  assert.ok(hit && peak > z && p.z === 0);
  assert.ok(p.x - x > 170 && p.x - x < 200);
  p.state = 'broken';
  p.turn = 0;
  readCargo(guest, packCargo(objects));
  assert.equal(guest[p.id].x, Math.round(p.x));
  assert.equal(guest[p.id].state, 'broken');
  assert.equal(guest.at(-1).state, 'broken');
  readCargo(guest, packCargo(road()));
  assert.deepEqual(guest, road());
});
