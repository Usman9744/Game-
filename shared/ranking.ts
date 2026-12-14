import { RANK, type SameOrder } from './types';
import { cleanAnswer } from './scoring';

/** How a ranked option is stored as an answer pile: "#1 Messi". Same option at the same rank = a match. */
export const rankAnswer = (index: number, option: string) => `#${index + 1} ${option}`;

/** "#1 Messi" -> { rank: 1, option: "Messi" } (null for anything else). */
export function parseRankAnswer(answer: string): { rank: number; option: string } | null {
  const m = /^#(\d+) (.+)$/.exec(answer);
  return m ? { rank: Number(m[1]), option: m[2] } : null;
}

/**
 * Clean a player's (possibly partial) ranking: only the prompt's options, each once, in order.
 * Returns the options from rank 1 down.
 */
export function cleanRanking(input: unknown, options: string[]): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const raw of input.slice(0, options.length)) {
    const opt = options.find((o) => o === String(raw ?? ''));
    if (!opt || out.includes(opt)) break; // stop at the first gap or repeat: ranks must be filled in order
    out.push(opt);
  }
  // With only one option left, its place is decided.
  if (out.length === options.length - 1) out.push(options.find((o) => !out.includes(o))!);
  return out;
}

/** Validate the options of a custom ranking prompt (3–5 distinct, non-empty). */
export function cleanOptions(input: unknown): string[] | null {
  if (!Array.isArray(input)) return null;
  const out: string[] = [];
  for (const raw of input) {
    const o = cleanAnswer(String(raw ?? ''), RANK.maxOptionLength);
    if (o && !out.some((x) => x.toLowerCase() === o.toLowerCase())) out.push(o);
  }
  return out.length >= RANK.minOptions && out.length <= RANK.maxOptions ? out : null;
}

/**
 * The same-order bonus: players whose full ranking is identical to at least one other player's.
 * Partial rankings never count.
 */
export function scoreSameOrders(
  rankings: Array<{ playerId: string; order: string[] }>,
  optionCount: number,
  multiplier = 1,
): { sameOrders: SameOrder[]; bonusByPlayer: Record<string, number> } {
  const byOrder = new Map<string, { players: string[]; order: string[] }>();
  for (const r of rankings) {
    if (r.order.length !== optionCount) continue;
    const key = JSON.stringify(r.order);
    const entry = byOrder.get(key) ?? { players: [], order: r.order };
    entry.players.push(r.playerId);
    byOrder.set(key, entry);
  }
  const bonus = RANK.sameOrderBonus * multiplier;
  const sameOrders: SameOrder[] = [];
  const bonusByPlayer: Record<string, number> = {};
  for (const r of rankings) bonusByPlayer[r.playerId] = 0;
  for (const e of byOrder.values()) {
    if (e.players.length < 2) continue;
    sameOrders.push({ ...e, bonus });
    for (const id of e.players) bonusByPlayer[id] = bonus;
  }
  sameOrders.sort((a, b) => b.players.length - a.players.length);
  return { sameOrders, bonusByPlayer };
}
