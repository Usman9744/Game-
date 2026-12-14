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
  });

  it('Jinx pays +2 only when the target matched nobody', () => {
    const lonely = groups({ ana: ['tea'], bo: ['tea'], cy: ['x'] });
    expect(scorePowers(lonely, [play({ playerId: 'ana', power: 'jinx', targetId: 'cy' })])[0].points).toBe(2);
    expect(scorePowers(lonely, [play({ playerId: 'cy', power: 'jinx', targetId: 'bo' })])[0].points).toBe(0);
    // writing nothing counts as matching nobody
    expect(scorePowers(lonely, [play({ playerId: 'ana', power: 'jinx', targetId: 'dan' })])[0].points).toBe(2);
  });

  it('Banker pays +2 when matched and costs 1 when not, matching spellings and aliases', () => {
    const [win, lose, alias] = scorePowers(groups({ ana: ['Tea!', 'x'], bo: ['tea'], cy: ['Chaye'], dan: ['chai'] }), [
      play({ playerId: 'ana', power: 'banker', answer: 'Tea!' }),
      play({ playerId: 'ana', power: 'banker', answer: 'x' }),
      play({ playerId: 'cy', power: 'banker', answer: 'Chaye' }),
    ]);
    expect([win.points, lose.points, alias.points]).toEqual([2, -1, 2]);
    expect(scorePowers(g, [play({ playerId: 'ana', power: 'banker' })])[0].points).toBe(0); // nothing banked
  });
});

describe('power-ups in a game', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function setup(settings = {}) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'classic', rounds: 3, combos: false, doubleFinal: false, rankings: false, hotSeat: 0, comeback: false, ...settings });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    room.start();
    return id;
  }
  const answer = (r: Room, id: Record<string, string>, a: Record<string, string[]>) => {
    for (const [name, list] of Object.entries(a)) r.setAnswers(id[name], list);
    r.endAnswering();
  };

  it('everyone starts with all three, one per round, picks stay secret, and each is used once', () => {
    const id = setup();
    expect(room!.youState(id.Ana)!.powersLeft).toEqual(['allIn', 'jinx', 'banker']);
    expect(() => room!.setPowers(id.Ana, { allIn: true, jinx: id.Cy })).toThrow(/one power-up per round/);
    room!.setPowers(id.Ana, { banker: 0 });
    room!.setPowers(id.Ana, { allIn: true }); // changing your mind swaps it
    room!.setPowers(id.Bo, { jinx: id.Cy });
    expect(room!.publicState().round!.powers).toEqual([]); // nothing public while answering
    answer(room!, id, { Ana: ['tea', 'cake', 'a'], Bo: ['tea', 'cake', 'b'], Cy: ['x', 'y', 'z'] });
    expect(room!.publicState().round!.powers.map((p) => p.power)).toEqual(['allIn', 'jinx']);
    room!.finishReview();
    const pts = room!.publicState().round!.pointsByPlayer!;
    expect(pts[id.Ana]).toBe(4 + 4); // tea 2 + cake 2, all in +4
    expect(pts[id.Bo]).toBe(4 + 2); // jinx on Cy, who matched nobody
    expect(room!.youState(id.Ana)!.powersLeft).toEqual(['jinx', 'banker']);
    room!.next();
    expect(() => room!.setPowers(id.Ana, { allIn: true })).toThrow(/already used All in/);
  });

  it('All in is not allowed on the double final round', () => {
    const id = setup({ rounds: 2, doubleFinal: true });
    room!.setPowers(id.Ana, { allIn: true }); // fine in round 1
    room!.setPowers(id.Ana, {});
    answer(room!, id, { Ana: ['tea'], Bo: ['tea'], Cy: ['x'] });
    room!.finishReview();
    room!.next();
    expect(room!.publicState().round!.double).toBe(true);
    expect(() => room!.setPowers(id.Ana, { allIn: true })).toThrow(/already double/);
    room!.setPowers(id.Ana, { jinx: id.Bo });
  });

  it('a failed bank can lose a point', () => {
    const id = setup();
    room!.setPowers(id.Cy, { banker: 1 });
    answer(room!, id, { Ana: ['tea'], Bo: ['tea'], Cy: ['tea', 'lonely'] });
    room!.finishReview();
    expect(room!.publicState().round!.pointsByPlayer![id.Cy]).toBe(3 - 1);
  });

  it('use it or lose it: a pick is spent when time runs out, even with no answers written', () => {
    const id = setup();
    room!.setPowers(id.Ana, { allIn: true });
    room!.setPowers(id.Bo, { jinx: id.Ana });
    room!.setPowers(id.Cy, { banker: 2 });
    answer(room!, id, { Bo: ['tea'], Cy: ['tea'] });
    room!.finishReview();
    const plays = Object.fromEntries(room!.publicState().round!.powers.map((p) => [p.power, p.points]));
    expect(plays).toEqual({ allIn: 0, jinx: 2, banker: 0 }); // Ana wrote nothing, so Bo's jinx lands
    for (const name of ['Ana', 'Bo', 'Cy']) expect(room!.youState(id[name])!.powersLeft).toHaveLength(2);
    room!.next();
    expect(() => room!.setPowers(id.Ana, { allIn: true })).toThrow(/already used/);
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
