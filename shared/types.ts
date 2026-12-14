// Types shared by the game server and the browser clients.

export type Mode = 'classic' | 'single' | 'rapid' | 'partner';
export type ModeSetting = Mode | 'random';
/** picking: between rounds, the player in last place chooses the next category (comeback pick). */
export type Phase = 'lobby' | 'picking' | 'answering' | 'review' | 'results' | 'final';
/** list: name several things. one: a single answer. rank: put the given options in order. */
export type PromptKind = 'list' | 'one' | 'rank';
/** quick: obvious answers, shorter timer. think: guess what your friends will say. */
export type PromptStyle = 'quick' | 'think';
export type QuestionMix = 'mix' | PromptStyle;
export type PackId = 'everyday' | 'pakistan' | 'football' | 'classic';
export const PACK_INFO: Record<PackId, { label: string; emoji: string; blurb: string; weight: number }> = {
  everyday: { label: 'Everyday', emoji: '🌍', blurb: 'Food, films, habits, travel, hypotheticals and more', weight: 2 },
  pakistan: { label: 'Pakistan', emoji: '🏏', blurb: 'Desi food, cricket, shaadis, aunties and load shedding', weight: 1 },
  football: { label: 'Football', emoji: '⚽', blurb: 'Clubs, legends, who’s the better player, five-a-side', weight: 1 },
  classic: { label: 'Classic', emoji: '📼', blurb: 'The original question deck, from before the refresh', weight: 2 },
};
export const PACK_IDS = Object.keys(PACK_INFO) as PackId[];
/** Packs that are on in a new room (Classic is opt-in). */
export const DEFAULT_PACKS: PackId[] = ['everyday', 'pakistan', 'football'];
export const STYLE_INFO: Record<PromptStyle, { label: string; emoji: string; blurb: string }> = {
  quick: { label: 'Quick-fire', emoji: '⏱️', blurb: 'Obvious answers, short timer. Don’t think, just type!' },
  think: { label: 'Think-alike', emoji: '🤔', blurb: 'No right answer: guess what your friends will say.' },
};
/** Quick-fire rounds get half the lobby timer (at least 20s), plus 10s when there are 5 answers. */
export function roundSeconds(base: number, style: PromptStyle | undefined, answers: number): number {
  if (style !== 'quick') return base;
  return Math.min(base, Math.max(20, Math.round(base / 2)) + (answers >= 5 ? 10 : 0));
}

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
export const MAX_ANSWER_LENGTH = 40;
export const MAX_NAME_LENGTH = 14;
export const OBJECTIONS_PER_ROUND = 2;
export const VOTE_SECONDS = 20;

export const MODE_INFO: Record<Mode, { label: string; answers: number; blurb: string; emoji: string }> = {
  classic: { label: 'Classic', answers: 3, emoji: '🧠', blurb: 'Write 3 answers. Score for every answer someone else also wrote.' },
  single: { label: 'Single Shot', answers: 1, emoji: '🎯', blurb: 'One answer only. Matches are worth double.' },
  rapid: { label: 'Rapid Five', answers: 5, emoji: '⚡', blurb: 'Five quick answers. Shotgun the obvious ones!' },
  partner: { label: 'Find Your Partner', answers: 3, emoji: '🤝', blurb: 'You’re paired up with a partner. +3 bonus for every answer you share with them.' },
};

export const SCORING = {
  /** Each answer scores this many points per player in its pile (including you), if the pile has 2+ players. */
  perPlayerInPile: 1,
  singleShotMultiplier: 2,
  partnerBonus: 3,
};

export interface Settings {
  rounds: number;
  answerSeconds: number;
  mode: ModeSetting;
  /** Which questions to deal: a mix, or only quick-fire / only think-alike. */
  questions: QuestionMix;
  /** Question packs to deal from (at least one). */
  packs: PackId[];
  /** Streak and hive-mind bonuses on or off. */
  combos: boolean;
  /** The last round's answers are worth double. */
  doubleFinal: boolean;
  /** Everyone starts with one of each power-up. */
  powerUps: boolean;
  /** Mix ranking rounds (put the options in order) in with the other questions. */
  rankings: boolean;
  /** Between rounds, whoever is last picks the next round's category. */
  comeback: boolean;
  /** While answering, players can also guess what the biggest pile will be. */
  callIt: boolean;
  /** Hot seat turns per player (0 = off). Hot seat rounds are bonus rounds between the normal ones. */
  hotSeat: number;
}

export const HOT_SEAT = {
  maxTurns: 3,
  seconds: 30,
  /** Each friend who guesses the hot-seat player's answer. */
  guessBonus: 2,
  /** The hot-seat player, when at least half the guessers got them right. */
  seatBonus: 2,
} as const;
/** The category of hot seat prompts. */
export const HOT_SEAT_CATEGORY = 'Hot seat';
export const HOT_SEAT_INFO = {
  label: 'Hot seat',
  emoji: '🔥',
  blurb: `One player answers about themselves, everyone else guesses what they put. +${HOT_SEAT.guessBonus} for a right guess; the player in the seat gets +${HOT_SEAT.seatBonus} if at least half of you get it.`,
};
/** A hot seat round: whose turn it is (turn `turn` of `of` this game). */
export interface HotSeatInfo {
  playerId: string;
  turn: number;
  of: number;
}
/** How a hot seat round went, once scored. */
export interface HotSeatResult {
  /** What the player in the seat wrote (null if they wrote nothing). */
  answer: string | null;
  /** Their pile, if they answered. */
  pileId: string | null;
  /** Friends who guessed it. */
  correct: string[];
  /** Friends who wrote a guess. */
  guessers: number;
  /** Right guesses needed for the seat bonus (half the guessers, rounded up). */
  needed: number;
  /** What the player in the seat earned. */
  seatPoints: number;
}

export const CALL_IT = { bonus: 2 } as const;
export const CALL_IT_INFO = {
  label: 'Call it',
  emoji: '📣',
  blurb: `Also type what you think the biggest pile will be: +${CALL_IT.bonus} if you’re right.`,
};
/** A player's "Call it" guess, once the round is scored. */
export interface CallResult {
  playerId: string;
  guess: string;
  hit: boolean;
  /** The biggest pile it matched. */
  pileId: string | null;
  points: number;
}

export const COMEBACK = { choices: 3, seconds: 15 } as const;
/** Emoji for each built-in prompt category (comeback pick buttons). */
export const CATEGORY_EMOJI: Record<string, string> = {
  'Food & Drinks': '🍔',
  'Movies & Pop Culture': '🎬',
  'Everyday Habits': '🪥',
  Travel: '✈️',
  Hypotheticals: '🤔',
  'Around the House': '🏠',
  'Work & School': '💼',
  'Animals & Nature': '🐾',
  'Party & Social': '🎉',
  'Name a Colour / Number / Word': '🔤',
  Pakistan: '🇵🇰',
  Football: '⚽',
};
/** The comeback pick in progress (phase "picking"). */
export interface ComebackPick {
  playerId: string;
  choices: string[];
  deadline: number;
  /** The round about to be played. */
  roundNumber: number;
}
/** Who chose this round's category (comeback pick), if anyone. */
export interface PickedBy {
  playerId: string;
  category: string;
  /** True when time ran out (or the host skipped) and the category was drawn at random. */
  random: boolean;
}

export type PowerId = 'allIn' | 'jinx' | 'banker';
export const POWER_IDS: PowerId[] = ['allIn', 'jinx', 'banker'];
export const POWER = { jinxBonus: 2, bankerWin: 2, bankerLoss: 1 };
export const POWER_INFO: Record<PowerId, { label: string; emoji: string; blurb: string }> = {
  allIn: { label: 'All in', emoji: '🎯', blurb: 'Double your answer points this round.' },
  jinx: { label: 'Jinx', emoji: '🧿', blurb: `Pick a friend. If they match nobody this round, you get +${POWER.jinxBonus}.` },
  banker: { label: 'Banker', emoji: '💰', blurb: `Bank one answer: +${POWER.bankerWin} if someone matches it, −${POWER.bankerLoss} if nobody does.` },
};
/** What a player has lined up for this round (secret until answers close). At most one is set. */
export interface PowerPicks {
  allIn: boolean;
  /** Player id to jinx. */
  jinx: string | null;
  /** Index of the answer to bank. */
  banker: number | null;
}
/** A power-up played this round. `points` is null until the round is scored. */
export interface PowerPlay {
  playerId: string;
  power: PowerId;
  targetId?: string;
  /** The banked answer (missing if the player banked an empty box). */
  answer?: string;
  points: number | null;
}

/** An end-of-game title. A pair award (duo, streak) names two players; others name one or more tied players. */
export interface Award {
  id: 'duo' | 'streak' | 'predictable' | 'lone';
  emoji: string;
  title: string;
  detail: string;
  playerIds: string[];
}

/** Two players who have shared an answer for `rounds` rounds in a row. */
export interface StreakInfo { players: [string, string]; rounds: number; bonus: number }
export interface ComboResult {
  streaks: StreakInfo[];
  /** The one player who matched the most answers this round (none on a tie). */
  hiveMind: { playerId: string; matches: number; bonus: number } | null;
  bonusByPlayer: Record<string, number>;
}

export const FACES = ['smile', 'grin', 'cool', 'wink', 'wow', 'sleepy', 'cat', 'nerd'] as const;
export type Face = (typeof FACES)[number];
export const COLORS = [
  '#ff5d8f', '#ff9f1c', '#ffd23f', '#3ddc97', '#2ec4b6', '#4cc9f0',
  '#6c8cff', '#a66cff', '#ff6bd6', '#c0ff4d', '#ff7b54', '#9aa5b1',
] as const;
export const COLOR_NAMES: Record<string, string> = {
  '#ff5d8f': 'pink', '#ff9f1c': 'orange', '#ffd23f': 'yellow', '#3ddc97': 'mint', '#2ec4b6': 'teal', '#4cc9f0': 'sky blue',
  '#6c8cff': 'blue', '#a66cff': 'purple', '#ff6bd6': 'magenta', '#c0ff4d': 'lime', '#ff7b54': 'coral', '#9aa5b1': 'grey',
};

export interface PublicPlayer {
  id: string;
  name: string;
  color: string;
  face: Face;
  score: number;
  connected: boolean;
  isBot: boolean;
  isVip: boolean;
  /** Has locked in answers this round (answering phase only). */
  locked: boolean;
  /** Has submitted at least one non-empty answer this round. */
  hasAnswers: boolean;
  /** Answering-phase status for the TV: nothing yet, typing right now, has answers, locked in. */
  status: PlayerStatus;
}

export type PlayerStatus = 'idle' | 'typing' | 'written' | 'locked';
/** How long after the last keystroke a player still counts as "typing". */
export const TYPING_WINDOW_MS = 3000;

export interface Prompt {
  id: string;
  text: string;
  category: string;
  kind: PromptKind;
  /** Built-in prompts always have a style; custom prompts don't (they use the normal timer). */
  style?: PromptStyle;
  /** Built-in prompts belong to a pack; custom prompts don't. */
  pack?: PackId;
  custom?: boolean;
  author?: string;
  /** Custom prompts can ask for 1, 3 or 5 answers; the round follows it. */
  answers?: CustomAnswerCount;
  /** Ranking prompts: the 3–5 things players put in order. */
  options?: string[];
}

export const RANK = {
  minOptions: 3,
  maxOptions: 5,
  maxOptionLength: 30,
  /** Each player whose whole order is identical to at least one other player's gets this bonus. */
  sameOrderBonus: 3,
} as const;

export const RANK_INFO = {
  label: 'Ranking',
  emoji: '🏆',
  blurb: `Put them in order. Score for every spot you share with someone, +${RANK.sameOrderBonus} if your whole order matches someone’s.`,
};

/** Players who put every option in exactly the same order. */
export interface SameOrder {
  players: string[];
  order: string[];
  /** Bonus each of them got (already included in pointsByPlayer). */
  bonus: number;
}

export type CustomAnswerCount = 1 | 3 | 5;
export const CUSTOM_ANSWER_COUNTS: CustomAnswerCount[] = [1, 3, 5];

export interface GroupMember {
  playerId: string;
  raw: string;
}

export interface AnswerGroup {
  /** Stable id: the canonical normalized key of the pile. */
  id: string;
  label: string;
  /** Distinct normalized spellings merged into this pile (more than one after an objection passes). */
  variants: string[];
  members: GroupMember[];
  /** Points each member gets from this pile (before partner bonus). */
  points: number;
}

export const MAX_MERGE_PILES = 5;

/** "merge" joins 2+ piles into one; "split" undoes earlier merges on a pile. */
export type VoteKind = 'merge' | 'split';

export interface VoteState {
  id: string;
  kind: VoteKind;
  groupIds: string[];
  /** Pile labels (merge) or the spellings that would be separated again (split). */
  labels: string[];
  byId: string;
  yes: number;
  no: number;
  voterIds: string[];
  eligible: number;
  deadline: number;
}

export interface VoteResult {
  id: string;
  kind: VoteKind;
  labels: string[];
  passed: boolean;
  yes: number;
  no: number;
}

export interface MergeSuggestion {
  groupIds: [string, string];
  labels: [string, string];
  reason: 'plural' | 'article' | 'typo' | 'contains';
}

export interface RoundPublic {
  number: number;
  mode: Mode;
  answerCount: number;
  prompt: Prompt;
  deadline: number | null;
  /** Length of this round's answer timer (quick-fire rounds are shorter). */
  seconds: number;
  /** Double-points final round: every pile is worth twice as much. */
  double: boolean;
  lockedCount: number;
  activeCount: number;
  /** Pairs (or a trio) of player ids for partner rounds. */
  partners: string[][];
  groups: AnswerGroup[] | null;
  vote: VoteState | null;
  lastVote: VoteResult | null;
  /** Piles that look like the same answer (plural, typo, "the", one inside the other). */
  suggestions: MergeSuggestion[];
  /** Points earned this round, once the round is scored. */
  pointsByPlayer: Record<string, number> | null;
  bonusByPlayer: Record<string, number> | null;
  /** Streak and hive-mind bonuses (already included in pointsByPlayer), once scored. */
  combos: ComboResult | null;
  /** Power-ups played this round, revealed once answers close (points included in pointsByPlayer once scored). */
  powers: PowerPlay[];
  /** Ranking rounds: groups of players with an identical order, once scored. */
  sameOrders: SameOrder[] | null;
  /** Comeback pick: who chose this round's category. */
  pickedBy: PickedBy | null;
  /** Players can "call it" this round (setting on, not a ranking). */
  callIt: boolean;
  /** "Call it" guesses, revealed once the round is scored (points included in pointsByPlayer). */
  calls: CallResult[] | null;
  /** Hot seat rounds: whose turn it is. */
  hotSeat: HotSeatInfo | null;
  /** Hot seat rounds, once scored. */
  hotSeatResult: HotSeatResult | null;
  /** The last round of the game (hot seat rounds included). */
  last: boolean;
}

/** Running tally across "Play again" while the room lives (resets if the server restarts). */
export interface Tonight {
  /** Games finished in this room. */
  games: number;
  /** Player id -> games won (a shared win counts for everyone tied on top). */
  wins: Record<string, number>;
}

export interface RoomState {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  round: RoundPublic | null;
  customPromptCount: number;
  hostConnected: boolean;
  serverNow: number;
  /** End-of-game titles, on the final screen only. */
  awards: Award[] | null;
  tonight: Tonight;
  /** Comeback pick in progress (phase "picking" only). */
  comeback: ComebackPick | null;
  /** Hot seat rounds in this game (planned when it starts; in the lobby, what the settings would give). */
  hotSeatRounds: number;
}

export interface YouState {
  id: string;
  answers: string[];
  locked: boolean;
  partnerIds: string[];
  objectionsLeft: number;
  hasVoted: boolean;
  /** Power-ups not used yet this game (empty when power-ups are off). */
  powersLeft: PowerId[];
  /** Power-ups lined up for this round. */
  picks: PowerPicks;
  /** Your "Call it" guess this round. */
  call: string;
}

export interface Ack<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}
