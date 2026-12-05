import { describe, expect, it } from 'vitest';
import { buildFrontRowUpgradeQueue } from '../src/core/buildFrontRowUpgradeQueue';
import { parseEntry } from '../src/core/parse';
import { createScoring, DEFAULT_SCORING_CONFIG, scoreEntry } from '../src/core/scoring';
import type { IQueueModes, ITicketQueueEntry } from '../src/core/types';
import { makeEntry, minutesFromNow, TEST_NOW } from './helpers/makeEntry';

const score = (overrides: Partial<ITicketQueueEntry>, modes: IQueueModes, groupUpgrades = 0) => {
  const entry = makeEntry(overrides);
  const parsed = parseEntry(entry);

  return scoreEntry(
    {
      entry,
      ticketValue: parsed.ticketValue ?? 0,
      joinedQueueAtMs: parsed.joinedQueueAtMs ?? 0,
      groupUpgrades,
    },
    TEST_NOW.getTime(),
    createScoring(modes),
  );
};

const winnerId = (entries: ITicketQueueEntry[], modes?: IQueueModes) =>
  buildFrontRowUpgradeQueue(entries, TEST_NOW, { modes }).winner?.entry.id;

describe('createScoring', () => {
  it('uses the default config when no mode is on', () => {
    expect(createScoring().config).toEqual(DEFAULT_SCORING_CONFIG);
    expect(createScoring({ rushHour: false, vipHour: false, fairQueue: false }).config).toEqual(
      DEFAULT_SCORING_CONFIG,
    );
  });

  it('combines every mode, since each one changes different values', () => {
    expect(createScoring({ rushHour: true, vipHour: true, fairQueue: true }).config).toEqual({
      ...DEFAULT_SCORING_CONFIG,
      waitPointsPerMinute: 2,
      longWaitMinutes: 30,
      vipBonus: 25,
      penaltyPerRecentUpgrade: 30,
    });
  });

  it('does not change the default config', () => {
    createScoring({ rushHour: true });
    expect(DEFAULT_SCORING_CONFIG.waitPointsPerMinute).toBe(1);
  });
});

describe('scoring with modes', () => {
  it('Rush Hour doubles wait points and starts the long wait bonus at 30 min', () => {
    expect(score({ joinedQueueAt: minutesFromNow(-45) }, { rushHour: true }).reasons).toEqual([
      'Waited 45 min (+90, Rush Hour)',
      'Long wait bonus (+20, Rush Hour)',
      'Ticket value 1000 (+2)',
    ]);
    expect(score({ joinedQueueAt: minutesFromNow(-29) }, { rushHour: true }).reasons).not.toContain(
      'Long wait bonus (+20, Rush Hour)',
    );
  });

  it('VIP Hour raises the VIP bonus', () => {
    expect(score({ membership: 'vip' }, { vipHour: true }).reasons).toContain(
      'VIP member (+25, VIP Hour)',
    );
  });

  it('Fair Queue doubles the recent upgrade penalty', () => {
    expect(score({ upgradesLast30Days: 2 }, { fairQueue: true }, 2).reasons).toContain(
      '2 upgrades in last 30 days (-60, Fair Queue)',
    );
  });

  it('only names a mode on the parts it changed', () => {
    const result = score({ membership: 'vip' }, { rushHour: true });
    expect(result.reasons).toContain('VIP member (+15)');
    expect(result.reasons).toContain('Ticket value 1000 (+2)');
  });
});

describe('buildFrontRowUpgradeQueue with modes', () => {
  it('keeps the 2-argument call working with no modes', () => {
    const entries = [makeEntry({ id: 'a' })];
    expect(buildFrontRowUpgradeQueue(entries, TEST_NOW)).toEqual(
      buildFrontRowUpgradeQueue(entries, TEST_NOW, { modes: {} }),
    );
  });

  it('Rush Hour lets a long wait beat a VIP', () => {
    const entries = [
      makeEntry({ id: 'patient', joinedQueueAt: minutesFromNow(-50) }),
      makeEntry({ id: 'vip', joinedQueueAt: minutesFromNow(-40), membership: 'vip' }),
    ];
    expect(winnerId(entries)).toBe('vip');
    expect(winnerId(entries, { rushHour: true })).toBe('patient');
  });

  it('VIP Hour gives a VIP an advantage', () => {
    const entries = [
      makeEntry({ id: 'regular', joinedQueueAt: minutesFromNow(-50) }),
      makeEntry({ id: 'vip', joinedQueueAt: minutesFromNow(-30), membership: 'vip' }),
    ];
    expect(winnerId(entries)).toBe('regular');
    expect(winnerId(entries, { vipHour: true })).toBe('vip');
  });

  it('Fair Queue pushes back a fan with recent upgrades', () => {
    const entries = [
      makeEntry({ id: 'upgraded', joinedQueueAt: minutesFromNow(-60), upgradesLast30Days: 2 }),
      makeEntry({ id: 'fresh', joinedQueueAt: minutesFromNow(-45) }),
    ];
    expect(winnerId(entries)).toBe('upgraded');
    expect(winnerId(entries, { fairQueue: true })).toBe('fresh');
  });
});
