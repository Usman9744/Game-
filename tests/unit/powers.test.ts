import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { scorePowers } from '../../shared/powers';
import { buildGroups } from '../../shared/scoring';
import type { PowerPlay } from '../../shared/types';

const groups = (answers: Record<string, string[]>, multiplier = 1) =>
  buildGroups(Object.entries(answers).map(([playerId, a]) => ({ playerId, answers: a })), [], 'classic', multiplier);
const play = (p: Partial<PowerPlay> & Pick<PowerPlay, 'playerId' | 'power'>): PowerPlay => ({ points: null, ...p });

describe('scorePowers', () => {
  const g = groups({ ana: ['tea', 'cake', 'x'], bo: ['tea', 'cake', 'y'], cy: ['tea', 'z', 'w'] });

  it('All in pays your answer points again', () => {
    // ana: tea (3 players) = 3, cake (2) = 2, x = 0
    expect(scorePowers(g, [play({ playerId: 'ana', power: 'allIn' })])[0].points).toBe(5);
    // stacks with the double final round: piles are already worth double
    expect(scorePowers(groups({ ana: ['tea'], bo: ['tea'], cy: ['x'] }, 2), [play({ playerId: 'ana', power: 'allIn' })])[0].points).toBe(4);
  });

  it('Jinx pays +2 only when the target matched nobody', () => {
    const lonely = groups({ ana: ['tea'], bo: ['tea'], cy: ['x'] });
    expect(scorePowers(lonely, [play({ playerId: 'ana', power: 'jinx', targetId: 'cy' })])[0].points).toBe(2);
    expect(scorePowers(lonely, [play({ playerId: 'cy', power: 'jinx', targetId: 'bo' })])[0].points).toBe(0);
  });

  it('Banker pays +2 when matched and costs 1 when not, matching spellings and aliases', () => {
    const [win, lose, alias] = scorePowers(groups({ ana: ['Tea!', 'x'], bo: ['tea'], cy: ['Chaye'], dan: ['chai'] }), [
      play({ playerId: 'ana', power: 'banker', answer: 'Tea!' }),
      play({ playerId: 'ana', power: 'banker', answer: 'x' }),
      play({ playerId: 'cy', power: 'banker', answer: 'Chaye' }),
    ]);
    expect([win.points, lose.points, alias.points]).toEqual([2, -1, 2]);
  });
});

describe('power-ups in a game', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function setup(settings = {}) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'classic', rounds: 3, combos: false, doubleFinal: false, ...settings });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    room.start();
    return id;
  }
  const answer = (r: Room, id: Record<string, string>, a: Record<string, string[]>) => {
    for (const [name, list] of Object.entries(a)) r.setAnswers(id[name], list);
    r.endAnswering();
  };

  it('everyone starts with all three, picks stay secret, and each is used once', () => {
    const id = setup();
    expect(room!.youState(id.Ana)!.powersLeft).toEqual(['allIn', 'jinx', 'banker']);
    room!.setPowers(id.Ana, { allIn: true, jinx: id.Cy, banker: 0 });
    expect(room!.publicState().round!.powers).toEqual([]); // nothing public while answering
    answer(room!, id, { Ana: ['tea', 'cake', 'a'], Bo: ['tea', 'cake', 'b'], Cy: ['x', 'y', 'z'] });
    expect(room!.publicState().round!.powers.map((p) => p.power)).toEqual(['allIn', 'jinx', 'banker']);
    room!.finishReview();
    // piles: tea 2 + cake 2 = 4, all in +4, jinx on Cy (matched nobody) +2, banked "tea" +2
    expect(room!.publicState().round!.pointsByPlayer![id.Ana]).toBe(12);
    expect(room!.youState(id.Ana)!.powersLeft).toEqual([]);
    room!.next();
    expect(() => room!.setPowers(id.Ana, { allIn: true })).toThrow(/already used All in/);
  });

  it('a failed bank can lose a point', () => {
    const id = setup();
    room!.setPowers(id.Cy, { banker: 1 });
    answer(room!, id, { Ana: ['tea'], Bo: ['tea'], Cy: ['tea', 'lonely'] });
    room!.finishReview();
    expect(room!.publicState().round!.pointsByPlayer![id.Cy]).toBe(3 - 1);
  });

  it('keeps power-ups for players who wrote nothing, and ignores a jinx on someone who wrote nothing', () => {
    const id = setup();
    room!.setPowers(id.Ana, { allIn: true });
    room!.setPowers(id.Bo, { jinx: id.Ana });
    answer(room!, id, { Bo: ['tea'], Cy: ['tea'] });
    expect(room!.publicState().round!.powers).toEqual([]);
    expect(room!.youState(id.Ana)!.powersLeft).toHaveLength(3);
    expect(room!.youState(id.Bo)!.powersLeft).toHaveLength(3);
  });

  it('rejects bad picks and is unavailable when switched off', () => {
    const id = setup();
    expect(() => room!.setPowers(id.Ana, { jinx: id.Ana })).toThrow(/friend/);
    expect(() => room!.setPowers(id.Ana, { banker: 3 })).toThrow(/answer to bank/);
    room!.backToLobby();
    room!.updateSettings({ powerUps: false });
    room!.start();
    expect(room!.youState(id.Ana)!.powersLeft).toEqual([]);
    expect(() => room!.setPowers(id.Ana, { allIn: true })).toThrow(/off/);
  });

  it('skipping a question does not use up picks, and a new game refills them', () => {
    const id = setup();
    room!.setPowers(id.Ana, { allIn: true });
    room!.skipPrompt();
    expect(room!.youState(id.Ana)!.picks.allIn).toBe(false);
    room!.setPowers(id.Ana, { allIn: true });
    answer(room!, id, { Ana: ['tea'], Bo: ['tea'], Cy: ['x'] });
    expect(room!.youState(id.Ana)!.powersLeft).toEqual(['jinx', 'banker']);
    room!.backToLobby();
    room!.start();
    expect(room!.youState(id.Ana)!.powersLeft).toEqual(['allIn', 'jinx', 'banker']);
  });
});
