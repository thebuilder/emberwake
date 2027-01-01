// Rough version: the layout and rules are real, the fighters are recoloured stand-ins.
import type { Stage } from './types.ts';

const length = 3050;
export const emberworks:Stage = {
  id: 'works',
  name: 'THE EMBERWORKS',
  about: 'Fire vents, living coals, and a smith in plate.',
  length,
  par: 170,
  waves: [
    // One Slagling to learn the ring from, then another to throw at someone.
    { at: 260, maxActive: 2, spawn: [['slagling', 1, 0], ['stoker', 1, 3], ['slagling', 1, 5]] },
    // A shield to open, and later a burst that opens it for you.
    { at: 780, maxActive: 2, spawn: [['bulwark', 1, 0], ['slagling', 1, 6]] },
    // The shield covers the thrower. Pick the right one first.
    { at: 1300, maxActive: 3, spawn: [['bulwark', 1, 0], ['stoker', 1, 1.5], ['slagling', 1, 6], ['slagling', 1, 9]] },
    { at: 1820, maxActive: 3, flank: true, spawn: [['stoker', 1, 0], ['slagling', 1, 2], ['stoker', -1, 4], ['slagling', -1, 7]] },
    { at: 2310, maxActive: 4, flank: true, spawn: [['bulwark', 1, 0], ['stoker', 1, 2.5], ['bulwark', -1, 5], ['slagling', 1, 7], ['slagling', -1, 10]] },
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
  // Great hammers that never stop. Fight around the beat, or leave a shield bearer under one.
  hammers: [{ x: 1480, y: 196, wait: 2 }, { x: 2470, y: 196, wait: 1 }],
  vents: [
    {x:440,y:194,rx:34,ry:13,wait:1},
    {x:900,y:210,rx:34,ry:13,wait:2},
    {x:1900,y:178,rx:38,ry:14,wait:1},
    // Grell's two, on a steady alternating beat.
    {x:2770,y:204,rx:40,ry:15,wait:1.5}, {x:2930,y:186,rx:40,ry:15,wait:3.2},
  ],
};
