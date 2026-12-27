/** Which motions a trek accepts: everything taught up to that point, nothing more. */
import { SKILLS } from '../content/skills';
import { parseKeys } from '../engine/keys';
import type { Level } from '../content/types';

export interface Allowed { moves: string[]; counts: boolean }

/** `order` is every level in play order, so par never depends on how you got here. */
export function allowedMoves(level: Level, order: Level[]): Allowed {
  const known = new Set<string>();
  for (const l of order) {
    l.cards.forEach((c) => known.add(c));
    if (l.id === level.id) break;
  }
  const moves = SKILLS.filter((s) => known.has(s.id)).flatMap((s) => s.moves ?? []);
  return { moves: [...new Set(moves)], counts: known.has('count') };
}

/** Could `typed` (keys since the command began, without the count) still become a lit motion? */
export function isLit(typed: string[], allowed: Allowed): boolean {
  if (typed.length === 1 && /^\d$/.test(typed[0])) {
    if (typed[0] !== '0') return allowed.counts;
    return allowed.moves.includes('0') || allowed.counts;
  }
  return allowed.moves.some((move) => {
    if (move.endsWith('{c}')) return typed[0] === move[0] && typed.length <= 2;
    const keys = parseKeys(move);
    return typed.length <= keys.length && typed.every((k, i) => k === keys[i]);
  });
}
