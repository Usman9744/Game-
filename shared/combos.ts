import type { AnswerGroup, ComboResult, StreakInfo } from './types';

export const COMBO = {
  /** Streak bonus each = rounds in a row - 1, capped here: 2 in a row +1, 3 in a row +2, 4+ in a row +3. */
  maxStreakBonus: 3,
  /** The one player who matched the most answers this round. */
  hiveMindBonus: 1,
} as const;

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Streaks and hive mind for one scored round.
 * `previous` maps pair keys to how many rounds in a row that pair has matched up to last round.
 * Returns the updated streak map (pairs that didn't match this round are dropped) and the bonuses.
 */
export function scoreCombos(
  groups: AnswerGroup[],
  playerIds: string[],
  previous: Record<string, number>,
): { streaks: Record<string, number>; result: ComboResult } {
  const inGame = new Set(playerIds);
  const matchedPairs = new Set<string>();
  const matches: Record<string, number> = {};
  for (const id of playerIds) matches[id] = 0;

  for (const g of groups) {
    const ids = [...new Set(g.members.map((m) => m.playerId))].filter((id) => inGame.has(id));
    if (ids.length < 2) continue;
    for (const id of ids) matches[id] += ids.length - 1;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) matchedPairs.add(pairKey(ids[i], ids[j]));
  }

  const bonusByPlayer: Record<string, number> = {};
  for (const id of playerIds) bonusByPlayer[id] = 0;
  const streaks: Record<string, number> = {};
  const list: StreakInfo[] = [];
  for (const key of matchedPairs) {
    const rounds = (previous[key] ?? 0) + 1;
    streaks[key] = rounds;
    if (rounds < 2) continue;
    const bonus = Math.min(rounds - 1, COMBO.maxStreakBonus);
    const [a, b] = key.split('|') as [string, string];
    bonusByPlayer[a] += bonus;
    bonusByPlayer[b] += bonus;
    list.push({ players: [a, b], rounds, bonus });
  }
  list.sort((x, y) => y.rounds - x.rounds);

  // Hive mind: a single clear leader in matched answers (no award on a tie).
  const best = Math.max(0, ...Object.values(matches));
  const leaders = playerIds.filter((id) => matches[id] === best);
  const hiveMind = best > 0 && leaders.length === 1 ? { playerId: leaders[0], matches: best, bonus: COMBO.hiveMindBonus } : null;
  if (hiveMind) bonusByPlayer[hiveMind.playerId] += hiveMind.bonus;

  return { streaks, result: { streaks: list, hiveMind, bonusByPlayer } };
}
