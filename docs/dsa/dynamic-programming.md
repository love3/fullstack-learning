# Dynamic Programming (DP)

> The interview topic people fear most. It's just recursion + remembering answers.
> Learn to spot overlapping subproblems and optimal substructure, then follow a recipe.

---

## 1. Intuition & When to Use

**Dynamic Programming** solves problems by breaking them into **overlapping
subproblems** and storing each subproblem's answer so it's computed only once.

Two properties signal DP:
1. **Optimal substructure** — the optimal solution is built from optimal solutions
   to subproblems.
2. **Overlapping subproblems** — the same subproblems recur many times (unlike
   divide & conquer, where subproblems are disjoint).

Trigger phrases: "number of ways", "minimum/maximum cost/path", "longest/shortest
subsequence", "can you partition/reach", "with these choices, optimize...".

### Two implementation styles
- **Top-down (memoization):** recursion + a cache. Natural, only computes needed states.
- **Bottom-up (tabulation):** iterative, fills a table from base cases up. Often
  allows space optimization.

```python
# Fibonacci — the "hello world" of DP

# Top-down memoization
from functools import lru_cache
@lru_cache(maxsize=None)
def fib_memo(n):
    if n < 2: return n
    return fib_memo(n-1) + fib_memo(n-2)

# Bottom-up tabulation
def fib_tab(n):
    if n < 2: return n
    dp = [0, 1]
    for i in range(2, n + 1):
        dp.append(dp[i-1] + dp[i-2])
    return dp[n]

# Space-optimized O(1)
def fib_opt(n):
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
```
Naive recursion is O(2ⁿ); memoization/tabulation is **O(n)**.

---

## 2. The DP Recipe (how to solve any DP)

1. **Define the state**: what does `dp[i]` (or `dp[i][j]`) *mean*? Be precise.
2. **Recurrence/transition**: express `dp[i]` in terms of smaller states.
3. **Base cases**: the smallest states you know directly.
4. **Order of computation**: ensure dependencies are computed first (top-down handles
   this automatically; bottom-up needs the right loop order).
5. **Answer**: which state holds the final result?
6. **Optimize space** (optional): if `dp[i]` only depends on the last few states,
   use rolling variables.

---

## 3. Complexity Intuition

DP time ≈ **(number of states) × (work per state/transition)**.
DP space ≈ **number of states** (reducible if transitions are local).

| Pattern            | States | Time    |
|--------------------|--------|---------|
| 1D linear (Fib, House Robber) | O(n) | O(n) |
| 2D grid / two sequences (LCS, edit distance) | O(n·m) | O(n·m) |
| Knapsack (weight capacity) | O(n·W) | O(n·W) |
| Interval DP (matrix chain)  | O(n²) states | O(n³) |
| Bitmask DP (TSP)            | O(2ⁿ·n) | O(2ⁿ·n²) |

---

## 4. Classic 1D DP

### Climbing Stairs (ways to reach step n taking 1 or 2)
```python
def climb_stairs(n):
    a, b = 1, 1
    for _ in range(n):
        a, b = b, a + b
    return a
```
State: `dp[i]` = ways to reach step i = `dp[i-1] + dp[i-2]`. O(n)/O(1).

### House Robber (no two adjacent)
```python
def rob(nums):
    prev, cur = 0, 0
    for x in nums:
        prev, cur = cur, max(cur, prev + x)
    return cur
```
State: `dp[i]` = max loot from first i houses = `max(dp[i-1], dp[i-2] + nums[i])`.

### Coin Change (fewest coins to make amount)
```python
def coin_change(coins, amount):
    dp = [float('inf')] * (amount + 1)
    dp[0] = 0
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] != float('inf') else -1
```
State: `dp[a]` = fewest coins to make amount `a`. O(amount·coins).
```javascript
function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++)
    for (const c of coins)
      if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
  return dp[amount] === Infinity ? -1 : dp[amount];
}
```

---

## 5. Classic 2D DP

### Longest Common Subsequence (LCS)
```python
def lcs(a, b):
    m, n = len(a), len(b)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if a[i-1] == b[j-1]:
                dp[i][j] = dp[i-1][j-1] + 1
            else:
                dp[i][j] = max(dp[i-1][j], dp[i][j-1])
    return dp[m][n]
```
State: `dp[i][j]` = LCS of `a[:i]` and `b[:j]`. O(m·n).
```
    ""  a  b  c  d  e
""   0  0  0  0  0  0
a    0  1  1  1  1  1
c    0  1  1  2  2  2
e    0  1  1  2  2  3     → LCS("ace","abcde") = 3
```

### Edit Distance (Levenshtein)
```python
def edit_distance(a, b):
    m, n = len(a), len(b)
    dp = [[0]*(n+1) for _ in range(m+1)]
    for i in range(m+1): dp[i][0] = i
    for j in range(n+1): dp[0][j] = j
    for i in range(1, m+1):
        for j in range(1, n+1):
            if a[i-1] == b[j-1]:
                dp[i][j] = dp[i-1][j-1]
            else:
                dp[i][j] = 1 + min(dp[i-1][j],    # delete
                                   dp[i][j-1],    # insert
                                   dp[i-1][j-1])  # replace
    return dp[m][n]
```
O(m·n).

### 0/1 Knapsack
```python
def knapsack(weights, values, W):
    n = len(weights)
    dp = [0] * (W + 1)
    for i in range(n):
        for w in range(W, weights[i] - 1, -1):   # reverse → each item once
            dp[w] = max(dp[w], dp[w - weights[i]] + values[i])
    return dp[W]
```
State: `dp[w]` = max value with capacity `w`. O(n·W), O(W) space.

### Unique Paths (grid)
```python
def unique_paths(m, n):
    dp = [1] * n
    for _ in range(1, m):
        for j in range(1, n):
            dp[j] += dp[j-1]
    return dp[-1]
```
`dp[i][j] = dp[i-1][j] + dp[i][j-1]`. O(m·n), O(n) space.

---

## 6. Classic Problems (with solutions)

### Problem 1: Longest Increasing Subsequence
```python
import bisect
def length_of_lis(nums):
    tails = []                        # tails[i] = smallest tail of an LIS of length i+1
    for x in nums:
        i = bisect.bisect_left(tails, x)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return len(tails)
```
O(n log n) (patience sorting). The O(n²) DP: `dp[i]=1+max(dp[j] for j<i if nums[j]<nums[i])`.

### Problem 2: Word Break
```python
def word_break(s, word_dict):
    words = set(word_dict)
    dp = [False] * (len(s) + 1)
    dp[0] = True
    for i in range(1, len(s) + 1):
        for j in range(i):
            if dp[j] and s[j:i] in words:
                dp[i] = True
                break
    return dp[-1]
```
State: `dp[i]` = can `s[:i]` be segmented. O(n²) (× word length for slicing).

### Problem 3: Maximum Product Subarray
```python
def max_product(nums):
    best = cur_max = cur_min = nums[0]
    for x in nums[1:]:
        candidates = (x, cur_max * x, cur_min * x)
        cur_max, cur_min = max(candidates), min(candidates)
        best = max(best, cur_max)
    return best
```
Track both max and min (negatives flip signs). O(n).

### Problem 4: Decode Ways
```python
def num_decodings(s):
    if not s or s[0] == '0': return 0
    prev, cur = 1, 1
    for i in range(1, len(s)):
        temp = 0
        if s[i] != '0':
            temp += cur
        if 10 <= int(s[i-1:i+1]) <= 26:
            temp += prev
        prev, cur = cur, temp
    return cur
```
O(n), O(1) space.

### Problem 5: Partition Equal Subset Sum
```python
def can_partition(nums):
    total = sum(nums)
    if total % 2: return False
    target = total // 2
    dp = {0}
    for x in nums:
        dp |= {x + s for s in dp if x + s <= target}
    return target in dp
```
Subset-sum knapsack. O(n·target).

### Problem 6: Longest Palindromic Substring
```python
def longest_palindrome(s):
    if not s: return ""
    start, end = 0, 0
    def expand(l, r):
        while l >= 0 and r < len(s) and s[l] == s[r]:
            l -= 1; r += 1
        return l + 1, r - 1
    for i in range(len(s)):
        for l, r in (expand(i, i), expand(i, i + 1)):
            if r - l > end - start:
                start, end = l, r
    return s[start:end+1]
```
Expand-around-center O(n²), O(1) space. (Also solvable with 2D DP.)

### Problem 7: Best Time to Buy/Sell Stock with Cooldown
```python
def max_profit_cooldown(prices):
    hold, sold, rest = float('-inf'), 0, 0
    for p in prices:
        prev_sold = sold
        sold = hold + p               # sell today
        hold = max(hold, rest - p)    # keep or buy
        rest = max(rest, prev_sold)   # cooldown
    return max(sold, rest)
```
State machine DP. O(n).

### Problem 8: Maximal Square (in a binary matrix)
```python
def maximal_square(matrix):
    if not matrix: return 0
    rows, cols = len(matrix), len(matrix[0])
    dp = [[0]*(cols+1) for _ in range(rows+1)]
    best = 0
    for i in range(1, rows+1):
        for j in range(1, cols+1):
            if matrix[i-1][j-1] == '1':
                dp[i][j] = 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
                best = max(best, dp[i][j])
    return best * best
```
O(rows·cols).

### Problem 9: Jump Game II (min jumps, greedy DP)
```python
def jump(nums):
    jumps = cur_end = farthest = 0
    for i in range(len(nums) - 1):
        farthest = max(farthest, i + nums[i])
        if i == cur_end:              # must jump
            jumps += 1
            cur_end = farthest
    return jumps
```
O(n).

### Problem 10: Number of Ways to Climb with Cost (Min Cost Climbing Stairs)
```python
def min_cost_climbing_stairs(cost):
    a, b = 0, 0
    for c in cost:
        a, b = b, min(a, b) + c
    return min(a, b)
```
O(n), O(1).

---

## 7. Memoization vs Tabulation

| Aspect        | Top-down (memo)              | Bottom-up (tabulation)        |
|---------------|------------------------------|-------------------------------|
| Style         | recursion + cache            | iterative table               |
| Computes      | only reachable states        | all states                    |
| Overhead      | recursion/stack, hashing     | none, but may over-compute    |
| Space opt     | harder                       | easy (rolling arrays)         |
| Ease          | usually easier to write      | needs correct fill order      |

Tip: write the top-down memoized version first to nail the recurrence, then convert
to bottom-up if you need to optimize space or avoid recursion limits.

---

## 8. Common Pitfalls

- **Vague state definition** — if you can't state precisely what `dp[i]` means, the
  recurrence will be wrong.
- **Wrong iteration order** in tabulation (dependencies not ready yet).
- **Knapsack loop direction**: 0/1 knapsack iterates capacity **downward** to use each
  item once; unbounded iterates **upward**.
- **Off-by-one** between string indices and dp indices (dp of size n+1 is common).
- **Forgetting base cases** or initializing with wrong sentinel (∞ vs 0).
- **Slicing in loops** (`s[j:i]`) hides an O(n) cost — watch total complexity.

## 9. Interview Tips

- Start from **brute-force recursion**, identify repeated calls, then **add memoization**.
- Say your state definition out loud and write the recurrence before coding.
- Draw the small DP table by hand to verify base cases and transitions.
- Mention space optimization (rolling array) as a follow-up — interviewers love it.
- Estimate complexity as **states × transition cost**.
