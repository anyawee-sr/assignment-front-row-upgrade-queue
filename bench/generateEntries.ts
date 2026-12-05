import type { TTicketQueueEntry } from '../src/core/types';

type TRandom = () => number;

/** Fixed "now" for generated data, so every run scores the same way. */
export const BENCH_NOW = new Date('2026-12-12T18:00:00+07:00');

const EVENT_STARTS_AT = new Date(BENCH_NOW.getTime() + 2 * 60 * 60_000).toISOString();
const MAX_WAIT_MINUTES = 180;

const HUGE_GROUP_SIZE = 10_000;
const CHAIN_LENGTH = 1_000;
const SHARED_DEVICE_RATE = 0.2;
/** About 4 entries per shared device. */
const ENTRIES_PER_SHARED_DEVICE = 4;

/**
 * mulberry32: a tiny seeded random number generator (returns 0 ≤ n < 1).
 * Only used to generate test data
 */
const mulberry32 = (seed: number): TRandom => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const pad = (value: number): string => String(value).padStart(8, '0');

const pickStatus = (random: TRandom): TTicketQueueEntry['status'] => {
  const roll = random();

  if (roll < 0.05) {
    return 'cancelled';
  }

  if (roll < 0.06) {
    return 'upgraded';
  }

  return 'waiting';
};

const pickMembership = (random: TRandom): TTicketQueueEntry['membership'] => {
  const roll = random();

  if (roll < 0.01) {
    return 'blocked';
  }

  if (roll < 0.11) {
    return 'vip';
  }

  return 'regular';
};

const pickTicketValue = (random: TRandom): TTicketQueueEntry['ticketValue'] => {
  const roll = random();

  if (roll < 0.02) {
    return 'abc';
  }

  if (roll < 0.03) {
    return 0;
  }

  return Math.round(500 + random() * 9_500);
};

/**
 * Entries in the chain link only to their neighbours:
 * 2j and 2j+1 share a phone, 2j-1 and 2j share a device, so the whole chain is one group.
 */
const chainLinks = (position: number) => ({
  phoneNumber: `07${pad(Math.floor(position / 2))}`,
  deviceId: `chain-${Math.floor((position + 1) / 2)}`,
});

/**
 * Generates realistic queue data with the same result for the same seed:
 * one huge group sharing a device (~10k entries), one long chain (~1k entries),
 * ~20% of the rest sharing a device in small groups, ~5% cancelled.
 */
export const generateEntries = (count: number, seed: number): TTicketQueueEntry[] => {
  const random = mulberry32(seed);
  const hugeGroupSize = Math.min(HUGE_GROUP_SIZE, Math.floor(count / 10));
  const chainLength = Math.min(CHAIN_LENGTH, Math.floor(count / 100));
  const sharedDeviceCount = Math.max(
    1,
    Math.floor((count * SHARED_DEVICE_RATE) / ENTRIES_PER_SHARED_DEVICE),
  );

  const entries: TTicketQueueEntry[] = [];

  for (let index = 0; index < count; index++) {
    const id = `g${pad(index)}`;
    const chainPosition = index - hugeGroupSize;

    let links: Pick<TTicketQueueEntry, 'phoneNumber' | 'deviceId'> = {
      phoneNumber: `08${pad(index)}`,
      deviceId: `dev-${index}`,
    };

    if (index < hugeGroupSize) {
      links = { ...links, deviceId: 'dev-huge-group' };
    } else if (chainPosition < chainLength) {
      links = chainLinks(chainPosition);
    } else if (random() < SHARED_DEVICE_RATE) {
      links = { ...links, deviceId: `dev-shared-${Math.floor(random() * sharedDeviceCount)}` };
    }

    const waitedMinutes = Math.floor(random() * MAX_WAIT_MINUTES);

    entries.push({
      id,
      fanId: `fan-${index}`,
      fanName: `Fan ${index}`,
      ticketValue: pickTicketValue(random),
      joinedQueueAt: new Date(BENCH_NOW.getTime() - waitedMinutes * 60_000).toISOString(),
      eventStartsAt: EVENT_STARTS_AT,
      status: pickStatus(random),
      loyaltyPoints: Math.floor(random() * 2_000),
      upgradesLast30Days: random() < 0.1 ? 1 + Math.floor(random() * 3) : 0,
      membership: pickMembership(random),
      paymentAccount: `pay-${index}`,
      ...links,
    });
  }

  return entries;
};
