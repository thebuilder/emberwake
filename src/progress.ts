// Stage ranks, and the hero upgrades bought with the renown they pay.
import { MAX_LEVEL } from './save.ts';
import type { Levels, Save, StageRecord, Upgrade } from './save.ts';

export interface Run {
  taken: number; // damage taken, in full health bars
  falls: number; // lives lost
  time: number;  // seconds of play
  full: boolean; // played from the first fight without a continue
}
export const newRun = (full = true): Run => ({ taken: 0, falls: 0, time: 0, full });

const GRADES: [rank: string, points: number, renown: number][] = [['S', 85, 6], ['A', 70, 5], ['B', 50, 4], ['C', 30, 3], ['D', -Infinity, 2]];
export const betterRank = (a: string, b: string) => {
  const order = GRADES.map(([rank]) => rank), place = (rank: string) => order.includes(rank) ? order.indexOf(rank) : order.length;
  return place(a) <= place(b) ? a : b;
};
// Damage weighs most, then lives, then time beyond par. Checkpoints and continues can earn a B at most.
export function rate(run: Run, par: number) {
  const points = 100 - run.taken * 15 - run.falls * 12 - Math.max(0, run.time / par - 1) * 40;
  const [rank, , renown] = GRADES.find(([grade, least]) => points >= least && (run.full || !'SA'.includes(grade)))!;
  return { rank, renown };
}

// Clearing fight n lets the player continue from the next one. New ground pays one renown.
export function reachFight(save: Save, record: StageRecord, fight: number) {
  record.checkpoint = Math.max(record.checkpoint, fight);
  if (fight > record.reached) { record.reached = fight; save.renown++; }
}
export function finishStage(save: Save, record: StageRecord, run: Run, par: number, score: number, hero: string) {
  const { rank, renown } = rate(run, par);
  const newBest = score > record.best;
  if (newBest) { record.best = score; record.hero = hero; }
  record.rank = betterRank(rank, record.rank);
  record.checkpoint = 0;
  save.renown += renown;
  return { rank, renown, newBest };
}

export const PERKS: Record<Upgrade, { label: string; gives: string; costs: number[] }> = {
  vigor: { label: 'VIGOR', gives: '+8% health', costs: [2, 3, 4] },
  might: { label: 'MIGHT', gives: '+6% damage', costs: [2, 3, 4] },
  focus: { label: 'FOCUS', gives: 'Start with +1 shard', costs: [4] },
};
export const price = (levels: Levels, perk: Upgrade): number | null => levels[perk] < MAX_LEVEL[perk] ? PERKS[perk].costs[levels[perk]] : null;
export function buy(save: Save, levels: Levels, perk: Upgrade) {
  const cost = price(levels, perk);
  if (cost === null || cost > save.renown) return false;
  save.renown -= cost; levels[perk]++;
  return true;
}
export function upgraded<T extends { hp: number; startShards?: number }>(def: T, levels: Levels): T & { power: number } {
  return { ...def, hp: Math.round(def.hp * (1 + 0.08 * levels.vigor)), startShards: (def.startShards || 1) + levels.focus, power: 1 + 0.06 * levels.might };
}
