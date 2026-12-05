import os from 'node:os';
import { performance } from 'node:perf_hooks';
import { buildFrontRowUpgradeQueue } from '../src/core/buildFrontRowUpgradeQueue';
import { BENCH_NOW, generateEntries } from './generateEntries';

interface IBenchRow {
  entries: string;
  'median ms': number;
  'input MB': number;
  'result MB': number;
  groups: number;
  'largest group': number;
  excluded: number;
  winner: string;
}

const SIZES = [10_000, 100_000, 500_000];
const SEED = 42;
const RUNS = 3;
const BYTES_PER_MB = 1024 * 1024;

/**
 * JS heap in use after a garbage collection, so only live objects are counted.
 * `gc` exists only when Node runs with --expose-gc (the bench script does);
 * without it the numbers also include garbage that hasn't been collected yet.
 */
const liveHeapBytes = (): number => {
  globalThis.gc?.();

  return process.memoryUsage().heapUsed;
};

const toMb = (bytes: number): number => Math.round(bytes / BYTES_PER_MB);

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);

  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

const measure = (size: number): IBenchRow => {
  const baseline = liveHeapBytes();
  const entries = generateEntries(size, SEED);
  const inputBytes = liveHeapBytes() - baseline;

  const timings: number[] = [];
  let result = buildFrontRowUpgradeQueue(entries, BENCH_NOW);

  for (let run = 0; run < RUNS; run += 1) {
    const start = performance.now();
    result = buildFrontRowUpgradeQueue(entries, BENCH_NOW);
    timings.push(performance.now() - start);
  }

  // Memory the result keeps alive on top of the input (groups, scores, reasons).
  const resultBytes = liveHeapBytes() - baseline - inputBytes;

  return {
    entries: size.toLocaleString('en-US'),
    'median ms': Math.round(median(timings)),
    'input MB': toMb(inputBytes),
    'result MB': toMb(resultBytes),
    groups: result.fanGroups.length,
    // reduce, not Math.max(...sizes): spreading 100k+ values overflows the call stack.
    'largest group': result.fanGroups.reduce(
      (largest, group) => Math.max(largest, group.entries.length),
      0,
    ),
    excluded: result.excludedEntries.length,
    winner: result.winner?.entry.id ?? '-',
  };
};

const cpu = os.cpus()[0]?.model.trim() ?? 'unknown CPU';
console.log(`Node ${process.version} · ${cpu} · ${os.cpus().length} threads`);
console.log(`Seed ${SEED}, median of ${RUNS} runs after one warm-up run\n`);
console.table(SIZES.map(measure));
