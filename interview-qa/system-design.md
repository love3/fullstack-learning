# System Design Interview Q&A

A framework for approaching system design interviews, key building blocks, and
8+ fully worked design problems: URL shortener, rate limiter, news feed, chat,
notification system, file storage, ride-sharing, and e-commerce checkout. Each
problem includes requirements, capacity estimates, high-level design, data
model, scaling, and trade-offs, with ASCII/Mermaid diagrams.

---

## Table of Contents

- [The Framework](#the-framework)
- [Estimation Cheat Sheet](#estimation-cheat-sheet)
- [Core Building Blocks](#core-building-blocks)
- [Problem 1: URL Shortener](#problem-1-url-shortener)
- [Problem 2: Distributed Rate Limiter](#problem-2-distributed-rate-limiter)
- [Problem 3: News Feed](#problem-3-news-feed)
- [Problem 4: Chat / Messaging](#problem-4-chat--messaging)
- [Problem 5: Notification System](#problem-5-notification-system)
- [Problem 6: File Storage (Dropbox-like)](#problem-6-file-storage-dropbox-like)
- [Problem 7: Ride-Sharing (Uber-like)](#problem-7-ride-sharing-uber-like)
- [Problem 8: E-commerce Checkout](#problem-8-e-commerce-checkout)

---

## The Framework

A repeatable structure for any design interview (aim to spend time roughly as
below in a 45-min interview):

1. **Clarify requirements (5 min)**
   - *Functional* — what the system must do (features).
   - *Non-functional* — scale, latency, availability, consistency, durability.
   - Define scope explicitly; state assumptions.
2. **Estimate scale (5 min)** — users, QPS (read/write), storage, bandwidth.
3. **API design** — the key endpoints/contracts.
4. **Data model** — entities, relationships, storage choice.
5. **High-level design (10 min)** — draw boxes: clients, LB, services, DB,
   cache, queue. Show the request flow.
6. **Deep dive (10 min)** — the interesting/hard component (the crux).
7. **Scale & bottlenecks (5 min)** — caching, sharding, replication, async.
8. **Trade-offs & wrap-up (5 min)** — justify choices, discuss failure modes.

**Tips:** think out loud, drive the conversation, state trade-offs, and there's
no single "right" answer — reasoning matters more than the final diagram.

---

## Estimation Cheat Sheet

| Quantity | Value |
|----------|-------|
| Seconds/day | ~86,400 (~10^5) |
| 1 million writes/day | ~12 writes/sec |
| Read:write ratio (typical social) | 100:1 or higher |
| Char / int | 1 / 4 bytes |
| UUID | 16 bytes |
| Typical row overhead | ~100 bytes–1 KB |
| SSD read latency | ~100 µs |
| Network round trip (same DC) | ~0.5 ms |
| Cross-region round trip | ~50–150 ms |

**Latency numbers every engineer should know:** L1 ~1ns, RAM ~100ns, SSD ~100µs,
disk seek ~10ms, same-DC RTT ~0.5ms, sending 1MB over network ~10ms.

**Availability:** 99.9% = ~8.7h/yr down; 99.99% = ~52 min/yr; 99.999% = ~5
min/yr.

---

## Core Building Blocks

```
Client → DNS → CDN → Load Balancer → API Gateway
   → [Stateless App Servers] → Cache (Redis) ↘
                              → Database (primary + replicas)
                              → Message Queue → Workers
                              → Object Store (S3) / Search (Elasticsearch)
```

- **Load balancer** — distribute traffic, health checks, TLS termination.
- **Stateless services** — scale horizontally; store session in Redis/token.
- **Cache** — reduce DB load and latency (cache-aside).
- **Database** — SQL for relations/transactions; NoSQL for scale/flexibility.
- **Replication** — HA + read scaling; **sharding** — write scaling.
- **Message queue** — decouple, buffer, async processing.
- **CDN** — serve static/media close to users.
- **Object storage** — large blobs (images, files, video).

---

## Problem 1: URL Shortener

Design a service like bit.ly that maps long URLs to short codes.

### Requirements

- **Functional:** create short URL from long URL; redirect short→long; optional
  custom alias, expiration, analytics.
- **Non-functional:** highly available, low-latency redirects, read-heavy,
  scalable, short codes not guessable (optional).

### Estimation

- 100M new URLs/day → ~1,160 writes/sec.
- Read:write ~100:1 → ~116,000 reads/sec.
- 5-year storage: 100M × 365 × 5 ≈ 182B records × ~500 bytes ≈ **~90 TB**.
- Short code length: base62 (`[a-zA-Z0-9]`), 7 chars → 62^7 ≈ 3.5 trillion — plenty.

### API

```
POST /shorten { long_url, custom_alias?, expiry? } -> { short_url }
GET  /{code}  -> 301/302 redirect to long_url
GET  /{code}/stats -> analytics
```

### Data Model

```
url_mappings
  short_code   VARCHAR(7)  PRIMARY KEY
  long_url     TEXT
  user_id      BIGINT
  created_at   TIMESTAMP
  expires_at   TIMESTAMP NULL
  click_count  BIGINT
```

Use a KV store (DynamoDB/Cassandra) or sharded SQL keyed by `short_code`.

### Code Generation

- **Counter + base62:** a distributed counter (e.g., ranges handed out by
  Zookeeper/Redis or a per-node offset) → encode to base62. Guarantees
  uniqueness, no collisions.
- **Hash (MD5/SHA) + take first 7 chars:** simple, but collisions require
  retry/check.
- **Custom alias:** check-and-set uniqueness.

### High-Level Design

```
           +-----------+       +-----------+
Client --> |   CDN     | --->  |    LB     |
           +-----------+       +-----+-----+
                                     |
                     +---------------+---------------+
                     |                               |
              +------v------+                 +------v------+
              | Write Svc   |                 | Redirect Svc|
              | (shorten)   |                 | (302)       |
              +------+------+                 +------+------+
                     |                               |
                     |         +-----------+         |
                     +-------> |   Redis   | <-------+  (cache hot codes)
                     |         +-----------+         |
              +------v-------------------------------v------+
              |        Key-Value Store (sharded)           |
              +--------------------------------------------+
```

### Scaling & Trade-offs

- **Reads dominate** → aggressive caching (Redis, CDN); redirect from cache in
  ~1ms.
- **301 (permanent) vs 302 (temporary):** 301 is cached by browsers (fewer hits,
  but you lose analytics and can't change mapping); 302 keeps control/analytics.
  Usually **302**.
- Analytics via async event stream (Kafka) to avoid slowing redirects.
- Sharding by `short_code` hash spreads load evenly.

---

## Problem 2: Distributed Rate Limiter

Limit each client to N requests per time window across a fleet of servers.

### Requirements

- Limit by API key/user/IP; e.g., 100 req/min.
- Low latency, accurate, distributed (shared across instances), fail-open vs.
  fail-closed policy, return `429` + `Retry-After`.

### Algorithms

| Algorithm | Behavior | Notes |
|-----------|----------|-------|
| Fixed window | Counter per window | Simple; 2x burst at boundaries |
| Sliding window log | Timestamps in a set | Accurate; more memory |
| Sliding window counter | Weighted prev+current window | Good balance |
| **Token bucket** | Tokens refill at rate; allow bursts | Most popular |
| Leaky bucket | Constant output rate | Smooths traffic |

### Token Bucket (Redis)

```
key = ratelimit:{user}
tokens, last_refill stored in a Redis hash
on request (atomic Lua script):
  refill = (now - last_refill) * rate
  tokens = min(capacity, tokens + refill)
  if tokens >= 1: tokens -= 1 -> ALLOW
  else -> DENY (429)
```

Use a **Lua script** so the check-and-decrement is atomic (avoids races across
instances).

### High-Level Design

```
Client --> API Gateway / Middleware --> [Rate Limiter check -> Redis]
                                           |             |
                                        ALLOW           DENY -> 429
                                           v
                                     Backend service
```

- Redis (single logical store, replicated/clustered) holds shared counters.
- Rate-limit logic in a gateway/middleware so it's centralized.

### Trade-offs

- **Local vs. centralized counting:** local (per-node) is fast but inaccurate;
  centralized (Redis) is accurate but adds a network hop — mitigate with local
  caching + approximate sync.
- **Fail-open** (allow on Redis outage — availability) vs. **fail-closed**
  (deny — protection). Choose per risk.
- Sharding counters by key spreads Redis load.

---

## Problem 3: News Feed

Design a social feed (Facebook/Twitter timeline).

### Requirements

- **Functional:** post content; view a feed of posts from people you follow,
  ranked (chronological or relevance); like/comment.
- **Non-functional:** low feed-load latency, read-heavy, eventual consistency
  acceptable, scale to celebrities with millions of followers.

### Estimation

- 500M DAU, each opens feed ~10×/day → ~5B feed reads/day → ~58K reads/sec
  (peak much higher).
- Average user follows ~200; posts ~1M/day writes.

### Core Design Decision: Fan-out

- **Fan-out on write (push):** when a user posts, push the post ID into every
  follower's precomputed feed (in Redis). Fast reads, expensive/wasteful writes;
  terrible for **celebrities** (millions of writes per post).
- **Fan-out on read (pull):** build the feed at read time by querying posts from
  followees. Cheap writes, expensive reads.
- **Hybrid (recommended):** push for normal users; **pull for celebrities** —
  merge precomputed feed with celebrity posts fetched at read time.

### Data Model

```
users(id, name, ...)
follows(follower_id, followee_id)          -- graph
posts(id, author_id, content, created_at)
feed_cache: Redis list per user -> [post_id, post_id, ...]
```

### High-Level Design

```mermaid
flowchart LR
  U[User posts] --> W[Post Service] --> P[(Posts DB)]
  W --> FO[Fan-out Service] --> Q[(Message Queue)]
  Q --> WK[Workers] --> FC[(Redis Feed Cache)]
  R[User loads feed] --> FS[Feed Service]
  FS --> FC
  FS --> CEL[Pull celebrity posts]
  FS --> RANK[Ranking] --> R
```

### Scaling & Trade-offs

- Feed stored as post IDs in Redis; hydrate post content from cache/DB on read.
- **Ranking:** chronological is simplest; ML relevance ranking adds complexity.
- Pagination via cursor (post ID/timestamp).
- Trade-off: hybrid fan-out balances write amplification vs. read latency.
- Eventual consistency: a post may appear in feeds with slight delay — fine.

---

## Problem 4: Chat / Messaging

Design a real-time 1:1 and group chat (WhatsApp/Slack-like).

### Requirements

- **Functional:** send/receive messages in real time, 1:1 and group, online
  presence, delivery/read receipts, message history, offline delivery.
- **Non-functional:** low latency, high availability, ordered delivery per
  conversation, durable, huge concurrent connections.

### Connection Model

- Persistent **WebSocket** connections between clients and servers for real-time
  push (fallback: long polling/SSE).
- **Connection/session service** tracks which server holds each user's socket
  (in Redis).

### High-Level Design

```
                 +---------------------+
Client A <=WS=>  |  Chat Server 1      |
                 +----------+----------+
                            |  (user->server map in Redis)
                 +----------v----------+   +-------------------+
                 |   Message Service   |-->| Message Store     |
                 |  (persist + route)  |   | (Cassandra)       |
                 +----------+----------+   +-------------------+
                            |
                 +----------v----------+
Client B <=WS=>  |  Chat Server 2      |
                 +---------------------+
```

Flow: A sends message → its chat server persists it → looks up B's server via
Redis → routes to B's socket (or via a pub/sub bus like Redis/Kafka between
servers) → if B offline, store and push a notification.

### Data Model

```
messages
  message_id  (time-ordered, e.g., Snowflake ID)
  conversation_id  (partition key)
  sender_id
  content
  created_at
  status (sent/delivered/read)
PRIMARY KEY ((conversation_id), message_id)   -- Cassandra: partition by convo
```

Time-ordered IDs give per-conversation ordering; partitioning by
`conversation_id` colocates a conversation's messages.

### Scaling & Trade-offs

- **Cassandra** fits the write-heavy, time-series, high-availability access
  pattern; single-partition reads for a conversation's history.
- Inter-server routing via a **pub/sub** layer (Redis/Kafka) so any server can
  reach any user.
- Group chat: fan-out message to all members' sockets; large groups may use
  fan-out-on-read.
- Delivery receipts and offline queueing add state; presence via heartbeats +
  TTL keys in Redis.
- Trade-off: WebSockets are stateful → need sticky routing and graceful
  connection migration on deploys.

---

## Problem 5: Notification System

Design a service that sends push, email, and SMS notifications at scale.

### Requirements

- **Functional:** send notifications via multiple channels (push/email/SMS);
  templates; user preferences/opt-out; scheduling; retries.
- **Non-functional:** high throughput, reliable (at-least-once), no duplicate
  spam (dedup), prioritization, third-party provider integration.

### High-Level Design

```mermaid
flowchart LR
  S[Services / triggers] --> API[Notification API]
  API --> Q[(Message Queue)]
  Q --> WK[Workers]
  WK --> PREF[Preference + rate check]
  PREF --> PUSH[Push adapter -> APNs/FCM]
  PREF --> EMAIL[Email adapter -> SES/SendGrid]
  PREF --> SMS[SMS adapter -> Twilio]
  WK --> DLQ[(Dead-letter queue)]
```

### Flow

1. A service calls the Notification API (or emits an event).
2. Request enqueued; workers pull, apply **user preferences** and rate limits.
3. Channel-specific adapters call third-party providers (APNs/FCM, SES, Twilio).
4. **Retries with backoff**; failures after N attempts → DLQ + alert.
5. Track status; **idempotency key** to avoid duplicate sends.

### Data Model

```
notifications(id, user_id, channel, template_id, payload, status, created_at)
user_preferences(user_id, channel, enabled, quiet_hours)
templates(id, channel, subject, body)
```

### Scaling & Trade-offs

- **Queue decouples** producers from slow/unreliable providers and absorbs
  spikes.
- Separate queues/priorities (transactional OTP vs. marketing).
- **At-least-once + idempotency** → reliable without duplicate delivery.
- Rate-limit per provider to respect quotas; batch where possible.
- Trade-off: exactly-once is impractical across third parties; use dedup keys.

---

## Problem 6: File Storage (Dropbox-like)

Design a file sync and sharing service.

### Requirements

- **Functional:** upload/download files, sync across devices, share, version
  history.
- **Non-functional:** durable, available, handles large files, bandwidth-
  efficient sync, consistent across devices.

### Key Ideas

- Store file **blobs** in object storage (S3); store **metadata** in a database.
- **Chunking:** split files into fixed-size chunks (e.g., 4 MB). Only changed
  chunks are re-uploaded (delta sync) → bandwidth efficiency + dedup via chunk
  hashes.
- **Deduplication:** identical chunks (by hash) stored once.

### High-Level Design

```
Client (watcher) --> Upload Service --> Object Store (S3) [chunks]
        |                    |
        |                    v
        |            Metadata Service --> Metadata DB (files, chunks, versions)
        |                    |
        v                    v
   Sync Service <---- Notification (which devices to update)
```

### Data Model

```
files(id, owner_id, name, path, size, latest_version)
file_versions(file_id, version, created_at)
chunks(chunk_hash, size, storage_url)
file_chunks(file_id, version, chunk_index, chunk_hash)  -- ordered chunk list
```

### Flow

1. Client detects change, computes chunk hashes, asks server which chunks are
   missing.
2. Uploads only missing chunks to object storage (often via presigned URLs
   direct to S3).
3. Metadata service records the new version's chunk list.
4. Notification service tells other devices to sync the diff.

### Scaling & Trade-offs

- **Object storage** provides cheap, durable (11 9s), effectively infinite blob
  storage; metadata DB stays small.
- **CDN** for downloads; presigned URLs offload bandwidth from app servers.
- Conflict resolution for concurrent edits (versioning, "conflicted copy").
- Trade-off: chunking adds metadata complexity but massively reduces bandwidth.

---

## Problem 7: Ride-Sharing (Uber-like)

Design matching of riders to nearby drivers.

### Requirements

- **Functional:** riders request rides; match to nearby available drivers;
  live location tracking; trip lifecycle; fare/ETA.
- **Non-functional:** low-latency matching, real-time location updates, high
  availability, geo-scale.

### The Crux: Geospatial Indexing

- Drivers continuously report location (every few seconds).
- Index driver locations by geospatial buckets: **geohash**, **QuadTree**, or
  Uber's **H3** hexagonal grid; or Redis `GEOADD`/`GEOSEARCH`.
- To match: query drivers within radius of the rider's cell + neighbors.

### High-Level Design

```mermaid
flowchart LR
  D[Driver app] -->|location every 4s| LOC[Location Service] --> GEO[(Redis Geo / QuadTree)]
  R[Rider app] --> REQ[Ride Request Service]
  REQ --> MATCH[Matching Service]
  MATCH --> GEO
  MATCH --> DISPATCH[Dispatch -> notify drivers]
  DISPATCH --> TRIP[Trip Service] --> DB[(Trips DB)]
```

### Data Model

```
drivers(id, status, current_geohash, updated_at)     -- hot data in Redis
trips(id, rider_id, driver_id, status, start, end, fare, path)
locations: Redis GEO set keyed by city/region
```

### Flow

1. Drivers stream location → Location Service updates the geo index (Redis, in
   memory for speed).
2. Rider requests → Matching Service finds nearby available drivers (geo query),
   ranks by ETA, dispatches offers.
3. On accept → Trip Service manages state machine (requested → accepted →
   ongoing → completed).

### Scaling & Trade-offs

- **Partition by geography** (city/region) — rides are local; shard state
  regionally.
- Location updates are huge write volume → keep in memory (Redis), persist trips
  durably.
- **WebSockets** for live tracking to rider/driver apps.
- Trade-off: matching accuracy vs. speed (search radius); consistency of driver
  status (a driver might accept two requests — use locks/atomic status update).

---

## Problem 8: E-commerce Checkout

Design the checkout/order flow with inventory and payments.

### Requirements

- **Functional:** cart, place order, reserve inventory, process payment, confirm
  order, handle failures.
- **Non-functional:** **strong consistency for money & inventory** (no
  overselling, no double charge), reliable, scalable, idempotent.

### High-Level Design

```
Client --> Order Service --> [Inventory Service]  (reserve stock)
                          --> [Payment Service]    (charge, idempotent)
                          --> [Order DB]           (order record)
                          --> [Message Queue]      (async: email, fulfillment)
```

### The Hard Parts

- **Preventing oversell:** reserve inventory atomically. Options: DB transaction
  with row locking / conditional update (`UPDATE ... SET qty=qty-1 WHERE qty>0`),
  or a reservation with TTL that releases if payment fails/times out.
- **Idempotent payments:** client sends an **idempotency key**; the payment
  service dedups so retries don't double-charge.
- **Distributed transaction:** order → reserve inventory → charge payment spans
  services. Use the **Saga pattern**:

```
Reserve inventory  --(ok)-->  Charge payment  --(ok)-->  Confirm order
       |  (fail)                    |  (fail)
       v                            v
   abort order            release inventory (compensating action)
```

### Data Model

```
orders(id, user_id, status, total, idempotency_key, created_at)
order_items(order_id, product_id, qty, price)
inventory(product_id, available, reserved)
payments(id, order_id, provider_ref, status, idempotency_key)
```

Order `status`: `PENDING → RESERVED → PAID → CONFIRMED` (or `FAILED`/`CANCELLED`).

### Scaling & Trade-offs

- **Strong consistency** for inventory/payment (SQL transactions), **eventual**
  for downstream (email, analytics, recommendations) via queue.
- **Sagas** trade atomicity for availability across services, with compensations
  to maintain integrity.
- Handle payment webhooks asynchronously and idempotently.
- Trade-off: reservation TTL length — too short frustrates users, too long locks
  stock. Overselling risk vs. conversion.

---

## Closing Notes for the Interview

- **There is no single right answer** — justify decisions against requirements.
- **Start simple, then scale** — get a working design, then add caching,
  sharding, queues as bottlenecks demand.
- **Always name the trade-offs** (consistency vs. availability, latency vs.
  cost, read vs. write optimization).
- **Know your numbers** — rough capacity estimates show engineering maturity.
- **Drive the conversation** and manage time across the framework's phases.
