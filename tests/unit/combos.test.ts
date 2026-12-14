import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { pairKey, scoreCombos } from '../../shared/combos';
import { buildGroups } from '../../shared/scoring';

const ids = ['ana', 'bo', 'cy'];
const groups = (answers: Record<string, string[]>) =>
  buildGroups(Object.entries(answers).map(([playerId, a]) => ({ playerId, answers: a })), [], 'classic');

describe('scoreCombos', () => {
  it('a first match starts a streak but pays nothing yet', () => {
    const { streaks, result } = scoreCombos(groups({ ana: ['tea'], bo: ['tea'], cy: ['milk'] }), ids, {});
    expect(streaks).toEqual({ [pairKey('ana', 'bo')]: 1 });
    expect(result.streaks).toEqual([]);
  });

  it('pays +1, +2, then +3 for 2, 3 and 4+ rounds in a row', () => {
    const g = groups({ ana: ['tea'], bo: ['tea'], cy: ['milk'] });
    let streaks: Record<string, number> = {};
    const bonuses: number[] = [];
    for (let round = 0; round < 6; round++) {
      const out = scoreCombos(g, ids, streaks);
      streaks = out.streaks;
      bonuses.push(out.result.streaks[0]?.bonus ?? 0);
    }
    expect(bonuses).toEqual([0, 1, 2, 3, 3, 3]);
  });

  it('a round without a match breaks the streak', () => {
    let { streaks } = scoreCombos(groups({ ana: ['tea'], bo: ['tea'], cy: ['x'] }), ids, {});
    ({ streaks } = scoreCombos(groups({ ana: ['tea'], bo: ['tea'], cy: ['x'] }), ids, streaks));
    expect(streaks[pairKey('ana', 'bo')]).toBe(2);
    ({ streaks } = scoreCombos(groups({ ana: ['tea'], bo: ['coffee'], cy: ['x'] }), ids, streaks));
    expect(streaks[pairKey('ana', 'bo')]).toBeUndefined();
  });

  it('every pair in a shared pile builds its own streak', () => {
    const g = groups({ ana: ['tea'], bo: ['tea'], cy: ['tea'] });
    const first = scoreCombos(g, ids, {});
    const { result } = scoreCombos(g, ids, first.streaks);
    expect(result.streaks).toHaveLength(3);
    expect(result.bonusByPlayer).toEqual({ ana: 2, bo: 2, cy: 2 }); // two streaks of +1 each, no hive mind (tie)
  });

  it('hive mind goes to the single player with the most matched answers, and nobody on a tie', () => {
    const clear = scoreCombos(groups({ ana: ['tea', 'milk'], bo: ['tea', 'x'], cy: ['milk', 'y'] }), ids, {});
    expect(clear.result.hiveMind).toEqual({ playerId: 'ana', matches: 2, bonus: 1 });
    expect(clear.result.bonusByPlayer.ana).toBe(1);
    const tie = scoreCombos(groups({ ana: ['tea'], bo: ['tea'], cy: ['milk'] }), ids, {});
    expect(tie.result.hiveMind).toBeNull();
    const none = scoreCombos(groups({ ana: ['a'], bo: ['b'], cy: ['c'] }), ids, {});
    expect(none.result.hiveMind).toBeNull();
  });
});

describe('combos in a game', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function play(combos: boolean, rounds: Array<Record<string, string>>) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'single', rounds: rounds.length, combos, doubleFinal: false, rankings: false, hotSeat: 0, comeback: false });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    room.start();
    const points: Array<Record<string, number>> = [];
    for (const answers of rounds) {
      for (const [name, a] of Object.entries(answers)) room.setAnswers(id[name], [a]);
      room.endAnswering();
      room.finishReview();
      const r = room.publicState().round!;
      points.push(Object.fromEntries(Object.entries(id).map(([name, pid]) => [name, r.pointsByPlayer![pid]])));
      if (room.publicState().phase === 'results' && r.number < rounds.length) room.next();
    }
    return { points, scores: Object.fromEntries(room.publicState().players.map((p) => [p.name, p.score])) };
  }

  const same = { Ana: 'tea', Bo: 'tea', Cy: 'milk' };

  it('adds streak bonuses to round points and totals', () => {
    // Single Shot: a pair scores 2 x 2 = 4 each. Round 2 adds the +1 streak, round 3 the +2 streak.
    const { points, scores } = play(true, [same, same, same]);
    expect(points.map((p) => p.Ana)).toEqual([4, 5, 6]);
    expect(points.map((p) => p.Cy)).toEqual([0, 0, 0]);
    expect(scores).toMatchObject({ Ana: 15, Bo: 15, Cy: 0 });
  });

  it('can be switched off in the lobby', () => {
    const { points } = play(false, [same, same, same]);
    expect(points.map((p) => p.Ana)).toEqual([4, 4, 4]);
  });

  it('starts fresh in a new game', () => {
    play(true, [same, same]); // Ana and Bo are on a 2-round streak
    room!.next(); // to the final screen
    room!.start();
    const id = Object.fromEntries(room!.publicState().players.map((p) => [p.name, p.id]));
    for (const [name, a] of Object.entries(same)) room!.setAnswers(id[name], [a]);
    room!.endAnswering();
    room!.finishReview();
    const r = room!.publicState().round!;
    expect(r.pointsByPlayer![id.Ana]).toBe(4); // no carried-over streak bonus
    expect(r.combos!.streaks).toEqual([]);
  });
});
