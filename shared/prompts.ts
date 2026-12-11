import type { PackId, Prompt, PromptKind, PromptStyle } from './types';

/**
 * Built-in prompt deck.
 * - "list" prompts work with any answer count (the screen shows "Name 3", "Name 5", "Name 1"...).
 * - "one" prompts only make sense with a single answer; they always play as a Single Shot.
 */
type DeckEntry = {
  /** Several answers. Quick-fire unless listed in THINK_ALIKE below. */
  list?: string[];
  /** Several answers, think-alike. */
  think?: string[];
  /** Single answer, always think-alike (played as Single Shot). */
  one?: string[];
};

const deck: Record<string, DeckEntry> = {
  'Food & Drinks': {
    list: [
      'Pizza toppings',
      'Things you put on toast',
      'Breakfast cereals',
      'Fruits that are yellow',
      'Ice cream flavours',
      'Things you find in a fridge',
      'Foods you eat with your hands',
      'Fast food chains',
      'Hot drinks',
      'Things people put in a sandwich',
      'Snacks for a movie night',
      'Spicy foods',
      'Vegetables kids hate',
      'Things you can make with eggs',
      'Cocktails',
      'Desserts',
      'Things you dip in ketchup',
      'Foods that are green',
    ],
    one: [
      'The best pizza topping',
      'The most overrated food',
      'The perfect hangover food',
      'A drink you order at a fancy bar',
    ],
  },
  'Movies & Pop Culture': {
    list: [
      'Superheroes',
      'Disney movies',
      'Famous wizards',
      'Things in a horror movie',
      'TV shows everyone has binged',
      'Famous singers known by one name',
      'Video game characters',
      'Movie villains',
      'Board games',
      'Cartoon animals',
      'Famous bands',
      'Social media apps',
      'Things at the Oscars',
      'Christmas movies',
      'Famous detectives',
    ],
    one: [
      'The greatest movie of all time',
      'The most famous cartoon character',
      'A song everyone knows the words to',
      'The best superhero',
      'A celebrity everyone has a crush on',
    ],
  },
  'Everyday Habits': {
    list: [
      'Things you do before bed',
      'Things you do in the morning',
      'Excuses for being late',
      'Things people forget at home',
      'Things you check on your phone',
      'Chores everyone hates',
      'Things you do when you can’t sleep',
      'Ways to procrastinate',
      'Things people do in the shower',
      'Things in your bag right now',
      'Reasons to cancel plans',
      'Things you say on a video call',
      'Things you do while waiting in line',
    ],
    one: [
      'The first app you open in the morning',
      'The worst chore',
      'The most common excuse for being late',
      'What you do first when you get home',
    ],
  },
  Travel: {
    list: [
      'Things you pack for a beach holiday',
      'Countries in Europe',
      'Famous landmarks',
      'Things you do at an airport',
      'Cities people dream of visiting',
      'Things that go wrong on holiday',
      'Ways to travel',
      'Souvenirs people buy',
      'Things in a hotel room',
      'Islands',
      'Things you see on a road trip',
      'Languages people want to learn',
    ],
    one: [
      'The best city in the world',
      'The most romantic place on Earth',
      'The one thing you never travel without',
    ],
  },
  Hypotheticals: {
    list: [
      'Things you would take to a desert island',
      'What you would buy if you won the lottery',
      'Superpowers you would want',
      'Things you would grab in a fire',
      'Jobs you would try for a day',
      'Animals you would want as a pet if anything were allowed',
      'Things you would do if you were invisible',
      'Famous people you would invite to dinner',
      'Ways to survive a zombie apocalypse',
      'Things you would do with a free day',
      'Things you would ban if you ruled the world',
      'Skills you wish you had',
    ],
    one: [
      'If you could have one superpower',
      'If you could live in any fictional world',
      'If you could only eat one food forever',
      'The first thing you’d buy with a million',
      'If animals could talk, the rudest one would be…',
      'The worst superpower to get stuck with',
    ],
  },
  'Around the House': {
    list: [
      'Things in a kitchen drawer',
      'Things in a bathroom',
      'Things that make noise at night',
      'Things with a plug',
      'Things you lose all the time',
      'Things in a garage',
      'Things that are round',
      'Things that are soft',
      'Things that smell good',
      'Things that smell bad',
      'Things in a first aid kit',
    ],
    one: [
      'The most useful thing in your home',
      'The room people spend the most time in',
    ],
  },
  'Work & School': {
    list: [
      'School subjects',
      'Things in a pencil case',
      'Jobs kids dream of',
      'Things people do in meetings',
      'Office supplies',
      'Things a teacher says',
      'Reasons to call in sick',
      'Jobs that need a uniform',
      'Things on a desk',
    ],
    one: [
      'The most boring school subject',
      'The best job in the world',
      'The worst job in the world',
    ],
  },
  'Animals & Nature': {
    list: [
      'Animals in a zoo',
      'Things in the ocean',
      'Animals that are dangerous',
      'Farm animals',
      'Things that fly',
      'Animals with stripes or spots',
      'Things you see in a forest',
      'Weather words',
      'Flowers',
      'Insects',
    ],
    one: [
      'The cutest animal',
      'The scariest animal',
      'The best season of the year',
    ],
  },
  'Party & Social': {
    list: [
      'Things at a birthday party',
      'Wedding traditions',
      'Things that make a great party',
      'Dance moves',
      'Things you say when you meet someone new',
      'Things people argue about',
      'Things on a first date',
      'Karaoke songs',
      'Reasons to throw a party',
      'Things you need for a picnic',
    ],
    one: [
      'The best karaoke song',
      'The best age to be',
      'The most annoying thing someone can do at a party',
    ],
  },
  'Name a Colour / Number / Word': {
    list: [
      'Colours',
      'Words that rhyme with “cat”',
      'Sports',
      'Things that are red',
      'Things that are cold',
      'Things that are sticky',
      'Things with wheels',
      'Things with buttons',
      'Musical instruments',
      'Card or casino games',
    ],
    one: [
      'A number between 1 and 10',
      'A colour',
      'A random fruit',
      'A day of the week',
      'A planet',
      'A letter of the alphabet',
    ],
  },
  // ---------- Pakistan pack (includes cricket) ----------
  Pakistan: {
    list: [
      'Cities in Pakistan',
      'Pakistani street foods',
      'Dishes at a Pakistani wedding',
      'Things you order at a dhaba',
      'Pakistani cricketers',
      'Sweets from a mithai shop',
      'Things on an iftar table',
      'Pakistani breakfast foods',
      'Pakistani TV dramas',
      'Pakistani singers',
      'Snacks from the school tuck shop',
      'Ways to get around in Pakistan',
      'Things you buy at a bazaar',
      'Cricket words',
      'Mountains and valleys in Pakistan',
      'Things you see painted on a Pakistani truck',
      'Things people do on Eid',
      'Fruits that are best in Pakistani summer',
    ],
    think: [
      'Things every Pakistani mom says',
      'Questions aunties ask at a wedding',
      'Things that happen during load shedding',
      'Things relatives ask you to bring from abroad',
      'Things forwarded on the family WhatsApp group',
      'Things you find in every Pakistani home',
      'Excuses for running on Pakistani time',
      'Things that happen at every Pakistani wedding',
      'Excuses to leave a dawat early',
      'Things you hear at a Pakistan cricket match',
      'Things Pakistani dads say',
      'Things you do when guests suddenly arrive',
    ],
    one: [
      'The best food city in Pakistan',
      'The greatest Pakistani cricketer ever',
      'The best dish at a shaadi',
      'The most overrated Pakistani food',
      'The best Pakistani street food',
      'The first thing you eat when you land in Pakistan',
      'The best moment in Pakistan cricket history',
      'The best Pakistani drama of all time',
      'The best season in Pakistan',
      'The best place in Pakistan for a holiday',
    ],
  },
  // ---------- Football pack ----------
  Football: {
    list: [
      'Premier League clubs',
      'Football clubs in Spain',
      'Football clubs in Italy',
      "Ballon d'Or winners",
      'Famous football stadiums',
      'Positions on a football team',
      'Countries that have won the World Cup',
      'Famous football managers',
      'Brazilian footballers',
      'Famous goalkeepers',
      'Football words',
      'Things you see at a football match',
      'Football video games',
      'Players who played for Real Madrid',
    ],
    think: [
      'Players you would want in your five-a-side team',
      'Excuses after losing at FIFA',
      'Things fans shout at the TV',
      'Things football fans always argue about',
      'Things that happen at five-a-side',
      'Famous goal celebrations',
      'Things a footballer does to waste time',
      'Reasons your team lost',
    ],
    one: [
      'The GOAT',
      'The best striker of all time',
      'The most overrated footballer',
      'The greatest team of all time',
      'The best goal ever scored',
      'The club with the most annoying fans',
      'The best football manager ever',
      'Who wins the next Champions League',
      'The best World Cup ever',
      'The best Premier League player ever',
    ],
  },
};

/**
 * "list" prompts that are think-alike: open-ended, so you have to guess what your friends will say.
 * Every other "list" prompt is quick-fire (obvious answers). Every "one" prompt is think-alike.
 */
export const THINK_ALIKE = new Set([
  'Vegetables kids hate',
  'Things in a horror movie', 'TV shows everyone has binged', 'Things at the Oscars',
  'Things you do before bed', 'Things you do in the morning', 'Excuses for being late', 'Things people forget at home',
  'Things you check on your phone', 'Chores everyone hates', 'Things you do when you can’t sleep', 'Ways to procrastinate',
  'Things people do in the shower', 'Things in your bag right now', 'Reasons to cancel plans', 'Things you say on a video call',
  'Things you do while waiting in line',
  'Things you do at an airport', 'Cities people dream of visiting', 'Things that go wrong on holiday', 'Souvenirs people buy',
  'Things you see on a road trip', 'Languages people want to learn',
  'Things you would take to a desert island', 'What you would buy if you won the lottery', 'Superpowers you would want',
  'Things you would grab in a fire', 'Jobs you would try for a day', 'Animals you would want as a pet if anything were allowed',
  'Things you would do if you were invisible', 'Famous people you would invite to dinner', 'Ways to survive a zombie apocalypse',
  'Things you would do with a free day', 'Things you would ban if you ruled the world', 'Skills you wish you had',
  'Things that make noise at night', 'Things you lose all the time', 'Things that are soft', 'Things that smell good',
  'Things that smell bad',
  'Things people do in meetings', 'Things a teacher says', 'Reasons to call in sick',
  'Wedding traditions', 'Things that make a great party', 'Dance moves', 'Things you say when you meet someone new',
  'Things people argue about', 'Things on a first date', 'Karaoke songs', 'Reasons to throw a party',
  'Things that are cold', 'Things that are sticky',
]);

const styleOf = (text: string, kind: PromptKind): PromptStyle =>
  kind === 'one' || THINK_ALIKE.has(text) ? 'think' : 'quick';

/** Which pack each category belongs to (everything else is Everyday). */
const PACK_OF: Record<string, PackId> = { Pakistan: 'pakistan', Football: 'football' };
const slug = (text: string) => text.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

export const BUILT_IN_PROMPTS: Prompt[] = Object.entries(deck).flatMap(([category, entry]) =>
  (['list', 'think', 'one'] as const).flatMap((key) =>
    (entry[key] ?? []).map((text, i): Prompt => {
      const kind: PromptKind = key === 'one' ? 'one' : 'list';
      return {
        id: `${slug(category)}-${key}-${i}`,
        text,
        category,
        kind,
        style: key === 'think' ? 'think' : styleOf(text, kind),
        pack: PACK_OF[category] ?? 'everyday',
      };
    }),
  ),
);
