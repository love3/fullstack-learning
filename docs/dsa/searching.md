# Searching Algorithms

> Binary search is one of the highest-ROI interview topics: simple idea,
> endless variants, and it turns O(n) into O(log n). Master the template and boundaries.

---

## 1. Intuition & When to Use

**Searching** = finding an element (or a boundary/answer) in a collection.

- **Linear search**: scan every element. Works on unsorted data. O(n).
- **Binary search**: repeatedly halve a **sorted** search space. O(log n).
- **Binary search on the answer**: when the answer is monotonic (a predicate flips
  from false→true exactly once), binary-search the value even without a sorted array.

Use binary search when:
- The array is **sorted** (or rotated-sorted).
- You can define a **monotonic predicate** `f(x)` that's False then True.
- You need the **first/last** position satisfying a condition.

---

## 2. Complexity

| Algorithm                | Time     | Space |
|--------------------------|----------|-------|
| Linear search            | O(n)     | O(1)  |
| Binary search            | O(log n) | O(1) iterative / O(log n) recursive |
| Binary search on answer  | O(n log(range)) typically | O(1) |
| Exponential search       | O(log n) | O(1)  |
| Ternary search (unimodal)| O(log n) | O(1)  |

---

## 3. Linear Search
```python
def linear_search(a, target):
    for i, x in enumerate(a):
        if x == target:
            return i
    return -1
```
Only option for unsorted data. O(n).

---

## 4. Binary Search — the canonical template

```python
def binary_search(a, target):
    lo, hi = 0, len(a) - 1
    while lo <= hi:                 # inclusive bounds
        mid = lo + (hi - lo) // 2   # avoids overflow in other languages
        if a[mid] == target:
            return mid
        elif a[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
```
```javascript
function binarySearch(a, target) {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (a[mid] === target) return mid;
    else if (a[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}
```

### Walkthrough: find 7 in `[1,3,5,7,9,11]`
```
lo=0 hi=5 mid=2 a[2]=5 <7  → lo=3
lo=3 hi=5 mid=4 a[4]=9 >7  → hi=3
lo=3 hi=3 mid=3 a[3]=7 ==7 → return 3
```
Each step halves the range: 6 → 3 → 1 elements → O(log n).

---

## 5. The "Find Boundary" Template (most robust)

Most binary-search bugs come from off-by-one errors. The **lower-bound** template
(find the first index where a condition is true) is the most reusable:

```python
def lower_bound(a, target):
    """First index i with a[i] >= target (insertion point)."""
    lo, hi = 0, len(a)             # note: hi = len(a), half-open
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo                       # in [0, len(a)]

def upper_bound(a, target):
    """First index i with a[i] > target."""
    lo, hi = 0, len(a)
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] <= target:
            lo = mid + 1
        else:
            hi = mid
    return lo
```
Count of `target` = `upper_bound - lower_bound`. Python's `bisect` module provides
`bisect_left` (= lower_bound) and `bisect_right` (= upper_bound).

```python
import bisect
i = bisect.bisect_left(a, x)    # leftmost insertion point
j = bisect.bisect_right(a, x)   # rightmost insertion point
```

### Generic predicate search
```python
def binary_search_predicate(lo, hi, predicate):
    """Find smallest x in [lo, hi] with predicate(x) True (monotonic)."""
    while lo < hi:
        mid = (lo + hi) // 2
        if predicate(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo
```

---

## 6. Classic Problems (with solutions)

### Problem 1: Search Insert Position
```python
def search_insert(nums, target):
    return lower_bound(nums, target)
```
O(log n).

### Problem 2: First and Last Position of Element
```python
def search_range(nums, target):
    lo = bisect.bisect_left(nums, target)
    if lo == len(nums) or nums[lo] != target:
        return [-1, -1]
    hi = bisect.bisect_right(nums, target) - 1
    return [lo, hi]
```
O(log n).

### Problem 3: Search in Rotated Sorted Array
```python
def search_rotated(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] <= nums[mid]:        # left half sorted
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:                            # right half sorted
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1
```
O(log n). Identify which half is sorted, then decide which side to keep.

### Problem 4: Find Minimum in Rotated Sorted Array
```python
def find_min(nums):
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] > nums[hi]:
            lo = mid + 1            # min is to the right
        else:
            hi = mid                # min is at mid or left
    return nums[lo]
```
O(log n).

### Problem 5: Sqrt(x) (integer)
```python
def my_sqrt(x):
    lo, hi = 0, x
    while lo <= hi:
        mid = (lo + hi) // 2
        if mid * mid <= x:
            lo = mid + 1
        else:
            hi = mid - 1
    return hi                       # largest mid with mid^2 <= x
```
O(log x).

### Problem 6: Koko Eating Bananas (binary search on the answer)
```python
import math
def min_eating_speed(piles, h):
    def hours(speed):
        return sum(math.ceil(p / speed) for p in piles)
    lo, hi = 1, max(piles)
    while lo < hi:
        mid = (lo + hi) // 2
        if hours(mid) <= h:         # feasible → try slower
            hi = mid
        else:
            lo = mid + 1
    return lo
```
O(n log(max pile)). The predicate "can finish in h hours at speed s" is monotonic in s.

### Problem 7: Find Peak Element
```python
def find_peak(nums):
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] < nums[mid + 1]:
            lo = mid + 1            # ascending → peak to the right
        else:
            hi = mid                # descending → peak at mid or left
    return lo
```
O(log n).

### Problem 8: Median of Two Sorted Arrays (O(log(min)))
```python
def find_median_sorted_arrays(a, b):
    if len(a) > len(b): a, b = b, a
    m, n = len(a), len(b)
    lo, hi = 0, m
    while lo <= hi:
        i = (lo + hi) // 2          # cut in a
        j = (m + n + 1) // 2 - i    # cut in b
        aL = a[i-1] if i > 0 else float('-inf')
        aR = a[i]   if i < m else float('inf')
        bL = b[j-1] if j > 0 else float('-inf')
        bR = b[j]   if j < n else float('inf')
        if aL <= bR and bL <= aR:
            if (m + n) % 2:
                return max(aL, bL)
            return (max(aL, bL) + min(aR, bR)) / 2
        elif aL > bR:
            hi = i - 1
        else:
            lo = i + 1
```
O(log(min(m, n))).

### Problem 9: Capacity to Ship Packages Within D Days
```python
def ship_within_days(weights, days):
    def can_ship(cap):
        d, cur = 1, 0
        for w in weights:
            if cur + w > cap:
                d += 1; cur = 0
            cur += w
        return d <= days
    lo, hi = max(weights), sum(weights)
    while lo < hi:
        mid = (lo + hi) // 2
        if can_ship(mid): hi = mid
        else: lo = mid + 1
    return lo
```
O(n log(sum)). Binary search on capacity.

### Problem 10: Search a 2D Matrix (row+col sorted)
```python
def search_matrix(matrix, target):
    if not matrix: return False
    m, n = len(matrix), len(matrix[0])
    lo, hi = 0, m * n - 1           # treat as flattened sorted array
    while lo <= hi:
        mid = (lo + hi) // 2
        val = matrix[mid // n][mid % n]
        if val == target: return True
        elif val < target: lo = mid + 1
        else: hi = mid - 1
    return False
```
O(log(mn)).

---

## 7. Common Pitfalls

- **Infinite loops**: with `lo < hi` and `mid = (lo+hi)//2`, updating `lo = mid`
  (not `mid+1`) can loop forever. Use `hi = mid` / `lo = mid + 1` consistently.
- **Off-by-one in bounds**: decide inclusive `[lo, hi]` (`while lo <= hi`) vs
  half-open `[lo, hi)` (`while lo < hi`) and stay consistent.
- **Overflow**: `(lo + hi)` can overflow in C/Java — use `lo + (hi - lo) // 2`
  (irrelevant in Python but good habit).
- **Not verifying the target exists** after finding an insertion point.
- **Unsorted input**: binary search requires order (or a monotonic predicate).

## 8. Interview Tips

- Memorize **one** binary-search template (the boundary/`lower_bound` one) and adapt.
- Recognize **"binary search on the answer"**: minimize/maximize X subject to a
  feasibility check that's monotonic → search the value range.
- Constraints like `n ≤ 10⁵` with `log`-friendly structure hint at binary search.
- Prefer Python's `bisect` in interviews when appropriate — but be ready to code it by hand.
- Always test with size 0, 1, 2 arrays and target at the boundaries.
