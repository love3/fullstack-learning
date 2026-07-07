# Graphs

> The most general structure — everything from social networks to maps to
> dependencies. Master BFS, DFS, topological sort, Dijkstra, and union-find.

---

## 1. Intuition & When to Use

A **graph** `G = (V, E)` is a set of **vertices** (nodes) connected by **edges**.
Unlike trees, graphs can have cycles, be disconnected, and have multiple paths.

Classifications:
- **Directed** (edges have direction, A→B) vs **undirected** (A—B).
- **Weighted** (edges carry a cost) vs **unweighted**.
- **Cyclic** vs **acyclic** (a DAG = directed acyclic graph).
- **Connected** vs **disconnected**.

```
Undirected:            Directed (DAG):
   A --- B                A → B → D
   |     |                 ↘   ↗
   C --- D                   C
```

Use graphs for: maps/routing, networks, dependencies/build order, scheduling,
social connections, state machines, grids (each cell is a node).

---

## 2. Representations

| Representation    | Space   | Edge lookup | Neighbors iteration | Best for |
|-------------------|---------|-------------|---------------------|----------|
| Adjacency list    | O(V+E)  | O(deg)      | O(deg)              | sparse graphs (most common) |
| Adjacency matrix  | O(V²)   | O(1)        | O(V)                | dense graphs, quick edge test |
| Edge list         | O(E)    | O(E)        | O(E)                | Kruskal, simple storage |

```python
from collections import defaultdict

# Adjacency list (most common in interviews)
graph = defaultdict(list)
def add_edge(u, v, undirected=True):
    graph[u].append(v)
    if undirected:
        graph[v].append(u)

# Adjacency matrix
n = 5
matrix = [[0] * n for _ in range(n)]
matrix[0][1] = 1     # edge 0→1
```

---

## 3. Complexity of Traversals

| Algorithm        | Time       | Space  |
|------------------|------------|--------|
| BFS / DFS        | O(V + E)   | O(V)   |
| Topological sort | O(V + E)   | O(V)   |
| Dijkstra (heap)  | O((V+E)log V) | O(V) |
| Bellman-Ford     | O(V·E)     | O(V)   |
| Floyd-Warshall   | O(V³)      | O(V²)  |
| Union-Find op    | ~O(α(n))   | O(V)   |
| Kruskal MST      | O(E log E) | O(V)   |
| Prim MST (heap)  | O(E log V) | O(V)   |

---

## 4. Traversals

### BFS — shortest path in *unweighted* graphs, level by level
```python
from collections import deque
def bfs(graph, start):
    visited = {start}
    q = deque([start])
    order = []
    while q:
        node = q.popleft()
        order.append(node)
        for nb in graph[node]:
            if nb not in visited:
                visited.add(nb)      # mark on enqueue to avoid duplicates
                q.append(nb)
    return order
```

### DFS — recursive
```python
def dfs(graph, start, visited=None):
    if visited is None:
        visited = set()
    visited.add(start)
    order = [start]
    for nb in graph[start]:
        if nb not in visited:
            order += dfs(graph, nb, visited)
    return order
```

### DFS — iterative (explicit stack)
```python
def dfs_iter(graph, start):
    visited, stack, order = set(), [start], []
    while stack:
        node = stack.pop()
        if node in visited:
            continue
        visited.add(node)
        order.append(node)
        for nb in graph[node]:
            if nb not in visited:
                stack.append(nb)
    return order
```

```javascript
// BFS in JS
function bfs(graph, start) {
  const visited = new Set([start]);
  const q = [start], order = [];
  while (q.length) {
    const node = q.shift();
    order.push(node);
    for (const nb of graph[node] || []) {
      if (!visited.has(nb)) { visited.add(nb); q.push(nb); }
    }
  }
  return order;
}
```

---

## 5. Topological Sort (DAG ordering)

Linear ordering of vertices such that every edge u→v has u before v. Only exists
for DAGs. Used for build order, course scheduling, task dependencies.

### Kahn's algorithm (BFS with in-degrees)
```python
from collections import deque, defaultdict
def topo_sort(n, edges):           # edges: list of [u, v] meaning u→v
    graph = defaultdict(list)
    indeg = [0] * n
    for u, v in edges:
        graph[u].append(v)
        indeg[v] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in graph[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order if len(order) == n else []   # empty → cycle exists
```
Time O(V + E). If the result has fewer than V nodes, the graph has a cycle.

---

## 6. Shortest Paths

### Dijkstra (non-negative weights)
```python
import heapq
def dijkstra(graph, start, n):     # graph[u] = list of (v, weight)
    dist = [float('inf')] * n
    dist[start] = 0
    pq = [(0, start)]              # (distance, node)
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:            # stale entry, skip
            continue
        for v, w in graph[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                heapq.heappush(pq, (nd, v))
    return dist
```
Time O((V+E) log V). **Fails with negative edges** — use Bellman-Ford there.

### Bellman-Ford (handles negative edges, detects negative cycles)
```python
def bellman_ford(n, edges, start):
    dist = [float('inf')] * n
    dist[start] = 0
    for _ in range(n - 1):
        for u, v, w in edges:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
    for u, v, w in edges:          # extra pass: relaxation ⇒ negative cycle
        if dist[u] + w < dist[v]:
            return None
    return dist
```
Time O(V·E).

---

## 7. Union-Find (Disjoint Set Union)

Tracks connected components; near-constant `find`/`union` with path compression +
union by rank. Used for Kruskal's MST, cycle detection in undirected graphs,
dynamic connectivity.
```python
class UnionFind:
    def __init__(self, n):
        self.parent = list(range(n))
        self.rank = [0] * n
        self.count = n            # number of components

    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]   # path compression
            x = self.parent[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False          # already connected
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1
        self.count -= 1
        return True
```
Amortized ~O(α(n)) per operation (inverse Ackermann — effectively constant).

---

## 8. Classic Problems (with solutions)

### Problem 1: Number of Islands (grid DFS/BFS)
```python
def num_islands(grid):
    if not grid: return 0
    rows, cols = len(grid), len(grid[0])
    count = 0
    def dfs(r, c):
        if r < 0 or r >= rows or c < 0 or c >= cols or grid[r][c] != '1':
            return
        grid[r][c] = '0'          # sink
        dfs(r+1, c); dfs(r-1, c); dfs(r, c+1); dfs(r, c-1)
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == '1':
                count += 1
                dfs(r, c)
    return count
```
Time O(rows·cols).

### Problem 2: Course Schedule (cycle detection in DAG)
```python
def can_finish(num_courses, prerequisites):
    order = topo_sort(num_courses, [(p, c) for c, p in prerequisites])
    return len(order) == num_courses
```
Time O(V + E). Uses Kahn's from §5.

### Problem 3: Clone Graph
```python
def clone_graph(node):
    if not node: return None
    clones = {}
    def dfs(n):
        if n in clones:
            return clones[n]
        copy = Node(n.val)
        clones[n] = copy
        for nb in n.neighbors:
            copy.neighbors.append(dfs(nb))
        return copy
    return dfs(node)
```
Time O(V + E).

### Problem 4: Word Ladder (BFS shortest transformation)
```python
from collections import deque
def ladder_length(begin, end, word_list):
    words = set(word_list)
    if end not in words: return 0
    q = deque([(begin, 1)])
    while q:
        word, steps = q.popleft()
        if word == end:
            return steps
        for i in range(len(word)):
            for c in 'abcdefghijklmnopqrstuvwxyz':
                nxt = word[:i] + c + word[i+1:]
                if nxt in words:
                    words.remove(nxt)      # mark visited
                    q.append((nxt, steps + 1))
    return 0
```
Time O(N·L²·26) where L = word length.

### Problem 5: Rotting Oranges (multi-source BFS)
```python
from collections import deque
def oranges_rotting(grid):
    rows, cols = len(grid), len(grid[0])
    q = deque()
    fresh = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 2: q.append((r, c, 0))
            elif grid[r][c] == 1: fresh += 1
    minutes = 0
    while q:
        r, c, t = q.popleft()
        minutes = max(minutes, t)
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            nr, nc = r+dr, c+dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:
                grid[nr][nc] = 2
                fresh -= 1
                q.append((nr, nc, t + 1))
    return minutes if fresh == 0 else -1
```
Time O(rows·cols).

### Problem 6: Network Delay Time (Dijkstra)
```python
import heapq
from collections import defaultdict
def network_delay_time(times, n, k):
    graph = defaultdict(list)
    for u, v, w in times:
        graph[u].append((v, w))
    dist = {}
    pq = [(0, k)]
    while pq:
        d, u = heapq.heappop(pq)
        if u in dist: continue
        dist[u] = d
        for v, w in graph[u]:
            if v not in dist:
                heapq.heappush(pq, (d + w, v))
    return max(dist.values()) if len(dist) == n else -1
```
Time O((V+E) log V).

### Problem 7: Number of Connected Components (Union-Find)
```python
def count_components(n, edges):
    uf = UnionFind(n)
    for a, b in edges:
        uf.union(a, b)
    return uf.count
```
Time ~O(E·α(n)).

### Problem 8: Redundant Connection (cycle edge via Union-Find)
```python
def find_redundant_connection(edges):
    uf = UnionFind(len(edges) + 1)
    for a, b in edges:
        if not uf.union(a, b):     # already connected → this edge closes a cycle
            return [a, b]
```
Time O(E·α(n)).

### Problem 9: Pacific Atlantic Water Flow (reverse DFS from oceans)
```python
def pacific_atlantic(heights):
    if not heights: return []
    rows, cols = len(heights), len(heights[0])
    pac, atl = set(), set()
    def dfs(r, c, seen, prev):
        if (r, c) in seen or not (0 <= r < rows and 0 <= c < cols) \
           or heights[r][c] < prev:
            return
        seen.add((r, c))
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            dfs(r+dr, c+dc, seen, heights[r][c])
    for c in range(cols):
        dfs(0, c, pac, 0); dfs(rows-1, c, atl, 0)
    for r in range(rows):
        dfs(r, 0, pac, 0); dfs(r, cols-1, atl, 0)
    return [[r, c] for r, c in pac & atl]
```
Time O(rows·cols).

### Problem 10: Alien Dictionary (topological sort of chars)
```python
from collections import defaultdict, deque
def alien_order(words):
    graph = defaultdict(set)
    indeg = {c: 0 for w in words for c in w}
    for a, b in zip(words, words[1:]):
        for x, y in zip(a, b):
            if x != y:
                if y not in graph[x]:
                    graph[x].add(y); indeg[y] += 1
                break
        else:
            if len(a) > len(b):     # prefix conflict → invalid
                return ""
    q = deque([c for c in indeg if indeg[c] == 0])
    res = []
    while q:
        c = q.popleft(); res.append(c)
        for nb in graph[c]:
            indeg[nb] -= 1
            if indeg[nb] == 0: q.append(nb)
    return "".join(res) if len(res) == len(indeg) else ""
```
Time O(total chars).

---

## 9. Common Pitfalls

- **Not marking visited** → infinite loops in cyclic graphs. Mark on enqueue for BFS.
- **Marking visited too late in BFS** (on dequeue) can enqueue duplicates.
- **Using Dijkstra with negative edges** — it's wrong; use Bellman-Ford.
- **Forgetting disconnected components** — loop over all vertices to start traversals.
- **Grid boundary checks** — always validate `0 <= r < rows and 0 <= c < cols`.
- **Recursion depth** on large grids — DFS may overflow; use BFS/iterative.

## 10. Interview Tips

- Model the problem as a graph explicitly: what are nodes? what are edges?
- **Unweighted shortest path → BFS.** Weighted non-negative → Dijkstra. Dependencies/ordering → topological sort. Connectivity/grouping → Union-Find or DFS.
- Grids are graphs: each cell connects to 4 (or 8) neighbors.
- Multi-source BFS (seed the queue with all sources) solves "spread from many origins".
- State complexity as **O(V + E)** for traversals — always mention both V and E.
