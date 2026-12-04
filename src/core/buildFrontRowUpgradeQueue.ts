import { getEntryExclusionReason, getGroupExclusionReason } from './exclusion';
import { compareIds, groupEntries, type EntryGroup } from './grouping';
import { parseEntry, type ParsedEntry } from './parse';
import { countGroupUpgrades, createScoring, scoreEntry, type Scoring } from './scoring';
import { describeTieBreak, selectTop, TOP_CANDIDATES_LIMIT, type Candidate } from './select';
import type {
  BuildQueueOptions,
  ExcludedEntry,
  FrontRowUpgradeResult,
  RankedEntry,
  TicketQueueEntry,
} from './types';

type GroupRanking = {
  group: EntryGroup;
  representative: Candidate | null;
  excluded: ExcludedEntry[];
};

/** Excludes ineligible entries of one group and picks its best eligible entry. */
const rankGroup = (
  group: EntryGroup,
  parsedByEntry: ReadonlyMap<TicketQueueEntry, ParsedEntry>,
  nowMs: number,
  scoring: Scoring,
): GroupRanking => {
  const groupReason = getGroupExclusionReason(group.entries);
  const groupUpgrades = countGroupUpgrades(group.entries);

  const candidates: Candidate[] = [];
  const excluded: ExcludedEntry[] = [];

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
  entries: readonly TicketQueueEntry[],
  now: Date,
  options: BuildQueueOptions = {},
): FrontRowUpgradeResult => {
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
   * Turns an internal `Candidate` into the public `RankedEntry` (drops `joinedQueueAtMs`).
   * The winner shows the same object everywhere: winner, topCandidates[0] and its group.
   * `winnerRanked !== null` is always true for the winner; it's only there so TypeScript
   * knows the result is never null.
   */
  const toRankedEntry = (candidate: Candidate): RankedEntry =>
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
