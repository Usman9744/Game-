import { normalizeAnswer } from './scoring';
import { CALL_IT, type AnswerGroup, type CallResult } from './types';

/**
 * Score everyone's "Call it" guesses. The biggest pile is the one with the most players (2 or more);
 * if several tie for biggest, a guess matching any of them counts. A guess matches a pile when it
 * would have landed in it as an answer (same spelling rules and spelling buddies, plus any merges).
 */
export function scoreCalls(groups: AnswerGroup[], calls: Array<{ playerId: string; guess: string }>): CallResult[] {
  const top = Math.max(0, ...groups.map((g) => g.members.length));
  const biggest = top >= 2 ? groups.filter((g) => g.members.length === top) : [];
  return calls
    .filter((c) => c.guess.trim())
    .map(({ playerId, guess }) => {
      const key = normalizeAnswer(guess);
      const pile = biggest.find((g) => g.variants.includes(key));
      return { playerId, guess, hit: !!pile, pileId: pile?.id ?? null, points: pile ? CALL_IT.bonus : 0 };
    });
}
