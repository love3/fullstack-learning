# Trees

> Hierarchical structures everywhere: file systems, DOM, databases (B-trees),
> parsers. Master traversals and recursion here and BSTs/tries become easy.

---

## 1. Intuition & When to Use

A **tree** is a connected, acyclic graph of **nodes**. One node is the **root**;
every other node has exactly one **parent** and zero or more **children**. Nodes
with no children are **leaves**.

```
            1          ← root (depth 0)
          /   \
         2     3        ← depth 1
        / \     \
       4   5     6      ← leaves (depth 2)
```

Terminology:
- **Height** of a node = longest path down to a leaf. Height of tree = height of root.
- **Depth** of a node = distance from root.
- **Binary tree**: each node has ≤ 2 children (left, right).
- **BST (Binary Search Tree)**: left subtree < node < right subtree.
- **Balanced tree**: heights of subtrees differ by ≤ 1 → O(log n) operations.
- **Complete tree**: all levels full except possibly the last, filled left→right.

Use trees for hierarchical data, ordered data with fast search/insert (BST), prefix
matching (trie), range queries (segment/Fenwick tree), and priorities (heap).

---

## 2. Complexity (Binary Search Tree)

| Operation | Balanced BST | Unbalanced (worst) |
|-----------|--------------|--------------------|
| Search    | O(log n)     | O(n)               |
| Insert    | O(log n)     | O(n)               |
| Delete    | O(log n)     | O(n)               |
| Traversal | O(n)         | O(n)               |

Space O(n); recursion uses O(h) stack where h = height (O(log n) balanced, O(n) skewed).
Self-balancing trees (AVL, Red-Black) guarantee O(log n).

---

## 3. Node Definitions

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
```
```javascript
class TreeNode {
  constructor(val = 0, left = null, right = null) {
    this.val = val; this.left = left; this.right = right;
  }
}
```

---

## 4. Traversals (the heart of tree problems)

### Depth-First: Pre / In / Post order (recursive)
```python
def preorder(root):    # root, left, right
    if not root: return []
    return [root.val] + preorder(root.left) + preorder(root.right)

def inorder(root):     # left, root, right  → sorted order for a BST
    if not root: return []
    return inorder(root.left) + [root.val] + inorder(root.right)

def postorder(root):   # left, right, root
    if not root: return []
    return postorder(root.left) + postorder(root.right) + [root.val]
```

For the tree in §1:
```
preorder:  1 2 4 5 3 6
inorder:   4 2 5 1 3 6
postorder: 4 5 2 6 3 1
```

### Iterative inorder (explicit stack)
```python
def inorder_iter(root):
    stack, res, cur = [], [], root
    while cur or stack:
        while cur:
            stack.append(cur)
            cur = cur.left
        cur = stack.pop()
        res.append(cur.val)
        cur = cur.right
    return res
```

### Breadth-First: Level-order (queue)
```python
from collections import deque
def level_order(root):
    if not root: return []
    res, q = [], deque([root])
    while q:
        level = []
        for _ in range(len(q)):
            node = q.popleft()
            level.append(node.val)
            if node.left: q.append(node.left)
            if node.right: q.append(node.right)
        res.append(level)
    return res
```
```javascript
function levelOrder(root) {
  if (!root) return [];
  const res = [], q = [root];
  while (q.length) {
    const level = [], n = q.length;
    for (let i = 0; i < n; i++) {
      const node = q.shift();
      level.push(node.val);
      if (node.left) q.push(node.left);
      if (node.right) q.push(node.right);
    }
    res.push(level);
  }
  return res;
}
```

> **When to use which:** DFS (recursion) for path/subtree problems; BFS (queue) for
> level-by-level or shortest-path-in-unweighted-tree problems.

---

## 5. Binary Search Tree operations

```python
def bst_search(root, target):
    while root:
        if target == root.val: return root
        root = root.left if target < root.val else root.right
    return None

def bst_insert(root, val):
    if not root: return TreeNode(val)
    if val < root.val:
        root.left = bst_insert(root.left, val)
    else:
        root.right = bst_insert(root.right, val)
    return root

def bst_delete(root, key):
    if not root: return None
    if key < root.val:
        root.left = bst_delete(root.left, key)
    elif key > root.val:
        root.right = bst_delete(root.right, key)
    else:
        if not root.left: return root.right
        if not root.right: return root.left
        succ = root.right          # in-order successor = min of right subtree
        while succ.left: succ = succ.left
        root.val = succ.val
        root.right = bst_delete(root.right, succ.val)
    return root
```

---

## 6. Trie (Prefix Tree)

Great for autocomplete, spell-check, prefix search.
```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False

class Trie:
    def __init__(self):
        self.root = TrieNode()
    def insert(self, word):
        node = self.root
        for c in word:
            node = node.children.setdefault(c, TrieNode())
        node.is_word = True
    def search(self, word):
        node = self._find(word)
        return node is not None and node.is_word
    def starts_with(self, prefix):
        return self._find(prefix) is not None
    def _find(self, s):
        node = self.root
        for c in s:
            if c not in node.children: return None
            node = node.children[c]
        return node
```
Insert/search/prefix in O(L) where L = word length.

---

## 7. Classic Problems (with solutions)

### Problem 1: Maximum Depth of Binary Tree
```python
def max_depth(root):
    if not root: return 0
    return 1 + max(max_depth(root.left), max_depth(root.right))
```
Time O(n), space O(h).

### Problem 2: Validate BST
```python
def is_valid_bst(root, low=float('-inf'), high=float('inf')):
    if not root: return True
    if not (low < root.val < high): return False
    return (is_valid_bst(root.left, low, root.val) and
            is_valid_bst(root.right, root.val, high))
```
Pass down valid range bounds. Time O(n).

### Problem 3: Invert Binary Tree
```python
def invert(root):
    if not root: return None
    root.left, root.right = invert(root.right), invert(root.left)
    return root
```
Time O(n).

### Problem 4: Lowest Common Ancestor (BST)
```python
def lca_bst(root, p, q):
    while root:
        if p.val < root.val and q.val < root.val:
            root = root.left
        elif p.val > root.val and q.val > root.val:
            root = root.right
        else:
            return root         # split point
```
Time O(h).

### Problem 5: Lowest Common Ancestor (general binary tree)
```python
def lca(root, p, q):
    if not root or root is p or root is q:
        return root
    left = lca(root.left, p, q)
    right = lca(root.right, p, q)
    if left and right: return root      # p, q in different subtrees
    return left or right
```
Time O(n).

### Problem 6: Diameter of Binary Tree
```python
def diameter(root):
    best = 0
    def depth(node):
        nonlocal best
        if not node: return 0
        l, r = depth(node.left), depth(node.right)
        best = max(best, l + r)         # path through this node
        return 1 + max(l, r)
    depth(root)
    return best
```
Time O(n).

### Problem 7: Binary Tree Level Order Traversal
See §4 `level_order`. Time O(n).

### Problem 8: Serialize and Deserialize (preorder)
```python
def serialize(root):
    out = []
    def dfs(node):
        if not node:
            out.append("#"); return
        out.append(str(node.val))
        dfs(node.left); dfs(node.right)
    dfs(root)
    return ",".join(out)

def deserialize(data):
    vals = iter(data.split(","))
    def build():
        v = next(vals)
        if v == "#": return None
        node = TreeNode(int(v))
        node.left = build()
        node.right = build()
        return node
    return build()
```
Time O(n).

### Problem 9: Path Sum (root-to-leaf equals target)
```python
def has_path_sum(root, target):
    if not root: return False
    if not root.left and not root.right:
        return target == root.val
    rem = target - root.val
    return has_path_sum(root.left, rem) or has_path_sum(root.right, rem)
```
Time O(n).

### Problem 10: Kth Smallest in a BST (inorder)
```python
def kth_smallest(root, k):
    stack, cur = [], root
    while cur or stack:
        while cur:
            stack.append(cur); cur = cur.left
        cur = stack.pop()
        k -= 1
        if k == 0: return cur.val
        cur = cur.right
```
Time O(h + k).

### Problem 11: Construct Tree from Preorder & Inorder
```python
def build_tree(preorder, inorder):
    idx = {v: i for i, v in enumerate(inorder)}
    self_pre = iter(preorder)
    def build(lo, hi):
        if lo > hi: return None
        val = next(self_pre)
        node = TreeNode(val)
        mid = idx[val]
        node.left = build(lo, mid - 1)
        node.right = build(mid + 1, hi)
        return node
    return build(0, len(inorder) - 1)
```
Time O(n).

---

## 8. Common Pitfalls

- **Base case missing**: forgetting `if not node: return` causes null dereference.
- **Validating a BST by only checking direct children** — you must propagate min/max
  bounds down the whole subtree.
- **Stack overflow** on skewed/deep trees with recursion — consider iterative.
- **Confusing height vs depth**, and confusing "balanced" definitions.
- **Inorder of BST is sorted** — remember this; it unlocks many BST problems.

## 9. Interview Tips

- Default to **recursion** for tree problems — define what each recursive call
  returns and how to combine children's results ("think like a node").
- Choose the traversal deliberately: **inorder** for BST ordering, **postorder** for
  bottom-up aggregation (heights, subtree sums), **BFS** for levels.
- For "path" problems, use a helper returning a value while updating a `nonlocal` best.
- State complexity as O(n) time, O(h) space (h = height) for most traversals.
