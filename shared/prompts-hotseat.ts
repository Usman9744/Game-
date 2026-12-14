import { HOT_SEAT_CATEGORY, type PackId, type Prompt } from './types';

/**
 * Hot seat prompts: about the player in the seat. "{name}" becomes their name.
 * Prompts with a pack only come up when that pack is on.
 */
const DECK: Array<[string, PackId?]> = [
  // Food & drink
  ['{name}’s go-to takeaway'],
  ['{name}’s favourite snack'],
  ['What {name} orders at a coffee shop'],
  ['{name}’s favourite pizza topping'],
  ['The food {name} could eat every day'],
  ['The food {name} refuses to eat'],
  ['{name}’s favourite chocolate bar'],
  ['{name}’s favourite fizzy drink'],
  ['{name}’s favourite cereal'],
  // Habits
  ['The app {name} opens first in the morning'],
  ['The app {name} spends the most time on'],
  ['What {name} is always late for'],
  ['What {name} does on a lazy Sunday'],
  ['The thing {name} always loses'],
  ['{name}’s most-used emoji'],
  ['{name}’s favourite day of the week'],
  ['What {name} spends too much money on'],
  ['{name}’s go-to excuse for cancelling plans'],
  // Taste
  ['{name}’s dream holiday destination'],
  ['{name}’s go-to karaoke song'],
  ['{name}’s favourite film'],
  ['A TV show {name} could rewatch forever'],
  ['{name}’s favourite season'],
  ['{name}’s favourite colour'],
  ['{name}’s favourite animal'],
  ['{name}’s dream car'],
  ['{name}’s favourite sport to watch'],
  ['{name}’s favourite video game'],
  // Hypotheticals
  ['The superpower {name} would pick'],
  ['The first thing {name} would buy after winning the lottery'],
  ['{name}’s dream job'],
  ['The celebrity {name} would most like to meet'],
  ['The one thing {name} would take to a desert island'],
  ['The city {name} would move to tomorrow'],
  ['The pet {name} would get if they could have any pet'],
  // Pakistan
  ['{name}’s favourite cricketer', 'pakistan'],
  ['{name}’s go-to chai order', 'pakistan'],
  ['The shaadi dish {name} heads to first', 'pakistan'],
  ['{name}’s favourite Pakistani city', 'pakistan'],
  ['The street food {name} can’t resist', 'pakistan'],
  ['{name}’s favourite drama or show', 'pakistan'],
  // Football
  ['{name}’s favourite footballer', 'football'],
  ['The club {name} supports', 'football'],
  ['The position {name} plays at five-a-side', 'football'],
  ['The footballer {name} thinks is overrated', 'football'],
  ['{name}’s favourite football stadium', 'football'],
];

export const HOT_SEAT_PROMPTS: Prompt[] = DECK.map(([text, pack], i) => ({
  id: `hot-${i + 1}`,
  text,
  category: HOT_SEAT_CATEGORY,
  kind: 'one',
  style: 'think',
  ...(pack ? { pack } : {}),
}));

/** The prompt with the player's name filled in. */
export const fillName = (text: string, name: string) => text.replaceAll('{name}', name);
