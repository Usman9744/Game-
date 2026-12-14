import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';

/** Drive a room through a round without sockets. */
function setup(answers: Record<string, string[]>) {
  const room = new Room('TEST', () => {});
  room.updateSettings({ mode: 'classic', rounds: 3, rankings: false, hotSeat: 0, comeback: false });
  const ids: Record<string, string> = {};
  for (const name of Object.keys(answers)) ids[name] = room.join({ name }, `sock-${name}`).id;
  room.start();
  for (const [name, list] of Object.entries(answers)) room.setAnswers(ids[name], [...list, '', ''].slice(0, 3));
  room.endAnswering();
  return { room, ids, groups: () => room.publicState().round!.groups! };
}

let room: Room | undefined;
afterEach(() => room?.clearTimers());

describe('objection votes', () => {
  it('merges three piles in one vote, then splits them back apart', () => {
    const t = setup({ Ana: ['taco'], Bo: ['tacos'], Cy: ['tako'] });
    room = t.room;
    expect(t.groups().length).toBe(3);

    room.raiseObjection(t.ids.Ana, ['taco', 'tacos', 'tako']);
    room.castVote(t.ids.Bo, true);
    room.castVote(t.ids.Cy, false);
    room.closeVote();
    expect(t.groups().length).toBe(1);
    expect(t.groups()[0].members.length).toBe(3);
    expect(room.publicState().round!.lastVote).toMatchObject({ kind: 'merge', passed: true });

    room.raiseSplit(t.ids.Bo, t.groups()[0].id);
    room.castVote(t.ids.Ana, true);
    room.castVote(t.ids.Cy, true);
    room.closeVote();
    expect(t.groups().length).toBe(3);
    expect(room.publicState().round!.lastVote).toMatchObject({ kind: 'split', passed: true });
  });

  it('a tie keeps piles apart and stops suggesting them', () => {
    const t = setup({ Ana: ['taco'], Bo: ['tacos'], Cy: ['sushi'], Di: ['ramen'] });
    room = t.room;
    expect(room.publicState().round!.suggestions.length).toBe(1);
    room.raiseObjection(t.ids.Ana, ['taco', 'tacos']); // Ana votes yes automatically
    room.castVote(t.ids.Bo, false);
    room.closeVote();
    expect(t.groups().length).toBe(4);
    expect(room.publicState().round!.suggestions.length).toBe(0);
  });

  it('limits objections per player', () => {
    const t = setup({ Ana: ['a1', 'b2', 'c3'], Bo: ['a1'], Cy: ['b2'] });
    room = t.room;
    for (let i = 0; i < 2; i++) {
      room.raiseObjection(t.ids.Ana, ['a1', 'b2']);
      room.castVote(t.ids.Bo, false);
      room.castVote(t.ids.Cy, false);
      room.closeVote();
    }
    expect(() => room!.raiseObjection(t.ids.Ana, ['a1', 'c3'])).toThrow(/out of objections/);
  });
});
