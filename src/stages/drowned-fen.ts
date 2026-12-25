// Rough version: the layout and rules are real, the art is the Ashen Road's in moonlight.
import type { Stage } from './types.ts';

const length = 3000;
export const drownedFen:Stage = {
  id: 'fen',
  name: 'THE DROWNED FEN',
  about: 'Deep pools, archers, and a hunter on a boar.',
  length,
  par: 150,
  waves: [
    // Two goblins beside the first pool: throw one in.
    { at: 250, maxActive: 2, spawn: [['gnasher', 1, 0], ['gnasher', 1, 2]] },
    // An archer alone, then a goblin to dodge around.
    { at: 760, maxActive: 2, spawn: [['reedshot', 1, 0], ['gnasher', 1, 5]] },
    { at: 1290, maxActive: 3, spawn: [['hollow', 1, 0], ['hollow', 1, 1.5], ['reedshot', 1, 3]] },
    // Take the boar and ride the archer down.
    { at: 1800, maxActive: 3, spawn: [['rider', 1, 0], ['reedshot', 1, 3], ['gnasher', 1, 6]] },
    { at: 2270, maxActive: 3, flank: true, spawn: [['ironjaw', 1, 0], ['reedshot', -1, 2.5], ['reedshot', 1, 5], ['gnasher', 1, 7], ['gnasher', -1, 9]] },
    { at: length - 330, maxActive: 4, flank: true, boss: true, spawn: [['brack', 1, 0]] },
  ],
  bossIntro: 'HUNTMASTER BRACK',
  clearText: 'The hunt is over. Smoke rises from a tunnel beneath the castle.',
  overText: 'The black water closes over another name.',
  look: 'moonlit',
  ambience: 'amb_wind',
  landmarks: [
    ['wall',40,150,1],['tree',300,152,1],['tree',545,157,.86],['cart',700,158,.9],['ruin',960,152,.9],
    ['tree',1180,156,1.1],['tree',1370,151,.8],['ruin',1590,154,1],['tree',1840,158,1],['cart',2050,158,.84],
    ['tree',2240,152,1.12],['hut',2470,152,.86],['tree',2700,156,1],['tree',2900,152,.9],
  ],
  wheels: [640,1480,2130],
  flags: [310,1110,1920,2560],
  cargo: [
    ['jar',150,166,'shard'], ['barrel',300,214], ['crate',540,172,'meat'],
    ['barrel',690,190], ['crate',812,170], ['jar',1050,164,'shard'],
    ['crate',1140,220,'meat'], ['barrel',1270,196], ['crate',1480,196], ['jar',1650,166,'shard'],
    ['barrel',1830,182], ['crate',1890,226,'meat'], ['jar',2110,224,'shard'], ['barrel',2230,206],
    ['crate',2310,186], ['crate',2500,170,'meat'], ['jar',2540,226,'shard'],
    ['barrel',2640,212], ['barrel',2760,172], ['jar',2950,168,'shard'],
  ],
  // Each pool touches one side of the road, so there is always a way around the other.
  pools: [
    {x:410,y:170,rx:48,ry:17}, {x:920,y:218,rx:54,ry:17},
    {x:1390,y:170,rx:46,ry:17}, {x:1570,y:220,rx:44,ry:15},
    {x:1730,y:220,rx:40,ry:15}, {x:1990,y:170,rx:52,ry:18},
    {x:2180,y:169,rx:40,ry:15}, {x:2400,y:219,rx:52,ry:17},
    {x:2590,y:169,rx:42,ry:15}, {x:2860,y:221,rx:46,ry:15},
  ],
  vents: [],
};
