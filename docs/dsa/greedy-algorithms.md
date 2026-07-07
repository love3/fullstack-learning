# Greedy Algorithms

> Make the locally optimal choice at each step and hope it leads to a global optimum.
> When it works, greedy is simple and fast — but proving it works is the hard part.

---

## 1. Intuition & When to Use

A **greedy algorithm** builds a solution piece by piece, always choosing the option
that looks best **right now**, never reconsidering past choices.

Greedy works only when the problem has:
1. **Greedy-choice property** — a globally optimal solution can be reached by making
   locally optimal choices.
2. **Optimal substructure** — an optimal solution contains optimal solutions to
   subproblems (shared with DP).

The danger: greedy is *often wrong*. `coin_change` with arbitrary denominations
(e.g. coins `[1,3,4]`, amount `6`) fails greedily (4+1+1=3 coins) but DP finds 3+3=2.
So you must **prove** greedy is valid (or at least argue it convincingly).

**Greedy vs DP:** DP explores all choices and keeps the best (safe but slower);
greedy commits to one choice (fast but needs proof). If greedy is provably correct,
prefer it — it's usually simpler and O(n log n) or better.

---

## 2. Proving Greedy Correctness

- **Exchange argument:** show that any optimal solution can be transformed into the
  greedy one without getting worse — swap a non-greedy choice for the greedy one and
  argue the result is no worse.
- **Greedy stays ahead:** show that after each step, the greedy solution is at least
  as good as any other partial solution.
- **Matroid theory** (advanced): certain structures guarantee greedy optimality.

---

## 3. Complexity

Most greedy algorithms are dominated by a **sort** (O(n log n)) plus a linear pass,
or by heap operations (O(n log n)). Space is usually O(1)–O(n).

---

## 4. Canonical Greedy Patterns

### 4.1 Activity Selection / Interval Scheduling
Maximize non-overlapping intervals → sort by **end time**, greedily pick the earliest
finishing compatible interval.
```python
def max_activities(intervals):
    intervals.sort(key=lambda x: x[1])       # by end time
    count, last_end = 0, float('-inf')
    for start, end in intervals:
        if start >= last_end:
            count += 1
            last_end = end
    return count
```
Proof (exchange): picking the earliest-finishing activity leaves the most room for
the rest; any optimal solution's first activity can be swapped for it.

### 4.2 Fractional Knapsack (items divisible)
Take items by **value/weight ratio**, highest first.
```python
def fractional_knapsack(items, capacity):   # items: (value, weight)
    items.sort(key=lambda it: it[0] / it[1], reverse=True)
    total = 0.0
    for value, weight in items:
        if capacity >= weight:
            total += value; capacity -= weight
        else:
            total += value * (capacity / weight)   # take fraction
            break
    return total
```
(0/1 knapsack — items indivisible — is **not** greedy-solvable; needs DP.)

---

## 5. Classic Problems (with solutions)

### Problem 1: Jump Game (can reach the end?)
```python
def can_jump(nums):
    reach = 0
    for i, x in enumerate(nums):
        if i > reach:
            return False              # stuck
        reach = max(reach, i + x)
    return True
```
Greedy: track the farthest reachable index. O(n).

### Problem 2: Jump Game II (min jumps)
```python
def jump(nums):
    jumps = cur_end = farthest = 0
    for i in range(len(nums) - 1):
        farthest = max(farthest, i + nums[i])
        if i == cur_end:              # end of current jump range
            jumps += 1
            cur_end = farthest
    return jumps
```
O(n). Greedy BFS-by-levels over reachable ranges.

### Problem 3: Gas Station (circular)
```python
def can_complete_circuit(gas, cost):
    if sum(gas) < sum(cost):
        return -1                     # impossible
    start, tank = 0, 0
    for i in range(len(gas)):
        tank += gas[i] - cost[i]
        if tank < 0:                  # can't reach i+1 from current start
            start = i + 1
            tank = 0
    return start
```
O(n). If total gas ≥ total cost, a unique start exists; reset start whenever tank dips negative.

### Problem 4: Non-overlapping Intervals (min removals)
```python
def erase_overlap_intervals(intervals):
    intervals.sort(key=lambda x: x[1])
    removals, last_end = 0, float('-inf')
    for s, e in intervals:
        if s >= last_end:
            last_end = e
        else:
            removals += 1             # overlap → remove this one
    return removals
```
O(n log n).

### Problem 5: Merge Intervals
```python
def merge(intervals):
    intervals.sort(key=lambda x: x[0])
    res = [intervals[0]]
    for s, e in intervals[1:]:
        if s <= res[-1][1]:
            res[-1][1] = max(res[-1][1], e)
        else:
            res.append([s, e])
    return res
```
O(n log n).

### Problem 6: Task Scheduler
```python
from collections import Counter
def least_interval(tasks, n):
    counts = Counter(tasks)
    max_count = max(counts.values())
    n_max = sum(1 for c in counts.values() if c == max_count)
    return max(len(tasks), (max_count - 1) * (n + 1) + n_max)
```
Greedy formula: fill idle slots around the most frequent task. O(n).

### Problem 7: Partition Labels
```python
def partition_labels(s):
    last = {c: i for i, c in enumerate(s)}
    res, start, end = [], 0, 0
    for i, c in enumerate(s):
        end = max(end, last[c])
        if i == end:                  # every char so far ends by here
            res.append(end - start + 1)
            start = i + 1
    return res
```
O(n).

### Problem 8: Assign Cookies
```python
def find_content_children(children, cookies):
    children.sort(); cookies.sort()
    i = j = 0
    while i < len(children) and j < len(cookies):
        if cookies[j] >= children[i]:
            i += 1                    # child satisfied
        j += 1
    return i
```
O(n log n). Give the smallest sufficient cookie to the least greedy child.

### Problem 9: Minimum Number of Arrows to Burst Balloons
```python
def find_min_arrows(points):
    if not points: return 0
    points.sort(key=lambda x: x[1])
    arrows, last = 1, points[0][1]
    for s, e in points[1:]:
        if s > last:                  # need a new arrow
            arrows += 1
            last = e
    return arrows
```
O(n log n). Same idea as interval scheduling.

### Problem 10: Candy (children with ratings)
```python
def candy(ratings):
    n = len(ratings)
    candies = [1] * n
    for i in range(1, n):             # left-to-right
        if ratings[i] > ratings[i-1]:
            candies[i] = candies[i-1] + 1
    for i in range(n - 2, -1, -1):    # right-to-left
        if ratings[i] > ratings[i+1]:
            candies[i] = max(candies[i], candies[i+1] + 1)
    return sum(candies)
```
Two greedy passes. O(n).

---

## 6. Greedy vs DP Decision Guide

| Question | Greedy | DP |
|----------|--------|-----|
| Are local optima globally optimal? (provable) | ✅ | — |
| Do you need to consider/undo multiple choices? | — | ✅ |
| Coins with canonical denominations (e.g. US) | ✅ | works too |
| Coins with arbitrary denominations | ❌ (may fail) | ✅ |
| Fractional knapsack | ✅ | overkill |
| 0/1 knapsack | ❌ | ✅ |
| Interval scheduling | ✅ | overkill |

---

## 7. Common Pitfalls

- **Assuming greedy works without proof** — the most common mistake. Test with small
  counterexamples (like the coin change one).
- **Sorting by the wrong key** — interval problems usually sort by *end* time to
  maximize count, but by *start* to merge. Choose deliberately.
- **Edge cases**: empty input, single element, all overlapping, ties.
- **Confusing fractional (greedy) with 0/1 (DP) knapsack.**

## 8. Interview Tips

- If you propose greedy, **immediately try to break it** with a small example.
- Sketch a quick **exchange argument** ("swapping to the greedy choice never hurts").
- Many greedy problems reduce to **sort + one linear pass** — recognize the sort key.
- If greedy fails your counterexample, pivot to DP.
- Interval problems, scheduling, and "minimum number of X" are classic greedy signals.
