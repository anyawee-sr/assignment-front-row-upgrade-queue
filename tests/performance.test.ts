import { describe, expect, it } from 'vitest';
import { BENCH_NOW, generateEntries } from '../bench/generateEntries';
import { buildFrontRowUpgradeQueue } from '../src/core/buildFrontRowUpgradeQueue';

// Loose limit so the test isn't flaky on slow machines, but an O(n²) version would blow past it.
const LIMIT_MS = 3_000;

describe('performance', () => {
  // E12
  it('handles 100k entries in under 3 seconds', { timeout: 30_000 }, () => {
    const entries = generateEntries(100_000, 42);

    const start = performance.now();
    const result = buildFrontRowUpgradeQueue(entries, BENCH_NOW);
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(LIMIT_MS);
    expect(result.winner).not.toBeNull();
  });
});
