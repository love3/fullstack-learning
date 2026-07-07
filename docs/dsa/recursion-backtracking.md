# Recursion & Backtracking

> Recursion is a function calling itself on a smaller subproblem. Backtracking is
> systematic brute force that prunes dead ends. Together they solve subsets,
> permutations, combinations, and constraint problems.

---

## 1. Intuition & When to Use

**Recursion** breaks a problem into smaller instances of the same problem. Every
recursive solution needs:
1. **Base case(s)** — when to stop (prevents infinite recursion).
2. **Recursive case** — reduce toward the base case and combine results.

```python
def factorial(n):
    if n <= 1:              # base case
        return 1
    return n * factorial(n - 1)   # recursive case
```

**Backtracking** explores a decision tree: make a choice, recurse, then **undo the
choice** (backtrack) to try alternatives. It prunes branches that can't lead to a
solution, making it far better than naive brute force.

```
choose → explore → un-choose
```

Use recursion for tree/graph traversal, divide & conquer, and problems with
self-similar structure. Use backtracking for generating/searching combinatorial
solutions: subsets, permutations, combinations, partitions, N-Queens, Sudoku,
word search, constraint satisfaction.

---

## 2. Complexity (typical backtracking)

| Problem            | Time            | Space (recursion) |
|--------------------|-----------------|-------------------|
| Subsets            | O(n · 2ⁿ)       | O(n)              |
| Permutations       | O(n · n!)       | O(n)              |
| Combinations C(n,k)| O(k · C(n,k))   | O(k)              |
| N-Queens           | O(n!)           | O(n)              |
| Word Search        | O(m·n·4^L)      | O(L)              |

Recursion space = **max depth of the call stack**.

---

## 3. The Backtracking Template

```python
def backtrack(state, choices):
    if is_solution(state):
        results.append(state.copy())    # record a COPY
        return
    for choice in choices:
        if not is_valid(choice, state):
            continue                     # prune
        state.append(choice)             # choose
        backtrack(state, next_choices)   # explore
        state.pop()                      # un-choose (backtrack)
```

The decision tree for subsets of `[1,2,3]`:
```
                  []
        /          |          \
      [1]         [2]         [3]
     /   \         |
  [1,2] [1,3]   [2,3]
    |
 [1,2,3]
```

---

## 4. Canonical Backtracking Problems

### 4.1 Subsets (power set)
```python
def subsets(nums):
    res = []
    def backtrack(start, path):
        res.append(path[:])             # every node is a valid subset
        for i in range(start, len(nums)):
            path.append(nums[i])
            backtrack(i + 1, path)
            path.pop()
    backtrack(0, [])
    return res
```
```javascript
function subsets(nums) {
  const res = [];
  function backtrack(start, path) {
    res.push([...path]);
    for (let i = start; i < nums.length; i++) {
      path.push(nums[i]);
      backtrack(i + 1, path);
      path.pop();
    }
  }
  backtrack(0, []);
  return res;
}
```
Time O(n·2ⁿ).

### 4.2 Permutations
```python
def permute(nums):
    res = []
    def backtrack(path, used):
        if len(path) == len(nums):
            res.append(path[:]); return
        for i in range(len(nums)):
            if used[i]:
                continue
            used[i] = True
            path.append(nums[i])
            backtrack(path, used)
            path.pop()
            used[i] = False
    backtrack([], [False]*len(nums))
    return res
```
Time O(n·n!).

### 4.3 Combinations C(n, k)
```python
def combine(n, k):
    res = []
    def backtrack(start, path):
        if len(path) == k:
            res.append(path[:]); return
        for i in range(start, n + 1):
            path.append(i)
            backtrack(i + 1, path)
            path.pop()
    backtrack(1, [])
    return res
```
Time O(k·C(n,k)).

---

## 5. Classic Problems (with solutions)

### Problem 1: Subsets II (with duplicates)
```python
def subsets_with_dup(nums):
    nums.sort()
    res = []
    def backtrack(start, path):
        res.append(path[:])
        for i in range(start, len(nums)):
            if i > start and nums[i] == nums[i-1]:
                continue                 # skip duplicate at same level
            path.append(nums[i])
            backtrack(i + 1, path)
            path.pop()
    backtrack(0, [])
    return res
```
Time O(n·2ⁿ). Sorting groups duplicates so we skip repeats per level.

### Problem 2: Combination Sum (reuse allowed)
```python
def combination_sum(candidates, target):
    res = []
    def backtrack(start, path, remaining):
        if remaining == 0:
            res.append(path[:]); return
        if remaining < 0:
            return                       # prune
        for i in range(start, len(candidates)):
            path.append(candidates[i])
            backtrack(i, path, remaining - candidates[i])  # i (not i+1) → reuse
            path.pop()
    backtrack(0, [], target)
    return res
```
Exponential; pruned by `remaining < 0`.

### Problem 3: Permutations II (with duplicates)
```python
def permute_unique(nums):
    nums.sort()
    res = []
    used = [False] * len(nums)
    def backtrack(path):
        if len(path) == len(nums):
            res.append(path[:]); return
        for i in range(len(nums)):
            if used[i] or (i > 0 and nums[i] == nums[i-1] and not used[i-1]):
                continue
            used[i] = True; path.append(nums[i])
            backtrack(path)
            path.pop(); used[i] = False
    backtrack([])
    return res
```

### Problem 4: Generate Parentheses
```python
def generate_parenthesis(n):
    res = []
    def backtrack(s, open_ct, close_ct):
        if len(s) == 2 * n:
            res.append(s); return
        if open_ct < n:
            backtrack(s + '(', open_ct + 1, close_ct)
        if close_ct < open_ct:
            backtrack(s + ')', open_ct, close_ct + 1)
    backtrack('', 0, 0)
    return res
```
Catalan number C(n) results; prune invalid prefixes.

### Problem 5: N-Queens
```python
def solve_n_queens(n):
    res = []
    cols, diag1, diag2 = set(), set(), set()
    board = [['.'] * n for _ in range(n)]
    def backtrack(r):
        if r == n:
            res.append([''.join(row) for row in board]); return
        for c in range(n):
            if c in cols or (r-c) in diag1 or (r+c) in diag2:
                continue
            cols.add(c); diag1.add(r-c); diag2.add(r+c)
            board[r][c] = 'Q'
            backtrack(r + 1)
            board[r][c] = '.'
            cols.discard(c); diag1.discard(r-c); diag2.discard(r+c)
    backtrack(0)
    return res
```
Time O(n!). Diagonals identified by `r-c` and `r+c`.

### Problem 6: Word Search (grid DFS + backtracking)
```python
def exist(board, word):
    rows, cols = len(board), len(board[0])
    def dfs(r, c, i):
        if i == len(word):
            return True
        if r < 0 or r >= rows or c < 0 or c >= cols or board[r][c] != word[i]:
            return False
        tmp, board[r][c] = board[r][c], '#'      # mark visited
        found = (dfs(r+1,c,i+1) or dfs(r-1,c,i+1) or
                 dfs(r,c+1,i+1) or dfs(r,c-1,i+1))
        board[r][c] = tmp                         # restore
        return found
    for r in range(rows):
        for c in range(cols):
            if dfs(r, c, 0):
                return True
    return False
```
Time O(m·n·4^L).

### Problem 7: Palindrome Partitioning
```python
def partition(s):
    res = []
    def is_pal(t): return t == t[::-1]
    def backtrack(start, path):
        if start == len(s):
            res.append(path[:]); return
        for end in range(start + 1, len(s) + 1):
            piece = s[start:end]
            if is_pal(piece):
                path.append(piece)
                backtrack(end, path)
                path.pop()
    backtrack(0, [])
    return res
```

### Problem 8: Letter Combinations of a Phone Number
```python
def letter_combinations(digits):
    if not digits: return []
    mapping = {'2':'abc','3':'def','4':'ghi','5':'jkl',
               '6':'mno','7':'pqrs','8':'tuv','9':'wxyz'}
    res = []
    def backtrack(i, path):
        if i == len(digits):
            res.append(''.join(path)); return
        for ch in mapping[digits[i]]:
            path.append(ch)
            backtrack(i + 1, path)
            path.pop()
    backtrack(0, [])
    return res
```

### Problem 9: Sudoku Solver
```python
def solve_sudoku(board):
    def valid(r, c, ch):
        for i in range(9):
            if board[r][i] == ch or board[i][c] == ch: return False
            if board[3*(r//3)+i//3][3*(c//3)+i%3] == ch: return False
        return True
    def backtrack():
        for r in range(9):
            for c in range(9):
                if board[r][c] == '.':
                    for ch in '123456789':
                        if valid(r, c, ch):
                            board[r][c] = ch
                            if backtrack(): return True
                            board[r][c] = '.'
                    return False        # no valid digit → backtrack
        return True
    backtrack()
```

### Problem 10: Restore IP Addresses
```python
def restore_ip_addresses(s):
    res = []
    def backtrack(start, parts):
        if len(parts) == 4:
            if start == len(s):
                res.append('.'.join(parts))
            return
        for length in range(1, 4):
            if start + length > len(s): break
            seg = s[start:start+length]
            if (seg[0] == '0' and len(seg) > 1) or int(seg) > 255:
                continue
            backtrack(start + length, parts + [seg])
    backtrack(0, [])
    return res
```

---

## 6. Recursion vs Iteration & Tail Calls

- Every recursion can be rewritten iteratively with an explicit stack.
- Python has a **default recursion limit** (~1000) and does **not** optimize tail
  calls — deep recursion raises `RecursionError`. Use `sys.setrecursionlimit` or
  iterate for very deep problems.
- Recursion trades stack space (O(depth)) for cleaner code.

---

## 7. Common Pitfalls

- **Missing/incorrect base case** → infinite recursion / stack overflow.
- **Forgetting to undo state** (the "un-choose" step) corrupts sibling branches.
- **Appending a reference instead of a copy** — use `path[:]` / `[...path]`, else all
  results point to the same mutated list.
- **Not pruning** → TLE. Add early returns when a branch can't succeed.
- **Duplicate handling**: sort + skip-equal-at-same-level is the standard idiom.

## 8. Interview Tips

- Draw the **decision tree**; identify choices, constraints, and the goal.
- State the template out loud: choose → explore → un-choose.
- Estimate complexity from the branching factor and depth (e.g. 2ⁿ subsets, n! perms).
- Prune aggressively and mention it — interviewers love to see pruning.
- If recursion depth could be huge, note the stack-overflow risk and offer iteration.
