import type { PackId, Prompt } from './types';

/**
 * Hot seat prompts: about the player in the seat. "{name}" becomes their name.
 * Prompts with a pack only come up when that pack is on.
 */
const DECK: Array<[string, PackId?]> = [
  ['{name}’s go-to takeaway'],
  ['{name}’s dream holiday destination'],
  ['The app {name} opens first in the morning'],
  ['{name}’s go-to karaoke song'],
  ['{name}’s favourite snack'],
];

export const HOT_SEAT_PROMPTS: Prompt[] = DECK.map(([text, pack], i) => ({
  id: `hot-${i + 1}`,
  text,
  category: 'Hot seat',
  kind: 'one',
  style: 'think',
  ...(pack ? { pack } : {}),
}));

/** The prompt with the player's name filled in. */
export const fillName = (text: string, name: string) => text.replaceAll('{name}', name);
