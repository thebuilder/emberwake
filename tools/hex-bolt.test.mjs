import test from 'node:test';
import assert from 'node:assert/strict';
import { hexBolt, advanceBolt } from '../src/hex-bolt.js';
const enemy = x => ({x, y:0, z:0, team:1, hittable:true, hits:0, takeHit(){this.hits++}});
for (const face of [-1,1]) {
  test('combo bolt hits nearest enemy inside staff reach, facing ' + face, () => {
    const b = hexBolt({face,x:0,y:0,team:0},'combo');
    const targets = [32,10,-10].map(x => enemy(face*x));
    advanceBolt(b,.02,targets);
    assert.deepEqual(targets.map(t=>t.hits),[0,1,0]);
  });
}
test('charged bolt hits up to three in lane, early release has shorter reach', () => {
  const f = {face:1,x:0,y:0,team:0};
  const targets = [20,85,180,190].map(enemy);
  targets.push({...enemy(10),team:0},{...enemy(15),y:18});
  const b = hexBolt(f,'charged');
  while(b.life>0 && b.left) advanceBolt(b,1/120,targets);
  assert.deepEqual(targets.map(t=>t.hits),[1,1,1,0,0,0]);
  const early = hexBolt(f,'early');
  advanceBolt(early,1,targets.slice(2));
  assert.equal(early.left,1);
});
