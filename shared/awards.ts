import { pairKey } from './combos';
import type { AnswerGroup, Award } from './types';

/** Running totals for one game, used for the end-of-game awards. */
export interface GameStats {
  /** Pair key -> answers the two shared over the game. */
  pairShared: Record<string, number>;
  /** Player -> answers that matched at least one other player. */
  matched: Record<string, number>;
  /** Player -> answers nobody else wrote. */
  lone: Record<string, number>;
  /** Player -> objection and split votes called. */
  objections: Record<string, number>;
  /** Pair key -> rounds in a row matched, up to the latest round. */
  run: Record<string, number>;
  bestStreak: { players: [string, string]; rounds: number } | null;
}

export const newStats = (): GameStats => ({ pairShared: {}, matched: {}, lone: {}, objections: {}, run: {}, bestStreak: null });

const add = (map: Record<string, number>, key: string, n = 1) => { map[key] = (map[key] ?? 0) + n; };

/** Fold one scored round into the totals. */
export function recordRound(stats: GameStats, groups: AnswerGroup[], playerIds: string[]) {
  const inGame = new Set(playerIds);
  const pairsThisRound = new Set<string>();
  for (const g of groups) {
    const ids = [...new Set(g.members.map((m) => m.playerId))].filter((id) => inGame.has(id));
    if (ids.length === 1) add(stats.lone, ids[0]);
    if (ids.length < 2) continue;
    for (const id of ids) add(stats.matched, id);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const key = pairKey(ids[i], ids[j]);
        add(stats.pairShared, key);
        pairsThisRound.add(key);
      }
    }
  }
  const run: Record<string, number> = {};
  for (const key of pairsThisRound) {
    run[key] = (stats.run[key] ?? 0) + 1;
    if (run[key] >= 2 && run[key] > (stats.bestStreak?.rounds ?? 0)) {
      stats.bestStreak = { players: key.split('|') as [string, string], rounds: run[key] };
    }
  }
  stats.run = run;
}

/** Everyone with the top value (above zero). Empty when nobody scored or when every player is tied. */
function leaders(values: Record<string, number>, playerIds: string[]): string[] {
  const best = Math.max(0, ...playerIds.map((id) => values[id] ?? 0));
  if (best === 0) return [];
  const top = playerIds.filter((id) => (values[id] ?? 0) === best);
  return top.length === playerIds.length && top.length > 1 ? [] : top;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function computeAwards(stats: GameStats, playerIds: string[]): Award[] {
  const awards: Award[] = [];
  const inGame = new Set(playerIds);

  // Best duo: a single clear top pair.
  const pairs = Object.entries(stats.pairShared)
    .filter(([key]) => key.split('|').every((id) => inGame.has(id)))
    .sort((a, b) => b[1] - a[1]);
  if (pairs.length && (pairs.length === 1 || pairs[0][1] > pairs[1][1])) {
    const [key, n] = pairs[0];
    awards.push({ id: 'duo', emoji: '👯', title: 'Best duo', detail: `${plural(n, 'answer')} in common`, playerIds: key.split('|') });
  }

  const streak = stats.bestStreak;
  if (streak && streak.players.every((id) => inGame.has(id))) {
    awards.push({ id: 'streak', emoji: '🔥', title: 'Longest streak', detail: `${streak.rounds} rounds in a row`, playerIds: [...streak.players] });
  }

  const single: Array<[Award['id'], string, string, Record<string, number>, (n: number) => string]> = [
    ['predictable', '🔮', 'Most predictable', stats.matched, (n) => plural(n, 'matched answer')],
    ['lone', '🐺', 'Lone wolf', stats.lone, (n) => `${plural(n, 'answer')} nobody else wrote`],
    ['objector', '🙋', 'Biggest objector', stats.objections, (n) => `${plural(n, 'vote')} called`],
  ];
  for (const [id, emoji, title, values, describe] of single) {
    const top = leaders(values, playerIds);
    if (top.length) awards.push({ id, emoji, title, detail: describe(values[top[0]]), playerIds: top });
  }
  return awards;
}
