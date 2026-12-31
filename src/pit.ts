// The endless mode: one arena, and waves that keep growing until the last life is gone.
import type { Stage, Wave } from './stages/index.ts';

// What each foe costs against a wave's budget, and the wave it first appears in.
const FOES: [kind:string,cost:number,from:number][] = [
  ['gnasher', 1, 1], ['hollow', 1.5, 1], ['mirejack', 1.5, 2], ['reedshot', 2, 3], ['slagling', 1.5, 3], ['ironjaw', 3, 4], ['drowned', 2.5, 4],
  ['rider', 2.5, 5], ['stoker', 2.5, 5], ['bulwark', 3, 6], ['shade', 2.5, 6], ['cinderguard', 3, 7], ['priest', 3, 8],
];
const CHAMPIONS = ['warlord', 'brack', 'grell'];
export const BOSS_EVERY = 5;

// n counts from 1. roll returns 0 to 1, like Math.random.
export function pitWave(n:number, roll:() => number = Math.random): Wave {
  const spawn: Wave['spawn'] = [], gap = Math.max(0.5, 1.8 - n * 0.08);
  const champion = n % BOSS_EVERY === 0 ? CHAMPIONS[(n / BOSS_EVERY - 1) % CHAMPIONS.length] : null;
  if (champion) spawn.push([champion, 1, 0]);
  // From the second round of champions on they bring company.
  let left = champion ? Math.max(0, (n - 5) * 0.7) : 1 + n * 1.3, priests = 0;
  for (let t = champion ? 6 : 0; left >= 1; t += gap) {
    const pool = FOES.filter(([kind, cost, from]) => from <= n && cost <= left && !(kind === 'priest' && priests));
    const [kind, cost] = pool[Math.floor(roll() * pool.length)];
    if (kind === 'priest') priests++;
    spawn.push([kind, n > 2 && roll() < 0.45 ? -1 : 1, t]); left -= cost;
  }
  return { at: 0, maxActive: Math.min(6, 2 + Math.floor(n / 3)), flank: n > 2, intro: champion ? `WAVE ${n}: CHAMPION` : `WAVE ${n}`, spawn };
}

// Foes also grow stronger the longer a run lasts: more health, and harder blows.
export const pitStrength = (n:number) => ({ hp: 1 + 0.05 * Math.max(0, n - 4), power: 1 + 0.07 * Math.max(0, n - 4) });

export const emberPit: Stage = {
  id: 'pit', name: 'THE EMBER PIT', about: 'Waves without end. Every fifth brings a champion.', length: 860, par: 600, // never cleared, so the par is unused
  waves: [],
  bossIntro: '', clearText: '', overText: 'The pit keeps what it takes.',
  look: 'hall', ambience: 'amb_fire',
  landmarks: [['column',70,155,1],['brazier',180,157,1],['statue',330,156,1],['arms',430,157,1],['statue',560,156,1],['brazier',710,157,1],['column',790,155,1]],
  cargo: [['barrel',650,222],['barrel',780,176]],
  pools: [],
  vents: [],
  // Hoisted again after every wave.
  lamps: [{ x: 300, y: 194, winch: 220 }, { x: 560, y: 200, winch: 640 }],
};
