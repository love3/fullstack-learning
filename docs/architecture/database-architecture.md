# Database Architecture

> Choosing and structuring data stores: SQL vs NoSQL, schema design, indexing,
> replication, sharding, consistency theory, transactions, and event
> sourcing/CQRS.

---

## Table of contents
1. [SQL vs NoSQL selection](#1-sql-vs-nosql-selection)
2. [Normalization vs denormalization](#2-normalization-vs-denormalization)
3. [Indexing strategy](#3-indexing-strategy)
4. [Transactions & isolation](#4-transactions--isolation)
5. [Replication](#5-replication)
6. [Sharding & partitioning](#6-sharding--partitioning)
7. [CAP / PACELC](#7-cappacelc)
8. [Event sourcing & CQRS](#8-event-sourcing--cqrs)
9. [Practical selection guide](#9-practical-selection-guide)
10. [Interview questions](#10-interview-questions)

---

## 1. SQL vs NoSQL selection

```mermaid
flowchart TD
    Q1{Structured, relational data<br/>with strong consistency needs?} -->|yes| SQL[Relational: Postgres/MySQL]
    Q1 -->|no| Q2{Access pattern?}
    Q2 -->|key lookups, huge scale| KV[Key-Value: Redis/DynamoDB]
    Q2 -->|flexible/nested docs| Doc[Document: MongoDB]
    Q2 -->|wide, write-heavy time series| Col[Wide-column: Cassandra]
    Q2 -->|relationships/traversals| Graph[Graph: Neo4j]
```

| Type | Model | Strengths | Examples |
|------|-------|-----------|----------|
| **Relational** | tables, rows, joins, schema | ACID, joins, ad-hoc queries, integrity | PostgreSQL, MySQL |
| **Key-Value** | key → blob | simple, ultra-fast, scalable | Redis, DynamoDB |
| **Document** | JSON documents | flexible schema, nested data | MongoDB, Couchbase |
| **Wide-column** | rows with dynamic columns | massive write throughput, TS data | Cassandra, HBase, Bigtable |
| **Graph** | nodes + edges | relationship traversal | Neo4j, Neptune |
| **Search** | inverted index | full-text, relevance | Elasticsearch, OpenSearch |
| **Time-series** | timestamped points | metrics, downsampling | InfluxDB, TimescaleDB |

### How to choose
- **Default to relational (Postgres).** It's flexible, supports JSON columns,
  and ACID — good for most apps. Reach for NoSQL for a *specific* reason.
- **NoSQL when:** you need horizontal write scale beyond one node, flexible/
  evolving schema, extreme throughput on simple access patterns, or a data
  model relational tables model poorly (graphs, docs, time series).
- **Polyglot persistence:** use multiple stores for different needs (Postgres +
  Redis cache + Elasticsearch for search).

---

## 2. Normalization vs denormalization

**Normalization** removes redundancy by splitting data into related tables
(fewer update anomalies, more joins). **Denormalization** duplicates data to
avoid joins (faster reads, harder writes/consistency).

```
Normalized (3NF):                       Denormalized:
users(id, name)                         orders(id, user_id, user_name, items_json, total)
orders(id, user_id, total)              (user_name duplicated -> fast read, update anomaly risk)
order_items(order_id, product_id, qty)
```

### Normal forms (brief)
- **1NF:** atomic values, no repeating groups.
- **2NF:** 1NF + no partial dependency on part of a composite key.
- **3NF:** 2NF + no transitive dependency (non-key → non-key).

### Trade-off
| | Normalized | Denormalized |
|---|-----------|--------------|
| Reads | more joins | fewer joins (fast) |
| Writes | update once | update many copies |
| Integrity | strong | risk of inconsistency |
| Storage | less | more |
| Best for | OLTP, write-heavy | read-heavy, analytics, NoSQL |

**Rule:** normalize for correctness (OLTP transactional systems), denormalize
selectively for read performance (reporting, aggregates, NoSQL) — and treat
duplicates as a materialized view you must keep in sync.

---

## 3. Indexing strategy

An index is a data structure (usually a **B-tree**) that speeds lookups at the
cost of extra storage and slower writes.

```
Without index: full table scan  O(n)
With B-tree index: lookup       O(log n)
```

```mermaid
flowchart TD
    Root[B-tree root] --> N1[range 1-50]
    Root --> N2[range 51-100]
    N1 --> L1[leaf: rows]
    N2 --> L2[leaf: rows]
```

### Types
| Index | Use |
|-------|-----|
| **B-tree** | default; equality + range (`=`, `<`, `>`, `ORDER BY`) |
| **Hash** | equality only, very fast |
| **Composite** | multi-column; order matters (leftmost prefix) |
| **Covering** | includes all columns a query needs → index-only scan |
| **Partial** | index a subset (`WHERE active = true`) |
| **Unique** | enforces uniqueness + index |
| **Full-text / GIN** | text search, JSONB, arrays |

### Guidelines
- Index columns used in `WHERE`, `JOIN`, `ORDER BY`, and foreign keys.
- **Composite index order:** most selective / equality columns first; a
  `(a, b)` index helps `WHERE a=?` and `WHERE a=? AND b=?` but not `WHERE b=?`
  alone (leftmost-prefix rule).
- **Don't over-index:** each index slows writes and uses space.
- Use `EXPLAIN`/`EXPLAIN ANALYZE` to verify the planner uses your index.
- Watch **cardinality:** low-cardinality columns (e.g. boolean) index poorly.
- Beware **N+1 queries** in ORMs — eager-load/join instead.

```sql
CREATE INDEX idx_tasks_user_status ON tasks (user_id, status);   -- composite
EXPLAIN ANALYZE SELECT * FROM tasks WHERE user_id = 42 AND status = 'active';
```

---

## 4. Transactions & isolation

**ACID:** Atomicity (all-or-nothing), Consistency (valid state transitions),
Isolation (concurrent txns don't corrupt each other), Durability (committed data
survives crashes).

### Isolation levels & anomalies
```mermaid
flowchart LR
    RU[Read Uncommitted] --> RC[Read Committed] --> RR[Repeatable Read] --> S[Serializable]
```

| Level | Dirty read | Non-repeatable read | Phantom read | Cost |
|-------|-----------|---------------------|--------------|------|
| Read Uncommitted | ✅ possible | ✅ | ✅ | lowest |
| Read Committed | ❌ | ✅ | ✅ | (Postgres default) |
| Repeatable Read | ❌ | ❌ | ✅* | (MySQL default) |
| Serializable | ❌ | ❌ | ❌ | highest |

- **Dirty read:** reading uncommitted data.
- **Non-repeatable read:** same row read twice returns different values.
- **Phantom read:** same query returns different *rows* (new rows appear).
- Higher isolation = fewer anomalies but more locking/contention.

### Concurrency control
- **Pessimistic locking:** `SELECT ... FOR UPDATE` locks rows; prevents
  conflicts but reduces concurrency.
- **Optimistic locking:** version/timestamp column; on write, check version
  unchanged, else retry. Good for low-contention.
- **MVCC** (Postgres): readers see a snapshot; writers don't block readers.

```sql
BEGIN;
  SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;   -- pessimistic
  UPDATE accounts SET balance = balance - 100 WHERE id = 1;
  UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;
```

---

## 5. Replication

Copy data across nodes for **read scaling**, **HA**, and **geo-locality**.

```mermaid
flowchart LR
    P[(Primary)] -->|replicate| R1[(Replica 1)]
    P -->|replicate| R2[(Replica 2)]
    App -->|writes| P
    App -->|reads| R1
    App -->|reads| R2
```

| Mode | Behavior | Trade-off |
|------|----------|-----------|
| **Synchronous** | primary waits for replica ack | no data loss, higher latency |
| **Asynchronous** | primary doesn't wait | fast, risk of lag/loss on failover |
| **Semi-sync** | wait for at least one replica | balance |

- **Single-leader:** all writes to one primary, reads from replicas (most common).
- **Multi-leader:** multiple writable nodes (multi-region) → conflict resolution.
- **Leaderless** (Dynamo/Cassandra): quorum reads/writes (`R + W > N`).
- **Replication lag:** replicas trail the primary; may serve stale reads. Handle
  with read-your-writes (read from primary after write) or bounded staleness.
- **Failover:** promote a replica when the primary dies (automated via
  Sentinel/Patroni/etc.).

---

## 6. Sharding & partitioning

**Partitioning** splits a table; **sharding** spreads partitions across servers
to scale writes and data volume beyond one machine.

```mermaid
flowchart TD
    App --> Router{Shard router}
    Router -->|hash user_id| S1[(Shard 1)]
    Router --> S2[(Shard 2)]
    Router --> S3[(Shard 3)]
```

### Strategies
| Strategy | How | Pros | Cons |
|----------|-----|------|------|
| **Range** | key ranges per shard | range scans efficient | hot spots if skewed |
| **Hash** | `hash(key) % N` | even distribution | resharding is painful; no range scans |
| **Consistent hashing** | keys on a ring | minimal moves on resize | more complex |
| **Directory** | lookup table key→shard | flexible | extra hop, lookup is SPOF |

### Vertical vs horizontal partitioning
- **Horizontal (sharding):** split *rows* across nodes.
- **Vertical:** split *columns* (rarely-used columns to another table/store).

### Challenges
- **Cross-shard queries/joins** are expensive → design shard key so most queries
  hit one shard.
- **Cross-shard transactions** need sagas/2PC (avoid).
- **Rebalancing** when adding shards (consistent hashing helps).
- Choose a **shard key** with high cardinality and even access distribution;
  avoid keys that create hot shards.

---

## 7. CAP / PACELC

**CAP theorem:** during a network **P**artition, a distributed store must choose
between **C**onsistency and **A**vailability — you can't have both.

```mermaid
flowchart TD
    P{Network partition?} -->|yes| Choose{Choose}
    Choose -->|CP| C[Consistency:<br/>reject to stay correct]
    Choose -->|AP| A[Availability:<br/>respond, maybe stale]
    P -->|no| Both[Serve normally]
```

| System type | Behavior | Examples |
|-------------|----------|----------|
| **CP** | sacrifice availability during partition, stay consistent | HBase, ZooKeeper, etcd, MongoDB (default) |
| **AP** | stay available, allow stale data | Cassandra, DynamoDB, Riak |
| **CA** | only without partitions (single node/LAN) | single-node RDBMS |

> Note: partitions are unavoidable in distributed systems, so real choices are
> effectively **CP vs AP**.

**PACELC** extends CAP: *if Partition → choose A or C; Else (normal operation) →
choose Latency or Consistency.* It captures the everyday trade-off that even
without partitions, stronger consistency costs latency.
```
PACELC:  P -> (A | C) ; E -> (L | C)
Cassandra: PA/EL (available + low latency)
Postgres:  PC/EC (consistent, even at latency cost)
```

---

## 8. Event sourcing & CQRS

### CQRS — Command Query Responsibility Segregation
Separate the **write model** (commands) from the **read model** (queries), often
with different schemas/stores optimized for each.

```mermaid
flowchart LR
    Cmd[Commands] --> WM[Write model / DB]
    WM -->|project / sync| RM[Read model / denormalized]
    Query[Queries] --> RM
```
Pros: independently scale/optimize reads and writes; tailored read models. Cons:
complexity, eventual consistency between models. Use for read-heavy, complex-
domain systems — not simple CRUD.

### Event sourcing
Store state as an **append-only log of events** rather than current state;
current state is derived by replaying events.

```
Instead of:  UPDATE account SET balance = 150
Store:       [AccountOpened, Deposited(100), Deposited(100), Withdrew(50)]
             replay -> balance = 150
```

```mermaid
flowchart LR
    Cmd[Command] --> ES[(Event store<br/>append-only)]
    ES -->|replay/project| State[Current state / read models]
    ES -->|subscribe| Consumers[Other services]
```

Pros: full audit history, temporal queries ("state at time T"), natural
integration via events, debugging by replay. Cons: complexity, event schema
evolution/versioning, snapshotting needed for performance, eventual consistency.
Often paired with CQRS. Combine with the [outbox pattern](./backend-architecture.md#10-background-jobs).

---

## 9. Practical selection guide

```
Need ACID, joins, ad-hoc queries, integrity  → PostgreSQL (default)
Cache / session / rate limit / ephemeral      → Redis
Flexible nested documents, fast iteration      → MongoDB
Massive write throughput, time-series          → Cassandra / Bigtable
Full-text search & relevance                    → Elasticsearch
Highly connected data / traversals              → Neo4j
Analytics / OLAP / columnar aggregation         → Snowflake / BigQuery / ClickHouse
```

Most real systems are **polyglot**: Postgres as source of truth + Redis cache +
Elasticsearch for search + a warehouse for analytics.

---

## 10. Interview questions

**Q1. How do you choose between SQL and NoSQL?**
Default to relational (Postgres) for structured data needing ACID, joins, and
ad-hoc queries. Choose NoSQL for a specific reason: horizontal write scale beyond
one node, flexible/evolving schema, extreme simple-access throughput, or a model
tables fit poorly (graph/doc/time-series). Often use both (polyglot).

**Q2. Normalization vs denormalization — when denormalize?**
Normalize for correctness and write efficiency (OLTP). Denormalize to speed
read-heavy paths by avoiding joins (reporting, aggregates, NoSQL), accepting
duplicated data you must keep in sync — treat it like a materialized view.

**Q3. How does an index speed queries, and what's the cost?**
It's typically a B-tree giving O(log n) lookups instead of an O(n) scan, and
supports range/order operations. Costs: extra storage and slower writes (indexes
must be maintained). Over-indexing hurts write performance.

**Q4. Explain the leftmost-prefix rule for composite indexes.**
A composite index on `(a, b, c)` supports queries filtering on `a`, `a,b`, or
`a,b,c` (a left prefix), but not on `b` or `c` alone. Order columns by
equality/selectivity to match query patterns.

**Q5. Walk through ACID and isolation levels.**
Atomicity, Consistency, Isolation, Durability. Isolation levels trade anomalies
for concurrency: Read Uncommitted (dirty reads) → Read Committed → Repeatable
Read (no non-repeatable reads) → Serializable (no phantoms). Higher = safer but
more contention.

**Q6. Optimistic vs pessimistic locking?**
Pessimistic locks rows up front (`SELECT ... FOR UPDATE`) — safe under high
contention but reduces concurrency. Optimistic uses a version column and retries
on conflict — better for low-contention, high-read workloads.

**Q7. What is replication lag and how do you handle stale reads?**
Async replicas trail the primary, so reads from them may be stale. Handle with
read-your-writes (route a user's post-write reads to the primary), bounded-
staleness reads, or synchronous replication for critical paths.

**Q8. How do you pick a shard key?**
High cardinality and even access distribution so load spreads and no hot shard
forms; also keep most queries within a single shard to avoid cross-shard
joins/transactions. Hash for evenness, range for locality, consistent hashing to
ease rebalancing.

**Q9. Explain CAP and why the real choice is CP vs AP.**
Under a network partition you can't have both consistency and availability.
Since partitions are inevitable in distributed systems, the practical decision is
CP (reject requests to stay correct) vs AP (stay available, allow staleness).

**Q10. What does PACELC add over CAP?**
It states that Else (no partition) you still trade Latency vs Consistency. E.g.
Cassandra is PA/EL (available, low-latency), Postgres is PC/EC (consistent even
at latency cost). It captures the everyday consistency-latency tension.

**Q11. What is event sourcing and its main trade-offs?**
Store state as an append-only event log; derive current state by replaying
events. Pros: full audit trail, temporal queries, replay debugging, natural
integration. Cons: complexity, event versioning, need for snapshots, and
eventual consistency. Often paired with CQRS.

**Q12. When is CQRS worth the complexity?**
For read-heavy, complex domains where read and write models diverge and need
independent scaling/optimization. It adds eventual consistency and moving parts,
so avoid it for simple CRUD where a single model suffices.
