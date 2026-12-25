// Progress kept in this browser. Storage can be missing or blocked, for example in a private window or a
// sandboxed frame. The game then plays normally and forgets everything when it closes.
export const UPGRADES = ['vigor', 'might', 'focus'] as const;
export type Upgrade = typeof UPGRADES[number];
export type Levels = Record<Upgrade, number>;
export const MAX_LEVEL: Levels = { vigor: 3, might: 3, focus: 1 };
export interface StageRecord {
  best: number; hero: string; rank: string; // best score with its hero, and the best rank from any run
  checkpoint: number; // fight the player can continue from, 0 for none
  reached: number;    // furthest fight ever reached, which pays renown once
}
export interface Save {
  hero: string; // last one played
  renown: number; music: number; sound: number;
  tips: string[]; // moves the player has already learned
  heroes: Record<string, Levels>;
  stages: Record<string, StageRecord>;
}

const KEY = 'emberwake-save-1';
const count = (value: unknown, max: number, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : fallback;
const text = (value: unknown) => typeof value === 'string' ? value.slice(0, 20) : '';
const entries = (value: unknown) => Object.entries(value && typeof value === 'object' ? value : {}) as [string, any][];

export function readLevels(value: any): Levels {
  return { vigor: count(value?.vigor, MAX_LEVEL.vigor), might: count(value?.might, MAX_LEVEL.might), focus: count(value?.focus, MAX_LEVEL.focus) };
}
// Rebuild every field, so an old or damaged save can never break the game.
export function parseSave(raw: string | null): Save {
  let data: any = null;
  try { data = JSON.parse(raw ?? 'null'); } catch {}
  return {
    hero: text(data?.hero),
    renown: count(data?.renown, 9999), music: count(data?.music, 5, 5), sound: count(data?.sound, 5, 5),
    tips: Array.isArray(data?.tips) ? data.tips.map(text).slice(0, 40) : [],
    heroes: Object.fromEntries(entries(data?.heroes).map(([hero, levels]) => [hero, readLevels(levels)])),
    stages: Object.fromEntries(entries(data?.stages).map(([id, s]) => [id, {
      best: count(s?.best, 9999999), hero: text(s?.hero), rank: text(s?.rank).slice(0, 1),
      checkpoint: count(s?.checkpoint, 99), reached: count(s?.reached, 99),
    }])),
  };
}

let stored: string | null = null;
try { stored = localStorage.getItem(KEY); } catch {}
export const save = parseSave(stored);
export function writeSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }
export const levels = (hero: string): Levels => save.heroes[hero] ??= readLevels(null);
export const record = (stage: string): StageRecord => save.stages[stage] ??= { best: 0, hero: '', rank: '', checkpoint: 0, reached: 0 };
