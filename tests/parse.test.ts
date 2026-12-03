import { describe, expect, it } from 'vitest';
import { parseEntry, parseTicketValue, parseTime } from '../src/core/parse';
import { makeEntry } from './helpers/makeEntry';

describe('parseTicketValue', () => {
  it.each([
    [1500, 1500],
    [0, 0],
    [-200, -200],
    [12.5, 12.5],
    ['1500', 1500],
    ['  1500  ', 1500],
    ['1,500', 1500],
    ['1,500.75', 1500.75],
    ['0', 0],
  ])('parses %j as %j', (raw, expected) => {
    expect(parseTicketValue(raw)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    '',
    '   ',
    'abc',
    '12abc',
    '฿1500',
    '1500 THB',
    NaN,
    Infinity,
    -Infinity,
    'Infinity',
  ])('rejects %j', (raw) => {
    expect(parseTicketValue(raw)).toBeNull();
  });
});

describe('parseTime', () => {
  it('parses an ISO 8601 string with timezone', () => {
    expect(parseTime('2026-12-02T18:00:00.000Z')).toBe(Date.UTC(2026, 11, 2, 18));
    expect(parseTime('2026-12-03T01:00:00+07:00')).toBe(Date.UTC(2026, 11, 2, 18));
  });

  it.each([null, undefined, '', 'not a date', '2026-13-45T99:00:00Z', 12345])(
    'rejects %j',
    (raw) => {
      expect(parseTime(raw)).toBeNull();
    },
  );
});

describe('parseEntry', () => {
  it('parses ticket value and times once, keeping the original entry', () => {
    const entry = makeEntry({ ticketValue: '2,000' });
    const parsed = parseEntry(entry);
    expect(parsed.entry).toBe(entry);
    expect(parsed.ticketValue).toBe(2000);
    expect(parsed.joinedQueueAtMs).toBe(Date.parse(entry.joinedQueueAt));
    expect(parsed.eventStartsAtMs).toBe(Date.parse(entry.eventStartsAt));
  });
});
