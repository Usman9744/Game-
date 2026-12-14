import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { pointsForPile } from '../../shared/scoring';

let room: Room | undefined;
afterEach(() => room?.clearTimers());

/** Play every round with Ana and Bo matching ("tea") and Cy alone; return each round's points for Ana. */
function play(settings: Parameters<Room['updateSettings']>[0]) {
  room = new Room('TEST', () => {});
  room.updateSettings({ mode: 'classic', combos: false, rankings: false, hotSeat: 0, comeback: false, ...settings });
  const id: Record<string, string> = {};
  for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
  room.start();
  const ana: number[] = [];
  const doubles: boolean[] = [];
  while (room.publicState().phase !== 'final') {
    doubles.push(room.publicState().round!.double);
    room.setAnswers(id.Ana, ['tea', 'a', 'b']);
    room.setAnswers(id.Bo, ['tea', 'c', 'd']);
    room.setAnswers(id.Cy, ['e', 'f', 'g']);
    room.endAnswering();
    room.finishReview();
    ana.push(room.publicState().round!.pointsByPlayer![id.Ana]);
    room.next();
  }
  return { ana, doubles, total: room.publicState().players.find((p) => p.name === 'Ana')!.score };
}

describe('double-points final round', () => {
  it('doubles pile points', () => {
    expect(pointsForPile(2, 'classic', 2)).toBe(4);
    expect(pointsForPile(3, 'single', 2)).toBe(12);
    expect(pointsForPile(1, 'classic', 2)).toBe(0);
  });

  it('only the last round is worth double', () => {
    const { ana, doubles, total } = play({ rounds: 3 });
    expect(doubles).toEqual([false, false, true]);
    expect(ana).toEqual([2, 2, 4]);
    expect(total).toBe(8);
  });

  it('can be switched off, and a one-round game is never doubled', () => {
    expect(play({ rounds: 3, doubleFinal: false }).ana).toEqual([2, 2, 2]);
    expect(play({ rounds: 1 }).doubles).toEqual([false]);
  });

  it('streak bonuses are added on top, not doubled', () => {
    // Round 2 is the final: pile 2 x 2 = 4, plus a +1 streak (round 1 + round 2 in a row).
    expect(play({ rounds: 2, combos: true }).ana).toEqual([2, 5]);
  });
});
