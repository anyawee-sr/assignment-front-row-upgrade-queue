import { describe, expect, it } from 'vitest';
import { makeEntry, minutesFromNow, TEST_NOW } from './helpers/makeEntry';

describe('makeEntry', () => {
  it('creates entries with unique identifiers', () => {
    const a = makeEntry();
    const b = makeEntry();
    expect(a.id).not.toBe(b.id);
    expect(a.fanId).not.toBe(b.fanId);
    expect(a.phoneNumber).not.toBe(b.phoneNumber);
    expect(a.deviceId).not.toBe(b.deviceId);
    expect(a.paymentAccount).not.toBe(b.paymentAccount);
  });

  it('applies overrides', () => {
    const entry = makeEntry({ status: 'cancelled', deviceId: null });
    expect(entry.status).toBe('cancelled');
    expect(entry.deviceId).toBeNull();
  });

  it('defaults to a joined-before-now, event-after-now entry', () => {
    const entry = makeEntry();
    expect(Date.parse(entry.joinedQueueAt)).toBeLessThan(TEST_NOW.getTime());
    expect(Date.parse(entry.eventStartsAt)).toBeGreaterThan(TEST_NOW.getTime());
    expect(minutesFromNow(-30)).toBe(entry.joinedQueueAt);
  });
});
