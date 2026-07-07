# Scalability & Performance

> How to make systems handle more load and respond faster — from a single box to
> a globally distributed architecture.

---

## Table of contents
1. [Scalability vs performance](#1-scalability-vs-performance)
2. [Vertical vs horizontal scaling](#2-vertical-vs-horizontal-scaling)
3. [Statelessness](#3-statelessness)
4. [Load balancing](#4-load-balancing)
5. [CDN & edge](#5-cdn--edge)
6. [Database scaling: replicas & sharding](#6-database-scaling-replicas--sharding)
7. [Asynchronous processing](#7-asynchronous-processing)
8. [Back-pressure & flow control](#8-back-pressure--flow-control)
9. [Capacity estimation](#9-capacity-estimation)
10. [Performance tuning checklist](#10-performance-tuning-checklist)
11. [Interview questions](#11-interview-questions)

---

## 1. Scalability vs performance

- **Performance** = how fast a single request is (latency) and how much a system
  does per unit time (throughput).
- **Scalability** = ability to handle *growing* load by adding resources, ideally
  linearly.

```
Latency   : time per request           (p50/p95/p99 ms)
Throughput: requests per second         (RPS/QPS)
Scalability: throughput gain per unit of added resource
```

**Little's Law:** `L = λ × W` — concurrent requests in system = arrival rate ×
average time in system. Useful for reasoning about queue sizes and concurrency.

Always measure **tail latency (p95/p99)**, not just averages — averages hide the
slow requests users actually notice.

---

## 2. Vertical vs horizontal scaling

```mermaid
flowchart LR
    subgraph Vertical["Vertical (scale up)"]
      V1[Small box] --> V2[Bigger box: more CPU/RAM]
    end
    subgraph Horizontal["Horizontal (scale out)"]
      H1[Node] --- H2[Node] --- H3[Node] --- H4[Node]
    end
```

| | Vertical (scale up) | Horizontal (scale out) |
|---|--------------------|------------------------|
| How | bigger machine | more machines |
| Ceiling | hardware limit | ~unlimited |
| Complexity | low | higher (LB, state, coordination) |
| Failure | single point | redundant |
| Cost curve | steep at high end | more linear |

**Rule:** scale vertically first (simplest), then horizontally when you hit
limits or need redundancy. Horizontal scaling *requires statelessness*.

---

## 3. Statelessness

A **stateless** service keeps no client session state in memory between
requests, so any node can serve any request — the prerequisite for horizontal
scaling and easy failover.

```mermaid
flowchart TD
    LB[Load Balancer] --> N1[App node 1]
    LB --> N2[App node 2]
    LB --> N3[App node 3]
    N1 --> S[(Shared state store:<br/>Redis / DB)]
    N2 --> S
    N3 --> S
```

- Move session state to a **shared store** (Redis) or use **stateless tokens**
  (JWT — see [security](./security.md)).
- Avoid **sticky sessions** if possible; they hinder even load distribution and
  failover.
- Keep uploads/files in object storage (S3), not local disk.

---

## 4. Load balancing

Distribute traffic across instances; detect and route around unhealthy ones.

```mermaid
flowchart LR
    C[Clients] --> LB[Load Balancer]
    LB -->|health-checked| A[Instance A]
    LB --> B[Instance B]
    LB --> D[Instance C]
```

### Layers
- **L4 (transport):** routes by IP/port (TCP/UDP) — fast, protocol-agnostic.
- **L7 (application):** routes by HTTP path/host/header/cookie — smarter,
  enables path-based routing and TLS termination.

### Algorithms
| Algorithm | Behavior |
|-----------|----------|
| Round robin | even rotation |
| Weighted RR | bigger nodes get more |
| Least connections | send to least-busy node |
| IP/consistent hash | same client → same node (cache affinity) |
| Random (power of two choices) | pick 2, choose the lesser-loaded |

Add **health checks**, **connection draining** on deploy, and **auto-scaling**
(scale on CPU/RPS/queue depth). Combine with **DNS-based global load balancing**
(GeoDNS/Anycast) across regions.

---

## 5. CDN & edge

A **Content Delivery Network** caches content at edge locations near users,
cutting latency and offloading origin servers.

```mermaid
flowchart LR
    U[User in Asia] --> E[Edge PoP Asia]
    E -->|cache miss| O[Origin US]
    E -->|cache hit| U
```

- Serve static assets (JS/CSS/images/video) and cacheable API responses from the
  edge.
- Reduces origin load, latency (fewer network hops), and bandwidth cost.
- Supports edge compute (Cloudflare Workers, Lambda@Edge) for logic near users.
- See [caching](./caching-strategies.md#cdn-caching) for cache-control details.

---

## 6. Database scaling: replicas & sharding

The database is usually the first bottleneck. See
[database architecture](./database-architecture.md) for depth.

### Read replicas (scale reads)
```mermaid
flowchart LR
    App -->|writes| P[(Primary)]
    P -->|async replication| R1[(Replica 1)]
    P -->|async replication| R2[(Replica 2)]
    App -->|reads| R1
    App -->|reads| R2
```
Route reads to replicas, writes to the primary. Watch **replication lag**
(reading your own write may show stale data → read-your-writes strategies).

### Sharding / partitioning (scale writes + data size)
Split data across nodes by a **shard key**.

```
Range:    users A–M → shard1, N–Z → shard2   (hot-spots if skewed)
Hash:     hash(user_id) % N → shard           (even, but resharding is hard)
Directory: lookup table maps key → shard       (flexible, extra hop)
```

Trade-offs: cross-shard queries and transactions become hard; choose a shard key
that spreads load and keeps most queries within one shard.

### Other levers
- **Connection pooling** (PgBouncer) to avoid connection exhaustion.
- **Caching** in front of the DB (see caching doc) — often the biggest win.
- **CQRS / read models** for read-heavy workloads.

---

## 7. Asynchronous processing

Do slow/non-critical work off the request path via queues and workers.

```mermaid
flowchart LR
    API -->|enqueue| Q[[Queue]]
    Q --> W1[Worker]
    Q --> W2[Worker]
    W1 --> DB[(DB / external APIs)]
```

- Smooths spikes: the queue absorbs bursts; workers drain at a steady rate.
- Improves perceived latency: return `202 Accepted` and process later.
- Enables independent scaling of producers and consumers.
- Requires idempotency, retries, DLQs — see
  [background jobs](./backend-architecture.md#10-background-jobs).

---

## 8. Back-pressure & flow control

When downstream can't keep up, systems must **push back** rather than collapse.

```mermaid
flowchart LR
    Fast[Fast producer] -->|too fast| Buf[[Bounded buffer]]
    Buf -->|full -> signal slow down / reject| Fast
    Buf --> Slow[Slow consumer]
```

Techniques:
- **Bounded queues** — reject/shed when full instead of unbounded memory growth.
- **Rate limiting / throttling** at the edge (see [API rate limiting](./api-design.md#9-rate-limiting)).
- **Load shedding** — drop low-priority requests under overload.
- **Timeouts + circuit breakers** — fail fast instead of piling up.
- **Autoscaling** — add consumers when queue depth grows.
- **Reactive streams / TCP flow control** — signal demand upstream.

Without back-pressure, an overloaded system suffers cascading failure and
retry storms. **Add jitter** to retries to avoid thundering herds.

---

## 9. Capacity estimation

Back-of-the-envelope math interviewers love. Method:

```
1. Users & traffic:  DAU, actions/user/day → requests/day → avg RPS
2. Peak factor:      peak RPS ≈ avg RPS × (2–10)
3. Storage:          items/day × size × retention
4. Bandwidth:        RPS × avg payload size
5. Memory/cache:     working set to cache × replication
6. Servers:          peak RPS / (RPS per server) + headroom
```

### Worked example
```
10M DAU, each makes 20 requests/day
= 200M requests/day
avg RPS  = 200M / 86,400 ≈ 2,315 RPS
peak RPS ≈ 2,315 × 5 ≈ 11,600 RPS
if one server handles 1,000 RPS → ~12 servers + headroom → ~16

Storage: 200M writes/day × 1KB = 200 GB/day → ~73 TB/year (before replication)
```

### Handy numbers ("latency you should know")
```
L1 cache ref          ~1 ns
Main memory ref       ~100 ns
SSD random read       ~16 µs
Round trip in datacenter ~0.5 ms
Read 1MB from SSD     ~1 ms
Network round trip US↔EU ~150 ms
1 day ≈ 86,400 s ;  ~1M ≈ 2^20 ;  1 byte char
```

State assumptions out loud and keep numbers round — the reasoning matters more
than precision.

---

## 10. Performance tuning checklist

```
[ ] Measure first (profiling, tracing, p95/p99) — don't guess
[ ] Add caching (client, CDN, app, DB) — often the biggest win
[ ] Index and optimize DB queries; eliminate N+1
[ ] Use connection pooling
[ ] Make services stateless -> scale horizontally
[ ] Offload slow work to async workers
[ ] Compress (gzip/br) and minimize payloads
[ ] Use HTTP/2 or HTTP/3, keep-alive
[ ] Batch and paginate; avoid chatty APIs
[ ] Set timeouts, retries with backoff+jitter, circuit breakers
[ ] Autoscale on the right signal (RPS, queue depth, latency)
[ ] Load test to find the real ceiling before prod does
```

**Golden rule:** *measure, then optimize the actual bottleneck.* Premature
optimization wastes effort; the bottleneck is often the database or a chatty
network path, not CPU.

---

## 11. Interview questions

**Q1. Vertical vs horizontal scaling — when each?**
Vertical (bigger machine) first — simplest, no code change — until you hit a
hardware ceiling, cost cliff, or need redundancy. Then horizontal (more
machines), which needs statelessness and a load balancer but scales far and adds
fault tolerance.

**Q2. Why is statelessness important for scaling?**
It lets any node serve any request, enabling load balancing, easy horizontal
scale-out, and failover. State moves to shared stores (Redis/DB) or stateless
tokens (JWT). Sticky sessions undermine even distribution and failover.

**Q3. How would you scale a read-heavy database?**
Add read replicas and route reads to them (writes to primary), add caching in
front, use CQRS/read models, and add indexes. Watch replication lag and
read-your-writes needs.

**Q4. When and how do you shard?**
When a single primary can't handle write volume or data size. Choose a shard key
that spreads load and keeps most queries in one shard (hash for evenness, range
for locality, directory for flexibility). Cross-shard queries/transactions become
the main cost.

**Q5. What is back-pressure and how do you implement it?**
A mechanism to signal upstream to slow down when downstream is overloaded.
Implement with bounded queues (reject when full), rate limiting, load shedding,
timeouts + circuit breakers, and autoscaling — preventing cascading failure and
retry storms.

**Q6. Estimate servers for 10M DAU × 20 requests/day.**
200M req/day ÷ 86,400 ≈ 2,300 avg RPS; peak ≈ ×5 ≈ ~11.5k RPS; at 1k RPS/server
that's ~12 servers plus headroom (~16). State assumptions clearly.

**Q7. Why measure p99 and not just average latency?**
Averages hide tail latency; a small fraction of very slow requests degrade user
experience and can trigger timeouts/retries. p95/p99 reflect what unlucky users
actually experience, especially at scale where everyone hits the tail sometimes.

**Q8. L4 vs L7 load balancing?**
L4 routes by IP/port (fast, protocol-agnostic, TCP/UDP). L7 routes by HTTP
content (path/host/header/cookie), enabling smart routing, TLS termination, and
content-based decisions at some CPU cost.

**Q9. How does a CDN improve performance?**
It caches content at edge PoPs near users, cutting latency (fewer hops), reducing
origin load and bandwidth, and can run edge compute. Best for static assets and
cacheable responses.

**Q10. What's the biggest performance win in most web apps?**
Usually caching (CDN + app + DB) and fixing database access (indexes, N+1,
pooling). Measure first; the bottleneck is typically I/O and the DB, not CPU.

**Q11. How do you prevent retry storms / thundering herds?**
Exponential backoff with jitter, circuit breakers, request coalescing, cache
stampede protection (locks/early recompute), and load shedding. Randomization
spreads retries so they don't synchronize.

**Q12. What does Little's Law tell you?**
`L = λ × W`: concurrency in the system equals arrival rate × time-in-system. It
helps size thread pools, queues, and connection pools — e.g. if 100 RPS each
take 0.2s, you need ~20 concurrent slots.
