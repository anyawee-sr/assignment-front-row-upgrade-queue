import type { ITicketQueueEntry } from '../core/types';
import sampleEntries from './sample-entries.json';

/** Fixed starting time for the demo (never `Date.now()`), 2 hours before the show. */
export const SAMPLE_NOW = new Date('2026-12-12T18:00:00+07:00');

/** Every sample entry is for the same show, so the page can show one start time. */
export const SAMPLE_EVENT_STARTS_AT = new Date('2026-12-12T20:00:00+07:00');

/**
 * TypeScript reads `status` in a JSON file as any string, not one of the allowed values,
 * so `as` tells it to trust the data. tests/sampleData.test.ts checks the values instead.
 */
export const SAMPLE_ENTRIES = sampleEntries as readonly ITicketQueueEntry[];
