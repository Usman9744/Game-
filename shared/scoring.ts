import { buildAliasMap } from './aliases';
import { SCORING, type AnswerGroup, type GroupMember, type Mode } from './types';

const FOLD: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ı: 'i', þ: 'th' };

/**
 * Lowercase words with accents and punctuation removed: "Café!" -> "cafe", "Spider-Man" -> "spiderman",
 * "Mac & Cheese" -> "mac and cheese". Used for matching and for near-miss suggestions.
 */
export function looseWords(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // strip accents
    .toLowerCase()
    .replace(/[ßæœøłđıþ]/g, (c) => FOLD[c])
    .replace(/['’‘`´-]/g, '') // apostrophes and hyphens join words: rock'n'roll, t-shirt
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const compactWords = (raw: string) => looseWords(raw).replace(/ /g, '');
const ALIASES = buildAliasMap(compactWords);

/**
 * The key two answers must share to match automatically.
 * Ignores capitals, spaces, accents and punctuation ("Ice-cream!" = "icecream" = "Ice Cream"), and
 * treats known spellings of the same thing as one ("chaye" = "chai", "Man Utd" = "Manchester United").
 * Other plurals, typos and synonyms are NOT auto-matched: they are suggested, and the group votes.
 */
export function normalizeAnswer(raw: string): string {
  const compact = compactWords(raw);
  if (compact) return ALIASES.get(compact) ?? compact;
  // Answers made only of emoji/symbols: match on the exact text (ignoring case and spacing).
  return raw.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function cleanAnswer(raw: string, maxLen: number): string {
  return raw.normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/** Tiny union-find over normalized keys; merges always point at the alphabetically-first key. */
export class Merges {
  private parent = new Map<string, string>();
  constructor(pairs: Array<[string, string]> = []) {
    for (const [a, b] of pairs) this.union(a, b);
  }
  find(k: string): string {
    let p = this.parent.get(k);
    if (p === undefined || p === k) return k;
    p = this.find(p);
    this.parent.set(k, p);
    return p;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return;
    if (ra < rb) this.parent.set(rb, ra);
    else this.parent.set(ra, rb);
  }
}

export interface Submission {
  playerId: string;
  answers: string[];
}

/** Points each player in a pile of `size` gets. `multiplier` is 2 in a double-points final round. */
export function pointsForPile(size: number, mode: Mode, multiplier = 1): number {
  if (size < 2) return 0;
  const base = size * SCORING.perPlayerInPile;
  return (mode === 'single' ? base * SCORING.singleShotMultiplier : base) * multiplier;
}

/** Group every submitted answer into piles. A player counts at most once per pile. */
export function buildGroups(subs: Submission[], merges: Array<[string, string]>, mode: Mode, multiplier = 1): AnswerGroup[] {
  const uf = new Merges(merges);
  const piles = new Map<string, { members: GroupMember[]; variants: Map<string, number>; raws: Map<string, number> }>();

  for (const sub of subs) {
    const seenRoots = new Set<string>();
    for (const raw of sub.answers) {
      const key = normalizeAnswer(raw);
      if (!key) continue;
      const root = uf.find(key);
      let pile = piles.get(root);
      if (!pile) {
        pile = { members: [], variants: new Map(), raws: new Map() };
        piles.set(root, pile);
      }
      pile.variants.set(key, (pile.variants.get(key) ?? 0) + 1);
      if (seenRoots.has(root)) continue; // duplicate answer from the same player counts once
      seenRoots.add(root);
      pile.members.push({ playerId: sub.playerId, raw: raw.trim() });
      const display = raw.trim();
      pile.raws.set(display, (pile.raws.get(display) ?? 0) + 1);
    }
  }

  const groups: AnswerGroup[] = [];
  for (const [id, pile] of piles) {
    // Label = most common written form (ties: first seen).
    let label = '';
    let best = -1;
    for (const [r, n] of pile.raws) if (n > best) { best = n; label = r; }
    groups.push({
      id,
      label,
      variants: [...pile.variants.keys()],
      members: pile.members,
      points: pointsForPile(pile.members.length, mode, multiplier),
    });
  }
  groups.sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label));
  return groups;
}

/** Points per player for the round, plus the partner bonus portion (already included in points). */
export function scoreRound(
  groups: AnswerGroup[],
  playerIds: string[],
  mode: Mode,
  partners: string[][],
): { points: Record<string, number>; bonus: Record<string, number> } {
  const points: Record<string, number> = {};
  const bonus: Record<string, number> = {};
  for (const id of playerIds) { points[id] = 0; bonus[id] = 0; }

  for (const g of groups) for (const m of g.members) if (m.playerId in points) points[m.playerId] += g.points;

  if (mode === 'partner') {
    const partnerOf = new Map<string, string[]>();
    for (const team of partners) for (const id of team) partnerOf.set(id, team.filter((x) => x !== id));
    for (const g of groups) {
      const inPile = new Set(g.members.map((m) => m.playerId));
      for (const id of inPile) {
        if (!(id in points)) continue;
        if ((partnerOf.get(id) ?? []).some((p) => inPile.has(p))) {
          bonus[id] += SCORING.partnerBonus;
          points[id] += SCORING.partnerBonus;
        }
      }
    }
  }
  return { points, bonus };
}

/** Pair players up randomly; with an odd count the last team is a trio. */
export function makePartners(ids: string[], rand: () => number = Math.random): string[][] {
  const shuffled = [...ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const teams: string[][] = [];
  for (let i = 0; i + 1 < shuffled.length; i += 2) teams.push([shuffled[i], shuffled[i + 1]]);
  if (shuffled.length % 2 === 1 && shuffled.length > 0) {
    if (teams.length) teams[teams.length - 1].push(shuffled[shuffled.length - 1]);
    else teams.push([shuffled[0]]);
  }
  return teams;
}
