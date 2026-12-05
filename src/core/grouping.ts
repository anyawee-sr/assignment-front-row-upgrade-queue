import { buildKeys, KEY_PREFIXES } from './normalize';
import type { TTicketQueueEntry } from './types';
import { createUnionFind, type TUnionFind } from './unionFind';

export type TEntryGroup = {
  /** `group:<smallest id in the group>` */
  id: string;
  /** Sorted by id. */
  entries: TTicketQueueEntry[];
  connectionReasons: string[];
};

type TSharedKey = {
  labelOrder: number;
  value: string;
  reason: string;
};

type TKeyUsage = {
  first: number;
  indexes: number[];
};

type TLinkedEntries = {
  unionFind: TUnionFind;
  indexesByKey: Map<string, TKeyUsage>;
};

const MAX_IDS_IN_REASON = 5;

const KEY_LABELS = [
  { prefix: KEY_PREFIXES.fan, label: 'Same fan account' },
  { prefix: KEY_PREFIXES.phone, label: 'Shared phone number' },
  { prefix: KEY_PREFIXES.device, label: 'Shared device ID' },
  { prefix: KEY_PREFIXES.payment, label: 'Shared payment account' },
] as const;

/** Compares with < and > instead of localeCompare, so the order is the same on every machine. */
export const compareIds = (a: string, b: string): number => {
  if (a < b) {
    return -1;
  }

  if (a > b) {
    return 1;
  }

  return 0;
};

const formatIds = (ids: string[]): string => {
  const shown = ids.slice(0, MAX_IDS_IN_REASON).join(', ');
  const hidden = ids.length - MAX_IDS_IN_REASON;

  return hidden > 0 ? `${shown} +${hidden} more` : shown;
};

const describeSharedKey = (key: string, ids: string[]): TSharedKey => {
  const labelOrder = KEY_LABELS.findIndex(({ prefix }) => key.startsWith(prefix));
  const { prefix, label } = KEY_LABELS[labelOrder] ?? { prefix: '', label: 'Shared' };
  const value = key.slice(prefix.length);

  return { labelOrder, value, reason: `${label} ${value}: ${formatIds(ids)}` };
};

const compareSharedKeys = (a: TSharedKey, b: TSharedKey): number =>
  a.labelOrder - b.labelOrder || compareIds(a.value, b.value);

/** ช่วงที่ 1: เดินทุก entry แล้ว union กับ "คนแรก" ที่ใช้ key เดียวกัน (ไม่เทียบเป็นคู่) */
const linkEntriesBySharedKeys = (entries: readonly TTicketQueueEntry[]): TLinkedEntries => {
  const unionFind = createUnionFind(entries.length);

  const indexesByKey = new Map<string, TKeyUsage>();

  entries.forEach((entry, index) => {
    for (const key of buildKeys(entry)) {
      const shared = indexesByKey.get(key);

      if (shared === undefined) {
        indexesByKey.set(key, { first: index, indexes: [index] });
      } else {
        unionFind.union(shared.first, index);
        shared.indexes.push(index);
      }
    }
  });

  return { unionFind, indexesByKey };
};

/** ช่วงที่ 2: จัดสมาชิกเข้ากลุ่มตามหัวหน้า (findRoot) */
const collectMembersByRoot = (size: number, unionFind: TUnionFind): Map<number, number[]> => {
  const indexesByRoot = new Map<number, number[]>();

  for (let index = 0; index < size; index++) {
    const root = unionFind.findRoot(index);
    const members = indexesByRoot.get(root);

    if (members === undefined) {
      indexesByRoot.set(root, [index]);
    } else {
      members.push(index);
    }
  }

  return indexesByRoot;
};

/** ช่วงที่ 3: สร้าง reason ให้ key ที่มีคนใช้ร่วมกัน ≥ 2 คน แล้วใส่ไว้ที่กลุ่มของ key นั้น */
const collectSharedKeysByRoot = (
  entries: readonly TTicketQueueEntry[],
  { unionFind, indexesByKey }: TLinkedEntries,
): Map<number, TSharedKey[]> => {
  const sharedKeysByRoot = new Map<number, TSharedKey[]>();

  for (const [key, { first, indexes }] of indexesByKey) {
    if (indexes.length < 2) {
      continue;
    }

    const ids = indexes.map((index) => entries[index]?.id ?? '').sort(compareIds);
    const root = unionFind.findRoot(first);

    const sharedKeys = sharedKeysByRoot.get(root) ?? [];

    sharedKeys.push(describeSharedKey(key, ids));
    sharedKeysByRoot.set(root, sharedKeys);
  }

  return sharedKeysByRoot;
};

/** ช่วงที่ 4: ประกอบผลลัพธ์ของกลุ่มเดียว และเรียงตาม id ให้ผลไม่ขึ้นกับลำดับ input */
const toEntryGroup = (
  entries: readonly TTicketQueueEntry[],
  indexes: number[],
  sharedKeys: TSharedKey[],
): TEntryGroup => {
  const groupMembers = indexes
    .map((index) => entries[index])
    .filter((entry): entry is TTicketQueueEntry => entry !== undefined)
    .sort((a, b) => compareIds(a.id, b.id));

  return {
    id: `group:${groupMembers[0]?.id ?? ''}`,
    entries: groupMembers,
    connectionReasons: sharedKeys.sort(compareSharedKeys).map(({ reason }) => reason),
  };
};

/**
 * จัด entry ที่เป็นของคนเดียวกันไว้ในกลุ่มเดียวกัน
 * entry สองตัวจะเชื่อมกันเมื่อใช้ fan ID, เบอร์โทร, device หรือบัญชีชำระเงินร่วมกัน
 * การเชื่อมต่อกันเป็นทอดๆ ได้: ถ้า A เชื่อมกับ B และ B เชื่อมกับ C ทั้ง A, B, C จะอยู่กลุ่มเดียวกัน
 * ทุก entry ถูกจัดกลุ่ม รวมถึงตัวที่จะถูกตัดสิทธิ์ทีหลัง
 * เพราะ entry ที่ถูกตัดสิทธิ์ยังเป็นตัวเชื่อมระหว่างอีกสองตัวได้
 */
export const groupEntries = (entries: readonly TTicketQueueEntry[]): TEntryGroup[] => {
  const linked = linkEntriesBySharedKeys(entries);
  const membersByRoot = collectMembersByRoot(entries.length, linked.unionFind);
  const sharedKeysByRoot = collectSharedKeysByRoot(entries, linked);

  return [...membersByRoot]
    .map(([root, indexes]) => toEntryGroup(entries, indexes, sharedKeysByRoot.get(root) ?? []))
    .sort((a, b) => compareIds(a.id, b.id));
};
