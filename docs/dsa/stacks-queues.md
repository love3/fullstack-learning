# Stacks & Queues

> Two of the simplest yet most powerful structures. Stacks power recursion,
> parsing, and monotonic patterns; queues power BFS and scheduling.

---

## 1. Intuition & When to Use

### Stack — LIFO (Last In, First Out)
Like a stack of plates: you add and remove from the **top**. The most recently
added item is the first removed.
```
push(3)        top → | 3 |
push(5)              | 5 |
               (top) | 3 |  ... wait, top is 5:
        top → | 5 |
              | 3 |
pop() → 5     top → | 3 |
```
Use for: function call stacks, undo/redo, expression parsing, DFS, matching
brackets, monotonic-stack problems ("next greater element").

### Queue — FIFO (First In, First Out)
Like a line at a store: add at the **back**, remove from the **front**.
```
enqueue(1), enqueue(2), enqueue(3)
front → [1, 2, 3] ← back
dequeue() → 1
front → [2, 3] ← back
```
Use for: BFS, task scheduling, buffering, level-order traversal, producer/consumer.

### Deque — double-ended queue
Add/remove from **both** ends in O(1). Used for sliding-window maximum, and can act
as both stack and queue.

---

## 2. Complexity

| Operation | Stack | Queue | Deque |
|-----------|-------|-------|-------|
| Push/enqueue | O(1) | O(1) | O(1) both ends |
| Pop/dequeue  | O(1) | O(1) | O(1) both ends |
| Peek/front   | O(1) | O(1) | O(1) |
| Search       | O(n) | O(n) | O(n) |

Space O(n).

---

## 3. Implementations

### Stack — just use a list/array
```python
stack = []
stack.append(1)      # push, O(1) amortized
stack.append(2)
top = stack[-1]      # peek
val = stack.pop()    # pop, O(1)
empty = not stack
```
```javascript
const stack = [];
stack.push(1);
const top = stack[stack.length - 1];
const val = stack.pop();
```

### Queue — use collections.deque (NOT list.pop(0), which is O(n))
```python
from collections import deque
q = deque()
q.append(1)          # enqueue at back, O(1)
q.append(2)
front = q[0]         # peek
val = q.popleft()    # dequeue from front, O(1)
```
```javascript
// JS has no O(1) built-in queue; deque via two pointers or a linked list.
// Simple approach for interviews (note shift() is O(n)):
const q = [];
q.push(1);           // enqueue
const val = q.shift(); // dequeue (O(n) — acceptable for small inputs)
```

### Stack from scratch (linked list)
```python
class Stack:
    def __init__(self):
        self._data = []
    def push(self, x): self._data.append(x)
    def pop(self):     return self._data.pop()
    def peek(self):    return self._data[-1]
    def is_empty(self): return len(self._data) == 0
```

### Queue using two stacks
```python
class MyQueue:
    def __init__(self):
        self.inb, self.outb = [], []
    def push(self, x):
        self.inb.append(x)
    def pop(self):
        self._shift()
        return self.outb.pop()
    def peek(self):
        self._shift()
        return self.outb[-1]
    def _shift(self):
        if not self.outb:
            while self.inb:
                self.outb.append(self.inb.pop())
    def empty(self):
        return not self.inb and not self.outb
```
Each element is moved at most twice → **amortized O(1)** per operation.

---

## 4. The Monotonic Stack Pattern

A stack that keeps elements in sorted (increasing or decreasing) order by popping
violators. Solves "next greater/smaller element" problems in O(n).

```python
def next_greater(nums):
    res = [-1] * len(nums)
    stack = []                  # holds indices, values decreasing
    for i, x in enumerate(nums):
        while stack and nums[stack[-1]] < x:
            res[stack.pop()] = x   # x is the next greater for popped index
        stack.append(i)
    return res
```
Walkthrough `nums=[2,1,2,4,3]`:
```
i=0 x=2  stack=[0]
i=1 x=1  stack=[0,1]
i=2 x=2  pop 1 (res[1]=2), pop? nums[0]=2 not <2 → stack=[0,2]
i=3 x=4  pop 2 (res[2]=4), pop 0 (res[0]=4) → stack=[3]
i=4 x=3  stack=[3,4]
res = [4,2,4,-1,-1]
```

---

## 5. Classic Problems (with solutions)

### Problem 1: Valid Parentheses
```python
def is_valid(s):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for c in s:
        if c in pairs:
            if not stack or stack.pop() != pairs[c]:
                return False
        else:
            stack.append(c)
    return not stack
```
Time O(n), space O(n).

### Problem 2: Min Stack (getMin in O(1))
```python
class MinStack:
    def __init__(self):
        self.stack = []          # (val, min_so_far)
    def push(self, x):
        m = min(x, self.stack[-1][1]) if self.stack else x
        self.stack.append((x, m))
    def pop(self):   self.stack.pop()
    def top(self):   return self.stack[-1][0]
    def getMin(self): return self.stack[-1][1]
```
All O(1).

### Problem 3: Daily Temperatures (monotonic stack)
```python
def daily_temperatures(temps):
    res = [0] * len(temps)
    stack = []                    # indices, decreasing temps
    for i, t in enumerate(temps):
        while stack and temps[stack[-1]] < t:
            j = stack.pop()
            res[j] = i - j        # days until warmer
        stack.append(i)
    return res
```
Time O(n), space O(n).

### Problem 4: Evaluate Reverse Polish Notation
```python
def eval_rpn(tokens):
    stack = []
    ops = {'+', '-', '*', '/'}
    for t in tokens:
        if t in ops:
            b, a = stack.pop(), stack.pop()
            if t == '+': stack.append(a + b)
            elif t == '-': stack.append(a - b)
            elif t == '*': stack.append(a * b)
            else: stack.append(int(a / b))   # truncate toward zero
        else:
            stack.append(int(t))
    return stack[0]
```
Time O(n).

### Problem 5: Largest Rectangle in Histogram
```python
def largest_rectangle(heights):
    stack = []                    # increasing indices
    best = 0
    heights.append(0)             # sentinel to flush stack
    for i, h in enumerate(heights):
        while stack and heights[stack[-1]] > h:
            height = heights[stack.pop()]
            width = i if not stack else i - stack[-1] - 1
            best = max(best, height * width)
        stack.append(i)
    heights.pop()
    return best
```
Time O(n), space O(n).

### Problem 6: Sliding Window Maximum (deque)
```python
from collections import deque
def max_sliding_window(nums, k):
    dq = deque()                  # indices, decreasing values
    res = []
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] < x:
            dq.pop()              # remove smaller from back
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()          # drop out-of-window front
        if i >= k - 1:
            res.append(nums[dq[0]])
    return res
```
Time O(n), space O(k).

### Problem 7: Implement Stack using Queues
```python
from collections import deque
class MyStack:
    def __init__(self):
        self.q = deque()
    def push(self, x):
        self.q.append(x)
        for _ in range(len(self.q) - 1):   # rotate so newest is front
            self.q.append(self.q.popleft())
    def pop(self):  return self.q.popleft()
    def top(self):  return self.q[0]
    def empty(self): return not self.q
```
Push O(n), pop/top O(1).

### Problem 8: Decode String (`3[a2[c]]` → `accaccacc`)
```python
def decode_string(s):
    num_stack, str_stack = [], []
    cur, num = "", 0
    for c in s:
        if c.isdigit():
            num = num * 10 + int(c)
        elif c == '[':
            num_stack.append(num); str_stack.append(cur)
            num, cur = 0, ""
        elif c == ']':
            cur = str_stack.pop() + cur * num_stack.pop()
        else:
            cur += c
    return cur
```
Time O(n·max_repeat).

### Problem 9: Asteroid Collision
```python
def asteroid_collision(asteroids):
    stack = []
    for a in asteroids:
        alive = True
        while alive and a < 0 and stack and stack[-1] > 0:
            if stack[-1] < -a:
                stack.pop(); continue          # top explodes, keep checking
            elif stack[-1] == -a:
                stack.pop()                     # both explode
            alive = False
        if alive:
            stack.append(a)
    return stack
```
Time O(n).

### Problem 10: Basic Calculator (`+`, `-`, parentheses)
```python
def calculate(s):
    stack, num, sign, res = [], 0, 1, 0
    for c in s:
        if c.isdigit():
            num = num * 10 + int(c)
        elif c in '+-':
            res += sign * num
            num = 0
            sign = 1 if c == '+' else -1
        elif c == '(':
            stack.append(res); stack.append(sign)
            res, sign = 0, 1
        elif c == ')':
            res += sign * num
            num = 0
            res = res * stack.pop() + stack.pop()   # sign then prev res
    return res + sign * num
```
Time O(n).

---

## 6. Common Pitfalls

- Using `list.pop(0)` in Python for a queue — it's **O(n)**. Use `deque`.
- In JS, `array.shift()` is **O(n)** — fine for small inputs, but mention it.
- Popping from an empty stack — check `if stack` first.
- Storing **values vs indices** in a monotonic stack — indices give you positions/widths.
- Forgetting a **sentinel** to flush the stack at the end (histogram problem).

## 7. Interview Tips

- Recognize LIFO/FIFO nature in the problem statement — "most recent", "matching",
  "nesting" → stack; "order preserved", "level by level" → queue.
- **Monotonic stack** is the go-to for next-greater/smaller and histogram-style problems.
- **Deque** is the tool for sliding-window min/max in O(n).
- Recursion is implicitly a stack — you can convert recursion to an explicit stack
  to avoid stack-overflow on deep inputs.
