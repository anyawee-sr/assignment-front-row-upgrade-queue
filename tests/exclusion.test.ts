import { describe, expect, it } from 'vitest';
import { EXCLUSION_REASONS, getEntryExclusionReason } from '../src/core/exclusion';
import { parseEntry } from '../src/core/parse';
import type { TicketQueueEntry } from '../src/core/types';
import { makeEntry, minutesFromNow, TEST_NOW } from './helpers/makeEntry';

const reasonFor = (overrides: Partial<TicketQueueEntry>, now: Date = TEST_NOW) =>
  getEntryExclusionReason(parseEntry(makeEntry(overrides)), now.getTime());

describe('entry-level exclusion', () => {
  it('keeps a valid waiting entry eligible', () => {
    expect(reasonFor({})).toBeNull();
  });

  // Test 1
  it('excludes a cancelled entry', () => {
    expect(reasonFor({ status: 'cancelled' })).toBe(EXCLUSION_REASONS.cancelled);
  });

  it('excludes an already upgraded entry', () => {
    expect(reasonFor({ status: 'upgraded' })).toBe(EXCLUSION_REASONS.upgraded);
  });

  // Test 2
  describe('after the concert starts', () => {
    it('excludes everyone once now reaches the event start', () => {
      expect(reasonFor({ eventStartsAt: TEST_NOW.toISOString() })).toBe(
        EXCLUSION_REASONS.concertStarted,
      );
      expect(reasonFor({ eventStartsAt: minutesFromNow(-1) })).toBe(
        EXCLUSION_REASONS.concertStarted,
      );
    });

    it('excludes an entry that joined the queue after the event start', () => {
      // Event starts 10 min from now, entry joins 20 min from now.
      expect(
        reasonFor({ eventStartsAt: minutesFromNow(10), joinedQueueAt: minutesFromNow(20) }),
      ).not.toBeNull();
      // Same entry once the clock passes both times.
      expect(
        reasonFor(
          { eventStartsAt: minutesFromNow(10), joinedQueueAt: minutesFromNow(20) },
          new Date(Date.parse(minutesFromNow(30))),
        ),
      ).toBe(EXCLUSION_REASONS.concertStarted);
    });
  });

  // Test 3
  it('excludes a blocked fan', () => {
    expect(reasonFor({ membership: 'blocked' })).toBe(EXCLUSION_REASONS.blocked);
  });

  // Test 4
  it.each([null, '', 'abc'])('excludes an invalid ticket value %j', (ticketValue) => {
    expect(reasonFor({ ticketValue })).toBe(EXCLUSION_REASONS.invalidTicketValue);
  });

  it.each([0, '0', -500, '-500'])('excludes a ticket value of zero or less %j', (ticketValue) => {
    expect(reasonFor({ ticketValue })).toBe(EXCLUSION_REASONS.nonPositiveTicketValue);
  });

  // E10
  it.each(['฿1500', '12abc', NaN])('excludes a malformed ticket value %j', (ticketValue) => {
    expect(reasonFor({ ticketValue })).toBe(EXCLUSION_REASONS.invalidTicketValue);
  });

  it('accepts a formatted numeric string', () => {
    expect(reasonFor({ ticketValue: '1,500' })).toBeNull();
  });

  it('excludes invalid times', () => {
    expect(reasonFor({ eventStartsAt: 'soon' })).toBe(EXCLUSION_REASONS.invalidEventStart);
    expect(reasonFor({ joinedQueueAt: 'yesterday' })).toBe(EXCLUSION_REASONS.invalidJoinTime);
  });

  it('excludes an entry that has not joined the queue yet', () => {
    expect(reasonFor({ joinedQueueAt: minutesFromNow(5) })).toBe(EXCLUSION_REASONS.notYetInQueue);
  });

  it('treats joining exactly at now as in the queue', () => {
    expect(reasonFor({ joinedQueueAt: TEST_NOW.toISOString() })).toBeNull();
  });

  it('reports only the first failing rule, in the documented order', () => {
    expect(reasonFor({ status: 'cancelled', membership: 'blocked', ticketValue: 'abc' })).toBe(
      EXCLUSION_REASONS.cancelled,
    );
    expect(reasonFor({ status: 'upgraded', membership: 'blocked' })).toBe(
      EXCLUSION_REASONS.upgraded,
    );
    expect(reasonFor({ membership: 'blocked', eventStartsAt: 'soon' })).toBe(
      EXCLUSION_REASONS.blocked,
    );
    expect(reasonFor({ eventStartsAt: minutesFromNow(-5), ticketValue: 0 })).toBe(
      EXCLUSION_REASONS.concertStarted,
    );
    expect(reasonFor({ joinedQueueAt: minutesFromNow(5), ticketValue: 0 })).toBe(
      EXCLUSION_REASONS.notYetInQueue,
    );
  });
});
