import { describe, expect, it } from 'vitest';
import {
  compareCandidates,
  describeTieBreak,
  selectTop,
  type ICandidate,
} from '../src/core/select';
import { makeEntry, TEST_NOW } from './helpers/makeEntry';

const candidate = (id: string, score: number, joinedMinutesAgo = 30): ICandidate => ({
  ranked: { entry: makeEntry({ id }), score, reasons: [] },
  joinedQueueAtMs: TEST_NOW.getTime() - joinedMinutesAgo * 60_000,
});

const idsOf = (candidates: ICandidate[]) => candidates.map(({ ranked }) => ranked.entry.id);

describe('compareCandidates', () => {
  it('ranks a higher score first', () => {
    expect(compareCandidates(candidate('a', 90), candidate('b', 80))).toBeLessThan(0);
  });

  it('ranks an earlier join first when scores tie', () => {
    expect(compareCandidates(candidate('b', 80, 40), candidate('a', 80, 30))).toBeLessThan(0);
  });

  it('ranks a smaller id first when score and join time tie', () => {
    expect(compareCandidates(candidate('a', 80), candidate('b', 80))).toBeLessThan(0);
    expect(compareCandidates(candidate('b', 80), candidate('a', 80))).toBeGreaterThan(0);
  });
});

describe('selectTop', () => {
  it('walks the example from the plan', () => {
    const top = selectTop(
      [
        candidate('e3', 80, 60),
        candidate('e1', 95, 55),
        candidate('e5', 60, 50),
        candidate('e2', 95, 40),
        candidate('e4', 85, 45),
      ],
      3,
    );
    expect(idsOf(top)).toEqual(['e1', 'e2', 'e4']);
  });

  it('matches sorting everything, for every input order', () => {
    const candidates = [
      candidate('a', 50),
      candidate('b', 70, 10),
      candidate('c', 70, 20),
      candidate('d', 90),
      candidate('e', 70, 20),
      candidate('f', 10),
    ];
    const expected = idsOf([...candidates].sort(compareCandidates).slice(0, 3));

    for (let shift = 0; shift < candidates.length; shift += 1) {
      const rotated = [...candidates.slice(shift), ...candidates.slice(0, shift)];
      expect(idsOf(selectTop(rotated, 3))).toEqual(expected);
      expect(idsOf(selectTop([...rotated].reverse(), 3))).toEqual(expected);
    }
  });

  it('returns fewer than the limit when there are fewer candidates', () => {
    expect(idsOf(selectTop([candidate('a', 1), candidate('b', 2)], 3))).toEqual(['b', 'a']);
    expect(selectTop([], 3)).toEqual([]);
  });
});

describe('describeTieBreak', () => {
  it('returns null when the winner scored highest alone', () => {
    const winner = candidate('a', 90);
    expect(describeTieBreak(winner, [winner, candidate('b', 80)])).toBeNull();
  });

  it('explains a win by earlier join time', () => {
    const winner = candidate('b', 80, 40);
    expect(describeTieBreak(winner, [winner, candidate('a', 80, 30)])).toBe(
      'Tied on score with 1 other; joined queue earliest',
    );
  });

  it('explains a win by smaller id', () => {
    const winner = candidate('a', 80);
    expect(describeTieBreak(winner, [winner, candidate('b', 80), candidate('c', 80)])).toBe(
      'Tied on score with 2 others; smallest id',
    );
  });

  it('explains a win by both', () => {
    const winner = candidate('a', 80, 40);
    expect(describeTieBreak(winner, [winner, candidate('b', 80, 40), candidate('c', 80)])).toBe(
      'Tied on score with 2 others; joined queue earliest, then smallest id',
    );
  });
});
