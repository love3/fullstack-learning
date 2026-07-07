# Caching Strategies

> Caching is the highest-leverage performance tool — and cache invalidation is
> famously one of the two hard problems in computer science. This covers where
> to cache, the read/write patterns, invalidation, and Redis/HTTP/CDN specifics.

---

## Table of contents
1. [Why cache](#1-why-cache)
2. [Cache layers](#2-cache-layers)
3. [Caching patterns](#3-caching-patterns)
4. [Invalidation & TTL](#4-invalidation--ttl)
5. [Common failure modes](#5-common-failure-modes)
6. [Redis patterns](#6-redis-patterns)
7. [HTTP caching](#7-http-caching)
8. [CDN caching](#8-cdn-caching)
9. [Interview questions](#9-interview-questions)

---

## 1. Why cache

Store the result of an expensive operation closer/faster so future reads avoid
the work. Trades **freshness** and **memory** for **latency** and **load
reduction**.

```
Without cache:  Client → App → DB (every time, slow, DB pressure)
With cache:     Client → App → Cache (hit: fast) ↘ DB (miss only)
```

Key metrics:
- **Hit ratio** = hits / (hits + misses). Higher is better; even 80% massively
  cuts DB load.
- **Latency** saved per hit.
- **Freshness / staleness** tolerance — the core trade-off.

---

## 2. Cache layers

Caching happens at every tier. Each layer catches what the outer one missed.

```mermaid
flowchart LR
    B[Browser cache] --> CDN[CDN / edge]
    CDN --> LB[Reverse proxy<br/>Nginx/Varnish]
    LB --> App[App in-memory cache]
    App --> Dist[Distributed cache<br/>Redis/Memcached]
    Dist --> DB[(DB + its buffer cache)]
```

| Layer | Example | Scope | Notes |
|-------|---------|-------|-------|
| **Browser** | HTTP cache, service worker | per user | free, closest to user |
| **CDN / edge** | CloudFront, Cloudflare | global | offloads origin |
| **Reverse proxy** | Nginx, Varnish | per region/DC | full-page/fragment cache |
| **Application (local)** | in-process LRU map | per instance | fast, but not shared → inconsistency |
| **Distributed** | Redis, Memcached | shared across instances | consistent, network hop |
| **Database** | buffer pool, query cache | per DB | built-in |

**Local vs distributed:** local (in-process) is fastest but each node has its
own copy (stale/inconsistent). Distributed (Redis) is shared and consistent but
adds a network hop. Often used together (local L1 + Redis L2).

---

## 3. Caching patterns

### Cache-aside (lazy loading) — most common
App checks cache; on miss, loads from DB and populates the cache.

```mermaid
sequenceDiagram
    participant A as App
    participant C as Cache
    participant D as DB
    A->>C: get(key)
    alt hit
        C-->>A: value
    else miss
        C-->>A: null
        A->>D: query
        D-->>A: value
        A->>C: set(key, value, ttl)
    end
```

```python
def get_task(task_id):
    key = f"task:{task_id}"
    if (cached := cache.get(key)) is not None:
        return cached
    task = db.get_task(task_id)          # miss -> load
    cache.set(key, task, ex=300)         # populate with TTL
    return task
```
Pros: only caches what's used; cache failure isn't fatal. Cons: first request is
slow (miss); risk of stale data until TTL; possible stampede on hot keys.

### Read-through
The cache library itself loads from the DB on a miss (app talks only to the
cache). Same behavior as cache-aside but the loading logic lives in the cache
layer, not the app.

### Write-through
Write to cache and DB **synchronously** on every write.

```mermaid
flowchart LR
    App -->|write| C[Cache] --> DB[(DB)]
```
Pros: cache always fresh; reads never stale. Cons: write latency higher; caches
data that may never be read.

### Write-behind (write-back)
Write to cache immediately; **asynchronously** flush to DB later (batched).

```mermaid
flowchart LR
    App -->|write| C[Cache] -. async flush .-> DB[(DB)]
```
Pros: fast writes, absorbs bursts, batches DB writes. Cons: risk of data loss if
cache dies before flush; complexity; ordering concerns.

### Comparison
| Pattern | Read | Write | Freshness | Risk |
|---------|------|-------|-----------|------|
| Cache-aside | app loads on miss | app writes DB, invalidates cache | TTL-bounded | stampede |
| Read-through | cache loads on miss | (paired with write policy) | TTL-bounded | — |
| Write-through | fast (fresh) | slow (2 writes) | always fresh | write latency |
| Write-behind | fast | fast (async) | fresh | data loss on crash |

---

## 4. Invalidation & TTL

> "There are only two hard things in Computer Science: cache invalidation and
> naming things." — Phil Karlton

### Strategies
- **TTL (time-to-live):** entry expires after N seconds. Simple; bounds
  staleness without explicit invalidation. Default choice.
- **Explicit invalidation:** delete/update the key on write
  (`cache.delete("task:1")`). Precise but easy to miss a path.
- **Write-through/update:** keep cache in sync on write.
- **Versioned keys:** embed a version/hash in the key (`task:1:v3`); bumping the
  version instantly invalidates without deletes.
- **Event-based:** publish change events; subscribers evict.

### Eviction policies (when memory is full)
```
LRU  - Least Recently Used   (default, good general purpose)
LFU  - Least Frequently Used (favors hot keys)
FIFO - oldest first
TTL  - expire soonest
```

Choose TTL by how stale data may be: seconds for volatile data, hours/days for
stable reference data. Combine short TTL + explicit invalidation for a good
balance.

---

## 5. Common failure modes

```mermaid
flowchart TD
    P[Cache penetration<br/>queries for non-existent keys bypass cache] --> P1[Cache null results + bloom filter]
    A[Cache avalanche<br/>many keys expire at once -> DB flood] --> A1[Randomized/jittered TTLs]
    B[Cache stampede/dogpile<br/>hot key expires -> many concurrent recomputes] --> B1[Lock/single-flight, early recompute]
```

| Problem | Cause | Mitigation |
|---------|-------|------------|
| **Penetration** | requests for keys that don't exist (often malicious) always miss | cache negative/empty results (short TTL); bloom filter to reject unknown keys |
| **Avalanche** | many entries expire simultaneously → DB overload | add TTL jitter; stagger warm-up; multi-layer cache |
| **Stampede/dogpile** | popular key expires; N requests recompute at once | mutex/single-flight (one recomputes, others wait); probabilistic early expiration; serve stale while revalidating |
| **Hot key** | one key gets disproportionate traffic | local replica of that key; client-side cache; split key |
| **Thundering herd** | mass simultaneous requests on miss | request coalescing, backoff+jitter |

```python
# Single-flight to prevent stampede (one loader per key)
def get_with_lock(key, loader, ttl=300):
    if (v := cache.get(key)) is not None:
        return v
    if cache.set(f"lock:{key}", "1", nx=True, ex=10):  # only one wins the lock
        try:
            v = loader(); cache.set(key, v, ex=ttl); return v
        finally:
            cache.delete(f"lock:{key}")
    time.sleep(0.05)                                    # others briefly wait
    return get_with_lock(key, loader, ttl)
```

---

## 6. Redis patterns

Redis is an in-memory data-structure store used as cache, session store, queue,
rate limiter, and more.

### Common uses
| Use | How |
|-----|-----|
| **Object cache** | `SET key json EX 300` |
| **Session store** | store session blob keyed by session id |
| **Rate limiting** | `INCR` + `EXPIRE`, or token bucket |
| **Leaderboard** | Sorted Set (`ZADD`, `ZRANGE`) |
| **Distributed lock** | `SET key val NX PX 30000` (see Redlock caveats) |
| **Pub/Sub / Streams** | messaging, event fan-out |
| **Counters** | `INCR` atomic counters |

```bash
SET  task:1 '{"id":1,"title":"Ship"}' EX 300     # cache with TTL
INCR ratelimit:user:42                            # count
EXPIRE ratelimit:user:42 60                        # reset window
ZADD leaderboard 999 "player:7"                    # sorted set
SET  lock:job:5 uuid NX PX 30000                   # lock, auto-release
```

### Operational notes
- **Persistence:** RDB snapshots vs AOF log — pick per durability need (a pure
  cache may need none).
- **Eviction:** set `maxmemory` + policy (`allkeys-lru`) so it doesn't OOM.
- **Clustering:** Redis Cluster shards by hash slot for scale; Sentinel/replicas
  for HA.
- **Atomicity:** use `MULTI/EXEC` or Lua scripts for multi-step atomic ops.
- **Redis vs Memcached:** Redis has rich data structures, persistence, pub/sub;
  Memcached is simpler, multi-threaded, pure string cache. Prefer Redis unless
  you specifically want Memcached's simplicity.

---

## 7. HTTP caching

The web has caching built in via headers — use it before adding a cache server.

```mermaid
flowchart LR
    B[Browser] -->|If-None-Match: etag| S[Server]
    S -->|304 Not Modified| B
    S -->|200 + Cache-Control + ETag| B
```

### Key headers
```http
Cache-Control: public, max-age=3600, stale-while-revalidate=60
Cache-Control: private, no-cache            # revalidate each time
Cache-Control: no-store                      # never cache (sensitive data)
ETag: "a1b2c3"                               # content fingerprint
Last-Modified: Wed, 21 Oct 2025 07:28:00 GMT
Vary: Accept-Encoding, Authorization         # cache key dimensions
```

- **`max-age`** = fresh for N seconds (no server contact).
- **Validation** with `ETag`/`If-None-Match` or `Last-Modified`/`If-Modified-Since`:
  server returns **304 Not Modified** (no body) if unchanged — saves bandwidth.
- **`no-cache`** = may cache but must revalidate; **`no-store`** = don't cache at
  all (use for sensitive/authenticated responses).
- **`immutable`** + content-hashed filenames (`app.a1b2.js`) → cache forever;
  changing content changes the URL.
- **`Vary`** tells caches which request headers affect the response.

---

## 8. CDN caching

CDNs cache at edge PoPs near users. See also [scalability](./scalability-performance.md#5-cdn--edge).

```mermaid
flowchart LR
    U[User] --> Edge[Edge PoP]
    Edge -->|hit| U
    Edge -->|miss| Origin[Origin]
    Origin --> Edge
```

- **Cache static assets aggressively** with long `max-age` + content hashing.
- **Cache-key** = URL (+ selected headers/cookies via `Vary`). Keep cache keys
  small; strip tracking query params.
- **Purge/invalidation:** by URL, tag/surrogate key, or "cache everything +
  purge on deploy". Prefer versioned URLs over purges when possible.
- **Stale-while-revalidate / stale-if-error:** serve stale content while fetching
  fresh, improving resilience.
- **Cacheable API responses:** GETs with `Cache-Control` can be edge-cached;
  never cache personalized/authenticated data publicly.
- **Surrogate-Control** headers let the CDN cache differently from browsers.

---

## 9. Interview questions

**Q1. Explain cache-aside and its downsides.**
App checks cache; on miss, loads from DB and populates the cache; writes update
the DB and invalidate the key. Downsides: first request is slow (miss), data can
be stale until TTL, and hot keys can cause stampedes on expiry. It's resilient
though — a cache outage just means more DB hits.

**Q2. Write-through vs write-behind?**
Write-through writes cache and DB synchronously — always fresh but higher write
latency. Write-behind writes cache immediately and flushes to DB asynchronously
— fast writes and batching, but risk of data loss if the cache dies before
flushing.

**Q3. How do you handle cache invalidation?**
TTL (bounded staleness, simplest), explicit deletion on write, write-through
updates, versioned keys (bump version to invalidate instantly), or event-based
eviction. Usually short TTL + explicit invalidation together.

**Q4. What is a cache stampede and how do you prevent it?**
When a hot key expires, many concurrent requests recompute it simultaneously,
overloading the DB. Prevent with a mutex/single-flight (one recomputes, others
wait/serve stale), probabilistic early recomputation, or serve-stale-while-
revalidate.

**Q5. Cache penetration vs avalanche?**
Penetration: repeated requests for keys that don't exist always miss and hit the
DB (cache null results + bloom filter). Avalanche: many keys expire at once,
flooding the DB (add TTL jitter, staggered warm-up, multi-layer caching).

**Q6. Local (in-process) vs distributed cache?**
Local is fastest (no network) but each node has its own copy → inconsistency and
duplication. Distributed (Redis) is shared/consistent across nodes but adds a
network hop. Often combined: L1 local + L2 Redis.

**Q7. How does HTTP conditional caching save bandwidth?**
With ETag/Last-Modified, the client revalidates using If-None-Match/
If-Modified-Since; if unchanged the server returns 304 Not Modified with no body,
so the client reuses its cached copy — saving transfer while ensuring freshness.

**Q8. When would you use no-store vs no-cache?**
`no-store` for sensitive data that must never be persisted anywhere (e.g. bank
details). `no-cache` when caching is fine but every use must revalidate with the
server first.

**Q9. Redis vs Memcached — which and why?**
Redis for rich data structures, persistence, pub/sub, clustering, and
versatility (cache, sessions, rate limiting, queues). Memcached for a simple,
multi-threaded, pure string cache. Default to Redis unless simplicity is the goal.

**Q10. How do you choose a good TTL?**
By tolerance for staleness vs load: short TTLs (seconds) for volatile data, long
(hours/days) for stable reference data. Add jitter to avoid synchronized
expiry, and pair with explicit invalidation for correctness-critical data.

**Q11. How would you cache personalized, authenticated responses?**
Not on shared/public caches. Use `Cache-Control: private` (browser only) or a
per-user key in a distributed cache; use `Vary: Authorization`; never let a CDN
serve one user's data to another.

**Q12. What's the single highest-leverage caching decision?**
Maximizing hit ratio on the hottest, most expensive reads — usually via a
distributed cache in front of the DB with sensible TTLs and stampede protection,
plus a CDN for static assets. Even an 80–90% hit ratio dramatically cuts DB load.
