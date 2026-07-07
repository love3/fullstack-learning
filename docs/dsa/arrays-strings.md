# Arrays & Strings

> The most common interview topic. Master in-place manipulation, prefix sums,
> and the fact that strings are (mostly) immutable arrays of characters.

---

## 1. Intuition & When to Use

An **array** stores elements contiguously in memory, giving **O(1) random access**
by index (address = base + index × element_size). This locality also makes arrays
cache-friendly and fast to iterate.

Use arrays when:
- You need indexed / random access.
- The size is known or grows predictably.
- You want cache-friendly iteration.

Avoid or be careful when:
- You need frequent insert/delete in the **middle** (O(n) shifting).
- Size is highly dynamic and you need O(1) front insertion (use a deque/linked list).

**Strings** are sequences of characters. In Python and JavaScript strings are
**immutable** — every "modification" creates a new string. Building a string char
by char in a loop with `+=` is O(n²); use a list/array and `join` instead.

---

## 2. Complexity

| Operation                     | Array (dynamic) | Notes                          |
|-------------------------------|-----------------|--------------------------------|
| Access by index               | O(1)            |                                |
| Update by index               | O(1)            |                                |
| Search (unsorted)             | O(n)            | linear scan                    |
| Search (sorted)               | O(log n)        | binary search                  |
| Append at end                 | O(1) amortized  | may trigger resize/copy        |
| Insert/delete at end          | O(1) amortized  |                                |
| Insert/delete at front/middle | O(n)            | shift elements                 |
| Concatenate two arrays        | O(a + b)        |                                |
| Slice `a[i:j]`                | O(j − i)        | copies in Python               |

Space: O(n).

---

## 3. Language Basics

```python
# Python lists are dynamic arrays
a = [1, 2, 3]
a.append(4)          # O(1) amortized
a.pop()              # O(1) from end
a.insert(0, 9)       # O(n) shift
a.pop(0)             # O(n) shift  (use collections.deque for O(1))
a[1:3]               # slice -> new list, O(k)
len(a)               # O(1)
b = [0] * n          # fixed-size init, O(n)
grid = [[0]*cols for _ in range(rows)]   # 2D — DON'T do [[0]*cols]*rows (aliasing!)
```

```javascript
// JavaScript arrays
const a = [1, 2, 3];
a.push(4);           // O(1) amortized
a.pop();             // O(1)
a.unshift(9);        // O(n)
a.shift();           // O(n)
a.slice(1, 3);       // copy, O(k)
const b = new Array(n).fill(0);
const grid = Array.from({length: rows}, () => new Array(cols).fill(0));
```

> **Gotcha:** `[[0]*cols]*rows` in Python creates `rows` references to the *same*
> inner list — mutating one row mutates all. Always use a comprehension.

---

## 4. Core Patterns

### 4.1 In-place reversal (two pointers)
```python
def reverse(a):
    i, j = 0, len(a) - 1
    while i < j:
        a[i], a[j] = a[j], a[i]
        i += 1
        j -= 1
    return a
```
```javascript
function reverse(a) {
  let i = 0, j = a.length - 1;
  while (i < j) { [a[i], a[j]] = [a[j], a[i]]; i++; j--; }
  return a;
}
```

### 4.2 Prefix sums (range-sum queries in O(1))
```python
# prefix[i] = sum of a[0..i-1]
def build_prefix(a):
    prefix = [0] * (len(a) + 1)
    for i, x in enumerate(a):
        prefix[i + 1] = prefix[i] + x
    return prefix

# sum of a[l..r] inclusive = prefix[r+1] - prefix[l]
```
Walkthrough for `a = [2, 4, 1, 3]`:
```
prefix = [0, 2, 6, 7, 10]
sum(a[1..2]) = prefix[3] - prefix[1] = 7 - 2 = 5   (4 + 1)
```

### 4.3 Kadane's algorithm (max subarray sum)
Track best sum ending at each index.
```python
def max_subarray(a):
    best = cur = a[0]
    for x in a[1:]:
        cur = max(x, cur + x)   # extend or restart
        best = max(best, cur)
    return best
```

### 4.4 Dutch national flag (3-way partition)
```python
def sort_colors(a):            # values 0,1,2 in place
    lo, mid, hi = 0, 0, len(a) - 1
    while mid <= hi:
        if a[mid] == 0:
            a[lo], a[mid] = a[mid], a[lo]; lo += 1; mid += 1
        elif a[mid] == 1:
            mid += 1
        else:
            a[mid], a[hi] = a[hi], a[mid]; hi -= 1
```

---

## 5. Classic Problems (with solutions)

### Problem 1: Two Sum
Return indices of two numbers that add to `target`.
```python
def two_sum(nums, target):
    seen = {}                       # value -> index
    for i, x in enumerate(nums):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i
    return []
```
Time O(n), space O(n). The hash map turns the O(n²) brute force into one pass.

### Problem 2: Best Time to Buy and Sell Stock
Max profit from one buy then one sell.
```python
def max_profit(prices):
    min_price = float('inf')
    profit = 0
    for p in prices:
        min_price = min(min_price, p)
        profit = max(profit, p - min_price)
    return profit
```
Time O(n), space O(1). Track the lowest price so far; best sell = today − min.

### Problem 3: Product of Array Except Self (no division)
```python
def product_except_self(nums):
    n = len(nums)
    res = [1] * n
    left = 1
    for i in range(n):             # prefix products
        res[i] = left
        left *= nums[i]
    right = 1
    for i in range(n - 1, -1, -1): # suffix products
        res[i] *= right
        right *= nums[i]
    return res
```
Time O(n), space O(1) extra (output array not counted).

### Problem 4: Move Zeroes (to end, keep order)
```python
def move_zeroes(nums):
    insert = 0
    for x in nums:
        if x != 0:
            nums[insert] = x
            insert += 1
    for i in range(insert, len(nums)):
        nums[i] = 0
```
Time O(n), space O(1). Two-pointer write index.

### Problem 5: Merge Intervals
```python
def merge(intervals):
    intervals.sort(key=lambda x: x[0])
    res = [intervals[0]]
    for start, end in intervals[1:]:
        if start <= res[-1][1]:
            res[-1][1] = max(res[-1][1], end)   # overlap → merge
        else:
            res.append([start, end])
    return res
```
Time O(n log n) (sort dominates), space O(n).

### Problem 6: Rotate Array by k (in place)
Reverse-based trick.
```python
def rotate(nums, k):
    n = len(nums)
    k %= n
    def rev(l, r):
        while l < r:
            nums[l], nums[r] = nums[r], nums[l]; l += 1; r -= 1
    rev(0, n - 1)
    rev(0, k - 1)
    rev(k, n - 1)
```
Reverse all, reverse first k, reverse the rest. Time O(n), space O(1).
```
[1,2,3,4,5], k=2
reverse all      -> [5,4,3,2,1]
reverse first 2  -> [4,5,3,2,1]
reverse rest     -> [4,5,1,2,3]  ✓
```

### Problem 7: Valid Anagram (string)
```python
from collections import Counter
def is_anagram(s, t):
    return Counter(s) == Counter(t)
```
Time O(n), space O(1) (bounded alphabet).

### Problem 8: Longest Common Prefix
```python
def longest_common_prefix(strs):
    if not strs: return ""
    prefix = strs[0]
    for s in strs[1:]:
        while not s.startswith(prefix):
            prefix = prefix[:-1]
            if not prefix: return ""
    return prefix
```
Time O(S) where S = total chars.

### Problem 9: Group Anagrams
```python
from collections import defaultdict
def group_anagrams(strs):
    groups = defaultdict(list)
    for s in strs:
        key = tuple(sorted(s))       # or char-count tuple for O(n)
        groups[key].append(s)
    return list(groups.values())
```
Time O(n·k log k), space O(n·k).

### Problem 10: Container With Most Water
```python
def max_area(height):
    i, j = 0, len(height) - 1
    best = 0
    while i < j:
        best = max(best, (j - i) * min(height[i], height[j]))
        if height[i] < height[j]:   # move the shorter wall inward
            i += 1
        else:
            j -= 1
    return best
```
Time O(n), space O(1).

---

## 6. Common Pitfalls

- **Off-by-one errors** in loop bounds and slice indices — trace small examples.
- **Mutating a list while iterating** over it — iterate over a copy or build a new list.
- **2D array aliasing** (`[[0]*c]*r`) in Python.
- **String immutability**: `s += c` in a loop is O(n²); use `''.join(list)`.
- **Integer overflow** — not an issue in Python (arbitrary precision), but real in
  JS (`Number.MAX_SAFE_INTEGER`) and other languages.
- **Modifying input** when the caller doesn't expect it; ask if in-place is allowed.

## 7. Interview Tips

- Ask: sorted or unsorted? duplicates allowed? in-place required? negative numbers?
- Consider whether **sorting first** (O(n log n)) simplifies the problem.
- Reach for a **hash map/set** to trade space for time (removing a nested loop).
- Two pointers and sliding window (see that doc) solve many array/string problems in O(n).
- Prefix sums answer many range-query problems in O(1) after O(n) preprocessing.
