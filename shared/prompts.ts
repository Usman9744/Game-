import type { PackId, Prompt, PromptKind, PromptStyle } from './types';
import { CLASSIC_PROMPTS } from './prompts-classic';

/**
 * Built-in prompt deck (the old deck lives on as the Classic pack in prompts-classic.ts).
 * - quick: several obvious answers, short timer.
 * - think: several answers, but you have to guess what your friends will say.
 * - one: a single answer, always think-alike (played as Single Shot).
 * - rank: put 3–5 given options in order.
 * Categories match the backdrop scenes on the TV.
 */
type DeckEntry = {
  quick?: string[];
  think?: string[];
  one?: string[];
  rank?: Array<[text: string, options: string[]]>;
};

const deck: Record<string, DeckEntry> = {
  'Food & Drinks': {
    quick: [
      'Things you put on chips',
      'Types of pasta',
      'Things in a full English breakfast',
      'Flavours of crisps',
      'Things you put in a smoothie',
      'Foods that come in a can',
      'Cheeses',
      'Things you eat with a spoon',
    ],
    think: [
      'Foods that are better the next day',
      'Snacks you hide from everyone else',
      'Foods that are always disappointing',
      'Things you eat at midnight',
      'Foods people pretend to like',
      'Foods that ruin a first date',
    ],
    one: [
      'A food that is better cold',
      'The best crisp flavour',
      'A food you could eat every day',
      'The worst ice cream flavour',
    ],
    rank: [
      ['Best meal of the day', ['Breakfast', 'Lunch', 'Dinner']],
      ['Best takeaway', ['Pizza', 'Burger', 'Chinese', 'Indian']],
      ['Best potato', ['Chips', 'Mash', 'Roast potatoes', 'Jacket potato', 'Hash browns']],
      ['Best hot drink', ['Tea', 'Coffee', 'Hot chocolate']],
      ['Best dessert', ['Cheesecake', 'Brownie', 'Ice cream', 'Apple pie']],
    ],
  },
  'Movies & Pop Culture': {
    quick: [
      'Disney films',
      'Marvel characters',
      'Famous pirates',
      'Things in a cinema',
      'Streaming services',
      'Famous film villains',
      'Cartoon dogs',
    ],
    think: [
      'Films everyone has seen but you',
      'Songs you know every word to',
      'Celebrities you would want as a neighbour',
      'Things that happen in every action film',
      'TV characters you would date',
      'Film endings people still argue about',
    ],
    one: [
      'The best Pixar film',
      'A film you can watch again and again',
      'The most annoying cartoon character',
      'A celebrity everyone in this room knows',
    ],
    rank: [
      ['Best way to watch a film', ['Cinema', 'Sofa', 'In bed', 'On a plane']],
      ['Best superhero', ['Spider-Man', 'Batman', 'Iron Man', 'Superman']],
      ['Best kind of film', ['Comedy', 'Horror', 'Action', 'Romance', 'Animation']],
    ],
  },
  'Everyday Habits': {
    quick: [
      'Apps on your home screen',
      'Things in a wallet',
      'Things you do on a Sunday',
      'Things you charge every night',
      'Things in a make-up bag',
      'Things you wear in winter',
      'Things you need for the gym',
    ],
    think: [
      'Things you always forget to buy',
      'Lies people tell every day',
      'Things you do when nobody is watching',
      'Things you Google at 2am',
      'Bad habits you can’t break',
      'Things you say you will do tomorrow',
    ],
    one: [
      'The best smell in the morning',
      'The most annoying sound',
      'The best time to go to bed',
      'An app you can’t live without',
    ],
    rank: [
      ['Best day of the week', ['Friday', 'Saturday', 'Sunday']],
      ['Worst chore', ['Washing up', 'Ironing', 'Hoovering', 'Taking the bins out', 'Cleaning the toilet']],
      ['Best way to wake up', ['Alarm', 'Sunlight', 'Someone shouting', 'Hunger']],
      ['Worst thing to run out of', ['Phone battery', 'Data', 'Toilet roll', 'Money']],
    ],
  },
  Travel: {
    quick: [
      'Things you pack for a ski trip',
      'Countries in South America',
      'Things at a theme park',
      'Things on a cruise ship',
      'Things you need for camping',
      'Things in a train station',
      'Capital cities',
    ],
    think: [
      'Things that go wrong on a flight',
      'Places everyone wants to go but never does',
      'Holiday photos everyone takes',
      'Things you forget to pack',
      'Things you buy at the airport',
      'Worst seats on a plane',
    ],
    one: [
      'The best country for food',
      'A place you would move to tomorrow',
      'The most overrated holiday spot',
      'The best month for a holiday',
    ],
    rank: [
      ['Best kind of holiday', ['Beach', 'City', 'Mountains', 'Road trip']],
      ['Best way to travel', ['Plane', 'Train', 'Car', 'Boat']],
      ['Best place to stay', ['Hotel', 'Tent', 'Friend’s sofa', 'Holiday home']],
    ],
  },
  Hypotheticals: {
    quick: [
      'Things you would need on Mars',
      'Things a robot butler would do',
      'Things in a superhero’s backpack',
      'Things you would need in a zombie apocalypse',
    ],
    think: [
      'Things you would do with a million pounds',
      'Things you would change about school',
      'Animals that would make the best sidekick',
      'Things you would do if you swapped bodies for a day',
      'Rules you would make if you were in charge',
      'Things you would bring back from the past',
    ],
    one: [
      'A superpower you would pick',
      'A famous person you would swap lives with',
      'A year you would time travel to',
      'An animal you would be for a day',
      'A food you would ban forever',
    ],
    rank: [
      ['Best superpower', ['Flying', 'Invisibility', 'Teleporting', 'Reading minds', 'Time travel']],
      ['Who would win in a fight', ['A gorilla', '10 kids', 'A bear', 'A shark on land']],
      ['Worst way to spend a day', ['No phone', 'No food', 'No sleep']],
    ],
  },
  'Around the House': {
    quick: [
      'Things in a fridge door',
      'Things that need batteries',
      'Things in a garden',
      'Things under a bed',
      'Things on a bedside table',
      'Rooms in a house',
      'Things in a shed',
    ],
    think: [
      'Things that are always lost at home',
      'Things you fight over with family',
      'Things you never throw away',
      'Smells of home',
      'Things you keep for guests only',
    ],
    one: [
      'The best room in the house',
      'The comfiest place to nap',
      'A thing in your home you would save first',
    ],
    rank: [
      ['Best place to nap', ['Sofa', 'Bed', 'Car', 'Floor']],
      ['Worst house guest', ['Never leaves', 'Eats everything', 'Brings their pet', 'Too loud']],
      ['Best room', ['Bedroom', 'Kitchen', 'Living room']],
    ],
  },
  'Work & School': {
    quick: [
      'Things in a school hall',
      'Things in a lunchbox',
      'Jobs that wear a uniform',
      'Things in a staff room',
      'Things you need for an exam',
      'Jobs in a hospital',
      'Things on a school trip',
    ],
    think: [
      'Excuses for missing homework',
      'Things that happen at every work party',
      'Things you think about in a boring meeting',
      'Jobs kids want when they grow up',
      'Things teachers confiscate',
      'Signs it’s nearly the weekend',
    ],
    one: [
      'The school subject you were best at',
      'A job you would be terrible at',
      'The most stressful job',
      'The best lunch for school',
    ],
    rank: [
      ['Best school subject', ['Maths', 'English', 'Science', 'PE', 'Art']],
      ['Worst thing at work', ['Mondays', 'Meetings', 'Emails', 'Commute']],
      ['Best part of school', ['Lunch', 'Break', 'Home time']],
    ],
  },
  'Animals & Nature': {
    quick: [
      'Animals with horns',
      'Birds',
      'Animals that live in the jungle',
      'Sea creatures',
      'Things with wings',
      'Trees',
      'Animals that live in Africa',
    ],
    think: [
      'Animals that would be terrible pets',
      'Animals that look like someone you know',
      'Scariest animals',
      'Animals that would be good at football',
      'Animals that would be bad drivers',
      'Things you hear in a forest',
    ],
    one: [
      'The fluffiest animal',
      'The most useless animal',
      'The best weather',
      'An animal you are scared of',
    ],
    rank: [
      ['Best pet', ['Dog', 'Cat', 'Rabbit', 'Fish']],
      ['Best season', ['Spring', 'Summer', 'Autumn', 'Winter']],
      ['Scariest animal', ['Shark', 'Snake', 'Spider', 'Lion', 'Crocodile']],
    ],
  },
  'Party & Social': {
    quick: [
      'Party games',
      'Things on a birthday cake',
      'Things at a sleepover',
      'Things you bring to a party',
      'Songs everyone dances to',
      'Things in a party bag',
    ],
    think: [
      'Things that kill the vibe at a party',
      'Things you say to leave a party early',
      'Group chat names',
      'Things people post on holiday',
      'Things you do when you forget someone’s name',
      'Types of friend everyone has',
    ],
    one: [
      'The best party game',
      'The best decade for music',
      'A song that always gets people dancing',
    ],
    rank: [
      ['Best night in', ['Film', 'Games', 'Takeaway', 'Early night']],
      ['Best party snack', ['Crisps', 'Pizza', 'Sweets', 'Samosas', 'Popcorn']],
      ['Most annoying at a party', ['Bad music', 'No food', 'Too crowded']],
    ],
  },
  'Name a Colour / Number / Word': {
    quick: [
      'Things that are blue',
      'Things that are square',
      'Words that rhyme with “cake”',
      'Things with a screen',
      'Things that are hot',
      'Things with four legs',
      'Things that come in pairs',
    ],
    think: [
      'Words that sound funny',
      'Things that are pink',
      'Things that are tiny',
      'Lucky things',
    ],
    one: [
      'A number between 1 and 100',
      'A shape',
      'A word that starts with Z',
      'A month',
      'A two-digit number',
    ],
    rank: [
      ['Best colour', ['Red', 'Blue', 'Green', 'Yellow']],
      ['Best number', ['3', '7', '10']],
    ],
  },
  // ---------- Pakistan pack (includes cricket) ----------
  Pakistan: {
    quick: [
      'Things at a mela',
      'Sabzi dishes',
      'Things in a desi kitchen',
      'Things in a rickshaw',
      'Pakistani drinks',
      'Things at a cricket ground',
      'Rivers and lakes in Pakistan',
      'Things you spend Eidi on',
      'Things you buy at Anarkali or Saddar',
      'Cricket shots',
      'Pakistani snacks at teatime',
      'Pakistani songs everyone knows',
      'Things in a Pakistani school bag',
      'Ways to get out in cricket',
      'Pakistani bread',
      'Things at a mehndi',
      'Things in Lahore',
      'Things in Karachi',
    ],
    think: [
      'Things a desi mum says',
      'Things uncles talk about at dinner',
      'Excuses at a rishta meeting',
      'Things you hide before guests come over',
      'Things on a Pakistani wedding menu that run out first',
      'Things people bring back from abroad',
      'Things in every Pakistani WhatsApp group',
      'Things that happen at a cricket match',
      'Reasons to be late in Pakistan',
      'Things you hear on a Pakistani street',
      'Things your nani always has',
      'Things you do on a hot summer day in Pakistan',
    ],
    one: [
      'The best Pakistani city',
      'The best biryani',
      'The most underrated Pakistani cricketer',
      'The best Eid dish',
      'The best time for chai',
      'The best Pakistani drama villain',
      'The best street food in Pakistan',
      'The best thing to eat at iftar',
      'The best road trip in Pakistan',
      'The worst thing about a desi wedding',
    ],
    rank: [
      ['Best Pakistani city', ['Lahore', 'Karachi', 'Islamabad', 'Peshawar']],
      ['Best desi breakfast', ['Halwa puri', 'Paratha', 'Nihari', 'Omelette']],
      ['Best mithai', ['Gulab jamun', 'Jalebi', 'Barfi', 'Laddu', 'Rasmalai']],
      ['Best wedding function', ['Mehndi', 'Baraat', 'Walima']],
      ['Best Pakistani captain', ['Imran Khan', 'Wasim Akram', 'Babar Azam', 'Inzamam']],
      ['Best rice dish', ['Biryani', 'Pulao', 'Khichdi']],
      ['Best street food', ['Gol gappay', 'Chaat', 'Samosa', 'Bun kebab', 'Pakoray']],
      ['Best cricket format', ['Test', 'ODI', 'T20']],
      ['Best season in Pakistan', ['Winter', 'Summer', 'Monsoon', 'Spring']],
      ['Best curry', ['Karahi', 'Korma', 'Haleem', 'Nihari']],
      ['Best hill station', ['Murree', 'Swat', 'Hunza', 'Naran']],
      ['Best fast bowler', ['Wasim Akram', 'Waqar Younis', 'Shoaib Akhtar', 'Shaheen Afridi']],
    ],
  },
  // ---------- Football pack ----------
  Football: {
    quick: [
      'Football clubs in London',
      'Things on a football pitch',
      'Things in a football kit',
      'Italian clubs',
      'Things a referee carries',
      'German clubs',
      'Things fans sing about',
      'Famous number 10s',
      'Football competitions',
      'Things at a football ground',
      'Spanish clubs',
      'Football boot brands',
      'Things a goalkeeper wears',
      'Things in a FIFA game',
    ],
    think: [
      'Things a manager shouts',
      'Things that annoy you at five-a-side',
      'Things players do after scoring',
      'Things fans do when their team loses',
      'Worst things to happen in a match',
      'Things every football pundit says',
      'Players who would be good at another sport',
      'Things kids do in the playground football game',
    ],
    one: [
      'The best football club',
      'The best goal celebration',
      'The best young player right now',
      'The best football league',
      'The best World Cup host country',
      'The best football commentator',
      'The most hated club',
      'The best football kit',
      'The best striker ever',
      'The best defender ever',
    ],
    rank: [
      ['Who’s the better player?', ['Reus', 'Lewandowski', 'Suárez']],
      ['Who’s the better striker?', ['Suárez', 'Benzema', 'Agüero', 'Cavani']],
      ['Who’s the better winger?', ['Robben', 'Ribéry', 'Di María', 'Sané', 'Bale']],
      ['Best league', ['Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1']],
      ['Best manager', ['Guardiola', 'Ferguson', 'Klopp', 'Mourinho']],
      ['Best trophy to win', ['World Cup', 'Champions League', 'League title']],
      ['Best club', ['Real Madrid', 'Barcelona', 'Man United', 'Liverpool', 'Bayern']],
      ['Best position to play', ['Striker', 'Midfield', 'Defence', 'Goalkeeper']],
      ['Best national team', ['Brazil', 'Argentina', 'France', 'Germany', 'Spain']],
      ['Who’s the better midfielder?', ['Kanté', 'Busquets', 'Schweinsteiger', 'Rakitić']],
      ['Who’s the better number 10?', ['Özil', 'Isco', 'Coutinho', 'Mata', 'James Rodríguez']],
      ['Who’s the better defender?', ['Hummels', 'Piqué', 'Thiago Silva']],
      ['Best way to watch football', ['At the stadium', 'At home', 'With mates']],
      ['Who’s the better keeper?', ['Courtois', 'Oblak', 'De Gea', 'Ter Stegen']],
      ['Best African player', ['Drogba', 'Salah', 'Eto’o', 'Mané']],
    ],
  },
};

/** Which pack each category belongs to (everything else is Everyday). */
const PACK_OF: Record<string, PackId> = { Pakistan: 'pakistan', Football: 'football' };
const slug = (text: string) => text.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

const KIND: Record<keyof DeckEntry, PromptKind> = { quick: 'list', think: 'list', one: 'one', rank: 'rank' };
const STYLE: Record<keyof DeckEntry, PromptStyle> = { quick: 'quick', think: 'think', one: 'think', rank: 'think' };

/** The new deck (Everyday, Pakistan and Football packs). */
export const NEW_PROMPTS: Prompt[] = Object.entries(deck).flatMap(([category, entry]) =>
  (['quick', 'think', 'one', 'rank'] as const).flatMap((key) =>
    (entry[key] ?? []).map((item, i): Prompt => {
      const [text, options] = typeof item === 'string' ? [item, undefined] : item;
      return {
        id: `${slug(category)}-${key}-${i}`,
        text,
        category,
        kind: KIND[key],
        style: STYLE[key],
        pack: PACK_OF[category] ?? 'everyday',
        ...(options ? { options } : {}),
      };
    }),
  ),
);

export const BUILT_IN_PROMPTS: Prompt[] = [...NEW_PROMPTS, ...CLASSIC_PROMPTS];
