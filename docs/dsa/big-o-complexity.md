# Big-O & Complexity Analysis

> Master this first. Every other topic references complexity. Being able to
> analyze and *communicate* the cost of your solution is half of the interview.

---

## 1. Intuition: Why We Measure Complexity

We want to describe how an algorithm's **running time** and **memory usage** grow
as the **input size `n`** grows — *independent of hardware, language, or constant
factors*. A laptop today is faster than one from 2010, but an O(n²) algorithm is
still fundamentally worse than an O(n log n) one for large `n`.

Key idea: we care about the **rate of growth**, not exact operation counts.
`3n + 5` and `1000n + 2` are both **O(n)** — they grow linearly.

```
Operations
   ^
   |                                        O(2^n)
   |                                   .
   |                              .        O(n^2)
   |                          .      ___/
   |                      .    ___/       O(n log n)
   |                  . __/         ______  O(n)
   |             _.-/'      _______/
   |        _.--'   _______/           _____________ O(log n)
   |____.--'_______/___________________________________ O(1)
   +------------------------------------------------------> n
```

---

## 2. Asymptotic Notation

| Notation | Name          | Meaning                                    | Bound   |
|----------|---------------|--------------------------------------------|---------|
| O(f)     | Big-O         | Upper bound (worst case, "at most")        | ≤       |
| Ω(f)     | Big-Omega     | Lower bound (best case, "at least")        | ≥       |
| Θ(f)     | Big-Theta     | Tight bound (both upper and lower)         | =       |
| o(f)     | little-o      | Strict upper bound (grows strictly slower) | <       |
| ω(f)     | little-omega  | Strict lower bound                         | >       |

**Formal definition of Big-O:** `f(n) = O(g(n))` if there exist positive constants
`c` and `n₀` such that `0 ≤ f(n) ≤ c·g(n)` for all `n ≥ n₀`.

In interviews we almost always say "Big-O" but usually *mean* Θ (tight bound). Be
aware of the distinction: bubble sort is O(n²) worst case but Ω(n) best case
(already-sorted input with early exit).

### Rules of Thumb
1. **Drop constants:** O(2n) → O(n), O(½n²) → O(n²).
2. **Drop lower-order terms:** O(n² + n) → O(n²), O(n + log n) → O(n).
3. **Different inputs get different variables:** two separate arrays of sizes `a`
   and `b` → O(a + b), not O(n). Don't collapse independent inputs.
4. **Multiplication for nested work; addition for sequential work.**

---

## 3. Common Complexity Classes (best to worst)

| Class       | Name         | Example                                     |
|-------------|--------------|---------------------------------------------|
| O(1)        | Constant     | Array index access, hash lookup             |
| O(log n)    | Logarithmic  | Binary search, balanced BST operations      |
| O(n)        | Linear       | Single loop over array                      |
| O(n log n)  | Linearithmic | Merge sort, heap sort, efficient sorting    |
| O(n²)       | Quadratic    | Nested loops, bubble sort                   |
| O(n³)       | Cubic        | Naive matrix multiply, triple nested loops  |
| O(2ⁿ)       | Exponential  | Recursive Fibonacci, subset generation      |
| O(n!)       | Factorial    | Permutations, brute-force TSP               |

**Scale intuition** (roughly how large `n` can be for ~1 second at ~10⁸ ops/s):

| Complexity | Max feasible n |
|------------|----------------|
| O(n!)      | ~11            |
| O(2ⁿ)      | ~25            |
| O(n³)      | ~500           |
| O(n²)      | ~10,000        |
| O(n log n) | ~10,000,000    |
| O(n)       | ~100,000,000   |

Use this to reverse-engineer the intended solution from constraints: if `n ≤ 20`,
an exponential/backtracking solution is likely expected; if `n ≤ 10⁵`, you need
O(n log n) or better.

---

## 4. Analyzing Loops

### Single loop → O(n)
```python
for i in range(n):      # runs n times
    print(i)            # O(1) work each
# Total: O(n)
```

### Nested loops → multiply
```python
for i in range(n):          # n times
    for j in range(n):      # n times each
        print(i, j)         # O(1)
# Total: O(n * n) = O(n^2)
```

### Dependent inner loop → arithmetic series
```python
for i in range(n):
    for j in range(i, n):   # runs (n-i) times
        print(i, j)
# Total: n + (n-1) + ... + 1 = n(n+1)/2 = O(n^2)
```

### Loop that divides → O(log n)
```python
i = n
while i > 1:
    i = i // 2        # halves each time
# Runs log2(n) times → O(log n)
```

### Sequential loops → add (dominant term wins)
```python
for i in range(n):   ...   # O(n)
for i in range(n*n): ...   # O(n^2)
# Total: O(n + n^2) = O(n^2)
```

---

## 5. Analyzing Recursion

The running time of a recursive algorithm is captured by a **recurrence relation**.
Two main techniques: the **recursion tree** and the **Master Theorem**.

### Example: Merge Sort
```
T(n) = 2·T(n/2) + O(n)
       └─┬─┘  └┬┘   └┬┘
   2 subcalls  half   merge cost
```
Recursion tree: each level does O(n) total work, there are log n levels → O(n log n).

```
              n              → n work
           /     \
        n/2      n/2         → n work
       /  \      /  \
     n/4  n/4  n/4  n/4      → n work
      ...                    (log n levels)
```

### Example: Naive Fibonacci
```python
def fib(n):
    if n < 2: return n
    return fib(n-1) + fib(n-2)
# T(n) = T(n-1) + T(n-2) + O(1) → O(phi^n) ~ O(2^n)
```
Each call branches into two, tree depth ~n → exponential. Memoization collapses it
to O(n) by eliminating repeated subproblems.

### Counting recursive space
Recursion uses the **call stack**. Space = maximum depth of recursion.
- Merge sort: O(log n) stack + O(n) merge buffer → O(n) space.
- Naive Fibonacci: O(n) stack depth (deepest single path).

---

## 6. The Master Theorem

For divide-and-conquer recurrences of the form:

```
T(n) = a·T(n/b) + f(n)      where a ≥ 1, b > 1
```
- `a` = number of subproblems
- `n/b` = size of each subproblem
- `f(n)` = cost of dividing + combining

Compare `f(n)` against `n^(log_b a)` (call this the "watershed"):

| Case | Condition                                   | Result                        |
|------|---------------------------------------------|-------------------------------|
| 1    | f(n) = O(n^(log_b a − ε))                    | T(n) = Θ(n^(log_b a))         |
| 2    | f(n) = Θ(n^(log_b a) · log^k n), k ≥ 0       | T(n) = Θ(n^(log_b a)·log^(k+1) n) |
| 3    | f(n) = Ω(n^(log_b a + ε)) and regularity     | T(n) = Θ(f(n))                |

### Worked examples
- **Merge sort:** `T(n)=2T(n/2)+O(n)`. `log_2 2 = 1`, `f(n)=n=Θ(n^1)`. Case 2 (k=0)
  → **Θ(n log n)**.
- **Binary search:** `T(n)=T(n/2)+O(1)`. `a=1, b=2, log_2 1 = 0`, `f(n)=1=Θ(n^0)`.
  Case 2 → **Θ(log n)**.
- **Karatsuba multiplication:** `T(n)=3T(n/2)+O(n)`. `log_2 3 ≈ 1.585`, `f(n)=n`.
  Case 1 → **Θ(n^1.585)**.
- **Strassen matrix multiply:** `T(n)=7T(n/2)+O(n²)`. `log_2 7 ≈ 2.807`. Case 1 →
  **Θ(n^2.807)**.

> The Master Theorem does **not** apply when `a` is not constant, `f(n)` is not
> polynomial, or subproblem sizes are unequal (e.g. `T(n)=T(n/3)+T(2n/3)+n`).

---

## 7. Amortized Analysis

Sometimes an operation is *occasionally* expensive but *usually* cheap. Amortized
analysis gives the **average cost per operation over a sequence**, guaranteeing the
total across many operations — not a probabilistic average.

### Classic example: Dynamic array (Python list, JS array) `append`

When the array fills up, it doubles capacity and copies all elements — that single
append is O(n). But doublings are rare.

```
Inserting n items with capacity doubling:
copies = 1 + 2 + 4 + ... + n < 2n  → total O(n) for n inserts
→ amortized O(1) per append
```

**Three methods to prove amortized bounds:**
1. **Aggregate method:** total cost of n ops / n. (Used above.)
2. **Accounting (banker's) method:** charge each cheap op extra "credit" to pay for
   future expensive ops. Assign each append a cost of 3: 1 for the insert, 2 saved
   to pay for a future copy.
3. **Potential method:** define a potential function Φ (stored energy); amortized
   cost = actual cost + ΔΦ.

> **Interview tip:** When asked the complexity of `list.append` or hash table
> insert, say "**O(1) amortized**" and be ready to explain the doubling argument.

---

## 8. Space Complexity

Total space = **input space** + **auxiliary space**. Interviewers usually mean
*auxiliary* space (extra memory beyond the input).

```python
# O(1) auxiliary — modifies in place
def reverse(a):
    i, j = 0, len(a) - 1
    while i < j:
        a[i], a[j] = a[j], a[i]
        i += 1; j -= 1

# O(n) auxiliary — builds a new list
def double(a):
    return [x * 2 for x in a]
```

Remember the **recursion call stack** counts toward space (see §5).

---

## 9. Common Pitfalls

- **Forgetting hidden costs:** `s[1:]` in Python copies → O(n); `x in list` is O(n)
  but `x in set` is O(1). String concatenation in a loop can be O(n²).
- **Collapsing independent inputs:** with two arrays, it's O(a + b) or O(a·b), not O(n).
- **Confusing best/worst/average:** quicksort is O(n log n) average but O(n²) worst.
- **Ignoring the constant when constraints are tiny** — sometimes the "worse"
  algorithm is simpler and fast enough.
- **Log base confusion:** in Big-O the base is irrelevant (differs by a constant),
  so O(log₂ n) = O(log₁₀ n) = O(log n).

## 10. Interview Tips

- Always state complexity **out loud**: "This is O(n) time and O(1) extra space."
- Derive it from the code you wrote, not from memory of the "expected" answer.
- If asked to improve, name the bottleneck first ("the nested loop makes it O(n²)").
- Trade-offs matter: "I can drop time to O(n) using a hash set at the cost of O(n) space."

## 11. Practice: Analyze These

```python
# Q1
def f(n):
    for i in range(n):
        for j in range(n):
            for k in range(n):
                pass
# A: O(n^3)

# Q2
def f(n):
    i = 1
    while i < n:
        i *= 2
# A: O(log n)

# Q3
def f(arr):           # arr length n
    total = 0
    for x in arr:     # O(n)
        total += x
    return sorted(arr)  # O(n log n)
# A: O(n log n) (dominant term)

# Q4  — nested but inner depends on outer
def f(n):
    for i in range(n):
        j = 1
        while j < n:
            j *= 2
# A: O(n log n)

# Q5 — recursion
def f(n):
    if n <= 1: return
    f(n // 2)
    f(n // 2)
# T(n) = 2T(n/2) + O(1) → O(n)
```
