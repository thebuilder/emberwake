import { ashenRoad } from './ashen-road.ts';
import { drownedFen } from './drowned-fen.ts';
import { emberworks } from './emberworks.ts';
import { cinderKeep } from './cinder-keep.ts';
import type { Stage } from './types.ts';
export type { Stage, Wave } from './types.ts';
export const STAGES:Stage[] = [ashenRoad, drownedFen, emberworks, cinderKeep];
