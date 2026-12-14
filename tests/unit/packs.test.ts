import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { BUILT_IN_PROMPTS } from '../../shared/prompts';
import { DEFAULT_PACKS, PACK_IDS, type PackId, type RoundPublic } from '../../shared/types';

let room: Room | undefined;
afterEach(() => room?.clearTimers());

function deal(packs: PackId[], count = 300): RoundPublic[] {
  room = new Room('TEST', () => {});
  room.updateSettings({ packs });
  for (let i = 0; i < 3; i++) room.join({ name: `P${i}` }, `s${i}`);
  room.start();
  const rounds: RoundPublic[] = [];
  for (let i = 0; i < count; i++) {
    rounds.push(room.publicState().round!);
    room.skipPrompt();
  }
  return rounds;
}

describe('question packs', () => {
  it('every prompt has a unique id and a pack', () => {
    const ids = BUILT_IN_PROMPTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of BUILT_IN_PROMPTS) expect(PACK_IDS, p.text).toContain(p.pack);
    const texts = BUILT_IN_PROMPTS.map((p) => p.text.toLowerCase());
    expect(new Set(texts).size, 'no duplicate questions').toBe(texts.length);
  });

  it('the Pakistan and Football packs each have quick-fire, think-alike and single-answer questions', () => {
    for (const pack of ['pakistan', 'football'] as const) {
      const qs = BUILT_IN_PROMPTS.filter((p) => p.pack === pack);
      expect(qs.length, pack).toBeGreaterThanOrEqual(30);
      expect(qs.filter((p) => p.style === 'quick').length, `${pack} quick`).toBeGreaterThanOrEqual(10);
      expect(qs.filter((p) => p.kind === 'list' && p.style === 'think').length, `${pack} think lists`).toBeGreaterThanOrEqual(8);
      expect(qs.filter((p) => p.kind === 'one').length, `${pack} single`).toBeGreaterThanOrEqual(8);
    }
  });

  it('the old deck lives on as the Classic pack, off by default', () => {
    const classic = BUILT_IN_PROMPTS.filter((p) => p.pack === 'classic');
    expect(classic.length).toBe(231);
    expect(DEFAULT_PACKS).not.toContain('classic');
    expect(deal(['classic'], 100).every((r) => r.prompt.pack === 'classic')).toBe(true);
    expect(deal([...DEFAULT_PACKS], 300).some((r) => r.prompt.pack === 'classic')).toBe(false);
  });

  it('the new packs have ranking questions with 3, 4 and 5 options', () => {
    for (const pack of DEFAULT_PACKS) {
      const ranks = BUILT_IN_PROMPTS.filter((p) => p.pack === pack && p.kind === 'rank');
      expect(ranks.length, pack).toBeGreaterThanOrEqual(10);
      expect(new Set(ranks.map((p) => p.options!.length)), pack).toEqual(new Set([3, 4, 5]));
      for (const p of ranks) expect(new Set(p.options).size, p.text).toBe(p.options!.length);
    }
  });

  it('deals only from the packs that are switched on', () => {
    expect(deal(['pakistan']).every((r) => r.prompt.pack === 'pakistan')).toBe(true);
    expect(deal(['football', 'pakistan']).every((r) => r.prompt.pack !== 'everyday')).toBe(true);
  });

  it('with the default packs on, Everyday comes up about half the time and Pakistan and Football about a quarter each', () => {
    const rounds = deal([...DEFAULT_PACKS], 800);
    const share = (id: PackId) => rounds.filter((r) => r.prompt.pack === id).length / rounds.length;
    expect(share('everyday')).toBeGreaterThan(0.4);
    expect(share('everyday')).toBeLessThan(0.6);
    for (const id of ['pakistan', 'football'] as const) {
      expect(share(id), id).toBeGreaterThan(0.17);
      expect(share(id), id).toBeLessThan(0.33);
    }
  });

  it('does not repeat a question until its pack runs out', () => {
    // Football has only 8 think-alike lists: 8 deals can't run out of any kind (so no repeats are allowed yet).
    const rounds = deal(['football'], 8);
    const texts = rounds.map((r) => r.prompt.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('always keeps at least one pack on and ignores unknown packs', () => {
    room = new Room('TEST', () => {});
    expect(room.publicState().settings.packs).toEqual(DEFAULT_PACKS);
    room.updateSettings({ packs: [] });
    expect(room.publicState().settings.packs).toEqual(DEFAULT_PACKS);
    room.updateSettings({ packs: ['football', 'nope' as PackId] });
    expect(room.publicState().settings.packs).toEqual(['football']);
  });
});
