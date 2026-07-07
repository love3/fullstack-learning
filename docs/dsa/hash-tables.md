# Hash Tables (Hash Maps & Sets)

> The single most useful interview tool: trade O(n) space for O(1) average-time
> lookup, insert, and delete. Countless problems collapse from O(n²) to O(n) with a hash set/map.

---

## 1. Intuition & When to Use

A **hash table** maps **keys → values** using a **hash function** that converts a
key into an array index (bucket). Ideally each key lands in its own bucket, giving
**O(1) average** access.

```
key "cat"  --hash-->  3814  --% 8-->  bucket 6
key "dog"  --hash-->  9921  --% 8-->  bucket 1

buckets:  [0][1: dog][2][3][4][5][6: cat][7]
```

Use when you need:
- Fast membership tests ("have I seen this?") → **set**.
- Fast key→value lookups → **map/dict**.
- Counting/frequency → **dict / Counter**.
- De-duplication.
- Caching / memoization.

Don't use when you need **ordering** (use a tree/sorted structure) or when keys
aren't hashable (mutable objects like lists in Python).

---

## 2. Complexity

| Operation | Average | Worst case (all collisions) |
|-----------|---------|-----------------------------|
| Insert    | O(1)    | O(n)                        |
| Delete    | O(1)    | O(n)                        |
| Search/lookup | O(1) | O(n)                        |
| Space     | O(n)    | O(n)                        |

Worst case is rare with a good hash function and load-factor management. Some
languages (e.g. Java 8+) upgrade a bucket to a balanced tree, bounding it at O(log n).

---

## 3. How Hashing Works

1. **Hash function** turns a key into an integer, ideally uniformly distributed.
2. **Compression**: `index = hash(key) % num_buckets`.
3. **Collision resolution** (two keys → same bucket):
   - **Chaining:** each bucket holds a linked list / dynamic array of entries.
   - **Open addressing:** probe for the next empty slot (linear/quadratic probing,
     double hashing).
4. **Load factor** `α = n / num_buckets`. When it exceeds a threshold (~0.7), the
   table **resizes** (doubles buckets) and **rehashes** everything — O(n) but rare,
   so amortized O(1).

```
Chaining example (bucket 6 has a collision):
[6] → ("cat", 1) → ("act", 9) → None
```

### A tiny hash map with chaining (from scratch)
```python
class HashMap:
    def __init__(self, capacity=8):
        self.cap = capacity
        self.size = 0
        self.buckets = [[] for _ in range(capacity)]

    def _idx(self, key):
        return hash(key) % self.cap

    def put(self, key, value):
        bucket = self.buckets[self._idx(key)]
        for i, (k, _) in enumerate(bucket):
            if k == key:
                bucket[i] = (key, value)     # update
                return
        bucket.append((key, value))
        self.size += 1
        if self.size / self.cap > 0.7:
            self._resize()

    def get(self, key, default=None):
        for k, v in self.buckets[self._idx(key)]:
            if k == key:
                return v
        return default

    def remove(self, key):
        bucket = self.buckets[self._idx(key)]
        for i, (k, _) in enumerate(bucket):
            if k == key:
                bucket.pop(i)
                self.size -= 1
                return

    def _resize(self):
        old = [pair for b in self.buckets for pair in b]
        self.cap *= 2
        self.buckets = [[] for _ in range(self.cap)]
        self.size = 0
        for k, v in old:
            self.put(k, v)
```

---

## 4. Language Basics

```python
# dict (map)
d = {}
d['a'] = 1
d.get('b', 0)             # default if missing
'a' in d                  # membership O(1)
for k, v in d.items(): ...
del d['a']

from collections import defaultdict, Counter
freq = Counter("banana")           # {'a':3,'b':1,'n':2}
graph = defaultdict(list)          # missing key -> []
graph[1].append(2)

# set
s = {1, 2, 3}
s.add(4); s.discard(2)
2 in s                    # O(1)
a & b, a | b, a - b       # intersection, union, difference
```
```javascript
// Map & Set
const m = new Map();
m.set('a', 1);
m.get('a');               // 1
m.has('a');               // true
m.delete('a');
for (const [k, v] of m) { }

const s = new Set([1, 2, 3]);
s.add(4); s.delete(2);
s.has(3);                 // true

// Plain object also works for string keys:
const o = {}; o['a'] = 1; 'a' in o;
```

> **Python note:** dict keys must be **hashable** (immutable): strings, numbers,
> tuples — not lists or dicts. Use `frozenset` or `tuple` as composite keys.

---

## 5. Core Patterns

- **Frequency counting:** `Counter` for anagrams, majority element, top-K.
- **Seen-set membership:** dedup, cycle detection, two-sum complement.
- **Grouping:** `defaultdict(list)` keyed by a canonical form (sorted string, etc.).
- **Index mapping:** value → index for two-sum, LRU.
- **Prefix-sum + hashmap:** subarray sum equals K.

---

## 6. Classic Problems (with solutions)

### Problem 1: Two Sum
```python
def two_sum(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i
```
Time O(n), space O(n).

### Problem 2: Group Anagrams
```python
from collections import defaultdict
def group_anagrams(strs):
    groups = defaultdict(list)
    for s in strs:
        key = tuple(sorted(s))
        groups[key].append(s)
    return list(groups.values())
```
Time O(n·k log k).

### Problem 3: Contains Duplicate
```python
def contains_duplicate(nums):
    seen = set()
    for x in nums:
        if x in seen: return True
        seen.add(x)
    return False
```
Time O(n), space O(n).

### Problem 4: Subarray Sum Equals K (prefix sum + hashmap)
```python
def subarray_sum(nums, k):
    count = 0
    prefix = 0
    seen = {0: 1}                 # prefix sum -> frequency
    for x in nums:
        prefix += x
        count += seen.get(prefix - k, 0)
        seen[prefix] = seen.get(prefix, 0) + 1
    return count
```
Time O(n), space O(n). If `prefix - k` was seen before, a subarray summing to k ends here.

### Problem 5: Longest Consecutive Sequence (O(n))
```python
def longest_consecutive(nums):
    s = set(nums)
    best = 0
    for x in s:
        if x - 1 not in s:        # x is a sequence start
            length = 1
            while x + length in s:
                length += 1
            best = max(best, length)
    return best
```
Time O(n) — each element visited O(1) amortized; only starts extend.

### Problem 6: Top K Frequent Elements
```python
from collections import Counter
import heapq
def top_k_frequent(nums, k):
    freq = Counter(nums)
    return [x for x, _ in heapq.nlargest(k, freq.items(), key=lambda p: p[1])]
```
Time O(n log k). (Bucket sort gives O(n).)

### Problem 7: First Unique Character
```python
from collections import Counter
def first_uniq_char(s):
    freq = Counter(s)
    for i, c in enumerate(s):
        if freq[c] == 1:
            return i
    return -1
```
Time O(n).

### Problem 8: Valid Sudoku
```python
def is_valid_sudoku(board):
    seen = set()
    for r in range(9):
        for c in range(9):
            v = board[r][c]
            if v == '.':
                continue
            keys = [f"row{r}-{v}", f"col{c}-{v}", f"box{r//3}{c//3}-{v}"]
            for key in keys:
                if key in seen:
                    return False
                seen.add(key)
    return True
```
Time O(1) (fixed 81 cells), space O(1).

### Problem 9: Ransom Note
```python
from collections import Counter
def can_construct(ransom, magazine):
    return not (Counter(ransom) - Counter(magazine))
```
Time O(n + m).

### Problem 10: 4Sum II (count tuples summing to 0)
```python
from collections import Counter
def four_sum_count(a, b, c, d):
    ab = Counter(x + y for x in a for y in b)   # O(n^2)
    return sum(ab[-(x + y)] for x in c for y in d)
```
Time O(n²), space O(n²). Split-and-hash halves the exponent vs brute force O(n⁴).

---

## 7. Common Pitfalls

- **Unhashable keys** in Python (list/dict) — convert to tuple/frozenset.
- **Mutating a key after insertion** breaks the table (never mutate objects used as keys).
- **Assuming iteration order**: Python 3.7+ dicts preserve *insertion* order, but
  don't rely on ordering semantics for logic; sets are unordered.
- **Worst-case O(n)**: adversarial inputs can cause collisions (relevant for
  security — hash flooding). Rarely tested but good to mention.
- **Float keys**: precision issues make them fragile as keys.

## 8. Interview Tips

- Whenever you write a nested loop searching for pairs/complements, ask: *"Can a
  hash map remove the inner loop?"* Usually yes → O(n).
- Say "**O(1) average**" for hash operations and mention amortized resizing if asked.
- `Counter`, `defaultdict`, and set operations make Python solutions extremely concise.
- For "subarray/substring with property X", think **prefix + hashmap** or sliding window.
- When ordering matters, a hash table alone is insufficient — combine with a heap,
  linked list (LRU), or use a tree-based map.
