import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_EVERY, pitWave } from '../src/pit.ts';

test('pit waves grow, stay inside their limits and always hold someone', () => {
  let seed = 7; const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const size = n => Array.from({ length: 40 }, () => pitWave(n, roll).spawn.length).reduce((a, b) => a + b) / 40;
  for (let n = 1; n <= 60; n++) for (let k = 0; k < 20; k++) {
    const wave = pitWave(n, roll);
    assert.ok(wave.spawn.length > 0 && wave.maxActive >= 2 && wave.maxActive <= 6);
    assert.ok(wave.spawn.filter(([kind]) => kind === 'priest').length <= 1);
    assert.equal(wave.spawn.some(([kind]) => ['warlord', 'brack', 'grell'].includes(kind)), n % BOSS_EVERY === 0);
  }
  assert.ok(size(4) > size(1) && size(12) > size(6));
});
