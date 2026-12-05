import { describe, expect, it } from 'vitest';
import { parseEntry } from '../src/core/parse';
import { countGroupUpgrades, scoreEntry } from '../src/core/scoring';
import type { TTicketQueueEntry } from '../src/core/types';
import { makeEntry, minutesFromNow, TEST_NOW } from './helpers/makeEntry';

const score = (overrides: Partial<TTicketQueueEntry> = {}, groupUpgrades = 0) => {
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
  );
};

describe('scoreEntry', () => {
  it('scores waiting time and ticket value for a default entry', () => {
    const result = score();
    expect(result.score).toBe(32);
    expect(result.reasons).toEqual(['Waited 30 min (+30)', 'Ticket value 1000 (+2)']);
  });

  it('counts whole minutes only', () => {
    expect(score({ joinedQueueAt: minutesFromNow(-45.9) }).reasons[0]).toBe('Waited 45 min (+45)');
  });

  it('adds the long wait bonus from 60 minutes', () => {
    expect(score({ joinedQueueAt: minutesFromNow(-59) }).reasons).not.toContain(
      'Long wait bonus (+20)',
    );
    expect(score({ joinedQueueAt: minutesFromNow(-60) }).reasons).toContain(
      'Long wait bonus (+20)',
    );
  });

  it('caps loyalty points', () => {
    expect(score({ loyaltyPoints: 500 }).reasons).toContain('500 loyalty points (+25)');
    expect(score({ loyaltyPoints: 5000 }).reasons).toContain('5000 loyalty points (+50)');
  });

  it('treats missing loyalty points as zero', () => {
    expect(score({ loyaltyPoints: null }).score).toBe(32);
    expect(score({ loyaltyPoints: undefined }).score).toBe(32);
  });

  it('adds the VIP bonus', () => {
    expect(score({ membership: 'vip' }).reasons).toContain('VIP member (+15)');
  });

  it('caps ticket value', () => {
    expect(score({ ticketValue: '1,500' }).reasons).toContain('Ticket value 1500 (+3)');
    expect(score({ ticketValue: 9000 }).reasons).toContain('Ticket value 9000 (+10)');
  });

  it('subtracts points for recent upgrades of the group', () => {
    expect(score({ upgradesLast30Days: 2 }, 2).reasons).toContain(
      '2 upgrades in last 30 days (-30)',
    );
    expect(score({ upgradesLast30Days: 0 }, 1).reasons).toContain(
      '1 upgrade in last 30 days across linked accounts (-15)',
    );
  });

  it('rounds to 2 decimals', () => {
    const result = score({ loyaltyPoints: 333, ticketValue: 777 });
    expect(result.score).toBe(48.2);
    expect(result.reasons).toContain('333 loyalty points (+16.65)');
    expect(result.reasons).toContain('Ticket value 777 (+1.55)');
  });

  it('keeps waiting time uncapped so a long wait beats every capped bonus', () => {
    const rich = score({ loyaltyPoints: 99_999, membership: 'vip', ticketValue: 99_999 });
    const patient = score({ joinedQueueAt: minutesFromNow(-120), ticketValue: 1 });
    expect(patient.score).toBeGreaterThan(rich.score);
  });
});

describe('countGroupUpgrades', () => {
  it('takes the highest count per fanId', () => {
    expect(
      countGroupUpgrades([
        makeEntry({ fanId: 'f1', upgradesLast30Days: 3 }),
        makeEntry({ fanId: 'f1', upgradesLast30Days: 3 }),
      ]),
    ).toBe(3);
  });

  it('sums counts across fanIds', () => {
    expect(
      countGroupUpgrades([
        makeEntry({ fanId: 'f1', upgradesLast30Days: 2 }),
        makeEntry({ fanId: 'f2', upgradesLast30Days: 3 }),
      ]),
    ).toBe(5);
  });

  it('treats missing counts as zero', () => {
    expect(countGroupUpgrades([makeEntry({ upgradesLast30Days: null })])).toBe(0);
  });
});
