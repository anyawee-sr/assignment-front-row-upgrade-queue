import type { ITicketQueueEntry } from './types';

export interface IParsedEntry {
  entry: ITicketQueueEntry;
  ticketValue: number | null;
  joinedQueueAtMs: number | null;
  eventStartsAtMs: number | null;
}

export const parseTicketValue = (raw: unknown): number | null => {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw.trim().replaceAll(',', '');
  if (cleaned === '') {
    return null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
};

/** Parses an ISO 8601 date string to epoch milliseconds. */
export const parseTime = (raw: unknown): number | null => {
  if (typeof raw !== 'string') {
    return null;
  }
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? null : ms;
};

export const parseEntry = (entry: ITicketQueueEntry): IParsedEntry => ({
  entry,
  ticketValue: parseTicketValue(entry.ticketValue),
  joinedQueueAtMs: parseTime(entry.joinedQueueAt),
  eventStartsAtMs: parseTime(entry.eventStartsAt),
});
