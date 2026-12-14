import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Room } from '../../server/room';
import { TYPING_WINDOW_MS } from '../../shared/types';

describe('player status while answering', () => {
  let room: Room;
  let broadcasts = 0;
  beforeEach(() => {
    vi.useFakeTimers();
    broadcasts = 0;
    room = new Room('TEST', () => { broadcasts++; });
  });
  afterEach(() => {
    room.clearTimers();
    vi.useRealTimers();
  });

  const status = (id: string) => room.publicState().players.find((p) => p.id === id)!.status;

  it('goes idle → typing → written → locked, broadcasting only on changes', () => {
    const ids = ['Ana', 'Bo', 'Cy'].map((name) => room.join({ name }, `s-${name}`).id);
    room.updateSettings({ rankings: false, hotSeat: 0 });
    room.start();
    const [ana] = ids;
    expect(status(ana)).toBe('idle');

    const before = broadcasts;
    room.setAnswers(ana, ['h']);
    expect(status(ana)).toBe('typing');
    room.setAnswers(ana, ['ha']);
    room.setAnswers(ana, ['ham']);
    expect(broadcasts - before).toBe(1); // keystrokes while already typing don't broadcast

    vi.advanceTimersByTime(TYPING_WINDOW_MS + 100);
    expect(status(ana)).toBe('written');
    expect(broadcasts - before).toBe(2); // one more when typing stops

    room.setLocked(ana, true);
    expect(status(ana)).toBe('locked');
  });

  it('deleting everything goes back to idle; bots always count as locked', () => {
    const ana = room.join({ name: 'Ana' }, 's-a').id;
    room.join({ name: 'Bo' }, 's-b');
    room.addBot();
    room.updateSettings({ rankings: false, hotSeat: 0 });
    room.start();
    room.setAnswers(ana, ['x']);
    room.setAnswers(ana, ['']);
    vi.advanceTimersByTime(TYPING_WINDOW_MS + 100);
    expect(status(ana)).toBe('idle');
    expect(room.publicState().players.find((p) => p.isBot)!.status).toBe('locked');
  });

  it('a new round resets everyone to idle', () => {
    const ids = ['Ana', 'Bo', 'Cy'].map((name) => room.join({ name }, `s-${name}`).id);
    room.updateSettings({ rankings: false, hotSeat: 0 });
    room.start();
    room.setAnswers(ids[0], ['x']);
    room.skipPrompt();
    expect(status(ids[0])).toBe('idle');
  });
});
