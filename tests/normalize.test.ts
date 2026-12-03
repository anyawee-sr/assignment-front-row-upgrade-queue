import { describe, expect, it } from 'vitest';
import { buildKeys, normalizeId, normalizePhone } from '../src/core/normalize';
import { makeEntry } from './helpers/makeEntry';

describe('normalizePhone', () => {
  it.each([
    ['0812345678', '0812345678'],
    ['081-234-5678', '0812345678'],
    ['081 234 5678', '0812345678'],
    ['(081) 234-5678', '0812345678'],
    ['  0812345678 ', '0812345678'],
  ])('normalizes %j to %j', (raw, expected) => {
    expect(normalizePhone(raw)).toBe(expected);
  });

  it('does not convert +66 to a leading 0', () => {
    expect(normalizePhone('+66 81 234 5678')).toBe('66812345678');
  });

  it.each([null, undefined, '', '   ', '---', 'N/A'])('treats %j as empty', (raw) => {
    expect(normalizePhone(raw)).toBeNull();
  });
});

describe('normalizeId', () => {
  it('trims and lowercases', () => {
    expect(normalizeId('  ABC-123 ')).toBe('abc-123');
  });

  it.each([null, undefined, '', '   '])('treats %j as empty', (raw) => {
    expect(normalizeId(raw)).toBeNull();
  });
});

describe('buildKeys', () => {
  it('builds one namespaced key per linking field', () => {
    const entry = makeEntry({
      fanId: ' Fan-1 ',
      phoneNumber: '081-234-5678',
      deviceId: ' IPAD-9 ',
      paymentAccount: 'Card-77',
    });
    expect(buildKeys(entry)).toEqual([
      'fan:Fan-1',
      'phone:0812345678',
      'device:ipad-9',
      'payment:card-77',
    ]);
  });

  it('skips empty values', () => {
    const entry = makeEntry({ phoneNumber: '  ', deviceId: null, paymentAccount: undefined });
    expect(buildKeys(entry)).toEqual([`fan:${entry.fanId}`]);
  });

  it('keeps namespaces apart so equal raw values in different fields do not collide', () => {
    const entry = makeEntry({ deviceId: '0812345678', phoneNumber: '0812345678' });
    const keys = buildKeys(entry);
    expect(keys).toContain('phone:0812345678');
    expect(keys).toContain('device:0812345678');
  });
});
