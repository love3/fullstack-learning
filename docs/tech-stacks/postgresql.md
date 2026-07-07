# PostgreSQL — Zero to Hero

## What It Is & Why Use It

**PostgreSQL** ("Postgres") is a powerful, open-source **object-relational database system** known for standards compliance, extensibility, and robustness. It is the go-to choice when you want a feature-rich SQL database with strong data integrity.

- **ACID-compliant** relational database with rich SQL support.
- **Extensible**: custom types, functions, operators, extensions (PostGIS, pg_trgm, pgvector, etc.).
- **Advanced features**: JSONB, arrays, full-text search, window functions, CTEs (recursive), materialized views, partitioning, foreign data wrappers.
- **MVCC** for high concurrency.
- **Great for**: complex applications, analytics, geospatial (PostGIS), JSON + relational hybrid, anything needing correctness and advanced querying.

### PostgreSQL vs MySQL

| Aspect | PostgreSQL | MySQL |
|--------|-----------|-------|
| SQL compliance | Very high | Good |
| JSON | JSONB (indexed, powerful) | JSON (functional) |
| Extensibility | Extensions, custom types | Limited |
| Full-text/GIS | Built-in / PostGIS | Basic |
| Complex queries/analytics | Excellent | Good |
| Simplicity/read-heavy web | Good | Excellent, ubiquitous |

### Where It Fits

```
[ App servers ] ──SQL (port 5432)──▶ [ Postgres Primary ]
                                          │ WAL streaming
                                          ▼
                                     [ Standby replicas (read/HA) ]
```

Postgres is the **system-of-record** for relational + semi-structured data, and doubles as an analytics/search engine for many apps.

---

## Installation / Quick Start

### macOS

```bash
brew install postgresql@16
brew services start postgresql@16
createdb myapp                      # create a database
psql myapp                          # connect (uses your OS user)
# Postgres.app is a popular GUI alternative
```

### Linux (Debian/Ubuntu)

```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
sudo -u postgres psql               # connect as the postgres superuser
```

### Docker

```bash
docker run --name pg16 -e POSTGRES_PASSWORD=secret \
  -e POSTGRES_DB=appdb -p 5432:5432 -d postgres:16
docker exec -it pg16 psql -U postgres -d appdb
```

### First steps

```sql
CREATE DATABASE shop;
CREATE USER app WITH PASSWORD 'app_password';
GRANT ALL PRIVILEGES ON DATABASE shop TO app;
\c shop                              -- connect to db (psql meta-command)
GRANT ALL ON SCHEMA public TO app;   -- needed in PG 15+
```

### Handy psql meta-commands

```
\l            list databases          \dt        list tables
\c dbname     connect                 \d table   describe table
\du           list roles              \di        list indexes
\dn           list schemas            \x         toggle expanded output
\timing       toggle query timing     \q         quit
\?            help on meta-commands    \h SELECT  SQL syntax help
```

---

## Data Model & Table Design

```sql
CREATE TABLE users (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,  -- SQL-standard identity
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'active'
             CHECK (status IN ('active','inactive','banned')),
  metadata   JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_orders_user ON orders(user_id);
```

### Notable Postgres data types

| Category | Types |
|----------|-------|
| Numeric | `SMALLINT`, `INTEGER`, `BIGINT`, `NUMERIC(p,s)`, `REAL`, `DOUBLE PRECISION` |
| Serial/identity | `GENERATED ... AS IDENTITY`, `SERIAL`/`BIGSERIAL` (legacy) |
| Text | `TEXT`, `VARCHAR(n)`, `CHAR(n)` (prefer `TEXT`) |
| Date/time | `DATE`, `TIME`, `TIMESTAMP`, `TIMESTAMPTZ`, `INTERVAL` |
| Boolean | `BOOLEAN` |
| JSON | `JSON`, `JSONB` (binary, indexable — prefer this) |
| Arrays | any type, e.g. `INTEGER[]`, `TEXT[]` |
| UUID | `UUID` (with `gen_random_uuid()`) |
| Geometric | via **PostGIS** extension |
| Range | `INT4RANGE`, `TSRANGE`, etc. |

> Use `TIMESTAMPTZ` (stores UTC, converts on display) over `TIMESTAMP`. Use `NUMERIC` for money.

---

## CRUD & Querying

```sql
-- CREATE (RETURNING gives back generated values)
INSERT INTO users (email, name) VALUES ('a@x.com','Alice') RETURNING id, created_at;

-- READ
SELECT * FROM users WHERE status = 'active' ORDER BY created_at DESC LIMIT 10 OFFSET 20;

-- UPDATE
UPDATE users SET name = 'Alicia' WHERE id = 1 RETURNING *;

-- DELETE
DELETE FROM users WHERE status = 'banned';

-- UPSERT (ON CONFLICT)
INSERT INTO users (email, name) VALUES ('a@x.com','Alice')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;

-- Do nothing on conflict
INSERT INTO users (email, name) VALUES ('a@x.com','Alice')
ON CONFLICT (email) DO NOTHING;
```

### Joins, aggregation, window functions

```sql
SELECT u.name, COUNT(o.id) AS orders, COALESCE(SUM(o.total_cents),0) AS spent
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
GROUP BY u.id, u.name
HAVING COUNT(o.id) > 0
ORDER BY spent DESC;

-- Window functions
SELECT name, total_cents,
       ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY total_cents DESC) AS rn,
       SUM(total_cents) OVER (PARTITION BY user_id) AS user_total
FROM orders JOIN users ON users.id = orders.user_id;
```

### CTEs & recursion

```sql
WITH RECURSIVE subordinates AS (
  SELECT id, manager_id, name FROM employees WHERE id = 1
  UNION ALL
  SELECT e.id, e.manager_id, e.name
  FROM employees e JOIN subordinates s ON e.manager_id = s.id
)
SELECT * FROM subordinates;
```

### JSONB

```sql
CREATE TABLE events (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, data JSONB);
INSERT INTO events (data) VALUES ('{"type":"click","user":{"id":42}}');

SELECT data->>'type'                AS type,       -- ->> returns text
       data->'user'->>'id'          AS user_id     -- -> returns jsonb
FROM events;

SELECT * FROM events WHERE data @> '{"type":"click"}';   -- containment
SELECT * FROM events WHERE data->>'type' = 'click';

-- Index JSONB for containment queries
CREATE INDEX idx_events_data ON events USING GIN (data);
```

### Arrays & full-text search

```sql
-- Arrays
SELECT * FROM posts WHERE 'sql' = ANY(tags);

-- Full-text search
SELECT * FROM articles
WHERE to_tsvector('english', body) @@ plainto_tsquery('english', 'database indexing');
CREATE INDEX idx_articles_fts ON articles USING GIN (to_tsvector('english', body));
```

---

## Indexing

Postgres supports several index types — choosing the right one matters.

```sql
CREATE INDEX idx_users_status ON users (status);              -- B-tree (default)
CREATE UNIQUE INDEX uq_users_email ON users (email);
CREATE INDEX idx_orders_user_created ON orders (user_id, created_at);  -- composite
```

### Index types

| Type | Use for |
|------|---------|
| **B-tree** (default) | Equality & range (`=`, `<`, `>`, `BETWEEN`, sorting) |
| **GIN** | JSONB, arrays, full-text search (multi-valued) |
| **GiST** | Geometric, ranges, nearest-neighbor, PostGIS |
| **BRIN** | Very large, naturally ordered tables (time-series); tiny footprint |
| **Hash** | Equality only (rarely needed) |

### Advanced index features

```sql
-- Partial index: only index rows matching a predicate
CREATE INDEX idx_active_users ON users (email) WHERE status = 'active';

-- Expression index: index the result of a function
CREATE INDEX idx_lower_email ON users (LOWER(email));
-- now this uses the index:
SELECT * FROM users WHERE LOWER(email) = 'a@x.com';

-- Covering index (INCLUDE non-key columns) for index-only scans
CREATE INDEX idx_orders_cover ON orders (user_id) INCLUDE (total_cents);

-- Concurrent build (no table lock) — use in production
CREATE INDEX CONCURRENTLY idx_big ON big_table (col);
```

### Query plans

```sql
EXPLAIN SELECT * FROM orders WHERE user_id = 42;
EXPLAIN (ANALYZE, BUFFERS) SELECT ...;   -- runs the query, shows real timing + IO
```

Look for `Seq Scan` (full scan — often bad on big tables), `Index Scan`/`Index Only Scan` (good), estimated vs actual rows (large mismatch → stale stats, run `ANALYZE`), and expensive `Sort`/`Hash Join` nodes.

---

## Transactions & Concurrency (MVCC)

```sql
BEGIN;
  UPDATE accounts SET balance = balance - 100 WHERE id = 1;
  UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;    -- or ROLLBACK;

-- Savepoints
BEGIN;
  INSERT INTO log VALUES (...);
  SAVEPOINT sp1;
  UPDATE ...;
  ROLLBACK TO sp1;
COMMIT;
```

### Isolation levels

Postgres default is **READ COMMITTED**. Supports READ COMMITTED, REPEATABLE READ (true snapshot isolation, prevents phantoms), and SERIALIZABLE (SSI — Serializable Snapshot Isolation, may abort transactions with serialization errors).

```sql
BEGIN ISOLATION LEVEL SERIALIZABLE;
  ...
COMMIT;

-- Locking reads
SELECT * FROM accounts WHERE id = 1 FOR UPDATE;
SELECT * FROM jobs WHERE status='queued'
  ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1;   -- great for job queues
```

### MVCC & VACUUM
Postgres uses **MVCC**: updates/deletes create new row versions and mark old ones dead ("tuples"). Dead tuples must be reclaimed by **VACUUM**.

```sql
VACUUM (VERBOSE, ANALYZE) users;   -- reclaim space + update stats
-- autovacuum runs automatically; monitor it. VACUUM FULL rewrites the table (locks it).
```

**Table bloat** from unvacuumed dead tuples is a classic Postgres issue — keep autovacuum healthy.

---

## Performance Tuning

### Queries
- Use `EXPLAIN (ANALYZE, BUFFERS)` to find bottlenecks.
- Ensure statistics are fresh: `ANALYZE` (autovacuum usually handles it).
- Add appropriate indexes (partial/expression/covering where useful).
- Avoid `SELECT *`; use keyset pagination over large `OFFSET`.
- Avoid functions on columns unless matched by an expression index.

### Key configuration (postgresql.conf)
```ini
shared_buffers = 4GB               # ~25% of RAM
effective_cache_size = 12GB        # ~50-75% of RAM (planner hint)
work_mem = 64MB                    # per-sort/hash operation (careful: per op, per connection)
maintenance_work_mem = 1GB         # for VACUUM/index builds
wal_compression = on
max_connections = 100              # use a pooler (PgBouncer) instead of raising this high
random_page_cost = 1.1             # lower for SSDs
```

### Connection pooling
Postgres uses one process per connection — many connections are expensive. Use **PgBouncer** (transaction pooling) in front of the DB.

### Monitoring
```sql
-- Enable pg_stat_statements to find slow/frequent queries
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
SELECT query, calls, mean_exec_time, total_exec_time
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;

SELECT * FROM pg_stat_activity;                 -- current activity
SELECT relname, n_dead_tup FROM pg_stat_user_tables ORDER BY n_dead_tup DESC; -- bloat
```

---

## Replication & Scaling

- **Streaming replication (WAL)**: standby servers continuously replay the primary's Write-Ahead Log. Standbys can serve read-only queries (hot standby).
  - **Async** (default): low latency, possible tiny data loss on failover.
  - **Synchronous**: primary waits for standby confirmation (no data loss, higher latency).
- **Logical replication**: replicate selected tables via publish/subscribe (`CREATE PUBLICATION` / `CREATE SUBSCRIPTION`) — useful for upgrades and selective replication.
- **HA/failover tools**: Patroni, repmgr, pg_auto_failover.
- **Partitioning**: declarative range/list/hash partitioning for very large tables.
- **Sharding**: Citus extension for distributed Postgres.

```sql
-- Logical replication example
-- On primary:
CREATE PUBLICATION mypub FOR TABLE users, orders;
-- On subscriber:
CREATE SUBSCRIPTION mysub
  CONNECTION 'host=primary dbname=shop user=repl password=...'
  PUBLICATION mypub;
```

### Scaling strategy
1. Vertical scaling + tuning + pooling (PgBouncer).
2. Read replicas for read scaling.
3. Caching layer (Redis).
4. Partitioning for huge tables.
5. Citus/sharding for horizontal write scaling.

---

## Backups

```bash
# Logical dump (custom format — compressed, parallel restore)
pg_dump -Fc -d shop -f shop.dump
pg_restore -d shop_new shop.dump

# Plain SQL dump
pg_dump shop > shop.sql
psql shop < shop.sql

# All databases + roles
pg_dumpall > all.sql

# Physical base backup (for PITR / replicas)
pg_basebackup -D /backup/base -Fp -Xs -P -h primary -U repl
```

- **Point-in-time recovery (PITR)**: base backup + archived WAL segments (`archive_command`).
- Automate and store off-site; **test restores** regularly.
- For managed services (RDS/Cloud SQL), snapshots + WAL archiving are built-in.

---

## Best Practices

- Use `TIMESTAMPTZ`, `TEXT`, `NUMERIC` (money), and `JSONB` (not `JSON`).
- Prefer `IDENTITY` columns; add proper indexes and foreign keys with `ON DELETE` actions.
- Use `RETURNING` to fetch generated values in one round trip.
- Use `CREATE INDEX CONCURRENTLY` in production to avoid locking.
- Keep autovacuum healthy; monitor dead tuples and bloat.
- Use a connection pooler (PgBouncer); don't open thousands of direct connections.
- Enable `pg_stat_statements` and monitor slow queries.
- Parameterize queries; least-privilege roles.
- Use `ON CONFLICT` for idempotent upserts.
- Prefer partial/expression indexes to fit real query patterns.

## Common Pitfalls

- Ignoring autovacuum → table/index bloat and degraded performance.
- Too many direct connections (no pooler) exhausting memory/CPU.
- Using `TIMESTAMP` (no timezone) and getting timezone bugs.
- `SELECT *` and huge `OFFSET` pagination.
- Functions on columns without matching expression indexes → seq scans.
- Setting `work_mem` too high globally (it's per operation per connection → OOM under load).
- Forgetting to `ANALYZE` after big data loads → bad plans.
- `VACUUM FULL` in production (takes exclusive lock).
- Not indexing JSONB used in containment queries.

---

## Cheat Sheet

```bash
psql -h host -U user -d db
createdb name / dropdb name
pg_dump -Fc db -f db.dump  &&  pg_restore -d db db.dump
```

```sql
-- psql meta
\l  \c db  \dt  \d tbl  \du  \di  \x  \timing  \q

-- CRUD
INSERT INTO t(...) VALUES(...) RETURNING id;
SELECT ... FROM t WHERE ... ORDER BY ... LIMIT n OFFSET m;
UPDATE t SET c=v WHERE ... RETURNING *;
DELETE FROM t WHERE ...;
INSERT ... ON CONFLICT (col) DO UPDATE SET ... ;

-- Index / plan
CREATE INDEX CONCURRENTLY i ON t(col);
CREATE INDEX i ON t USING GIN (jsonb_col);
EXPLAIN (ANALYZE, BUFFERS) SELECT ...;

-- Transactions
BEGIN; ... COMMIT;  -- or ROLLBACK;
SELECT ... FOR UPDATE SKIP LOCKED;

-- Maintenance
VACUUM (ANALYZE) t;  ANALYZE t;
CREATE EXTENSION pg_stat_statements;
```

---

## Interview Questions

**1. How does PostgreSQL differ from MySQL?**
Postgres is more standards-compliant and feature-rich (advanced JSONB, arrays, CTEs/recursive, window functions, rich indexing, extensions like PostGIS/pgvector, true SERIALIZABLE via SSI). MySQL is simpler and extremely popular for read-heavy web apps. Postgres excels at complex queries, correctness, and hybrid relational/JSON workloads.

**2. What is MVCC and how does it relate to VACUUM?**
Multi-Version Concurrency Control keeps multiple row versions so readers and writers don't block each other. Updates/deletes leave "dead tuples" (old versions); VACUUM (usually autovacuum) reclaims that space and updates statistics. Without it, tables bloat and slow down.

**3. JSON vs JSONB — which and why?**
`JSON` stores exact text (preserves formatting/whitespace, no dedup) and reparses on access. `JSONB` stores a decoded binary form: faster to query, supports indexing (GIN) and containment operators (`@>`), but loses key order/whitespace. Prefer JSONB for querying.

**4. What index types does Postgres offer and when do you use each?**
B-tree (default; equality/range/sort), GIN (JSONB, arrays, full-text), GiST (geometric, ranges, nearest-neighbor, PostGIS), BRIN (huge naturally-ordered tables like time-series, tiny size), Hash (equality-only). Choose based on data type and query pattern.

**5. What are partial and expression indexes?**
A partial index only indexes rows matching a `WHERE` predicate (smaller, faster for that subset, e.g. active rows). An expression index indexes the result of an expression/function (e.g., `LOWER(email)`), so queries using that expression can use the index.

**6. Explain isolation levels in Postgres.**
Default READ COMMITTED (each statement sees committed data as of statement start). REPEATABLE READ gives a consistent snapshot for the whole transaction (prevents non-repeatable and phantom reads). SERIALIZABLE uses Serializable Snapshot Isolation and may abort transactions with serialization failures to guarantee equivalence to serial execution.

**7. What is `ON CONFLICT` (upsert)?**
An `INSERT ... ON CONFLICT (columns) DO UPDATE/DO NOTHING` clause that atomically inserts a row or handles a uniqueness conflict, using `EXCLUDED` to reference the proposed values. It enables idempotent writes without race conditions.

**8. How does streaming replication work?**
The primary writes changes to the Write-Ahead Log (WAL) and streams it to standby servers that continuously replay it. Standbys can serve read-only queries (hot standby). Replication can be async (default) or synchronous (primary waits for standby ack to avoid data loss).

**9. What is `CREATE INDEX CONCURRENTLY` and why use it?**
It builds an index without taking an exclusive lock that blocks writes, allowing normal operations to continue during the build. It's slower and can't run inside a transaction block, but it's essential for adding indexes to live production tables.

**10. How do you diagnose a slow query?**
Use `EXPLAIN (ANALYZE, BUFFERS)` to see the real plan, timing, and IO; compare estimated vs actual rows (mismatch → run ANALYZE). Look for sequential scans on large tables, expensive sorts/joins, and add indexes or rewrite the query. Use `pg_stat_statements` to find the worst queries overall.

**11. Why is connection pooling important in Postgres?**
Postgres forks a process per connection, so many connections consume significant memory and CPU and degrade performance. A pooler like PgBouncer (transaction-level pooling) multiplexes many client connections onto few backend connections.

**12. What is table bloat and how do you handle it?**
Accumulated dead tuples and unused space from MVCC updates/deletes. Regular autovacuum reclaims and reuses space; `VACUUM FULL` or tools like `pg_repack` fully compact but take heavier locks (pg_repack avoids the exclusive lock). Monitor `n_dead_tup` and tune autovacuum.

**13. TIMESTAMP vs TIMESTAMPTZ?**
`TIMESTAMP` has no timezone awareness and stores the literal value. `TIMESTAMPTZ` stores the instant in UTC and converts to the session timezone on output. Use `TIMESTAMPTZ` to avoid timezone bugs.

**14. What is `FOR UPDATE SKIP LOCKED` used for?**
It locks selected rows and skips rows already locked by other transactions, enabling efficient concurrent job/queue processing where multiple workers each grab different unlocked rows without blocking each other.

**15. How do you back up and restore Postgres, including point-in-time recovery?**
Logical backups via `pg_dump`/`pg_dumpall` (portable, `-Fc` custom format for parallel restore). Physical backups via `pg_basebackup`. For PITR, combine a base backup with continuously archived WAL segments (`archive_command`) so you can restore to any moment. Always test restores.
