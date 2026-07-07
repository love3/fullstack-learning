# Two Pointers & Sliding Window

> Two of the most reusable array/string techniques. They turn many O(n²) brute-force
> solutions into elegant O(n) ones using just a couple of indices.

---

## 1. Two Pointers — Intuition & When to Use

Maintain **two indices** into a sequence and move them based on some condition,
avoiding a nested loop. Common configurations:

- **Opposite ends** (converging): `left` at start, `right` at end, move inward.
  Great for sorted arrays, palindromes, container problems.
- **Same direction** (fast/slow): both start at the left; one advances conditionally.
  Great for in-place filtering, dedup, cycle detection.
- **Two sequences**: one pointer per array (merging, intersection).

Use two pointers when:
- The array is **sorted** (or can be sorted) and you're looking for pairs/triples.
- You need in-place removal/partitioning.
- You compare elements from both ends.

```
Opposite ends:            Fast/slow (same direction):
[1, 3, 5, 7, 9]           [0, 1, 0, 3, 12]
 L→         ←R             s              (write index)
                              f→          (scan index)
```

---

## 2. Sliding Window — Intuition & When to Use

A **sliding window** is a contiguous range `[left, right]` that expands and contracts
over an array/string. You maintain some aggregate (sum, count, char frequencies) and
adjust the window to satisfy a constraint — visiting each element O(1) amortized times.

Two flavors:
- **Fixed-size window** of length `k` (e.g. max sum of k consecutive elements).
- **Variable-size window** (e.g. longest substring without repeating characters,
  smallest subarray with sum ≥ target).

Use a sliding window for problems about **contiguous** subarrays/substrings with a
constraint ("longest/shortest/count of substrings such that ...").

```
Variable window growing/shrinking:
"abcabcbb"
 [a]              window = "a"
 [ab]             "ab"
 [abc]            "abc"
  [bca]           shrink when 'a' repeats → move left
```

---

## 3. Complexity

| Technique              | Time  | Space           |
|------------------------|-------|-----------------|
| Two pointers           | O(n)  | O(1)            |
| Two pointers (needs sort first) | O(n log n) | O(1)–O(n) |
| Fixed sliding window   | O(n)  | O(1) or O(k)    |
| Variable sliding window| O(n)  | O(k) (freq map) |

Both techniques are typically **O(n)** because each pointer moves forward at most n times.

---

## 4. Two-Pointer Templates

### Opposite ends (sorted two-sum)
```python
def two_sum_sorted(a, target):
    lo, hi = 0, len(a) - 1
    while lo < hi:
        s = a[lo] + a[hi]
        if s == target:
            return [lo, hi]
        elif s < target:
            lo += 1              # need bigger sum
        else:
            hi -= 1              # need smaller sum
    return []
```

### Fast/slow (remove element in place)
```python
def remove_element(nums, val):
    write = 0
    for read in range(len(nums)):
        if nums[read] != val:
            nums[write] = nums[read]
            write += 1
    return write                 # new length
```

```javascript
// Sorted two-sum in JS
function twoSumSorted(a, target) {
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const s = a[lo] + a[hi];
    if (s === target) return [lo, hi];
    else if (s < target) lo++;
    else hi--;
  }
  return [];
}
```

---

## 5. Sliding Window Templates

### Fixed-size window
```python
def max_sum_subarray_k(nums, k):
    window = sum(nums[:k])
    best = window
    for i in range(k, len(nums)):
        window += nums[i] - nums[i - k]   # slide: add new, drop old
        best = max(best, window)
    return best
```

### Variable-size window (the universal template)
```python
def longest_valid_window(s):
    from collections import defaultdict
    count = defaultdict(int)
    left = best = 0
    for right, ch in enumerate(s):
        count[ch] += 1
        while not is_valid(count):        # shrink until valid
            count[s[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best
```

```javascript
// Longest substring without repeating chars
function lengthOfLongestSubstring(s) {
  const seen = new Map();
  let left = 0, best = 0;
  for (let right = 0; right < s.length; right++) {
    const c = s[right];
    if (seen.has(c) && seen.get(c) >= left) left = seen.get(c) + 1;
    seen.set(c, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

---

## 6. Classic Problems (with solutions)

### Problem 1: Valid Palindrome (two pointers)
```python
def is_palindrome(s):
    s = [c.lower() for c in s if c.isalnum()]
    lo, hi = 0, len(s) - 1
    while lo < hi:
        if s[lo] != s[hi]:
            return False
        lo += 1; hi -= 1
    return True
```
O(n).

### Problem 2: Two Sum II (sorted input)
See §4 `two_sum_sorted`. O(n).

### Problem 3: 3Sum
```python
def three_sum(nums):
    nums.sort()
    res = []
    for i in range(len(nums) - 2):
        if i > 0 and nums[i] == nums[i-1]:
            continue                     # skip duplicate anchor
        lo, hi = i + 1, len(nums) - 1
        while lo < hi:
            s = nums[i] + nums[lo] + nums[hi]
            if s == 0:
                res.append([nums[i], nums[lo], nums[hi]])
                lo += 1; hi -= 1
                while lo < hi and nums[lo] == nums[lo-1]: lo += 1
                while lo < hi and nums[hi] == nums[hi+1]: hi -= 1
            elif s < 0:
                lo += 1
            else:
                hi -= 1
    return res
```
O(n²) (sort + two-pointer per anchor).

### Problem 4: Container With Most Water
```python
def max_area(height):
    lo, hi, best = 0, len(height) - 1, 0
    while lo < hi:
        best = max(best, (hi - lo) * min(height[lo], height[hi]))
        if height[lo] < height[hi]:
            lo += 1
        else:
            hi -= 1
    return best
```
O(n).

### Problem 5: Trapping Rain Water (two pointers)
```python
def trap(height):
    lo, hi = 0, len(height) - 1
    left_max = right_max = water = 0
    while lo < hi:
        if height[lo] < height[hi]:
            left_max = max(left_max, height[lo])
            water += left_max - height[lo]
            lo += 1
        else:
            right_max = max(right_max, height[hi])
            water += right_max - height[hi]
            hi -= 1
    return water
```
O(n), O(1). Water above a bar = min(maxLeft, maxRight) − height.

### Problem 6: Longest Substring Without Repeating Characters
```python
def length_of_longest_substring(s):
    seen = {}
    left = best = 0
    for right, ch in enumerate(s):
        if ch in seen and seen[ch] >= left:
            left = seen[ch] + 1          # jump past the duplicate
        seen[ch] = right
        best = max(best, right - left + 1)
    return best
```
O(n).

### Problem 7: Minimum Window Substring
```python
from collections import Counter
def min_window(s, t):
    need = Counter(t)
    missing = len(t)
    left = start = end = 0
    for right, ch in enumerate(s, 1):    # right is 1-based end
        if need[ch] > 0:
            missing -= 1
        need[ch] -= 1
        if missing == 0:                 # window covers t
            while need[s[left]] < 0:     # shrink extra chars
                need[s[left]] += 1
                left += 1
            if end == 0 or right - left < end - start:
                start, end = left, right
    return s[start:end]
```
O(n). Classic hard sliding-window problem.

### Problem 8: Longest Repeating Character Replacement
```python
from collections import defaultdict
def character_replacement(s, k):
    count = defaultdict(int)
    left = best = max_freq = 0
    for right, ch in enumerate(s):
        count[ch] += 1
        max_freq = max(max_freq, count[ch])
        if (right - left + 1) - max_freq > k:   # too many replacements needed
            count[s[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best
```
O(n). Window valid if (len − most frequent char) ≤ k.

### Problem 9: Minimum Size Subarray Sum (≥ target)
```python
def min_subarray_len(target, nums):
    left = total = 0
    best = float('inf')
    for right, x in enumerate(nums):
        total += x
        while total >= target:
            best = min(best, right - left + 1)
            total -= nums[left]
            left += 1
    return best if best != float('inf') else 0
```
O(n).

### Problem 10: Permutation in String (fixed window + freq match)
```python
from collections import Counter
def check_inclusion(s1, s2):
    if len(s1) > len(s2): return False
    need = Counter(s1)
    window = Counter(s2[:len(s1)])
    if window == need: return True
    for i in range(len(s1), len(s2)):
        window[s2[i]] += 1
        window[s2[i - len(s1)]] -= 1
        if window[s2[i - len(s1)]] == 0:
            del window[s2[i - len(s1)]]
        if window == need:
            return True
    return False
```
O(n).

---

## 7. Common Pitfalls

- **Forgetting to sort** before an opposite-ends two-pointer scan (it requires order).
- **Duplicate handling** in 3Sum/4Sum — skip equal neighbors to avoid repeated triples.
- **Window shrink condition** — clearly define when the window is valid/invalid and
  shrink from the left accordingly.
- **Off-by-one on window length** — `right - left + 1` for inclusive `[left, right]`.
- **Not resetting/decrementing counts** when the left pointer moves.
- **Stale index checks** in "without repeating" — ensure the seen index is `>= left`.

## 8. Interview Tips

- **Sorted array + pair/triple sum** → opposite-ends two pointers.
- **In-place filter/dedup/partition** → fast/slow pointers with a write index.
- **"Longest/shortest/count of contiguous subarray/substring with condition X"** →
  sliding window. Ask: fixed or variable size?
- The variable-window template (expand right, shrink left while invalid, record best)
  covers a huge family of problems — memorize it.
- Always state O(n) time and the O(1)/O(k) space clearly.
