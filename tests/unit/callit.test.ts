import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { scoreCalls } from '../../shared/callit';
import { buildGroups } from '../../shared/scoring';
import { CALL_IT, type Settings } from '../../shared/types';

const piles = (answers: Record<string, string[]>) =>
  buildGroups(Object.entries(answers).map(([playerId, a]) => ({ playerId, answers: a })), [], 'classic');

describe('scoreCalls', () => {
  it('a guess matching the biggest pile scores, spelling rules included', () => {
    const g = piles({ a: ['Pizza', 'tea'], b: ['pizza!', 'tea'], c: ['PIZZA', 'milk'], d: ['x'] });
    const r = scoreCalls(g, [{ playerId: 'a', guess: ' piz-za ' }, { playerId: 'b', guess: 'tea' }, { playerId: 'c', guess: 'pizzas' }, { playerId: 'd', guess: '' }]);
    expect(r).toEqual([
      { playerId: 'a', guess: ' piz-za ', hit: true, pileId: 'pizza', points: CALL_IT.bonus },
      { playerId: 'b', guess: 'tea', hit: false, pileId: null, points: 0 }, // second biggest
      { playerId: 'c', guess: 'pizzas', hit: false, pileId: null, points: 0 }, // a plural isn't auto-matched
    ]); // d made no call
  });

  it('ties for biggest: either pile counts; no pile of 2+: nobody can be right', () => {
    const g = piles({ a: ['tea', 'cake'], b: ['tea', 'cake'], c: ['milk'] });
    expect(scoreCalls(g, [{ playerId: 'a', guess: 'cake' }, { playerId: 'b', guess: 'tea' }]).map((c) => c.hit)).toEqual([true, true]);
    const lonely = piles({ a: ['x'], b: ['y'], c: ['z'] });
    expect(scoreCalls(lonely, [{ playerId: 'a', guess: 'x' }])[0].hit).toBe(false);
  });

  it('uses spelling buddies and merges', () => {
    const g = buildGroups([{ playerId: 'a', answers: ['chai'] }, { playerId: 'b', answers: ['chai'] }, { playerId: 'c', answers: ['tea'] }], [['chai', 'tea']], 'classic');
    expect(scoreCalls(g, [{ playerId: 'a', guess: 'chaye' }, { playerId: 'b', guess: 'Tea' }]).map((c) => c.hit)).toEqual([true, true]);
  });
});

describe('Call it in a game', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function setup(settings: Partial<Settings> = {}) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'single', rounds: 2, rankings: false, hotSeat: 0, combos: false, powerUps: false, comeback: false, doubleFinal: false, callIt: true, ...settings });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    room.start();
    return id;
  }

  it('is off by default', () => {
    room = new Room('TEST', () => {});
    expect(room.publicState().settings.callIt).toBe(false);
  });

  it('guesses stay secret until scored, can change after locking in, and add +2', () => {
    const id = setup();
    expect(room!.publicState().round!.callIt).toBe(true);
    room!.setAnswers(id.Ana, ['tea']); room!.setAnswers(id.Bo, ['tea']); room!.setAnswers(id.Cy, ['milk']);
    room!.setLocked(id.Ana, true);
    room!.setCall(id.Ana, 'milk');
    room!.setCall(id.Ana, 'Tea'); // changed their mind after locking in
    room!.setCall(id.Cy, 'tea');
    expect(room!.youState(id.Ana)!.call).toBe('Tea');
    expect(JSON.stringify(room!.publicState())).not.toContain('"Tea"');
    room!.endAnswering();
    expect(room!.publicState().round!.calls).toBeNull();
    expect(() => room!.setCall(id.Bo, 'tea')).toThrow('Answers are closed');
    room!.finishReview();
    const r = room!.publicState().round!;
    expect(r.calls).toEqual([
      { playerId: id.Ana, guess: 'Tea', hit: true, pileId: 'tea', points: CALL_IT.bonus },
      { playerId: id.Cy, guess: 'tea', hit: true, pileId: 'tea', points: CALL_IT.bonus },
    ]);
    // Single Shot: tea pile is worth 2 × 2 = 4.
    expect(r.pointsByPlayer).toEqual({ [id.Ana]: 4 + CALL_IT.bonus, [id.Bo]: 4, [id.Cy]: CALL_IT.bonus });
    room!.next();
    expect(room!.youState(id.Ana)!.call).toBe(''); // fresh each round
  });

  it('is not doubled on the double final round, and is closed when off or on rankings', () => {
    const id = setup({ rounds: 1, doubleFinal: true });
    room!.setAnswers(id.Ana, ['tea']); room!.setAnswers(id.Bo, ['tea']);
    room!.setCall(id.Cy, 'tea');
    room!.endAnswering(); room!.finishReview();
    expect(room!.publicState().round!.pointsByPlayer![id.Cy]).toBe(CALL_IT.bonus);

    const id2 = setup({ callIt: false });
    expect(room!.publicState().round!.callIt).toBe(false);
    expect(() => room!.setCall(id2.Ana, 'tea')).toThrow('no calling it');

    room!.clearTimers();
    room = new Room('TEST', () => {});
    room.updateSettings({ callIt: true, rounds: 1 });
    const ana = room.join({ name: 'Ana' }, 's1').id;
    room.join({ name: 'Bo' }, 's2'); room.join({ name: 'Cy' }, 's3');
    room.addCustomPrompt('Rank these', 3, 'Ana', ['a', 'b', 'c']);
    room.start();
    expect(room.publicState().round!.callIt).toBe(false);
    expect(() => room!.setCall(ana, 'a')).toThrow('no calling it');
  });
});
