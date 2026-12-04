import { describe, expect, it } from 'vitest';
import { formatDuration, formatTime } from '../src/ui/format';

const minutes = (count: number) => count * 60_000;

describe('formatDuration', () => {
  it.each([
    [minutes(45), '45 min'],
    [minutes(60), '1 h'],
    [minutes(125), '2 h 5 min'],
    [minutes(0.5), '0 min'],
  ])('formats %d ms as %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });
});

describe('formatTime', () => {
  it('shows Bangkok time whatever the machine time zone', () => {
    expect(formatTime('2026-12-12T13:00:00.000Z')).toBe('20:00');
  });

  it('leaves an unparsable value as it is', () => {
    expect(formatTime('soon')).toBe('soon');
  });
});
