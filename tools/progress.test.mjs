import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSave, readLevels } from '../src/save.ts';
import { betterRank, buy, finishStage, newRun, price, rate, reachFight, upgraded } from '../src/progress.ts';

test('damaged and hostile saves fall back to safe values', () => {
  for (const raw of [null, '', '{', '[]', '7', '{"renown":-4,"music":"loud","heroes":3,"stages":null}']) {
    const save = parseSave(raw);
    assert.equal(save.renown, 0); assert.equal(save.music, 5); assert.deepEqual(save.heroes, {});
  }
  const save = parseSave('{"sound":0,"heroes":{"vael":{"might":99}},"stages":{"ashen":{"best":1e99,"checkpoint":4}}}');
  assert.equal(save.sound, 0);
  assert.deepEqual(save.heroes.vael, { vigor: 0, might: 3, focus: 0 });
  assert.equal(save.stages.ashen.checkpoint, 4); assert.equal(save.stages.ashen.best, 9999999);
});
test('ranks reward clean runs and cap runs that skipped a fight or continued', () => {
  assert.equal(rate({ taken: .5, falls: 0, time: 150, full: true }, 200).rank, 'S');
  assert.equal(rate({ taken: .5, falls: 0, time: 150, full: false }, 200).rank, 'B');
  assert.equal(rate({ taken: 2.3, falls: 1, time: 180, full: true }, 200).rank, 'B');
  assert.equal(rate({ taken: 9, falls: 5, time: 900, full: true }, 200).rank, 'D');
  assert.equal(betterRank('B', ''), 'B'); assert.equal(betterRank('C', 'A'), 'A');
});
test('checkpoints keep the furthest fight, pay once and reset after a clear', () => {
  const save = parseSave(null), record = { best: 500, hero: 'vael', rank: '', checkpoint: 0, reached: 0 };
  reachFight(save, record, 1); reachFight(save, record, 2); reachFight(save, record, 1);
  assert.equal(record.checkpoint, 2); assert.equal(save.renown, 2);
  const result = finishStage(save, record, newRun(), 200, 400, 'sirra');
  assert.equal(result.newBest, false); assert.equal(record.hero, 'vael');
  assert.equal(record.checkpoint, 0); assert.equal(save.renown, 2 + result.renown);
  reachFight(save, record, 1);
  assert.equal(save.renown, 2 + result.renown);
});
test('upgrades cost renown, stop at the top level and leave the base hero alone', () => {
  const save = parseSave('{"renown":9}'), levels = readLevels(null), def = { hp: 100 };
  assert.equal(buy(save, levels, 'might'), true); assert.equal(buy(save, levels, 'might'), true); assert.equal(buy(save, levels, 'might'), true);
  assert.equal(save.renown, 0); assert.equal(price(levels, 'might'), null);
  assert.equal(buy(save, levels, 'vigor'), false);
  assert.deepEqual(upgraded(def, { vigor: 3, might: 0, focus: 1 }), { hp: 124, startShards: 2, power: 1 });
  assert.equal(def.hp, 100);
});
