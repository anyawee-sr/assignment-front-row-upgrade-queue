export interface IUnionFind {
  findRoot: (element: number) => number;
  /** Returns `true` if this call merged two separate groups. */
  union: (a: number, b: number) => boolean;
}

/**
 * Union by size + path compression
 * gives amortized O(α(n)) per operation (inverse Ackermann)
 * so it's effectively O(1), and grouping is O(n).
 */
export const createUnionFind = (size: number): IUnionFind => {
  const parent = new Int32Array(size);
  const setSize = new Int32Array(size).fill(1);

  for (let i = 0; i < size; i += 1) {
    parent[i] = i;
  }

  const parentOf = (element: number): number => parent[element] ?? element;

  const findRoot = (element: number): number => {
    let root = element;
    while (parentOf(root) !== root) {
      root = parentOf(root);
    }

    let current = element;
    while (current !== root) {
      const next = parentOf(current);
      parent[current] = root;
      current = next;
    }

    return root;
  };

  const union = (a: number, b: number): boolean => {
    let rootA = findRoot(a);
    let rootB = findRoot(b);

    if (rootA === rootB) {
      return false;
    }

    if ((setSize[rootA] ?? 0) < (setSize[rootB] ?? 0)) {
      [rootA, rootB] = [rootB, rootA];
    }

    parent[rootB] = rootA;
    setSize[rootA] = (setSize[rootA] ?? 0) + (setSize[rootB] ?? 0);

    return true;
  };

  return { findRoot, union };
};
