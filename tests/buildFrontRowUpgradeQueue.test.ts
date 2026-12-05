import { describe, expect, it } from 'vitest';
import { buildFrontRowUpgradeQueue } from '../src/core/buildFrontRowUpgradeQueue';
import { EXCLUSION_REASONS } from '../src/core/exclusion';
import type { TFrontRowUpgradeResult, TTicketQueueEntry } from '../src/core/types';
import { makeEntry, minutesFromNow, TEST_NOW } from './helpers/makeEntry';

const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }

  return value;
};

const summarize = (result: TFrontRowUpgradeResult) => ({
  winner: result.winner?.entry.id ?? null,
  topCandidates: result.topCandidates.map(({ entry }) => entry.id),
  fanGroups: result.fanGroups.map(({ id, representative }) => [id, representative?.entry.id]),
  excludedEntries: result.excludedEntries.map(({ entry, reason }) => [entry.id, reason]),
});

const sampleEntries = (): TTicketQueueEntry[] => [
  makeEntry({ id: 'a', joinedQueueAt: minutesFromNow(-90) }),
  makeEntry({ id: 'b', joinedQueueAt: minutesFromNow(-50), deviceId: 'shared' }),
  makeEntry({ id: 'c', joinedQueueAt: minutesFromNow(-70), deviceId: 'shared' }),
  makeEntry({ id: 'd', joinedQueueAt: minutesFromNow(-40), loyaltyPoints: 400 }),
  makeEntry({ id: 'e', status: 'cancelled' }),
  makeEntry({ id: 'f', joinedQueueAt: minutesFromNow(-80), phoneNumber: '0811111111' }),
  makeEntry({ id: 'g', membership: 'blocked', phoneNumber: '081-111-1111' }),
  makeEntry({ id: 'h', joinedQueueAt: minutesFromNow(-40), loyaltyPoints: 400 }),
];

describe('buildFrontRowUpgradeQueue', () => {
  it('picks the highest score as the winner', () => {
    const result = buildFrontRowUpgradeQueue(sampleEntries(), TEST_NOW);
    expect(result.winner?.entry.id).toBe('a');
    expect(result.winner?.reasons).toContain('Waited 90 min (+90)');
  });

  it('lists up to 3 representatives as top candidates, best first', () => {
    const result = buildFrontRowUpgradeQueue(sampleEntries(), TEST_NOW);
    expect(result.topCandidates.map(({ entry }) => entry.id)).toEqual(['a', 'c', 'd']);
  });

  it('keeps one representative per fan group', () => {
    const result = buildFrontRowUpgradeQueue(sampleEntries(), TEST_NOW);
    const group = result.fanGroups.find(({ id }) => id === 'group:b');
    expect(group?.entries.map(({ id }) => id)).toEqual(['b', 'c']);
    expect(group?.representative?.entry.id).toBe('c');
  });

  it('reports excluded entries with their reason', () => {
    const result = buildFrontRowUpgradeQueue(sampleEntries(), TEST_NOW);
    expect(summarize(result).excludedEntries).toEqual([
      ['e', EXCLUSION_REASONS.cancelled],
      ['f', EXCLUSION_REASONS.linkedToBlocked],
      ['g', EXCLUSION_REASONS.blocked],
    ]);
  });

  it('gives a group without eligible entries no representative', () => {
    const result = buildFrontRowUpgradeQueue(sampleEntries(), TEST_NOW);
    expect(result.fanGroups.find(({ id }) => id === 'group:f')?.representative).toBeNull();
  });

  it('puts every entry in exactly one fan group', () => {
    const entries = sampleEntries();
    const result = buildFrontRowUpgradeQueue(entries, TEST_NOW);
    const grouped = result.fanGroups.flatMap((group) => group.entries.map(({ id }) => id));
    expect(grouped.sort()).toEqual(entries.map(({ id }) => id).sort());
  });

  // Tests 1–4: `favorite` waited longest, so it wins unless the rule excludes it.
  describe('cannot win', () => {
    const run = (favorite: Partial<TTicketQueueEntry>) =>
      buildFrontRowUpgradeQueue(
        [
          makeEntry({ id: 'favorite', joinedQueueAt: minutesFromNow(-120), ...favorite }),
          makeEntry({ id: 'runner-up', joinedQueueAt: minutesFromNow(-30) }),
        ],
        TEST_NOW,
      );

    it('lets the favorite win when nothing excludes it', () => {
      expect(run({}).winner?.entry.id).toBe('favorite');
    });

    it.each([
      ['a cancelled entry', { status: 'cancelled' }, EXCLUSION_REASONS.cancelled],
      [
        'an entry after the concert starts',
        { eventStartsAt: minutesFromNow(-1) },
        EXCLUSION_REASONS.concertStarted,
      ],
      ['a blocked fan', { membership: 'blocked' }, EXCLUSION_REASONS.blocked],
      ['an invalid ticket value', { ticketValue: 'abc' }, EXCLUSION_REASONS.invalidTicketValue],
      ['a zero ticket value', { ticketValue: 0 }, EXCLUSION_REASONS.nonPositiveTicketValue],
    ] as const)('%s', (_name, favorite: Partial<TTicketQueueEntry>, reason) => {
      const result = run(favorite);

      expect(result.winner?.entry.id).toBe('runner-up');
      expect(result.topCandidates.map(({ entry }) => entry.id)).toEqual(['runner-up']);
      expect(result.excludedEntries).toEqual([
        { entry: expect.objectContaining({ id: 'favorite' }), reason },
      ]);
    });
  });

  // Test 7
  it('gives the same winner for the same input', () => {
    const entries = sampleEntries();
    expect(summarize(buildFrontRowUpgradeQueue(entries, TEST_NOW))).toEqual(
      summarize(buildFrontRowUpgradeQueue(entries, TEST_NOW)),
    );
  });

  // E7
  it('gives the same result for any input order', () => {
    const entries = sampleEntries();
    const expected = summarize(buildFrontRowUpgradeQueue(entries, TEST_NOW));

    for (let shift = 0; shift < entries.length; shift += 1) {
      const rotated = [...entries.slice(shift), ...entries.slice(0, shift)];
      expect(summarize(buildFrontRowUpgradeQueue(rotated, TEST_NOW))).toEqual(expected);
      expect(summarize(buildFrontRowUpgradeQueue([...rotated].reverse(), TEST_NOW))).toEqual(
        expected,
      );
    }
  });

  // E8
  it('does not mutate the input', () => {
    const entries = deepFreeze(sampleEntries());
    const before = structuredClone(entries);

    expect(() => buildFrontRowUpgradeQueue(entries, TEST_NOW)).not.toThrow();
    expect(entries).toEqual(before);
  });

  // E2
  it('penalizes upgrades spread across linked accounts', () => {
    const result = buildFrontRowUpgradeQueue(
      [
        makeEntry({ id: 'clean', deviceId: 'shared', upgradesLast30Days: 0 }),
        makeEntry({
          id: 'history',
          deviceId: 'shared',
          status: 'cancelled',
          upgradesLast30Days: 3,
        }),
        makeEntry({ id: 'other', joinedQueueAt: minutesFromNow(-20) }),
      ],
      TEST_NOW,
    );

    const clean = result.fanGroups.find(({ id }) => id === 'group:clean')?.representative;
    expect(clean?.reasons).toContain('3 upgrades in last 30 days across linked accounts (-45)');
    expect(result.winner?.entry.id).toBe('other');
  });

  // E9
  it('makes a future entry eligible once the clock passes its join time', () => {
    const entries = [makeEntry({ id: 'later', joinedQueueAt: minutesFromNow(10) })];

    const before = buildFrontRowUpgradeQueue(entries, TEST_NOW);
    expect(before.winner).toBeNull();
    expect(before.excludedEntries[0]?.reason).toBe(EXCLUSION_REASONS.notYetInQueue);

    const after = buildFrontRowUpgradeQueue(entries, new Date(Date.parse(minutesFromNow(15))));
    expect(after.winner?.entry.id).toBe('later');
    expect(after.excludedEntries).toEqual([]);
  });

  // E11
  it('returns no winner for an empty input', () => {
    expect(buildFrontRowUpgradeQueue([], TEST_NOW)).toEqual({
      winner: null,
      topCandidates: [],
      fanGroups: [],
      excludedEntries: [],
    });
  });

  // E11
  it('returns no winner when everyone is excluded', () => {
    const result = buildFrontRowUpgradeQueue(
      [makeEntry({ status: 'cancelled' }), makeEntry({ ticketValue: 'abc' })],
      TEST_NOW,
    );
    expect(result.winner).toBeNull();
    expect(result.topCandidates).toEqual([]);
    expect(result.excludedEntries).toHaveLength(2);
  });

  it('explains a win decided by tie-break', () => {
    const result = buildFrontRowUpgradeQueue(
      [
        makeEntry({ id: 'early', joinedQueueAt: minutesFromNow(-30) }),
        makeEntry({ id: 'late', joinedQueueAt: minutesFromNow(-10), loyaltyPoints: 400 }),
      ],
      TEST_NOW,
    );
    expect(result.topCandidates.map(({ score }) => score)).toEqual([32, 32]);
    expect(result.winner?.entry.id).toBe('early');
    expect(result.winner?.reasons).toContain('Tied on score with 1 other; joined queue earliest');
    expect(result.topCandidates[0]).toBe(result.winner);
  });
});
