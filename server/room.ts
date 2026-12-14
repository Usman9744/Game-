import { randomBytes, randomUUID } from 'node:crypto';
import { BUILT_IN_PROMPTS } from '../shared/prompts';
import { buildGroups, cleanAnswer, makePartners, Merges, normalizeAnswer, scoreRound, type Submission } from '../shared/scoring';
import { suggestMerges } from '../shared/suggest';
import { scoreCombos } from '../shared/combos';
import { computeAwards, newStats, recordRound, type GameStats } from '../shared/awards';
import { scorePowers } from '../shared/powers';
import { scoreCalls } from '../shared/callit';
import { planGame, scoreHotSeat, type Step } from '../shared/hotseat';
import { HOT_SEAT_PROMPTS, fillName } from '../shared/prompts-hotseat';
import { cleanOptions, cleanRanking, rankAnswer, scoreSameOrders } from '../shared/ranking';
import {
  CUSTOM_ANSWER_COUNTS, DEFAULT_PACKS, RANK, COMEBACK, type SameOrder, type ComebackPick, type PickedBy, type CallResult, HOT_SEAT, type HotSeatInfo, type HotSeatResult,
  COLORS, FACES, MAX_ANSWER_LENGTH, MAX_NAME_LENGTH, MAX_PLAYERS, MIN_PLAYERS, MODE_INFO, PACK_IDS, PACK_INFO,
  MAX_MERGE_PILES, OBJECTIONS_PER_ROUND, POWER_IDS, TYPING_WINDOW_MS, VOTE_SECONDS, roundSeconds,
  type PowerId, type PowerPicks, type PowerPlay,
  type AnswerGroup, type ComboResult, type Face, type MergeSuggestion, type VoteKind, type Mode, type Phase, type Prompt, type PromptKind, type PromptStyle, type PackId,
  type PlayerStatus, type PublicPlayer, type RoomState, type Settings, type Tonight, type VoteResult, type YouState,
} from '../shared/types';

export class GameError extends Error {}

interface Player {
  id: string;
  token: string;
  name: string;
  color: string;
  face: Face;
  score: number;
  isBot: boolean;
  socketIds: Set<string>;
  answers: string[];
  locked: boolean;
  objectionsUsed: number;
  /** When this player last changed their draft answers (for the "typing…" indicator). */
  lastTypedAt: number;
  hasVoted: boolean;
  /** Power-ups already used this game. */
  powersUsed: Set<PowerId>;
  picks: PowerPicks;
  /** "Call it" guess for this round. */
  call: string;
}

const noPicks = (): PowerPicks => ({ allIn: false, jinx: null, banker: null });

interface Vote {
  id: string;
  kind: VoteKind;
  groupIds: string[];
  labels: string[];
  byId: string;
  votes: Map<string, boolean>;
  eligibleIds: Set<string>;
  deadline: number;
}

interface Round {
  number: number;
  mode: Mode;
  prompt: Prompt;
  deadline: number | null;
  seconds: number;
  double: boolean;
  partners: string[][];
  subs: Submission[];
  merges: Array<[string, string]>;
  /** Group-id sets the room voted to keep apart (so they stop being suggested). */
  rejected: string[][];
  groups: AnswerGroup[] | null;
  suggestions: MergeSuggestion[];
  vote: Vote | null;
  lastVote: VoteResult | null;
  points: Record<string, number> | null;
  bonus: Record<string, number> | null;
  combos: ComboResult | null;
  /** Power-ups played this round (filled when answers close). */
  powers: PowerPlay[];
  /** Ranking rounds: players with identical orders (once scored). */
  sameOrders: SameOrder[] | null;
  pickedBy: PickedBy | null;
  /** Whether "Call it" is open this round, and the scored guesses. */
  callIt: boolean;
  calls: CallResult[] | null;
  hotSeat: HotSeatInfo | null;
  hotSeatResult: HotSeatResult | null;
}

/** How many answers (or options to rank) this round takes. */
const countFor = (round: { mode: Mode; prompt: Prompt }) =>
  round.prompt.kind === 'rank' ? round.prompt.options!.length : MODE_INFO[round.mode].answers;
/** Chance that a round is a ranking round (when they're on and the packs have some left). */
const RANK_CHANCE = 0.25;

const BOT_NAMES = ['Robo Rita', 'Beep Bob', 'Chip', 'Gizmo', 'Sprocket', 'Widget', 'Pixel', 'Bolt'];
const BOT_FILLER = ['banana', 'pizza', 'cheese', 'blue', 'music', 'coffee', 'cat', 'dog', 'sun', 'shoes', 'phone', 'chocolate', 'beach', 'sleep'];

const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = <T,>(arr: readonly T[]) => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export class Room {
  readonly code: string;
  readonly hostToken = randomBytes(16).toString('hex');
  hostSocketIds = new Set<string>();
  lastActivity = Date.now();

  phase: Phase = 'lobby';
  settings: Settings = { rounds: 6, answerSeconds: 60, mode: 'random', questions: 'mix', packs: [...DEFAULT_PACKS], combos: true, doubleFinal: true, powerUps: true, rankings: true, comeback: true, callIt: false, hotSeat: 1 };
  private players = new Map<string, Player>(); // insertion order = join order
  private round: Round | null = null;
  private customQueue: Prompt[] = [];
  /** The game's rounds in order (normal and hot seat), and where we are in it. */
  private plan: Step[] = [];
  private step = 0;
  private usedPromptIds = new Set<string>();
  /** Pair key -> rounds in a row that pair has shared an answer. */
  private pairStreaks: Record<string, number> = {};
  /** Totals for the end-of-game awards. */
  private stats: GameStats = newStats();
  /** Wins across "Play again" for as long as the room lives. */
  private tonight: Tonight = { games: 0, wins: {} };
  private comeback: ComebackPick | null = null;
  private answerTimer: NodeJS.Timeout | null = null;
  private pickTimer: NodeJS.Timeout | null = null;
  private voteTimer: NodeJS.Timeout | null = null;
  private typingTimers = new Map<string, NodeJS.Timeout>();

  constructor(code: string, private readonly onChange: (room: Room) => void) {
    this.code = code;
  }

  // ---------- helpers ----------

  private changed() {
    this.lastActivity = Date.now();
    this.onChange(this);
  }

  private connected(p: Player) {
    return p.isBot || p.socketIds.size > 0;
  }

  private humans() {
    return [...this.players.values()].filter((p) => !p.isBot);
  }

  private connectedHumans() {
    return this.humans().filter((p) => p.socketIds.size > 0);
  }

  get vipId(): string | null {
    return this.connectedHumans()[0]?.id ?? null;
  }

  get isEmpty() {
    return this.hostSocketIds.size === 0 && this.connectedHumans().length === 0;
  }

  allSocketIds(): Array<{ socketId: string; playerId: string | null }> {
    const out: Array<{ socketId: string; playerId: string | null }> = [];
    for (const s of this.hostSocketIds) out.push({ socketId: s, playerId: null });
    for (const p of this.players.values()) for (const s of p.socketIds) out.push({ socketId: s, playerId: p.id });
    return out;
  }

  canControl(socketId: string, playerId: string | null) {
    return this.hostSocketIds.has(socketId) || (playerId !== null && playerId === this.vipId);
  }

  private getPlayer(id: string | null): Player {
    const p = id ? this.players.get(id) : undefined;
    if (!p) throw new GameError('You are not in this room.');
    return p;
  }

  // ---------- lobby ----------

  join(input: { name: string; color?: string; face?: string; token?: string }, socketId: string): Player {
    if (input.token) {
      const existing = [...this.players.values()].find((p) => p.token === input.token);
      if (existing) {
        existing.socketIds.add(socketId);
        this.changed();
        return existing;
      }
    }
    const name = cleanAnswer(String(input.name ?? ''), MAX_NAME_LENGTH);
    if (!name) throw new GameError('Pick a name first.');
    if (this.players.size >= MAX_PLAYERS) throw new GameError(`This room is full (${MAX_PLAYERS} players max).`);
    const lower = normalizeAnswer(name);
    if ([...this.players.values()].some((p) => normalizeAnswer(p.name) === lower)) {
      throw new GameError('Someone already has that name.');
    }
    const used = new Set([...this.players.values()].map((p) => p.color));
    const color = COLORS.includes(input.color as (typeof COLORS)[number]) && !used.has(input.color!)
      ? input.color!
      : COLORS.find((c) => !used.has(c)) ?? pick(COLORS);
    const face = (FACES as readonly string[]).includes(input.face ?? '') ? (input.face as Face) : pick(FACES);
    const player: Player = {
      id: randomUUID().slice(0, 8),
      token: randomBytes(16).toString('hex'),
      name, color, face,
      score: 0,
      isBot: false,
      socketIds: new Set([socketId]),
      answers: [],
      locked: false,
      objectionsUsed: 0,
      hasVoted: false,
      lastTypedAt: 0,
      powersUsed: new Set(),
      picks: noPicks(),
      call: '',
    };
    this.players.set(player.id, player);
    this.changed();
    return player;
  }

  addBot() {
    if (this.players.size >= MAX_PLAYERS) throw new GameError('Room is full.');
    const usedNames = new Set([...this.players.values()].map((p) => p.name));
    const name = BOT_NAMES.find((n) => !usedNames.has(n)) ?? `Bot ${this.players.size + 1}`;
    const usedColors = new Set([...this.players.values()].map((p) => p.color));
    const bot: Player = {
      id: randomUUID().slice(0, 8), token: '', name,
      color: COLORS.find((c) => !usedColors.has(c)) ?? pick(COLORS),
      face: pick(FACES), score: 0, isBot: true, socketIds: new Set(),
      answers: [], locked: true, objectionsUsed: 0, hasVoted: false, lastTypedAt: 0, powersUsed: new Set(), picks: noPicks(), call: '',
    };
    this.players.set(bot.id, bot);
    this.changed();
  }

  /** Removes a player; returns the socket ids they were connected with. */
  removePlayer(id: string): string[] {
    const p = this.players.get(id);
    if (!p) return [];
    this.players.delete(id);
    delete this.tonight.wins[id];
    if (this.round) {
      this.round.partners = this.round.partners.map((t) => t.filter((x) => x !== id)).filter((t) => t.length);
      this.round.vote?.eligibleIds.delete(id);
    }
    if (this.comeback?.playerId === id) this.autoPick();
    else this.changed();
    this.checkAllLocked();
    this.maybeCloseVote();
    return [...p.socketIds];
  }

  socketLeft(socketId: string) {
    this.hostSocketIds.delete(socketId);
    for (const p of this.players.values()) p.socketIds.delete(socketId);
    this.changed();
    this.checkAllLocked();
    this.maybeCloseVote();
  }

  updateSettings(patch: Partial<Settings>) {
    if (this.phase !== 'lobby') throw new GameError('Settings can only change in the lobby.');
    const s = { ...this.settings };
    if (patch.rounds !== undefined) s.rounds = Math.max(1, Math.min(20, Math.round(Number(patch.rounds)) || 6));
    if (patch.answerSeconds !== undefined) s.answerSeconds = Math.max(15, Math.min(180, Math.round(Number(patch.answerSeconds)) || 60));
    if (patch.mode !== undefined && (patch.mode === 'random' || patch.mode in MODE_INFO)) s.mode = patch.mode;
    if (patch.questions === 'mix' || patch.questions === 'quick' || patch.questions === 'think') s.questions = patch.questions;
    if (typeof patch.combos === 'boolean') s.combos = patch.combos;
    if (typeof patch.doubleFinal === 'boolean') s.doubleFinal = patch.doubleFinal;
    if (typeof patch.powerUps === 'boolean') s.powerUps = patch.powerUps;
    if (typeof patch.rankings === 'boolean') s.rankings = patch.rankings;
    if (typeof patch.comeback === 'boolean') s.comeback = patch.comeback;
    if (typeof patch.callIt === 'boolean') s.callIt = patch.callIt;
    if (patch.hotSeat !== undefined) s.hotSeat = Math.max(0, Math.min(HOT_SEAT.maxTurns, Math.round(Number(patch.hotSeat)) || 0));
    if (Array.isArray(patch.packs)) {
      const packs = PACK_IDS.filter((id) => patch.packs!.includes(id));
      if (packs.length) s.packs = packs; // at least one pack stays on
    }
    this.settings = s;
    this.changed();
  }

  /** A custom prompt: 1, 3 or 5 answers, or (with `options`) a ranking of 3–5 options. */
  addCustomPrompt(text: string, answers: unknown, author: string, options?: unknown) {
    const clean = cleanAnswer(String(text ?? ''), 90);
    const count = CUSTOM_ANSWER_COUNTS.find((n) => n === Number(answers)) ?? 3;
    if (clean.length < 3) throw new GameError('That prompt is a bit short.');
    if (this.customQueue.length >= 50) throw new GameError('The custom prompt queue is full.');
    const ranked = options === undefined ? null : cleanOptions(options);
    if (options !== undefined && !ranked) {
      throw new GameError(`A ranking needs ${RANK.minOptions} to ${RANK.maxOptions} different options.`);
    }
    const base = {
      id: `custom-${randomUUID().slice(0, 8)}`,
      text: clean,
      category: 'Custom',
      custom: true,
      author: cleanAnswer(author, MAX_NAME_LENGTH) || 'Host',
    };
    this.customQueue.push(ranked
      ? { ...base, kind: 'rank', options: ranked }
      : { ...base, kind: count === 1 ? 'one' : 'list', answers: count });
    this.changed();
  }

  // ---------- game flow ----------

  start() {
    if (this.phase !== 'lobby' && this.phase !== 'final') throw new GameError('The game is already running.');
    if (this.players.size < MIN_PLAYERS) throw new GameError(`You need at least ${MIN_PLAYERS} players (add practice bots to test).`);
    for (const p of this.players.values()) {
      p.score = 0;
      p.powersUsed = new Set();
    }
    this.round = null;
    this.pairStreaks = {};
    this.stats = newStats();
    this.plan = planGame(this.settings.rounds, this.humans().map((p) => p.id), this.settings.hotSeat);
    this.step = 0;
    this.startStep();
  }

  /** Start the current step of the plan. Hot seat turns of players who have left are skipped. */
  private startStep(pickedBy: PickedBy | null = null) {
    let s = this.plan[this.step];
    while (s.kind === 'hot' && !this.players.has(s.playerId) && this.step < this.plan.length - 1) s = this.plan[++this.step];
    if (s.kind === 'hot' && !this.players.has(s.playerId)) {
      this.phase = 'final'; // the very last step was a hot seat for someone who left
      this.recordWin();
      this.changed();
      return;
    }
    if (s.kind === 'normal') this.startRound(s.number, pickedBy);
    else this.startHotSeat(s);
  }

  private startHotSeat(s: Extract<Step, { kind: 'hot' }>) {
    const seat = this.players.get(s.playerId)!;
    const packs = this.settings.packs;
    const deck = HOT_SEAT_PROMPTS.filter((p) => !p.pack || packs.includes(p.pack));
    const fresh = deck.filter((p) => !this.usedPromptIds.has(p.id));
    if (!fresh.length) for (const p of deck) this.usedPromptIds.delete(p.id);
    const base = pick(fresh.length ? fresh : deck);
    this.usedPromptIds.add(base.id);
    this.resetForRound();
    this.round = {
      number: s.after, mode: 'single', prompt: { ...base, text: fillName(base.text, seat.name) },
      seconds: HOT_SEAT.seconds, double: false,
      deadline: Date.now() + HOT_SEAT.seconds * 1000,
      partners: [], subs: [], merges: [], rejected: [], suggestions: [], groups: null, vote: null, lastVote: null,
      points: null, bonus: null, combos: null, powers: [], sameOrders: null, pickedBy: null,
      callIt: false, calls: null,
      hotSeat: { playerId: s.playerId, turn: s.turn, of: s.of }, hotSeatResult: null,
    };
    this.phase = 'answering';
    this.clearTimers();
    this.answerTimer = setTimeout(() => this.endAnswering(), HOT_SEAT.seconds * 1000 + 400);
    this.changed();
  }

  private resetForRound() {
    this.comeback = null;
    for (const p of this.players.values()) {
      p.answers = [];
      p.locked = p.isBot;
      p.lastTypedAt = 0;
      p.objectionsUsed = 0;
      p.hasVoted = false;
      p.picks = noPicks();
      p.call = '';
    }
  }

  /** Prompts that fit the lobby's packs and question mix (rankings aside), optionally from one category. */
  private dealable(category?: string) {
    const { packs, questions } = this.settings;
    return BUILT_IN_PROMPTS.filter((p) => p.kind !== 'rank' && packs.includes(p.pack!)
      && (questions === 'mix' || p.style === questions) && (!category || p.category === category));
  }

  private choosePromptAndMode(category?: string): { prompt: Prompt; mode: Mode } {
    const playerCount = this.players.size;
    const mix = this.settings.questions;
    let mode: Mode;
    let kind: PromptKind;
    let style: PromptStyle | null;
    if (this.settings.mode === 'random') {
      // The question decides the round: quick-fire gets 3 or 5 answers, think-alike gets 1 or 3.
      style = mix === 'mix' ? pick<PromptStyle>(['quick', 'think']) : mix;
      if (style === 'quick') {
        kind = 'list';
        mode = pick<Mode>(['classic', 'rapid']);
      } else {
        kind = Math.random() < 0.5 ? 'one' : 'list';
        mode = kind === 'one' ? 'single' : playerCount >= 4 && Math.random() < 0.4 ? 'partner' : 'classic';
      }
    } else {
      mode = this.settings.mode;
      style = mix === 'mix' ? null : mix;
      kind = mode === 'single' && style !== 'quick' && Math.random() < 0.5 ? 'one' : 'list';
    }
    if (mode === 'partner' && playerCount < 4) mode = 'classic';

    let prompt = category ? undefined : this.customQueue.shift();
    if (!prompt && category) {
      // Comeback pick: anything from the chosen category, preferring the kind of question rolled above.
      const inCategory = this.dealable(category);
      const fresh = inCategory.filter((p) => !this.usedPromptIds.has(p.id));
      if (!fresh.length) for (const p of inCategory) this.usedPromptIds.delete(p.id);
      const pool = fresh.length ? fresh : inCategory;
      const sameKind = pool.filter((p) => p.kind === kind && (!style || p.style === style));
      if (pool.length) {
        prompt = pick(sameKind.length ? sameKind : pool);
        this.usedPromptIds.add(prompt.id);
        if (this.settings.mode === 'random' && prompt.kind === 'list' && mode === 'single') {
          mode = prompt.style === 'quick' ? pick<Mode>(['classic', 'rapid']) : 'classic';
        }
      }
    }
    if (!prompt && !category && this.settings.rankings && mix !== 'quick' && Math.random() < RANK_CHANCE) {
      const ranks = BUILT_IN_PROMPTS.filter((p) => p.kind === 'rank' && this.settings.packs.includes(p.pack!));
      const fresh = ranks.filter((p) => !this.usedPromptIds.has(p.id));
      if (ranks.length) {
        if (!fresh.length) for (const p of ranks) this.usedPromptIds.delete(p.id);
        prompt = pick(fresh.length ? fresh : ranks);
        this.usedPromptIds.add(prompt.id);
      }
    }
    if (!prompt) {
      // Pick a pack first (Everyday counts double), so small packs still come up often.
      const packs = this.settings.packs;
      const bag = packs.flatMap((id) => Array<PackId>(PACK_INFO[id].weight).fill(id));
      const pack = pick(bag);
      const fits = (p: Prompt, strict: boolean) =>
        p.kind === kind && (strict ? p.pack === pack && (!style || p.style === style) : packs.includes(p.pack!));
      let pool = BUILT_IN_PROMPTS.filter((p) => fits(p, true) && !this.usedPromptIds.has(p.id));
      if (!pool.length) {
        // This kind of question has run out in this pack: allow repeats of it.
        for (const p of BUILT_IN_PROMPTS) if (fits(p, true)) this.usedPromptIds.delete(p.id);
        pool = BUILT_IN_PROMPTS.filter((p) => fits(p, true));
      }
      // Nothing of this kind in the pack (e.g. no quick-fire "one" prompts): any of the chosen packs.
      if (!pool.length) pool = BUILT_IN_PROMPTS.filter((p) => fits(p, false) && !this.usedPromptIds.has(p.id));
      if (!pool.length) pool = BUILT_IN_PROMPTS.filter((p) => fits(p, false));
      prompt = pick(pool);
      this.usedPromptIds.add(prompt.id);
    }
    if (prompt.kind === 'rank') mode = 'classic';
    else if (prompt.kind === 'one') mode = 'single';
    else if (prompt.answers && MODE_INFO[mode].answers !== prompt.answers) {
      mode = prompt.answers === 5 ? 'rapid' : 'classic';
    }
    return { prompt, mode };
  }


  private startRound(number: number, pickedBy: PickedBy | null = null) {
    const { prompt, mode } = this.choosePromptAndMode(pickedBy?.category);
    this.resetForRound();
    const seconds = roundSeconds(this.settings.answerSeconds, prompt.style, countFor({ mode, prompt }));
    this.round = {
      number, mode, prompt, seconds,
      double: this.settings.doubleFinal && this.settings.rounds > 1 && number === this.settings.rounds,
      deadline: Date.now() + seconds * 1000,
      partners: mode === 'partner' ? makePartners([...this.players.keys()]) : [],
      subs: [], merges: [], rejected: [], suggestions: [], groups: null, vote: null, lastVote: null, points: null, bonus: null, combos: null, powers: [], sameOrders: null, pickedBy,
      callIt: this.settings.callIt && prompt.kind !== 'rank', calls: null,
      hotSeat: null, hotSeatResult: null,
    };
    this.phase = 'answering';
    this.clearTimers();
    this.answerTimer = setTimeout(() => this.endAnswering(), seconds * 1000 + 400);
    this.changed();
  }

  setAnswers(playerId: string | null, answers: unknown) {
    const p = this.getPlayer(playerId);
    if (this.phase !== 'answering' || !this.round) return;
    if (p.locked) return;
    const count = countFor(this.round);
    const list = Array.isArray(answers) ? answers : [];
    const next = this.round.prompt.kind === 'rank'
      ? cleanRanking(list, this.round.prompt.options!)
      : Array.from({ length: count }, (_, i) => cleanAnswer(String(list[i] ?? ''), MAX_ANSWER_LENGTH));
    if (next.join('\u0000') === p.answers.join('\u0000')) return;
    const before = this.statusOf(p);
    p.answers = next;
    p.lastTypedAt = Date.now();
    // Only broadcast when the visible status changes: once when typing starts, once when it stops.
    if (this.statusOf(p) !== before) this.changed();
    clearTimeout(this.typingTimers.get(p.id));
    this.typingTimers.set(p.id, setTimeout(() => {
      this.typingTimers.delete(p.id);
      if (this.phase === 'answering') this.changed();
    }, TYPING_WINDOW_MS + 50));
  }

  /** "Call it": guess what the biggest pile will be. Can still change after locking in, until answers close. */
  setCall(playerId: string | null, guess: unknown) {
    const p = this.getPlayer(playerId);
    if (this.phase !== 'answering' || !this.round) throw new GameError('Answers are closed.');
    if (!this.round.callIt) throw new GameError('There’s no calling it this round.');
    const next = cleanAnswer(String(guess ?? ''), MAX_ANSWER_LENGTH);
    if (next === p.call) return;
    p.call = next;
    this.changed();
  }

  /** Line up power-ups for this round. They stay secret, and are only used up, when answers close. */
  setPowers(playerId: string | null, input: unknown) {
    const p = this.getPlayer(playerId);
    if (!this.settings.powerUps) throw new GameError('Power-ups are off in this game.');
    if (this.phase !== 'answering' || !this.round) throw new GameError('Power-ups can only be picked while answering.');
    if (this.round.hotSeat) throw new GameError('Power-ups take a break in hot seat rounds.');
    const want = (input ?? {}) as Partial<PowerPicks>;
    const picks = noPicks();
    const chosen = [!!want.allIn, want.jinx != null, want.banker != null].filter(Boolean).length;
    if (chosen > 1) throw new GameError('Only one power-up per round.');
    if (want.allIn) {
      if (p.powersUsed.has('allIn')) throw new GameError('You already used All in.');
      if (this.round.double) throw new GameError('This round is already double points. Save All in.');
      picks.allIn = true;
    }
    if (want.jinx != null) {
      if (p.powersUsed.has('jinx')) throw new GameError('You already used Jinx.');
      const target = String(want.jinx);
      if (target === p.id || !this.players.has(target)) throw new GameError('Pick a friend to jinx.');
      picks.jinx = target;
    }
    if (want.banker != null) {
      if (p.powersUsed.has('banker')) throw new GameError('You already used Banker.');
      const i = Number(want.banker);
      if (!Number.isInteger(i) || i < 0 || i >= countFor(this.round)) throw new GameError('Pick an answer to bank.');
      picks.banker = i;
    }
    p.picks = picks;
    this.changed();
  }

  /**
   * Turn everyone's picks into plays when answers close. Whatever is picked at that moment is used
   * up, even if the player wrote nothing (so All in or an empty bank simply score 0).
   */
  private playPowers(round: Round) {
    round.powers = [];
    if (!this.settings.powerUps) return;
    for (const p of this.players.values()) {
      const { allIn, jinx, banker } = p.picks;
      p.picks = noPicks();
      const play = (power: PowerId, extra: Partial<PowerPlay> = {}) => {
        p.powersUsed.add(power);
        round.powers.push({ playerId: p.id, power, points: null, ...extra });
      };
      if (allIn) play('allIn');
      if (jinx) play('jinx', { targetId: jinx });
      const banked = banker === null ? '' : p.answers[banker] ?? '';
      if (banker !== null) play('banker', banked ? { answer: round.prompt.kind === 'rank' ? rankAnswer(banker, banked) : banked } : {});
    }
  }

  private statusOf(p: Player): PlayerStatus {
    if (p.isBot || p.locked) return 'locked';
    if (Date.now() - p.lastTypedAt < TYPING_WINDOW_MS) return 'typing';
    return p.answers.some(Boolean) ? 'written' : 'idle';
  }

  setLocked(playerId: string | null, locked: boolean, answers?: unknown) {
    const p = this.getPlayer(playerId);
    if (this.phase !== 'answering') throw new GameError('Answers are closed.');
    if (answers !== undefined) {
      p.locked = false;
      this.setAnswers(playerId, answers);
    }
    if (locked && !p.answers.some(Boolean)) {
      throw new GameError(this.round?.prompt.kind === 'rank' ? 'Pick your #1 first.' : 'Write at least one answer first.');
    }
    p.locked = locked;
    this.changed();
    this.checkAllLocked();
  }

  private checkAllLocked() {
    if (this.phase !== 'answering') return;
    const humans = this.connectedHumans();
    if (humans.length > 0 && humans.every((p) => p.locked)) {
      // Small delay so the last "locked in" animation is visible on the TV.
      if (this.answerTimer) clearTimeout(this.answerTimer);
      this.answerTimer = setTimeout(() => this.endAnswering(), 900);
    }
  }

  endAnswering() {
    if (this.phase !== 'answering' || !this.round) return;
    const round = this.round;
    this.clearTimers();
    const count = countFor(round);
    const ranking = round.prompt.kind === 'rank';

    // Practice bots: copy some human answers (so matches happen) and fill the rest with noise.
    const humanAnswers = this.humans().flatMap((p) => p.answers.filter(Boolean));
    const humanOrders = this.humans().map((p) => p.answers).filter((a) => a.length === count);
    for (const bot of this.players.values()) {
      if (!bot.isBot) continue;
      const seatAnswer = round.hotSeat ? this.players.get(round.hotSeat.playerId)?.answers[0] : undefined;
      bot.answers = seatAnswer && Math.random() < 0.5 ? [seatAnswer] : ranking
        ? humanOrders.length && Math.random() < 0.5 ? [...pick(humanOrders)] : shuffle(round.prompt.options!)
        : Array.from({ length: count }, () =>
          humanAnswers.length && Math.random() < 0.6 ? pick(humanAnswers) : pick(BOT_FILLER));
    }

    round.subs = [...this.players.values()]
      .filter((p) => p.answers.some(Boolean))
      .map((p) => ({
        playerId: p.id,
        answers: ranking ? p.answers.map((o, i) => rankAnswer(i, o)) : p.answers.filter(Boolean),
      }));
    this.playPowers(round);
    this.regroup(round);
    round.deadline = null;
    this.phase = 'review';
    this.changed();
  }

  /** Ask the room to merge 2+ piles into one. */
  raiseObjection(playerId: string | null, groupIds: unknown) {
    const round = this.requireReview(playerId);
    const ids = [...new Set(Array.isArray(groupIds) ? groupIds.map(String) : [])];
    if (ids.length < 2) throw new GameError('Pick at least two answers.');
    if (ids.length > MAX_MERGE_PILES) throw new GameError(`You can merge up to ${MAX_MERGE_PILES} answers at once.`);
    const piles = ids.map((id) => round.groups!.find((g) => g.id === id));
    if (piles.some((g) => !g)) throw new GameError('Those answers changed. Try again.');
    this.openVote(playerId!, 'merge', ids, piles.map((g) => g!.label));
  }

  /** Ask the room to undo the merges on a pile, splitting it back into its original spellings. */
  raiseSplit(playerId: string | null, groupId: string) {
    const round = this.requireReview(playerId);
    const pile = round.groups!.find((g) => g.id === groupId);
    if (!pile || pile.variants.length < 2) throw new GameError('That answer was never merged.');
    const labels = pile.variants.map((key) => pile.members.find((m) => normalizeAnswer(m.raw) === key)?.raw ?? key);
    this.openVote(playerId!, 'split', [pile.id], labels);
  }

  private requireReview(playerId: string | null): Round {
    const p = this.getPlayer(playerId);
    const round = this.round;
    if (this.phase !== 'review' || !round?.groups) throw new GameError('You can only object while reviewing answers.');
    if (round.prompt.kind === 'rank') throw new GameError('Rankings can’t be merged: the options are fixed.');
    if (round.vote) throw new GameError('A vote is already happening.');
    if (p.objectionsUsed >= OBJECTIONS_PER_ROUND) throw new GameError('You are out of objections this round.');
    return round;
  }

  private openVote(playerId: string, kind: VoteKind, groupIds: string[], labels: string[]) {
    const p = this.getPlayer(playerId);
    const round = this.round!;
    p.objectionsUsed++;
    round.vote = {
      id: randomUUID().slice(0, 8),
      kind, groupIds, labels,
      byId: p.id,
      votes: new Map([[p.id, true]]),
      eligibleIds: new Set(this.connectedHumans().map((x) => x.id)),
      deadline: Date.now() + VOTE_SECONDS * 1000,
    };
    p.hasVoted = true;
    this.voteTimer = setTimeout(() => this.closeVote(), VOTE_SECONDS * 1000 + 300);
    this.changed();
    this.maybeCloseVote();
  }

  castVote(playerId: string | null, yes: boolean) {
    const p = this.getPlayer(playerId);
    const vote = this.round?.vote;
    if (!vote) throw new GameError('There is no vote right now.');
    if (!vote.eligibleIds.has(p.id)) throw new GameError('You joined after this vote started.');
    vote.votes.set(p.id, !!yes);
    p.hasVoted = true;
    this.changed();
    this.maybeCloseVote();
  }

  private maybeCloseVote() {
    const vote = this.round?.vote;
    if (!vote) return;
    const stillHere = [...vote.eligibleIds].filter((id) => {
      const p = this.players.get(id);
      return p && this.connected(p);
    });
    if (stillHere.every((id) => vote.votes.has(id))) {
      if (this.voteTimer) clearTimeout(this.voteTimer);
      this.voteTimer = setTimeout(() => this.closeVote(), 1200);
    }
  }

  closeVote() {
    const round = this.round;
    const vote = round?.vote;
    if (!round || !vote) return;
    if (this.voteTimer) clearTimeout(this.voteTimer);
    this.voteTimer = null;
    const yes = [...vote.votes.values()].filter(Boolean).length;
    const no = vote.votes.size - yes;
    const passed = yes > no;
    if (passed && vote.kind === 'merge') {
      for (const id of vote.groupIds.slice(1)) round.merges.push([vote.groupIds[0], id]);
    } else if (passed && vote.kind === 'split') {
      const uf = new Merges(round.merges);
      round.merges = round.merges.filter(([a]) => uf.find(a) !== vote.groupIds[0]);
    } else if (!passed && vote.kind === 'merge') {
      round.rejected.push(vote.groupIds);
    }
    this.regroup(round);
    round.lastVote = { id: vote.id, kind: vote.kind, labels: vote.labels, passed, yes, no };
    round.vote = null;
    for (const p of this.players.values()) p.hasVoted = false;
    this.changed();
  }

  private regroup(round: Round) {
    round.groups = buildGroups(round.subs, round.merges, round.mode, round.double ? 2 : 1);
    if (round.hotSeat) {
      // Only the seat's pile scores: +2 for each friend in it.
      const seat = round.hotSeat.playerId;
      round.groups = round.groups.map((g) => ({ ...g, points: g.members.some((m) => m.playerId === seat) && g.members.length > 1 ? HOT_SEAT.guessBonus : 0 }));
    }
    round.suggestions = round.prompt.kind === 'rank' ? [] : suggestMerges(round.groups, round.rejected);
  }

  finishReview() {
    const round = this.round;
    if (this.phase !== 'review' || !round?.groups) throw new GameError('Nothing to score yet.');
    if (round.vote) this.closeVote();
    const ids = [...this.players.keys()];
    if (round.hotSeat) {
      // Bonus round: only the hot seat scoring (no combos, power-ups or awards stats).
      const { points, result } = scoreHotSeat(round.groups, round.hotSeat.playerId, ids);
      round.hotSeatResult = result;
      for (const [id, pts] of Object.entries(points)) {
        const p = this.players.get(id);
        if (p) p.score += pts;
      }
      round.points = points;
      round.bonus = Object.fromEntries(ids.map((id) => [id, 0]));
      this.phase = 'results';
      this.changed();
      return;
    }
    const { points, bonus } = scoreRound(round.groups, ids, round.mode, round.partners);
    recordRound(this.stats, round.groups, ids);
    if (this.settings.combos) {
      const { streaks, result } = scoreCombos(round.groups, ids, this.pairStreaks);
      this.pairStreaks = streaks;
      for (const id of ids) points[id] += result.bonusByPlayer[id];
      round.combos = result;
    } else {
      this.pairStreaks = {};
    }
    if (round.prompt.kind === 'rank') {
      const rankings = [...this.players.values()].filter((p) => p.answers.length).map((p) => ({ playerId: p.id, order: p.answers }));
      const same = scoreSameOrders(rankings, countFor(round), round.double ? 2 : 1);
      round.sameOrders = same.sameOrders;
      for (const [id, b] of Object.entries(same.bonusByPlayer)) if (id in points) points[id] += b;
    }
    if (round.callIt) {
      round.calls = scoreCalls(round.groups, [...this.players.values()].map((p) => ({ playerId: p.id, guess: p.call })));
      for (const c of round.calls) if (c.playerId in points) points[c.playerId] += c.points;
    }
    round.powers = scorePowers(round.groups, round.powers);
    for (const play of round.powers) if (play.playerId in points) points[play.playerId] += play.points ?? 0;
    for (const [id, pts] of Object.entries(points)) {
      const p = this.players.get(id);
      if (p) p.score += pts;
    }
    round.points = points;
    round.bonus = bonus;
    this.phase = 'results';
    this.changed();
  }

  next() {
    if (this.phase === 'picking') return this.autoPick();
    if (this.phase === 'answering') return this.endAnswering();
    if (this.phase === 'review') return this.finishReview();
    if (this.phase !== 'results' || !this.round) throw new GameError('Nothing to advance.');
    if (this.step >= this.plan.length - 1) {
      this.phase = 'final';
      this.recordWin();
      this.changed();
      return;
    }
    this.step++;
    const s = this.plan[this.step];
    // Comeback pick only before normal rounds.
    if (s.kind === 'hot' || !this.openComeback(s.number)) this.startStep();
  }

  /**
   * Comeback pick: the connected player in last place chooses the next category from a few choices.
   * Skipped when it's off, a custom prompt is waiting, everyone is level, or there's nothing to choose from.
   */
  private openComeback(roundNumber: number): boolean {
    if (!this.settings.comeback || this.customQueue.length) return false;
    const humans = this.connectedHumans();
    const low = Math.min(...humans.map((p) => p.score));
    if (humans.length < 2 || humans.every((p) => p.score === low)) return false;
    const categories = [...new Set(this.dealable().map((p) => p.category))];
    if (categories.length < 2) return false;
    const picker = pick(humans.filter((p) => p.score === low));
    this.comeback = {
      playerId: picker.id,
      choices: shuffle(categories).slice(0, COMEBACK.choices),
      deadline: Date.now() + COMEBACK.seconds * 1000,
      roundNumber,
    };
    this.phase = 'picking';
    this.clearTimers();
    this.pickTimer = setTimeout(() => this.autoPick(), COMEBACK.seconds * 1000 + 400);
    this.changed();
    return true;
  }

  /** The player in last place chooses the next category. */
  pickCategory(playerId: string | null, category: unknown) {
    const c = this.comeback;
    if (this.phase !== 'picking' || !c) throw new GameError('There’s nothing to pick right now.');
    if (!playerId || playerId !== c.playerId) throw new GameError('It’s not your pick.');
    if (!c.choices.includes(String(category))) throw new GameError('Pick one of the categories.');
    this.startRound(c.roundNumber, { playerId: c.playerId, category: String(category), random: false });
  }

  /** Time ran out, the host skipped or the picker left: draw one of the choices at random. */
  private autoPick() {
    const c = this.comeback;
    if (this.phase !== 'picking' || !c) return;
    this.startRound(c.roundNumber, { playerId: c.playerId, category: pick(c.choices), random: true });
  }

  /** Adds the finished game to tonight's tally. Everyone tied on top shares the win (no win if nobody scored). */
  private recordWin() {
    const scores = [...this.players.values()].map((p) => p.score);
    const top = Math.max(...scores);
    this.tonight.games++;
    if (!(top > 0)) return;
    for (const p of this.players.values()) {
      if (p.score === top) this.tonight.wins[p.id] = (this.tonight.wins[p.id] ?? 0) + 1;
    }
  }

  skipPrompt() {
    if (this.phase !== 'answering' || !this.round) throw new GameError('You can only skip while answering.');
    if (this.round.hotSeat) this.startStep();
    else this.startRound(this.round.number, this.round.pickedBy);
  }

  backToLobby() {
    this.clearTimers();
    this.phase = 'lobby';
    this.round = null;
    this.comeback = null;
    this.pairStreaks = {};
    for (const p of this.players.values()) p.score = 0;
    this.changed();
  }

  clearTimers() {
    if (this.answerTimer) clearTimeout(this.answerTimer);
    if (this.voteTimer) clearTimeout(this.voteTimer);
    if (this.pickTimer) clearTimeout(this.pickTimer);
    this.answerTimer = this.voteTimer = this.pickTimer = null;
    for (const t of this.typingTimers.values()) clearTimeout(t);
    this.typingTimers.clear();
  }

  // ---------- views ----------

  publicState(): RoomState {
    const vip = this.vipId;
    const round = this.round;
    const players: PublicPlayer[] = [...this.players.values()].map((p) => ({
      id: p.id, name: p.name, color: p.color, face: p.face, score: p.score,
      connected: this.connected(p), isBot: p.isBot, isVip: p.id === vip,
      locked: p.locked, hasAnswers: p.isBot || p.answers.some(Boolean),
      status: this.phase === 'answering' ? this.statusOf(p) : 'idle',
    }));
    const active = players.filter((p) => p.connected);
    return {
      code: this.code,
      phase: this.phase,
      settings: this.settings,
      players,
      customPromptCount: this.customQueue.length,
      hostConnected: this.hostSocketIds.size > 0,
      serverNow: Date.now(),
      awards: this.phase === 'final' ? computeAwards(this.stats, [...this.players.keys()]) : null,
      comeback: this.comeback,
      hotSeatRounds: this.phase === 'lobby'
        ? this.settings.hotSeat * this.humans().length
        : this.plan.filter((s) => s.kind === 'hot').length,
      tonight: { games: this.tonight.games, wins: { ...this.tonight.wins } },
      round: round && {
        number: round.number,
        mode: round.mode,
        answerCount: countFor(round),
        prompt: round.prompt,
        deadline: round.deadline,
        seconds: round.seconds,
        double: round.double,
        lockedCount: active.filter((p) => p.locked).length,
        activeCount: active.length,
        partners: round.partners,
        groups: round.groups,
        vote: round.vote && {
          id: round.vote.id,
          kind: round.vote.kind,
          groupIds: round.vote.groupIds,
          labels: round.vote.labels,
          byId: round.vote.byId,
          yes: [...round.vote.votes.values()].filter(Boolean).length,
          no: [...round.vote.votes.values()].filter((v) => !v).length,
          voterIds: [...round.vote.votes.keys()],
          eligible: round.vote.eligibleIds.size,
          deadline: round.vote.deadline,
        },
        lastVote: round.lastVote,
        suggestions: round.vote ? [] : round.suggestions,
        pointsByPlayer: round.points,
        bonusByPlayer: round.bonus,
        combos: round.combos,
        powers: round.powers,
        sameOrders: round.sameOrders,
        pickedBy: round.pickedBy,
        callIt: round.callIt,
        calls: round.calls,
        hotSeat: round.hotSeat,
        hotSeatResult: round.hotSeatResult,
        last: this.step >= this.plan.length - 1,
      },
    };
  }

  youState(playerId: string): YouState | null {
    const p = this.players.get(playerId);
    if (!p) return null;
    const team = this.round?.partners.find((t) => t.includes(p.id)) ?? [];
    return {
      id: p.id,
      answers: p.answers,
      locked: p.locked,
      partnerIds: team.filter((x) => x !== p.id),
      objectionsLeft: OBJECTIONS_PER_ROUND - p.objectionsUsed,
      hasVoted: !!this.round?.vote?.votes.has(p.id),
      powersLeft: this.settings.powerUps ? POWER_IDS.filter((id) => !p.powersUsed.has(id)) : [],
      picks: p.picks,
      call: p.call,
    };
  }

  tokenFor(playerId: string) {
    return this.players.get(playerId)?.token ?? '';
  }

  hasPlayer(playerId: string) {
    return this.players.has(playerId);
  }
}
