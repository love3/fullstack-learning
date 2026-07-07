# MySQL — Zero to Hero

## What It Is & Why Use It

**MySQL** is the world's most popular open-source **relational database management system (RDBMS)**. It stores data in tables with rows and columns, enforces schemas, supports SQL, and provides ACID transactions (with the default InnoDB engine).

- **Relational**: Data modeled as tables with relationships (foreign keys).
- **ACID-compliant** (InnoDB): reliable transactions.
- **Mature & ubiquitous**: huge ecosystem, hosting support, tooling.
- **Great for**: transactional web apps, e-commerce, content platforms, anything needing structured data and consistency (the "M" in the LAMP stack).

### When to Choose MySQL

| Choose MySQL when... | Consider alternatives when... |
|----------------------|-------------------------------|
| Structured, relational data with clear schema | Schema-less/flexible documents (MongoDB) |
| You need ACID transactions | Need advanced SQL features/extensibility (PostgreSQL) |
| Read-heavy web apps, simple replication | Complex analytics/GIS/JSON-heavy (PostgreSQL) |
| Wide hosting & ecosystem support | Key-value/cache workloads (Redis) |

### Where It Fits

```
[ App server (Flask/Express/etc.) ]
        │  SQL over TCP (port 3306)
        ▼
[ MySQL Primary ]  ── replication ──▶ [ Read Replicas ]
        │
        └── backups (mysqldump / snapshots)
```

MySQL is the **persistent system-of-record** for structured/relational data.

---

## Installation / Quick Start

### macOS

```bash
brew install mysql
brew services start mysql          # start as a background service
mysql_secure_installation          # set root password, remove test db
mysql -u root -p                   # connect
```

### Linux (Debian/Ubuntu)

```bash
sudo apt update
sudo apt install mysql-server
sudo systemctl start mysql
sudo systemctl enable mysql        # start on boot
sudo mysql_secure_installation
sudo mysql -u root -p
```

### Docker (quick, disposable)

```bash
docker run --name mysql8 -e MYSQL_ROOT_PASSWORD=secret \
  -e MYSQL_DATABASE=appdb -p 3306:3306 -d mysql:8
docker exec -it mysql8 mysql -u root -p
```

### First steps

```sql
CREATE DATABASE shop CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'app'@'%' IDENTIFIED BY 'app_password';
GRANT ALL PRIVILEGES ON shop.* TO 'app'@'%';
FLUSH PRIVILEGES;
USE shop;
```

> Always use `utf8mb4` (full Unicode incl. emoji), not the legacy `utf8` (3-byte).

---

## Data Model & Table Design

```sql
CREATE TABLE users (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(255) NOT NULL UNIQUE,
  name       VARCHAR(100) NOT NULL,
  status     ENUM('active','inactive','banned') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE orders (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL,
  total_cents INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_orders_user (user_id)
) ENGINE=InnoDB;
```

### Common data types

| Category | Types |
|----------|-------|
| Integer | `TINYINT`, `SMALLINT`, `INT`, `BIGINT` (add `UNSIGNED`) |
| Decimal | `DECIMAL(p,s)` (exact, money), `FLOAT`/`DOUBLE` (approx) |
| String | `CHAR(n)`, `VARCHAR(n)`, `TEXT`, `ENUM` |
| Date/time | `DATE`, `DATETIME`, `TIMESTAMP`, `TIME`, `YEAR` |
| Binary | `BINARY`, `VARBINARY`, `BLOB` |
| JSON | `JSON` (native since 5.7) |

> Use `DECIMAL` for money (never floats). Prefer `BIGINT UNSIGNED` surrogate keys.

### Storage engines
- **InnoDB** (default): transactions, row-level locking, foreign keys, crash recovery. Use it.
- **MyISAM**: no transactions, table-level locking — legacy, avoid for writes.

---

## CRUD & Querying

```sql
-- CREATE
INSERT INTO users (email, name) VALUES ('a@x.com', 'Alice');
INSERT INTO users (email, name) VALUES ('b@x.com','Bob'), ('c@x.com','Carol'); -- multi-row

-- READ
SELECT * FROM users WHERE status = 'active' ORDER BY created_at DESC LIMIT 10 OFFSET 20;
SELECT COUNT(*) AS n, status FROM users GROUP BY status HAVING n > 5;

-- UPDATE
UPDATE users SET name = 'Alicia' WHERE id = 1;

-- DELETE
DELETE FROM users WHERE status = 'banned';

-- UPSERT (insert or update on duplicate key)
INSERT INTO users (id, email, name) VALUES (1, 'a@x.com', 'Alice')
ON DUPLICATE KEY UPDATE name = VALUES(name);
```

### Joins

```sql
-- INNER JOIN: only matching rows
SELECT u.name, o.total_cents
FROM users u
JOIN orders o ON o.user_id = u.id;

-- LEFT JOIN: all users, orders if present (NULL otherwise)
SELECT u.name, COUNT(o.id) AS order_count
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
GROUP BY u.id, u.name;
```

Join types: `INNER`, `LEFT`, `RIGHT`, `CROSS`. MySQL has no `FULL OUTER JOIN` (emulate with `UNION`).

### Subqueries & CTEs (8.0+)

```sql
-- Subquery
SELECT * FROM users
WHERE id IN (SELECT user_id FROM orders WHERE total_cents > 10000);

-- Common Table Expression
WITH big_spenders AS (
  SELECT user_id, SUM(total_cents) AS spent
  FROM orders GROUP BY user_id HAVING spent > 100000
)
SELECT u.name, b.spent FROM users u JOIN big_spenders b ON b.user_id = u.id;

-- Window functions (8.0+)
SELECT name, total_cents,
       RANK() OVER (ORDER BY total_cents DESC) AS rnk
FROM orders JOIN users ON users.id = orders.user_id;
```

### JSON

```sql
CREATE TABLE events (id INT PRIMARY KEY, payload JSON);
INSERT INTO events VALUES (1, '{"type":"click","x":10}');
SELECT payload->>'$.type' AS type FROM events;       -- extract as text
SELECT * FROM events WHERE payload->>'$.type' = 'click';
```

---

## Indexing

Indexes speed up reads at the cost of slower writes and extra storage. InnoDB tables are stored as a **clustered index** on the primary key (rows physically ordered by PK).

```sql
-- Secondary index
CREATE INDEX idx_users_status ON users (status);

-- Composite (multi-column) index — order matters (leftmost prefix rule)
CREATE INDEX idx_orders_user_created ON orders (user_id, created_at);

-- Unique index
CREATE UNIQUE INDEX uq_users_email ON users (email);

-- Prefix index for long strings
CREATE INDEX idx_users_name_prefix ON users (name(20));

-- Drop
DROP INDEX idx_users_status ON users;

-- Inspect indexes
SHOW INDEX FROM users;
```

### Key indexing rules
- Index columns used in `WHERE`, `JOIN`, `ORDER BY`, `GROUP BY`.
- **Leftmost prefix**: a composite index `(a,b,c)` serves queries filtering `a`, `a,b`, `a,b,c` — but not `b` alone.
- **Covering index**: if the index contains all columns a query needs, MySQL avoids reading the row ("Using index").
- High-selectivity columns benefit most; low-cardinality columns (e.g., boolean) rarely help.
- Too many indexes slow writes and waste space.

### Reading query plans

```sql
EXPLAIN SELECT * FROM orders WHERE user_id = 42;
EXPLAIN ANALYZE SELECT ...;   -- 8.0.18+: actual execution stats
```

Watch `type` (want `ref`/`range`/`const`/`eq_ref`, avoid `ALL` = full scan), `key` (index used), `rows` (estimated scanned), and `Extra` (`Using index` good; `Using filesort`/`Using temporary` may need tuning).

---

## Transactions & Concurrency

```sql
START TRANSACTION;
  UPDATE accounts SET balance = balance - 100 WHERE id = 1;
  UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;      -- or ROLLBACK; to undo

-- Savepoints
START TRANSACTION;
  INSERT INTO log VALUES (...);
  SAVEPOINT sp1;
  UPDATE ...;            -- if this fails:
  ROLLBACK TO sp1;       -- undo to savepoint, keep the insert
COMMIT;
```

### ACID
- **Atomicity**: all-or-nothing.
- **Consistency**: constraints preserved.
- **Isolation**: concurrent txns don't corrupt each other.
- **Durability**: committed data survives crashes.

### Isolation levels (InnoDB default: REPEATABLE READ)

| Level | Dirty read | Non-repeatable read | Phantom read |
|-------|-----------|---------------------|--------------|
| READ UNCOMMITTED | ✅ possible | ✅ | ✅ |
| READ COMMITTED | ❌ | ✅ | ✅ |
| REPEATABLE READ (default) | ❌ | ❌ | ❌* (InnoDB uses gap locks) |
| SERIALIZABLE | ❌ | ❌ | ❌ |

```sql
SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;

-- Locking reads
SELECT * FROM accounts WHERE id = 1 FOR UPDATE;    -- exclusive lock
SELECT * FROM accounts WHERE id = 1 FOR SHARE;     -- shared lock
```

InnoDB uses **MVCC** (multi-version concurrency control) so readers don't block writers.

---

## Performance Tuning

### Query optimization
- Use `EXPLAIN` to eliminate full table scans.
- Add appropriate indexes; prefer covering/composite indexes.
- Select only needed columns (avoid `SELECT *`).
- Use `LIMIT`; paginate with keyset pagination (`WHERE id > ?`) instead of large `OFFSET`.
- Avoid functions on indexed columns in `WHERE` (`WHERE DATE(created_at)=...` prevents index use).
- Batch inserts; use `LOAD DATA INFILE` for bulk loads.

### Server configuration (my.cnf)
```ini
[mysqld]
innodb_buffer_pool_size = 4G       # ~70-80% of RAM on a dedicated DB server
innodb_log_file_size    = 512M
innodb_flush_log_at_trx_commit = 1 # 1 = full durability (ACID)
max_connections         = 200
slow_query_log          = 1
long_query_time         = 1        # log queries slower than 1s
```

The **InnoDB buffer pool** caches data & indexes in memory — the single most important tuning parameter.

### Diagnostics
```sql
SHOW PROCESSLIST;                 -- current queries/connections
SHOW ENGINE INNODB STATUS\G       -- locks, deadlocks, IO
SHOW STATUS LIKE 'Threads_connected';
-- Enable & read the slow query log; analyze with pt-query-digest / mysqldumpslow
```

---

## Replication & Scaling

### Replication
- **Async primary-replica**: primary writes to a binary log; replicas replay it. Good for read scaling & backups; replicas may lag.
- **Semi-synchronous**: primary waits for at least one replica to acknowledge — reduces data-loss risk.
- **Group Replication / InnoDB Cluster**: multi-node, automatic failover, high availability.

```sql
-- On replica (modern syntax)
CHANGE REPLICATION SOURCE TO
  SOURCE_HOST='primary.example.com', SOURCE_USER='repl',
  SOURCE_PASSWORD='...', SOURCE_AUTO_POSITION=1;   -- GTID-based
START REPLICA;
SHOW REPLICA STATUS\G       -- check Seconds_Behind_Source
```

### Scaling strategies
1. **Vertical scaling**: bigger machine (simplest, has limits).
2. **Read replicas**: route reads to replicas, writes to primary.
3. **Caching**: put Redis/Memcached in front to reduce DB load.
4. **Sharding**: partition data across servers by a shard key (app-level or ProxySQL/Vitess). Complex — last resort.
5. **Partitioning**: split one large table into partitions (by range/hash) within a server.

---

## Backups

```bash
# Logical backup (SQL dump) — portable, slower to restore
mysqldump -u root -p --single-transaction --routines --triggers shop > shop.sql
mysqldump -u root -p --all-databases > full.sql

# Restore
mysql -u root -p shop < shop.sql

# Faster/modern logical backup (parallel)
mysqlpump / mydumper

# Physical backup (fast for large DBs) — Percona XtraBackup
xtrabackup --backup --target-dir=/backups/full

# Point-in-time recovery uses binary logs + a base backup
```

- Use `--single-transaction` for consistent InnoDB dumps without locking.
- Automate backups, store off-site, and **test restores** regularly.
- Enable binary logging for point-in-time recovery.

---

## Best Practices

- Use InnoDB and `utf8mb4`.
- Use surrogate primary keys (`BIGINT UNSIGNED AUTO_INCREMENT`) and add proper indexes.
- Normalize to avoid duplication, denormalize selectively for read performance.
- Always parameterize queries (prevent SQL injection) — never concatenate user input.
- Use `DECIMAL` for currency.
- Add `created_at`/`updated_at` timestamps.
- Least-privilege DB users; don't use `root` from the app.
- Monitor the slow query log and buffer pool hit ratio.
- Wrap multi-statement changes in transactions.
- Test backups by restoring them.

## Common Pitfalls

- Missing indexes → full table scans on large tables.
- Using `SELECT *` and fetching unneeded data.
- Large `OFFSET` pagination (scans and discards rows) — use keyset pagination.
- Functions on indexed columns preventing index use.
- Storing money as `FLOAT`.
- Implicit type conversions in `WHERE` (e.g., comparing string to int) defeating indexes.
- Forgetting `WHERE` on `UPDATE`/`DELETE` (updates the whole table!).
- Legacy `utf8` (3-byte) instead of `utf8mb4`.
- Long-running transactions holding locks and bloating undo logs.

---

## Cheat Sheet

```sql
-- Connect / admin
mysql -u user -p -h host dbname
SHOW DATABASES;  USE db;  SHOW TABLES;  DESCRIBE tbl;  SHOW CREATE TABLE tbl\G

-- Users & privileges
CREATE USER 'u'@'%' IDENTIFIED BY 'pw';
GRANT SELECT, INSERT, UPDATE, DELETE ON db.* TO 'u'@'%';
FLUSH PRIVILEGES;

-- CRUD
INSERT INTO t (...) VALUES (...);
SELECT ... FROM t WHERE ... ORDER BY ... LIMIT n OFFSET m;
UPDATE t SET c=v WHERE ...;
DELETE FROM t WHERE ...;

-- Indexes & plans
CREATE INDEX idx ON t(col);   SHOW INDEX FROM t;   EXPLAIN SELECT ...;

-- Transactions
START TRANSACTION; ... COMMIT; -- or ROLLBACK;

-- Diagnostics
SHOW PROCESSLIST;  SHOW ENGINE INNODB STATUS\G
```

```bash
# Backup / restore
mysqldump -u root -p --single-transaction db > db.sql
mysql -u root -p db < db.sql
```

---

## Interview Questions

**1. What is the difference between InnoDB and MyISAM?**
InnoDB (default) supports ACID transactions, row-level locking, foreign keys, MVCC, and crash recovery. MyISAM has no transactions or foreign keys and uses table-level locking; it's faster for read-only/legacy cases but unsafe for concurrent writes. Use InnoDB.

**2. Explain ACID.**
Atomicity (all-or-nothing transactions), Consistency (constraints always hold), Isolation (concurrent transactions don't interfere), Durability (committed changes survive crashes). InnoDB provides all four.

**3. What are the transaction isolation levels and what anomalies do they prevent?**
READ UNCOMMITTED (allows dirty reads), READ COMMITTED (prevents dirty reads), REPEATABLE READ (MySQL default; prevents non-repeatable reads, and phantoms via gap locks), SERIALIZABLE (full isolation, most locking). Higher isolation = more consistency, less concurrency.

**4. What is an index and what are the trade-offs?**
An index is a data structure (B+tree) that speeds up lookups on indexed columns. Trade-offs: faster reads but slower writes (index maintenance) and more storage. Over-indexing hurts write performance.

**5. Explain the leftmost prefix rule for composite indexes.**
A composite index `(a,b,c)` can be used for queries filtering on `a`, `a+b`, or `a+b+c` (leftmost prefixes), but not on `b` or `c` alone. Column order in the index must match query patterns.

**6. What is a clustered index in InnoDB?**
InnoDB stores the table rows physically ordered by the primary key — the PK is the clustered index. Secondary indexes store the PK value as the pointer, so a secondary lookup may require a second lookup ("bookmark lookup") unless the index is covering.

**7. How do you optimize a slow query?**
Run `EXPLAIN` to see the plan; add/adjust indexes to avoid full scans; select only needed columns; avoid functions on indexed columns; rewrite subqueries/joins; paginate with keyset instead of large OFFSET; ensure the buffer pool is adequately sized. Use the slow query log to find offenders.

**8. Normalization vs denormalization?**
Normalization organizes data to reduce redundancy and anomalies (1NF–3NF), improving write integrity. Denormalization intentionally duplicates data to reduce joins and speed up reads. OLTP favors normalization; read-heavy/reporting workloads may denormalize selectively.

**9. What is a covering index?**
An index that includes all columns a query reads, so MySQL answers the query entirely from the index without touching the table rows (shown as "Using index" in EXPLAIN), which is much faster.

**10. How does MySQL replication work and why use it?**
The primary records changes in a binary log; replicas connect and replay those events (asynchronously by default). It enables read scaling, high availability/failover, and backups. GTID-based replication simplifies failover. Replicas can lag, so reads may be slightly stale.

**11. How do you handle high read load?**
Add read replicas and route reads to them, add a cache layer (Redis/Memcached), optimize queries/indexes, use connection pooling, and scale vertically. For write scaling, consider partitioning or sharding.

**12. What is MVCC?**
Multi-Version Concurrency Control: InnoDB keeps multiple versions of rows so readers see a consistent snapshot without blocking writers (and vice versa), using undo logs and transaction IDs. This provides non-locking consistent reads.

**13. How do you prevent SQL injection?**
Use parameterized/prepared statements or an ORM that parameterizes queries; never concatenate user input into SQL. Also apply least-privilege DB accounts and input validation.

**14. What's the difference between `DELETE`, `TRUNCATE`, and `DROP`?**
`DELETE` removes rows (can use `WHERE`, is transactional, logs each row). `TRUNCATE` quickly empties a table (resets auto-increment, minimal logging, implicit commit, no `WHERE`). `DROP` removes the table structure entirely.

**15. How would you back up a production MySQL database with minimal downtime?**
Use `mysqldump --single-transaction` (consistent InnoDB snapshot without locking) or a physical backup tool like Percona XtraBackup (hot backup) for large DBs. Combine a base backup with binary logs for point-in-time recovery, take backups from a replica to avoid load on the primary, and regularly test restores.
