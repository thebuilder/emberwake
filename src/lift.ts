// The lift: a platform with open ends. Feet stop at the edge, falling bodies do not.
import type { Section } from './stages/types.ts';

export const DECK = 380; // narrower than the narrowest view, so both edges can always be seen
export interface Deck { left:number; right:number }

export function deckOf(section:Section|null):Deck|null {
  if (!section?.lift) return null;
  const middle = (section.from+section.to)/2;
  return {left:middle-DECK/2, right:middle+DECK/2};
}
export const offDeck = (deck:Deck|null, x:number) => !!deck && (x<deck.left || x>deck.right);
