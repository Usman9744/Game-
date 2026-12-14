import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import type { ModeSetting } from '../../shared/types';

describe('custom prompts', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function setup(mode: ModeSetting, counts: unknown[]) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode, rounds: counts.length, hotSeat: 0 });
    for (const name of ['Ana', 'Bo', 'Cy', 'Di']) room.join({ name }, `s-${name}`);
    counts.forEach((n, i) => room!.addCustomPrompt(`Custom prompt ${i}`, n, 'Ana'));
    room.start();
  }

  for (const mode of ['classic', 'single', 'rapid', 'partner', 'random'] as ModeSetting[]) {
    it(`a custom prompt sets the number of answers (${mode} mode)`, () => {
      setup(mode, [1, 3, 5]);
      const seen: number[] = [];
      for (let i = 0; i < 3; i++) {
        const r = room!.publicState().round!;
        expect(r.prompt.custom).toBe(true);
        seen.push(r.answerCount);
        expect(r.prompt.kind).toBe(r.answerCount === 1 ? 'one' : 'list');
        room!.endAnswering();
        room!.finishReview();
        if (i < 2) room!.next();
      }
      expect(seen).toEqual([1, 3, 5]);
    });
  }

  it('anything other than 1, 3 or 5 falls back to 3', () => {
    setup('classic', [2, 'lots']);
    expect(room!.publicState().round!.answerCount).toBe(3);
  });
});
