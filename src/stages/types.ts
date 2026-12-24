// Everything that differs between stages. main.ts runs whichever one is loaded.
import type { CargoSpot } from '../road-cargo.ts';
import type { Pool } from '../pools.ts';

export interface Wave {
  at:number;
  maxActive:number;
  flank?:boolean;
  boss?:boolean;
  spawn:[kind:string,side:number,delay:number,solo?:boolean][];
}
export type Landmark = 'hut'|'cart'|'tree'|'ruin'|'gate'|'wall';
export interface Stage {
  id:string;          // stable: saves are keyed by it
  name:string;
  length:number;
  par:number;         // seconds before the stage rank drops
  waves:Wave[];
  bossIntro:string;
  clearText:string;   // shown on the STAGE CLEAR screen
  overText:string;    // shown when the last life is gone
  look:'sunset'|'moonlit';
  ambience:string;
  landmarks:[kind:Landmark,x:number,y:number,size:number][];
  wheels:number[];    // foreground dressing
  flags:number[];
  cargo:CargoSpot[];  // at most 32: co-op sends one bit per object
  pools:Pool[];
}
