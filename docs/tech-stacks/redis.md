# Redis — Zero to Hero

## What It Is & Why Use It

**Redis** (REmote DIctionary Server) is an open-source, in-memory **data structure store** used as a database, cache, message broker, and streaming engine. Because it keeps data in RAM, it delivers sub-millisecond latency and extremely high throughput.

- **In-memory**: data lives in RAM (optionally persisted to disk) → blazing fast.
- **Rich data structures**: strings, hashes, lists, sets, sorted sets, streams, bitmaps, HyperLogLog, geospatial, and more.
- **Single-threaded command execution**: commands are atomic; no locking needed.
- **Versatile**: caching, sessions, rate limiting, leaderboards, queues, pub/sub, distributed locks, real-time analytics.

### When to Use Redis

| Use Redis for... | Not ideal for... |
|------------------|------------------|
| Caching (reduce DB load) | Primary system-of-record for large datasets |
| Session storage | Complex queries / joins (use SQL) |
| Rate limiting, counters | Data larger than available RAM (mostly) |
| Leaderboards (sorted sets) | Strong relational integrity |
| Queues, pub/sub, streams | Long-term analytical storage |
| Distributed locks | |

### Where It Fits

```
[ App server ] ──▶ Redis (cache / session / queue)  ──miss──▶ [ Primary DB ]
                    ▲
                    └─ pub/sub & streams for real-time features
```

Redis usually sits **beside** your primary database as a fast cache/coordination layer.

---

## Installation / Quick Start

### macOS

```bash
brew install redis
brew services start redis        # run as a background service
redis-cli                        # interactive client
redis-cli ping                   # -> PONG
```

### Linux (Ubuntu)

```bash
sudo apt update
sudo apt install redis-server
sudo systemctl start redis-server
sudo systemctl enable redis-server
redis-cli ping
```

### Docker

```bash
docker run --name redis -p 6379:6379 -d redis:7
docker exec -it redis redis-cli
```

### First commands

```bash
redis-cli
127.0.0.1:6379> SET greeting "hello"
OK
127.0.0.1:6379> GET greeting
"hello"
127.0.0.1:6379> DEL greeting
(integer) 1
```

---

## Core Data Structures

### 1. Strings (also numbers/binary, up to 512 MB)

```bash
SET user:1:name "Alice"
GET user:1:name
SET counter 10
INCR counter                 # 11 (atomic increment)
INCRBY counter 5             # 16
DECR counter                 # 15
APPEND user:1:name " Smith"
SETEX session:abc 3600 "data"   # set with 3600s TTL
SETNX lock:job "1"           # set only if not exists (basis of locks)
MSET k1 v1 k2 v2             # set multiple
MGET k1 k2
```

### 2. Hashes (objects/field-value maps)

```bash
HSET user:1 name "Alice" age 30 email "a@x.com"
HGET user:1 name             # "Alice"
HGETALL user:1               # all fields
HINCRBY user:1 age 1         # 31
HDEL user:1 email
HEXISTS user:1 name          # 1
```
Great for storing objects compactly (one key per entity).

### 3. Lists (ordered, linked list — queues/stacks)

```bash
LPUSH queue "job1"           # push to head
RPUSH queue "job2"           # push to tail
LRANGE queue 0 -1            # all elements
LPOP queue                   # pop from head
RPOP queue
BLPOP queue 5                # blocking pop (wait up to 5s) — for worker queues
LLEN queue
```

### 4. Sets (unordered, unique members)

```bash
SADD tags "sql" "redis" "sql"   # duplicates ignored
SMEMBERS tags
SISMEMBER tags "redis"          # 1
SCARD tags                      # count
SADD a 1 2 3 ; SADD b 2 3 4
SINTER a b                      # {2,3} intersection
SUNION a b                      # union
SDIFF a b                       # difference
```

### 5. Sorted Sets (unique members ordered by score — leaderboards)

```bash
ZADD leaderboard 100 "alice" 250 "bob" 175 "carol"
ZRANGE leaderboard 0 -1 WITHSCORES        # ascending
ZREVRANGE leaderboard 0 2 WITHSCORES      # top 3 descending
ZRANK leaderboard "alice"                 # position (asc)
ZSCORE leaderboard "bob"                  # 250
ZINCRBY leaderboard 50 "alice"            # add to score
ZRANGEBYSCORE leaderboard 150 300         # score range
```

### 6. Other structures

```bash
# Bitmaps — track flags per user id (e.g., daily active users)
SETBIT active:2024-01-01 123 1
BITCOUNT active:2024-01-01

# HyperLogLog — approximate unique counts, tiny memory
PFADD visitors "user1" "user2"
PFCOUNT visitors

# Geospatial
GEOADD cities 13.361 38.115 "Palermo"
GEODIST cities "Palermo" "Catania" km

# Streams — append-only log (event sourcing, messaging)
XADD events * type click user 42
XREAD COUNT 10 STREAMS events 0
```

---

## Key Expiration (TTL)

```bash
SET session:abc "data"
EXPIRE session:abc 3600      # expire in 3600s
TTL session:abc              # remaining seconds (-1 no expiry, -2 gone)
PERSIST session:abc          # remove expiry
SET k v EX 60                # set + expire in one call
SET k v PX 60000             # milliseconds
```

Expiration is fundamental for caches and sessions. Redis removes expired keys lazily (on access) and via a background sampler.

---

## Common Patterns

### 1. Caching (cache-aside)

```python
import redis, json
r = redis.Redis(host="localhost", port=6379, decode_responses=True)

def get_user(user_id):
    key = f"user:{user_id}"
    cached = r.get(key)
    if cached:
        return json.loads(cached)          # cache hit
    user = db_fetch_user(user_id)          # cache miss -> DB
    r.set(key, json.dumps(user), ex=300)   # cache for 5 min
    return user

# Invalidate on update
def update_user(user_id, data):
    db_update_user(user_id, data)
    r.delete(f"user:{user_id}")            # or r.set with new value
```

### 2. Rate limiting (fixed window)

```python
def is_allowed(user_id, limit=100, window=60):
    key = f"rate:{user_id}"
    count = r.incr(key)
    if count == 1:
        r.expire(key, window)              # set TTL on first hit
    return count <= limit
```

### 3. Distributed lock (SET NX with expiry)

```bash
SET lock:resource "owner-token" NX EX 30   # acquire only if absent, auto-expire 30s
# release safely with a Lua script that checks the token before DEL
```
For production, use the Redlock algorithm or a library (redis-py `Lock`, `redlock`).

### 4. Session store

```python
# Store session data as a hash with TTL
r.hset("session:abc", mapping={"user_id": "1", "role": "admin"})
r.expire("session:abc", 1800)
```

### 5. Pub/Sub (fire-and-forget messaging)

```bash
# Terminal 1 (subscriber)
SUBSCRIBE news
# Terminal 2 (publisher)
PUBLISH news "breaking story"
```

### 6. Reliable queues / streams
Use Lists (`BRPOPLPUSH`) for simple queues, or **Streams** (`XADD`/`XREADGROUP` with consumer groups) for reliable, acknowledged processing. Libraries: **BullMQ** (Node), **Celery**/**RQ**/**ARQ** (Python).

---

## Transactions & Atomicity

Redis commands are individually atomic (single-threaded). For grouping:

```bash
MULTI                # begin transaction (queue commands)
INCR counter
INCR counter
EXEC                 # execute atomically (or DISCARD to cancel)
```

`MULTI/EXEC` queues commands and runs them atomically, but it is **not** rollback-on-error like SQL. Use `WATCH key` for optimistic locking (compare-and-set):

```bash
WATCH balance
val = GET balance
MULTI
SET balance <new>
EXEC          # fails (nil) if 'balance' changed since WATCH -> retry
```

### Lua scripting (atomic server-side logic)

```bash
EVAL "return redis.call('INCRBY', KEYS[1], ARGV[1])" 1 counter 5
```
Lua scripts run atomically — perfect for complex atomic operations (like safe lock release).

---

## Persistence

Redis is in-memory but can persist to disk:

- **RDB (snapshotting)**: point-in-time binary dumps at intervals. Compact, fast restart, but can lose data since the last snapshot.
  ```
  save 900 1        # snapshot if >=1 key changed in 900s
  save 300 10
  ```
- **AOF (Append Only File)**: logs every write operation; replay on restart. More durable, larger files.
  ```
  appendonly yes
  appendfsync everysec   # fsync every second (good balance)
  ```
- **Both**: recommended for production — AOF for durability, RDB for fast restarts/backups.
- **None**: pure cache use case (data can be regenerated).

```bash
BGSAVE           # trigger a background RDB snapshot
BGREWRITEAOF     # compact the AOF
LASTSAVE         # timestamp of last successful save
```

### Eviction policies (when maxmemory is reached)

```
maxmemory 2gb
maxmemory-policy allkeys-lru   # evict least-recently-used keys
```
Policies: `noeviction` (errors on write), `allkeys-lru`, `allkeys-lfu`, `volatile-lru`, `volatile-ttl`, `allkeys-random`, etc. Use LRU/LFU for caches.

---

## Replication, HA & Scaling

### Replication
Primary-replica (leader-follower): replicas copy the primary asynchronously; used for read scaling and redundancy.
```bash
REPLICAOF primary-host 6379    # make this node a replica
```

### High availability — Redis Sentinel
Sentinel monitors instances, performs automatic failover (promotes a replica if the primary dies), and provides service discovery for clients.

### Horizontal scaling — Redis Cluster
Shards data across nodes using **hash slots** (16384 slots). Each node owns a subset of slots; keys map to slots via CRC16. Provides sharding + replication + failover.
```bash
CLUSTER INFO
CLUSTER NODES
# Use hash tags {user123} to keep related keys on the same slot for multi-key ops
```

### Scaling strategy
1. Right-size memory & use eviction for caches.
2. Add replicas for read scaling; Sentinel for HA.
3. Use Redis Cluster when data or throughput exceeds one node.
4. Pipeline commands to cut round trips.

---

## Performance

- **Pipelining**: send multiple commands without waiting for each reply → huge throughput gain.
  ```python
  pipe = r.pipeline()
  for i in range(1000): pipe.set(f"k{i}", i)
  pipe.execute()
  ```
- Avoid `KEYS *` in production (O(N), blocks) — use `SCAN` (cursor-based, non-blocking).
- Keep values reasonably small; beware large keys/collections ("big keys") that block on access/deletion (use `UNLINK` for async delete).
- Use appropriate data structures (hash for objects, sorted set for ranked data).
- Monitor with `INFO`, `SLOWLOG GET`, `redis-cli --latency`, `MEMORY USAGE key`.

---

## Best Practices

- Use consistent, namespaced key naming: `type:id:field` (e.g., `user:42:profile`).
- Always set TTLs on cache/session keys to avoid unbounded memory growth.
- Choose an eviction policy for cache workloads (`allkeys-lru`/`lfu`).
- Enable persistence (AOF + RDB) if data matters; pure cache can skip it.
- Use `SCAN` not `KEYS`; use `UNLINK` not `DEL` for big keys.
- Pipeline batches; use Lua for atomic multi-step logic.
- Secure Redis: bind to private interfaces, require a password (`requirepass`), use TLS, never expose port 6379 publicly.
- Plan for failover (Sentinel/Cluster) in production.
- Monitor memory, hit ratio (`keyspace_hits`/`keyspace_misses`), and evictions.

## Common Pitfalls

- Exposing Redis to the internet without auth (a common breach vector).
- `KEYS *` on large datasets blocking the server.
- No TTLs → memory fills up and evictions/OOM occur.
- Treating Redis as a durable primary database without persistence/replication.
- Storing huge values or unbounded collections in a single key.
- Assuming `MULTI/EXEC` rolls back on error (it doesn't).
- Ignoring that replication is async → possible small data loss on failover.
- Cache stampede: many misses hitting the DB at once (mitigate with locks, jittered TTL, or request coalescing).

---

## Cheat Sheet

```bash
# Strings / numbers
SET k v [EX secs] [NX] ; GET k ; INCR k ; INCRBY k n ; MSET/MGET
# Hashes
HSET k f v ; HGET k f ; HGETALL k ; HDEL k f ; HINCRBY k f n
# Lists
LPUSH/RPUSH k v ; LPOP/RPOP k ; LRANGE k 0 -1 ; BLPOP k timeout
# Sets
SADD k m ; SMEMBERS k ; SISMEMBER k m ; SINTER/SUNION/SDIFF
# Sorted sets
ZADD k score m ; ZRANGE k 0 -1 WITHSCORES ; ZREVRANGE ; ZRANK ; ZINCRBY
# Keys / TTL
DEL/UNLINK k ; EXISTS k ; EXPIRE k s ; TTL k ; SCAN cursor ; TYPE k
# Transactions / scripting
MULTI ; ... ; EXEC ; WATCH k ; EVAL "..." numkeys k args
# Persistence / admin
BGSAVE ; BGREWRITEAOF ; INFO ; DBSIZE ; FLUSHDB ; CONFIG GET maxmemory
# Pub/Sub
SUBSCRIBE ch ; PUBLISH ch msg
# Cluster / replication
REPLICAOF host port ; CLUSTER INFO ; CLUSTER NODES
```

---

## Interview Questions

**1. What is Redis and why is it so fast?**
Redis is an in-memory data structure store. It's fast because data resides in RAM (no disk I/O per operation), it uses efficient data structures, and command execution is single-threaded (no lock contention), yielding sub-millisecond latency and high throughput.

**2. Is Redis single-threaded? How does it handle concurrency?**
Core command execution is single-threaded, so each command runs atomically without locks. It handles many clients via non-blocking I/O multiplexing. Newer versions use additional threads for I/O and background tasks (persistence, big-key deletion), but the command execution model remains effectively serial.

**3. Name the main Redis data structures and a use case for each.**
Strings (caching, counters), Hashes (objects/entities), Lists (queues/stacks), Sets (unique membership, tags), Sorted Sets (leaderboards, priority queues), Bitmaps (flags/DAU), HyperLogLog (approximate unique counts), Streams (event logs/messaging), Geospatial (location queries).

**4. How does Redis persistence work (RDB vs AOF)?**
RDB takes periodic point-in-time snapshots (compact, fast restart, may lose recent writes). AOF logs every write and replays it on restart (more durable, larger, configurable fsync). Production often enables both: AOF for durability, RDB for fast restart/backups.

**5. What eviction policies does Redis support?**
When `maxmemory` is hit: `noeviction` (reject writes), `allkeys-lru`/`allkeys-lfu` (evict least recently/frequently used across all keys), `volatile-lru`/`volatile-lfu`/`volatile-ttl` (only keys with TTL), and random variants. Caches typically use `allkeys-lru` or `allkeys-lfu`.

**6. How do you implement caching with Redis?**
Cache-aside: on read, check Redis; on hit return it; on miss fetch from the DB, store in Redis with a TTL, and return. On writes, invalidate or update the cached key. This reduces database load and latency.

**7. How do you implement a distributed lock?**
Use `SET key token NX EX ttl` to acquire the lock only if absent, with an expiry to prevent deadlocks. Release it with a Lua script that deletes the key only if the token matches (so you don't release someone else's lock). For robustness across nodes, use the Redlock algorithm/library.

**8. What are MULTI/EXEC and WATCH?**
`MULTI`/`EXEC` queue commands and execute them atomically as a transaction. `WATCH` enables optimistic locking: if a watched key changes before `EXEC`, the transaction aborts, letting you retry (compare-and-set). Note there's no SQL-style rollback on individual command errors.

**9. What is the difference between Redis Sentinel and Redis Cluster?**
Sentinel provides high availability for a single primary-replica setup: it monitors nodes and performs automatic failover and service discovery. Cluster provides horizontal scaling by sharding data across multiple primaries (via 16384 hash slots) plus replication and failover per shard.

**10. Why avoid `KEYS *` in production?**
`KEYS` scans the entire keyspace in one blocking O(N) operation, freezing the single-threaded server on large datasets. Use `SCAN`, which iterates incrementally with a cursor without blocking.

**11. What is pipelining and why use it?**
Pipelining sends multiple commands to the server without waiting for each individual reply, then reads all responses. It drastically reduces network round-trip overhead and boosts throughput for bulk operations.

**12. How does key expiration work?**
You set a TTL (`EXPIRE`/`SET ... EX`). Redis removes expired keys both lazily (when a key is accessed) and proactively via a background process that samples keys with TTLs. `TTL` returns remaining time; `PERSIST` removes expiry.

**13. What is a cache stampede and how do you prevent it?**
When a popular key expires, many concurrent requests miss and hammer the database simultaneously. Mitigations: use a lock/mutex so only one request repopulates the cache, add random jitter to TTLs, serve stale-while-revalidate, or pre-warm the cache.

**14. Can Redis be used as a primary database?**
Yes for suitable workloads (with persistence and replication enabled), but it's constrained by RAM, lacks rich querying/joins, and is best when the working set fits in memory. Most architectures use Redis as a cache/coordination layer alongside a disk-based primary database.

**15. How do you secure a Redis deployment?**
Bind to private/localhost interfaces, require authentication (`requirepass` or ACL users), enable TLS, disable/rename dangerous commands, run behind a firewall/VPC, and never expose port 6379 to the public internet. Use ACLs (Redis 6+) for least-privilege access.
