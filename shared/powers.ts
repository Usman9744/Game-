import { normalizeAnswer } from './scoring';
import { POWER, type AnswerGroup, type PowerPlay } from './types';

/**
 * Work out what each power-up earned, given the final piles.
 * All in: your answer points again. Jinx: +2 if the target matched nobody (writing nothing counts).
 * Banker: +2 if the banked answer is in a pile with someone else, -1 if not, 0 if nothing was banked.
 */
export function scorePowers(groups: AnswerGroup[], plays: PowerPlay[]): PowerPlay[] {
  const pilesOf = (id: string) => groups.filter((g) => g.members.some((m) => m.playerId === id));
  return plays.map((play) => {
    let points = 0;
    if (play.power === 'allIn') {
      points = pilesOf(play.playerId).reduce((sum, g) => sum + g.points, 0);
    } else if (play.power === 'jinx') {
      const target = pilesOf(play.targetId ?? '');
      points = target.every((g) => g.members.length < 2) ? POWER.jinxBonus : 0;
    } else if (play.answer) {
      const key = normalizeAnswer(play.answer ?? '');
      const pile = pilesOf(play.playerId).find((g) => g.variants.includes(key));
      points = pile ? (pile.members.length >= 2 ? POWER.bankerWin : -POWER.bankerLoss) : 0;
    }
    // Banker with no answer written: 0.
    return { ...play, points };
  });
}
