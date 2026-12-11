import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { computeAwards, newStats, recordRound } from '../../shared/awards';
import { buildGroups } from '../../shared/scoring';

const ids = ['ana', 'bo', 'cy'];
function game(rounds: Array<Record<string, string[]>>, objections: Record<string, number> = {}) {
  const stats = newStats();
  for (const answers of rounds) {
    recordRound(stats, buildGroups(Object.entries(answers).map(([playerId, a]) => ({ playerId, answers: a })), [], 'classic'), ids);
  }
  stats.objections = objections;
  return Object.fromEntries(computeAwards(stats, ids).map((a) => [a.id, a]));
}

describe('end-of-game awards', () => {
  it('names the best duo, most predictable player and lone wolf', () => {
    const a = game([
      { ana: ['tea', 'cake', 'x1'], bo: ['tea', 'cake', 'y1'], cy: ['tea', 'z1', 'w1'] },
      { ana: ['red', 'blue', 'x2'], bo: ['red', 'blue', 'y2'], cy: ['green', 'z2', 'w2'] },
    ]);
    expect(a.duo).toMatchObject({ playerIds: ['ana', 'bo'], detail: '4 answers in common' });
    expect(a.lone).toMatchObject({ playerIds: ['cy'], detail: '5 answers nobody else wrote' });
    expect(a.predictable).toMatchObject({ playerIds: ['ana', 'bo'], detail: '4 matched answers' }); // tied, both named
    expect(a.streak).toMatchObject({ playerIds: ['ana', 'bo'], detail: '2 rounds in a row' });
  });

  it('skips the duo award when two pairs tie, and awards nobody when everyone ties', () => {
    const a = game([{ ana: ['tea'], bo: ['tea'], cy: ['milk'] }, { ana: ['milk'], bo: ['x'], cy: ['milk'] }]);
    expect(a.duo).toBeUndefined();
    const b = game([{ ana: ['tea'], bo: ['tea'], cy: ['tea'] }]);
    expect(b.predictable).toBeUndefined(); // all three matched once: no standout
    expect(b.lone).toBeUndefined(); // nobody was alone
  });

  it('only gives a streak award for 2+ rounds in a row', () => {
    const a = game([{ ana: ['tea'], bo: ['tea'], cy: ['x'] }, { ana: ['a'], bo: ['b'], cy: ['c'] }, { ana: ['tea'], bo: ['tea'], cy: ['y'] }]);
    expect(a.streak).toBeUndefined();
  });

  it('counts objections for the biggest objector', () => {
    const a = game([{ ana: ['a'], bo: ['b'], cy: ['c'] }], { bo: 3, cy: 1 });
    expect(a.objector).toMatchObject({ playerIds: ['bo'], detail: '3 votes called' });
  });
});

describe('awards in a game', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  it('appear only on the final screen and reset for the next game', () => {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'single', rounds: 2 });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    room.start();
    for (let r = 0; r < 2; r++) {
      room.setAnswers(id.Ana, ['tea']); room.setAnswers(id.Bo, ['tea']); room.setAnswers(id.Cy, [`x${r}`]);
      room.endAnswering();
      expect(room.publicState().awards).toBeNull();
      room.finishReview();
      room.next();
    }
    const awards = room.publicState().awards!;
    expect(room.publicState().phase).toBe('final');
    expect(awards.find((a) => a.id === 'duo')?.playerIds.sort()).toEqual([id.Ana, id.Bo].sort());
    expect(awards.find((a) => a.id === 'lone')?.playerIds).toEqual([id.Cy]);

    room.start(); // a second game where nobody matches
    for (let r = 0; r < 2; r++) {
      room.setAnswers(id.Ana, [`a${r}`]); room.setAnswers(id.Bo, [`b${r}`]); room.setAnswers(id.Cy, [`c${r}`]);
      room.endAnswering(); room.finishReview(); room.next();
    }
    expect(room.publicState().awards!.find((a) => a.id === 'duo')).toBeUndefined(); // last game's totals are gone
  });
});
