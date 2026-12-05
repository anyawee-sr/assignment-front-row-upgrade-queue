import { getEntryExclusionReason, getGroupExclusionReason } from './exclusion';
import { compareIds, groupEntries, type TEntryGroup } from './grouping';
import { parseEntry, type TParsedEntry } from './parse';
import { countGroupUpgrades, createScoring, scoreEntry, type TScoring } from './scoring';
import { describeTieBreak, selectTop, TOP_CANDIDATES_LIMIT, type TCandidate } from './select';
import type {
  TBuildQueueOptions,
  TExcludedEntry,
  TFrontRowUpgradeResult,
  TRankedEntry,
  TTicketQueueEntry,
} from './types';

type TGroupRanking = {
  group: TEntryGroup;
  representative: TCandidate | null;
  excluded: TExcludedEntry[];
};

/** Excludes ineligible entries of one group and picks its best eligible entry. */
const rankGroup = (
  group: TEntryGroup,
  parsedByEntry: ReadonlyMap<TTicketQueueEntry, TParsedEntry>,
  nowMs: number,
  scoring: TScoring,
): TGroupRanking => {
  const groupReason = getGroupExclusionReason(group.entries);
  const groupUpgrades = countGroupUpgrades(group.entries);

  const candidates: TCandidate[] = [];
  const excluded: TExcludedEntry[] = [];

  for (const entry of group.entries) {
    const parsed = parsedByEntry.get(entry) ?? parseEntry(entry);
    const reason = getEntryExclusionReason(parsed, nowMs) ?? groupReason;

    if (reason !== null) {
      excluded.push({ entry, reason });
      continue;
    }

    const { ticketValue, joinedQueueAtMs } = parsed;

    // Unreachable: the entry-level rules already reject missing values.
    if (ticketValue === null || joinedQueueAtMs === null) {
      continue;
    }

    candidates.push({
      ranked: scoreEntry({ entry, ticketValue, joinedQueueAtMs, groupUpgrades }, nowMs, scoring),
      joinedQueueAtMs,
    });
  }

  return {
    group,
    representative: selectTop(candidates, 1)[0] ?? null,
    excluded,
  };
};

/**
 * Picks the fan who gets the front row upgrade.
 * Groups linked entries, keeps one representative per group,
 * then picks the winner and the top candidates from the representatives.
 * Doesn't mutate the input and gives the same result for any input order.
 * `options.modes` is optional, so the 2-argument call from the task still works.
 */
export const buildFrontRowUpgradeQueue = (
  entries: readonly TTicketQueueEntry[],
  now: Date,
  options: TBuildQueueOptions = {},
): TFrontRowUpgradeResult => {
  const nowMs = now.getTime();
  const scoring = createScoring(options.modes);
  const parsedByEntry = new Map(entries.map((entry) => [entry, parseEntry(entry)]));
  const rankings = groupEntries(entries).map((group) =>
    rankGroup(group, parsedByEntry, nowMs, scoring),
  );

  const representatives = rankings.flatMap(({ representative }) =>
    representative === null ? [] : [representative],
  );

  const top = selectTop(representatives, TOP_CANDIDATES_LIMIT);
  const winner = top[0] ?? null;

  const tieBreakReason = winner === null ? null : describeTieBreak(winner, representatives);
  const winnerRanked =
    winner === null || tieBreakReason === null
      ? (winner?.ranked ?? null)
      : {
          ...winner.ranked,
          reasons: [...winner.ranked.reasons, tieBreakReason],
        };

  /**
   * Turns an internal `TCandidate` into the public `TRankedEntry` (drops `joinedQueueAtMs`).
   * The winner shows the same object everywhere: winner, topCandidates[0] and its group.
   * `winnerRanked !== null` is always true for the winner; it's only there so TypeScript
   * knows the result is never null.
   */
  const toRankedEntry = (candidate: TCandidate): TRankedEntry =>
    candidate === winner && winnerRanked !== null ? winnerRanked : candidate.ranked;

  return {
    winner: winnerRanked,
    topCandidates: top.map(toRankedEntry),
    fanGroups: rankings.map(({ group, representative }) => ({
      id: group.id,
      entries: group.entries,
      representative: representative === null ? null : toRankedEntry(representative),
      connectionReasons: group.connectionReasons,
    })),
    excludedEntries: rankings
      .flatMap(({ excluded }) => excluded)
      .sort((a, b) => compareIds(a.entry.id, b.entry.id)),
  };
};
