# Linked Lists

> Pointers, pointers, pointers. Master reversal, the fast/slow (tortoise & hare)
> technique, and dummy-head nodes and you'll handle most linked-list interviews.

---

## 1. Intuition & When to Use

A **linked list** stores each element in a **node** that holds a value and a
reference (pointer) to the next node. Nodes are scattered in memory, connected by
pointers rather than being contiguous like an array.

```
Singly linked list:
head → [1|•] → [2|•] → [3|•] → None
```

Trade-offs vs arrays:
- ✅ **O(1) insert/delete** at a known position (just rewire pointers) — no shifting.
- ✅ Grows/shrinks dynamically without resizing/copying.
- ❌ **No random access** — reaching index `i` is O(n).
- ❌ Extra memory per node (pointer overhead); poor cache locality.

Use when you need frequent insertions/deletions at the front/known nodes, or to
implement stacks, queues, adjacency lists, LRU caches, etc.

**Variants:** singly linked, doubly linked (prev + next), circular (last → head).

---

## 2. Complexity

| Operation                        | Singly | Doubly |
|----------------------------------|--------|--------|
| Access / search by value         | O(n)   | O(n)   |
| Insert/delete at head            | O(1)   | O(1)   |
| Insert/delete at tail            | O(n)*  | O(1)** |
| Insert/delete given node ref     | O(1)   | O(1)   |
| Insert/delete before a node      | O(n)   | O(1)   |

`*` O(1) if you keep a tail pointer. `**` requires prev pointer or tail pointer. Space O(n).

---

## 3. Node Definitions

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next
```
```javascript
class ListNode {
  constructor(val = 0, next = null) {
    this.val = val;
    this.next = next;
  }
}
```

### Build & print helpers
```python
def build(vals):
    dummy = ListNode()
    cur = dummy
    for v in vals:
        cur.next = ListNode(v)
        cur = cur.next
    return dummy.next

def to_list(head):
    out = []
    while head:
        out.append(head.val)
        head = head.next
    return out
```

> **The dummy (sentinel) node trick:** create a placeholder node before `head` so
> you never special-case the head. Return `dummy.next` at the end. This eliminates
> a huge class of bugs.

---

## 4. Core Patterns

### 4.1 Reverse a linked list (iterative)
```python
def reverse(head):
    prev = None
    cur = head
    while cur:
        nxt = cur.next      # save next
        cur.next = prev     # flip pointer
        prev = cur          # advance prev
        cur = nxt           # advance cur
    return prev             # new head
```
```javascript
function reverse(head) {
  let prev = null, cur = head;
  while (cur) {
    const nxt = cur.next;
    cur.next = prev;
    prev = cur;
    cur = nxt;
  }
  return prev;
}
```
Walkthrough for `1→2→3`:
```
prev=∅ cur=1        1→2→3
step: 1.next=∅      prev=1 cur=2      (1)  2→3
step: 2.next=1      prev=2 cur=3      2→1  3
step: 3.next=2      prev=3 cur=∅      3→2→1
return 3            → 3→2→1 ✓
```
Time O(n), space O(1).

### 4.2 Reverse (recursive)
```python
def reverse_rec(head):
    if not head or not head.next:
        return head
    new_head = reverse_rec(head.next)
    head.next.next = head
    head.next = None
    return new_head
```
Time O(n), space O(n) call stack.

### 4.3 Fast & slow pointers (find middle)
```python
def middle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next          # +1
        fast = fast.next.next     # +2
    return slow                   # middle (second of two if even)
```

### 4.4 Cycle detection (Floyd's tortoise & hare)
```python
def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False
```
If there's a cycle, the fast pointer eventually laps the slow one. Time O(n),
space O(1).

**Finding the cycle start:** after they meet, reset one pointer to head and advance
both by 1; they meet at the cycle's entry.
```python
def detect_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:
            p = head
            while p is not slow:
                p, slow = p.next, slow.next
            return p
    return None
```

---

## 5. Classic Problems (with solutions)

### Problem 1: Merge Two Sorted Lists
```python
def merge_two(l1, l2):
    dummy = tail = ListNode()
    while l1 and l2:
        if l1.val <= l2.val:
            tail.next, l1 = l1, l1.next
        else:
            tail.next, l2 = l2, l2.next
        tail = tail.next
    tail.next = l1 or l2       # attach the remainder
    return dummy.next
```
Time O(n + m), space O(1).

### Problem 2: Remove Nth Node From End
```python
def remove_nth_from_end(head, n):
    dummy = ListNode(0, head)
    fast = slow = dummy
    for _ in range(n):
        fast = fast.next        # advance fast by n
    while fast.next:
        fast, slow = fast.next, slow.next
    slow.next = slow.next.next  # skip target
    return dummy.next
```
One pass, gap of `n` between pointers. Time O(n), space O(1).

### Problem 3: Detect & Remove Cycle
See §4.4 `detect_cycle`.

### Problem 4: Reorder List (L0→Ln→L1→Ln-1→…)
```python
def reorder_list(head):
    if not head or not head.next: return
    # 1. find middle
    slow = fast = head
    while fast.next and fast.next.next:
        slow, fast = slow.next, fast.next.next
    # 2. reverse second half
    second = slow.next
    slow.next = None
    prev = None
    while second:
        second.next, prev, second = prev, second, second.next
    # 3. merge two halves
    first, second = head, prev
    while second:
        first.next, first = second, first.next
        second.next, second = first, second.next
```
Time O(n), space O(1).

### Problem 5: Palindrome Linked List (O(1) space)
```python
def is_palindrome(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
    # reverse second half
    prev = None
    while slow:
        slow.next, prev, slow = prev, slow, slow.next
    # compare
    left, right = head, prev
    while right:
        if left.val != right.val:
            return False
        left, right = left.next, right.next
    return True
```
Time O(n), space O(1).

### Problem 6: Add Two Numbers (digits reversed)
```python
def add_two_numbers(l1, l2):
    dummy = cur = ListNode()
    carry = 0
    while l1 or l2 or carry:
        s = carry
        if l1: s += l1.val; l1 = l1.next
        if l2: s += l2.val; l2 = l2.next
        carry, digit = divmod(s, 10)
        cur.next = ListNode(digit)
        cur = cur.next
    return dummy.next
```
Time O(max(n, m)), space O(max(n, m)).

### Problem 7: Intersection of Two Lists
```python
def get_intersection(a, b):
    pa, pb = a, b
    while pa is not pb:
        pa = pa.next if pa else b   # switch to other list at end
        pb = pb.next if pb else a
    return pa                        # meeting node or None
```
Both pointers travel `lenA + lenB` and align. Time O(n + m), space O(1).

### Problem 8: Remove Duplicates from Sorted List
```python
def delete_duplicates(head):
    cur = head
    while cur and cur.next:
        if cur.val == cur.next.val:
            cur.next = cur.next.next
        else:
            cur = cur.next
    return head
```
Time O(n).

### Problem 9: Swap Nodes in Pairs
```python
def swap_pairs(head):
    dummy = prev = ListNode(0, head)
    while prev.next and prev.next.next:
        a, b = prev.next, prev.next.next
        a.next, b.next, prev.next = b.next, a, b
        prev = a
    return dummy.next
```
Time O(n), space O(1).

### Problem 10: LRU Cache (doubly linked list + hash map)
```python
class Node:
    def __init__(self, k=0, v=0):
        self.k, self.v = k, v
        self.prev = self.next = None

class LRUCache:
    def __init__(self, capacity):
        self.cap = capacity
        self.map = {}                     # key -> node
        self.head, self.tail = Node(), Node()   # sentinels
        self.head.next, self.tail.prev = self.tail, self.head

    def _remove(self, node):
        node.prev.next, node.next.prev = node.next, node.prev

    def _add_front(self, node):
        node.next, node.prev = self.head.next, self.head
        self.head.next.prev = node
        self.head.next = node

    def get(self, key):
        if key not in self.map: return -1
        node = self.map[key]
        self._remove(node); self._add_front(node)  # mark recently used
        return node.v

    def put(self, key, value):
        if key in self.map:
            self._remove(self.map[key])
        node = Node(key, value)
        self.map[key] = node
        self._add_front(node)
        if len(self.map) > self.cap:
            lru = self.tail.prev
            self._remove(lru)
            del self.map[lru.k]
```
All operations O(1). This is a *very* common interview question.

---

## 6. Common Pitfalls

- **Losing the rest of the list** by reassigning `.next` before saving it.
- **Null-pointer dereference** — always check `node` and `node.next` before `.next.next`.
- **Not using a dummy node**, forcing awkward head special cases.
- **Infinite loops** from accidentally creating a cycle (forgetting to null-terminate).
- **Off-by-one** with fast/slow pointer stopping conditions (`while fast and fast.next`
  vs `while fast.next and fast.next.next`) — decide first vs second middle deliberately.

## 7. Interview Tips

- Draw the pointers on paper/whiteboard before coding — it prevents rewiring bugs.
- Reach for the **dummy node** whenever the head might change.
- Remember the **three pointer tricks**: reverse (prev/cur/next), fast & slow
  (middle/cycle/nth-from-end), and two-list traversal (intersection).
- Recursion is elegant but costs O(n) stack — mention the trade-off vs iterative O(1).
