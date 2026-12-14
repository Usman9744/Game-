import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { planGame, scoreHotSeat, type Step } from '../../shared/hotseat';
import { buildGroups } from '../../shared/scoring';
import { HOT_SEAT, type Settings } from '../../shared/types';

const kinds = (steps: Step[]) => steps.map((s) => (s.kind === 'normal' ? `R${s.number}` : `H:${s.playerId}`)).join(' ');
const seats = (steps: Step[]) => steps.filter((s) => s.kind === 'hot').map((s) => (s as { playerId: string }).playerId);

describe('planGame', () => {
  it('spreads one turn each between the normal rounds, never after the last one', () => {
    const plan = planGame(6, ['a', 'b', 'c', 'd', 'e'], 1);
    expect(kinds(plan).replace(/H:\w/g, 'H')).toBe('R1 H R2 H R3 H R4 H R5 H R6');
    expect(seats(plan).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    const hot = plan.filter((s) => s.kind === 'hot');
    expect(hot.map((s) => s.kind === 'hot' && `${s.turn}/${s.of}`)).toEqual(['1/5', '2/5', '3/5', '4/5', '5/5']);
  });

  it('fewer seats than gaps, more seats than gaps, and a one-round game', () => {
    expect(kinds(planGame(6, ['a', 'b', 'c'], 1)).replace(/H:\w/g, 'H')).toBe('R1 R2 H R3 R4 H R5 H R6');
    const many = planGame(3, ['a', 'b', 'c', 'd', 'e', 'f'], 1);
    expect(kinds(many).replace(/H:\w/g, 'H')).toBe('R1 H H H R2 H H H R3');
    expect(kinds(planGame(1, ['a', 'b', 'c'], 1)).replace(/H:\w/g, 'H')).toBe('R1 H H H');
    expect(kinds(planGame(4, ['a', 'b', 'c'], 0))).toBe('R1 R2 R3 R4');
  });

  it('with more turns, everyone sits once before anyone sits again, and never twice in a row', () => {
    for (let trial = 0; trial < 200; trial++) {
      const s = seats(planGame(6, ['a', 'b', 'c'], 3));
      expect(s).toHaveLength(9);
      for (let k = 0; k < 3; k++) expect(s.slice(k * 3, k * 3 + 3).sort()).toEqual(['a', 'b', 'c']);
      for (let i = 1; i < s.length; i++) expect(s[i]).not.toBe(s[i - 1]);
    }
  });
});

describe('scoreHotSeat', () => {
  const ids = ['ali', 'sara', 'usman', 'bilal', 'zain', 'hamza'];
  const groups = (answers: Record<string, string>) =>
    buildGroups(Object.entries(answers).map(([playerId, a]) => ({ playerId, answers: [a] })), [], 'single');

  it('the worked example: 2 of 5 get Ali right, pizza pair scores nothing', () => {
    const { points, result } = scoreHotSeat(groups({ ali: 'KFC', usman: 'kfc', sara: 'K.F.C.', bilal: 'Pizza', hamza: 'pizza', zain: 'Biryani' }), 'ali', ids);
    expect(points).toEqual({ ali: 0, sara: 2, usman: 2, bilal: 0, zain: 0, hamza: 0 }); // 2 of 5: needs 3 for the seat bonus
    expect(result).toMatchObject({ answer: 'KFC', pileId: 'kfc', guessers: 5, needed: 3, seatPoints: 0 });
    expect(result.correct.sort()).toEqual(['sara', 'usman']);
  });

  it('half or more earns the seat +2; with 3 players, 1 of 2 is enough', () => {
    const six = scoreHotSeat(groups({ ali: 'KFC', usman: 'kfc', sara: 'kfc', bilal: 'kfc', hamza: 'x', zain: 'y' }), 'ali', ids);
    expect(six.points.ali).toBe(HOT_SEAT.seatBonus);
    const three = scoreHotSeat(groups({ ali: 'tea', usman: 'tea', sara: 'coffee' }), 'ali', ['ali', 'usman', 'sara']);
    expect(three.points).toEqual({ ali: 2, usman: 2, sara: 0 });
    expect(three.result.needed).toBe(1);
  });

  it('nobody scores if the seat wrote nothing; nobody guessing gives the seat nothing', () => {
    const empty = scoreHotSeat(groups({ usman: 'tea', sara: 'tea' }), 'ali', ['ali', 'usman', 'sara']);
    expect(empty.points).toEqual({ ali: 0, usman: 0, sara: 0 });
    expect(empty.result.answer).toBeNull();
    const alone = scoreHotSeat(groups({ ali: 'tea' }), 'ali', ['ali', 'usman', 'sara']);
    expect(alone.points.ali).toBe(0);
  });
});

describe('hot seat rounds in a game', () => {
  let room: Room | undefined;
  afterEach(() => room?.clearTimers());

  function setup(settings: Partial<Settings> = {}) {
    room = new Room('TEST', () => {});
    room.updateSettings({ mode: 'single', rounds: 2, rankings: false, combos: true, powerUps: true, comeback: false, doubleFinal: true, callIt: true, hotSeat: 1, ...settings });
    const id: Record<string, string> = {};
    for (const name of ['Ana', 'Bo', 'Cy']) id[name] = room.join({ name }, `s-${name}`).id;
    return id;
  }
  const state = () => room!.publicState();
  function finish(answers: Record<string, string>) {
    for (const [pid, a] of Object.entries(answers)) room!.setAnswers(pid, [a]);
    room!.endAnswering();
    room!.finishReview();
  }

  it('on by default (1 turn each); the lobby shows how many there will be', () => {
    room = new Room('TEST', () => {});
    expect(state().settings.hotSeat).toBe(1);
    for (const name of ['Ana', 'Bo', 'Cy']) room.join({ name }, `s-${name}`);
    room.addBot();
    expect(state().hotSeatRounds).toBe(3); // bots don't sit
    room.updateSettings({ hotSeat: 9 });
    expect(state().settings.hotSeat).toBe(HOT_SEAT.maxTurns);
    room.updateSettings({ hotSeat: 0 });
    expect(state().hotSeatRounds).toBe(0);
  });

  it('plays every turn between round 1 and the double final, with its own rules', () => {
    const id = setup();
    room!.start();
    expect(state().hotSeatRounds).toBe(3);
    finish({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    const sat: string[] = [];
    for (let k = 0; k < 3; k++) {
      const r = state().round!;
      expect(r.hotSeat).toMatchObject({ turn: k + 1, of: 3 });
      const seat = r.hotSeat!.playerId;
      sat.push(seat);
      const name = state().players.find((p) => p.id === seat)!.name;
      expect(r.prompt.text).toContain(name);
      expect(r.prompt.text).not.toContain('{name}');
      expect(r).toMatchObject({ answerCount: 1, seconds: HOT_SEAT.seconds, double: false, callIt: false, last: false, number: 1 });
      expect(() => room!.setPowers(seat, { allIn: true })).toThrow('take a break');
      const others = Object.values(id).filter((x) => x !== seat);
      const before = Object.fromEntries(state().players.map((p) => [p.id, p.score]));
      finish({ [seat]: 'Biryani', [others[0]]: 'biryani', [others[1]]: 'pasta' });
      const res = state().round!.hotSeatResult!;
      expect(res).toMatchObject({ answer: 'Biryani', correct: [others[0]], guessers: 2, needed: 1, seatPoints: 2 });
      expect(state().round!.pointsByPlayer).toEqual({ [seat]: 2, [others[0]]: 2, [others[1]]: 0 });
      for (const p of state().players) expect(p.score - before[p.id]).toBe(state().round!.pointsByPlayer![p.id]);
      expect(state().round!.combos).toBeNull();
      room!.next();
    }
    expect(sat.sort()).toEqual(Object.values(id).sort());
    const final = state().round!;
    expect(final).toMatchObject({ number: 2, hotSeat: null, double: true, last: true });
    finish({ [id.Ana]: 'a', [id.Bo]: 'b', [id.Cy]: 'c' });
    room!.next();
    expect(state().phase).toBe('final');
  });

  it('no comeback pick before a hot seat round, but there is one before the next normal round', () => {
    const id = setup({ comeback: true, rounds: 3 });
    room!.start();
    finish({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next(); // R1 -> hot seat (3 seats over 2 gaps: R1 H R2 H H R3)
    expect(state().phase).toBe('answering');
    expect(state().round!.hotSeat).not.toBeNull();
    const seat = state().round!.hotSeat!.playerId;
    finish({ [seat]: 'x' });
    room!.next(); // -> R2, Cy still last
    expect(state().phase).toBe('picking');
  });

  it('skipping a hot seat prompt keeps the same player; a player who left loses their turn', () => {
    const id = setup({ rounds: 1 }); // R1 H H H
    room!.start();
    finish({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    const first = state().round!.hotSeat!;
    const text = state().round!.prompt.text;
    room!.skipPrompt();
    expect(state().round!.hotSeat).toEqual(first);
    expect(state().round!.prompt.text).not.toBe(text);
    finish({});
    // Remove the remaining two seats' players one at a time: the plan skips them.
    const rest = Object.values(id).filter((x) => x !== first.playerId);
    room!.removePlayer(rest[0]);
    room!.removePlayer(rest[1]);
    room!.next();
    expect(state().phase).toBe('final');
  });

  it('hot seat 0: just the normal rounds', () => {
    const id = setup({ hotSeat: 0 });
    room!.start();
    finish({ [id.Ana]: 'tea', [id.Bo]: 'tea', [id.Cy]: 'milk' });
    room!.next();
    expect(state().round!).toMatchObject({ number: 2, hotSeat: null, last: true });
  });
});

describe('hot seat deck', () => {
  it('has plenty of prompts, each naming the player once, no repeats', async () => {
    const { HOT_SEAT_PROMPTS, fillName } = await import('../../shared/prompts-hotseat');
    expect(HOT_SEAT_PROMPTS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(HOT_SEAT_PROMPTS.map((p) => p.text.toLowerCase())).size).toBe(HOT_SEAT_PROMPTS.length);
    expect(new Set(HOT_SEAT_PROMPTS.map((p) => p.id)).size).toBe(HOT_SEAT_PROMPTS.length);
    for (const p of HOT_SEAT_PROMPTS) {
      expect(p.text.match(/\{name\}/g)?.length, p.text).toBe(1);
      expect(p.kind).toBe('one');
      expect(fillName(p.text, 'Ali')).not.toContain('{');
    }
    // Most work with any packs; a few only come up with Pakistan or Football on.
    expect(HOT_SEAT_PROMPTS.filter((p) => !p.pack).length).toBeGreaterThanOrEqual(30);
    expect(new Set(HOT_SEAT_PROMPTS.map((p) => p.pack).filter(Boolean))).toEqual(new Set(['pakistan', 'football']));
  });

  it('only deals pack prompts when that pack is on', () => {
    for (let trial = 0; trial < 30; trial++) {
      const room = new Room('TEST', () => {});
      room.updateSettings({ packs: ['everyday'], rounds: 1, hotSeat: 3, rankings: false, comeback: false });
      for (const name of ['Ana', 'Bo', 'Cy']) room.join({ name }, `s-${name}`);
      room.start();
      room.endAnswering(); room.finishReview(); room.next();
      for (let k = 0; k < 9; k++) {
        expect(room.publicState().round!.prompt.pack).toBeUndefined();
        room.endAnswering(); room.finishReview();
        if (k < 8) room.next();
      }
      room.clearTimers();
    }
  });
});
