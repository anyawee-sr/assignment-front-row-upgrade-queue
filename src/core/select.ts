import { compareIds } from './grouping';
import type { IRankedEntry } from './types';

export interface ICandidate {
  ranked: IRankedEntry;
  joinedQueueAtMs: number;
}

export const TOP_CANDIDATES_LIMIT = 3;

/**
 * Tie-break order: higher score, then earlier join time, then smaller id.
 * Negative means `a` ranks first. Ids are unique, so no two candidates are equal.
 */
export const compareCandidates = (a: ICandidate, b: ICandidate): number =>
  b.ranked.score - a.ranked.score ||
  a.joinedQueueAtMs - b.joinedQueueAtMs ||
  compareIds(a.ranked.entry.id, b.ranked.entry.id);

/**
 * Inserts a candidate into `top` (already sorted), keeping it at most `limit` long.
 *
 * The 3 paths the code can take:
 * | findIndex | top full? | result                                   |
 * | `-1`      | no        | `push` to the end                        |
 * | `-1`      | yes       | `return`, the candidate is dropped       |
 * | `0..n`    | —         | `splice` it in, then `pop` if over limit |
 *
 * At most `limit` comparisons per candidate on an array of at most limit + 1, so constant time.
 */
const insertIntoTop = (top: ICandidate[], candidate: ICandidate, limit: number): void => {
  const index = top.findIndex((current) => compareCandidates(candidate, current) < 0);

  if (index === -1) {
    if (top.length < limit) {
      top.push(candidate);
    }

    return;
  }

  top.splice(index, 0, candidate);

  if (top.length > limit) {
    top.pop();
  }
};

/**
 * Best `limit` candidates, best first, in one pass: O(n · limit) instead of sorting O(n log n).
 * Gives the same result as sorting everything with `compareCandidates` and taking the first ones.
 */
export const selectTop = (candidates: Iterable<ICandidate>, limit: number): ICandidate[] => {
  const top: ICandidate[] = [];

  for (const candidate of candidates) {
    insertIntoTop(top, candidate, limit);
  }

  return top;
};

/** Explains a win decided by tie-break, or returns null when no one else had the same score. */
export const describeTieBreak = (
  winner: ICandidate,
  candidates: readonly ICandidate[],
): string | null => {
  const tied = candidates.filter(
    (candidate) => candidate !== winner && candidate.ranked.score === winner.ranked.score,
  );

  if (tied.length === 0) {
    return null;
  }

  const sameJoinTime = tied.filter(
    (candidate) => candidate.joinedQueueAtMs === winner.joinedQueueAtMs,
  ).length;

  let decidedBy = 'joined queue earliest, then smallest id';
  if (sameJoinTime === 0) {
    decidedBy = 'joined queue earliest';
  } else if (sameJoinTime === tied.length) {
    decidedBy = 'smallest id';
  }

  const others = `${tied.length} other${tied.length === 1 ? '' : 's'}`;

  return `Tied on score with ${others}; ${decidedBy}`;
};
