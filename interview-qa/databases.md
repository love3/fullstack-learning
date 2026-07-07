# Databases Interview Q&A

Covers SQL vs NoSQL, indexing, transactions/ACID, normalization, joins, query
optimization, MySQL/PostgreSQL, MongoDB, Redis, sharding/replication, and CAP.
Grouped by sub-topic with difficulty tags.

---

## Table of Contents

1. [SQL vs NoSQL](#sql-vs-nosql)
2. [Normalization & Data Modeling](#normalization--data-modeling)
3. [Joins](#joins)
4. [Indexing](#indexing)
5. [Transactions & ACID](#transactions--acid)
6. [Query Optimization](#query-optimization)
7. [MySQL & PostgreSQL](#mysql--postgresql)
8. [MongoDB](#mongodb)
9. [Redis](#redis)
10. [Replication, Sharding & CAP](#replication-sharding--cap)

---

## SQL vs NoSQL

### Q1 (Junior). What is the difference between SQL and NoSQL databases?

**Answer.**

| | SQL (relational) | NoSQL |
|-|------------------|-------|
| Schema | Fixed, predefined | Flexible/dynamic |
| Model | Tables, rows, relations | Document/KV/column/graph |
| Scaling | Vertical (mostly) | Horizontal-friendly |
| Consistency | Strong (ACID) | Often eventual (BASE) |
| Query | SQL, joins | Varies; limited joins |
| Best for | Structured data, complex queries, integrity | Large scale, flexible/evolving data, high write throughput |

SQL suits transactions and complex relationships; NoSQL suits scale, flexible
schemas, and specific access patterns.

---

### Q2 (Mid). What are the types of NoSQL databases?

**Answer.**

- **Key-value** (Redis, DynamoDB) — simple, fast lookups by key.
- **Document** (MongoDB, Couchbase) — JSON-like documents, flexible schema.
- **Wide-column** (Cassandra, HBase) — rows with dynamic columns, huge scale.
- **Graph** (Neo4j) — nodes/edges, optimized for relationship traversal.

Choose based on access patterns: KV for caching/sessions, document for
content/catalogs, wide-column for time-series/high write, graph for
relationship-heavy data (social, recommendations).

---

### Q3 (Senior). How do you decide between SQL and NoSQL for a project?

**Answer.** Consider: data structure (relational vs. flexible), consistency
needs (financial → ACID/SQL), scale and write throughput, query complexity
(joins/aggregations favor SQL), and access patterns. Modern relational DBs
(Postgres with JSONB) blur the line. Default to **PostgreSQL** unless you have a
specific driver (massive horizontal scale, specialized access pattern) for
NoSQL. Polyglot persistence — using the right store per workload — is common.

---

## Normalization & Data Modeling

### Q4 (Junior). What is database normalization?

**Answer.** Organizing tables to reduce redundancy and improve integrity by
decomposing them and defining relationships. Normal forms:

- **1NF** — atomic values, no repeating groups.
- **2NF** — 1NF + no partial dependency on part of a composite key.
- **3NF** — 2NF + no transitive dependencies (non-key attributes depend only on
  the key).
- **BCNF** — stricter 3NF.

Goal: each fact stored once, updated in one place.

---

### Q5 (Mid). When would you denormalize?

**Answer.** Denormalization intentionally introduces redundancy to improve read
performance — precomputing joins/aggregates, storing derived values, or
duplicating fields to avoid expensive joins at scale. Trade-off: faster reads
but more complex, costlier writes and risk of inconsistency. Use it for
read-heavy analytics/reporting or hot paths, and keep copies in sync via
triggers, application logic, or materialized views.

---

### Q6 (Mid). Explain primary keys, foreign keys, and constraints.

**Answer.**

- **Primary key** — uniquely identifies a row; NOT NULL + UNIQUE. Prefer stable
  surrogate keys (auto-increment/UUID) over natural keys that may change.
- **Foreign key** — references a primary key in another table, enforcing
  **referential integrity** (can't reference a nonexistent row).
- **Constraints** — `UNIQUE`, `NOT NULL`, `CHECK`, `DEFAULT` enforce rules at
  the DB level, protecting data regardless of the application.

---

## Joins

### Q7 (Junior). Explain the types of SQL joins.

**Answer.**

- **INNER JOIN** — only matching rows in both tables.
- **LEFT (OUTER) JOIN** — all left rows + matches (NULLs where none).
- **RIGHT JOIN** — all right rows + matches.
- **FULL OUTER JOIN** — all rows from both, matched where possible.
- **CROSS JOIN** — Cartesian product.
- **SELF JOIN** — a table joined to itself (e.g., employee→manager).

```sql
SELECT u.name, o.total
FROM users u
LEFT JOIN orders o ON o.user_id = u.id;  -- users even without orders
```

---

### Q8 (Mid). What is the N+1 query problem and how do you fix it?

**Answer.** It occurs when code runs one query to fetch a list, then one extra
query per item to fetch related data (1 + N queries) — common with lazy-loading
ORMs. Fix by fetching related data in a single query:

- **Eager loading / JOIN** (SQL `JOIN`, ORM `join`/`include`).
- **Batch loading** — one `WHERE id IN (...)` query (DataLoader in GraphQL).

Always inspect the queries your ORM actually emits.

---

### Q9 (Senior). How do JOINs execute under the hood?

**Answer.** The planner chooses a physical join algorithm:

- **Nested loop join** — for each outer row, probe inner (good with an index on
  the inner side or small tables).
- **Hash join** — build a hash table on one side, probe with the other (good for
  large, unindexed equijoins).
- **Merge join** — both inputs sorted on the join key, then merged (good when
  inputs are already sorted/indexed).

The optimizer picks based on statistics, indexes, and estimated row counts.
`EXPLAIN` reveals the choice.

---

## Indexing

### Q10 (Junior). What is an index and why use one?

**Answer.** An index is a data structure (usually a **B-tree**) that lets the DB
find rows without scanning the whole table — like a book's index. It speeds up
reads (WHERE, JOIN, ORDER BY) at the cost of extra storage and slower writes
(indexes must be updated on insert/update/delete). Index columns used in filters
and joins, not every column.

---

### Q11 (Mid). Explain clustered vs. non-clustered indexes.

**Answer.**

- **Clustered index** — determines the physical row order; the table *is* the
  index (leaf = full row). One per table (usually the primary key in InnoDB).
- **Non-clustered (secondary) index** — a separate structure holding the indexed
  column(s) + a pointer/PK to the row. Multiple allowed. In InnoDB, secondary
  indexes store the PK, so a lookup may require a second step (bookmark lookup).

---

### Q12 (Mid). What is a composite index and why does column order matter?

**Answer.** A composite index covers multiple columns `(a, b, c)`. It follows
the **leftmost-prefix rule**: it can serve queries filtering on `a`, `a,b`, or
`a,b,c`, but not `b` alone or `c` alone. Put the most selective / most commonly
filtered column first, and order to match your query and sort patterns. A query
whose needed columns are all in the index is a **covering index** (no table
lookup needed).

---

### Q13 (Senior). Why might an index not be used, and what is index selectivity?

**Answer.** **Selectivity** = fraction of distinct values; high selectivity
(e.g., email) makes an index effective, low selectivity (e.g., boolean gender)
often doesn't. An index may be skipped when: the query returns a large portion
of the table (a full scan is cheaper), a function/implicit cast is applied to
the column (`WHERE YEAR(date)=...`), leading-wildcard `LIKE '%x'`, stale
statistics, or a data-type mismatch. Use a functional index or rewrite the
predicate to be sargable.

---

## Transactions & ACID

### Q14 (Junior). What does ACID stand for?

**Answer.**

- **Atomicity** — all operations in a transaction succeed or none do
  (all-or-nothing).
- **Consistency** — a transaction moves the DB from one valid state to another,
  respecting constraints.
- **Isolation** — concurrent transactions don't interfere as if serialized.
- **Durability** — once committed, changes survive crashes (persisted to disk/
  WAL).

---

### Q15 (Mid). Explain transaction isolation levels and their anomalies.

**Answer.**

| Level | Dirty read | Non-repeatable read | Phantom read |
|-------|-----------|---------------------|--------------|
| Read Uncommitted | Possible | Possible | Possible |
| Read Committed | No | Possible | Possible |
| Repeatable Read | No | No | Possible* |
| Serializable | No | No | No |

- **Dirty read** — reading uncommitted data.
- **Non-repeatable read** — same row read twice gives different values.
- **Phantom read** — a range query returns different rows on re-execution.

*MySQL InnoDB's Repeatable Read prevents phantoms via next-key locking; Postgres
default is Read Committed. Higher isolation = more correctness, less concurrency.

---

### Q16 (Senior). Optimistic vs. pessimistic locking?

**Answer.**

- **Pessimistic** — lock rows before modifying (`SELECT ... FOR UPDATE`);
  prevents conflicts but reduces concurrency and risks deadlocks. Good for
  high-contention writes.
- **Optimistic** — no locks; detect conflicts at commit via a **version**/
  timestamp column (`UPDATE ... WHERE version = X`); retry on failure. Good for
  low-contention, read-heavy workloads.

MVCC (used by Postgres/InnoDB) gives readers a consistent snapshot without
blocking writers, reducing lock contention.

---

### Q17 (Senior). How do distributed transactions and the saga pattern work?

**Answer.** Two-phase commit (2PC) coordinates atomic commits across nodes but
is slow and blocks on coordinator failure. In microservices, the **Saga**
pattern replaces distributed ACID with a sequence of local transactions plus
**compensating actions** to undo prior steps on failure. Sagas are either
**choreographed** (services react to events) or **orchestrated** (a central
coordinator drives steps). Trade-off: eventual consistency instead of atomicity.

---

## Query Optimization

### Q18 (Mid). How do you find and fix a slow query?

**Answer.**

1. Identify it via the **slow query log** / APM.
2. Run **`EXPLAIN` / `EXPLAIN ANALYZE`** to see the plan (scans, join methods,
   estimated vs. actual rows).
3. Look for full table scans, missing indexes, filesorts, and bad cardinality
   estimates.
4. Fixes: add/adjust indexes, rewrite to be sargable, avoid `SELECT *`, reduce
   returned rows, add covering indexes, update statistics, or restructure the
   query/schema.
5. Re-measure.

---

### Q19 (Senior). What does EXPLAIN tell you and what red flags do you look for?

**Answer.** `EXPLAIN` shows the planner's chosen access path: scan type
(seq/index), join algorithm, order, estimated rows, and cost. `EXPLAIN ANALYZE`
adds actual timing and row counts. **Red flags:** sequential/full scans on large
tables, large gaps between estimated and actual rows (stale stats), `Using
filesort`/`Using temporary` (MySQL), nested loops over big row counts, and
missing index usage on join/filter columns.

---

### Q20 (Senior). What is a materialized view and when is it useful?

**Answer.** A materialized view stores the **precomputed result** of a query
physically, unlike a regular view (which re-runs each time). It speeds up
expensive aggregations/joins for read-heavy dashboards and reporting. Trade-off:
the data can be stale and must be **refreshed** (on schedule or on demand;
Postgres supports `REFRESH MATERIALIZED VIEW CONCURRENTLY`). Use when reads vastly
outnumber writes and slight staleness is acceptable.

---

## MySQL & PostgreSQL

### Q21 (Mid). MySQL (InnoDB) vs. PostgreSQL — key differences?

**Answer.**

| | MySQL/InnoDB | PostgreSQL |
|-|--------------|-----------|
| Focus | Speed, simplicity, wide adoption | Standards compliance, features |
| Data types | Basic + JSON | Rich (JSONB, arrays, ranges, custom) |
| Indexes | B-tree, full-text | B-tree, GIN, GiST, BRIN, partial, expression |
| MVCC | Undo logs | Row versions + `VACUUM` |
| Extensibility | Limited | Extensions (PostGIS), custom types |

Postgres is favored for complex queries, data integrity, and advanced features;
MySQL for simple, read-heavy web apps and huge ecosystem familiarity.

---

### Q22 (Mid). What is a connection pool and why is it important?

**Answer.** Opening a DB connection is expensive (TCP + auth + backend process/
thread). A **connection pool** maintains a set of reusable open connections that
requests borrow and return, reducing latency and protecting the DB from
connection exhaustion. Tune pool size to the DB's capacity; too many connections
cause contention. Tools: PgBouncer (Postgres), HikariCP, built-in ORM pools.

---

### Q23 (Senior). How does PostgreSQL MVCC and VACUUM work?

**Answer.** MVCC keeps multiple **row versions** so readers see a consistent
snapshot without blocking writers. Updates/deletes don't remove rows; they mark
old versions **dead**. **`VACUUM`** reclaims dead tuples and prevents table
**bloat**; **autovacuum** does this automatically. `VACUUM` also updates the
visibility map and, with `ANALYZE`, refreshes planner statistics. Neglected
vacuuming causes bloat and, at extreme scale, transaction-ID wraparound risk.

---

## MongoDB

### Q24 (Junior). What is MongoDB and its document model?

**Answer.** MongoDB is a document database storing BSON (binary JSON) documents
in collections. Documents can be nested and have flexible schemas, mapping
naturally to application objects. It supports rich queries, secondary indexes,
aggregation pipelines, and (since 4.0) multi-document ACID transactions. Good
for evolving schemas, hierarchical data, and rapid development.

---

### Q25 (Mid). Embedding vs. referencing in MongoDB?

**Answer.**

- **Embed** related data in one document when it's accessed together, has a
  bounded size, and belongs to the parent (e.g., order line items). Fast reads,
  atomic single-document updates.
- **Reference** (store IDs, join with `$lookup`/app-side) for large, shared, or
  independently-updated data, or unbounded growth (e.g., a user's posts).

Model around **access patterns**, not normalization. Watch the 16 MB document
limit and unbounded array growth.

---

### Q26 (Senior). How does MongoDB handle scaling and consistency?

**Answer.** **Replica sets** provide HA: one primary (writes) + secondaries
(replicate, can serve reads). **Sharding** distributes data across shards by a
**shard key** for horizontal scale — choosing a good, high-cardinality,
evenly-distributed shard key is critical (a bad key causes hotspots/jumbo
chunks). **Read/write concerns** tune consistency vs. latency (`w:majority`,
`readConcern:majority`). Default reads from primary are strongly consistent.

---

## Redis

### Q27 (Junior). What is Redis and what is it used for?

**Answer.** Redis is an in-memory key-value data store (with optional
persistence) known for sub-millisecond latency. Uses: caching, session storage,
rate limiting, leaderboards, pub/sub messaging, queues, and distributed locks.
It supports rich data structures beyond simple strings.

---

### Q28 (Mid). What data structures does Redis provide?

**Answer.** Strings, Hashes, Lists, Sets, Sorted Sets (ZSET — great for
leaderboards/ranges), Bitmaps, HyperLogLog (cardinality estimation), Streams
(append-only log for messaging), and Geospatial indexes. Choosing the right
structure (e.g., ZSET for ranked data, Hash for objects) is key to using Redis
efficiently.

---

### Q29 (Senior). How does Redis persist data and ensure availability?

**Answer.** Persistence options: **RDB** (point-in-time snapshots — compact,
fast restart, some data loss possible) and **AOF** (append-only log of writes —
more durable, larger, configurable fsync). They can be combined. Availability:
**replication** (primary→replica), **Redis Sentinel** for automatic failover,
and **Redis Cluster** for sharding + HA across nodes. Since it's in-memory,
configure `maxmemory` + an eviction policy.

---

## Replication, Sharding & CAP

### Q30 (Junior). What is replication and why use it?

**Answer.** Replication copies data from a primary to one or more replicas.
Benefits: **high availability** (failover if primary dies), **read scaling**
(route reads to replicas), **geographic locality**, and backups. Trade-off:
**replication lag** — replicas may be slightly stale (eventual consistency),
which can cause read-after-write anomalies if you read from a replica right after
writing.

---

### Q31 (Mid). Synchronous vs. asynchronous replication?

**Answer.**

- **Synchronous** — the primary waits for replica acknowledgment before
  committing. No data loss on failover, but higher write latency and reduced
  availability if replicas are slow/down.
- **Asynchronous** — the primary commits immediately; replicas catch up later.
  Low latency and high availability, but risk of data loss on failover and stale
  reads.

**Semi-synchronous** waits for at least one replica as a middle ground.

---

### Q32 (Mid). What is sharding and what are the challenges?

**Answer.** Sharding horizontally partitions data across multiple servers, each
holding a subset, to scale beyond one machine's capacity. Strategies: **range**,
**hash**, and **directory/lookup** based. Challenges: choosing a shard key that
avoids **hotspots**, cross-shard joins/transactions are hard, rebalancing when
adding shards, and operational complexity. Pick a key aligned with query
patterns and with high, even cardinality.

---

### Q33 (Senior). Explain the CAP theorem.

**Answer.** In a distributed system you can guarantee only **two of three**
during a network **partition**:

- **Consistency** — every read sees the latest write.
- **Availability** — every request gets a (non-error) response.
- **Partition tolerance** — the system works despite dropped/delayed messages.

Since partitions are unavoidable in distributed systems, the real choice under a
partition is **CP** (reject/queue to stay consistent — e.g., traditional RDBMS,
MongoDB, HBase) vs. **AP** (stay available, allow staleness — e.g., Cassandra,
DynamoDB, Riak). When there's no partition, systems can offer both.

---

### Q34 (Senior). What is the PACELC theorem and how does it extend CAP?

**Answer.** PACELC says: **if Partition (P), choose Availability or Consistency
(A/C); Else (E), choose Latency or Consistency (L/C).** It highlights that even
without partitions, distributed systems trade **latency vs. consistency** (e.g.,
waiting for quorum). Example: DynamoDB/Cassandra are **PA/EL** (favor
availability and low latency), while a strongly-consistent store is **PC/EC**.
It's a more complete framing than CAP for everyday design.

---

### Q35 (Senior). Explain eventual consistency and how to design around it.

**Answer.** Eventual consistency means replicas converge to the same value
*eventually* if writes stop, but reads may temporarily be stale. Design
techniques: **read-your-writes** (route a user's reads to the primary or a
session-consistent node after a write), **quorum** reads/writes (R + W > N for
strong-ish consistency), **conflict resolution** (last-write-wins, vector
clocks, CRDTs), and idempotent operations. Choose strong consistency for money/
inventory and eventual for likes/feeds/analytics where staleness is acceptable.
