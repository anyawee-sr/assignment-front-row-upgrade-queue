import type { TicketQueueEntry } from '../core/types';

/** Fixed starting time for the demo (never `Date.now()`), 2 hours before the show. */
export const SAMPLE_NOW = new Date('2026-12-12T18:00:00+07:00');

/** Every sample entry is for the same show, so the page can show one start time. */
export const SAMPLE_EVENT_STARTS_AT = new Date('2026-12-12T20:00:00+07:00');

const at = (time: string): string => `2026-12-12T${time}:00+07:00`;

const entry = (
  fields: Pick<TicketQueueEntry, 'id' | 'fanName' | 'joinedQueueAt'> & Partial<TicketQueueEntry>,
): TicketQueueEntry => ({
  fanId: `fan-${fields.id}`,
  ticketValue: 1000,
  eventStartsAt: SAMPLE_EVENT_STARTS_AT.toISOString(),
  status: 'waiting',
  loyaltyPoints: 0,
  upgradesLast30Days: 0,
  membership: 'regular',
  ...fields,
});

/**
 * Demo queue with an example of every rule. At SAMPLE_NOW the winner is Jon;
 * press "+15 min" (or raise Daenerys's loyalty points to 1000) and Daenerys takes the lead.
 */
export const SAMPLE_ENTRIES: readonly TicketQueueEntry[] = [
  // Current winner, plus a second entry from the same fan account.
  entry({
    id: 'jon-1',
    fanName: 'Jon',
    fanId: 'fan-jon',
    joinedQueueAt: at('17:00'),
    loyaltyPoints: 200,
    ticketValue: '2,500',
  }),
  entry({
    id: 'jon-2',
    fanName: 'Jon',
    fanId: 'fan-jon',
    joinedQueueAt: at('17:30'),
    loyaltyPoints: 200,
    ticketValue: 2500,
  }),

  // Close behind: crosses the 60 min long wait bonus after "+15 min".
  entry({
    id: 'daenerys',
    fanName: 'Daenerys',
    joinedQueueAt: at('17:06'),
    membership: 'vip',
    loyaltyPoints: 300,
    ticketValue: 3000,
  }),

  // Indirect link: Arya ─phone─ Sansa ─device─ Bran. Phone numbers are written differently.
  entry({
    id: 'arya',
    fanName: 'Arya',
    joinedQueueAt: at('17:10'),
    loyaltyPoints: 600,
    ticketValue: 1500,
    phoneNumber: '0812345678',
  }),
  entry({
    id: 'sansa',
    fanName: 'Sansa',
    joinedQueueAt: at('17:30'),
    phoneNumber: '081-234-5678',
    deviceId: 'dev-winterfell',
  }),
  entry({
    id: 'bran',
    fanName: 'Bran',
    joinedQueueAt: at('17:40'),
    deviceId: 'DEV-WINTERFELL ',
  }),

  // Bridge account: Littlefinger is cancelled but still links Sam and Gilly.
  entry({
    id: 'sam',
    fanName: 'Samwell',
    joinedQueueAt: at('17:15'),
    ticketValue: 2000,
    paymentAccount: 'KBANK-111',
  }),
  entry({
    id: 'littlefinger',
    fanName: 'Petyr',
    joinedQueueAt: at('17:05'),
    status: 'cancelled',
    paymentAccount: 'kbank-111',
    deviceId: 'dev-oldtown',
  }),
  entry({ id: 'gilly', fanName: 'Gilly', joinedQueueAt: at('17:20'), deviceId: 'dev-oldtown' }),

  // Upgrade history moved to a second account still costs points.
  entry({
    id: 'tyrion',
    fanName: 'Tyrion',
    joinedQueueAt: at('16:50'),
    ticketValue: 2000,
    deviceId: 'dev-tyrion',
  }),
  entry({
    id: 'tyrion-old',
    fanName: 'Tyrion',
    joinedQueueAt: at('16:00'),
    status: 'cancelled',
    upgradesLast30Days: 3,
    deviceId: 'dev-tyrion',
  }),

  // Linked to a blocked account: Tommen waited long but can't win.
  entry({
    id: 'joffrey',
    fanName: 'Joffrey',
    joinedQueueAt: at('16:20'),
    membership: 'blocked',
    deviceId: 'dev-red-keep',
  }),
  entry({
    id: 'tommen',
    fanName: 'Tommen',
    joinedQueueAt: at('16:30'),
    deviceId: 'dev-red-keep',
  }),

  // The group already received an upgrade.
  entry({
    id: 'jaime',
    fanName: 'Jaime',
    joinedQueueAt: at('16:10'),
    status: 'upgraded',
    phoneNumber: '0899999999',
  }),
  entry({
    id: 'cersei',
    fanName: 'Cersei',
    joinedQueueAt: at('16:45'),
    phoneNumber: '089-999-9999',
  }),

  // Invalid ticket values.
  entry({ id: 'hodor', fanName: 'Hodor', joinedQueueAt: at('16:40'), ticketValue: 'abc' }),
  entry({ id: 'theon', fanName: 'Theon', joinedQueueAt: at('16:55'), ticketValue: 0 }),
  entry({ id: 'bronn', fanName: 'Bronn', joinedQueueAt: at('17:25'), ticketValue: '฿1500' }),
  entry({ id: 'robb', fanName: 'Robb', joinedQueueAt: at('17:45'), ticketValue: null }),

  // Joins in 10 minutes: becomes eligible after "+15 min".
  entry({
    id: 'benjen',
    fanName: 'Benjen',
    joinedQueueAt: at('18:10'),
    membership: 'vip',
    loyaltyPoints: 2000,
    ticketValue: 5000,
  }),

  // Plain cancelled entry.
  entry({ id: 'ned', fanName: 'Ned', joinedQueueAt: at('17:35'), status: 'cancelled' }),
];
