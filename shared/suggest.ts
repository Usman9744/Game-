import { looseWords } from './scoring';
import type { AnswerGroup, MergeSuggestion } from './types';

/** Levenshtein distance with an early exit once it exceeds `max`. */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Very small English singularizer, applied to the last word only. */
function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(s|x|z|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

const ARTICLES = /^(the|a|an) /;

type Reason = MergeSuggestion['reason'];
const PRIORITY: Record<Reason, number> = { plural: 0, article: 1, typo: 2, contains: 3 };

/** Why two answers look like the same thing, or null. Inputs come from looseWords(). */
export function nearMiss(a: string, b: string): Reason | null {
  if (!a || !b || a === b) return null;
  const wa = a.split(' ');
  const wb = b.split(' ');
  const sa = [...wa.slice(0, -1), singular(wa[wa.length - 1])].join('');
  const sb = [...wb.slice(0, -1), singular(wb[wb.length - 1])].join('');
  if (sa === sb) return 'plural';
  if (a.replace(ARTICLES, '') === b.replace(ARTICLES, '')) return 'article';
  const ca = wa.join('');
  const cb = wb.join('');
  const shortest = Math.min(ca.length, cb.length);
  const allowed = shortest >= 8 ? 2 : shortest >= 4 ? 1 : 0;
  if (allowed && editDistance(ca, cb, allowed) <= allowed) return 'typo';
  // "pizza" vs "pepperoni pizza": every word of the shorter answer appears in the longer one.
  const [short, long] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
  if (short.join('').length >= 3 && long.length > short.length && short.every((w) => long.includes(w))) return 'contains';
  return null;
}

/**
 * Pairs of piles that are probably the same answer, best first.
 * `rejected` holds group-id sets the room already voted to keep apart.
 */
export function suggestMerges(groups: AnswerGroup[], rejected: string[][] = [], limit = 5): MergeSuggestion[] {
  const out: Array<MergeSuggestion & { weight: number }> = [];
  const words = groups.map((g) => looseWords(g.label));
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const reason = nearMiss(words[i], words[j]);
      if (!reason) continue;
      const a = groups[i];
      const b = groups[j];
      if (rejected.some((set) => set.includes(a.id) && set.includes(b.id))) continue;
      out.push({
        groupIds: [a.id, b.id],
        labels: [a.label, b.label],
        reason,
        weight: PRIORITY[reason] * 100 - (a.members.length + b.members.length),
      });
    }
  }
  return out
    .sort((x, y) => x.weight - y.weight)
    .slice(0, limit)
    .map(({ weight: _w, ...s }) => s);
}
