# Sorting Algorithms

> You'll rarely implement these in production (use the library `sort`), but
> interviews love them for teaching complexity, recursion, and trade-offs.

---

## 1. Why Sorting Matters

Sorting is a preprocessing step that unlocks binary search, two-pointer techniques,
greedy strategies, and deduplication. Understanding *how* sorts work teaches
divide-and-conquer, in-place manipulation, and stability trade-offs.

**Key concepts:**
- **Stable sort:** preserves the relative order of equal elements. Matters when
  sorting by secondary keys.
- **In-place sort:** uses O(1) or O(log n) extra space.
- **Comparison sort:** decides order by comparing pairs — provably Ω(n log n) lower bound.
- **Non-comparison sort:** counting/radix/bucket exploit key structure to beat n log n.

---

## 2. Comparison Table

| Algorithm      | Best       | Average    | Worst      | Space     | Stable | In-place | Notes |
|----------------|------------|------------|------------|-----------|--------|----------|-------|
| Bubble Sort    | O(n)       | O(n²)      | O(n²)      | O(1)      | Yes    | Yes      | educational only |
| Selection Sort | O(n²)      | O(n²)      | O(n²)      | O(1)      | No     | Yes      | fewest swaps (n) |
| Insertion Sort | O(n)       | O(n²)      | O(n²)      | O(1)      | Yes    | Yes      | great for small/nearly-sorted |
| Merge Sort     | O(n log n) | O(n log n) | O(n log n) | O(n)      | Yes    | No       | predictable; linked lists |
| Quick Sort     | O(n log n) | O(n log n) | O(n²)      | O(log n)  | No     | Yes      | fastest in practice |
| Heap Sort      | O(n log n) | O(n log n) | O(n log n) | O(1)      | No     | Yes      | no worst-case blowup |
| Counting Sort  | O(n + k)   | O(n + k)   | O(n + k)   | O(n + k)  | Yes    | No       | small integer range k |
| Radix Sort     | O(d(n+k))  | O(d(n+k))  | O(d(n+k))  | O(n + k)  | Yes    | No       | fixed-width integers/strings |

`k` = value range, `d` = number of digits. **Lower bound for comparison sorts is Ω(n log n)**.

---

## 3. Bubble Sort

Repeatedly swap adjacent out-of-order pairs; largest "bubbles" to the end each pass.
```python
def bubble_sort(a):
    n = len(a)
    for i in range(n):
        swapped = False
        for j in range(n - 1 - i):        # last i are already sorted
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
                swapped = True
        if not swapped:                   # early exit if already sorted → O(n)
            break
    return a
```
```
[5,1,4,2] → pass1 → [1,4,2,5] → pass2 → [1,2,4,5] (done)
```

## 4. Selection Sort

Repeatedly select the minimum of the unsorted part and place it at the front.
```python
def selection_sort(a):
    n = len(a)
    for i in range(n):
        min_idx = i
        for j in range(i + 1, n):
            if a[j] < a[min_idx]:
                min_idx = j
        a[i], a[min_idx] = a[min_idx], a[i]
    return a
```
Always O(n²) comparisons but only O(n) swaps — useful when writes are expensive.

## 5. Insertion Sort

Build the sorted portion one element at a time, inserting each into place. Excellent
for small or nearly-sorted arrays (and used inside Timsort/introsort for small runs).
```python
def insertion_sort(a):
    for i in range(1, len(a)):
        key = a[i]
        j = i - 1
        while j >= 0 and a[j] > key:
            a[j + 1] = a[j]       # shift right
            j -= 1
        a[j + 1] = key
    return a
```
```
[5,2,4,1]
i=1: insert 2 → [2,5,4,1]
i=2: insert 4 → [2,4,5,1]
i=3: insert 1 → [1,2,4,5]
```

## 6. Merge Sort (divide & conquer, stable)

```python
def merge_sort(a):
    if len(a) <= 1:
        return a
    mid = len(a) // 2
    left = merge_sort(a[:mid])
    right = merge_sort(a[mid:])
    return merge(left, right)

def merge(left, right):
    result = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:     # <= keeps it stable
            result.append(left[i]); i += 1
        else:
            result.append(right[j]); j += 1
    result.extend(left[i:])
    result.extend(right[j:])
    return result
```
```javascript
function mergeSort(a) {
  if (a.length <= 1) return a;
  const mid = a.length >> 1;
  const left = mergeSort(a.slice(0, mid));
  const right = mergeSort(a.slice(mid));
  const res = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length)
    res.push(left[i] <= right[j] ? left[i++] : right[j++]);
  return res.concat(left.slice(i)).concat(right.slice(j));
}
```
Recurrence `T(n)=2T(n/2)+O(n)` → **O(n log n)** always. O(n) extra space. Great for
linked lists (O(1) space) and external/merge sorting of huge datasets.

```
Divide:            Merge:
[5,2,4,1,3]         [1,2,3,4,5]
 /       \           /       \
[5,2,4] [1,3]    [2,4,5]   [1,3]
 ...                ...
```

## 7. Quick Sort (divide & conquer, in-place)

Pick a **pivot**, partition into < pivot and > pivot, recurse.
```python
def quick_sort(a, lo=0, hi=None):
    if hi is None: hi = len(a) - 1
    if lo < hi:
        p = partition(a, lo, hi)
        quick_sort(a, lo, p - 1)
        quick_sort(a, p + 1, hi)
    return a

def partition(a, lo, hi):
    pivot = a[hi]                  # Lomuto scheme
    i = lo
    for j in range(lo, hi):
        if a[j] < pivot:
            a[i], a[j] = a[j], a[i]
            i += 1
    a[i], a[hi] = a[hi], a[i]
    return i
```
Average **O(n log n)**; worst **O(n²)** when pivots are consistently extreme (e.g.
already sorted with last-element pivot). Mitigate with **randomized** or
**median-of-three** pivot. In-place, O(log n) stack. Not stable.

> **Quickselect** (find k-th smallest) reuses `partition` for average O(n) — see searching.md.

## 8. Heap Sort (in-place, guaranteed n log n)

Build a max-heap, then repeatedly swap the root to the end and sift down.
```python
def heap_sort(a):
    n = len(a)
    def sift_down(i, size):
        while True:
            largest = i
            l, r = 2*i + 1, 2*i + 2
            if l < size and a[l] > a[largest]: largest = l
            if r < size and a[r] > a[largest]: largest = r
            if largest == i: break
            a[i], a[largest] = a[largest], a[i]
            i = largest
    for i in range(n // 2 - 1, -1, -1):   # build heap O(n)
        sift_down(i, n)
    for end in range(n - 1, 0, -1):       # extract max repeatedly
        a[0], a[end] = a[end], a[0]
        sift_down(0, end)
    return a
```
Guaranteed O(n log n), O(1) space, not stable.

## 9. Counting Sort (non-comparison, integers)

Count occurrences, then reconstruct. Linear when the value range `k` is small.
```python
def counting_sort(a):
    if not a: return a
    lo, hi = min(a), max(a)
    counts = [0] * (hi - lo + 1)
    for x in a:
        counts[x - lo] += 1
    out = []
    for i, c in enumerate(counts):
        out.extend([i + lo] * c)
    return out
```
O(n + k) time and space. Only for integer (or mappable) keys with limited range.

## 10. Radix Sort (non-comparison, digit by digit)

Stable-sort by each digit from least significant to most significant, using counting
sort as the subroutine.
```python
def radix_sort(a):
    if not a: return a
    max_val = max(a)
    exp = 1
    while max_val // exp > 0:
        a = counting_sort_by_digit(a, exp)
        exp *= 10
    return a

def counting_sort_by_digit(a, exp):
    n = len(a)
    output = [0] * n
    count = [0] * 10
    for x in a:
        count[(x // exp) % 10] += 1
    for i in range(1, 10):
        count[i] += count[i - 1]          # prefix sums → positions
    for i in range(n - 1, -1, -1):        # reverse keeps stability
        d = (a[i] // exp) % 10
        count[d] -= 1
        output[count[d]] = a[i]
    return output
```
O(d(n + k)) where d = digits, k = base (10). Non-negative integers by default.

---

## 11. Library Sorts (know these!)

- **Python** `sorted()` / `list.sort()` use **Timsort** — a hybrid of merge sort and
  insertion sort. Stable, O(n log n) worst, O(n) on nearly-sorted data.
- **JavaScript** `Array.prototype.sort()` — engines use Timsort (V8) or similar;
  stable since ES2019. **Default compares as strings** — always pass a comparator for numbers!
```python
arr.sort()                       # ascending
arr.sort(reverse=True)           # descending
arr.sort(key=lambda x: (x[1], -x[0]))   # by tuple key
```
```javascript
arr.sort((a, b) => a - b);       // numeric ascending — REQUIRED for numbers
arr.sort((a, b) => b - a);       // descending
// arr.sort();  // BUG for numbers: [1,10,2] sorts as [1,10,2] lexicographically!
```

---

## 12. Classic Problems (with solutions)

### Problem 1: Sort Colors (Dutch flag, one pass)
```python
def sort_colors(nums):
    lo = mid = 0
    hi = len(nums) - 1
    while mid <= hi:
        if nums[mid] == 0:
            nums[lo], nums[mid] = nums[mid], nums[lo]; lo += 1; mid += 1
        elif nums[mid] == 1:
            mid += 1
        else:
            nums[mid], nums[hi] = nums[hi], nums[mid]; hi -= 1
```
O(n) time, O(1) space.

### Problem 2: Merge Sorted Array (in place from the back)
```python
def merge(nums1, m, nums2, n):
    i, j, k = m - 1, n - 1, m + n - 1
    while j >= 0:
        if i >= 0 and nums1[i] > nums2[j]:
            nums1[k] = nums1[i]; i -= 1
        else:
            nums1[k] = nums2[j]; j -= 1
        k -= 1
```
O(m + n). Fill from the largest to avoid overwriting.

### Problem 3: Kth Largest (quickselect)
```python
import random
def find_kth_largest(nums, k):
    target = len(nums) - k          # index in sorted order
    lo, hi = 0, len(nums) - 1
    while True:
        p = partition(nums, lo, hi)
        if p == target: return nums[p]
        elif p < target: lo = p + 1
        else: hi = p - 1
```
Average O(n), worst O(n²).

### Problem 4: Merge Intervals (sort first)
```python
def merge_intervals(intervals):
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

### Problem 5: Largest Number (custom comparator)
```python
from functools import cmp_to_key
def largest_number(nums):
    strs = list(map(str, nums))
    strs.sort(key=cmp_to_key(lambda a, b: (a + b < b + a) - (a + b > b + a)))
    return str(int("".join(strs)))     # int() strips leading zeros
```
O(n log n) comparisons. Order by which concatenation is larger.

### Problem 6: Count Inversions (merge sort variant)
```python
def count_inversions(a):
    def sort_count(arr):
        if len(arr) <= 1: return arr, 0
        mid = len(arr) // 2
        left, cl = sort_count(arr[:mid])
        right, cr = sort_count(arr[mid:])
        merged, i, j, split = [], 0, 0, 0
        while i < len(left) and j < len(right):
            if left[i] <= right[j]:
                merged.append(left[i]); i += 1
            else:
                merged.append(right[j]); j += 1
                split += len(left) - i     # all remaining left > right[j]
        merged += left[i:]; merged += right[j:]
        return merged, cl + cr + split
    return sort_count(a)[1]
```
O(n log n).

### Problem 7: Sort Characters by Frequency
```python
from collections import Counter
def frequency_sort(s):
    return "".join(c * n for c, n in Counter(s).most_common())
```
O(n log n).

---

## 13. Common Pitfalls

- **JS default sort compares strings** — numbers need a comparator. This is a top interview gotcha.
- **Quicksort worst case** on sorted input with naive pivot — randomize.
- **Stability**: don't assume a sort is stable; know which ones are.
- **Counting/radix misuse**: only for bounded integer-like keys; range `k` can blow up space.
- **Merge sort space**: O(n) extra — mention it vs quicksort's in-place nature.

## 14. Interview Tips

- Default to the **library sort** unless asked to implement one.
- If asked "why n log n?", cite the **comparison-sort lower bound** (decision tree
  has n! leaves → height ≥ log(n!) = Θ(n log n)).
- Choose based on constraints: small/nearly-sorted → insertion; guaranteed bound →
  merge/heap; average speed & memory → quicksort; small integer range → counting/radix.
- Many problems are really "**sort then do X**" — sorting is a common first move.
