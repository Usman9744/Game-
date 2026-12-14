import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { cleanOptions, cleanRanking, parseRankAnswer, rankAnswer, scoreSameOrders } from '../../shared/ranking';
import { buildGroups } from '../../shared/scoring';

const GOATS = ['Messi', 'Ronaldo', 'Neymar'];

describe('ranking rules', () => {
  it('stores each ranked option with its position, and reads it back', () => {
    expect(rankAnswer(0, 'Messi')).toBe('#1 Messi');
    expect(parseRankAnswer('#3 Neymar')).toEqual({ rank: 3, option: 'Neymar' });
    expect(parseRankAnswer('Messi')).toBeNull();
  });

  it('cleans a ranking: known options only, no repeats, and the last one fills itself in', () => {
    expect(cleanRanking(['Messi', 'Ronaldo'], GOATS)).toEqual(['Messi', 'Ronaldo', 'Neymar']);
    expect(cleanRanking(['Messi'], GOATS)).toEqual(['Messi']);
    expect(cleanRanking(['Messi', 'Messi', 'Neymar'], GOATS)).toEqual(['Messi']);
    expect(cleanRanking(['Pele', 'Messi'], GOATS)).toEqual([]);
    expect(cleanRanking('Messi', GOATS)).toEqual([]);
    expect(cleanRanking(['A', 'B', 'C', 'D', 'E', 'F'], ['A', 'B', 'C', 'D', 'E'])).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('custom options: 3 to 5 distinct ones', () => {
    expect(cleanOptions([' Messi ', 'Ronaldo', 'Neymar', ''])).toEqual(GOATS);
    expect(cleanOptions(['Messi', 'messi', 'Ronaldo'])).toBeNull();
    expect(cleanOptions(['a', 'b', 'c', 'd', 'e', 'f'])).toBeNull();
    expect(cleanOptions('Messi, Ronaldo')).toBeNull();
  });

  it('same option at the same rank lands in the same pile', () => {
    const subs = [
      { playerId: 'a', answers: ['Messi', 'Ronaldo', 'Neymar'] },
      { playerId: 'b', answers: ['Messi', 'Neymar', 'Ronaldo'] },
      { playerId: 'c', answers: ['Ronaldo', 'Messi', 'Neymar'] },
    ].map((s) => ({ ...s, answers: s.answers.map((o, i) => rankAnswer(i, o)) }));
    const groups = buildGroups(subs, [], 'classic');
    const pile = (label: string) => groups.find((g) => g.label === label)!;
    expect(pile('#1 Messi').members.map((m) => m.playerId)).toEqual(['a', 'b']);
    expect(pile('#1 Messi').points).toBe(2);
    expect(pile('#3 Neymar').members.map((m) => m.playerId)).toEqual(['a', 'c']);
    expect(pile('#2 Messi').points).toBe(0); // Messi at #2 doesn't match Messi at #1
  });

  it('identical full orders earn the bonus, partial ones never do', () => {
    const { sameOrders, bonusByPlayer } = scoreSameOrders([
      { playerId: 'a', order: GOATS },
      { playerId: 'b', order: GOATS },
      { playerId: 'c', order: ['Messi', 'Neymar', 'Ronaldo'] },
      { playerId: 'd', order: ['Messi'] },
      { playerId: 'e', order: ['Messi'] },
    ], 3);
    expect(sameOrders).toEqual([{ players: ['a', 'b'], order: GOATS, bonus: 3 }]);
    expect(bonusByPlayer).toEqual({ a: 3, b: 3, c: 0, d: 0, e: 0 });
    expect(scoreSameOrders([{ playerId: 'a', order: GOATS }, { playerId: 'b', order: GOATS }], 3, 2).bonusByPlayer.a).toBe(6);
  });
});

describe('ranking rounds in a game', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function setup(settings = {}) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'classic', rounds: 2, combos: false, doubleFinal: false, ...settings });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy', 'Di']) id[name] = room.join({ name }, `s-${name}`).id;
    room.addCustomPrompt('Football GOATs', 3, 'Ana', ['Messi', 'Ronaldo', 'Neymar']);
    room.start();
    return id;
  }

  it('scores each shared position, plus a bonus for the exact same order', () => {
    const id = setup();
    const r = room!.publicState().round!;
    expect(r.prompt.kind).toBe('rank');
    expect(r.answerCount).toBe(3);
    room!.setAnswers(id.Ana, ['Messi', 'Ronaldo', 'Neymar']);
    room!.setAnswers(id.Bo, ['Messi', 'Ronaldo', 'Neymar']);
    room!.setAnswers(id.Cy, ['Messi', 'Neymar']); // Ronaldo fills in at #3
    room!.setAnswers(id.Di, ['Ronaldo', 'Pele']); // Pele isn't an option: only #1 counts
    expect(room!.youState(id.Cy)!.answers).toEqual(['Messi', 'Neymar', 'Ronaldo']);
    expect(room!.youState(id.Di)!.answers).toEqual(['Ronaldo']);
    room!.setPowers(id.Cy, { banker: 1 }); // banks Neymar at #2: nobody else has it there
    room!.endAnswering();
    expect(room!.publicState().round!.suggestions).toEqual([]);
    const pile = room!.publicState().round!.groups!.find((g) => g.label === '#1 Messi')!;
    expect(() => room!.raiseObjection(id.Ana, [pile.id, room!.publicState().round!.groups![1].id])).toThrow(/can’t be merged/);
    room!.finishReview();
    const done = room!.publicState().round!;
    // Ana: #1 Messi (3) + #2 Ronaldo (2) + #3 Neymar (2) + same order (3) = 10
    expect(done.pointsByPlayer).toEqual({ [id.Ana]: 10, [id.Bo]: 10, [id.Cy]: 3 - 1, [id.Di]: 0 });
    expect(done.sameOrders).toEqual([{ players: [id.Ana, id.Bo], order: ['Messi', 'Ronaldo', 'Neymar'], bonus: 3 }]);
    expect(done.powers[0]).toMatchObject({ power: 'banker', answer: '#2 Neymar', points: -1 });
  });

  it('you need a #1 to lock in, and custom options are checked', () => {
    const id = setup();
    expect(() => room!.setLocked(id.Ana, true)).toThrow(/#1/);
    expect(() => room!.addCustomPrompt('Best', 3, 'Ana', ['A', 'B'])).toThrow(/3 to 5 different options/);
  });

  // Unskipped once the deck has built-in ranking prompts (step G).
  it.skip('built-in ranking rounds only come up when switched on', () => {
    for (const rankings of [false, true]) {
      room = new Room('TEST', () => {});
      room.updateSettings({ mode: 'random', rounds: 20, rankings });
      for (const name of ['Ana', 'Bo', 'Cy']) room.join({ name }, `s-${name}`);
      room.start();
      let ranks = 0;
      for (let i = 0; i < 60; i++) {
        if (room.publicState().round!.prompt.kind === 'rank') ranks++;
        room.skipPrompt();
      }
      room.clearTimers();
      if (rankings) expect(ranks).toBeGreaterThan(0);
      else expect(ranks).toBe(0);
    }
  });
});
