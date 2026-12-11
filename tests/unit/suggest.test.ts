import { describe, expect, it } from 'vitest';
import { editDistance, nearMiss, suggestMerges } from '../../shared/suggest';
import { buildGroups } from '../../shared/scoring';

describe('nearMiss', () => {
  it('spots plurals', () => {
    expect(nearMiss('taco', 'tacos')).toBe('plural');
    expect(nearMiss('cherry', 'cherries')).toBe('plural');
    expect(nearMiss('box', 'boxes')).toBe('plural');
    expect(nearMiss('hot dog', 'hot dogs')).toBe('plural');
  });
  it('spots leading articles', () => {
    expect(nearMiss('the lion king', 'lion king')).toBe('article');
  });
  it('spots typos, more leniently for longer words', () => {
    expect(nearMiss('banana', 'bannana')).toBe('typo');
    expect(nearMiss('spaghetti', 'spagetty')).toBe('typo');
    expect(nearMiss('cat', 'car')).toBeNull(); // too short to guess
  });
  it('spots one answer inside another', () => {
    expect(nearMiss('pizza', 'pepperoni pizza')).toBe('contains');
  });
  it('ignores unrelated answers', () => {
    expect(nearMiss('pizza', 'sushi')).toBeNull();
  });
  it('editDistance', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});

describe('suggestMerges', () => {
  const subs = [
    { playerId: 'a', answers: ['Taco', 'pizza', 'bannana'] },
    { playerId: 'b', answers: ['tacos', 'Pepperoni pizza', 'banana'] },
    { playerId: 'c', answers: ['tacos', 'sushi', 'banana'] },
  ];
  const groups = buildGroups(subs, [], 'classic');

  it('lists likely pairs, plurals first', () => {
    const s = suggestMerges(groups);
    expect(s[0].reason).toBe('plural');
    expect(s.map((x) => x.groupIds.slice().sort().join('+'))).toEqual(
      expect.arrayContaining(['taco+tacos', 'banana+bannana', 'pepperonipizza+pizza']),
    );
  });

  it('skips pairs the room already rejected', () => {
    const s = suggestMerges(groups, [['tacos', 'taco']]);
    expect(s.some((x) => x.groupIds.includes('taco'))).toBe(false);
  });
});
