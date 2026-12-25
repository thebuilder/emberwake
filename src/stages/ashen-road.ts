import type { Stage } from './types.ts';

const length = 2700;
export const ashenRoad:Stage = {
  id: 'ashen',
  name: 'THE ASHEN ROAD',
  about: "Mordrake's warband holds the road.",
  length,
  par: 200,
  waves: [
    { at: 200, maxActive: 1, spawn: [['gnasher', 1, 0], ['gnasher', 1, 1.5]] },
    { at: 650, maxActive: 2, spawn: [['gnasher', 1, 0], ['gnasher', 1, 2.8], ['gnasher', 1, 5]] },
    // Learn the spear's reach before taking on a mounted opponent alone.
    { at: 1070, maxActive: 2, spawn: [['hollow', 1, 0], ['gnasher', 1, 3], ['rider', 1, 4, true]] },
    { at: 1500, maxActive: 2, flank: true, spawn: [['ironjaw', 1, 0], ['gnasher', -1, 3], ['hollow', 1, 5], ['gnasher', 1, 8]] },
    { at: 1910, maxActive: 3, flank: true, spawn: [['hollow', 1, 0], ['hollow', 1, 1.2], ['gnasher', -1, 4], ['ironjaw', -1, 5], ['ironjaw', 1, 7], ['rider', 1, 8.5]] },
    { at: length - 330, maxActive: 4, flank: true, boss: true, spawn: [['warlord', 1, 0]] },
  ],
  bossIntro: 'MORDRAKE ARRIVES',
  clearText: "Mordrake's warband is broken. The road east lies open.",
  overText: 'The Ashen Road claims another blade.',
  look: 'sunset',
  ambience: 'amb_fire',
  landmarks: [
    ['hut',53,153,.94],['cart',344,158,.92],['tree',621,151,1],['ruin',824,155,1],['wall',1038,149,.72],
    ['cart',1193,156,1],['tree',1410,159,1.1],['ruin',1720,151,.88],['wall',1840,149,1],
    ['tree',2015,155,1],['cart',2197,159,.84],['wall',2364,150,1],['gate',2550,155,1],['wall',2740,150,1],
  ],
  cargo: [
    // Barrels to throw, and few enough jars and crates that each one holds something. The opening screen is bare.
    ['barrel',735,218], ['barrel',1174,174], ['jar',1364,222,'shard'],
    ['jar',1780,225,'shard'], ['barrel',2025,206],
    ['crate',2250,176,'meat'], ['barrel',2480,222],
  ],
  // The road has split open here. Foes leap it one by one, and a good blow sends them down it.
  rifts: [{ x: 1590, half: 23, lean: -.32 }],
  pools: [],
  vents: [],
};
