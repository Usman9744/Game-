import { describe, expect, it } from 'vitest';
import { ALIAS_FAMILIES } from '../../shared/aliases';
import { buildGroups, looseWords, normalizeAnswer } from '../../shared/scoring';
import { suggestMerges } from '../../shared/suggest';

const same = (a: string, b: string) => expect(normalizeAnswer(a), `${a} = ${b}`).toBe(normalizeAnswer(b));
const differ = (a: string, b: string) => expect(normalizeAnswer(a), `${a} ≠ ${b}`).not.toBe(normalizeAnswer(b));

describe('spelling buddies', () => {
  it('matches Roman Urdu spellings of the same food', () => {
    same('Chai', 'chaye');
    same('CHAAY', 'chai');
    same('Biriyani', 'biryani');
    same('Gol-Gappay', 'golgappa');
    same('pani puri', 'gol gappay');
    same('Nehari', 'nihari');
    same('Kabab', 'kebab');
    same('doodh pati', 'Dudh Patti');
  });

  it('matches football and cricket nicknames that mean one thing', () => {
    same('Man Utd', 'Manchester United');
    same('Barça', 'Barcelona');
    same('PSG', 'Paris Saint-Germain');
    same('CR7', 'Cristiano Ronaldo');
    same('Mo Salah', 'Mohamed Salah');
    same('Boom Boom Afridi', 'Shahid Afridi');
  });

  it('matches number words, digits and British/American spellings', () => {
    same('7', 'seven');
    same('Seven', '7');
    same('donut', 'Doughnut');
    same('gray', 'grey');
  });

  it('leaves ambiguous names and different things alone', () => {
    differ('Ronaldo', 'Cristiano Ronaldo'); // could be the Brazilian Ronaldo
    differ('Afridi', 'Shahid Afridi'); // Shahid or Shaheen
    differ('Shaheen Afridi', 'Shahid Afridi');
    differ('Man City', 'Man Utd');
    differ('chips', 'fries');
    differ('blues', 'Chelsea');
    differ('7', '8');
  });

  it('has no spelling in two families, so every match is unambiguous', () => {
    const owner = new Map<string, number>();
    ALIAS_FAMILIES.forEach((family, i) => {
      for (const spelling of family) {
        const key = looseWords(spelling).replace(/ /g, '');
        expect(key, `"${spelling}" is empty after clean-up`).not.toBe('');
        const prev = owner.get(key);
        expect(prev === undefined || prev === i, `"${spelling}" is in two families: ${ALIAS_FAMILIES[prev!]?.[0]} and ${family[0]}`).toBe(true);
        owner.set(key, i);
      }
    });
  });

  it('puts buddies in one pile and stops suggesting them as near-misses', () => {
    const groups = buildGroups([
      { playerId: 'a', answers: ['Chai', 'Biryani', 'Man Utd'] },
      { playerId: 'b', answers: ['chaye', 'biriyani', 'Manchester United'] },
      { playerId: 'c', answers: ['chai', 'nihari', 'Arsenal'] },
    ], [], 'classic');
    const pile = (word: string) => groups.find((g) => g.members.some((m) => m.raw === word))!;
    expect(pile('chaye').members).toHaveLength(3);
    expect(pile('Chai').label).toBe('Chai'); // a tie between written forms: the first one seen names the pile
    expect(pile('biriyani').members).toHaveLength(2);
    expect(pile('Man Utd').members).toHaveLength(2);
    expect(suggestMerges(groups, [])).toEqual([]);
  });
});
