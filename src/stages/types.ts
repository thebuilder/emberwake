// Everything that differs between stages. main.ts runs whichever one is loaded.
import type { CargoSpot } from '../road-cargo.ts';
import type { Pool } from '../pools.ts';
import type { VentSpot } from '../vents.ts';
import type { HammerSpot, LampSpot, Rift, Terrace } from '../ground.ts';
import type { Look } from '../bg.ts';

export interface Wave {
  at:number;
  maxActive:number;
  flank?:boolean;
  boss?:boolean;
  herd?:boolean;      // loose boars bolt through this fight
  intro?:string;      // announced when the fight starts
  spawn:[kind:string,side:number,delay:number,solo?:boolean][];
}
export type Landmark = 'hut'|'cart'|'tree'|'ruin'|'gate'|'wall'|'furnace'|'anvil'|'crane'|'arms'|'statue'|'brazier'|'column'|'candles';
// Part of a stage with its own scenery. The view stays inside it, and the next one opens once its fights are won.
export interface Section {
  from:number; to:number;
  look:Look; ambience:string;
  lift?:boolean;      // a platform with open ends, going up. Exactly as wide as the widest view.
}
export interface Stage {
  id:string;          // stable: saves are keyed by it
  name:string;
  about:string;       // one line on the stage map
  length:number;
  par:number;         // seconds before the stage rank drops
  waves:Wave[];
  sections?:Section[];
  bossIntro:string;
  clearText:string;   // shown on the STAGE CLEAR screen
  overText:string;    // shown when the last life is gone
  look:Look;
  ambience:string;
  landmarks:[kind:Landmark,x:number,y:number,size:number][];
  cargo:CargoSpot[];  // at most 32: co-op sends one bit per object
  pools:Pool[];
  vents:VentSpot[];
  // Rare set pieces, see ground.ts. A stage has one kind at most.
  rifts?:Rift[];
  terraces?:Terrace[];
  hammers?:HammerSpot[];
  lamps?:LampSpot[];
}
