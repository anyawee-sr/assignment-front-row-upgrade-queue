import { describe, expect, it } from 'vitest';
import { buildFrontRowUpgradeQueue } from '../src/core/buildFrontRowUpgradeQueue';
import { EXCLUSION_REASONS } from '../src/core/exclusion';
import type { ITicketQueueEntry } from '../src/core/types';
import { SAMPLE_EVENT_STARTS_AT, SAMPLE_NOW } from '../src/data/sample-data';
import sampleEntries from '../src/data/sample-entries.json';

// Same cast as App.tsx; the "has valid fields" tests below check what the cast assumes.
const SAMPLE_ENTRIES = sampleEntries as readonly ITicketQueueEntry[];

const STATUSES: readonly string[] = ['waiting', 'upgraded', 'cancelled'];
const MEMBERSHIPS: readonly (string | undefined)[] = ['regular', 'vip', 'blocked', undefined];

const minutesLater = (minutes: number) => new Date(SAMPLE_NOW.getTime() + minutes * 60_000);

const run = (entries: readonly ITicketQueueEntry[] = SAMPLE_ENTRIES, now = SAMPLE_NOW) =>
  buildFrontRowUpgradeQueue(entries, now);

const reasonOf = (id: string, now = SAMPLE_NOW) =>
  run(SAMPLE_ENTRIES, now).excludedEntries.find(({ entry }) => entry.id === id)?.reason;

const groupIdsOf = (id: string) =>
  run()
    .fanGroups.find((group) => group.entries.some((entry) => entry.id === id))
    ?.entries.map((entry) => entry.id);

describe('sample data', () => {
  it('has unique ids', () => {
    const ids = SAMPLE_ENTRIES.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // The JSON file is cast to ITicketQueueEntry[], so these checks replace the type check.
  it.each(SAMPLE_ENTRIES.map((entry) => [entry.id, entry] as const))(
    'has valid fields in %s',
    (_id, entry) => {
      expect(entry.fanId).toEqual(expect.any(String));
      expect(entry.fanName).toEqual(expect.any(String));
      expect(entry.joinedQueueAt).toEqual(expect.any(String));
      expect(STATUSES).toContain(entry.status);
      expect(MEMBERSHIPS).toContain(entry.membership);
    },
  );

  it('uses the same event start time as the page shows', () => {
    for (const entry of SAMPLE_ENTRIES) {
      expect(Date.parse(entry.eventStartsAt)).toBe(SAMPLE_EVENT_STARTS_AT.getTime());
    }
  });

  it('starts with Jon winning, Daenerys and Arya close behind', () => {
    expect(run().topCandidates.map(({ entry }) => entry.id)).toEqual(['jon-1', 'daenerys', 'arya']);
  });

  it('lets Daenerys win after +15 min', () => {
    expect(run(SAMPLE_ENTRIES, minutesLater(15)).winner?.entry.id).toBe('daenerys');
  });

  it('lets Daenerys win when her loyalty points are raised', () => {
    const edited = SAMPLE_ENTRIES.map((entry) =>
      entry.id === 'daenerys' ? { ...entry, loyaltyPoints: 1000 } : entry,
    );
    expect(run(edited).winner?.entry.id).toBe('daenerys');
  });

  it('has no winner once the concert starts', () => {
    expect(run(SAMPLE_ENTRIES, minutesLater(120)).winner).toBeNull();
  });

  it('shows every exclusion rule', () => {
    expect(reasonOf('ned')).toBe(EXCLUSION_REASONS.cancelled);
    expect(reasonOf('jaime')).toBe(EXCLUSION_REASONS.upgraded);
    expect(reasonOf('cersei')).toBe(EXCLUSION_REASONS.groupAlreadyUpgraded);
    expect(reasonOf('joffrey')).toBe(EXCLUSION_REASONS.blocked);
    expect(reasonOf('tommen')).toBe(EXCLUSION_REASONS.linkedToBlocked);
    expect(reasonOf('hodor')).toBe(EXCLUSION_REASONS.invalidTicketValue);
    expect(reasonOf('bronn')).toBe(EXCLUSION_REASONS.invalidTicketValue);
    expect(reasonOf('robb')).toBe(EXCLUSION_REASONS.invalidTicketValue);
    expect(reasonOf('theon')).toBe(EXCLUSION_REASONS.nonPositiveTicketValue);
    expect(reasonOf('benjen')).toBe(EXCLUSION_REASONS.notYetInQueue);
  });

  it('makes Benjen eligible after +15 min', () => {
    expect(reasonOf('benjen', minutesLater(15))).toBeUndefined();
  });

  it('links accounts the ways the demo describes', () => {
    expect(groupIdsOf('jon-1')).toEqual(['jon-1', 'jon-2']);
    expect(groupIdsOf('arya')).toEqual(['arya', 'bran', 'sansa']);
    expect(groupIdsOf('sam')).toEqual(['gilly', 'littlefinger', 'sam']);
    expect(groupIdsOf('tyrion')).toEqual(['tyrion', 'tyrion-old']);
  });

  it('penalizes Tyrion for upgrades on his old account', () => {
    const tyrion = run().fanGroups.find(({ id }) => id === 'group:tyrion')?.representative;
    expect(tyrion?.reasons).toContain('3 upgrades in last 30 days across linked accounts (-45)');
  });
});
