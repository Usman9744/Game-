import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';

describe("tonight's tally (rematch history)", () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function setup() {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'single', rounds: 1, rankings: false, hotSeat: 0, combos: false, powerUps: false });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    return id;
  }
  function play(answers: Record<string, string>) {
    room!.start();
    for (const [pid, a] of Object.entries(answers)) room!.setAnswers(pid, [a]);
    room!.endAnswering();
    room!.finishReview();
    room!.next();
    expect(room!.publicState().phase).toBe('final');
  }

  it('counts wins across Play again, with ties shared', () => {
    const id = setup();
    expect(room!.publicState().tonight).toEqual({ games: 0, wins: {} });
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' }); // Ana & Bo tie on top
    expect(room!.publicState().tonight).toEqual({ games: 1, wins: { [id.Ana]: 1, [id.Bo]: 1 } });
    play({ [id.Ana]: 'tea', [id.Bo]: 'milk', [id.Cy]: 'tea' });
    expect(room!.publicState().tonight).toEqual({ games: 2, wins: { [id.Ana]: 2, [id.Bo]: 1, [id.Cy]: 1 } });
  });

  it('a game nobody scored in counts as played with no winner', () => {
    const id = setup();
    play({ [id.Ana]: 'a', [id.Bo]: 'b', [id.Cy]: 'c' });
    expect(room!.publicState().tonight).toEqual({ games: 1, wins: {} });
  });

  it('survives going back to the lobby, and a removed player drops off', () => {
    const id = setup();
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.backToLobby();
    expect(room!.publicState().tonight.games).toBe(1);
    room!.removePlayer(id.Bo);
    expect(room!.publicState().tonight.wins).toEqual({ [id.Ana]: 1 });
  });
});
