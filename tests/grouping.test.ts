import { describe, expect, it } from 'vitest';
import { groupEntries } from '../src/core/grouping';
import type { TTicketQueueEntry } from '../src/core/types';
import { makeEntry } from './helpers/makeEntry';

const groupIds = (entries: TTicketQueueEntry[]) =>
  groupEntries(entries).map((group) => group.entries.map((entry) => entry.id));

describe('groupEntries', () => {
  it('keeps unrelated entries as singleton groups', () => {
    const groups = groupEntries([makeEntry({ id: 'b' }), makeEntry({ id: 'a' })]);
    expect(groups.map((group) => group.id)).toEqual(['group:a', 'group:b']);
    expect(groups.every((group) => group.connectionReasons.length === 0)).toBe(true);
  });

  // Test 5
  it('links phone numbers written in different formats', () => {
    const groups = groupEntries([
      makeEntry({ id: 'a', phoneNumber: '081-234-5678' }),
      makeEntry({ id: 'b', phoneNumber: '0812345678' }),
      makeEntry({ id: 'c', phoneNumber: '(081) 234 5678' }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.connectionReasons).toEqual(['Shared phone number 0812345678: a, b, c']);
  });

  // Test 6
  it('merges indirect links into one group', () => {
    const groups = groupEntries([
      makeEntry({ id: 'a', phoneNumber: '0811111111' }),
      makeEntry({ id: 'b', phoneNumber: '0811111111', deviceId: 'ipad-1' }),
      makeEntry({ id: 'c', deviceId: 'IPAD-1', paymentAccount: 'card-9' }),
      makeEntry({ id: 'd', paymentAccount: 'card-9' }),
      makeEntry({ id: 'e' }),
    ]);
    expect(groups.map((group) => group.id)).toEqual(['group:a', 'group:e']);
    expect(groups[0]?.entries.map((entry) => entry.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(groups[0]?.connectionReasons).toEqual([
      'Shared phone number 0811111111: a, b',
      'Shared device ID ipad-1: b, c',
      'Shared payment account card-9: c, d',
    ]);
  });

  // E1
  it('still links through a cancelled bridge account', () => {
    expect(
      groupIds([
        makeEntry({ id: 'a', phoneNumber: '0811111111' }),
        makeEntry({ id: 'b', status: 'cancelled', phoneNumber: '0811111111', deviceId: 'pc-1' }),
        makeEntry({ id: 'c', deviceId: 'pc-1' }),
      ]),
    ).toEqual([['a', 'b', 'c']]);
  });

  // E3
  it('groups entries of the same fan account without shared contact details', () => {
    const groups = groupEntries([
      makeEntry({ id: 'a', fanId: 'fan-42' }),
      makeEntry({ id: 'b', fanId: ' fan-42 ' }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.connectionReasons).toEqual(['Same fan account fan-42: a, b']);
  });

  // E6
  it.each([
    ['phoneNumber', ''],
    ['phoneNumber', '   '],
    ['phoneNumber', null],
    ['phoneNumber', 'N/A'],
    ['deviceId', ''],
    ['deviceId', '   '],
    ['deviceId', null],
    ['paymentAccount', ''],
    ['paymentAccount', undefined],
  ] as const)('does not link entries through an empty %s (%j)', (field, value) => {
    expect(
      groupIds([makeEntry({ id: 'a', [field]: value }), makeEntry({ id: 'b', [field]: value })]),
    ).toEqual([['a'], ['b']]);
  });

  it('does not link equal values from different fields', () => {
    expect(
      groupIds([
        makeEntry({ id: 'a', phoneNumber: '0812345678' }),
        makeEntry({ id: 'b', deviceId: '0812345678' }),
      ]),
    ).toEqual([['a'], ['b']]);
  });

  it('lists at most 5 ids per connection reason', () => {
    const entries = ['g', 'f', 'e', 'd', 'c', 'b', 'a'].map((id) =>
      makeEntry({ id, deviceId: 'shared-tablet' }),
    );
    expect(groupEntries(entries)[0]?.connectionReasons).toEqual([
      'Shared device ID shared-tablet: a, b, c, d, e +2 more',
    ]);
  });

  it('puts every entry in exactly one group', () => {
    const entries = [
      makeEntry({ id: 'a', phoneNumber: '0811111111' }),
      makeEntry({ id: 'b', phoneNumber: '0811111111' }),
      makeEntry({ id: 'c' }),
      makeEntry({ id: 'd', deviceId: 'x' }),
      makeEntry({ id: 'e', deviceId: 'x' }),
    ];
    const ids = groupEntries(entries).flatMap((group) => group.entries.map((entry) => entry.id));
    expect([...ids].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('gives the same groups regardless of input order', () => {
    const entries = [
      makeEntry({ id: 'c', deviceId: 'x' }),
      makeEntry({ id: 'a', phoneNumber: '0811111111' }),
      makeEntry({ id: 'b', phoneNumber: '0811111111', deviceId: 'x' }),
      makeEntry({ id: 'd' }),
    ];
    expect(groupEntries([...entries].reverse())).toEqual(groupEntries(entries));
    expect(groupEntries(entries).map((group) => group.id)).toEqual(['group:a', 'group:d']);
  });
});
