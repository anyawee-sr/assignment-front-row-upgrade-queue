import { describe, expect, it } from 'vitest';
import { createUnionFind } from '../src/core/unionFind';

describe('createUnionFind', () => {
  it('starts with every element in its own set', () => {
    const uf = createUnionFind(3);
    expect(uf.findRoot(0)).toBe(0);
    expect(uf.findRoot(1)).toBe(1);
    expect(uf.findRoot(2)).toBe(2);
  });

  it('joins sets transitively', () => {
    const uf = createUnionFind(4);
    uf.union(0, 1);
    uf.union(2, 3);
    expect(uf.findRoot(0)).toBe(uf.findRoot(1));
    expect(uf.findRoot(0)).not.toBe(uf.findRoot(2));

    uf.union(1, 3);
    expect(uf.findRoot(0)).toBe(uf.findRoot(2));
  });

  it('reports whether a union merged two different sets', () => {
    const uf = createUnionFind(2);
    expect(uf.union(0, 1)).toBe(true);
    expect(uf.union(1, 0)).toBe(false);
  });

  it('handles a long chain without recursion limits', () => {
    const size = 200_000;
    const uf = createUnionFind(size);
    for (let i = 1; i < size; i += 1) {
      uf.union(i - 1, i);
    }
    expect(uf.findRoot(0)).toBe(uf.findRoot(size - 1));
  });
});
