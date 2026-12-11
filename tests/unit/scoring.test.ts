import { describe, expect, it } from 'vitest';
import { buildGroups, looseWords, makePartners, normalizeAnswer, scoreRound } from '../../shared/scoring';
import { BUILT_IN_PROMPTS } from '../../shared/prompts';

describe('normalizeAnswer', () => {
  it('ignores case, spacing, accents and punctuation', () => {
    const same = (a: string, b: string) => expect(normalizeAnswer(a)).toBe(normalizeAnswer(b));
    same('  Pepperoni   PIZZA ', 'pepperoni pizza');
    same('pizza!', 'Pizza');
    same('Café', 'cafe');
    same('Crème Brûlée', 'creme brulee');
    same('Spider-Man', 'spiderman');
    same('ice cream', 'Ice-Cream');
    same('Mac & Cheese', 'mac and cheese');
    same("Rock 'n' Roll", 'rock n roll');
    same('Straße', 'strasse');
    same('Istanbul', 'İstanbul');
  });

  it('does not auto-match plurals or different words', () => {
    expect(normalizeAnswer('pizza')).not.toBe(normalizeAnswer('pizzas'));
    expect(normalizeAnswer('cat')).not.toBe(normalizeAnswer('car'));
  });

  it('keeps emoji-only answers', () => {
    expect(normalizeAnswer('🍕')).toBe('🍕');
    expect(normalizeAnswer('🍕')).not.toBe(normalizeAnswer('🌮'));
  });

  it('looseWords keeps word boundaries', () => {
    expect(looseWords('The Lion-King!')).toBe('the lionking');
  });
});

describe('buildGroups', () => {
  const subs = [
    { playerId: 'a', answers: ['Pizza', 'tacos', 'sushi'] },
    { playerId: 'b', answers: ['pizza!', 'Pepperoni pizza', 'TACOS'] },
    { playerId: 'c', answers: ['PIZZA', 'pizza', 'burger'] }, // duplicate from same player counts once
  ];

  it('groups matching answers and scores by pile size', () => {
    const g = buildGroups(subs, [], 'classic');
    const pizza = g.find((x) => x.id === 'pizza')!;
    expect(pizza.members.map((m) => m.playerId)).toEqual(['a', 'b', 'c']);
    expect(pizza.points).toBe(3);
    expect(g.find((x) => x.id === 'tacos')!.points).toBe(2);
    expect(g.find((x) => x.id === 'sushi')!.points).toBe(0);
    expect(g[0].id).toBe('pizza'); // biggest pile first
  });

  it('applies merges from objection votes', () => {
    const g = buildGroups(subs, [['pizza', 'pepperonipizza']], 'classic');
    const pizza = g.find((x) => x.variants.includes('pepperonipizza'))!;
    expect(pizza.variants.sort()).toEqual(['pepperonipizza', 'pizza']);
    expect(pizza.members.length).toBe(3); // b wrote both but counts once
  });

  it('merges three piles at once', () => {
    const g = buildGroups(subs, [['pizza', 'pepperonipizza'], ['pizza', 'burger']], 'classic');
    const merged = g.filter((x) => x.variants.includes('pizza') || x.variants.includes('burger'));
    expect(merged.length).toBe(1);
    expect(merged[0].variants.sort()).toEqual(['burger', 'pepperonipizza', 'pizza']);
  });

  it('doubles single shot matches', () => {
    const g = buildGroups([{ playerId: 'a', answers: ['7'] }, { playerId: 'b', answers: ['7'] }], [], 'single');
    expect(g[0].points).toBe(4);
  });
});

describe('scoreRound', () => {
  it('adds the partner bonus when partners share an answer', () => {
    const subs = [
      { playerId: 'a', answers: ['cat', 'dog'] },
      { playerId: 'b', answers: ['cat', 'fish'] },
      { playerId: 'c', answers: ['dog'] },
      { playerId: 'd', answers: ['fish'] },
    ];
    const g = buildGroups(subs, [], 'partner');
    const { points, bonus } = scoreRound(g, ['a', 'b', 'c', 'd'], 'partner', [['a', 'b'], ['c', 'd']]);
    expect(bonus).toEqual({ a: 3, b: 3, c: 0, d: 0 });
    expect(points).toEqual({ a: 2 + 2 + 3, b: 2 + 2 + 3, c: 2, d: 2 });
  });
});

describe('makePartners', () => {
  it('pairs everyone, with a trio when odd', () => {
    const teams = makePartners(['a', 'b', 'c', 'd', 'e']);
    expect(teams.flat().sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(teams.map((t) => t.length).sort()).toEqual([2, 3]);
  });
});

describe('prompt deck', () => {
  it('has 80+ unique prompts', () => {
    expect(BUILT_IN_PROMPTS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(BUILT_IN_PROMPTS.map((p) => p.id)).size).toBe(BUILT_IN_PROMPTS.length);
  });
});
