# MongoDB — Zero to Hero

## What It Is & Why Use It

**MongoDB** is a popular open-source **document database** (NoSQL). Instead of tables and rows, it stores **documents** (JSON-like) in **collections**. Documents are flexible, schema-optional, and map naturally to objects in application code.

- **Document model**: data stored as BSON (Binary JSON) documents — fields can be nested, arrays, varied per document.
- **Flexible schema**: fields can differ across documents; great for evolving data.
- **Horizontal scaling**: built-in sharding distributes data across nodes.
- **High availability**: replica sets with automatic failover.
- **Great for**: content management, catalogs, user profiles, event/IoT data, real-time analytics, rapid iteration, data with varying structure.

### When to Choose MongoDB

| Choose MongoDB when... | Consider a RDBMS when... |
|------------------------|--------------------------|
| Flexible/evolving schema, nested data | Highly relational data with many joins |
| Documents map to app objects | Strong multi-table transactional integrity needed everywhere |
| Need easy horizontal scaling/sharding | Complex ad-hoc SQL analytics |
| High write throughput, denormalized reads | Reporting-heavy workloads |

> MongoDB supports multi-document ACID transactions (since 4.0), but the model favors embedding related data to avoid joins.

### Where It Fits

```
[ App (Node/Python/etc.) ] ──driver (port 27017)──▶ [ MongoDB Replica Set ]
                                                       Primary + Secondaries
                                                       (sharded across shards for scale)
```

---

## Installation / Quick Start

### macOS

```bash
brew tap mongodb/brew
brew install mongodb-community@7.0
brew services start mongodb-community@7.0
mongosh                             # the MongoDB shell
```

### Linux (Ubuntu)

```bash
# Add MongoDB repo, then:
sudo apt-get install -y mongodb-org
sudo systemctl start mongod
sudo systemctl enable mongod
mongosh
```

### Docker

```bash
docker run --name mongo7 -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=secret \
  -d mongo:7
docker exec -it mongo7 mongosh -u admin -p secret
```

**MongoDB Atlas** is the managed cloud option (free tier available) — no local install needed.

### First steps (mongosh)

```javascript
show dbs
use shop                    // switch to (creates on first write) the 'shop' db
db.users.insertOne({ email: "a@x.com", name: "Alice" })
show collections
db.users.find()
```

---

## Data Model

### Documents & collections

```javascript
// A document (BSON) — note nested object and array
{
  _id: ObjectId("64f0..."),        // auto primary key (12-byte, time-sortable)
  email: "a@x.com",
  name: "Alice",
  age: 30,
  address: { city: "NYC", zip: "10001" },   // embedded document
  tags: ["premium", "beta"],                 // array
  createdAt: ISODate("2024-01-01T00:00:00Z")
}
```

- **Database** → **Collections** → **Documents** (analogous to DB → tables → rows).
- Every document has a unique `_id` (auto-generated `ObjectId` if not provided).
- **BSON** types: String, Number (int/long/double/decimal128), Boolean, Date, ObjectId, Array, Object, Null, Binary.

### Modeling: embed vs reference

**Embedding** (denormalize) — store related data inside the document:
```javascript
// Order with embedded line items — one read gets everything
{ _id: 1, user: "a@x.com", items: [
    { sku: "ABC", qty: 2, price: 999 },
    { sku: "XYZ", qty: 1, price: 500 }
]}
```
Use when data is accessed together, has bounded size, and belongs to one parent.

**Referencing** (normalize) — store an id/link to another document:
```javascript
{ _id: 1, userId: ObjectId("..."), total: 2498 }  // reference to users collection
```
Use for many-to-many, unbounded/large sub-data, or data shared across documents.

> Rule of thumb: **embed** what you read together; **reference** what grows unbounded or is shared. Design around your query patterns.

---

## CRUD Operations

### Create

```javascript
db.users.insertOne({ email: "a@x.com", name: "Alice", age: 30 })
db.users.insertMany([
  { email: "b@x.com", name: "Bob" },
  { email: "c@x.com", name: "Carol", age: 25 }
])
```

### Read (query)

```javascript
db.users.find()                                   // all
db.users.find({ age: 30 })                        // equality
db.users.findOne({ email: "a@x.com" })

// Operators
db.users.find({ age: { $gt: 25 } })               // > 25
db.users.find({ age: { $gte: 25, $lte: 40 } })    // range
db.users.find({ status: { $in: ["active","new"] } })
db.users.find({ name: { $regex: /^A/ } })         // starts with A
db.users.find({ tags: "premium" })                // array contains
db.users.find({ "address.city": "NYC" })          // nested field

// Logical
db.users.find({ $or: [{ age: { $lt: 18 } }, { age: { $gt: 65 } }] })
db.users.find({ $and: [{ age: { $gt: 20 } }, { status: "active" }] })

// Projection (include/exclude fields), sort, pagination
db.users.find({ status: "active" }, { name: 1, email: 1, _id: 0 })
        .sort({ createdAt: -1 })
        .skip(20).limit(10)

db.users.countDocuments({ status: "active" })
```

### Update

```javascript
db.users.updateOne(
  { email: "a@x.com" },
  { $set: { name: "Alicia" }, $inc: { loginCount: 1 } }
)
db.users.updateMany({ status: "new" }, { $set: { status: "active" } })

// Array operators
db.users.updateOne({ _id: 1 }, { $push: { tags: "vip" } })
db.users.updateOne({ _id: 1 }, { $addToSet: { tags: "vip" } })  // no dup
db.users.updateOne({ _id: 1 }, { $pull: { tags: "beta" } })

// Upsert
db.users.updateOne(
  { email: "d@x.com" },
  { $set: { name: "Dave" } },
  { upsert: true }
)

db.users.replaceOne({ _id: 1 }, { email: "a@x.com", name: "Alice v2" })
```

Common update operators: `$set`, `$unset`, `$inc`, `$mul`, `$rename`, `$push`, `$pull`, `$addToSet`, `$pop`, `$min`, `$max`, `$currentDate`.

### Delete

```javascript
db.users.deleteOne({ email: "a@x.com" })
db.users.deleteMany({ status: "banned" })
```

---

## Aggregation Framework

A pipeline of stages that transform documents — MongoDB's analytics/query powerhouse.

```javascript
db.orders.aggregate([
  { $match: { status: "completed" } },                       // filter (use early!)
  { $group: {                                                // group + aggregate
      _id: "$userId",
      totalSpent: { $sum: "$total" },
      orderCount: { $sum: 1 },
      avgOrder: { $avg: "$total" }
  }},
  { $sort: { totalSpent: -1 } },                             // sort
  { $limit: 10 },
  { $lookup: {                                               // join to another collection
      from: "users", localField: "_id",
      foreignField: "_id", as: "user"
  }},
  { $unwind: "$user" },                                      // flatten the joined array
  { $project: { name: "$user.name", totalSpent: 1, _id: 0 } } // reshape output
])
```

Key stages: `$match`, `$group`, `$sort`, `$limit`, `$skip`, `$project`, `$lookup` (join), `$unwind`, `$addFields`, `$count`, `$facet`, `$bucket`, `$out`/`$merge` (write results).

Accumulators for `$group`: `$sum`, `$avg`, `$min`, `$max`, `$push`, `$addToSet`, `$first`, `$last`.

> Put `$match` and `$limit` as early as possible so indexes are used and fewer documents flow through the pipeline.

---

## Indexing

Without indexes, queries do a **collection scan** (COLLSCAN). Indexes are B-trees like in SQL databases.

```javascript
db.users.createIndex({ email: 1 }, { unique: true })   // 1 = ascending, -1 = desc
db.orders.createIndex({ userId: 1, createdAt: -1 })    // compound
db.users.createIndex({ name: "text" })                 // text index (full-text)
db.places.createIndex({ location: "2dsphere" })        // geospatial
db.users.createIndex({ email: 1 }, { partialFilterExpression: { status: "active" } }) // partial
db.sessions.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 })  // TTL index

db.users.getIndexes()
db.users.dropIndex("email_1")
```

### Index rules
- **Compound index order** follows the **ESR rule**: fields used for **E**quality first, then **S**ort, then **R**ange.
- A compound index `{a:1, b:1}` supports queries on `a` and `a+b` (prefix), not `b` alone.
- **Covered query**: if all queried & returned fields are in the index, Mongo answers from the index only.
- TTL indexes auto-expire documents (sessions, caches).
- Text and geospatial indexes enable specialized queries.

### Analyzing queries

```javascript
db.orders.find({ userId: 1 }).explain("executionStats")
```

Look at `winningPlan.stage`: `IXSCAN` (index used, good) vs `COLLSCAN` (full scan). Check `totalDocsExamined` vs `nReturned` — a big ratio means a poor index.

---

## Transactions

Single-document operations are always atomic. For multi-document atomicity (across collections), use transactions (requires a replica set).

```javascript
const session = db.getMongo().startSession()
session.startTransaction()
try {
  const accts = session.getDatabase("bank").accounts
  accts.updateOne({ _id: 1 }, { $inc: { balance: -100 } })
  accts.updateOne({ _id: 2 }, { $inc: { balance:  100 } })
  session.commitTransaction()
} catch (e) {
  session.abortTransaction()
  throw e
} finally {
  session.endSession()
}
```

> Prefer good document modeling (embedding) so most operations touch a single document and avoid the overhead of multi-document transactions.

---

## Replication & Scaling

### Replica sets (HA + durability)
A **replica set** is a group of mongod instances holding the same data:
- **Primary**: receives all writes.
- **Secondaries**: replicate the primary's oplog; can serve reads.
- **Automatic failover**: if the primary fails, secondaries elect a new primary.

```javascript
rs.initiate()
rs.status()
rs.add("mongo2:27017")
```

**Read preference**: `primary` (default), `secondary`, `secondaryPreferred`, `nearest`.
**Write concern**: `{ w: "majority" }` waits for a majority of nodes to acknowledge (durability).
**Read concern**: `local`, `majority`, `linearizable`.

### Sharding (horizontal scaling)
Distributes a collection's data across multiple **shards** by a **shard key**.
- **mongos**: query router the app connects to.
- **Config servers**: store cluster metadata.
- **Shards**: each is itself a replica set.

```javascript
sh.enableSharding("shop")
sh.shardCollection("shop.orders", { userId: "hashed" })   // hashed shard key
```

**Choosing a shard key** is critical: aim for high cardinality, even distribution, and alignment with query patterns. A poor key causes hotspots ("jumbo chunks").

---

## Performance & Best Practices

- **Design for your queries**: model documents around how you read data; embed what you read together.
- Create indexes for all common query and sort patterns; follow the **ESR** rule.
- Use projections to return only needed fields; avoid returning huge documents.
- Keep documents under the **16 MB** limit; use GridFS for large files.
- Avoid **unbounded arrays** that grow forever (they bloat the doc and indexes).
- Use `$match`/`$limit` early in aggregation pipelines.
- Use `{ w: "majority" }` write concern for important data.
- Use bulk operations (`insertMany`, `bulkWrite`) for throughput.
- Connection pooling is handled by drivers — reuse a single client.
- Enable authentication and TLS; never expose Mongo to the public internet unauthenticated.

## Common Pitfalls

- No indexes → collection scans and slow queries.
- Over-embedding causing documents to exceed 16 MB or grow unbounded.
- Poor shard key → uneven distribution and hotspots (hard to change later).
- Treating MongoDB like a relational DB with many `$lookup` joins.
- Ignoring write concern → potential data loss on failover.
- Massive `skip()` for pagination (slow) — use range/keyset pagination on an indexed field.
- Storing large binaries directly instead of GridFS/object storage.
- Running standalone (no replica set) in production → no failover, no transactions.

---

## Cheat Sheet

```javascript
// mongosh
show dbs;  use shop;  show collections
db.coll.insertOne({}) / insertMany([...])
db.coll.find({q}, {proj}).sort({f:-1}).skip(n).limit(m)
db.coll.findOne({q})
db.coll.updateOne({q}, {$set:{...}, $inc:{...}}, {upsert:true})
db.coll.updateMany({q}, {...})
db.coll.deleteOne({q}) / deleteMany({q})
db.coll.countDocuments({q})

// operators
$eq $ne $gt $gte $lt $lte $in $nin $and $or $not $exists $regex
$set $unset $inc $push $pull $addToSet
$match $group $sort $project $lookup $unwind $limit $skip

// indexes
db.coll.createIndex({field:1}, {unique:true})
db.coll.getIndexes()
db.coll.find({...}).explain("executionStats")

// replica set / sharding
rs.status()  rs.initiate()
sh.shardCollection("db.coll", {key:"hashed"})
```

```bash
# tools
mongosh "mongodb://localhost:27017"
mongodump --db shop --out /backup
mongorestore /backup
mongoimport --db shop --collection users --file users.json --jsonArray
mongoexport --db shop --collection users --out users.json
```

---

## Backups

```bash
# Logical backup/restore (BSON)
mongodump --uri="mongodb://localhost:27017" --db=shop --out=/backup
mongorestore --uri="mongodb://localhost:27017" /backup

# JSON/CSV import-export
mongoexport --db shop --collection users --out users.json
mongoimport --db shop --collection users --file users.json

# Production: filesystem snapshots of the data files, or Atlas continuous/PITR backups
```

---

## Interview Questions

**1. How is MongoDB different from a relational database?**
MongoDB stores flexible, schema-optional JSON-like documents in collections rather than rows in fixed-schema tables. It favors embedding related data over joins, scales horizontally via sharding, and maps naturally to application objects. RDBMSs enforce schemas, excel at joins and complex SQL, and provide mature relational integrity.

**2. Embedding vs referencing — how do you decide?**
Embed data that is read together, is bounded in size, and belongs to a single parent (one query, fast reads). Reference data that is shared across documents, is many-to-many, or grows unbounded. The decision is driven by query/access patterns and the 16 MB document limit.

**3. What is `_id` and ObjectId?**
`_id` is the mandatory unique primary key of every document. If not supplied, MongoDB generates an `ObjectId` — a 12-byte value containing a timestamp, machine/process identifier, and counter, making it roughly time-sortable and unique across a cluster.

**4. What is the aggregation framework?**
A pipeline of stages (`$match`, `$group`, `$sort`, `$project`, `$lookup`, `$unwind`, etc.) that progressively transform documents to compute aggregates, joins, and reshaped results — MongoDB's analytics engine. Placing `$match`/`$limit` early improves performance.

**5. Explain the ESR rule for compound indexes.**
When designing a compound index, order fields as **E**quality (exact-match filters) first, then **S**ort fields, then **R**ange filters. This ordering lets a single index satisfy filtering, sorting, and range scanning efficiently.

**6. What is a covered query?**
A query where all the fields needed for the filter, sort, and returned projection exist in an index, so MongoDB satisfies it entirely from the index without reading the documents — much faster.

**7. What is a replica set and how does failover work?**
A replica set is a group of mongod nodes with the same data: one primary (handles writes) and secondaries that replicate the oplog. If the primary becomes unavailable, the remaining nodes hold an election to promote a secondary to primary, providing automatic failover and high availability.

**8. What are write concern and read concern?**
Write concern (`w`) specifies how many nodes must acknowledge a write before it's considered successful (e.g., `w:"majority"` for durability). Read concern specifies the consistency/isolation of read data (e.g., `majority` returns data acknowledged by a majority, avoiding rollbacks).

**9. How does sharding work and why is the shard key important?**
Sharding partitions a collection's documents across shards using a shard key; `mongos` routes queries and config servers store metadata. The shard key determines data distribution — a good key (high cardinality, even distribution, query-aligned) avoids hotspots and jumbo chunks. It's hard to change later, so choose carefully.

**10. Are MongoDB operations ACID?**
Single-document operations are always atomic. Since 4.0 (replica sets) and 4.2 (sharded clusters), MongoDB supports multi-document ACID transactions. However, the recommended pattern is to model data so operations are single-document, avoiding transaction overhead.

**11. What is a TTL index?**
An index on a date field with `expireAfterSeconds` that causes MongoDB to automatically delete documents once they exceed the specified age — ideal for sessions, caches, logs, and other ephemeral data.

**12. How do you paginate efficiently?**
Avoid large `skip()` (it scans and discards). Use range/keyset pagination: sort by an indexed field (e.g., `_id` or `createdAt`) and fetch documents with `field > lastSeenValue`, using an index and `limit`.

**13. What is the document size limit and how do you store large files?**
A single BSON document is limited to 16 MB. For larger files, use **GridFS**, which splits files into chunks across two collections, or better, store files in object storage (S3) and keep only a reference in MongoDB.

**14. How do you diagnose slow queries?**
Use `explain("executionStats")` to see whether it uses an index (`IXSCAN`) or a collection scan (`COLLSCAN`), and compare `totalDocsExamined` to `nReturned`. Add or fix indexes, use projections, restructure the schema, and enable the database profiler to capture slow operations.

**15. When would you NOT choose MongoDB?**
When data is highly relational with many-to-many joins and complex ad-hoc SQL/reporting, when strong cross-entity transactional integrity is pervasive, or when a rigid schema and mature relational tooling are required. In those cases a relational database (PostgreSQL/MySQL) is a better fit.
