# Data Structures & Algorithms — Zero to Hero

A comprehensive, self-contained study guide for **fullstack engineering interviews**.
Every topic includes intuition, complexity tables, full Python + JavaScript
implementations, ASCII walkthroughs, classic LeetCode-style problems with worked
solutions, pitfalls, and interview tips.

> **How to use this guide:** Read in the suggested order below. Don't just read —
> re-implement each structure from scratch, then solve the practice problems
> without looking. Spaced repetition beats one-time cramming.

---

## Suggested Learning Order

### Phase 1 — Foundations (analyze before you optimize)
1. [Big-O & Complexity Analysis](./big-o-complexity.md) — asymptotic notation, loops, recursion, amortized analysis, master theorem.

### Phase 2 — Linear Data Structures
2. [Arrays & Strings](./arrays-strings.md) — the workhorse; in-place tricks, prefix sums.
3. [Linked Lists](./linked-lists.md) — pointers, reversal, cycle detection.
4. [Stacks & Queues](./stacks-queues.md) — LIFO/FIFO, monotonic stacks, deques.
5. [Hash Tables](./hash-tables.md) — O(1) lookup, collision handling, sets/maps.

### Phase 3 — Hierarchical & Non-Linear Structures
6. [Trees](./trees.md) — binary trees, BSTs, traversals, tries.
7. [Heaps & Priority Queues](./heaps-priority-queues.md) — binary heaps, top-K.
8. [Graphs](./graphs.md) — BFS/DFS, topological sort, shortest paths, union-find.

### Phase 4 — Core Algorithms
9. [Sorting](./sorting.md) — bubble/insertion/selection/merge/quick/heap/counting/radix.
10. [Searching](./searching.md) — linear, binary search & variants.

### Phase 5 — Algorithmic Techniques
11. [Recursion & Backtracking](./recursion-backtracking.md) — subsets, permutations, N-Queens.
12. [Dynamic Programming](./dynamic-programming.md) — memoization, tabulation, classic DPs.
13. [Greedy Algorithms](./greedy-algorithms.md) — exchange argument, intervals.
14. [Two Pointers & Sliding Window](./two-pointers-sliding-window.md) — subarray/substring problems.
15. [Bit Manipulation](./bit-manipulation.md) — masks, XOR tricks, bit counting.

---

## Quick Reference — Big-O Cheat Sheet

| Structure        | Access | Search | Insert | Delete | Space |
|------------------|--------|--------|--------|--------|-------|
| Array            | O(1)   | O(n)   | O(n)   | O(n)   | O(n)  |
| Dynamic Array    | O(1)   | O(n)   | O(1)*  | O(n)   | O(n)  |
| Linked List      | O(n)   | O(n)   | O(1)   | O(1)   | O(n)  |
| Stack / Queue    | O(n)   | O(n)   | O(1)   | O(1)   | O(n)  |
| Hash Table       | —      | O(1)*  | O(1)*  | O(1)*  | O(n)  |
| Binary Search Tree | O(log n)* | O(log n)* | O(log n)* | O(log n)* | O(n) |
| Balanced BST     | O(log n) | O(log n) | O(log n) | O(log n) | O(n) |
| Binary Heap      | O(1) peek | O(n) | O(log n) | O(log n) | O(n) |

`*` = amortized or average case.

## Interview Strategy (UMPIRE)

1. **U**nderstand — restate the problem, ask about constraints & edge cases.
2. **M**atch — which pattern/structure fits? (sorted → binary search, "top K" → heap, etc.)
3. **P**lan — outline the approach in plain words / pseudocode before coding.
4. **I**mplement — write clean code, talk through it.
5. **R**eview — trace through an example, check edge cases.
6. **E**valuate — state time & space complexity, discuss trade-offs.

## Language Notes

- **Python** is the primary language here — concise and interview-friendly.
- **JavaScript** examples are included for the core algorithms since fullstack roles
  frequently interview in JS/TS.
- Prefer clarity over cleverness in interviews; correctness and communication matter most.
