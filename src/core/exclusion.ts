import type { TParsedEntry } from './parse';
import type { TTicketQueueEntry } from './types';

export const EXCLUSION_REASONS = {
  cancelled: 'Cancelled entry',
  upgraded: 'Already upgraded',
  blocked: 'Fan is blocked',
  invalidEventStart: 'Invalid event start time',
  concertStarted: 'Concert has already started',
  invalidJoinTime: 'Invalid queue join time',
  notYetInQueue: 'Not yet in queue',
  invalidTicketValue: 'Invalid ticket value',
  nonPositiveTicketValue: 'Ticket value must be greater than zero',
  // Group-level (applied after grouping, M3).
  linkedToBlocked: 'Linked to a blocked account',
  groupAlreadyUpgraded: 'Fan group already received an upgrade',
} as const;

/**
 * Entry-level rules, checked in order; the first failing rule wins.
 * Returns null when the entry is eligible on its own.
 */
export const getEntryExclusionReason = (parsed: TParsedEntry, nowMs: number): string | null => {
  const { entry, ticketValue, joinedQueueAtMs, eventStartsAtMs } = parsed;

  if (entry.status === 'cancelled') {
    return EXCLUSION_REASONS.cancelled;
  }

  if (entry.status === 'upgraded') {
    return EXCLUSION_REASONS.upgraded;
  }

  if (entry.membership === 'blocked') {
    return EXCLUSION_REASONS.blocked;
  }

  if (eventStartsAtMs === null) {
    return EXCLUSION_REASONS.invalidEventStart;
  }

  if (nowMs >= eventStartsAtMs) {
    return EXCLUSION_REASONS.concertStarted;
  }

  if (joinedQueueAtMs === null) {
    return EXCLUSION_REASONS.invalidJoinTime;
  }

  // Joining after the event start is covered here: now < eventStart < joinedAt.
  if (joinedQueueAtMs > nowMs) {
    return EXCLUSION_REASONS.notYetInQueue;
  }

  if (ticketValue === null) {
    return EXCLUSION_REASONS.invalidTicketValue;
  }

  if (ticketValue <= 0) {
    return EXCLUSION_REASONS.nonPositiveTicketValue;
  }

  return null;
};

/**
 * กฎระดับกลุ่ม ใช้กับ entry ที่ผ่านกฎระดับ entry มาแล้ว
 * ถ้าในกลุ่มมี entry ที่ถูก block หรือเคยได้ upgrade แล้ว ทั้งกลุ่มจะหมดสิทธิ์
 */
export const getGroupExclusionReason = (
  groupEntries: readonly TTicketQueueEntry[],
): string | null => {
  if (groupEntries.some((entry) => entry.membership === 'blocked')) {
    return EXCLUSION_REASONS.linkedToBlocked;
  }

  if (groupEntries.some((entry) => entry.status === 'upgraded')) {
    return EXCLUSION_REASONS.groupAlreadyUpgraded;
  }

  return null;
};
