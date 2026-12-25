// Rough version: the layout and rules are real, the fighters are recoloured stand-ins.
import type { Stage } from './types.ts';

const length = 3050;
export const emberworks:Stage = {
  id: 'works',
  name: 'THE EMBERWORKS',
  about: 'Fire vents, shield bearers, and a smith in plate.',
  length,
  par: 170,
  waves: [
    // Two spears around one grate: lure them onto it.
    { at: 260, maxActive: 2, spawn: [['hollow', 1, 0], ['hollow', 1, 2.5]] },
    // A shield to open, with nothing else in the way.
    { at: 780, maxActive: 2, spawn: [['bulwark', 1, 0], ['gnasher', 1, 6]] },
    // The shield covers the archer. Pick the right one first.
    { at: 1300, maxActive: 3, spawn: [['bulwark', 1, 0], ['reedshot', 1, 1.5], ['gnasher', 1, 6], ['hollow', 1, 9]] },
    { at: 1820, maxActive: 3, flank: true, spawn: [['ironjaw', 1, 0], ['hollow', 1, 2], ['hollow', -1, 5]] },
    { at: 2310, maxActive: 4, flank: true, spawn: [['bulwark', 1, 0], ['reedshot', 1, 2.5], ['bulwark', -1, 5], ['gnasher', 1, 7], ['rider', 1, 10]] },
    { at: length - 330, maxActive: 4, flank: true, boss: true, spawn: [['grell', 1, 0]] },
  ],
  bossIntro: 'FORGEMASTER GRELL',
  clearText: 'The bellows fall silent. Stairs lead up into the castle.',
  overText: 'The forge takes everything that falls.',
  look: 'forge',
  ambience: 'amb_fire',
  landmarks: [
    ['furnace',90,152,1],['arms',330,156,1],['anvil',520,157,1],['crane',700,155,1],['furnace',960,152,1],
    ['arms',1190,156,1],['furnace',1430,152,1],['anvil',1640,157,1],['crane',1850,155,1],['furnace',2090,152,1],
    ['arms',2330,156,1],['crane',2520,155,1],['furnace',2770,152,1],['anvil',2960,157,1],
  ],
  cargo: [
    // Barrels to throw, and few enough jars and crates that each one holds something. The opening screen is bare.
    ['barrel',720,222], ['jar',1120,224,'shard'], ['barrel',1215,206],
    ['jar',2160,168,'shard'], ['barrel',2290,176],
    ['crate',2640,168,'meat'], ['barrel',2700,214], ['barrel',2985,170],
  ],
  pools: [],
  // Belts that run toward a grate. Fight on the far half of the road, or let one carry a foe into the fire.
  belts: [{ from: 1345, to: 1590, top: 190, bottom: 228, speed: -46 }, { from: 2300, to: 2495, top: 190, bottom: 228, speed: 46 }],
  vents: [
    {x:440,y:194,rx:34,ry:13,wait:1},
    {x:900,y:210,rx:34,ry:13,wait:2},
    {x:1305,y:209,rx:34,ry:14,wait:1.4},
    {x:1900,y:178,rx:38,ry:14,wait:1},
    {x:2535,y:209,rx:34,ry:14,wait:2},
    // Grell's two, on a steady alternating beat.
    {x:2770,y:204,rx:40,ry:15,wait:1.5}, {x:2930,y:186,rx:40,ry:15,wait:3.2},
  ],
};
