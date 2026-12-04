import { describe, expect, it } from 'vitest';
import { BENCH_NOW, generateEntries } from '../bench/generateEntries';
import { buildFrontRowUpgradeQueue } from '../src/core/buildFrontRowUpgradeQueue';

const ratio = (count: number, total: number) => count / total;

describe('generateEntries', () => {
  it('gives the same data for the same seed', () => {
    expect(generateEntries(1_000, 7)).toEqual(generateEntries(1_000, 7));
  });

  it('gives different data for a different seed', () => {
    expect(generateEntries(1_000, 7)).not.toEqual(generateEntries(1_000, 8));
  });

  it('has unique ids', () => {
    const ids = generateEntries(20_000, 1).map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has roughly the documented proportions', () => {
    const entries = generateEntries(20_000, 1);
    const cancelled = entries.filter(({ status }) => status === 'cancelled').length;
    expect(ratio(cancelled, entries.length)).toBeCloseTo(0.05, 1);
  });

  it('builds one huge group and one long chain', () => {
    const result = buildFrontRowUpgradeQueue(generateEntries(20_000, 1), BENCH_NOW);
    const sizes = result.fanGroups.map(({ entries }) => entries.length).sort((a, b) => b - a);

    // 10% of 20k share one device; 1% form a chain.
    expect(sizes[0]).toBeGreaterThanOrEqual(2_000);
    expect(sizes).toContain(200);
  });
});
