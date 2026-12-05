import type { TTicketQueueEntry } from './types';

/** "+66" is not converted to a leading 0 (phones are assumed local format). */
export const normalizePhone = (raw: string | null | undefined): string | null => {
  if (typeof raw !== 'string') {
    return null;
  }
  const digits = raw.replace(/\D/g, '');
  return digits === '' ? null : digits;
};

export const normalizeId = (raw: string | null | undefined): string | null => {
  if (typeof raw !== 'string') {
    return null;
  }
  const value = raw.trim().toLowerCase();
  return value === '' ? null : value;
};

const normalizeFanId = (raw: string | null | undefined): string | null => {
  if (typeof raw !== 'string') {
    return null;
  }
  const value = raw.trim();
  return value === '' ? null : value;
};

export const KEY_PREFIXES = {
  fan: 'fan:',
  phone: 'phone:',
  device: 'device:',
  payment: 'payment:',
} as const;

export const buildKeys = (entry: TTicketQueueEntry): string[] => {
  const keys: string[] = [];

  const fanId = normalizeFanId(entry.fanId);
  if (fanId !== null) {
    keys.push(`${KEY_PREFIXES.fan}${fanId}`);
  }

  const phone = normalizePhone(entry.phoneNumber);
  if (phone !== null) {
    keys.push(`${KEY_PREFIXES.phone}${phone}`);
  }

  const device = normalizeId(entry.deviceId);
  if (device !== null) {
    keys.push(`${KEY_PREFIXES.device}${device}`);
  }

  const payment = normalizeId(entry.paymentAccount);
  if (payment !== null) {
    keys.push(`${KEY_PREFIXES.payment}${payment}`);
  }

  return keys;
};
