import type { ITicketQueueEntry } from '../../src/core/types';

export const TEST_NOW = new Date('2026-12-02T18:00:00.000Z');

let counter = 0;

/**
 * Builds a valid, eligible entry. Every field has a sensible default and
 * identifiers are unique per call, so entries never link unless a test says so.
 */
export const makeEntry = (overrides: Partial<ITicketQueueEntry> = {}): ITicketQueueEntry => {
  counter += 1;
  const n = String(counter).padStart(4, '0');
  return {
    id: `e${n}`,
    fanId: `fan-${n}`,
    fanName: `Fan ${n}`,
    ticketValue: 1000,
    joinedQueueAt: '2026-12-02T17:30:00.000Z', // 30 min before TEST_NOW
    eventStartsAt: '2026-12-02T20:00:00.000Z', // 2 h after TEST_NOW
    status: 'waiting',
    loyaltyPoints: 0,
    upgradesLast30Days: 0,
    membership: 'regular',
    phoneNumber: `09${n}0000`,
    deviceId: `device-${n}`,
    paymentAccount: `pay-${n}`,
    ...overrides,
  };
};

/** Minutes relative to TEST_NOW as an ISO string (negative = in the past). */
export const minutesFromNow = (minutes: number): string =>
  new Date(TEST_NOW.getTime() + minutes * 60_000).toISOString();
