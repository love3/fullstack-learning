# Bit Manipulation

> Working directly with the binary representation of integers. Fast, memory-efficient,
> and a source of elegant tricks — plus the basis for bitmask DP and set operations.

---

## 1. Intuition & When to Use

Every integer is stored in binary. **Bit manipulation** uses bitwise operators to
read, set, clear, and toggle individual bits — often replacing arithmetic or hash
sets with O(1) operations on a single integer.

Use bit manipulation for:
- Compact **sets** over small universes (a 32/64-bit int as a bitmask).
- **Flags** and permissions.
- Fast parity/power-of-two checks.
- **XOR tricks** (finding unique/missing elements).
- **Bitmask DP** (subsets of ≤ ~20 elements).
- Low-level optimization (multiply/divide by powers of 2).

```
   13 in binary:  0000 1101
                  │       └ bit 0 (value 1)
                  │      └─ bit 1 (value 2)
                  │     └── bit 2 (value 4) = 0
                  │    └─── bit 3 (value 8)
   13 = 8 + 4 + 1
```

---

## 2. The Operators

| Operator | Name        | Example         | Result |
|----------|-------------|-----------------|--------|
| `&`      | AND         | `1100 & 1010`   | `1000` |
| `\|`     | OR          | `1100 \| 1010`  | `1110` |
| `^`      | XOR         | `1100 ^ 1010`   | `0110` |
| `~`      | NOT         | `~0000...0101`  | `...1010` (two's complement) |
| `<<`     | left shift  | `0001 << 2`     | `0100` (×4) |
| `>>`     | right shift | `1000 >> 2`     | `0010` (÷4) |

**Truth tables:**
```
AND: 0&0=0 0&1=0 1&0=0 1&1=1    (1 only if both 1)
OR:  0|0=0 0|1=1 1|0=1 1|1=1    (1 if either 1)
XOR: 0^0=0 0^1=1 1^0=1 1^1=0    (1 if bits differ)
```

> **Note on languages:** Python integers are arbitrary precision, so `~x = -x - 1`
> and there's no fixed width. JavaScript bitwise ops operate on **32-bit signed**
> integers (`>>>` is the unsigned right shift). Mask with `& 0xFFFFFFFF` when you need
> fixed-width behavior in Python.

---

## 3. Essential Bit Tricks

```python
# Check if bit i is set
def get_bit(x, i):   return (x >> i) & 1

# Set bit i to 1
def set_bit(x, i):   return x | (1 << i)

# Clear bit i to 0
def clear_bit(x, i): return x & ~(1 << i)

# Toggle bit i
def toggle_bit(x, i): return x ^ (1 << i)

# Is power of two? (exactly one bit set)
def is_power_of_two(x): return x > 0 and (x & (x - 1)) == 0

# Turn off the lowest set bit
x & (x - 1)

# Isolate the lowest set bit
x & (-x)

# Count set bits (Brian Kernighan)
def count_bits(x):
    count = 0
    while x:
        x &= x - 1          # removes lowest set bit each iteration
        count += 1
    return count

# Multiply/divide by 2^k
x << k                      # x * 2^k
x >> k                      # x // 2^k (for non-negative x)

# Check same sign (no overflow issue in Python)
(x ^ y) >= 0
```

### Why `x & (x-1)` clears the lowest set bit
```
x     = 1011 0100
x - 1 = 1011 0011   (borrow flips trailing zeros and the lowest 1)
x&(x-1)=1011 0000   ← lowest set bit gone
```

---

## 4. XOR — the Swiss Army knife

Key properties:
- `a ^ a = 0` (self-cancel)
- `a ^ 0 = a` (identity)
- Commutative & associative: order doesn't matter.

These make XOR perfect for finding a lone element among pairs, swapping without a
temp, and toggling.

```python
# Swap without temp
a ^= b; b ^= a; a ^= b

# Single number (every other appears twice)
def single_number(nums):
    result = 0
    for x in nums:
        result ^= x         # pairs cancel, the unique one remains
    return result
```

---

## 5. Bitmasks as Sets

Represent a subset of `{0..n-1}` as an integer where bit `i` = element `i` present.
```python
mask = 0
mask |= (1 << 3)            # add element 3
mask &= ~(1 << 3)           # remove element 3
present = (mask >> 3) & 1   # test element 3
mask ^= (1 << 3)            # toggle
size = bin(mask).count('1') # cardinality

# Iterate over all subsets of n elements
for mask in range(1 << n):          # 2^n subsets
    subset = [i for i in range(n) if mask & (1 << i)]
```

---

## 6. Classic Problems (with solutions)

### Problem 1: Single Number
```python
def single_number(nums):
    result = 0
    for x in nums:
        result ^= x
    return result
```
O(n) time, O(1) space. XOR cancels pairs.

### Problem 2: Number of 1 Bits (Hamming weight)
```python
def hamming_weight(n):
    count = 0
    while n:
        n &= n - 1
        count += 1
    return count
```
O(number of set bits).

### Problem 3: Counting Bits (0..n)
```python
def count_bits(n):
    dp = [0] * (n + 1)
    for i in range(1, n + 1):
        dp[i] = dp[i >> 1] + (i & 1)     # bits(i) = bits(i//2) + last bit
    return dp
```
O(n). DP over bits.

### Problem 4: Missing Number (0..n)
```python
def missing_number(nums):
    result = len(nums)
    for i, x in enumerate(nums):
        result ^= i ^ x                  # XOR indices and values
    return result
```
O(n), O(1). All present indices/values cancel; the missing one remains.

### Problem 5: Single Number II (every element appears 3×, one appears once)
```python
def single_number_ii(nums):
    ones = twos = 0
    for x in nums:
        ones = (ones ^ x) & ~twos
        twos = (twos ^ x) & ~ones
    return ones
```
O(n), O(1). Bit-state machine counting each bit mod 3.

### Problem 6: Reverse Bits (32-bit)
```python
def reverse_bits(n):
    result = 0
    for _ in range(32):
        result = (result << 1) | (n & 1)  # take n's LSB, push to result
        n >>= 1
    return result
```
O(1) (fixed 32 iterations).

### Problem 7: Sum of Two Integers (no + or -)
```python
def get_sum(a, b):
    mask = 0xFFFFFFFF
    while b & mask:
        carry = (a & b) << 1              # bits that carry
        a = a ^ b                          # sum without carry
        b = carry
    return a & mask if b > mask else a
```
XOR is addition-without-carry; AND<<1 is the carry. Loop until no carry.

### Problem 8: Subsets via bitmask
```python
def subsets(nums):
    n = len(nums)
    res = []
    for mask in range(1 << n):
        res.append([nums[i] for i in range(n) if mask & (1 << i)])
    return res
```
O(n·2ⁿ). Each mask encodes one subset.

### Problem 9: Power of Two / Four
```python
def is_power_of_two(n):
    return n > 0 and (n & (n - 1)) == 0

def is_power_of_four(n):
    return n > 0 and (n & (n - 1)) == 0 and (n & 0x55555555) != 0
    # 0x55555555 = bits at even positions (powers of 4)
```
O(1).

### Problem 10: Maximum XOR of Two Numbers (greedy bit trie)
```python
def find_maximum_xor(nums):
    max_xor = 0
    mask = 0
    for i in range(31, -1, -1):
        mask |= (1 << i)
        prefixes = {x & mask for x in nums}
        candidate = max_xor | (1 << i)   # try to set this bit
        if any(candidate ^ p in prefixes for p in prefixes):
            max_xor = candidate
    return max_xor
```
O(32·n). Greedily build the answer from the most significant bit.

---

## 7. Quick Reference: Common Idioms

| Goal                         | Expression            |
|------------------------------|-----------------------|
| Test bit i                   | `(x >> i) & 1`        |
| Set bit i                    | `x \| (1 << i)`       |
| Clear bit i                  | `x & ~(1 << i)`       |
| Toggle bit i                 | `x ^ (1 << i)`        |
| Lowest set bit               | `x & (-x)`            |
| Clear lowest set bit         | `x & (x - 1)`         |
| Is power of two              | `x > 0 and x&(x-1)==0`|
| Count set bits               | Kernighan loop / `bin(x).count('1')` |
| Multiply by 2^k              | `x << k`              |
| Divide by 2^k (non-negative) | `x >> k`              |
| All ones mask of n bits      | `(1 << n) - 1`        |
| Swap without temp            | `a^=b; b^=a; a^=b`    |

---

## 8. Common Pitfalls

- **Operator precedence**: `&`, `|`, `^` have **lower** precedence than `==` and `+`
  in many languages — parenthesize! `(x & 1) == 0`, not `x & 1 == 0`.
- **Signed vs unsigned shifts**: in JS use `>>>` for logical right shift; in Python
  there's no fixed width, so mask with `& 0xFFFFFFFF` for 32-bit semantics.
- **Negative numbers & two's complement** — `~x == -x - 1` in Python; be careful with
  fixed-width assumptions.
- **Off-by-one on bit indices** — bit 0 is the least significant.
- **Bitmask DP explodes**: 2ⁿ states only feasible for n ≤ ~20–22.

## 9. Interview Tips

- Recognize signals: "appears once/twice/thrice", "without using +/-", "subsets of a
  small set", "power of two", "toggle/flip" → bit manipulation.
- XOR is the go-to for uniqueness/missing-element problems (O(1) space).
- Bitmask = compact set; great when n ≤ ~20 for enumerating subsets or DP-over-subsets.
- Always parenthesize bitwise expressions and state the fixed-width assumption.
- Know `x & (x-1)` and `x & (-x)` cold — they appear constantly.
