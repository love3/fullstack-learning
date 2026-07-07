# Heaps & Priority Queues

> When you repeatedly need the smallest or largest element, a heap gives you O(log n)
> insert and O(log n) extract-min/max. The backbone of "top-K", scheduling, and Dijkstra.

---

## 1. Intuition & When to Use

A **binary heap** is a **complete binary tree** stored compactly in an array, that
maintains the **heap property**:
- **Min-heap:** every parent ≤ its children → root is the minimum.
- **Max-heap:** every parent ≥ its children → root is the maximum.

```
Min-heap:            array index mapping
        1            parent(i) = (i-1)//2
      /   \          left(i)   = 2i + 1
     3     2         right(i)  = 2i + 2
    / \   /
   7   4 5

array: [1, 3, 2, 7, 4, 5]
        0  1  2  3  4  5
```

A **priority queue** is the abstract concept "give me the highest-priority element
next"; a binary heap is its usual implementation.

Use a heap when you need:
- Repeated min/max extraction (top-K, streaming median, merge K lists).
- Scheduling by priority.
- Greedy algorithms picking the current best (Dijkstra, Prim, Huffman).

Don't use a heap for searching arbitrary elements (O(n)) or for sorted iteration
without extraction.

---

## 2. Complexity

| Operation        | Time      | Notes                          |
|------------------|-----------|--------------------------------|
| Peek min/max     | O(1)      | root = array[0]                |
| Insert (push)    | O(log n)  | bubble up                      |
| Extract min/max  | O(log n)  | swap root with last, sift down |
| Build heap (heapify) | O(n)  | not O(n log n)!                |
| Search arbitrary | O(n)      |                                |
| Decrease-key     | O(log n)  | with index tracking            |

Space O(n).

> **Build-heap is O(n)**, not O(n log n): most nodes are near the bottom and sift
> down only a little. The sum ∑ (nodes at height h)·h converges to O(n).

---

## 3. Python's `heapq` (min-heap)

```python
import heapq

h = []
heapq.heappush(h, 3)
heapq.heappush(h, 1)
heapq.heappush(h, 2)
heapq.heappop(h)        # 1 (smallest)
h[0]                    # peek smallest, O(1)

nums = [5, 1, 4, 2, 3]
heapq.heapify(nums)     # in place, O(n)

# Max-heap: negate values
maxh = []
heapq.heappush(maxh, -x)      # push
-heapq.heappop(maxh)          # pop max

# Handy helpers
heapq.nlargest(k, nums)       # top-k largest
heapq.nsmallest(k, nums)
heapq.heappushpop(h, x)       # push then pop, efficient
heapq.heapreplace(h, x)       # pop then push
```

Tuples order by first element (then second, ...): push `(priority, task)`.
For custom objects, wrap in a tuple or define `__lt__`.

### JavaScript (no built-in heap — implement one)
```javascript
class MinHeap {
  constructor() { this.h = []; }
  size() { return this.h.length; }
  peek() { return this.h[0]; }
  push(v) {
    this.h.push(v);
    let i = this.h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.h[p] <= this.h[i]) break;
      [this.h[p], this.h[i]] = [this.h[i], this.h[p]];
      i = p;
    }
  }
  pop() {
    const top = this.h[0], last = this.h.pop();
    if (this.h.length) {
      this.h[0] = last;
      let i = 0, n = this.h.length;
      while (true) {
        let l = 2*i+1, r = 2*i+2, smallest = i;
        if (l < n && this.h[l] < this.h[smallest]) smallest = l;
        if (r < n && this.h[r] < this.h[smallest]) smallest = r;
        if (smallest === i) break;
        [this.h[i], this.h[smallest]] = [this.h[smallest], this.h[i]];
        i = smallest;
      }
    }
    return top;
  }
}
```

---

## 4. Binary Heap from Scratch (Python)

```python
class MinHeap:
    def __init__(self):
        self.data = []

    def push(self, val):
        self.data.append(val)
        self._sift_up(len(self.data) - 1)

    def pop(self):
        if not self.data:
            raise IndexError("pop from empty heap")
        self._swap(0, len(self.data) - 1)
        val = self.data.pop()            # remove last (old root)
        if self.data:
            self._sift_down(0)
        return val

    def peek(self):
        return self.data[0]

    def _sift_up(self, i):
        while i > 0:
            parent = (i - 1) // 2
            if self.data[parent] <= self.data[i]:
                break
            self._swap(i, parent)
            i = parent

    def _sift_down(self, i):
        n = len(self.data)
        while True:
            smallest = i
            l, r = 2*i + 1, 2*i + 2
            if l < n and self.data[l] < self.data[smallest]: smallest = l
            if r < n and self.data[r] < self.data[smallest]: smallest = r
            if smallest == i:
                break
            self._swap(i, smallest)
            i = smallest

    def _swap(self, a, b):
        self.data[a], self.data[b] = self.data[b], self.data[a]
```

### Sift-up walkthrough (push 0 into `[1,3,2,7,4,5]`)
```
append 0 at index 6:  [1,3,2,7,4,5,0]
parent(6)=2 (val 2) > 0 → swap: [1,3,0,7,4,5,2]
parent(2)=0 (val 1) > 0 → swap: [0,3,1,7,4,5,2]
index 0 → stop. New min = 0.
```

---

## 5. Classic Problems (with solutions)

### Problem 1: Kth Largest Element in an Array
```python
import heapq
def find_kth_largest(nums, k):
    heap = []                     # min-heap of size k
    for x in nums:
        heapq.heappush(heap, x)
        if len(heap) > k:
            heapq.heappop(heap)   # drop smallest
    return heap[0]
```
Time O(n log k), space O(k). The heap holds the k largest; its root is the k-th largest.

### Problem 2: Top K Frequent Elements
```python
import heapq
from collections import Counter
def top_k_frequent(nums, k):
    freq = Counter(nums)
    return [v for v, _ in heapq.nlargest(k, freq.items(), key=lambda p: p[1])]
```
Time O(n log k).

### Problem 3: Merge K Sorted Lists
```python
import heapq
def merge_k_lists(lists):
    heap = []
    for i, node in enumerate(lists):
        if node:
            heapq.heappush(heap, (node.val, i, node))
    dummy = tail = ListNode()
    while heap:
        val, i, node = heapq.heappop(heap)
        tail.next = node; tail = node
        if node.next:
            heapq.heappush(heap, (node.next.val, i, node.next))
    return dummy.next
```
Time O(N log k) where N = total nodes, k = lists. The `i` tie-breaker avoids
comparing nodes.

### Problem 4: Find Median from Data Stream (two heaps)
```python
import heapq
class MedianFinder:
    def __init__(self):
        self.lo = []   # max-heap (negated), lower half
        self.hi = []   # min-heap, upper half
    def addNum(self, num):
        heapq.heappush(self.lo, -num)
        heapq.heappush(self.hi, -heapq.heappop(self.lo))   # balance values
        if len(self.hi) > len(self.lo):                    # balance sizes
            heapq.heappush(self.lo, -heapq.heappop(self.hi))
    def findMedian(self):
        if len(self.lo) > len(self.hi):
            return -self.lo[0]
        return (-self.lo[0] + self.hi[0]) / 2
```
add O(log n), findMedian O(1).

### Problem 5: K Closest Points to Origin
```python
import heapq
def k_closest(points, k):
    return heapq.nsmallest(k, points, key=lambda p: p[0]**2 + p[1]**2)
```
Time O(n log k) with a size-k max-heap (nsmallest does this internally).

### Problem 6: Task Scheduler (greedy + heap/counting)
```python
from collections import Counter
import heapq
def least_interval(tasks, n):
    counts = Counter(tasks)
    max_count = max(counts.values())
    n_max = sum(1 for c in counts.values() if c == max_count)
    return max(len(tasks), (max_count - 1) * (n + 1) + n_max)
```
Time O(n). (A heap-based simulation is also common.)

### Problem 7: Last Stone Weight (max-heap)
```python
import heapq
def last_stone_weight(stones):
    heap = [-s for s in stones]
    heapq.heapify(heap)
    while len(heap) > 1:
        a = -heapq.heappop(heap)
        b = -heapq.heappop(heap)
        if a != b:
            heapq.heappush(heap, -(a - b))
    return -heap[0] if heap else 0
```
Time O(n log n).

### Problem 8: Connect Ropes with Minimum Cost
```python
import heapq
def min_cost_connect(ropes):
    heapq.heapify(ropes)
    cost = 0
    while len(ropes) > 1:
        a = heapq.heappop(ropes)
        b = heapq.heappop(ropes)
        cost += a + b
        heapq.heappush(ropes, a + b)
    return cost
```
Time O(n log n). (Huffman-style greedy.)

### Problem 9: Sort a K-Sorted (nearly sorted) Array
Each element is at most k positions from its sorted spot.
```python
import heapq
def sort_k_sorted(arr, k):
    heap = arr[:k+1]
    heapq.heapify(heap)
    res = []
    for i in range(k+1, len(arr)):
        res.append(heapq.heappop(heap))
        heapq.heappush(heap, arr[i])
    while heap:
        res.append(heapq.heappop(heap))
    return res
```
Time O(n log k).

### Problem 10: Reorganize String (no two adjacent same chars)
```python
import heapq
from collections import Counter
def reorganize_string(s):
    heap = [(-c, ch) for ch, c in Counter(s).items()]
    heapq.heapify(heap)
    res, prev = [], None
    while heap:
        cnt, ch = heapq.heappop(heap)
        res.append(ch)
        if prev and prev[0] < 0:
            heapq.heappush(heap, prev)
        prev = (cnt + 1, ch)      # used one occurrence
    result = "".join(res)
    return result if len(result) == len(s) else ""
```
Time O(n log k).

---

## 6. Common Pitfalls

- Python's `heapq` is **min-only** — negate for a max-heap (remember to negate back).
- Comparing tuples: if priorities tie and the payload isn't comparable, add a unique
  tie-breaker (e.g. an incrementing counter or index).
- Forgetting that **arbitrary search/removal is O(n)** — for decrease-key you need an
  index map + lazy deletion.
- Using `sorted()` when you only need the top-K — a size-K heap is O(n log k) < O(n log n).
- Assuming a heap gives sorted order without popping — it doesn't; only the root is ordered.

## 7. Interview Tips

- Trigger words: "**top K**", "**K-th largest/smallest**", "**median of a stream**",
  "**merge K**", "**closest**", "**most frequent**" → heap.
- "**Fixed-size K heap**" pattern: keep a min-heap of size K for the K largest
  (and vice-versa). O(n log k).
- **Two-heap** pattern balances a lower max-heap and upper min-heap for medians.
- Mention `heapify` is O(n) if asked to build from an array.
