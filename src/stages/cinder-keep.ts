// Rough version: the layout and rules are real, the fighters are recoloured stand-ins.
import type { Stage } from './types.ts';

const length = 3760, lift = 1560, hall = lift + 780;
export const cinderKeep:Stage = {
  id: 'keep',
  name: 'CINDER KEEP',
  about: 'The courtyard, the tower lift, and the throne hall.',
  length,
  par: 240,
  sections: [
    { from: 0, to: lift, look: 'keep', ambience: 'amb_wind' },
    { from: lift, to: hall, look: 'keep', ambience: 'amb_wind', lift: true },
    { from: hall, to: length, look: 'hall', ambience: 'amb_fire' },
  ],
  waves: [
    // The palace guard: leave his lane, then punish him. The Shade teaches you to turn around.
    { at: 400, maxActive: 2, spawn: [['cinderguard', 1, 0], ['shade', 1, 4]] },
    // A priest wards the others, and the fallen get up again, once, for as long as he lives.
    { at: 1060, maxActive: 4, spawn: [['priest', 1, 0], ['hollow', 1, .3], ['hollow', 1, 1.2], ['shade', 1, 9]] },
    // On the lift: easy throws first.
    { at: lift, maxActive: 3, spawn: [['shade', 1, 1.8], ['shade', -1, 3.5], ['shade', 1, 7], ['shade', -1, 10]] },
    { at: lift, maxActive: 3, flank: true, spawn: [['cinderguard', 1, 1.6], ['priest', -1, 4], ['cinderguard', 1, 9]] },
    { at: hall + 420, maxActive: 2, flank: true, intro: 'MORDRAKE BARS THE DOOR', spawn: [['oathbound', 1, .4]] },
    { at: length - 330, maxActive: 4, flank: true, boss: true, spawn: [['cindral', 1, 0]] },
  ],
  bossIntro: 'QUEEN CINDRAL',
  clearText: 'The ember crown goes dark. Morning comes to the Ashen Road.',
  overText: 'The throne burns on.',
  look: 'keep',
  ambience: 'amb_wind',
  landmarks: [
    ['wall',110,155,1],['brazier',250,157,1],['statue',380,156,1],['column',560,155,1],['brazier',700,157,1],
    ['gate',830,155,1],['statue',1040,156,1],['brazier',1230,157,1],['column',1330,155,1],['statue',1480,156,1],
    ['column',hall+90,155,1],['candles',hall+210,157,1],['statue',hall+330,156,1],['column',hall+410,155,1],
    ['brazier',hall+610,157,1],['statue',hall+740,156,1],['column',hall+890,155,1],['candles',hall+1010,157,1],
    ['column',hall+1130,155,1],['brazier',hall+1240,157,1],['statue',hall+1360,156,1],
  ],
  cargo: [
    // Barrels to throw, and few enough jars and crates that each one holds something. The opening screen is bare.
    ['jar',760,224,'shard'], ['barrel',850,172], ['crate',1240,222,'meat'],
    ['barrel',lift+390,164],
    // Mordrake leaves a meal behind, so the hall holds none.
    ['barrel',hall+600,222], ['jar',hall+880,224,'shard'], ['barrel',hall+1180,222],
  ],
  // Steps up to a broken terrace, then a drop. Hold the edge, or be thrown off it.
  terraces: [{ from: 900, to: 1180, rise: 26, steps: 4 }],
  // Mordrake fights beneath it.
  lamps: [{ x: hall + 560, y: 196, winch: hall + 476 }],
  pools: [],
  vents: [],
};
