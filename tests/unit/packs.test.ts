import { afterEach, describe, expect, it } from 'vitest';
import { Room } from '../../server/room';
import { BUILT_IN_PROMPTS } from '../../shared/prompts';
import { PACK_IDS, type PackId, type RoundPublic } from '../../shared/types';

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

  it('deals only from the packs that are switched on', () => {
    expect(deal(['pakistan']).every((r) => r.prompt.pack === 'pakistan')).toBe(true);
    expect(deal(['football', 'pakistan']).every((r) => r.prompt.pack !== 'everyday')).toBe(true);
  });

  it('with every pack on, Everyday comes up about half the time and each new pack about a quarter', () => {
    const rounds = deal([...PACK_IDS], 800);
    const share = (id: PackId) => rounds.filter((r) => r.prompt.pack === id).length / rounds.length;
    expect(share('everyday')).toBeGreaterThan(0.4);
    expect(share('everyday')).toBeLessThan(0.6);
    for (const id of ['pakistan', 'football'] as const) {
      expect(share(id), id).toBeGreaterThan(0.17);
      expect(share(id), id).toBeLessThan(0.33);
    }
  });

  it('does not repeat a question until its pack runs out', () => {
    const rounds = deal(['football'], 20);
    const texts = rounds.map((r) => r.prompt.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('always keeps at least one pack on and ignores unknown packs', () => {
    room = new Room('TEST', () => {});
    room.updateSettings({ packs: [] });
    expect(room.publicState().settings.packs).toEqual(PACK_IDS);
    room.updateSettings({ packs: ['football', 'nope' as PackId] });
    expect(room.publicState().settings.packs).toEqual(['football']);
  });
});
