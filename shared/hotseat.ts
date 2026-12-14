import { HOT_SEAT, type AnswerGroup, type HotSeatResult } from './types';

/** One step of a game: a normal round, or a hot seat bonus round for one player. */
export type Step =
  | { kind: 'normal'; number: number }
  | { kind: 'hot'; playerId: string; turn: number; of: number; after: number };

/**
 * Lay out the game: `rounds` normal rounds with the hot seat rounds spread evenly in the gaps between
 * them (never after the last normal round, which may be the double final; a one-round game puts them
 * after it). Each player gets `turns` turns; nobody gets a second turn before everyone has had one,
 * and nobody sits twice in a row.
 */
export function planGame(rounds: number, seatIds: string[], turns: number, rand: () => number = Math.random): Step[] {
  const order: string[] = [];
  for (let t = 0; t < turns && seatIds.length; t++) {
    let cycle = shuffle(seatIds, rand);
    if (cycle.length > 1 && cycle[0] === order[order.length - 1]) cycle = [...cycle.slice(1), cycle[0]];
    order.push(...cycle);
  }
  const gaps = Math.max(1, rounds - 1);
  const steps: Step[] = [];
  let next = 0;
  for (let n = 1; n <= rounds; n++) {
    steps.push({ kind: 'normal', number: n });
    if (n > gaps) continue;
    const until = Math.floor((n * order.length) / gaps);
    for (; next < until; next++) steps.push({ kind: 'hot', playerId: order[next], turn: next + 1, of: order.length, after: n });
  }
  return steps;
}

function shuffle<T>(arr: readonly T[], rand: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Score a hot seat round. Friends in the seat's pile guessed right (+2 each). The player in the seat
 * gets +2 when at least half of the friends who guessed got it (2 guessers: 1 is enough).
 */
export function scoreHotSeat(groups: AnswerGroup[], seatId: string, playerIds: string[]): { points: Record<string, number>; result: HotSeatResult } {
  const points: Record<string, number> = Object.fromEntries(playerIds.map((id) => [id, 0]));
  const pile = groups.find((g) => g.members.some((m) => m.playerId === seatId)) ?? null;
  const guessers = new Set(groups.flatMap((g) => g.members.map((m) => m.playerId)).filter((id) => id !== seatId));
  const correct = pile ? pile.members.map((m) => m.playerId).filter((id) => id !== seatId) : [];
  for (const id of correct) if (id in points) points[id] += HOT_SEAT.guessBonus;
  const needed = Math.ceil(guessers.size / 2);
  const seatPoints = pile && guessers.size > 0 && correct.length >= needed ? HOT_SEAT.seatBonus : 0;
  if (seatId in points) points[seatId] += seatPoints;
  return {
    points,
    result: {
      answer: pile?.members.find((m) => m.playerId === seatId)?.raw ?? null,
      pileId: pile?.id ?? null,
      correct,
      guessers: guessers.size,
      needed,
      seatPoints,
    },
  };
}
