import { afterEach, describe, expect, it, vi } from 'vitest';
import { Room } from '../../server/room';
import { BUILT_IN_PROMPTS } from '../../shared/prompts';
import { COMEBACK, type Settings } from '../../shared/types';

describe('comeback pick', () => {
  let room: Room | undefined;
  afterEach(() => { room?.clearTimers(); vi.useRealTimers(); });

  function setup(settings: Partial<Settings> = {}) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'single', rounds: 3, rankings: false, hotSeat: 0, combos: false, powerUps: false, doubleFinal: false, ...settings });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    room.start();
    return id;
  }
  /** Plays the current round with these single answers and scores it. */
  function play(answers: Record<string, string>) {
    for (const [pid, a] of Object.entries(answers)) room!.setAnswers(pid, [a]);
    room!.endAnswering();
    room!.finishReview();
  }

  it('the player in last place picks the next category', () => {
    const id = setup();
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    const s = room!.publicState();
    expect(s.phase).toBe('picking');
    expect(s.comeback).toMatchObject({ playerId: id.Cy, roundNumber: 2 });
    expect(s.comeback!.choices).toHaveLength(COMEBACK.choices);
    expect(new Set(s.comeback!.choices).size).toBe(COMEBACK.choices);

    expect(() => room!.pickCategory(id.Ana, s.comeback!.choices[0])).toThrow('not your pick');
    expect(() => room!.pickCategory(id.Cy, 'Not a category')).toThrow('Pick one of the categories');
    const choice = s.comeback!.choices[1];
    room!.pickCategory(id.Cy, choice);
    const after = room!.publicState();
    expect(after.phase).toBe('answering');
    expect(after.comeback).toBeNull();
    expect(after.round!.number).toBe(2);
    expect(after.round!.prompt.category).toBe(choice);
    expect(after.round!.pickedBy).toEqual({ playerId: id.Cy, category: choice, random: false });
  });

  it('skips the pick when everyone is level, it is off, or a custom prompt is waiting', () => {
    let id = setup();
    play({ [id.Ana]: 'a', [id.Bo]: 'b', [id.Cy]: 'c' }); // nobody scores
    room!.next();
    expect(room!.publicState().phase).toBe('answering');
    room!.clearTimers();

    id = setup({ comeback: false });
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    expect(room!.publicState().phase).toBe('answering');
    room!.clearTimers();

    id = setup();
    room!.addCustomPrompt('Things Bo says', 1, 'Ana');
    room!.endAnswering(); room!.finishReview(); room!.next(); // round 1 was the custom one
    room!.addCustomPrompt('Things Cy says', 1, 'Ana');
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    expect(room!.publicState().phase).toBe('answering');
    expect(room!.publicState().round!.prompt.text).toBe('Things Cy says');
  });

  it('ties for last: one of the tied players picks', () => {
    const id = setup();
    play({ [id.Ana]: "tea", [id.Bo]: "milk", [id.Cy]: "tea" }); // Ana and Cy match, Bo is alone
    room!.next();
    expect(room!.publicState().comeback!.playerId).toBe(id.Bo);
    room!.clearTimers();

    const id2 = setup();
    room!.join({ name: 'Di' }, 's-Di');
    const di = [...room!.publicState().players].find((p) => p.name === 'Di')!.id;
    play({ [id2.Ana]: 'tea', [id2.Bo]: 'tea', [id2.Cy]: 'milk', [di]: 'juice' });
    room!.next();
    expect([id2.Cy, di]).toContain(room!.publicState().comeback!.playerId);
  });

  it('picks at random when time runs out or the host skips', () => {
    vi.useFakeTimers();
    let id = setup();
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    const choices = room!.publicState().comeback!.choices;
    vi.advanceTimersByTime(COMEBACK.seconds * 1000 + 500);
    let s = room!.publicState();
    expect(s.phase).toBe('answering');
    expect(choices).toContain(s.round!.prompt.category);
    expect(s.round!.pickedBy).toMatchObject({ playerId: id.Cy, random: true });
    room!.clearTimers();

    id = setup();
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    room!.next(); // host presses Next during the pick
    s = room!.publicState();
    expect(s.phase).toBe('answering');
    expect(s.round!.pickedBy!.random).toBe(true);
  });

  it('only offers categories from the chosen packs and question mix', () => {
    const id = setup({ packs: ['football'], questions: 'quick' });
    // Only one category in the Football pack: nothing to choose between, so no pick.
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    expect(room!.publicState().phase).toBe('answering');
    room!.clearTimers();

    const id2 = setup({ packs: ['everyday'], questions: 'quick' });
    play({ [id2.Ana]: 'tea', [id2.Bo]: 'tea', [id2.Cy]: 'milk' });
    room!.next();
    const quickEveryday = new Set(BUILT_IN_PROMPTS.filter((p) => p.pack === 'everyday' && p.style === 'quick' && p.kind !== 'rank').map((p) => p.category));
    for (const c of room!.publicState().comeback!.choices) expect(quickEveryday.has(c)).toBe(true);
    room!.pickCategory(room!.publicState().comeback!.playerId, room!.publicState().comeback!.choices[0]);
    expect(room!.publicState().round!.prompt.style).toBe('quick');
  });

  it('skipping the prompt keeps the picked category', () => {
    const id = setup();
    play({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    const choice = room!.publicState().comeback!.choices[0];
    room!.pickCategory(id.Cy, choice);
    room!.skipPrompt();
    expect(room!.publicState().round!.prompt.category).toBe(choice);
    expect(room!.publicState().round!.pickedBy!.category).toBe(choice);
  });
});
