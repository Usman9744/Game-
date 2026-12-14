import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { BUILT_IN_PROMPTS } from '../../shared/prompts';
import { THINK_ALIKE } from '../../shared/prompts-classic';
import { roundSeconds, type ModeSetting, type QuestionMix, type RoundPublic } from '../../shared/types';

let room: Room | undefined;
afterEach(() => room?.clearTimers());

/** Start a game with 3 players and deal `count` rounds (skipping each prompt) under these settings. */
function deal(mode: ModeSetting, questions: QuestionMix, count = 200, players = 3): RoundPublic[] {
  room = new Room('TEST', () => {});
  room.updateSettings({ mode, questions, answerSeconds: 60 });
  for (let i = 0; i < players; i++) room.join({ name: `P${i}` }, `s${i}`);
  room.start();
  const rounds: RoundPublic[] = [];
  for (let i = 0; i < count; i++) {
    rounds.push(room.publicState().round!);
    room.skipPrompt();
  }
  return rounds;
}

describe('question styles', () => {
  it('every think-alike name is a real prompt, and every built-in prompt has a style', () => {
    const lists = new Set(BUILT_IN_PROMPTS.filter((p) => p.kind === 'list').map((p) => p.text));
    for (const text of THINK_ALIKE) expect(lists.has(text), text).toBe(true); // Classic pack
    for (const p of BUILT_IN_PROMPTS) expect(p.style, p.text).toMatch(/^(quick|think)$/);
    for (const p of BUILT_IN_PROMPTS.filter((q) => q.kind === 'one')) expect(p.style, p.text).toBe('think');
    const quick = BUILT_IN_PROMPTS.filter((p) => p.style === 'quick').length;
    const think = BUILT_IN_PROMPTS.length - quick;
    expect(quick).toBeGreaterThan(40);
    expect(think).toBeGreaterThan(40);
  });

  it('quick-fire rounds get a shorter timer, with extra time for 5 answers', () => {
    expect(roundSeconds(60, 'quick', 3)).toBe(30);
    expect(roundSeconds(60, 'quick', 5)).toBe(40);
    expect(roundSeconds(30, 'quick', 3)).toBe(20);
    expect(roundSeconds(30, 'quick', 5)).toBe(30); // never longer than the lobby timer
    expect(roundSeconds(60, 'think', 1)).toBe(60);
    expect(roundSeconds(60, undefined, 3)).toBe(60); // custom prompts
  });

  it('in Random mode the question decides the round type', () => {
    const rounds = deal('random', 'mix');
    for (const r of rounds) {
      if (r.prompt.style === 'quick') expect(['classic', 'rapid'], r.prompt.text).toContain(r.mode);
      else expect(['classic', 'single'], r.prompt.text).toContain(r.mode); // partner needs 4+ players
      if (r.prompt.kind === 'one') expect(r.mode).toBe('single');
      if (r.prompt.kind === 'rank') expect(r.answerCount).toBe(r.prompt.options!.length);
      expect(r.seconds).toBe(roundSeconds(60, r.prompt.style, r.answerCount));
    }
    const share = rounds.filter((r) => r.prompt.style === 'quick').length / rounds.length;
    expect(share).toBeGreaterThan(0.3);
    expect(share).toBeLessThan(0.7);
    for (const mode of ['classic', 'single', 'rapid']) expect(rounds.some((r) => r.mode === mode), mode).toBe(true);
  });

  it('"Quick-fire only" and "Think-alike only" deal only that kind of question', () => {
    expect(deal('random', 'quick').every((r) => r.prompt.style === 'quick')).toBe(true);
    expect(deal('random', 'think').every((r) => r.prompt.style === 'think')).toBe(true);
    expect(deal('classic', 'quick').every((r) => r.prompt.style === 'quick' && r.mode === 'classic')).toBe(true);
    // Ranking rounds are think-alike and always play as a ranking, whatever the mode.
    expect(deal('rapid', 'think').every((r) => r.prompt.style === 'think' && (r.mode === 'rapid' || r.prompt.kind === 'rank'))).toBe(true);
    expect(deal('random', 'quick').some((r) => r.prompt.kind === 'rank')).toBe(false);
  });

  it('a chosen round type still works with every question setting', () => {
    // Single Shot with quick-fire questions: there are no quick "one" prompts, so quick lists are used.
    const rounds = deal('single', 'quick', 50);
    expect(rounds.every((r) => r.mode === 'single' && r.answerCount === 1 && r.prompt.style === 'quick')).toBe(true);
  });
});
